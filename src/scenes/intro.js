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
import swampDusk from '../weather/swampDusk';
import {
  playCricket, playFrog, playSizzle,
  playUfoTheremin, playWhoosh,
} from '../helpers/swampAudio';

export default class Intro extends Scene {
  enter() {
    super.enter();
    inputClear();

    this.elapsed = 0;
    this.skipped = false;
    this.stage = 0;
    this.smokeTick = 0;
    this.ambienceTimer = .25;
    this.caption = '';
    this.captionStart = 0;
    this.showSetupLine = false;
    this.showPayoffLine = false;
    this.payoffScale = 1.4;

    this.initWeather(swampDusk);
    const swamp = buildSwampBackdrop();
    this.bbqPos = swamp.bbqPos;
    this.grillLight = swamp.grillLight;
    this.coals = swamp.coals;
    this.fireflies = swamp.fireflies;

    // Kroki (she/her) facing right toward her BBQ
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

    // Cartoon comic timing (~15s total)
    // Stage 0 (0.0 - 4.2s): Peaceful swamp BBQ setup
    this.setCaption("SOMEWHERE IN THE SWAMPLAND,\nKROKI BE CHILLIN' AT THE BBQ...");

    // Stage 1 (4.2s): Hard music cut! UFO zips in fast + interruption caption hits immediately
    state.events.add(4.2, () => {
      this.stage = 1;
      config.sfx.play('jet');
      this.setCaption("'TIL A UFO RUDELY INTERRUPTS!");
    });

    // Stage 2 (5.0s): "Uh-oh" comedic freeze beat (0.8s of tense silence + green light)
    state.events.add(5.0, () => {
      this.stage = 2;
      this.ufoLight.intensity = 2.2;
    });

    // Stage 3 (5.8s): Tractor beam slams on + Kroki gets yoinked!
    state.events.add(5.8, () => {
      this.stage = 3;
      config.sfx.play('teleport');
      playUfoTheremin(1.15);
      state.shake = .55;
    });

    // Stage 4 (8.6s): Pop! Sucked inside saucer + brief smug hover beat
    state.events.add(8.6, () => {
      this.stage = 4;
      if (this.krok && !this.krok.destroyed) {
        boom(vec3(-1.1, 4.7, .6), 0);
        playWhoosh();
        this.krok.destroy();
      }
    });

    // Stage 5 (9.0s): UFO zips off into space
    state.events.add(9.0, () => {
      this.stage = 5;
      config.sfx.play('jet');
    });

    // Stage 6 (10.8s): Punchline setup line appears alone
    state.events.add(10.8, () => {
      this.stage = 6;
      if (this.ufo && !this.ufo.destroyed) {
        this.ufo.destroy();
      }
      this.caption = '';
      this.showSetupLine = true;
    });

    // Stage 7 (12.0s): Payoff slams in!
    state.events.add(12.0, () => {
      this.stage = 7;
      this.showPayoffLine = true;
      this.payoffScale = 1.4;
    });

    state.events.add(15.0, () => {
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
    // force = true so SceneManager's 1s debounce can never swallow Play transition
    config.sceneManager.changeScene('Play', {}, 'complete', true);
  }

  update() {
    super.update();
    this.elapsed += timeDelta;
    config.weather?.update();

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

    const hoverPos = vec3(-1.1, 5.5, .6);

    if (this.stage === 0) {
      // Quiet swamp night crickets (+ occasional soft sizzle/frog) — cuts dead when UFO arrives
      this.ambienceTimer -= timeDelta;
      if (this.ambienceTimer <= 0) {
        const r = rand();
        if (r < .65) playCricket();
        else if (r < .85) playSizzle();
        else playFrog();
        this.ambienceTimer = rand(.4, .85);
      }

      if (this.krok && !this.krok.destroyed) {
        this.krok.pos3D.y = 1.05 + Math.abs(Math.sin(time * 4)) * .15;
      }
      this.camPos.z = lerp(this.camPos.z, 8.6, .01);
    } else if (this.stage === 1) {
      // UFO snaps briskly into hover right overhead
      this.ufo.pos3D = this.ufo.pos3D.lerp(hoverPos, .14);
      this.camLook = this.camLook.lerp(vec3(-.4, 2.7, .5), .07);
    } else if (this.stage === 2) {
      // Comedic "uh-oh" freeze beat: UFO locked overhead, green glow on, Kroki freezes in place
      this.ufo.pos3D = this.ufo.pos3D.lerp(hoverPos, .2);
      if (this.krok && !this.krok.destroyed) {
        this.krok.pos3D.y = lerp(this.krok.pos3D.y, 1.05, .25);
        this.krok.rotation3D.z = Math.sin(time * 38) * .04; // tiny nervous shiver
      }
      this.camLook = this.camLook.lerp(vec3(-.7, 2.9, .6), .08);
    } else if (this.stage === 3) {
      // Tractor beam slams on and hoists spinning Kroki into the saucer belly
      this.ufo.pos3D = this.ufo.pos3D.lerp(hoverPos, .2);
      this.ufoLight.intensity = 2.6 + Math.sin(time * 24) * .5;

      const pulse = 1 + Math.sin(time * 18) * .07;
      this.beam.scale3D = this.beam.scale3D.lerp(vec3(pulse, 1, pulse), .2);

      if (this.krok && !this.krok.destroyed) {
        this.krok.pos3D.y = lerp(this.krok.pos3D.y, 4.65, .024);
        this.krok.rotation3D.y += .2;
        this.krok.rotation3D.z = Math.sin(time * 18) * .25;
        if (this.krok.pos3D.y > 3.2) {
          const t = Math.max(0, 1 - (this.krok.pos3D.y - 3.2) / 1.45);
          this.krok.scale3D = vec3(Math.max(.001, 1.55 * t));
        }
        if (this.smokeTick % 6 === 0) spark(this.krok.pos3D.copy());
      }
      this.camLook = this.camLook.lerp(vec3(-.9, 3.6, .6), .05);
    } else if (this.stage === 4) {
      // Beam snaps off, smug 0.4s pause before blast-off
      this.beam.scale3D = this.beam.scale3D.lerp(vec3(.001), .35);
      this.ufoLight.intensity = lerp(this.ufoLight.intensity, 0, .2);
    } else if (this.stage === 5) {
      // UFO blasts off fast into the sunset sky
      this.beam.scale3D = vec3(.001);
      this.ufoLight.intensity = 0;
      if (this.ufo && !this.ufo.destroyed) {
        this.ufo.pos3D.y += .38;
        this.ufo.pos3D.z -= .55;
        this.ufo.pos3D.x -= .14;
      }
      this.camLook = this.camLook.lerp(vec3(-.8, 5.5, -6), .045);
    } else {
      // Stages 6 & 7: Quiet twilight sky for Momma's advice two-beat punchline
      this.beam.scale3D = vec3(.001);
      this.camLook = this.camLook.lerp(vec3(0, 6.5, -10), .03);
      if (this.showPayoffLine) {
        this.payoffScale = lerp(this.payoffScale, 1, .18);
      }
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
      const chars = Math.min(this.caption.length, Math.floor((this.elapsed - this.captionStart) * 32));
      const shownLines = this.caption.slice(0, chars).split('\n');

      drawRect(vec2(0, -9.6), vec2(100, 4.0), new Color(0, 0, 0, .65));
      shownLines.forEach((line, idx) => {
        const y = -8.8 - idx * 1.35;
        font.drawText(line, vec2(0, y - .1), .62, true, BLACK);
        font.drawText(line, vec2(0, y), .62, true, WHITE);
      });
    }

    if (this.showSetupLine) {
      drawRect(vec2(0, 1.2), vec2(100, 8.5), new Color(0, 0, 0, .68));

      font.drawText("NOBODY RUINS KROKI'S BBQ.", vec2(0, 3.1), .72, true, BLACK);
      font.drawText("NOBODY RUINS KROKI'S BBQ.", vec2(0, 3.2), .72, true, WHITE);

      if (this.showPayoffLine) {
        const pulse = this.payoffScale * (1 + Math.sin(time * 6) * .03);
        drawText("DINNER'S GETTING COLD!", vec2(.1, -.5), 2.1 * pulse, BLACK, 0, BLACK, 'center', config.font);
        drawText("DINNER'S GETTING COLD!", vec2(0, -.4), 2.1 * pulse, YELLOW, 0, BLACK, 'center', config.font);
      }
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
