import {
  EngineObject3D, Light3D, tile, vec3, vec2,
  buildCylinder, buildBox, buildExtrude,
  hsl, WHITE, clamp, rand, time,
  drawTextScreen, drawText, mainCanvasSize,
} from 'littlejsengine';

import { spark, boom, bossEntry } from '../helpers/particles';
import state from '../data/state';
import config from '../data/config';
import Shockwave from './shockwave';
import BossFire from './bossfire';
import { stopMusic } from '../helpers/music';

const HOME_Z = -50;
const RUSH_END_Z = 7;
const MAX_X = 6;
const BOSS_FRAMES = {
  idle: [0, 1],
  telegraph: [2],
  rush: [3],
  hit: [4],
  powered: [2],
};


export default class Boss extends EngineObject3D {
  constructor() {
    const frameIndices = [64, 65, 66, 67, 68]
    const frames = frameIndices.map(i => buildExtrude(tile(i, config.tileSize), vec2(5), .5));
    const pos = vec3(0, 5, HOME_Z)
    super(pos, frames[0])

    this.frames = frames;
    this.name = 'enemy';
    this.type = 'boss';
    // Billboard width/height in world units; Z is used for collision only.
    this.size3D = vec3(4.2, 4.6, 3.2);
    this.animTick = 0;
    this.currentFrame = -1;
    this.upright = true;
    this.maxEnergy = 10;
    this.energy = this.maxEnergy;
    this.hitTimer = 0;
    this.hitCooldown = 15;
    this.dead = false;
    state.level.bossObj = this;
    this.normalColor = this.color;
    this.emissive = 1;
    this.addChild(new Light3D(vec3(), 10, WHITE));
    this.setCollision();

    this.homeY = this.pos3D.y;
    this.phase = 'idle';
    this.phaseTimer = 75;
    this.attack = null;
    this.lastAttack = null;
    this.burstTimer = 0;
    this.burstsLeft = 0;
    this.volleyIndex = 0;
    this.rushX = 0;
    this.velocity3D = vec3(.1, 0, 0);

    this.message = 'HAHAHA! THERE IS NO ESCAPE!';
    this.visibleText = '';
    this.speechStart = time + .5;
    this.charDelay = .065;
    this.speechHold = 2;
    this.speechFinished = false;

    state.shake = 1;
    for (let i = 0; i < 10; i++) {
      const p = pos.copy().add(vec3(
        rand(-4, 4),
        rand(-3, 3),
        rand(-2, 2)
      ));
      state.events.add(i * .05, () => bossEntry(p));
    }

    this.hoverDisc = new HoverDisc();
    this.addChild(this.hoverDisc);
  }

  update() {
    if (this.dead) return;
    super.update();
    if (!this.speechFinished) this.updateSpeech();

    if (this.hitTimer > 0) --this.hitTimer;
    --this.phaseTimer;

    if (this.phase === 'idle' || this.phase === 'recovery') {
      this.patrol();
      if (this.phaseTimer <= 0) this.beginTelegraph();
    } else if (this.phase === 'telegraph') {
      this.telegraph();
      if (this.phaseTimer <= 0) this.beginAttack();
    } else if (this.phase === 'attack') {
      this.updateAttack();
    } else if (this.phase === 'retreat') {
      this.updateRetreat();
    }

    if (this.hitTimer > 0) this.color = hsl(0, 1, .65);
    else if (this.phase !== 'telegraph') this.color = this.normalColor;

    this.updateAnimation();
  }

  updateAnimation() {
    // Keep frame selection independent from gameplay state transitions.
    ++this.animTick;
    let frames = BOSS_FRAMES.idle;
    let interval = 18;

    if (this.hitTimer > 0) {
      frames = BOSS_FRAMES.hit;
    } else if (this.phase === 'telegraph') {
      frames = BOSS_FRAMES.telegraph;
      interval = this.phaseTimer < 20 ? 4 : 9;
    } else if (this.phase === 'attack' && this.attack === 'rush') {
      frames = BOSS_FRAMES.rush;
      interval = 5;
    } else if (this.phase === 'retreat') {
      frames = BOSS_FRAMES.rush;
      interval = 9;
    } else if (this.phase === 'attack') {
      frames = BOSS_FRAMES.powered;
    }

    const frame = frames[Math.floor(this.animTick / interval) % frames.length];
    if (frame !== this.currentFrame) {
      this.currentFrame = frame;
      this.mesh = this.frames[frame]
    }
  }

  render() {

    super.render()
    if (!this?.visibleText || this.dead) return;

    drawText(
      this.visibleText,
      vec2(0, 4.8),
      2,
      config.palette.black.col,
    );
    drawText(
      this.visibleText,
      vec2(0, 5),
      2,
      config.palette.pink.col,
    );
  }

  patrol() {
    if (Math.abs(this.pos3D.x) >= MAX_X) {
      this.pos3D.x = clamp(this.pos3D.x, -MAX_X, MAX_X);
      this.velocity3D.x *= -1;
    }
  }

  beginTelegraph() {
    const choices = ['fire', 'shockwave', 'rush'].filter(a => a !== this.lastAttack);
    this.attack = choices[Math.floor(rand(0, choices.length))];
    this.lastAttack = this.attack;
    this.phase = 'telegraph';
    this.phaseTimer = this.attack === 'rush' ? 75 : 55;
    this.velocity3D = vec3();
    const targetX = state.player ? state.player.pos3D.x : this.pos3D.x;
    this.rushX = clamp(targetX, -6, 6);
  }

  telegraph() {
    const warningColor = this.attack === 'fire'
      ? hsl(.28, 1, .5)
      : this.attack === 'shockwave'
        ? hsl(0, 1, .5)
        : hsl(.13, 1, .55);

    // Faster blinking as launch approaches.
    const interval = this.phaseTimer < 20 ? 4 : 10;
    this.color = Math.floor(this.phaseTimer / interval) % 2 ? warningColor : WHITE;

    if (this.attack === 'rush') {
      // Pull back before charging and line up on the rush lane.
      this.pos3D.x += (this.rushX - this.pos3D.x) * .08;
      this.pos3D.z = Math.max(HOME_Z - 6, this.pos3D.z - .12);
      this.pos3D.y += (this.homeY - this.pos3D.y) * .04;
    }
    if (this.phaseTimer % 8 === 0) spark(this.pos3D.copy());
  }

  beginAttack() {
    this.phase = 'attack';
    if (this.attack === 'rush') {
      this.phaseTimer = 105; // safety fallback
      this.velocity3D = vec3(0, 0, 2.1);
      config.sfx.play('bossRush');
    } else if (this.attack === 'fire') {
      this.phaseTimer = 85;
      this.burstTimer = 0;
      this.burstsLeft = 4;
      this.volleyIndex = 0;
      this.fireDir = rand() < .5 ? 1 : -1;
    } else {
      this.phaseTimer = 30;
      new Shockwave(vec3(this.pos3D.x, .5, this.pos3D.z + 5));
      state.shake = .35;
      config.sfx.play('bossShockwave');
    }
  }

  updateAttack() {
    if (this.attack === 'rush') {
      // Dip down so the HoverDisc (bottom at y - 3.3) skims cleanly just above ground level
      this.pos3D.y += (3.55 - this.pos3D.y) * .12;

      // Swept rush hit check prevents Z-tunneling at 2.1 units/frame
      const player = state.player;
      if (player && !player.destroyed && !player.hidden) {
        const prevZ = this.pos3D.z - this.velocity3D.z;
        const crossedZ = this.pos3D.z >= -1.8 && prevZ <= 1.8;
        const hitX = Math.abs(player.pos3D.x - this.pos3D.x) <= 2.6;
        const hitY = player.pos3D.y <= this.pos3D.y + 2.4;
        if (crossedZ && hitX && hitY) {
          player.loseLive(this);
        }
      }

      if (this.pos3D.z >= RUSH_END_Z || this.phaseTimer <= 0) {
        this.pos3D.z = Math.min(this.pos3D.z, RUSH_END_Z);
        this.velocity3D = vec3(0, 0, -1.5);
        this.phase = 'retreat';
        this.phaseTimer = 100;
      } else if (this.phaseTimer % 3 === 0) {
        spark(this.pos3D.copy());
      }
    } else if (this.attack === 'fire') {
      if (this.burstsLeft > 0 && --this.burstTimer <= 0) {
        this.fire(this.volleyIndex++);
        --this.burstsLeft;
        this.burstTimer = 18;
      }
      if (this.phaseTimer <= 0) this.endAttack();
    } else if (this.phaseTimer <= 0) {
      this.endAttack();
    }

  }

  updateRetreat() {
    this.pos3D.y += (this.homeY - this.pos3D.y) * .08;
    if (this.pos3D.z <= HOME_Z || this.phaseTimer <= 0) {
      this.pos3D.z = HOME_Z;
      this.pos3D.y = this.homeY;
      this.endAttack();
    }
  }

  endAttack() {
    this.phase = 'recovery';
    this.phaseTimer = 65;
    this.velocity3D = vec3(rand() < .5 ? -.1 : .1, 0, 0);
  }

  fire(index = 0) {
    config.sfx.play('bossFire');
    const count = 5;
    const laneSpacing = 4.5;
    const gaps = this.fireDir > 0 ? [1, 2, 3, 2] : [3, 2, 1, 2];
    const gap = gaps[index % gaps.length];

    const origin = this.pos3D.copy().add(vec3(0, -1, 2));
    const speedZ = .75 + index * .04;
    const frames = Math.max(1, -origin.z / speedZ);
    const vy = (.8 - origin.y) / frames;

    for (let i = 0; i < count; i++) {
      // Sweeping safe gap across the center lanes
      if (i === gap) continue;
      const targetX = (i - 2) * laneSpacing;
      const vx = (targetX - origin.x) / frames;
      new BossFire(origin.copy(), vx, vy, speedZ);
    }
  }

  collideWithObject(o) {
    if (o.name === 'laser') {
      o.destroy(false);
      this.takeDamage();
    } else if (o.name === 'player' && this.phase === 'attack' && this.attack === 'rush') {
      o.loseLive(this);
    }
  }

  takeDamage(amount = 1) {
    if (this.dead) return;
    if (this.hitTimer > 0) {
      config.sfx.play('bossArmor');
      return;
    }
    this.energy = Math.max(0, this.energy - amount);
    this.hitTimer = this.hitCooldown;
    spark(this.pos3D.copy());
    config.sfx.play('bossHit');
    if (this.energy <= 0) this.die();
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    state.level.bossDefeated = true;
    if (!state.level.damaged) {
      config.medalByKey?.untouchable?.unlock();
    }
    state.level.ufoBoarded = false;
    this.destroy();

    stopMusic()
    state.events.add(.5, () => {
      if (state.player && !state.player.destroyed) {
        state.player.runToUfo = true;
      }
    });
    state.events.add(3.8, () => {
      config.sceneManager.changeScene('Victory');
    })
    state.shake = 3;
    const pos = this.pos3D.copy();
    for (let i = 0; i < 25; i++) {
      state.events.add(i * .05, () => {
        boom(pos.copy().add(vec3(
          rand(-4, 4), rand(-4, 4), rand(-2, 2)
        )));
        config.sfx.play('explosion')
      })
    }
  }

  updateSpeech() {
    const elapsed = time - this.speechStart;

    if (elapsed < 0) return;

    const count = Math.min(
      this.message.length,
      Math.floor(elapsed / this.charDelay) + 1
    );

    this.visibleText = this.message.slice(0, count);

    // Hide the text after it's been fully displayed
    const totalDuration =
      this.message.length * this.charDelay +
      this.speechHold;

    if (elapsed > totalDuration) {
      this.visibleText = '';
      this.speechFinished = true;
    }
  }
}



class HoverDisc extends EngineObject3D {
  constructor() {
    super(
      vec3(0, -2.9, 0),
      buildCylinder(6, .65, 20),
      undefined,
      WHITE
    );

    this.name = 'bossHoverDisc';

    // Glowing rim
    const rim = new EngineObject3D(
      vec3(0, -.28, 0),
      buildCylinder(5.4, .25, 20),
      undefined,
      WHITE
    );

    rim.emissive = .65;
    this.addChild(rim);

    // Rotating lights
    const lamps = [
      [2.6, 0, hsl(.5, 1, .6)],
      [-2.6, 0, hsl(.5, 1, .6)],
      [0, 2.6, hsl(.14, 1, .55)],
      [0, -2.6, hsl(.14, 1, .55)],
    ];

    for (const [x, z, color] of lamps) {
      const lamp = new EngineObject3D(
        vec3(x, -.05, z),
        buildBox(vec3(.5, .25, .5)),
        undefined,
        color
      );

      lamp.emissive = 1;
      this.addChild(lamp);

      lamp.addChild(
        new Light3D(vec3(0, .25, 0), 3.2, WHITE)
      );
    }

    // Fins make rotation more visible
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI * 2 / 3;

      const fin = new EngineObject3D(
        vec3(
          Math.cos(angle) * 1.9,
          .27,
          Math.sin(angle) * 1.9
        ),
        buildBox(vec3(.85, .18, .35)),
        undefined,
        hsl(.65, .45, .56)
      );

      fin.rotation3D.y = -angle;
      this.addChild(fin);
    }
  }

  update() {
    super.update();

    const boss = this.parent;

    const rushing =
      boss?.phase === 'attack' &&
      boss.attack === 'rush';

    this.rotation3D.y += rushing ? .16 : .045;
  }
}
