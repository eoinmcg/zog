import { vec3, rand, clamp } from 'littlejsengine';

import state from '../data/state';
import Totem from '../sprites/totem';
import Bat from '../sprites/bat';
import Crate from '../sprites/crate';
import Coin from '../sprites/coin';
import Crawler from '../sprites/crawler';
import Seeker from '../sprites/seeker';
import Skull from '../sprites/skull';
import Meteor from '../sprites/meteor';
import Obstacle from '../sprites/obstacle';

const SPAWN_Z = -115;
const MAX_X = 11.2;

const TIER_GAPS = {
  1: [26, 34],
  2: [21, 28],
  3: [17, 23],
};

function spawnItem(item, x, z, trails, squads, mirror) {
  const y = item.y ?? 1;
  switch (item.type) {
    case 'totem':
      new Totem(vec3(x, 2, z));
      break;
    case 'bat': {
      const squad = item.formation ? (squads.get(item.formation.squadId ?? 0) || null) : null;
      const formation = item.formation
        ? { ...item.formation, ampX: (item.formation.ampX ?? 5.5) * mirror, squad }
        : null;
      new Bat(vec3(x, item.y ?? 3.6, z), formation);
      break;
    }
    case 'crate':
      new Crate(vec3(x, .9, z));
      break;
    case 'coin': {
      const trail = trails.get(item.trailId ?? 0) || null;
      new Coin(vec3(x, y, z), trail);
      break;
    }
    case 'crawler':
      new Crawler(vec3(x, item.y ?? .9, z), item.dir ? item.dir * mirror : null);
      break;
    case 'seeker':
      new Seeker(vec3(x, item.y ?? 2, z));
      break;
    case 'skull':
      new Skull(vec3(x, item.y ?? 3.6, z));
      break;
    case 'meteor': {
      const mx = item.aimPlayer && state.player?.pos3D
        ? clamp(state.player.pos3D.x + (item.x || 0) * mirror, -MAX_X, MAX_X)
        : x;
      new Meteor(vec3(mx, item.y ?? 42, z));
      break;
    }
    case 'obstacle': {
      const angle = item.angle !== undefined && item.angle !== null
        ? item.angle * mirror
        : null;
      new Obstacle(vec3(x, -5, z), item.size ?? 1, item.long ?? 1, item.angles ?? 3, angle);
      break;
    }
  }
}

export default class ChunkDirector {
  constructor(chunks, options = {}) {
    this.chunks = chunks || [];
    this.scrollDist = 0;
    this.nextChunkAt = options.startDist ?? 44; // brief lead-in (~1.1s on L1)
    this.opener = options.opener || null;
    this.pending = [];     // staggered items spawned right as they hit SPAWN_Z
    this.lastChunkId = null;
    this.spawnedCount = 0;
  }

  getTier(percent) {
    if (percent < 30) return 1;
    if (percent < 68) return 2;
    return 3;
  }

  pickChunk(percent) {
    const tier = this.getTier(percent);

    // Optional one-shot tutorial opener (e.g., Level 1 stomp-practice crates)
    if (this.opener && this.spawnedCount === 0) {
      return this.opener;
    }

    // Open main flow with the level's signature Tier 1 warm-up chunk
    const firstMainIdx = this.opener ? 1 : 0;
    if (this.spawnedCount === firstMainIdx) {
      const opener = this.chunks.find(c => c.tier === 1);
      if (opener) return opener;
    }

    let pool = this.chunks.filter(c => c.tier === tier);
    if (!pool.length) pool = this.chunks;

    const filtered = pool.length > 1
      ? pool.filter(c => c.id !== this.lastChunkId)
      : pool;

    return filtered[Math.floor(Math.random() * filtered.length)];
  }

  queueChunk(chunk) {
    const mirror = chunk.mirror !== false && Math.random() < .5 ? -1 : 1;
    const jitter = chunk.jitterX ? rand(-chunk.jitterX, chunk.jitterX) : 0;

    // Group coins by trailId so each sightline triggers rising chimes & CLEAN SWEEP!
    // Group formation bats by squadId so wiping the full formation awards SQUAD WIPED!
    const trails = new Map();
    const squads = new Map();
    for (const item of chunk.items) {
      if (item.type === 'coin') {
        const tid = item.trailId ?? 0;
        const existing = trails.get(tid);
        if (existing) existing.total += 1;
        else trails.set(tid, { total: 1, collected: 0 });
      } else if (item.type === 'bat' && item.formation) {
        const sid = item.formation.squadId ?? 0;
        const existing = squads.get(sid);
        if (existing) existing.total += 1;
        else squads.set(sid, { total: 1, killed: 0, failed: false });
      }
    }

    // Normalize relative Z so the front-most item starts at offset 0
    let maxRelZ = -Infinity;
    let minRelZ = Infinity;
    for (const item of chunk.items) {
      const relZ = item.z ?? 0;
      if (relZ > maxRelZ) maxRelZ = relZ;
      if (relZ < minRelZ) minRelZ = relZ;
    }
    if (!isFinite(maxRelZ)) maxRelZ = 0;
    if (!isFinite(minRelZ)) minRelZ = 0;

    // Pre-compute world X and relative Z for tall blockers so ground coins never get shadowed behind them
    const blockers = [];
    for (const item of chunk.items) {
      const isTallBlocker =
        item.type === 'totem' ||
        (item.type === 'obstacle' && item.angle !== 0);
      if (!isTallBlocker) continue;
      blockers.push({
        x: clamp(item.x * mirror + jitter, -MAX_X, MAX_X),
        z: item.z ?? 0,
      });
    }

    const baseDist = this.scrollDist;
    for (const item of chunk.items) {
      const relZ = item.z ?? 0;
      const offsetFromFront = maxRelZ - relZ; // >= 0, increases further down the track
      let x = clamp(item.x * mirror + jitter, -MAX_X, MAX_X);

      // Keep ground coins clear of tall obstacles (never obscured right behind one)
      if (item.type === 'coin' && (item.y ?? 1) < 2.5) {
        for (const b of blockers) {
          const dz = relZ - b.z; // negative = coin is behind the obstacle
          const dx = x - b.x;
          if (dz <= 6 && dz >= -14 && Math.abs(dx) < 3.4) {
            const pushDir = dx === 0 ? (b.x > 0 ? -1 : 1) : Math.sign(dx);
            x = clamp(b.x + pushDir * 3.6, -10.5, 10.5);
          }
        }
      }

      this.pending.push({
        triggerDist: baseDist + offsetFromFront,
        item,
        x,
        trails,
        squads,
        mirror,
      });
    }

    // Sort ascending so we pop from the front efficiently
    this.pending.sort((a, b) => a.triggerDist - b.triggerDist);

    this.lastChunkId = chunk.id;
    this.spawnedCount += 1;

    const chunkLength = Math.max(18, maxRelZ - minRelZ);
    const [minGap, maxGap] = TIER_GAPS[chunk.tier] || [16, 22];
    this.nextChunkAt = baseDist + chunkLength + rand(minGap, maxGap);
  }

  update(dt, percent) {
    if (!this.chunks.length) return;

    this.scrollDist += (state.speed || .65) * 60 * dt;

    // Queue next chunk once we reach its anchor (stop before portal at 93%)
    if (percent < 93 && this.scrollDist >= this.nextChunkAt) {
      const chunk = this.pickChunk(percent);
      if (chunk) this.queueChunk(chunk);
    }

    // Spawn only items that have reached the spawn horizon (keeps active object count low)
    let i = 0;
    while (i < this.pending.length && this.pending[i].triggerDist <= this.scrollDist) {
      const entry = this.pending[i];
      const overshoot = this.scrollDist - entry.triggerDist;
      spawnItem(entry.item, entry.x, SPAWN_Z + overshoot, entry.trails, entry.squads, entry.mirror);
      i++;
    }
    if (i > 0) {
      this.pending.splice(0, i);
    }
  }
}
