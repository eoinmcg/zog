import {
  vec3, rand, sin, time, timeDelta, PI, lerp, clamp,
} from 'littlejsengine';

import Baddie from './baddie';
import config from '../data/config';
import state from '../data/state';
import { fire } from '../helpers/particles';

export default class Skull extends Baddie {
  constructor(pos) {
    super(pos, {
      animFrames: [28],
      animSpeed: 10,
      health: 2,
      value: 10,
      type: 'skull',
      scale: vec3(2)
    });

    this.minY = this.scale3D.y * .5 + .05;
    this.size3D = vec3(1.1, 1.1, 2.0);
    this.bobSpeed = rand(2, 4);
    this.bobHeight = rand(1, 2.2);
    this.bobPhase = rand(0, PI * 2);
    this.baseY = Math.max(this.pos3D.y, this.minY + this.bobHeight);

    // 50% actively home in on Kroki (X + swooping Y dive); 50% keep classic gentle drift
    this.homing = rand() < .5;
    this.homeStrength = this.homing ? .07 : .003;
    this.maxDrift = this.homing ? 12 : 2.5;
    this.startX = this.pos3D.x;

    this.enraged = false;
    this.hitTimer = 0;
    this.hitCooldown = .1; // absorbs simultaneous multi-bolt raygun shots, below player fireDelay (.12)
  }

  update() {
    super.update();

    if (this.hitTimer > 0) {
      this.hitTimer = Math.max(0, this.hitTimer - timeDelta);
    }

    this.velocity3D.z = state.speed * (this.enraged ? 1.25 : 1);

    const player = state.player;
    const bob = sin(time * this.bobSpeed + this.bobPhase);

    if (player && !player.dead) {
      if (this.homing) {
        // Track Kroki tightly until z = -8, then lock trajectory so last-second dodges feel fair
        if (this.pos3D.z < -8) {
          const targetX = clamp(player.pos3D.x, -12, 12);
          this.pos3D.x = lerp(this.pos3D.x, targetX, this.homeStrength);

          // Dive down cleanly to Kroki's body/laser height so it connects & is shootable
          const diveY = Math.max(this.minY, player.pos3D.y + .15);
          this.baseY = lerp(this.baseY, diveY, this.enraged ? .11 : .08);
        }
        this.pos3D.y = Math.max(this.minY, this.baseY + bob * .25);
      } else {
        // Classic gentle drift within original lane
        const targetX = clamp(
          player.pos3D.x,
          this.startX - this.maxDrift,
          this.startX + this.maxDrift
        );
        this.pos3D.x = lerp(this.pos3D.x, targetX, this.homeStrength);
        this.pos3D.y = Math.max(this.minY, this.baseY + bob * this.bobHeight);
      }
    } else {
      this.pos3D.y = Math.max(this.minY, this.baseY + bob * this.bobHeight);
    }

    this.rotation3D.z = bob * .15;

    const fireThresh = this.enraged
      ? (config.lowQuality ? .86 : .72)
      : (config.lowQuality ? .94 : .85);
    if (rand() > fireThresh) {
      fire(this.pos3D);
    }
  }

  collideWithObject(o) {
    if (this.destroyed || o?.destroyed) return;

    if (o.name === 'laser') {
      o.destroy(false);
      if (this.hitTimer > 0) return;
      this.hitTimer = this.hitCooldown;
    }

    const prevHealth = this.health;
    super.collideWithObject(o);

    if (!this.destroyed && this.health < prevHealth && !this.enraged) {
      this.enraged = true;
      this.color = config.palette.pink.col;
      this.emissive = .55;
      this.homing = true;
      this.homeStrength = .095;
      this.velocity3D.z = state.speed * 1.25;
    }
  }
}
