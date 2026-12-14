import {
  vec3, rand, clamp,
  engineObjects, isOverlapping3D,
} from 'littlejsengine'

import state from '../data/state';
import Coin from '../sprites/coin';

const PATTERNS = [
  'straight',
  'left',
  'right',
  'jump',
  'arc',
];

const COUNT = 6;
const SPACING = 5;
const COIN_CLEARANCE = vec3(4, 3, 5);
const Z_OFFSETS = [-50, -65, -80];
const X_ATTEMPTS = 10;

function buildTrail(pattern, startX, startZ, diagStep) {
  const positions = [];

  for (let i = 0; i < COUNT; i++) {
    let x = startX;
    let y = 1;

    switch (pattern) {
      case 'left':
        x -= i * diagStep;
        break;

      case 'right':
        x += i * diagStep;
        break;

      case 'jump':
        y += i * .45;
        break;

      case 'arc':
        y += Math.sin(i / (COUNT - 1) * Math.PI) * 2.5;
        break;
    }

    // Keep coins within playable area
    x = clamp(x, -10, 10);

    const z = startZ - i * SPACING;
    positions.push(vec3(x, y, z));
  }

  return positions;
}

function getNearbyHazards() {
  const maxZ = Z_OFFSETS[0] + 10;
  const minZ = Z_OFFSETS[Z_OFFSETS.length - 1] - (COUNT - 1) * SPACING - 10;
  const hazards = [];

  for (const o of engineObjects) {
    if (o.destroyed || !o.pos3D) continue;
    if (o.name !== 'obstacle' && o.name !== 'enemy') continue;
    if (o.pos3D.z > maxZ || o.pos3D.z < minZ) continue;

    const size = o.type === 'totem'
      ? vec3(1, 7, 1)
      : vec3(
          o.size3D.x * Math.abs(o.scale3D.x),
          o.size3D.y * Math.abs(o.scale3D.y),
          o.size3D.z * Math.abs(o.scale3D.z)
        );

    hazards.push({
      pos: vec3(o.pos3D.x, o.targetY ?? o.pos3D.y, o.pos3D.z),
      size,
      rot: o.rotation3D,
    });
  }

  return hazards;
}

function countOverlaps(positions, hazards) {
  let overlaps = 0;

  for (const pos of positions) {
    for (const h of hazards) {
      if (isOverlapping3D(pos, COIN_CLEARANCE, h.pos, h.size, undefined, h.rot)) {
        overlaps++;
        break;
      }
    }
  }

  return overlaps;
}

export default function spawnCoins() {
  const pattern = PATTERNS[rand(0, PATTERNS.length) | 0];
  const hazards = getNearbyHazards();

  // Match the player's actual horizontal travel per coin interval
  const moveSpeed = state.player?.moveSpeed || .1;
  const scrollSpeed = state.speed || .7;
  const diagStep = SPACING * (moveSpeed / scrollSpeed);
  const totalDiagX = (COUNT - 1) * diagStep;

  const minX = pattern === 'left' ? Math.max(-8, -10 + totalDiagX) : -8;
  const maxX = pattern === 'right' ? Math.min(8, 10 - totalDiagX) : 8;

  let bestPositions = null;
  let bestOverlaps = Infinity;

  search:
  for (let zi = 0; zi < Z_OFFSETS.length; zi++) {
    const startZ = Z_OFFSETS[zi];

    for (let attempt = 0; attempt < X_ATTEMPTS; attempt++) {
      const startX = (zi === 0 && attempt === 0)
        ? rand(Math.max(-5, minX), Math.min(5, maxX))
        : rand(minX, maxX);

      const positions = buildTrail(pattern, startX, startZ, diagStep);
      const overlaps = countOverlaps(positions, hazards);

      if (overlaps < bestOverlaps) {
        bestOverlaps = overlaps;
        bestPositions = positions;
        if (overlaps === 0) break search;
      }
    }
  }

  const trail = { total: bestPositions.length, collected: 0 };
  for (const pos of bestPositions) {
    new Coin(pos, trail);
  }
}

