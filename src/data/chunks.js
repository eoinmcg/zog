import { PI } from 'littlejsengine';

// Hand-crafted modular encounter chunks for runner levels.
// Coordinates are relative to the chunk's spawn anchor (z = 0 is the front obstacle line;
// positive z leads in front so coins are clearly visible ahead of hazards, negative z
// extends further down the track). Every chunk can be mirrored (x -> -x) by ChunkDirector.

const COIN_STEP_Z = 5; // tight, punchy coin spacing matching spawnCoins.js

// Tight diagonal or straight coin run starting at (x0, y, z0) with exact 5-unit Z steps
function coinRun(x0, z0, count = 5, stepX = 0.78, y = 1, trailId = 0) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      type: 'coin',
      x: x0 + i * stepX,
      y,
      z: z0 - i * COIN_STEP_Z,
      trailId,
    });
  }
  return out;
}

// Tight parabolic jump arc of coins (5-unit Z spacing, peaks by `arcH` in the middle)
function coinArc(x0, z0, count = 5, stepX = 0, baseY = 1.8, arcH = 2.5, trailId = 0) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    const arch = 4 * t * (1 - t); // 0 -> 1 -> 0
    out.push({
      type: 'coin',
      x: x0 + i * stepX,
      y: baseY + arcH * arch,
      z: z0 - i * COIN_STEP_Z,
      trailId,
    });
  }
  return out;
}

// ============================================================================
// LEVEL 1: ALIENOPOLIS (speed 0.65 -> diag step ~0.77 per 5 Z)
// ============================================================================
// One-shot stomp practice crates spawned right as the "Down in Air to Stomp" hint appears
export const alienStompIntro = {
  id: 'stomp_intro_crates',
  tier: 1,
  mirror: false,
  items: [
    { type: 'crate', x: 0, z: 0 },
    { type: 'crate', x: 3.4, z: -32 },
  ],
};

export const alienChunks = [
  // TIER 1 (0% - 30%): Readable warm-ups teaching zig-zag & tight coin sweeps
  {
    id: 'zigzag_welcome',
    tier: 1,
    jitterX: 1.2,
    items: [
      { type: 'totem', x: -4.4, z: 0 },
      { type: 'totem', x: 4.4, z: -30 },
      { type: 'totem', x: -4.4, z: -60 },
      // Clear approach in front of totem 1, angling cleanly across the open gap
      ...coinRun(2.6, 14, 5, -0.78),
    ],
  },
  {
    id: 'center_gate',
    tier: 1,
    jitterX: 1.5,
    items: [
      { type: 'totem', x: -4.8, z: 0 },
      { type: 'totem', x: 4.8, z: 0 },
      { type: 'totem', x: 0, z: -34 },
      // Gleaming lead-in straight into the wide gate before banking around the splitter
      ...coinRun(0.0, 16, 4, 0.78),
    ],
  },
  {
    id: 'crate_pocket',
    tier: 1,
    jitterX: 1.5,
    items: [
      { type: 'totem', x: -5.0, z: 0 },
      { type: 'totem', x: 5.0, z: -22 },
      { type: 'bat', x: 0, y: 3.5, z: -30 },
      { type: 'crate', x: 0.5, z: -34 },
    ],
  },

  // TIER 2 (30% - 68%): Slaloms, bat formations, barrier cuts & jump arcs
  {
    id: 'totem_slalom',
    tier: 2,
    jitterX: 1,
    items: [
      { type: 'totem', x: -4.6, z: 0 },
      { type: 'totem', x: 4.6, z: -28 },
      { type: 'totem', x: -4.6, z: -56 },
      { type: 'totem', x: 4.6, z: -84 },
      { type: 'bat', x: -2.0, y: 3.6, z: -64 },
      // Unobstructed right-to-center diagonal entering the slalom
      ...coinRun(2.4, 16, 5, -0.78),
    ],
  },
  {
    id: 'bat_v_sweep',
    tier: 2,
    jitterX: 1.2,
    items: [
      { type: 'bat', x: 0, y: 3.2, z: 0 },
      { type: 'bat', x: -5.2, y: 3.8, z: -14 },
      { type: 'bat', x: 5.2, y: 3.8, z: -14 },
      { type: 'totem', x: -6.0, z: -30 },
      { type: 'totem', x: 6.0, z: -30 },
      { type: 'crate', x: 0, z: -38 },
    ],
  },
  {
    id: 'totem_wall_gap',
    tier: 2,
    jitterX: 1.2,
    items: [
      // Wide barrier with a crisp center chute -> center splitter
      { type: 'totem', x: -9.2, z: 0 },
      { type: 'totem', x: -4.6, z: 0 },
      { type: 'totem', x: 4.6, z: 0 },
      { type: 'totem', x: 9.2, z: 0 },
      { type: 'totem', x: 0, z: -34 },
      // Straight runway pointing cleanly into the open center gap
      ...coinRun(0.0, 18, 4, 0.0),
    ],
  },
  {
    id: 'sky_arc_jump',
    tier: 2,
    jitterX: 1.5,
    items: [
      // Flanked crate + high 5-coin jump arc rising well above it
      { type: 'totem', x: -4.6, z: -16 },
      { type: 'totem', x: 4.6, z: -16 },
      { type: 'crate', x: 0, z: -22 },
      { type: 'totem', x: -7.2, z: -40 },
      { type: 'totem', x: 7.2, z: -40 },
      ...coinArc(0, -4, 5, 0, 1.8, 2.4),
    ],
  },

  // TIER 3 (68% - 93%): Climax gauntlets & high-combo payoffs
  {
    id: 'gauntlet_chicane',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Diagonal totem chute shifting across the track + exit bat
      { type: 'totem', x: -8.8, z: 0 },
      { type: 'totem', x: -0.6, z: 0 },
      { type: 'totem', x: -4.6, z: -28 },
      { type: 'totem', x: 3.6, z: -28 },
      { type: 'totem', x: -0.4, z: -56 },
      { type: 'totem', x: 7.8, z: -56 },
      { type: 'bat', x: 3.0, y: 3.5, z: -68 },
      // Centered lead-in straight down the middle of the opening chute
      ...coinRun(-5.8, 12, 5, 0.78),
    ],
  },
  {
    id: 'bat_squadron',
    tier: 3,
    jitterX: 1,
    items: [
      { type: 'bat', x: -6.0, y: 3.2, z: 0 },
      { type: 'bat', x: 0.0, y: 3.8, z: -14 },
      { type: 'bat', x: 6.0, y: 3.2, z: -28 },
      { type: 'totem', x: 0, z: -22 },
      { type: 'crate', x: -4.8, z: -28 },
      { type: 'crate', x: 4.8, z: -46 },
    ],
  },
  {
    id: 'grand_finale',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Weaving colonnade + overhead bat + celebratory crate
      { type: 'totem', x: -6.2, z: 0 },
      { type: 'totem', x: 6.2, z: 0 },
      { type: 'totem', x: -3.2, z: -28 },
      { type: 'totem', x: 8.6, z: -28 },
      { type: 'totem', x: -8.6, z: -56 },
      { type: 'totem', x: 3.2, z: -56 },
      { type: 'bat', x: 1.0, y: 3.5, z: -40 },
      { type: 'crate', x: 0, z: -70 },
      // Wide open center lead-in banking smoothly into the shifted gate
      ...coinRun(-0.8, 14, 5, 0.72),
    ],
  },
];

// ============================================================================
// LEVEL 2: CRAWLSPACE (Dark Tunnel, speed 0.72 -> diag step ~0.70 per 5 Z)
// ============================================================================
const PILLAR = { type: 'obstacle', size: 1, long: 3, angle: PI * .5 };
const BEAM_R = { type: 'obstacle', size: 1, long: 3, angle: PI * .25 };
const BEAM_L = { type: 'obstacle', size: 1, long: 3, angle: -PI * .25 };

export const tunnelChunks = [
  // TIER 1 (0% - 30%): Tunnel pillar weaves & crawler introductions
  {
    id: 'tunnel_pillars_opener',
    tier: 1,
    jitterX: 1.2,
    items: [
      { ...PILLAR, x: -4.8, z: 0 },
      { ...PILLAR, x: 4.8, z: -30 },
      { ...PILLAR, x: -4.8, z: -60 },
      // Clear approach in front of pillar 1
      ...coinRun(2.4, 14, 4, -0.70),
    ],
  },
  {
    id: 'pillar_chute',
    tier: 1,
    jitterX: 1.2,
    items: [
      { ...PILLAR, x: -5.2, z: 0 },
      { ...PILLAR, x: 5.2, z: 0 },
      { type: 'crawler', x: -8.5, z: -28, dir: 1 },
      { ...PILLAR, x: 0, z: -48 },
      // Clean runway straight into the wide tunnel gate
      ...coinRun(-1.0, 16, 4, 0.70),
    ],
  },
  {
    id: 'angled_arch',
    tier: 1,
    jitterX: 1.2,
    items: [
      { ...BEAM_L, x: -7.0, z: 0 },
      { ...BEAM_R, x: 7.0, z: -22 },
      { type: 'crawler', x: 8.0, z: -34, dir: -1 },
      { type: 'crate', x: 0, z: -42 },
    ],
  },

  // TIER 2 (30% - 68%): Chicanes, scissor crawlers, jump bars & slanted lanes
  {
    id: 'pillar_slalom',
    tier: 2,
    jitterX: 1,
    items: [
      { ...PILLAR, x: -4.8, z: 0 },
      { ...PILLAR, x: 4.8, z: -28 },
      { ...PILLAR, x: -4.8, z: -56 },
      { ...PILLAR, x: 4.8, z: -84 },
      { type: 'crawler', x: -8.5, z: -42, dir: 1 },
      // Clear right-to-center diagonal entering the slalom
      ...coinRun(2.2, 16, 5, -0.70),
    ],
  },
  {
    id: 'crawler_scissors',
    tier: 2,
    jitterX: 1,
    items: [
      // Twin crawlers crossing from opposite walls + crate reward
      { ...PILLAR, x: -8.0, z: 0 },
      { ...PILLAR, x: 8.0, z: 0 },
      { type: 'crawler', x: -10.0, z: -18, dir: 1 },
      { type: 'crawler', x: 10.0, z: -34, dir: -1 },
      { type: 'crate', x: 0, z: -52 },
    ],
  },
  {
    id: 'beam_hurdle_jump',
    tier: 2,
    jitterX: 1.2,
    items: [
      // Low horizontal jump bar flanked by wide pillars + high coin arc right over it
      { ...PILLAR, x: -7.4, z: -14 },
      { ...PILLAR, x: 7.4, z: -14 },
      { type: 'obstacle', size: .75, long: 1.0, angle: 0, x: 0, z: -14 },
      { type: 'crawler', x: 8.5, z: -42, dir: -1 },
      ...coinArc(0, -4, 5, 0, 1.8, 2.5),
    ],
  },
  {
    id: 'slanted_corridor',
    tier: 2,
    jitterX: 0.8,
    items: [
      // Parallel slanted crossbeams carving a diagonal lane + patrolling crawler
      { ...BEAM_R, x: -7.2, z: 0 },
      { ...BEAM_R, x: -2.0, z: -28 },
      { ...BEAM_R, x: 3.2, z: -56 },
      { type: 'crawler', x: 8.5, z: -42, dir: -1 },
      // Clear right-side lead-in well away from the slanted beams
      ...coinRun(1.0, 12, 4, 0.70),
    ],
  },

  // TIER 3 (68% - 93%): Climax tunnel gauntlets
  {
    id: 'tunnel_gauntlet',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Shifting pillar gates + exit crawler
      { ...PILLAR, x: -8.8, z: 0 },
      { ...PILLAR, x: -0.4, z: 0 },
      { ...PILLAR, x: -4.6, z: -28 },
      { ...PILLAR, x: 3.8, z: -28 },
      { ...PILLAR, x: -0.4, z: -56 },
      { ...PILLAR, x: 8.0, z: -56 },
      { type: 'crawler', x: -8.0, z: -68, dir: 1 },
      // Centered lead-in straight down the middle of the opening chute
      ...coinRun(-5.6, 12, 5, 0.70),
    ],
  },
  {
    id: 'crawler_ambush',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Arch entrance -> jump hurdle + twin crawlers + crate
      { ...BEAM_L, x: -8.0, z: 0 },
      { ...BEAM_R, x: 8.0, z: 0 },
      { type: 'crawler', x: -9.5, z: -20, dir: 1 },
      { type: 'obstacle', size: .75, long: 1.0, angle: 0, x: 0, z: -44 },
      { type: 'crawler', x: 9.5, z: -60, dir: -1 },
      { type: 'crate', x: 0, z: -74 },
      ...coinArc(0, -34, 5, 0, 1.8, 2.5),
    ],
  },
];

// ============================================================================
// LEVEL 3: A LITTLE SHOWER (Red desert meteor storm, speed 0.78 -> diag step ~0.64)
// ============================================================================
export const showerChunks = [
  // TIER 1 (0% - 30%): First impacts, flanking drops, coin sightlines & early seekers
  {
    id: 'first_impact',
    tier: 1,
    jitterX: 1.5,
    items: [
      { type: 'meteor', x: -4.5, y: 34, z: 0 },
      { type: 'meteor', x: 5.5, y: 48, z: -24 },
      { type: 'crate', x: 0, z: -42 },
      ...coinRun(-2.5, 14, 5, 0.64),
    ],
  },
  {
    id: 'meteor_flank_crates',
    tier: 1,
    jitterX: 1.4,
    items: [
      { type: 'meteor', x: -7.0, y: 36, z: 0 },
      { type: 'meteor', x: 7.0, y: 44, z: -16 },
      { type: 'seeker', x: 2.5, z: -38 },
      { type: 'crate', x: -3.5, z: -50 },
      ...coinRun(0, 14, 5, 0),
    ],
  },
  {
    id: 'sky_tap_seeker',
    tier: 1,
    jitterX: 1.2,
    items: [
      // Targeted drop forces an immediate dodge into twin flanking impacts + seeker
      { type: 'meteor', aimPlayer: true, x: 0, y: 50, z: 0 },
      { type: 'meteor', x: -5.5, y: 30, z: -26 },
      { type: 'meteor', x: 5.5, y: 38, z: -38 },
      { type: 'seeker', x: 0, z: -50 },
      ...coinRun(2.4, 10, 5, -0.64),
    ],
  },

  // TIER 2 (30% - 68%): Sweeping diagonal barrages, crater jump arcs & seeker ambushes
  {
    id: 'diagonal_barrage',
    tier: 2,
    jitterX: 1.2,
    items: [
      { type: 'meteor', x: -7.5, y: 28, z: 0 },
      { type: 'meteor', x: -2.5, y: 36, z: -18 },
      { type: 'meteor', x: 2.5, y: 44, z: -36 },
      { type: 'meteor', x: 7.5, y: 50, z: -54 },
      { type: 'crate', x: -4.0, z: -64 },
      ...coinRun(5.2, 10, 5, -0.64),
    ],
  },
  {
    id: 'crater_hop_arc',
    tier: 2,
    jitterX: 1.0,
    items: [
      // Low center meteor lands early as a jumpable rolling boulder under a 5-coin arc
      { type: 'meteor', x: 0, y: 20, z: -12 },
      { type: 'meteor', x: -7.2, y: 46, z: -26 },
      { type: 'meteor', x: 7.2, y: 46, z: -26 },
      { type: 'seeker', x: -4.5, z: -48 },
      { type: 'seeker', x: 4.5, z: -58 },
      ...coinArc(0, 0, 5, 0, 1.8, 2.6),
    ],
  },
  {
    id: 'crossfire_shower',
    tier: 2,
    jitterX: 1.2,
    items: [
      { type: 'meteor', x: -6.8, y: 34, z: 0 },
      { type: 'meteor', x: 6.8, y: 34, z: -6 },
      { type: 'meteor', aimPlayer: true, x: 0, y: 52, z: -20 },
      { type: 'seeker', x: -6.0, z: -36 },
      { type: 'seeker', x: 6.0, z: -46 },
      { type: 'crate', x: -2.8, z: -62 },
      { type: 'crate', x: 2.8, z: -62 },
      ...coinRun(0, 14, 5, 0),
    ],
  },
  {
    id: 'stomp_field',
    tier: 2,
    jitterX: 1.2,
    items: [
      { type: 'meteor', x: 6.5, y: 42, z: 0 },
      { type: 'seeker', x: -5.5, z: -10 },
      { type: 'meteor', x: -6.5, y: 48, z: -22 },
      { type: 'seeker', x: 5.5, z: -28 },
      { type: 'meteor', aimPlayer: true, x: 0, y: 54, z: -38 },
      { type: 'seeker', x: 0, z: -48 },
      ...coinRun(-2.2, 14, 5, 0.64),
    ],
  },

  // TIER 3 (68% - 93%): Chaotic meteor storm gauntlets & crate jackpots
  {
    id: 'v_storm_gauntlet',
    tier: 3,
    jitterX: .8,
    items: [
      { type: 'meteor', x: 0, y: 24, z: 0 },
      { type: 'meteor', x: -5.2, y: 36, z: -16 },
      { type: 'meteor', x: 5.2, y: 36, z: -16 },
      { type: 'meteor', x: -8.5, y: 48, z: -34 },
      { type: 'meteor', x: 8.5, y: 48, z: -34 },
      { type: 'meteor', aimPlayer: true, x: 0, y: 54, z: -48 },
      { type: 'seeker', x: 0, z: -60 },
      { type: 'crate', x: -4.0, z: -74 },
      { type: 'crate', x: 4.0, z: -74 },
      ...coinArc(0, 10, 5, 0, 1.8, 2.6),
    ],
  },
  {
    id: 'chaos_rain',
    tier: 3,
    jitterX: 1.6,
    items: [
      // Staggered multi-altitude shower keeping ground shaking & lanes shifting
      { type: 'meteor', x: -6.0, y: 28, z: 0 },
      { type: 'meteor', aimPlayer: true, x: 0, y: 48, z: -10 },
      { type: 'meteor', x: 6.2, y: 34, z: -20 },
      { type: 'meteor', x: -2.0, y: 44, z: -32 },
      { type: 'seeker', x: -5.0, z: -40 },
      { type: 'meteor', x: 4.8, y: 26, z: -46 },
      { type: 'meteor', aimPlayer: true, x: 0, y: 56, z: -56 },
      { type: 'seeker', x: 5.0, z: -66 },
      ...coinRun(3.0, 14, 5, -0.64),
    ],
  },
  {
    id: 'meteor_finale_jackpot',
    tier: 3,
    jitterX: .8,
    items: [
      // Dramatic storm into a 3-crate smash jackpot echoing the original finale
      { type: 'meteor', x: -6.5, y: 34, z: 0 },
      { type: 'meteor', x: 6.5, y: 42, z: -14 },
      { type: 'meteor', aimPlayer: true, x: 0, y: 52, z: -28 },
      { type: 'seeker', x: -3.5, z: -42 },
      { type: 'crate', x: -4.5, z: -56 },
      { type: 'crate', x: 0, z: -64 },
      { type: 'crate', x: 4.5, z: -72 },
      ...coinRun(-2.6, 12, 5, 0.64),
    ],
  },
];

// ============================================================================
// LEVEL 4: NIGHT FRIGHT (Moonlit mesa, speed 0.84 -> diag step ~0.60 per 5 Z)
// ============================================================================
const SPIKE = { type: 'obstacle', size: 1, long: 1, angle: PI * .5 };

export const nightChunks = [
  // TIER 1 (0% - 30%): Moonlit spike weaves & skull / crawler intros
  {
    id: 'spike_alley_opener',
    tier: 1,
    jitterX: 1.2,
    items: [
      { ...SPIKE, x: -4.8, z: 0 },
      { ...SPIKE, x: 4.8, z: -28 },
      { ...SPIKE, x: -4.8, z: -56 },
      // Clear approach in front of spike 1
      ...coinRun(2.2, 14, 5, -0.60),
    ],
  },
  {
    id: 'skull_gate',
    tier: 1,
    jitterX: 1.5,
    items: [
      { ...SPIKE, x: -5.2, z: 0 },
      { ...SPIKE, x: 5.2, z: 0 },
      { type: 'skull', x: 0, y: 3.6, z: -28 },
      // Open center approach straight through the gate
      ...coinRun(-0.9, 16, 4, 0.60),
    ],
  },
  {
    id: 'crawler_prowl',
    tier: 1,
    jitterX: 1.2,
    items: [
      { ...SPIKE, x: -6.0, z: 0 },
      { ...SPIKE, x: 6.0, z: -24 },
      { type: 'crawler', x: -9.0, z: -30, dir: 1 },
      { type: 'crate', x: 1.0, z: -44 },
    ],
  },

  // TIER 2 (30% - 68%): Spike slaloms, twin skulls, jump arcs & barrier splits
  {
    id: 'spike_slalom',
    tier: 2,
    jitterX: 1,
    items: [
      { ...SPIKE, x: -4.8, z: 0 },
      { ...SPIKE, x: 4.8, z: -28 },
      { ...SPIKE, x: -4.8, z: -56 },
      { ...SPIKE, x: 4.8, z: -84 },
      { type: 'skull', x: -2.0, y: 3.8, z: -44 },
      // Clear diagonal approach entering the slalom
      ...coinRun(2.2, 16, 5, -0.60),
    ],
  },
  {
    id: 'twin_skulls',
    tier: 2,
    jitterX: 1.2,
    items: [
      { ...SPIKE, x: 0, z: 0 },
      { type: 'skull', x: -5.5, y: 3.4, z: -18 },
      { type: 'skull', x: 5.5, y: 3.8, z: -30 },
      { ...SPIKE, x: -7.5, z: -42 },
      { ...SPIKE, x: 7.5, z: -42 },
      { type: 'crate', x: 0, z: -52 },
    ],
  },
  {
    id: 'moonlight_leap',
    tier: 2,
    jitterX: 1.5,
    items: [
      // Spike-flanked crawler patrol + high 5-coin jump arc right over the lane
      { ...SPIKE, x: -5.2, z: -16 },
      { ...SPIKE, x: 5.2, z: -16 },
      { type: 'crawler', x: -7.5, z: -20, dir: 1 },
      { ...SPIKE, x: -8.0, z: -42 },
      { ...SPIKE, x: 8.0, z: -42 },
      ...coinArc(0, -6, 5, 0, 1.8, 2.6),
    ],
  },
  {
    id: 'spike_wall_split',
    tier: 2,
    jitterX: 1,
    items: [
      // Wide spike wall with a clean center chute -> splitter + flanking skull
      { ...SPIKE, x: -9.2, z: 0 },
      { ...SPIKE, x: -4.8, z: 0 },
      { ...SPIKE, x: 4.8, z: 0 },
      { ...SPIKE, x: 9.2, z: 0 },
      { ...SPIKE, x: 0, z: -34 },
      { type: 'skull', x: 3.5, y: 3.6, z: -46 },
      // Straight center runway leading cleanly into the gap
      ...coinRun(0.0, 18, 4, 0.0),
    ],
  },

  // TIER 3 (68% - 93%): Night Fright climax gauntlets
  {
    id: 'fang_corridor',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Diagonal shifting corridor of white spikes + exit skull
      { ...SPIKE, x: -9.0, z: 0 },
      { ...SPIKE, x: -0.6, z: 0 },
      { ...SPIKE, x: -4.8, z: -28 },
      { ...SPIKE, x: 3.6, z: -28 },
      { ...SPIKE, x: -0.6, z: -56 },
      { ...SPIKE, x: 7.8, z: -56 },
      { type: 'skull', x: 3.4, y: 3.4, z: -68 },
      // Centered lead-in straight down the middle of the corridor
      ...coinRun(-5.6, 12, 5, 0.60),
    ],
  },
  {
    id: 'haunted_gauntlet',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Wide spike entrance -> staggered flaming skulls + opposing crawlers + crate
      { ...SPIKE, x: -7.8, z: 0 },
      { ...SPIKE, x: 7.8, z: 0 },
      { type: 'skull', x: -5.2, y: 3.4, z: -18 },
      { type: 'skull', x: 0.0, y: 4.0, z: -32 },
      { type: 'skull', x: 5.2, y: 3.4, z: -46 },
      { type: 'crawler', x: -9.0, z: -38, dir: 1 },
      { type: 'crawler', x: 9.0, z: -58, dir: -1 },
      { type: 'crate', x: 0, z: -72 },
      // Clear center runway through the wide entrance arch
      ...coinRun(0.0, 16, 5, 0.0),
    ],
  },
];

// ============================================================================
// LEVEL 5: SHROOM SWAMP (Bioluminescent marsh, speed 0.86 -> diag step ~0.58)
// ============================================================================
const TOXIC_POOL = { type: 'obstacle', size: .85, long: 1.0, angle: 0 };
const TOXIC_POOL_SIDE = { type: 'obstacle', size: .8, long: .72, angle: 0 };

// Synchronized glowing bat wave ribbon (simple formation foreshadowing Space Port squadrons)
function batRibbon(x = 0, z0 = 0, count = 4, ampX = 5.5, baseY = 2.2, spacingZ = 9) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      type: 'bat',
      x,
      y: baseY,
      z: z0 - i * spacingZ,
      formation: {
        ampX,
        freqX: 2.1,
        phase: -i * .45,
        baseY,
        bobHeight: .6,
      },
    });
  }
  return out;
}

export const swampChunks = [
  // TIER 1 (0% - 30%): Bubbling toxic pools (sides + center), seekers & occasional totems
  {
    id: 'shroom_grove_opener',
    tier: 1,
    jitterX: 1.0,
    items: [
      { ...TOXIC_POOL_SIDE, x: -6.2, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 6.2, z: -26 },
      { type: 'totem', x: -5.8, z: -50 },
      { type: 'seeker', x: 3.5, z: -48 },
      ...coinRun(2.2, 14, 5, -0.58),
    ],
  },
  {
    id: 'swamp_log_hop',
    tier: 1,
    jitterX: 1.0,
    items: [
      { type: 'totem', x: -8.2, z: -14 },
      { type: 'totem', x: 8.2, z: -14 },
      { ...TOXIC_POOL, x: 0, z: -14 },
      { type: 'crate', x: 0, z: -42 },
      ...coinArc(0, -4, 5, 0, 1.8, 2.5),
    ],
  },
  {
    id: 'seeker_pocket',
    tier: 1,
    jitterX: 1.0,
    items: [
      { ...TOXIC_POOL_SIDE, x: -7.2, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 7.2, z: 0 },
      { type: 'seeker', x: -5.5, z: -26 },
      { type: 'seeker', x: 5.5, z: -40 },
      { type: 'crate', x: 0, z: -52 },
    ],
  },

  // TIER 2 (30% - 68%): Toxic pool slaloms, double center pools & bat formations
  {
    id: 'fungal_slalom',
    tier: 2,
    jitterX: .8,
    items: [
      { ...TOXIC_POOL_SIDE, x: -6.2, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 6.2, z: -26 },
      { ...TOXIC_POOL_SIDE, x: -6.2, z: -52 },
      { ...TOXIC_POOL_SIDE, x: 6.2, z: -78 },
      { type: 'totem', x: 7.5, z: -52 },
      { type: 'bat', x: 1.5, y: 3.4, z: -40 },
      { type: 'seeker', x: -4.5, z: -66 },
      ...coinRun(2.2, 16, 5, -0.58),
    ],
  },
  {
    id: 'double_log_run',
    tier: 2,
    jitterX: .8,
    items: [
      // Two spaced center toxic pools with a sneaky seeker waiting between them (stompable!)
      { ...TOXIC_POOL, x: 0, z: -14 },
      { type: 'totem', x: -8.4, z: -14 },
      { type: 'totem', x: 8.4, z: -14 },
      { type: 'seeker', x: 3.0, z: -34 },
      { ...TOXIC_POOL, x: 0, z: -54 },
      { ...TOXIC_POOL_SIDE, x: -7.8, z: -54 },
      { ...TOXIC_POOL_SIDE, x: 7.8, z: -54 },
      ...coinArc(0, -4, 5, 0, 1.8, 2.5),
    ],
  },
  {
    id: 'spore_swarm',
    tier: 2,
    jitterX: 1,
    items: [
      // Synchronized 4-bat glowing wave formation + side toxic pool & ground crates
      ...batRibbon(0, 0, 4, 6.0, 2.2, 9),
      { ...TOXIC_POOL_SIDE, x: -6.6, z: -24 },
      { type: 'crate', x: 4.5, z: -38 },
      { type: 'crate', x: -4.5, z: -50 },
    ],
  },
  {
    id: 'bat_ribbon_gate',
    tier: 1,
    jitterX: 1,
    items: [
      // Side toxic pools framing a glowing 4-bat ribbon
      { ...TOXIC_POOL_SIDE, x: -7.2, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 7.2, z: 0 },
      ...batRibbon(0, -10, 4, 4.8, 2.3, 9),
      ...coinRun(-1.2, 12, 4, 0.58),
    ],
  },
  {
    id: 'marsh_chute_split',
    tier: 2,
    jitterX: .8,
    items: [
      // Twin side pools funneling through center into a jumpable center pool
      { ...TOXIC_POOL_SIDE, x: -7.4, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 7.4, z: 0 },
      { ...TOXIC_POOL, x: 0, z: -32 },
      ...coinArc(0, -22, 5, 0, 1.8, 2.5),
    ],
  },

  // TIER 3 (68% - 93%): Climax toxic marsh gauntlets
  {
    id: 'neon_bayou_chicane',
    tier: 3,
    jitterX: 0.5,
    items: [
      { ...TOXIC_POOL_SIDE, x: -6.8, z: 0 },
      { type: 'totem', x: 6.4, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 6.8, z: -26 },
      { type: 'totem', x: -6.4, z: -26 },
      { ...TOXIC_POOL, x: 0, z: -54 },
      { type: 'seeker', x: 2.0, z: -42 },
      ...coinRun(-5.0, 12, 5, 0.58),
    ],
  },
  {
    id: 'shroom_finale',
    tier: 3,
    jitterX: 0.5,
    items: [
      // Twin side toxic pools -> 4-bat formation + twin seekers + big center pool & crate
      { ...TOXIC_POOL_SIDE, x: -7.4, z: 0 },
      { ...TOXIC_POOL_SIDE, x: 7.4, z: 0 },
      ...batRibbon(0, -14, 4, 6.2, 2.2, 8),
      { type: 'seeker', x: -6.5, z: -38 },
      { type: 'seeker', x: 6.5, z: -50 },
      { ...TOXIC_POOL, x: 0, z: -64 },
      { type: 'crate', x: 0, z: -82 },
      ...coinArc(0, -54, 5, 0, 1.8, 2.5),
    ],
  },
];
