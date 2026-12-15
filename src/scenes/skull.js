import {
  render3D, EngineObject3D,
  Light3D, lerp,
  vec2, vec3, time,
  buildExtrude, tile, hsl, rgb, engineImageFont,
  DirectionalLight3D, ParticleEmitter3D
} from 'littlejsengine';

import config from '../data/config';
import state from '../data/state';
import Scene from "./scene";
import Alert from '../sprites/alert';

let camZ = 300;
let skull;
let presentsAlert;
let fireLight;
let showFire = false;
const zTarget = 5;

export default class Victory extends Scene {
  enter() {
    camZ = 300;
    presentsAlert = null;
    fireLight = null;
    showFire = false;

    const light = { from: vec3(-.25, .25, 1), color: hsl(.6, .4, .65), intensity: .8 };
    new DirectionalLight3D(light.from, light.color, light.intensity);
    new DirectionalLight3D(vec3(-.25, .25, -1), light.color, light.intensity);

    skull = new EngineObject3D(
      vec3(0),
      buildExtrude(tile(79, config.tileSize), vec2(3), 1)
    )
    skull.emissive = .1

    render3D.camera.pos = vec3(0,0,300)

    state.events.add('2', () => {
      presentsAlert = new Alert({
        pos: vec2(0,-9),
        text: 'eoinmcg presents',
        imageFont: engineImageFont,
        fontSize: 1,
        col: 'grass',
        outline: 'forest',
        typeSpeed: 10,
        yVel: 0,
      })
    })

  }


  update() {
    super.update();

    camZ = lerp(camZ, zTarget, 0.05);
    render3D.camera.pos.z = camZ;

    if (!showFire && presentsAlert && !presentsAlert.typing) {
      showFire = true;
      createFire(skull.pos3D.add(vec3(0, .4, 0)));
      fireLight = new Light3D(skull.pos3D.add(vec3(0, .5, -2.8)), 30, rgb(1, .2, .04), 1.8);
    }

    if (fireLight) {
      fireLight.intensity = 1.6 + Math.sin(time * 17) * .25;
    }
  }

}


function createFire(origin) {
  // All emitters sit behind the skull (z <= -3.0) and tilt away from the camera
  // by more than their cone half-angle so no particle can ever drift in front of the skull.

  // Outer roaring crimson-red flames
  const outer = new ParticleEmitter3D(
    origin.add(vec3(0, -.35, -3.5)),
    vec3(4.2, .75, .1), 0,          // emitSize, emitTime (0 = continuous)
    115, .38, undefined,            // rate, cone, tileInfo
    rgb(1, .22, .02, .95), rgb(.95, .08, .02, .9),
    rgb(.6, .01, 0, 0),    rgb(.28, 0, 0, 0),
    1.15, 2.7, .2,                  // particleTime, sizeStart, sizeEnd
    .095, .96, .0042,               // speed, damping, upward buoyancy
    .2, .35, true                   // fade, randomness, additive
  );
  outer.emissive = 1;
  outer.rotation3D.x = -.44;

  // Inner hot red-orange core positioned behind the eye sockets
  const core = new ParticleEmitter3D(
    origin.add(vec3(0, -.2, -3.0)),
    vec3(2.8, .65, .1), 0,
    85, .32, undefined,
    rgb(1, .52, .08, .95), rgb(1, .24, .03, .9),
    rgb(.75, .03, 0, 0),   rgb(.45, .01, 0, 0),
    .7, 1.8, .15,
    .085, .96, .0048,
    .25, .35, true
  );
  core.emissive = 1;
  core.rotation3D.x = -.38;

  // Rising glowing red-orange sparks & embers with short streaks
  const embers = new ParticleEmitter3D(
    origin.add(vec3(0, -.45, -3.2)),
    vec3(4.8, .85, .1), 0,
    45, .42, undefined,
    rgb(1, .48, .08, 1), rgb(1, .16, .02, 1),
    rgb(.7, .02, 0, 0),  rgb(.4, 0, 0, 0),
    1.5, .2, .02,
    .11, .98, .003,
    .15, .45, true
  );
  embers.emissive = 1;
  embers.trailTime = .07;
  embers.rotation3D.x = -.48;
}
