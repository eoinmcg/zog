import {
  EngineObject3D, buildExtrude, buildText3D,
  vec2, vec3, time, rand, tile,
  RED, BLACK, WHITE,
} from 'littlejsengine';

import config from '../data/config';
import state from '../data/state';
import { portalParticles } from '../helpers/particles';

const RING_COUNT = 8;
const MAX_SIZE = 50;
const SPEED = .2;

let ringMesh;
let exitSignMesh;

export default class Portal extends EngineObject3D {
  static preloadMeshes() {
    ringMesh ||= buildExtrude(
      tile(0, config.tileSize),
      vec2(1),
      .05
    );
    exitSignMesh ||= buildText3D('EXIT', 3, 1);
  }

  constructor() {
    super(vec3(0, -50, -200));

    this.name = 'portal';

    this.rings = [];
    this.castShadow = false;
    this.particleFrame = 0;

    this.size3D = vec3(30, 20, 4);
    this.velocity3D.z = state.speed;
    this.setCollision(true, true);

    Portal.preloadMeshes();

    const colA = config.palette.yellow.col,
      colB = config.palette.plum.col;
    const ringCount = config.lowQuality ? 5 : RING_COUNT;

    for (let i = 0; i < ringCount; i++) {
      const ring = new EngineObject3D(
        vec3(0, 0, i * .02),
        ringMesh
      );

      ring.color = i % 2 ? colA : colB;
      // ring.emissive = 1;
      ring.pixelated = true;
      ring.castShadow = false;
      ring.receiveShadow = false;

      this.addChild(ring);
      this.rings.push(ring);
    }

    this.exitSign = this.addChild(
      new EngineObject3D(
        vec3(0, 30, 1),
        exitSignMesh)
    );

    this.exitSign.emissive = 1;
    this.exitSign.pixelated = true;
    this.exitSign.castShadow = false;
    this.exitSign.color = WHITE;
  }

  update() {
    super.update();

    if (this.pos3D.y < 0) this.pos3D.y += .3;

    const particleInterval = config.lowQuality ? 14 : 8;
    if (++this.particleFrame % particleInterval === 0) {
      this.emitParticles();
    }

    this.exitSign.pos3D.y = 30 + Math.sin(time * 4) * .5;

    const t = time * SPEED;
    const count = this.rings.length;
    const step = 1 / count;

    for (let i = 0; i < count; i++) {
      const ring = this.rings[i];

      const progress = (t + i * step) % 1;
      const size = Math.max(.001, progress * MAX_SIZE);

      ring.scale3D.x = size;
      ring.scale3D.y = size;
      ring.scale3D.z = size;

      ring.pos3D.z = -progress * 2;
      ring.rotation3D.z += .01;
    }

    if (state.player && !state.level.exitReached && (this.pos3D.z >= state.player.pos3D.z)) {
        this.playerEnters(state.player);
    }
  }

  collideWithObject(o) {
    if (state.level.exitReached === true) return;
    if (o.name === 'player') {
      this.playerEnters(o);
    } else if (o?.type === 'baddie') {
      o.destroy();
    }
  }

  playerEnters(o) {
      o.hide();
      o.destroy();
      state.speed = 0;
      state.level.exitReached = true;
      if (!state.level.damaged) {
        config.medalByKey?.untouchable?.unlock();
      }
      state.level.portalExitPos = this.pos3D.copy().add(vec3(0, 0, -5));

      state.events.add(.1, () => {
        config.sfx.play('teleport');
      });

      state.events.add(1, () => {
        state.currentLevel += 1;
        state.level.exitReached = false;
        config.sceneManager.changeScene('Shop');
        this.destroy();
      });


  }

  emitParticles() {
    const radius = 5 * this.scale3D.x;

    const y = rand(-1, 1);
    const angle = rand(0, Math.PI * 2);
    const r = Math.sqrt(1 - y * y);

    const pos = vec3(
      this.pos3D.x + r * Math.cos(angle) * radius,
      this.pos3D.y + y * radius,
      this.pos3D.z + r * Math.sin(angle) * radius - 15
    );

    portalParticles(pos);
  }
}
