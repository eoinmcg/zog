import {
  vec2, vec3, timeDelta, clamp, lerp, engineImageFont,
} from 'littlejsengine';

import Baddie from './baddie';
import Alert from './alert';
import config from '../data/config';
import state from '../data/state';
import { addCombo, addScore } from '../helpers/combo';
import { wavePatterns } from '../data/wavePatterns';

// Smooth Catmull-Rom interpolation across a chain of Vector3 control points (u in [0, 1])
function sampleSpline(points, u) {
  const n = points.length - 1;
  if (n <= 0) return points[0].copy();

  const scaled = clamp(u, 0, 1) * n;
  const seg = Math.min(n - 1, Math.floor(scaled));
  const t = scaled - seg;

  const p0 = points[Math.max(0, seg - 1)];
  const p1 = points[seg];
  const p2 = points[Math.min(n, seg + 1)];
  const p3 = points[Math.min(n, seg + 2)];

  const t2 = t * t;
  const t3 = t2 * t;

  const interp = (a, b, c, d) =>
    .5 * (
      (2 * b) +
      (-a + c) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3
    );

  return vec3(
    interp(p0.x, p1.x, p2.x, p3.x),
    interp(p0.y, p1.y, p2.y, p3.y),
    interp(p0.z, p1.z, p2.z, p3.z)
  );
}

export default class Wave extends Baddie {

  constructor(patternName, waveId) {
    const pattern = wavePatterns[patternName];

    if (!pattern) {
      throw new Error(`Unknown wave pattern: ${patternName}`);
    }

    super(pattern.points[0].copy(), {
      animFrames: [48, 49, 50, 51],
      animSpeed: 10,
      health: 0,
      value: 10,
      type: 'drone',
      extrudeBy: .15,
      scale: vec3(1.8),
    });

    this.waveId = waveId;
    this.points = pattern.points;
    this.duration = pattern.duration || 4;
    this.elapsed = 0;

    // Prevent normal Baddie Z scrolling (spline drives full 3D path)
    this.speedFactor = 0;
    this.velocity3D = vec3();

    this.waveCounted = false;
    this.bankAngle = 0;
    this.emissive = 1;
  }

  update() {
    super.update();
    if (this.destroyed) return;

    const prevX = this.pos3D.x;
    this.elapsed += timeDelta;
    const u = this.elapsed / this.duration;

    if (u >= 1) {
      // Escaped off-screen — squad can no longer be wiped
      state.waves.delete(this.waveId);
      this.destroy();
      return;
    }

    const nextPos = sampleSpline(this.points, u);
    nextPos.y = Math.max(1.0, nextPos.y);
    this.pos3D = nextPos;

    // Bank subtly into horizontal curves like a Space Harrier squadron
    const vx = (this.pos3D.x - prevX) / Math.max(timeDelta, .001);
    const targetBank = clamp(-vx * .02, -.22, .22);
    this.bankAngle = lerp(this.bankAngle, targetBank, .14);
    this.rotation3D.z = this.bankAngle;
  }

  destroy(o) {
    if (o && o.name === 'laser') {
      this.checkWave();
    } else if (!this.waveCounted) {
      // Escaped or hit player -> squad wipe no longer possible
      state.waves.delete(this.waveId);
    }

    super.destroy();
  }

  checkWave() {
    if (this.waveCounted) return;
    this.waveCounted = true;

    const wave = state.waves.get(this.waveId);
    if (!wave) return;

    wave.remaining -= 1;

    if (wave.remaining <= 0) {
      state.waves.delete(this.waveId);
      addCombo(3);
      const bonus = addScore(100);
      config.sfx.play('score', false, 1, 1.25, 0);
      new Alert({
        text: `SQUAD WIPED! +${bonus}`,
        pos: vec2(0, 6.2),
        fontSize: .6,
        imageFont: engineImageFont,
        col: 'sky',
        outline: 'black',
        teletype: false,
        ttl: 1.1,
        yVel: .05,
      });
    }
  }
}
