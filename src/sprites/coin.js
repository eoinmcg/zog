import {
  EngineObject3D, buildExtrude, Light3D,
  tile, vec2, vec3, rand, YELLOW, engineImageFont
} from 'littlejsengine'

import config from "../data/config";
import state from "../data/state";
import { collect } from "../helpers/particles";
import { addCombo, addScore } from "../helpers/combo";
import Alert from "./alert";

let coinMesh;

export default class Coin extends EngineObject3D {

  constructor(pos, trail = null) {

    coinMesh ||= buildExtrude(tile(20, config.tileSize), vec2(1), .2);
    pos = pos || vec3(rand(-5, 5), 1, -50)

    super(pos, coinMesh)
    this.color = YELLOW
    this.trail = trail;

    this.setCollision(true, false)

    this.size3D = vec3(this.size3D.x * 4)

    this.name = 'coin';
    this.emissive = 1;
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

    addCombo(1);
    addScore(50);
    state.coins += 1
    state.levelCoinsCollected += 1 // per level
    state.runCoinsCollected = (state.runCoinsCollected || 0) + 1

    if (this.trail) {
      this.trail.collected += 1;
      const pitch = 1 + (this.trail.collected - 1) * .12;
      config.sfx.play('alert', false, 1, pitch, 0);

      if (this.trail.collected === this.trail.total) {
        addCombo(3);
        addScore(200);
        state.coins += 2;
        state.levelCoinsCollected += 2;
        state.runCoinsCollected = (state.runCoinsCollected || 0) + 2;
        config.sfx.play('score', false, 1, 1.15, 0);
        new Alert({
          text: 'CLEAN SWEEP! +2C',
          pos: vec2(0, 6.2),
          fontSize: .6,
          imageFont: engineImageFont,
          col: 'yellow',
          outline: 'black',
          teletype: false,
          ttl: 1,
          yVel: .05,
        });
      }
    } else {
      config.sfx.play('alert')
    }

    if (state.runCoinsCollected >= 150) {
      config.medalByKey.bling.unlock();
    }
  }

}
