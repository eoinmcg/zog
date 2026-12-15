import {
  keyWasPressed, mouseWasPressed, gamepadWasPressed, inputClear, isTouchDevice,
  render3D, engineObjectsDestroy, EngineObject3D, Light3D,
  buildCone, buildExtrude, Color, BLACK, WHITE, YELLOW, hsl, rgb, PI,
  vec2, vec3, drawRect, drawText, engineImageFont, tile, time, timeDelta, lerp, rand,
} from 'littlejsengine';

import config from '../data/config';
import state from '../data/state';
import { playMusic } from '../helpers/music';
import Scene from './scene';
import meteorShower from '../weather/meteorShower';
import swampDusk from '../weather/swampDusk';
import Alert from '../sprites/alert';
import { dust, spark, buy } from '../helpers/particles';
import { buildSwampBackdrop } from '../helpers/swampScene';
import { playCricket, playFrog, playSizzle } from '../helpers/swampAudio';

export default class Victory extends Scene {
  enter() {
    super.enter();
    inputClear();

    this.act = 1; // 1 = leaving Planet Zog, 2 = back home at the swamp BBQ
    this.swampStage = 0; // 0 = UFO arrives, 1 = beaming Krok down, 2 = Krok landed & celebrating
    this.elapsed = 0;
    this.smokeTick = 0;
    this.ambienceTimer = .5;
    this.caption = '';
    this.captionStart = 0;
    this.showEndCard = false;
    this.canReturn = false;
    this.exiting = false;
    this.zog = null;
    this.ufo = null;

    this.startSpaceAct();
  }

  startSpaceAct() {
    const pal = config.palette;
    render3D.bloom = false;
    render3D.setSky(pal.plum.col, pal.navy.col, pal.plum.col, .5);

    new Light3D(vec3(5, 5, 5), 25, new Color(1, 1, 1));
    playMusic(7);

    const spaceCopy = {
      ...meteorShower,
      layers: meteorShower.layers.map(layer => ({ ...layer })),
      sun: { ...meteorShower.sun, pos: [...meteorShower.sun.pos] },
      sprites: [],
      fog: null,
      sky: {
        top: pal.plum.col,
        horizon: pal.navy.col,
        bottom: pal.plum.col,
        ambient: 1,
      },
    };
    spaceCopy.layers[0].y = 0;
    spaceCopy.layers[0].z = -190;
    spaceCopy.layers = [spaceCopy.layers[0]];
    spaceCopy.sun.pos[1] = -5000;
    this.initWeather(spaceCopy);

    this.zog = new EngineObject3D(
      vec3(0, 0, 0),
      config.models.earth.mesh,
      null,
      pal.plum.col
    );

    render3D.camera.pos = vec3(0, 0, 5);
    render3D.camera.lookAt(vec3(0));

    state.events.add(.8, () => new Alert({ text: 'Bye bye' }));
    state.events.add(2.2, () => new Alert({ text: 'Planet Zog!' }));

    this.ufoJetPlayed = false;
    this.swampCutScheduled = false;

    state.events.add(2.5, () => {
      this.ufo = new EngineObject3D(
        vec3(0, .1, 0),
        config.models.ufo.mesh,
        null,
        pal.white.col
      );
      this.ufo.scale3D = vec3(.25);
      this.ufo.rotation3D.x = -PI * .4;
      this.ufo.velocity3D = vec3(0, .003, .06);
      config.medalByKey?.escapee?.unlock();
      if (!state.continued) {
        config.medalByKey?.unstoppable?.unlock();
      }
    });
  }

  startSwampAct() {
    this.act = 2;
    this.swampStage = 0;
    this.zog = null;
    this.ufo = null;

    engineObjectsDestroy();
    this.initWeather(swampDusk);

    const swamp = buildSwampBackdrop();
    this.bbqPos = swamp.bbqPos;
    this.grillLight = swamp.grillLight;
    this.coals = swamp.coals;
    this.fireflies = swamp.fireflies;

    // Stolen UFO swoops back into the swamp
    this.ufo = new EngineObject3D(
      vec3(-16, 13, -18),
      config.models.ufo.mesh,
      null,
      WHITE
    );
    this.ufo.scale3D = vec3(1.25);
    this.ufo.rotation3D = vec3(-PI * .5, 0, 0);
    this.ufo.castShadow = false;

    this.ufoLight = new Light3D(vec3(-1.1, 5.5, .6), 14, hsl(.38, 1, .55), 0);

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

    // Krok returns wearing all gear bought from Zoggy!
    this.krok = this.buildEquippedKrok(vec3(-1.1, 5.4, .6));
    this.krok.scale3D = vec3(.001);

    this.camPos = vec3(.4, 3.1, 9.6);
    this.camLook = vec3(-.4, 3.4, .5);
    render3D.camera.pos = this.camPos.copy();
    render3D.camera.lookAt(this.camLook);

    config.sfx.play('jet');

    // Beam Krok back down onto her swamp clearing
    state.events.add(1.2, () => {
      this.swampStage = 1;
      config.sfx.play('teleport');
    });

    // Touchdown & celebration!
    state.events.add(2.8, () => {
      this.swampStage = 2;
      config.sfx.play('score');
      buy(vec3(-1.1, 1.5, .6));
      this.setCaption('WOAW! JUST IN TIME FOR SWAMP CABBAGE!');
    });

    state.events.add(5.6, () => {
      this.showEndCard = true;
      this.canReturn = true;
    });
  }

  buildEquippedKrok(pos) {
    const krok = new EngineObject3D(
      pos,
      buildExtrude(tile(1, config.tileSize), vec2(1), .2)
    );
    krok.rotation3D = vec3(0, .25, 0);
    krok.pixelated = true;
    krok.castShadow = false;

    const { raygun, jetpack, glasses, hat } = state.equipment;
    if (jetpack?.owned) {
      const p = new EngineObject3D(vec3(-.5, -.1, 0), buildExtrude(tile(jetpack.tile, config.tileSize), vec2(.6), .2));
      p.rotation3D.y = PI / 2;
      p.pixelated = true;
      p.castShadow = false;
      krok.addChild(p);
    }
    if (raygun?.owned) {
      const p = new EngineObject3D(vec3(.2, -.2, 0), buildExtrude(tile(raygun.tile, config.tileSize), vec2(.6), .3));
      p.pixelated = true;
      p.castShadow = false;
      krok.addChild(p);
    }
    // Always rocking the shades on victory!
    const shades = new EngineObject3D(
      vec3(-.24, .42, 0),
      buildExtrude(tile(glasses?.tile || 35, config.tileSize), vec2(.9), .32)
    );
    shades.pixelated = true;
    shades.castShadow = false;
    krok.addChild(shades);
    if (hat?.owned) {
      const p = new EngineObject3D(vec3(-.2, .45, 0), buildExtrude(tile(hat.tile, config.tileSize), vec2(1), .3));
      p.pixelated = true;
      p.castShadow = false;
      krok.addChild(p);
    }

    return krok;
  }

  setCaption(text) {
    this.caption = text;
    this.captionStart = this.elapsed;
  }

  update() {
    super.update();
    this.elapsed += timeDelta;

    if (this.act === 1) {
      config.weather?.update();
      if (this.ufo && !this.ufo.destroyed) {
        // Gradually accelerate away from Planet Zog toward & past the camera
        this.ufo.velocity3D.z = Math.min(.16, this.ufo.velocity3D.z + .001);
        this.ufo.rotation3D.z += .015;

        if (!this.ufoJetPlayed && this.ufo.pos3D.z > 2.5) {
          this.ufoJetPlayed = true;
          config.sfx.play('jet');
        }
        if (this.ufo.pos3D.z > 8) {
          this.ufo.destroy();
          if (!this.swampCutScheduled) {
            this.swampCutScheduled = true;
            state.events.add(.4, () => this.startSwampAct());
          }
        }
      }
      if (this.zog) {
        this.zog.rotation3D.y += .001;
        this.zog.rotation3D.z += .001;
      }
      return;
    }

    // Act 2: Swamp homecoming
    config.weather?.update();
    if (this.canReturn && !this.exiting) {
      const pressed =
        keyWasPressed('Space') ||
        keyWasPressed('Enter') ||
        mouseWasPressed(0) ||
        gamepadWasPressed(0) ||
        config.swipe?.dir === 'tap';
      if (pressed) {
        this.exiting = true;
        config.swipe.clear();
        config.sceneManager.changeScene('Splash');
        return;
      }
    }

    // Lazy BBQ smoke + rare ember spark + gentle swamp ambience
    if (++this.smokeTick % (config.lowQuality ? 16 : 10) === 0) {
      dust(this.bbqPos.add(vec3(rand(-.4, .4), 1.35, rand(-.2, .2))));
      if (rand() > .93) spark(this.bbqPos.add(vec3(rand(-.25, .25), 1.35, 0)));
    }
    this.ambienceTimer -= timeDelta;
    if (this.ambienceTimer <= 0) {
      const r = rand();
      if (r < .5) playCricket();
      else if (r < .8) playSizzle();
      else playFrog();
      this.ambienceTimer = rand(.7, 1.3);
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

    if (this.swampStage === 0) {
      // UFO swoops in over clearing
      this.ufo.pos3D = this.ufo.pos3D.lerp(vec3(-1.1, 5.5, .6), .08);
      this.ufoLight.intensity = lerp(this.ufoLight.intensity, 1.8, .08);
    } else if (this.swampStage === 1) {
      // Tractor beam lowers Krok safely back to her BBQ
      this.ufo.pos3D = this.ufo.pos3D.lerp(vec3(-1.1, 5.5, .6), .1);
      this.ufoLight.intensity = 2.4 + Math.sin(time * 22) * .4;
      const pulse = 1 + Math.sin(time * 18) * .06;
      this.beam.scale3D = this.beam.scale3D.lerp(vec3(pulse, 1, pulse), .18);

      this.krok.scale3D = this.krok.scale3D.lerp(vec3(1.55), .12);
      this.krok.pos3D.y = lerp(this.krok.pos3D.y, 1.05, .06);
      this.krok.rotation3D.y += .18;
      this.camLook = this.camLook.lerp(vec3(0, 1.8, .5), .05);
    } else {
      // Beam off, UFO leaves, Krok happily bounces beside her vegan BBQ!
      this.beam.scale3D = this.beam.scale3D.lerp(vec3(.001), .22);
      this.ufoLight.intensity = lerp(this.ufoLight.intensity, 0, .14);
      if (this.ufo && !this.ufo.destroyed) {
        this.ufo.pos3D.y += .28;
        this.ufo.pos3D.z -= .38;
        this.ufo.pos3D.x += .14;
      }
      this.krok.scale3D = vec3(1.55);
      this.krok.pos3D.y = 1.05 + Math.abs(Math.sin(time * 5.5)) * .28;
      this.krok.rotation3D.y = lerp(this.krok.rotation3D.y, .25, .1);
      this.camPos.z = lerp(this.camPos.z, 8.2, .02);
      this.camLook = this.camLook.lerp(vec3(.2, 1.35, .5), .05);
    }

    render3D.camera.pos = this.camPos.copy();
    render3D.camera.lookAt(this.camLook);
  }

  renderPost() {
    if (this.act !== 2) return;
    const font = engineImageFont;

    if (this.caption) {
      const chars = Math.min(this.caption.length, Math.floor((this.elapsed - this.captionStart) * 32));
      const shown = this.caption.slice(0, chars);
      drawRect(vec2(0, -9.6), vec2(44, 3.2), new Color(0, 0, 0, .65));
      font.drawText(shown, vec2(0, -9.7), .65, true, BLACK);
      font.drawText(shown, vec2(0, -9.6), .65, true, YELLOW);
    }

    if (this.showEndCard) {
      drawText('THE END', vec2(.1, 7.7), 3.0, BLACK, 0, BLACK, 'center', config.font);
      drawText('THE END', vec2(0, 7.8), 3.0, YELLOW, 0, BLACK, 'center', config.font);

      const scoreText = `FINAL SCORE: ${String(state.score).padStart(6, '0')}`;
      font.drawText(scoreText, vec2(0, 4.9), .75, true, BLACK);
      font.drawText(scoreText, vec2(0, 5.0), .75, true, WHITE);

      const hint = isTouchDevice ? 'TAP TO RETURN TO TITLE' : 'PRESS SPACE / CLICK FOR TITLE';
      const fade = .55 + .45 * Math.sin(time * 4);
      // font.drawText(hint, vec2(0, -6.5), .55, true, WHITE.scale(1, fade));
    }
  }

  exit() {
    render3D.setFog(0, 0);
    super.exit();
  }
}
