import {
  vec3, rand, sin, time, PI,
} from 'littlejsengine';
import Baddie from './baddie';
import config from '../data/config';
import state from '../data/state';
import { fire, spark } from '../helpers/particles';

export default class Bat extends Baddie {
  constructor(pos) {
    super(pos, {
      // animFrames: [43, 44],
      animFrames: [45, 46, 47],
      animSpeed: 3,
      health: 0,
      value: 10,
      type: 'skull',
      scale: vec3(2)
    });

    this.minY = this.scale3D.y * .5 + .25;
    this.bobSpeed = rand(2, 4);
    this.bobHeight = rand(1, 2.2);
    this.bobPhase = rand(0, PI * 2);
    this.baseY = Math.max(this.pos3D.y, this.minY + this.bobHeight);
  }

  update() {
    // this.velocity3D.z = state.speed * this.speedFactor;

    super.update();

    const bob = sin(time * this.bobSpeed + this.bobPhase);
    this.pos3D.y = Math.max(this.minY, this.baseY + bob * this.bobHeight);
    this.rotation3D.z = bob * .15;

    if (rand() > (config.lowQuality ? .94 : .85)) { spark(this.pos3D) }
  }
}

