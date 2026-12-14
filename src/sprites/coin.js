import {
  EngineObject3D, buildExtrude, Light3D,
  tile, vec2, vec3, rand, YELLOW
} from 'littlejsengine'

import config from "../data/config";
import state from "../data/state";
import { collect } from "../helpers/particles";

let coinMesh;

export default class Coin extends EngineObject3D {

  constructor(pos) {

    coinMesh ||= buildExtrude(tile(20, config.tileSize), vec2(1), .2);
    pos = pos || vec3(rand(-5, 5), 1, -50)

    super(pos, coinMesh)
    this.color = YELLOW

    this.setCollision(true, false)

    this.size3D = vec3(this.size3D.x * 4)

    this.name = 'coin';
    this.emissive = 1;
    if (!config.lowQuality) {
      this.addChild(new Light3D(vec3(), 10, YELLOW));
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
    collect(o.pos3D.add(vec3(0, 0, 0)))
    config.sfx.play('alert')
    state.score += 50
    state.coins += 1
    state.levelCoinsCollected += 1 // per level

    if (state.levelCoinsCollected > 50) {
      config.medalByKey.bling.unlock();
    }
  }

}
