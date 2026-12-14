import {
  engineObjectsDestroy,
  inputClear, sin, time, clamp,
  render3D, Light3D, vec3, vec2,
  EngineObject3D, engineImageFont,
  BLACK, WHITE, Color,
  drawText, drawTile, tile, PI,
  isTouchDevice,
} from 'littlejsengine';

import config from '../data/config';
import state, { resetState } from '../data/state';
import Scene from "./scene";
import { boom, spark } from '../helpers/particles';

import deepSpace from '../weather/deepSpace';

let earth;
let ufo;

export default class Splash extends Scene {

  constructor() {
    super();
  }

  enter() {

    earth = null;
    ufo = null;

    inputClear()
    state.gameOver = false
    engineObjectsDestroy();
    resetState(true)

    this.options = ['Play', 'Help', 'Settings'];
    this.yPos = [-4, -6, -8];
    this.pointer = 0;
    this.enterTime = time;

    // Non-mutating copy of deepSpace with distant comets enabled
    const spaceCopy = {
      ...deepSpace,
      sprites: deepSpace.sprites.map((s, i) =>
        i === 1 ? { ...s, pos: [200, 50, -300] } : { ...s }
      ),
    };
    this.initWeather(spaceCopy);

    render3D.camera.pos = vec3(7, 5, 12);
    render3D.camera.lookAt(vec3(7, 5, -100));

    ufo = new EngineObject3D(
      vec3(6, 1, 16),
      config.models.ufo.mesh,
      null,
      WHITE
    );
    // ufo.scale3D = vec3(1);
    ufo.rotation3D.x = -PI * .4
    ufo.velocity3D.x = .06
    ufo.velocity3D.y = .02
    ufo.velocity3D.z = -.1
    // ufo.velocity3D.x = -.1
  }

  update() {
    super.update()

    this.handleUiInput()
    config.weather?.update();

    if (this.uiInput === 'up') {
      this.pointer -= 1;
      config.sfx.play('walk');
    } else if (this.uiInput === 'down') {
      this.pointer += 1;
      config.sfx.play('walk');
    } else if (this.uiInput === 'enter') {
      const opt = this.options[this.pointer];
      config.swipe.clear();
      if (opt === 'Help') {
        config.sceneManager.changeScene('Help');
      } else if (opt === 'Settings') {
        config.sceneManager.changeScene('Settings');
      } else {
        state.plays += 1;
        // playMusic(1)
        resetState()
        config.sceneManager.changeScene('Intro')
      }
    }

    if (this.pointer < 0) this.pointer = this.yPos.length - 1;
    if (this.pointer > this.yPos.length - 1) this.pointer = 0;

    // Subtle slow parallax camera drift across the deep-space starfield
    const driftX = Math.sin(time * .35) * .4;
    const driftY = Math.sin(time * .25 + 1.1) * .22;
    render3D.camera.pos = vec3(7 + driftX, 5 + driftY, 12);
    render3D.camera.lookAt(vec3(7 + driftX * .3, 5 + driftY * .3, -100));

    if (earth) earth.rotation3D.y += .001
    if (ufo) {
      ufo.rotation3D.z -= .01;
      if (ufo.pos3D.z < 6 && ufo.pos3D.z > 4) {
        config.sfx.play('jet')
      }
      if (ufo.pos3D.z < -60) {
        ufo.destroy()
        boom(ufo.pos3D, 0)
        config.sfx.play('teleport')
        ufo = null
      }
    }


  }

  render() {
    const t = clamp((time - (this.enterTime || 0)) / .45, 0, 1);
    const introEase = 1 - Math.pow(1 - t, 3); // smooth ease-out pop-in
    const bobY = Math.sin(time * 2) * .28;
    const breathe = Math.sin(time * 1.4) * .22;
    const logoSize = (27 + breathe) * (.85 + .15 * introEase);
    drawTile(vec2(-7, -5 + bobY), vec2(logoSize), tile(0, 1024, 1));
  }

  renderPost() {
    const wave = sin(time * 5);
    const x = wave > 0 ? .15 : 0;
    const activeY = this.yPos[this.pointer];

    drawTile(vec2(-19.8 + x, activeY), vec2(1), tile(21, config.tileSize), undefined, 0);
    this.options.forEach((o, i) => {
      const active = this.pointer === i;
      const col = active ? config.palette.grass.col : WHITE;
      const size = active ? 1.62 : 1.45;
      const xPos = active ? -18.6 : -18.9;
      drawText(o, vec2(xPos + .1, this.yPos[i] - .1), size, BLACK, 0, BLACK, 'left', config.font);
      drawText(o, vec2(xPos, this.yPos[i]), size, col, 0, BLACK, 'left', config.font);
    });

    const font = engineImageFont;

    const hi = String(state.hiScore).padStart(6, '0');
    font.drawText('HI: ' + hi, vec2(0, 10.9), .8, true, config.palette.plum.col);
    font.drawText('HI: ' + hi, vec2(0, 11), .8, true);

    const hint = isTouchDevice
      ? 'SWIPE UP/DOWN  -  TAP TO SELECT'
      : 'ARROWS TO SELECT  -  SPACE / ENTER / GAMEPAD';
    const hintAlpha = .55 + Math.sin(time * 3) * .15;
    drawText(hint, vec2(0, -11.6), .75, new Color(1, 1, 1, hintAlpha), 0, BLACK, 'center', config.font);
  }

}

