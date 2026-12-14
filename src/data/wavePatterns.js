import { vec3 } from "littlejsengine";

// Space Harrier-style curved swooping formations.
// Each pattern defines a total flight `duration` (seconds) and an array of 3D control
// points interpolated via Catmull-Rom spline in Wave.update(). Formations enter high
// in the distance, swoop down into Kroki's firing zone (y ~ 1.1..2.2), and sweep past.
export const wavePatterns = {
  swoopLeft: {
    duration: 4.0,
    points: [
      vec3(-16, 8.5, -90),
      vec3(-7, 2.2, -58),
      vec3(4, 1.3, -26),
      vec3(11, 1.4, 12),
    ],
  },

  swoopRight: {
    duration: 4.0,
    points: [
      vec3(16, 8.5, -90),
      vec3(7, 2.2, -58),
      vec3(-4, 1.3, -26),
      vec3(-11, 1.4, 12),
    ],
  },

  figureS: {
    duration: 4.4,
    points: [
      vec3(-14, 8.5, -92),
      vec3(7, 2.6, -62),
      vec3(-7, 1.3, -30),
      vec3(6, 1.4, 12),
    ],
  },

  figureSMirror: {
    duration: 4.4,
    points: [
      vec3(14, 8.5, -92),
      vec3(-7, 2.6, -62),
      vec3(7, 1.3, -30),
      vec3(-6, 1.4, 12),
    ],
  },

  diveLoop: {
    duration: 4.2,
    points: [
      vec3(0, 10.5, -92),
      vec3(-6, 1.8, -56),
      vec3(6, 2.2, -24),
      vec3(0, 1.3, 12),
    ],
  },
};

// Backwards-compatible aliases
wavePatterns.left = wavePatterns.swoopLeft;
wavePatterns.right = wavePatterns.swoopRight;
wavePatterns.center = wavePatterns.diveLoop;
