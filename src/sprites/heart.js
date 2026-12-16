import {
  EngineObject3D, buildExtrude, Light3D,
  tile, vec2, vec3, rand, WHITE
} from 'littlejsengine'

import config from "../data/config";
import state from "../data/state";
import { boom } from "../helpers/particles";
import { addScore } from "../helpers/combo";
import { showBanner } from "./callout";

let heartMesh;

export default class Heart extends EngineObject3D {

  constructor(pos) {

    heartMesh ||= buildExtrude(tile(26, config.tileSize), vec2(1), .2);
    pos = pos || vec3(rand(-5, 5), 1, -50)

    super(pos, heartMesh)
    this.color = WHITE

    this.setCollision(true, false)

    this.size3D = vec3(this.size3D.x * 4)

    this.name = 'life';
    this.emissive = 1;
    if (!config.lowQuality) {
      this.addChild(new Light3D(vec3(), 10, WHITE));
    }

  }

  update() {

    this.rotation3D.y += .1
    this.velocity3D = vec3(0, 0, state.speed);

    super.update()

    if (this.pos3D.z > 10) {
      this.destroy()
    }
  }


  collideWithObject(o) {

    if (o.name !== 'player') return

    this.destroy()
    boom(o.pos3D.add(vec3(0, 0, 3)))

    if (state.lives < config.maxLives) {
      config.sfx.play('alert')
      addScore(50)
      state.lives += 1
    } else {
      config.sfx.play('score')
      const bonus = addScore(150)
      showBanner({
        label: 'MAX LIVES!',
        reward: `+${bonus}`,
        accent: 'grass',
        stripe: 'yellow',
        rewardTextCol: 'black',
        ttl: 1.15,
      });
    }
  }

}

