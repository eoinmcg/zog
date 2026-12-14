import {
  EngineObject3D, Mesh, TextureInfo, buildGrid,
  createCanvasContext, vec2, vec3, clamp, WHITE,
} from 'littlejsengine';

import config from '../data/config';
import state from '../data/state';

const PERIOD = 10;
const HILL_PERIOD = 80; // multiple of PERIOD so hills & textures wrap seamlessly together
const Z_MIN = -360;
const Z_MAX = 40;
const LENGTH = Z_MAX - Z_MIN; // 400 = 5 * HILL_PERIOD = 40 * PERIOD
const Z_CENTER = (Z_MIN + Z_MAX) / 2; // -160
const REPEAT_Z = LENGTH / PERIOD; // 40
const OUTER_HALF_W = 140;
const OUTER_REPEAT_X = (OUTER_HALF_W * 2) / PERIOD; // 28
const GRID_SEG_X = 56;
const GRID_SEG_Z = 40;
const CELL_X = (OUTER_HALF_W * 2) / GRID_SEG_X; // 5.0 (exact vertex at x = ±15)
const CELL_Z = LENGTH / GRID_SEG_Z;             // 10
const TRACK_HALF_W = 12.8; // 256px texture => 10px per world unit, lane rails sit at x = ±12

const HILL_PROFILES = {
  alien:     { style: 'rolling', startX: 15, rampW: 18, amp: 9,  freq: 1 },
  tunnel:    { style: 'flat',    startX: 15, rampW: 18, amp: 0,  freq: 1 }, // stays flat inside tunnel walls
  desert:    { style: 'mesa',    startX: 15, rampW: 16, amp: 15, freq: 1 }, // stepped Mars canyon mesas
  night:     { style: 'jagged',  startX: 15, rampW: 16, amp: 14, freq: 1 }, // sharp haunted mountain crags
  swamp:     { style: 'rolling', startX: 15, rampW: 16, amp: 12, freq: 2 }, // mossy bioluminescent swamp mounds
  spaceport: { style: 'berms',   startX: 22, rampW: 18, amp: 5,  freq: 1 }, // sleek terraced runway berms
};

const outerMeshCache = new Map();
let trackMesh;
const textureCache = new Map();

function resolveHillProfile(theme, opts = {}) {
  const base = HILL_PROFILES[theme] || HILL_PROFILES.alien;
  return {
    style:  opts.hillStyle  ?? base.style,
    startX: opts.hillStartX ?? base.startX,
    rampW:  opts.hillRampW  ?? base.rampW,
    amp:    opts.hillAmp    ?? base.amp,
    freq:   Math.max(1, Math.round(opts.hillFreq ?? base.freq)),
  };
}

function hillHeight(profile, x, z) {
  if (!profile.amp || profile.style === 'flat') return 0;

  const ax = Math.abs(x);
  if (ax <= profile.startX) return 0;

  const t = clamp((ax - profile.startX) / profile.rampW, 0, 1);
  const ramp = t * t * (3 - 2 * t);

  // Integer harmonics of 2π / HILL_PERIOD guarantee exact seamless wrap
  const k = ((Math.PI * 2) / HILL_PERIOD) * profile.freq;
  const sidePhase = x > 0 ? 1.7 : 0;

  if (profile.style === 'mesa') {
    // Stepped flat-topped canyon plateaus
    const rawZ = Math.sin(z * k + sidePhase) * .65 + Math.sin(z * k * 2 + sidePhase) * .35;
    const rawX = Math.sin(ax * .07 + (x > 0 ? .6 : 2.1)) * .5 + .5;
    const n = clamp((rawZ * .5 + .5) * .65 + rawX * .45, 0, 1);
    const plateau = n > .62 ? 1 : n > .32 ? .52 : .15;
    return ramp * (1.5 + plateau * profile.amp);
  }

  if (profile.style === 'jagged') {
    // Sharp spiked ridges / craggy peaks
    const ridgeZ = 1 - Math.abs(Math.sin(z * k + sidePhase));
    const ridgeZ2 = 1 - Math.abs(Math.sin(z * k * 2 + sidePhase * 1.9));
    const ridgeX = 1 - Math.abs(Math.sin(ax * .09 + (x > 0 ? .5 : 1.8)));
    const peak = Math.pow(ridgeZ * .65 + ridgeZ2 * .35, 1.7) * (.45 + ridgeX * .55);
    return ramp * (.8 + peak * profile.amp);
  }

  if (profile.style === 'berms') {
    // Clean geometric terraced spaceport blast-walls / embankments
    const blockZ = Math.sin(z * k + sidePhase) > -.2 ? 1 : .45;
    const tier = ax > profile.startX + profile.rampW * .75 ? 1 : .55;
    return ramp * blockZ * tier * profile.amp;
  }

  // Default: 'rolling' smooth undulating hills
  const waveZ = Math.sin(z * k + sidePhase) * .6 + Math.sin(z * k * 2 + sidePhase * 2) * .4;
  const waveX = Math.sin(ax * .085 + (x > 0 ? .7 : 2.2)) * .5 + .5;
  return ramp * (1 + (waveZ * .5 + .5) * waveX * profile.amp);
}

function getOuterMesh(profile, useHills) {
  const hasHills = useHills && profile.amp > 0 && profile.style !== 'flat';
  const key = hasHills
    ? `${profile.style}:${profile.amp}:${profile.startX}:${profile.rampW}:${profile.freq}`
    : '__flat__';

  let mesh = outerMeshCache.get(key);
  if (!mesh) {
    if (!hasHills) {
      mesh = buildPlaneMesh(OUTER_HALF_W, 0, OUTER_REPEAT_X, REPEAT_Z);
    } else {
      mesh = buildGrid(
        vec2(OUTER_HALF_W * 2, LENGTH),
        vec2(GRID_SEG_X, GRID_SEG_Z),
        WHITE,
        (x, z) => hillHeight(profile, x, z + Z_CENTER),
        false
      );
      mesh.uvs = mesh.uvs.map(uv => vec2(uv.x * OUTER_REPEAT_X, uv.y * REPEAT_Z));
    }
    outerMeshCache.set(key, mesh);
  }
  return mesh;
}

function buildPlaneMesh(halfW, y, repeatX, repeatZ, segZ = 40) {
  const mesh = new Mesh();
  const dz = (Z_MAX - Z_MIN) / segZ;
  const dv = repeatZ / segZ;
  for (let j = 0; j < segZ; j++) {
    const z0 = Z_MIN + j * dz;
    const z1 = z0 + dz;
    const v0 = j * dv;
    const v1 = v0 + dv;
    mesh.addQuad(
      vec3(-halfW, y, z0),
      vec3(-halfW, y, z1),
      vec3(halfW, y, z1),
      vec3(halfW, y, z0),
      WHITE,
      [
        vec2(0, v0),
        vec2(0, v1),
        vec2(repeatX, v1),
        vec2(repeatX, v0),
      ]
    );
  }
  return mesh;
}

function makeTexture(size, painter) {
  const ctx = createCanvasContext(size);
  painter(ctx, size);
  return new TextureInfo(ctx.canvas, true, true, false);
}

// Deterministic pseudo-random helper so procedural ground patterns never flicker
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawOuterTexture(theme) {
  return makeTexture(128, (ctx, s) => {
    const half = s / 2;

    if (theme === 'alien') {
      // Classic Space Harrier emerald/teal checkerboard
      ctx.fillStyle = '#186862';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#22867a';
      ctx.fillRect(0, 0, half, half);
      ctx.fillRect(half, half, half, half);
      // Subtle pixel grass speckles
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(120,255,190,0.16)' : 'rgba(0,40,40,0.18)';
        ctx.fillRect(hash(i) * s | 0, hash(i + 99) * s | 0, 3, 3);
      }
    } else if (theme === 'tunnel') {
      // Dark industrial steel plating
      ctx.fillStyle = '#18363c';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#1f464e';
      ctx.fillRect(2, 2, half - 4, half - 4);
      ctx.fillRect(half + 2, half + 2, half - 4, half - 4);
      ctx.strokeStyle = '#0e2228';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, s, s);
      ctx.beginPath();
      ctx.moveTo(half, 0); ctx.lineTo(half, s);
      ctx.moveTo(0, half); ctx.lineTo(s, half);
      ctx.stroke();
    } else if (theme === 'desert') {
      // Mars sand bands & pebbles
      ctx.fillStyle = '#c87e70';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#b76c5f';
      ctx.fillRect(0, 0, s, half);
      // Subtle diagonal wind ripples
      ctx.fillStyle = 'rgba(255,215,195,0.18)';
      for (let y = 8; y < s; y += 16) {
        ctx.fillRect(0, y, s, 3);
      }
      // Small scattered craters/pebbles
      for (let i = 0; i < 24; i++) {
        const x = hash(i * 3) * s;
        const y = hash(i * 7 + 11) * s;
        const r = 2 + hash(i * 5) * 4;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(90,40,35,0.28)' : 'rgba(255,220,200,0.2)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'night') {
      // Moonlit dark stone flagstones
      ctx.fillStyle = '#382a42';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#473654';
      ctx.fillRect(3, 3, half - 6, half - 6);
      ctx.fillRect(half + 3, 3, half - 6, half - 6);
      ctx.fillRect(3, half + 3, half - 6, half - 6);
      ctx.fillRect(half + 3, half + 3, half - 6, half - 6);
      // Faint glowing moss cracks
      ctx.strokeStyle = 'rgba(180,120,240,0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
    } else if (theme === 'swamp') {
      // Bioluminescent lavender-marsh ground (light enough for dark totems & crates to pop)
      ctx.fillStyle = '#745c9c';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#866db0';
      ctx.fillRect(0, 0, half, half);
      ctx.fillRect(half, half, half, half);
      // Glowing cyan & magenta fungal moss spots
      for (let i = 0; i < 32; i++) {
        const x = hash(i * 5 + 3) * s;
        const y = hash(i * 9 + 17) * s;
        const r = 2 + hash(i * 7) * 4.5;
        ctx.fillStyle = i % 3 === 0
          ? 'rgba(255,130,235,0.24)'
          : i % 3 === 1
            ? 'rgba(100,255,225,0.22)'
            : 'rgba(150,255,120,0.18)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Spaceport dark tarmac with subtle grid seams
      ctx.fillStyle = '#2d2838';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#352f42';
      ctx.fillRect(0, 0, half, half);
      ctx.fillRect(half, half, half, half);
      ctx.strokeStyle = 'rgba(130,170,255,0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, s, s);
    }
  });
}

function drawTrackTexture(theme) {
  return makeTexture(256, (ctx, s) => {
    const railW = 10; // sits right at x = ±12 (outer edge x = ±12.8)

    if (theme === 'alien') {
      // Alienopolis teal-emerald runner lane with bright energy edge rails
      ctx.fillStyle = '#114d4c';
      ctx.fillRect(0, 0, s, s);
      // Alternating subtle bands for strong speed feel
      ctx.fillStyle = '#165e5b';
      ctx.fillRect(0, 0, s, s / 2);
      // Subtle lane grid lines
      ctx.strokeStyle = 'rgba(90,255,210,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s * .5, 0); ctx.lineTo(s * .5, s);
      ctx.moveTo(0, 0); ctx.lineTo(s, 0);
      ctx.moveTo(0, s / 2); ctx.lineTo(s, s / 2);
      ctx.stroke();
      // Glowing cyan/lime lane borders at x = ±12
      ctx.fillStyle = '#55ffbb';
      ctx.fillRect(2, 0, railW, s);
      ctx.fillRect(s - railW - 2, 0, railW, s);
      ctx.fillStyle = '#0a2d2e';
      ctx.fillRect(0, 0, 2, s);
      ctx.fillRect(s - 2, 0, 2, s);
    } else if (theme === 'tunnel') {
      // Industrial tunnel deck plating with caution-striped borders
      ctx.fillStyle = '#142a30';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#1a363d';
      ctx.fillRect(14, 4, s - 28, s / 2 - 8);
      ctx.fillRect(14, s / 2 + 4, s - 28, s / 2 - 8);
      // Yellow/black hazard edge stripes at x = ±12
      for (let y = 0; y < s; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? '#e5b82e' : '#1b1b1b';
        ctx.fillRect(2, y, railW, 32);
        ctx.fillRect(s - railW - 2, y, railW, 32);
      }
    } else if (theme === 'desert') {
      // Packed terracotta canyon path with rocky borders
      ctx.fillStyle = '#ab6256';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#9d584d';
      ctx.fillRect(0, 0, s, s / 2);
      // Subtle wheel/boot ruts
      ctx.fillStyle = 'rgba(70,30,25,0.22)';
      ctx.fillRect(s * .28, 0, 14, s);
      ctx.fillRect(s * .72 - 14, 0, 14, s);
      // Weathered ochre/sandstone lane borders at x = ±12
      ctx.fillStyle = '#f2be9a';
      ctx.fillRect(2, 0, railW, s);
      ctx.fillRect(s - railW - 2, 0, railW, s);
      // Periodic sandstone dashes
      ctx.fillStyle = '#6e3830';
      for (let y = 0; y < s; y += 64) {
        ctx.fillRect(2, y, railW, 8);
        ctx.fillRect(s - railW - 2, y, railW, 8);
      }
    } else if (theme === 'night') {
      // Spooky moonlit flagstone road with violet rune borders
      ctx.fillStyle = '#2b1e36';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#362644';
      for (let row = 0; row < 4; row++) {
        const y = row * 64;
        const offset = (row % 2) * 32;
        for (let col = -1; col < 5; col++) {
          ctx.fillRect(col * 64 + offset + 3, y + 3, 58, 58);
        }
      }
      // Glowing lavender/plum edge rails at x = ±12
      ctx.fillStyle = '#c978ff';
      ctx.fillRect(2, 0, railW, s);
      ctx.fillRect(s - railW - 2, 0, railW, s);
      ctx.fillStyle = '#1a1022';
      ctx.fillRect(railW + 2, 0, 3, s);
      ctx.fillRect(s - railW - 5, 0, 3, s);
    } else if (theme === 'swamp') {
      // Lighter violet-moss trail with glowing fungal edge rails
      ctx.fillStyle = '#69538f';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#7b64a3';
      ctx.fillRect(0, 0, s, s / 2);
      // Glowing magenta/cyan lane edge rails
      ctx.fillStyle = '#ff66e5';
      ctx.fillRect(2, 0, railW, s);
      ctx.fillRect(s - railW - 2, 0, railW, s);
      ctx.fillStyle = '#4ff0ff';
      for (let y = 16; y < s; y += 48) {
        ctx.fillRect(2, y, railW, 12);
        ctx.fillRect(s - railW - 2, y, railW, 12);
      }
    } else {
      // Spaceport tarmac runway with neon edge lights
      ctx.fillStyle = '#231f2e';
      ctx.fillRect(0, 0, s, s);
      // Subtle asphalt seam every half-period
      ctx.fillStyle = '#2a2538';
      ctx.fillRect(14, 0, s - 28, s / 2);
      // Crisp neon cyan/pink runway edge strips at x = ±12
      ctx.fillStyle = '#4af0ff';
      ctx.fillRect(2, 0, railW, s);
      ctx.fillRect(s - railW - 2, 0, railW, s);
      // Runway edge beacon ticks
      ctx.fillStyle = '#ff5ca8';
      for (let y = 16; y < s; y += 64) {
        ctx.fillRect(2, y, railW, 18);
        ctx.fillRect(s - railW - 2, y, railW, 18);
      }
    }
  });
}

function drawNeutralOuterTexture() {
  return makeTexture(128, (ctx, s) => {
    const half = s / 2;
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, half, half);
    ctx.fillRect(half, half, half, half);
  });
}

function drawNeutralTrackTexture() {
  return makeTexture(256, (ctx, s) => {
    const railW = 10;
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#cccccc';
    ctx.fillRect(0, 0, s, s / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 0, railW, s);
    ctx.fillRect(s - railW - 2, 0, railW, s);
  });
}

function getThemeTextures(theme, perLevelThemes) {
  const key = perLevelThemes ? theme : '__neutral__';
  let cached = textureCache.get(key);
  if (!cached) {
    cached = perLevelThemes
      ? {
          outer: drawOuterTexture(theme),
          track: drawTrackTexture(theme),
        }
      : {
          outer: drawNeutralOuterTexture(),
          track: drawNeutralTrackTexture(),
        };
    textureCache.set(key, cached);
  }
  return cached;
}

export function getGroundConfig(level = state.level) {
  return {
    ...config.ground,
    ...(level?.ground || {}),
  };
}

export default class Ground extends EngineObject3D {
  constructor(theme = 'alien', groundCol = WHITE) {
    const opts = getGroundConfig();
    const usePattern = opts.scrollingPattern !== false;
    const useLaneBorders = opts.laneBorders !== false;
    const useThemes = opts.perLevelThemes !== false;
    const useHills = opts.outerHills !== false;

    const effectiveTheme = useThemes ? (opts.theme || theme) : 'alien';
    const profile = resolveHillProfile(effectiveTheme, opts);
    const hasHills = useHills && profile.amp > 0 && profile.style !== 'flat';
    const outerMesh = getOuterMesh(profile, useHills);
    const textures = (usePattern || useLaneBorders)
      ? getThemeTextures(effectiveTheme, useThemes)
      : null;

    super(vec3());
    this.theme = effectiveTheme;
    this.hillProfile = profile;
    this.hasHills = hasHills;
    this.shouldScroll = usePattern || useLaneBorders || hasHills;
    this.wrapPeriod = hasHills ? HILL_PERIOD : PERIOD;
    this.castShadow = false;
    state.level.groundObj = this;

    const tint = useThemes ? WHITE : groundCol;
    const outerZ = hasHills ? Z_CENTER : 0;
    this.outer = new EngineObject3D(
      vec3(0, 0, outerZ),
      outerMesh,
      usePattern ? textures.outer : undefined,
      usePattern ? tint : groundCol
    );
    this.outer.castShadow = false;
    this.outer.receiveShadow = true;
    this.addChild(this.outer);

    if (useLaneBorders) {
      trackMesh ||= buildPlaneMesh(TRACK_HALF_W, .03, 1, REPEAT_Z);
      this.track = new EngineObject3D(vec3(), trackMesh, textures.track, tint);
      this.track.castShadow = false;
      this.track.receiveShadow = true;
      this.addChild(this.track);
    }

    this.offset = 0;
  }

  getHeightAt(x, z) {
    if (!this.hasHills) return 0;
    const localZ = z - this.pos3D.z;
    const gx = (x + OUTER_HALF_W) / CELL_X;
    const gz = (localZ - Z_MIN) / CELL_Z;
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const tx = gx - ix;
    const tz = gz - iz;

    const x0 = ix * CELL_X - OUTER_HALF_W;
    const x1 = x0 + CELL_X;
    const z0 = iz * CELL_Z + Z_MIN;
    const z1 = z0 + CELL_Z;

    // Exact triangle interpolation matching buildGrid's addQuad strip split [a, b, d, c]
    const h00 = hillHeight(this.hillProfile, x0, z0);
    const h10 = hillHeight(this.hillProfile, x1, z0);
    const h01 = hillHeight(this.hillProfile, x0, z1);
    const h11 = hillHeight(this.hillProfile, x1, z1);

    return (tx + tz <= 1)
      ? h00 + tx * (h10 - h00) + tz * (h01 - h00)
      : h11 + (1 - tx) * (h01 - h11) + (1 - tz) * (h10 - h11);
  }

  update() {
    if (!this.shouldScroll) return;
    if (!state.gameOver && !state.level.exitReached) {
      this.offset = (this.offset + state.speed) % this.wrapPeriod;
    }
    this.pos3D.z = this.offset;
  }
}
