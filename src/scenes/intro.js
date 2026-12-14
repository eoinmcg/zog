import {
  EngineObject3D, Light3D,
  buildCone, buildExtrude,
  render3D, vec2, vec3, hsl, rgb, Color, BLACK, WHITE, YELLOW,
  drawRect, drawText, engineImageFont, tile,
  PI, time, timeDelta, lerp, rand,
  isTouchDevice, keyWasPressed, mouseWasPressed, gamepadWasPressed, inputClear,
} from 'littlejsengine';

import Scene from './scene';
import config from '../data/config';
import state from '../data/state';
import { dust, spark, boom } from '../helpers/particles';
import { buildSwampBackdrop } from '../helpers/swampScene';

export default class Intro extends Scene {
  enter() {
    super.enter();
    inputClear();

    this.elapsed = 0;
    this.skipped = false;
    this.stage = 0;
    this.smokeTick = 0;
    this.caption = '';
    this.captionStart = 0;
    this.showPunchline = false;

    const swamp = buildSwampBackdrop();
    this.bbqPos = swamp.bbqPos;
    this.grillLight = swamp.grillLight;
    this.coals = swamp.coals;
    this.fireflies = swamp.fireflies;

    // Krok (she/her) facing right toward her BBQ
    this.krok = new EngineObject3D(
      vec3(-1.1, 1.05, .6),
      buildExtrude(tile(1, config.tileSize), vec2(1), .2)
    );
    this.krok.scale3D = vec3(1.55);
    this.krok.rotation3D = vec3(0, .25, 0);
    this.krok.pixelated = true;
    this.krok.castShadow = false;

    const hat = new EngineObject3D(
      vec3(-.2, .45, 0),
      buildExtrude(tile(state.equipment.hat.tile, config.tileSize), vec2(1), .3)
    );
    hat.pixelated = true;
    hat.castShadow = false;
    this.krok.addChild(hat);

    // UFO (starts off-screen in upper sky)
    this.ufo = new EngineObject3D(
      vec3(18, 13, -18),
      config.models.ufo.mesh,
      null,
      WHITE
    );
    this.ufo.scale3D = vec3(1.25);
    this.ufo.rotation3D = vec3(-PI * .5, 0, 0);
    this.ufo.castShadow = false;

    this.ufoLight = new Light3D(vec3(-1.1, 5.5, .6), 14, hsl(.38, 1, .55), 0);

    // Translucent tractor-beam cone
    this.beam = new EngineObject3D(
      vec3(-1.1, 2.8, .6),
      buildCone(2.6, 5.4, 14, false, false),
      undefined,
      rgb(.25, 1, .5, .36)
    );
    this.beam.transparent = true;
    this.beam.additive = true;
    this.beam.emissive = 1;
    this.beam.castShadow = false;
    this.beam.scale3D = vec3(.001);

    this.camPos = vec3(.4, 3.1, 10.2);
    this.camLook = vec3(0, 1.3, 0);
    render3D.camera.pos = this.camPos.copy();
    render3D.camera.lookAt(this.camLook);

    // Timeline choreography
    this.setCaption("SOMEWHERE IN THE SWAMPLAND,\nKROKI BE CHILLIN' AT THE BBQ...");

    state.events.add(3.0, () => {
      this.stage = 1;
      config.sfx.play('jet');
    });

    state.events.add(4.1, () => {
      this.stage = 2;
      config.sfx.play('teleport');
      state.shake = .55;
      this.setCaption("'TIL A UFO SWOOPS IN AND\nWOOSHES HER OFF INTO OUTER SPACE!");
    });

    state.events.add(6.1, () => {
      this.stage = 3;
      if (this.krok && !this.krok.destroyed) {
        boom(this.krok.pos3D.copy(), 0);
        this.krok.destroy();
      }
      config.sfx.play('jet');
    });

    state.events.add(7.3, () => {
      this.stage = 4;
      this.caption = '';
      this.showPunchline = true;
      config.sfx.play('score');
    });

    state.events.add(10.5, () => {
      this.finish();
    });
  }

  setCaption(text) {
    this.caption = text;
    this.captionStart = this.elapsed;
  }

  finish() {
    if (this.skipped) return;
    this.skipped = true;
    config.swipe.clear();
    config.sceneManager.changeScene('Play');
  }

  update() {
    super.update();
    this.elapsed += timeDelta;

    if (this.elapsed > .35) {
      const skipPressed =
        keyWasPressed('Space') ||
        keyWasPressed('Enter') ||
        keyWasPressed('Escape') ||
        mouseWasPressed(0) ||
        gamepadWasPressed(0) ||
        config.swipe?.dir === 'tap';
      if (skipPressed) {
        this.finish();
        return;
      }
    }

    // Lazy BBQ smoke + rare ember spark
    if (++this.smokeTick % (config.lowQuality ? 16 : 10) === 0) {
      dust(this.bbqPos.add(vec3(rand(-.4, .4), 1.35, rand(-.2, .2))));
      if (rand() > .93) spark(this.bbqPos.add(vec3(rand(-.25, .25), 1.35, 0)));
    }
    this.grillLight.intensity = 1.1 + Math.sin(time * 9) * .3;
    this.coals.color = hsl(.05 + Math.sin(time * 7) * .02, 1, .5 + Math.sin(time * 13) * .1);

    for (const ff of this.fireflies) {
      ff.pos3D.x = ff.basePos.x + Math.sin(time * ff.speed + ff.phase) * .75;
      ff.pos3D.y = ff.basePos.y + Math.sin(time * (ff.speed * 1.4) + ff.phase) * .4;
      const glow = .45 + .55 * (Math.sin(time * 3.5 + ff.phase) * .5 + .5);
      ff.scale3D = vec3(glow);
    }

    if (this.ufo && !this.ufo.destroyed) {
      this.ufo.rotation3D.z += .045;
    }

    if (this.stage === 0) {
      if (this.krok && !this.krok.destroyed) {
        this.krok.pos3D.y = 1.05 + Math.abs(Math.sin(time * 4)) * .15;
      }
      this.camPos.z = lerp(this.camPos.z, 8.5, .012);
    } else if (this.stage === 1) {
      const hoverPos = vec3(-1.1, 5.5, .6);
      this.ufo.pos3D = this.ufo.pos3D.lerp(hoverPos, .08);
      this.ufoLight.intensity = lerp(this.ufoLight.intensity, 1.9, .08);
      this.camLook = this.camLook.lerp(vec3(-.4, 2.7, .5), .05);
      if (this.krok && !this.krok.destroyed) {
        this.krok.rotation3D.y = lerp(this.krok.rotation3D.y, .1, .1);
      }
    } else if (this.stage === 2) {
      const hoverPos = vec3(-1.1, 5.5, .6);
      this.ufo.pos3D = this.ufo.pos3D.lerp(hoverPos, .1);
      this.ufoLight.intensity = 2.6 + Math.sin(time * 24) * .5;

      const pulse = 1 + Math.sin(time * 18) * .07;
      this.beam.scale3D = this.beam.scale3D.lerp(vec3(pulse, 1, pulse), .18);

      if (this.krok && !this.krok.destroyed) {
        this.krok.pos3D.y = lerp(this.krok.pos3D.y, 5.4, .036);
        this.krok.rotation3D.y += .24;
        this.krok.rotation3D.z = Math.sin(time * 22) * .3;
        if (this.smokeTick % 6 === 0) spark(this.krok.pos3D.copy());
      }
      this.camLook = this.camLook.lerp(vec3(-.9, 3.6, .6), .06);
    } else if (this.stage === 3) {
      this.beam.scale3D = this.beam.scale3D.lerp(vec3(.001), .25);
      this.ufoLight.intensity = lerp(this.ufoLight.intensity, 0, .15);
      if (this.ufo && !this.ufo.destroyed) {
        this.ufo.pos3D.y += .34;
        this.ufo.pos3D.z -= .45;
        this.ufo.pos3D.x -= .12;
      }
      this.camLook = this.camLook.lerp(vec3(-.8, 5.5, -6), .04);
    } else if (this.stage === 4) {
      this.beam.scale3D = vec3(.001);
      this.camLook = this.camLook.lerp(vec3(0, 6.5, -10), .03);
    }

    state.shake = Math.max(0, state.shake - timeDelta * 4);
    const sx = state.shake * rand(-.28, .28);
    const sy = state.shake * rand(-.22, .22);
    render3D.camera.pos = this.camPos.add(vec3(sx, sy, 0));
    render3D.camera.lookAt(this.camLook);
  }

  renderPost() {
    const font = engineImageFont;

    if (this.caption) {
      const chars = Math.min(this.caption.length, Math.floor((this.elapsed - this.captionStart) * 34));
      const shownLines = this.caption.slice(0, chars).split('\n');

      drawRect(vec2(0, -9.6), vec2(44, 4.0), new Color(0, 0, 0, .65));
      shownLines.forEach((line, idx) => {
        const y = -8.8 - idx * 1.35;
        font.drawText(line, vec2(0, y - .1), .62, true, BLACK);
        font.drawText(line, vec2(0, y), .62, true, WHITE);
      });
    }

    if (this.showPunchline) {
      drawRect(vec2(0, 1.2), vec2(44, 8.5), new Color(0, 0, 0, .58));

      font.drawText('MOMMA ALWAYS SAID:', vec2(0, 3.1), .75, true, BLACK);
      font.drawText('MOMMA ALWAYS SAID:', vec2(0, 3.2), .75, true, WHITE);

      const pulse = 1 + Math.sin(time * 6) * .04;
      drawText('ZIG-ZAG TO ESCAPE!', vec2(.1, -.5), 2.5 * pulse, BLACK, 0, BLACK, 'center', config.font);
      drawText('ZIG-ZAG TO ESCAPE!', vec2(0, -.4), 2.5 * pulse, YELLOW, 0, BLACK, 'center', config.font);
    }

    const skipHint = isTouchDevice ? 'TAP TO SKIP' : 'SPACE / CLICK TO SKIP';
    const fade = .55 + .35 * Math.sin(time * 4);
    font.drawText(skipHint, vec2(15, 11), .45, true, WHITE.scale(1, fade));
  }

  exit() {
    render3D.setFog(0, 0);
    super.exit();
  }
}
