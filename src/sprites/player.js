import {
  EngineObject3D, buildExtrude, render3D, engineObjects,
  tile, vec2, vec3, Trail3D,
  PI, tweak, timeDelta, time,
  clamp, lerp, rand, setPaused,
  keyIsDown, keyWasPressed, mouseWasPressed,
  isUsingGamepad, gamepadWasPressed, gamepadIsDown,
  gamepadStick, wavedash, newgrounds
} from 'littlejsengine'

import config from '../data/config';
import state from '../data/state';
import keys from '../data/keys';
import { dust, spark, grazeSpark, jetpackFlame } from '../helpers/particles';
import { addCombo, addScore, resetCombo } from '../helpers/combo';
import { playMusic, stopMusic } from '../helpers/music';
import { showCloseCall } from './callout';
import Laser from './laser'
import Ded from './ded'

const PLAYER_EMISSIVE = .4;

export default class Player extends EngineObject3D {
  constructor() {
    const frameIndices = [1, 2, 3, 4]
    const frames = frameIndices.map(i => buildExtrude(tile(i, config.tileSize), vec2(1), .2));
    super(vec3(0, .5, 0), frames[0]);
    this.frames = frames;
    this.frameTimer = 0;
    this.rotation3D = vec3(0, PI, 0);

    // this.size3D = vec3(.8);   // roughly the player's visible size
    this.setCollision(true, true);

    this.pixelated = true;
    this.emissive = PLAYER_EMISSIVE;

    this.moveSpeed = .1; // world units per frame
    this.thrust = .0002; // upward acceleration while boosting
    this.gravity = .006; // downward acceleration otherwise
    this.maxRise = .3;
    this.maxFall = .2;
    this.floorY = .5;

    this.lastShot = 0;
    this.fireDelay = .12; // seconds between shots
    this.jumpForce = .22;

    this.name = 'player'
    this.hidden = false
    this.recover = 0
    this.transparent = true

    // let color = config.palette.white.mk(.5)
    // const trail = new Trail3D(vec3(), 1.5, .5, undefined,
    //   color, color.withAlpha(0), true);
    // this.addChild(trail);

    this.lastV = this.velocity3D
    this.wasGrounded = true
    this.cutBoost = 0
    this.jumpBuffer = 0
    this.fastFalling = false
    this.stompGrace = 0
    this.grazeCooldown = 0
    this.stridePhase = 0
    this.landDip = 0

    this.equip()
  }

  equip() {
    const { raygun, jetpack, glasses, hat } = state.equipment;

    if (raygun.owned) {
      this.gun = this.addChild(new Gun(vec3(), raygun.tile));
      this.gun.current = raygun.current
    }
    if (jetpack.owned) {
      this.jetpack = this.addChild(new JetPack(vec3(), jetpack.tile));
      this.jetpack.current = jetpack.current
    }
    if (glasses.owned) this.glasses = this.addChild(new Glasses(vec3(), glasses.tile));
    if (hat.owned) this.hat = this.addChild(new Hat(vec3(), hat.tile));
  }

  update() {
    super.update();

    if (this.hidden) {
      this.mesh = undefined;
      return;
    }

    if (this.runToUfo) {
      this.updateRunToUfo();
      return;
    }

    if (this.recover > 0) {
      this.recover = Math.max(0, this.recover - timeDelta)

      const flash = (time * 6 | 0) % 2 === 0
      const color = flash
        ? config.palette.plum.col
        : config.palette.white.col

      this.setFlashColor(color)
    } else {
      this.setFlashColor(config.palette.white.col)
    }

    const v = this.velocity3D;
    let actionTriggered = false;


    // Initialize runtime state properties if missing
    if (this.facingDir === undefined) this.facingDir = 0;
    if (this.jumpsLeft === undefined) this.jumpsLeft = 2;

    const isGrounded = this.pos3D.y <= this.floorY + 0.01;
    if (isGrounded && v.y <= 0) {
      this.jumpsLeft = this.jetpack?.current
    }

    const swipeDir = config.swipe?.consume()?.dir || false;

    // Conventional left/right movement
    const keyboardX =
      Number(keyIsDown('ArrowRight')) -
      Number(keyIsDown('ArrowLeft'));

    const dpadX = isUsingGamepad
      ? Number(gamepadIsDown(15)) - Number(gamepadIsDown(14))
      : 0;

    const stickX = isUsingGamepad ? gamepadStick(0).x : 0;
    const stickY = isUsingGamepad ? gamepadStick(0).y : 0;

    // Dead zone for analog stick
    const analogX = Math.abs(stickX) > 0.25 ? stickX : 0;

    const moveX = keyboardX || dpadX || analogX;

    const downPressed =
      keyWasPressed('ArrowDown') ||
      keyWasPressed('KeyS') ||
      (isUsingGamepad && gamepadWasPressed(13));

    const wantsFastFall =
      !isGrounded && (swipeDir === 'down' || downPressed);

    const wantsTurn =
      keyWasPressed('KeyX') ||
      (isUsingGamepad && (
        mouseWasPressed(0) ||
        gamepadWasPressed(0) ||
        gamepadWasPressed(7)
      ));

    const wantsJump =
      keyWasPressed('Space') ||
      keyWasPressed('ArrowUp') ||
      keyWasPressed('KeyW') ||
      keyWasPressed('KeyZ') ||
      swipeDir === 'up' ||
      (isUsingGamepad && (
        mouseWasPressed(1) ||
        stickY > 0 ||
        gamepadWasPressed(12) ||
        gamepadWasPressed(5) ||
        gamepadWasPressed(1) ||
        gamepadWasPressed(2) ||
        gamepadWasPressed(4) ||
        gamepadWasPressed(6)
      ));

    // Helper for snappy direction cuts (impulse, squash pop, dust)
    const triggerCut = (newDir, playSfx = false) => {
      this.facingDir = newDir;
      this.cutBoost = 1;
      this.scale3D = vec3(1.16, .88, 1);
      actionTriggered = true;
      if (playSfx) config.sfx?.play('jump');
      if (isGrounded) dust(vec3(this.pos3D.x, this.pos3D.y - 0.5, this.pos3D.z));
    };

    if (wantsTurn) {
      const nextDir = this.facingDir === 0 ? 1 : -this.facingDir;
      triggerCut(nextDir, true);
    }

    // Mobile swipe left/right sets direction directly (Subway Surfers style)
    if (swipeDir === 'left' || swipeDir === 'right') {
      const newDir = swipeDir === 'left' ? -1 : 1;
      if (this.facingDir !== newDir) {
        triggerCut(newDir, true);
      } else {
        actionTriggered = true;
      }
    }

    // Directional input overrides the current facing direction
    if (moveX !== 0) {
      const newDir = Math.sign(moveX);
      if (this.facingDir !== newDir) {
        triggerCut(newDir, true);
      }
    }

    // Jump buffer (~130ms) so early jump inputs fire on landing
    if (wantsJump) {
      this.jumpBuffer = .13;
    } else if (this.jumpBuffer > 0) {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - timeDelta);
    }

    if (this.jumpBuffer > 0 && this.jetpack && this.jumpsLeft > 0) {
      v.y = this.jumpForce || 0.18;
      this.jumpsLeft--;
      this.jumpBuffer = 0;
      this.fastFalling = false;
      this.scale3D = vec3(.8, 1.28, .9);

      if (this.jetpack) {
        this.jetpack.spark = .3
      }
      actionTriggered = true;
    }

    // Ground-pound fast-fall while airborne (swipe down or Down/S)
    if (wantsFastFall && !this.fastFalling) {
      this.fastFalling = true;
      v.y = -this.maxFall * 1.45;
      this.scale3D = vec3(.82, 1.26, .9);
      config.sfx?.play('fastFall');
    }

    // Decay turn burst, stomp grace, graze cooldown & landing camera dip
    this.cutBoost = Math.max(0, this.cutBoost - timeDelta * 8);
    this.stompGrace = Math.max(0, this.stompGrace - timeDelta);
    this.grazeCooldown = Math.max(0, this.grazeCooldown - timeDelta);
    this.landDip = Math.max(0, this.landDip - timeDelta * 4.5);

    // Gravity & Velocity Clamping
    v.y -= this.gravity * (this.fastFalling ? 1.5 : 1);
    const minFall = this.fastFalling ? -this.maxFall * 1.5 : -this.maxFall;
    v.y = clamp(v.y, minFall, this.maxRise);

    // Y-Axis Ground Clamp
    this.pos3D.y = clamp(this.pos3D.y, this.floorY, 10);

    // Snappy cut burst + responsive mid-air steering
    const airFactor = isGrounded ? 1 : .55;
    const boost = 1 + this.cutBoost * .42;
    v.x = this.facingDir * this.moveSpeed * airFactor * boost;

    // X-Axis Track Wall Bounce
    const MAX_X = 12;
    if (this.pos3D.x >= MAX_X && this.facingDir > 0) {
      triggerCut(-1, false);
    } else if (this.pos3D.x <= -MAX_X && this.facingDir < 0) {
      triggerCut(1, false);
    }

    // Speed-synced run cycle & subtle stride hop
    const runRate = 11 + (state.speed || .65) * 14;
    if (isGrounded) {
      this.stridePhase += timeDelta * runRate;
    }
    const frame = isGrounded ? (Math.floor(this.stridePhase) % this.frames.length) : 0;
    this.frame = frame;
    this.mesh = this.frames[frame];

    // Comedic snout-up tilt when sprinting/cutting, extra tilt on jetpack rise, nose-dive on fast-fall
    let targetBank = 0;
    if (this.fastFalling) {
      targetBank = -.22;
    } else if (!isGrounded && v.y > .04) {
      targetBank = .22;
    } else if (this.facingDir !== 0) {
      targetBank = .14 + this.cutBoost * .14;
    }
    this.rotation3D.z = lerp(this.rotation3D.z, targetBank, .22);
    this.rotation3D.y -= .42 * this.facingDir;
    this.rotation3D.y = clamp(this.rotation3D.y, 0, PI);

    // Landing squash, dust, slam shockwave stomp & camera thump
    if (isGrounded && !this.wasGrounded) {
      if (this.fastFalling) {
        this.scale3D = vec3(1.42, .62, 1.2);
        dust(this.pos3D.add(vec3(-.5, -.4, 0)));
        dust(this.pos3D.add(vec3(.5, -.4, 0)));
        config.sfx.play('slam');
        state.shake = .45;
        this.landDip = .45;
        this.stompGrace = .12;

        // Slam shockwave opens nearby crates and squashes nearby ground enemies
        for (const o of engineObjects) {
          if (o.destroyed || !o.stompable) continue;
          const dx = Math.abs(o.pos3D.x - this.pos3D.x);
          const dz = Math.abs(o.pos3D.z - this.pos3D.z);
          if (dx <= 3.6 && dz <= 4.5) {
            o.stompBy(this);
          }
        }
      } else {
        this.scale3D = vec3(1.24, .76, 1.08);
        dust(this.pos3D);
        config.sfx.play('bounce');
        state.shake = .25;
        this.landDip = .22;
      }
      this.fastFalling = false;
    }

    // Spring squash-and-stretch smoothly back to normal (with tiny rhythmic stride bounce)
    const strideBounce = isGrounded && this.facingDir !== 0
      ? Math.abs(Math.sin(this.stridePhase * PI * .5)) * .05
      : 0;
    this.scale3D = vec3(
      lerp(this.scale3D.x, 1 - strideBounce * .5, .18),
      lerp(this.scale3D.y, 1 + strideBounce, .18),
      lerp(this.scale3D.z, 1, .18)
    );

    // Shooting Logic (Fires on Jump OR Direction Change)
    if (this.gun && actionTriggered && time - this.lastShot > this.fireDelay) {
      this.lastShot = time;
      this.shoot();
    }

    this.checkCloseCall();

    this.lastV = this.velocity3D
    this.wasGrounded = isGrounded
  }

  checkCloseCall() {
    if (this.recover > 0 || state.gameOver || state.level?.exitReached) return;

    const px = this.pos3D.x;
    const py = this.pos3D.y;

    for (const o of engineObjects) {
      if (o.destroyed || o.grazed) continue;
      if (o.name !== 'obstacle' && o.name !== 'enemy') continue;
      if (o.type === 'crate' || o.type === 'boss') continue;

      // Only evaluate right after the hazard cleanly passes behind Kroki
      const z = o.pos3D.z;
      if (z <= .6 || z > 3.2) continue;
      o.grazed = true;

      if (this.grazeCooldown > 0) continue;

      const dx = Math.abs(o.pos3D.x - px);
      const dy = Math.abs(o.pos3D.y - py);
      let isClose = false;

      if (o.name === 'obstacle') {
        const isHorizontalBar = Math.abs(o.rotation3D.z) < .2;
        if (isHorizontalBar) {
          const halfW = (o.scale3D?.x || 6) * .5 + .4;
          isClose = dx <= halfW && py <= 2.1;
        } else {
          isClose = dx <= 2.1;
        }
      } else if (o.type === 'totem') {
        isClose = dx <= 1.9 && py < 4.2;
      } else {
        isClose = dx <= 2.1 && dy <= 1.6;
      }

      if (isClose) {
        this.grazeCooldown = 1.5;
        addCombo(1);
        const bonus = addScore(50);
        const dodgeDir = px >= o.pos3D.x ? 1 : -1;
        config.sfx?.play('graze');
        grazeSpark(this.pos3D.add(vec3(0, .6, 0)));
        showCloseCall({
          pos3D: this.pos3D.copy(),
          bonus,
          dodgeDir,
        });
        return;
      }
    }
  }

  updateRunToUfo() {
    const ufo = state.level?.ufo;
    if (!ufo) return;

    this.setFlashColor(config.palette.white.col);
    this.recover = 0;

    // Settle onto ground and sprint straight toward the UFO
    const v = this.velocity3D;
    v.y = clamp(v.y - this.gravity, -this.maxFall, this.maxRise);
    this.pos3D.y = clamp(this.pos3D.y, this.floorY, 10);
    const isGrounded = this.pos3D.y <= this.floorY + .01;
    if (isGrounded) v.y = 0;

    this.pos3D.x = lerp(this.pos3D.x, ufo.pos3D.x, .06);
    v.x = 0;
    v.z = -.58;

    // Keep extruded side profile facing cleanly (0 or PI) instead of edge-on PI/2
    const faceY = ufo.pos3D.x >= this.pos3D.x ? 0 : PI;
    this.rotation3D.y = lerp(this.rotation3D.y, faceY, .2);
    this.rotation3D.z = lerp(this.rotation3D.z, .18, .2);

    this.stridePhase += timeDelta * 26;
    const frame = isGrounded ? (Math.floor(this.stridePhase) % this.frames.length) : 0;
    this.frame = frame;
    this.mesh = this.frames[frame];

    const bounce = isGrounded ? Math.abs(Math.sin(this.stridePhase * PI * .5)) * .07 : 0;
    this.scale3D = vec3(
      lerp(this.scale3D.x, 1 - bounce * .5, .2),
      lerp(this.scale3D.y, 1 + bounce, .2),
      lerp(this.scale3D.z, 1, .2)
    );

    if (isGrounded && rand() > .82) {
      dust(vec3(this.pos3D.x, this.pos3D.y - .45, this.pos3D.z + .4));
    }

    // Board the UFO once she reaches it
    if (this.pos3D.z <= ufo.pos3D.z + 6) {
      state.level.ufoBoarded = true;
      spark(this.pos3D.copy());
      config.sfx?.play('teleport');
      this.hide();
    }
  }

  onStomp() {
    this.stompGrace = .15;
    if (this.fastFalling) {
      this.fastFalling = false;
      this.velocity3D.y = .17;
      this.jumpsLeft = Math.max(1, this.jumpsLeft || 0);
      this.scale3D = vec3(1.3, .72, 1.1);
      state.shake = .35;
    }
  }

  render() {
    if (state.level?.exitReached || this.hidden) return

    super.render()
  }

  setVisible(visible) {
    this.mesh = visible ? this.frames[this.frame] : undefined

    const update = (object) => {
      if (!visible) {
        if (object.mesh) object.savedMesh = object.mesh
        object.mesh = undefined
      } else if (object.savedMesh) {
        object.mesh = object.savedMesh
      }

      for (const child of object.children) {
        update(child)
      }
    }

    for (const child of this.children) {
      update(child)
    }
  }

  setFlashColor(color) {
    const update = (object) => {
      object.color = color

      for (const child of object.children) {
        update(child)
      }
    }

    update(this)
  }

  hide() {
    this.hidden = true
    this.setCollision(false, false)
    this.setVisible(false)
  }

  shoot() {
    const from = this.pos3D.add(vec3(0, 0, -.5));

    const toPlayer = from.subtract(render3D.camera.pos);
    const dir = vec3(toPlayer.x, 0, -toPlayer.z).normalize();
    const target = from.add(dir.scale(100));
    target.x = from.x

    const power = state.equipment.raygun.current;
    new Laser(from, target);
    if (power >= 2) {
      new Laser(from.add(vec3(-.3, 0, 0)), target);
    }
    if (power >= 3) {
      new Laser(from.add(vec3(.3, 0, 0)), target);
    }
    if (power >= 4) {
      new Laser(from.add(vec3(0, .3, 0)), target);
    }
    spark(from);
  }

  loseLive(o) {
    if (this.recover > 0 || state.level?.exitReached || state.level?.bossDefeated) return

    if (state.level) state.level.damaged = true;
    resetCombo();
    state.lives -= 1
    this.recover = 2
    config.sfx.play('hurt')
    state.shake = 1

    if (state.lives < 0) {
      this.destroy(o)
      this.hitStop(null, 200)
    } else {
      this.hitStop(null, 100)
    }
  }

  hitStop(callback, delay = 100) {
    if (state.hitStop) return

    setPaused(true)
    state.hitStop = true

    window.setTimeout(() => {
      setPaused(false)
      state.hitStop = false
      if (callback) callback()
    }, delay)
  }

  destroy(killedBy) {

    const name = killedBy?.name
    if (name === 'enemy' || name === 'obstacle') {
      this.killed()
    }
    super.destroy()

  }

  async killed() {
    state.shake = 1
    state.speed = 0
    state.gameOver = time

    if (this.hat) this.hat.flyOff(vec3(.05, .5, .04));
    if (this.jetpack) this.jetpack.flyOff(vec3(.05, .05, .04));
    if (this.gun) this.gun.flyOff(vec3(.09, .20, .08));
    if (this.glasses) this.glasses.flyOff(vec3(.09, .20, .08));
    new Ded(this.pos3D.add(vec3(0, -.3, 1)))

    config.sfx.play('hurt')
    stopMusic()
    state.events.add(.75, () => {
      if (state.mute) return
      playMusic(0, false)
    })

    await wavedash.postScore('HIGH_SCORE', state.score);

    const scoreboardId = keys?.ng?.scoreboards?.HIGH_SCORE;
    if (newgrounds && scoreboardId !== undefined) {
        newgrounds.postScore(scoreboardId, state.score);
    }

  }
}

class PlayerPart extends EngineObject3D {
  constructor(pos, mesh) {
    super(pos, mesh);

    this.emissive = PLAYER_EMISSIVE;
    this.flyingOff = false;
    this.flyGravity = .008;
    this.angularVelocity3D = vec3();
  }

  flyOff(velocity) {
    const parent = this.parent;

    // Convert local position to world position
    const worldPos = parent.pos3D.add(
      this.pos3D.rotateY(parent.rotation3D.y)
    );

    // Detach
    parent.removeChild(this);

    // Preserve position
    this.pos3D = worldPos;

    // Give it movement
    this.velocity3D = velocity;

    this.setCollision(false, false);
    this.angularVelocity3D = vec3(
      rand(-.15, .15),
      rand(.15, .15),
      rand(-.15, .15)
    );

    this.flyingOff = true;
  }

  update() {
    super.update();

    if (!this.flyingOff) return;

    // Apply gravity
    this.velocity3D.y -= this.flyGravity;

    // Spin while airborne
    this.rotation3D = this.rotation3D.add(
      this.angularVelocity3D
    );

    // Floor collision
    const floorY = .15;

    if (this.pos3D.y <= floorY) {
      this.pos3D.y = floorY;

      // Bounce with energy loss
      if (Math.abs(this.velocity3D.y) > .025) {
        this.velocity3D.y = Math.abs(this.velocity3D.y) * .35;

        // Reduce spinning
        this.angularVelocity3D = this.angularVelocity3D.scale(.6);
      }
      else {
        // Come to rest
        this.velocity3D.y = 0;
        this.velocity3D.x *= .8;
        this.velocity3D.z *= .8;

        this.angularVelocity3D = vec3();
      }
    }
  }
}


class JetPack extends PlayerPart {
  constructor(pos) {
    let jetPack = buildExtrude(tile(24, config.tileSize), vec2(.6), .2);
    let jetPackActive = buildExtrude(tile(25, config.tileSize), vec2(.6), .2);
    super(pos.add(vec3(-.5, -.5, 0)), jetPack)
    this.rotation3D.y = PI / 2
    this.baseY = -.1;

    this.spark = 0;
    this.meshes = [jetPack, jetPackActive];

  }

  update() {
    super.update();

    if (this.flyingOff || this.parent?.hidden) return;

    const p = this.parent;
    const frameOffset = (p && p.frame === 1) ? 0 : .1;

    this.pos3D.y = this.baseY + frameOffset;

    if (this.spark > 0) {
      this.spark -= timeDelta;
      this.mesh = this.meshes[1]

      if ((time * 60 | 0) % 2 === 0) {
        const exhaustPos = this.parent.pos3D.add(
          this.pos3D.rotateY(this.parent.rotation3D.y)
        ).add(vec3(0, -.5, 0));

        jetpackFlame(exhaustPos);
        config.sfx?.play('jet');

      }
    } else {
      this.mesh = this.meshes[0]
    }
  }
}


class Gun extends PlayerPart {
  constructor(pos) {
    let gun = buildExtrude(tile(8, config.tileSize), vec2(.6), .3)
    super(pos.add(vec3(.2, .3, 0)), gun)
    this.baseY = -.25;
  }

  update() {
    super.update()
    const p = this.parent;

    const frameOffset = (p && p.frame === 1) ? 0 : .1;
    this.pos3D.y = this.baseY + frameOffset
  }
}

class Glasses extends PlayerPart {
  constructor(pos) {
    let frame = buildExtrude(tile(35, config.tileSize), vec2(.9), .32)
    super(pos.add(vec3(-.24, 0, 0)), frame)
    this.baseY = .42;
  }

  update() {
    super.update()
    const p = this.parent;

    const frameOffset = (p && p.frame === 1) ? 0 : .05;
    this.pos3D.y = this.baseY + frameOffset
  }
}


class Hat extends PlayerPart {
  constructor(pos, t = 32) {
    let hat = buildExtrude(tile(t, config.tileSize), vec2(1), .3)
    super(pos.add(vec3(-.2, -.1, 0)), hat)
    this.baseY = 0.45;
  }

  update() {
    super.update()
    const p = this.parent;

    const frameOffset = (p && p.frame === 1) ? .1 : 0;

    const playerVY = (p && p.velocity3D) ? p.velocity3D.y : 0;
    const jumpLift = playerVY > 0.01 ? 0.12 : 0;

    const targetY = this.baseY + frameOffset + jumpLift;
    this.pos3D.y = lerp(this.pos3D.y, targetY, 0.2);

  }
}
