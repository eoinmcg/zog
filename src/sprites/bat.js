import {
  vec2, vec3, rand, sin, time, timeDelta, clamp, PI,
} from 'littlejsengine';
import Baddie from './baddie';
import { showBanner } from './callout';
import config from '../data/config';
import state from '../data/state';
import { spark } from '../helpers/particles';
import { addCombo, addScore } from '../helpers/combo';

export default class Bat extends Baddie {
  constructor(pos, formation = null) {
    super(pos, {
      // animFrames: [43, 44],
      animFrames: [45, 46, 47],
      animSpeed: 3,
      health: 0,
      value: 10,
      type: 'bat',
      scale: vec3(2)
    });

    this.minY = this.scale3D.y * .5 + .15;
    this.size3D = vec3(1.1, 1.1, 1.8);
    this.formation = formation;
    this.squadCounted = false;

    if (state.level?.batGlow) {
      this.emissive = 1;
    }

    if (formation) {
      this.startX = this.pos3D.x;
      this.baseY = Math.max(this.minY, formation.baseY ?? this.pos3D.y);
      this.bobSpeed = formation.bobSpeed ?? 2.6;
      this.bobHeight = formation.bobHeight ?? .7;
      this.bobPhase = formation.phase ?? 0;
      this.elapsed = 0;
    } else {
      this.bobSpeed = rand(2, 4);
      this.bobHeight = rand(1, 2.2);
      this.bobPhase = rand(0, PI * 2);
      this.baseY = Math.max(this.pos3D.y, this.minY + this.bobHeight);
    }
  }

  update() {
    super.update();

    if (this.formation) {
      this.elapsed += timeDelta;
      const f = this.formation;
      const wavePhase = this.elapsed * (f.freqX ?? 2.2) + (f.phase ?? 0);
      const offsetX = Math.sin(wavePhase) * (f.ampX ?? 5.5);
      this.pos3D.x = clamp(this.startX + offsetX, -11.5, 11.5);

      const bob = Math.sin(this.elapsed * this.bobSpeed + this.bobPhase);
      this.pos3D.y = Math.max(this.minY, this.baseY + bob * this.bobHeight);

      // Subtle bank into the horizontal wave (foreshadowing Level 6 swooping squadrons)
      const vxSign = Math.cos(wavePhase) * Math.sign(f.ampX || 1);
      this.rotation3D.z = clamp(-vxSign * .18, -.2, .2);
    } else {
      const bob = sin(time * this.bobSpeed + this.bobPhase);
      this.pos3D.y = Math.max(this.minY, this.baseY + bob * this.bobHeight);
      this.rotation3D.z = bob * .15;
    }

    if (rand() > (config.lowQuality ? .94 : .85)) { spark(this.pos3D) }
  }

  destroy(o) {
    const squad = this.formation?.squad;
    if (squad && squad.total >= 2 && !this.squadCounted) {
      this.squadCounted = true;
      if (!squad.failed && o && o.name === 'laser') {
        squad.killed += 1;
        if (squad.killed >= squad.total) {
          squad.failed = true; // prevent any duplicate award
          addCombo(3);
          const bonus = addScore(100);
          config.sfx.play('score', false, 1, 1.25, 0);
          config.medalByKey?.squad_wiper?.unlock();
          showBanner({
            label: 'SQUAD WIPED!',
            reward: `+${bonus}`,
            accent: 'sky',
            stripe: 'yellow',
            rewardTextCol: 'black',
            ttl: 1.3,
          });
        }
      } else {
        // Escaped off-screen or collided with player -> squad wipe forfeited
        squad.failed = true;
      }
    }

    super.destroy();
  }
}

