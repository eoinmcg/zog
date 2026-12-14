import {
  EngineObject3D, buildExtrude,
  tile, vec2, vec3, rand, PI, time,
  RED,
} from 'littlejsengine';

import config from '../data/config';
import state from '../data/state';
import { boom, spark, fire } from '../helpers/particles';
import { addCombo, addScore } from '../helpers/combo';

const extrudeMeshCache = new Map();

function getExtrudeMesh(tileIndex, extrudeBy) {
  const key = `${tileIndex}:${extrudeBy}`;
  let mesh = extrudeMeshCache.get(key);
  if (!mesh) {
    mesh = buildExtrude(tile(tileIndex, config.tileSize), vec2(1), extrudeBy);
    extrudeMeshCache.set(key, mesh);
  }
  return mesh;
}

export default class Baddie extends EngineObject3D {
  constructor(pos, options = {}) {
    const {
      animFrames = [0],
      animSpeed = 8,
      health = 1,
      value = 10,
      scale = vec3(2),
      speed = .1,
      type = 'baddie',
      extrudeBy = .3,
      customMesh = null // <--- Added option for non-tile meshes
    } = options;

    let frames;
    if (customMesh) {
      frames = [customMesh];
    } else {
      frames = animFrames.map(i => getExtrudeMesh(i, extrudeBy));
    }

    pos = pos || vec3(rand(-8, 8), rand(3, 5), -100);

    super(pos, frames[0]);

    this.speed = speed;
    this.velocity3D.z = state.speed;
    this.scale3D = scale;
    this.animFrames = animFrames;
    this.frames = frames;
    this.animSpeed = animSpeed;
    this.frameIndex = 0;

    this.pixelated = true;
    this.name = 'enemy';
    this.type = type;
    this.health = health;
    this.value = value;

    this.setCollision(true, true);
  }

  update() {
    super.update();

    // Continuous loop animation logic
    if (this.animFrames.length > 1) {
      this.frameIndex = Math.floor(time * this.animSpeed) % this.animFrames.length;
      this.mesh = this.frames[this.frameIndex];
    }

    // Face rotation based on position
    this.rotation3D = this.pos3D.x < 0 ? vec3(0, PI, 0) : vec3(0, 0, 0);

    // Despawn boundary check
    if (this.pos3D.z > 9) {
      this.destroy();
    }
  }

  stompBy(player) {
    if (this.destroyed || !this.stompable) return false;
    this.health = 0;
    const hitPos = this.pos3D.copy();
    this.destroy(player);
    boom(hitPos);
    addCombo(2);
    addScore(this.value);
    config.sfx.play('smash');
    config.medalByKey?.stomper?.unlock();
    return true;
  }

  collideWithObject(o) {
    if (this.destroyed) return;
    if (o.name === 'enemy') return;

    if (o.name === 'laser') {
      this.health -= 1;
    }

    if (o.name === 'coin') {
      return
    }

    if (o.name === 'obstacle') {
      return
    }

    if (o.name === 'player') {
      if (this.stompable && (o.fastFalling || o.stompGrace > 0)) {
        if (this.stompBy(o)) {
          o.onStomp();
        }
        return;
      }
      o.loseLive(this);
    }

    if (this.health <= 0) {
      const hitPos = this.pos3D.copy();
      this.destroy(o);
      boom(hitPos);
      addCombo(2);
      addScore(this.value);
    } else {
      this.color = RED;
      spark(this.pos3D);
    }
    config.sfx.play('explosion');
  }
}
