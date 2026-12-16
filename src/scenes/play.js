import {
  engineObjectsDestroy, engineObjects,
  inputClear, keyWasPressed, gamepadWasPressed, gamepadStick,
  mouseWasPressed, mousePos,
  render3D, vec3, vec2, lerp, clamp,
  rand, paused, setPaused,
  toggleFullscreen,
  engineImageFont,
  isTouchDevice,
  Color, BLACK, WHITE, YELLOW, RED,
  drawRect, drawText, drawTile, tile,
  sin, time, timeDelta, PI,
  gamepadConnected,
} from 'littlejsengine';

import levels from '../data/levels';
import config from '../data/config';
import state, { resetState } from '../data/state';
import { setItem } from '../helpers/store';

import Alert from '../sprites/alert';
import { showBanner, showCloseCall, toggleCalloutStyle } from '../sprites/callout';
import Player from '../sprites/player';
import Portal from '../sprites/portal';
import Scene from './scene';

import { updateLevelPhases } from '../helpers/updateLevelPhases';
import ChunkDirector from '../helpers/chunkDirector';
import { resetWorldCurve, updateWorldCurve, clearWorldCurve } from '../helpers/worldCurve';
import { resetCombo, updateCombo } from '../helpers/combo';
import spawners from '../data/spawners';

import {
  playMusic,
  restartMusic,
  stopMusic
} from '../helpers/music';


export default class Play extends Scene {

  constructor() {
    super();

    this.pointer = 0;
    this.pausedPointer = 0;
    this.lastStickY = 0;

    this.yPos = [-5, -7];

    this.cleanedUp = false;
  }


  enter() {

    inputClear();
    state.gameOver = 0;

    engineObjectsDestroy();

    this.pointer = 0;
    this.pausedPointer = 0;
    this.lastStickY = 0;
    this.cleanedUp = false;

    state.level = levels[state.currentLevel - 1];
    if (!state.level) {
      console.warn('LEVEL DOESNT EXIST. REVERTING to 0')
      state.level = levels[0]
    }

    // Ensure the player has a RayGun for the boss fight
    if (state.level.boss && !state.equipment.raygun.owned) {
      state.equipment.raygun.owned = true;
      state.equipment.raygun.current = Math.max(1, state.equipment.raygun.current);
    }

    state.player = new Player(
      vec3(0, 0.5, 0), 3
    );

    render3D.bloom = false;
    resetWorldCurve();
    render3D.camera.pos = vec3(0, 5, 12);
    render3D.camera.fov = PI / 3;
    render3D.camera.rotation.z = 0;
    this.cameraPos = render3D.camera.pos.copy();
    this.cameraRoll = 0;
    this.cameraFov = PI / 3;

    state.level.bossObj = null;
    state.level.setUp();
    this.initWeather(state.level.weather);

    state.levelCoinsCollected = 0
    state.waves.clear();
    this.displayScore = state.score;
    this.scorePop = 1;
    this.promoSaved = null;
    resetCombo();

    const font = engineImageFont;
    new Alert({
      text: 'LEVEL ' + state.currentLevel,
      fontSize: 1,
      imageFont: font,
      col: 'white',
      outline: 'black'
    })
    state.events.add(1, () => {
      new Alert({ text: state.level.title })

    })

    state.level.completed = 0
    state.level.isFinished = false
    state.level.exitReached = false
    state.level.bossDefeated = false
    state.level.ufoBoarded = false
    state.level.damaged = false
    this.portalCameraTarget = undefined;
    this.cameraLookTarget = undefined;
    playMusic(state.level.music);

    state.level.phases = state.level.phases.map(phase => ({
      ...phase,
      timer: 0,
      triggered: false,
    }));

    const useChunks = (state.level.useChunks ?? config.useChunks) && state.level.chunks?.length;
    this.chunkDirector = useChunks ? new ChunkDirector(state.level.chunks, state.level.chunkOptions) : null;

    state.speed = state.level.speed;

    if (state.currentLevel === 1) {
      const hints = isTouchDevice
        ? [
            { t: 3,   text: 'Swipe Left / Right',         pos: vec2(-9, -2) },
            { t: 5,   text: 'Swipe Up to Jump',           pos: vec2(9, -2) },
            { t: 8.5, text: 'Swipe Down in Air to Stomp', pos: vec2(0, -2) },
          ]
        : [
            { t: 3,   text: 'Left / Right to Move', pos: vec2(-9, -2) },
            { t: 5,   text: 'Up / Space to Jump',   pos: vec2(9, -2) },
            { t: 8.5, text: 'Down in Air to Stomp', pos: vec2(0, -2) },
          ];

      for (const { t, text, pos } of hints) {
        state.events.add(t, () => {
          new Alert({
            text,
            typeSpeed: 500,
            fontSize: 1.35,
            yVel: 0,
            pos,
          });
        });
      }
    }

  }

  update() {
    super.update();

    config.weather?.update();

    if (state.level?.ufo) {
      state.level.ufo.rotation3D.z += state.level.ufoBoarded ? 0.08 : 0.01;
      if (state.level.ufoBoarded) {
        state.level.ufo.pos3D.y += .08;
      }
    }

    if (state.score > state.hiScore) {
      if (!state.newHiscore) {

        config.medalByKey.hi_score.unlock()
        new Alert({
          text: 'NEW HISCORE!',
          fontSize: 1,
          imageFont: engineImageFont,
          col: 'grass',
          outline: 'black'
        })
        config.sfx.play('medal')
      }
      state.newHiscore = true;
      state.hiScore = state.score
      setItem('HiScore', state.score)
    }

    if (this.displayScore > state.score) {
      this.displayScore = state.score;
    } else if (this.displayScore < state.score) {
      const diff = state.score - this.displayScore;
      const step = (state.gameOver || state.level.exitReached)
        ? Math.max(1, Math.ceil(diff * .2))
        : diff > 90
          ? Math.ceil((diff - 90) * .12) + 1
          : 1;
      this.displayScore = Math.min(state.score, this.displayScore + step);
      this.scorePop = lerp(this.scorePop ?? 1, 1.12, .25);
    } else {
      this.scorePop = lerp(this.scorePop ?? 1, 1, .18);
    }

    if (!state.gameOver && !state.level.exitReached) {
      state.level.completed += timeDelta
    }
    updateCombo(timeDelta);
    state.level.percentComplete = (state.level.completed / state.level.distance) * 100

    if (!state.level.isFinished && !state.gameOver) {
      if (this.chunkDirector) {
        this.chunkDirector.update(timeDelta, state.level.percentComplete);
      } else {
        updateLevelPhases(state.level, timeDelta, spawners);
      }
    }
    updateWorldCurve();
    this.updateCamera();

    if (state.level.completed >= state.level.distance
      && !state.level.isFinished) {

      state.level.isFinished = true;

      if (state.level.portal !== false) {
        playMusic(1, false);
        this.portal = new Portal();
      }
    }
  }

  updateCamera() {
    state.shake = Math.max(0, state.shake - timeDelta * 5)

    const camera = render3D.camera;

    const shakeX = state.shake * rand(-.4, .4)
    const shakeY = state.shake * rand(-.3, .3)

    let targetPos;
    let targetLookAt;
    let targetRoll = 0;
    let targetFov = PI / 3;

    // Find the dead player body
    const ded = engineObjects.find(o => o.name === 'ded');
    if (ded) {
      // Cinematic death camera
      targetPos = vec3(ded.pos3D.x, ded.pos3D.y + 5, 10);
      targetLookAt = vec3(ded.pos3D.x, ded.pos3D.y, ded.pos3D.z);

    } else if (state.level.exitReached) {
      const pos = state.level.portalExitPos;
      if (!pos) return;

      targetPos = vec3(pos.x, pos.y + 2, pos.z + 20);
      targetLookAt = pos.copy();
    } else if (state.level.bossDefeated && state.level.ufo) {
      const ufo = state.level.ufo.pos3D;
      const p = state.player;
      const chaseZ = p && !p.hidden
        ? Math.max(ufo.z + 24, p.pos3D.z + 13)
        : ufo.z + 24;
      const chaseX = p && !p.hidden
        ? lerp(p.pos3D.x, ufo.x, .35)
        : ufo.x;
      targetPos = vec3(chaseX, 4.5, chaseZ);
      targetLookAt = vec3(ufo.x, ufo.y + 1, ufo.z);
    }
    else if (state.player) {
      // Dynamic runner tracking with look-ahead, turn banking, landing dip & speed FOV
      const p = state.player;
      const runnerX = p.pos3D.x;
      const runnerY = p.pos3D.y;
      const facing = p.facingDir || 0;
      const landDip = p.landDip || 0;

      targetPos = vec3(
        runnerX * .45,
        3.7 + runnerY * .25 - landDip * .22,
        7
      );
      targetLookAt = vec3(
        runnerX * .5 + facing * .25,
        1.7 - landDip * .08,
        -12
      );
      targetRoll = -facing * .006;
      const airFov = Math.max(0, runnerY - .5) * .008;
      const comboFov = Math.max(0, (state.multiplier || 1) - 1) * .01;
      targetFov = clamp(PI / 3 + airFov + comboFov, PI / 3, PI / 3 + .06);
    }
    else {
      return;
    }

    const smooth = ded ? .015 : state.level.exitReached ? .035 : .1;

    this.cameraPos = vec3(
      lerp(this.cameraPos.x, targetPos.x, smooth),
      lerp(this.cameraPos.y, targetPos.y, smooth),
      state.level.exitReached && !ded
        ? targetPos.z
        : lerp(this.cameraPos.z, targetPos.z, smooth)
    )

    camera.pos = this.cameraPos.add(vec3(shakeX, shakeY, 0))
    this.cameraLookTarget ??= targetLookAt;

    this.cameraLookTarget = vec3(
      lerp(this.cameraLookTarget.x, targetLookAt.x, smooth),
      lerp(this.cameraLookTarget.y, targetLookAt.y, smooth),
      lerp(this.cameraLookTarget.z, targetLookAt.z, smooth)
    );

    camera.lookAt(this.cameraLookTarget);
    this.cameraRoll = lerp(this.cameraRoll ?? 0, targetRoll, .04);
    camera.rotation.z = this.cameraRoll;
    this.cameraFov = lerp(this.cameraFov ?? (PI / 3), targetFov, .04);
    camera.fov = this.cameraFov;
  }

  spawn() {


  }

  updatePost() {
    if (!window.BUILD && keyWasPressed('KeyH')) {
      config.noHud = !config.noHud;
    }
    if (!window.BUILD && keyWasPressed('KeyB')) {
      const style = toggleCalloutStyle();
      showBanner({
        label: style === 'classic' ? '16-BIT STYLE!' : 'SEGA RIBBON!',
        reward: '+2C',
        accent: 'yellow',
        stripe: 'orange',
        ttl: 1.5,
      });
      if (state.player && !state.player.destroyed) {
        showCloseCall({
          pos3D: state.player.pos3D.copy(),
          bonus: 50,
          dodgeDir: 1,
        });
      }
    }
    if (!window.BUILD && keyWasPressed('KeyN')) {
      this.calloutDemoIdx = ((this.calloutDemoIdx ?? -1) + 1) % 3;
      if (this.calloutDemoIdx === 0) {
        showBanner({
          label: 'CLEAN SWEEP!',
          reward: '+2C',
          accent: 'yellow',
          stripe: 'orange',
          ttl: 1.35,
        });
      } else if (this.calloutDemoIdx === 1) {
        showBanner({
          label: 'SQUAD WIPED!',
          reward: '+300',
          accent: 'sky',
          stripe: 'yellow',
          ttl: 1.35,
        });
      } else if (state.player && !state.player.destroyed) {
        showCloseCall({
          pos3D: state.player.pos3D.copy(),
          bonus: 50,
          dodgeDir: state.player.pos3D.x > 0 ? -1 : 1,
        });
      }
    }

    if (paused || state.gameOver) {
      this.handleUiInput();
    }
    this.handlePauseInput();
    this.updatePromoShotScale();

    if (state.gameOver) {
      this.handleGameOverInput();
      return
    }


    this.pausedPointer = this.clampPointer(
      this.pausedPointer,
      this.uiInput
    );

    if (this.uiInput === 'enter') {
      this.handlePauseMenuSelection();
    }
  }

  // Dev-only promo shot boost: enlarge Kroki (and her child gear) when paused with HUD hidden
  updatePromoShotScale() {
    const p = state.player;
    const active = !window.BUILD && paused && !state.hitStop && !!config.noHud && p && !p.destroyed && !p.hidden;
    if (active && !this.promoSaved) {
      const mult = 1.45;
      this.promoSaved = { scale: p.scale3D.copy(), y: p.pos3D.y };
      p.scale3D = this.promoSaved.scale.scale(mult);
      p.pos3D.y = this.promoSaved.y + .5 * (mult - 1);
    } else if (!active && this.promoSaved) {
      if (p && !p.destroyed) {
        p.scale3D = this.promoSaved.scale;
        p.pos3D.y = this.promoSaved.y;
      }
      this.promoSaved = null;
    }
  }

  handlePauseInput() {
    if (state.hitStop) return
    const pausePressed = keyWasPressed('KeyP') || gamepadWasPressed(9);

    const pauseClicked =
      mouseWasPressed(0) &&
      mousePos.x > 18 &&
      mousePos.y > 9.5;

    if (!state.gameOver && !state.hitStop && (pausePressed || pauseClicked)) {
      if (paused) {
        if (!state.mute) {
          restartMusic();
        }
      } else {
        stopMusic();
      }
      setPaused(!paused);
    }
  }

  handleGameOverInput() {
    if (time <= state.gameOver + 1) return;

    if (this.uiInput === 'up') {
      this.pointer--;
      config.sfx.play('walk');
    } else if (this.uiInput === 'down') {
      this.pointer++;
      config.sfx.play('walk');
    } else if (this.uiInput === 'enter' && this.pointer === 0) {
      this.restartGame();
    } else if (this.uiInput === 'enter' && this.pointer === 1) {
      this.quitGame();
    }

    if (this.pointer < 0) this.pointer = 1
    if (this.pointer > 1) this.pointer = 0

  }

  exit() {
    clearWorldCurve();
    render3D.camera.fov = PI / 3;
    render3D.camera.rotation.z = 0;
    super.exit();
  }

  restartGame() {
    clearWorldCurve();
    this.cleanup();
    const level = state.currentLevel;
    const prevContinueScore = state.continueScore || 0;
    const nextContinueScore = prevContinueScore + (prevContinueScore % 10 === 9 ? 2 : 1);
    resetState();
    state.currentLevel = level;
    state.continued = true;
    state.continueScore = nextContinueScore;
    state.score = nextContinueScore;
    config.sceneManager.changeScene('Play');
  }

  quitGame() {
    clearWorldCurve();
    this.cleanup();
    config.sceneManager.changeScene('Splash');
  }


  clampPointer(pointer, input) {
    if (input === 'up') pointer--;
    if (input === 'down') pointer++;

    return (
      pointer + 3
    ) % 3;
  }

  handlePauseMenuSelection() {
    if (!paused || state.hitStop) return;

    const actions = [
      () => { state.mute = !state.mute; },
      () => { toggleFullscreen(); },
      () => { this.quitGame(); setPaused(false); },
    ];

    actions[this.pausedPointer]?.();
  }

  render() {
    if (config.noHud) return;
    const font = engineImageFont;

    const score = String(this.displayScore ?? state.score).padStart(6, '0');
    const col = state.newHiscore ? config.palette.yellow.col : WHITE
    const scoreScale = this.scorePop ?? 1;
    font.drawText(
      score,
      vec2(0, 10.9),
      scoreScale, true, BLACK
    );
    font.drawText(
      score,
      vec2(0, 11),
      scoreScale, true, col
    );

    if (state.multiplier > 1 && state.comboTimer > 0 && !state.gameOver) {
      const multCols = [
        WHITE,
        WHITE,
        config.palette.yellow.col,
        config.palette.grass.col,
        config.palette.pink.col,
        config.palette.red.col,
      ];
      const mCol = multCols[state.multiplier] || config.palette.yellow.col;
      const label = `${state.multiplier}X COMBO`;
      font.drawText(label, vec2(0, 9.5), .6, true, BLACK);
      font.drawText(label, vec2(0, 9.6), .6, true, mCol);

      const barW = 5;
      const ratio = clamp(state.comboTimer / (state.comboMaxTimer || 4.5), 0, 1);
      drawRect(vec2(0, 8.9), vec2(barW, .18), BLACK);
      drawRect(vec2(-barW / 2 + (barW * ratio) / 2, 8.9), vec2(barW * ratio, .18), mCol);
    }

    if (state.gameOver) {
      this.renderGameOver();
    }

    for (let i = 0; i < state.lives; i++) {
      drawTile(
        vec2(-20 + i * 1.5, 11),
        vec2(1.2),
        tile(26, config.tileSize)
      );
    }

    const coins = String(state.coins).padStart(3, '0');
    drawTile(
      vec2(-20, 9.5),
      vec2(1.2),
      tile(36, config.tileSize)
    );
    font.drawText(
      coins,
      vec2(-18, 9.4),
      .8, true, BLACK
    );
    font.drawText(
      coins,
      vec2(-18, 9.5),
      .8, true, WHITE
    );

  }

  renderGameOver() {
    const elapsed = time - state.gameOver;
    const chars = Math.min(
      9,
      Math.floor(elapsed * 12)
    );

    const text = 'GAME OVER'.slice(0, chars);

    const fade = chars === 9
      ? (sin(time * 3) + 1) / 2
      : 1;

    drawText(text, vec2(0.1, 3.9), 4, BLACK.scale(fade / 2));
    drawText(text, vec2(0, 4), 4, YELLOW.scale(fade));

    if (elapsed > 1) {
      const font = engineImageFont;
      font.drawText('CONTINUE?', vec2(0, -5), 1.2, true);
      font.drawText('QUIT', vec2(0, -7), 1.2, true);

      const t = this.pointer === 0 ? 61 : 60;
      drawTile(
        vec2(-6.5, this.yPos[this.pointer]),
        vec2(1),
        tile(t, config.tileSize),
        undefined,
        0,
        false
      );
    }
  }


  renderPost() {
    if (config.noHud) return;
    this.renderProgress();
    this.renderPaused();
  }

  renderProgress() {
    const barWidth = 24;
    const barHeight = .5;
    const barY = -12;

    if (state.level.boss) {
      const boss = state.level.bossObj;
      if (!boss || boss.dead) return;

      const hp = clamp(boss.energy / boss.maxEnergy, 0, 1);
      const width = barWidth * hp;

      drawRect(vec2(0, barY), vec2(barWidth, barHeight), BLACK);
      drawRect(vec2(-barWidth / 2 + width / 2, barY), vec2(width, barHeight), RED);
      return;
    }

    const progress = clamp(state.level.completed / state.level.distance, 0, 1);
    if (!progress) return;

    const width = barWidth * progress;

    // Black background (full width)
    drawRect(
      vec2(0, barY),
      vec2(barWidth, barHeight),
      BLACK
    );

    // Red progress (grows from left to right)
    drawRect(
      vec2(-barWidth / 2 + width / 2, barY),
      vec2(width, barHeight),
      RED
    );
  }


  renderPaused() {
    if (isTouchDevice) {
      const rightX = 20;

      drawRect(vec2(rightX + 0.1, 10.8), vec2(0.5, 1.7), BLACK);
      drawRect(vec2(rightX + 1.1, 10.8), vec2(0.5, 1.7), BLACK);
      drawRect(vec2(rightX, 11), vec2(0.5, 1.7), WHITE);
      drawRect(vec2(rightX + 1, 11), vec2(0.5, 1.7), WHITE);
    }

    if (!paused || state.hitStop) return;

    const wave = Math.sin(
      new Date().getTime() * 0.005
    );

    const font = engineImageFont;

    if (wave > 0) {

      drawText(
        'PAUSED',
        vec2(-0.1, 2.8),
        3.5,
        BLACK
      );

      drawText(
        'PAUSED',
        vec2(0, 3),
        3.5,
        WHITE
      );

    }

    const yPos = -2;

    const isInstalled =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      navigator.standalone === true;

    drawRect(
      vec2(0, -3),
      vec2(12, 4),
      new Color(0, 0, 0, 0.4)
    );

    drawTile(
      vec2(-5, yPos - this.pausedPointer),
      vec2(0.5),
      0
    );

    font.drawText(
      `MUTE: ${state.mute ? 'ON' : 'OFF'}`,
      vec2(-4, yPos),
      0.6,
      false,
      WHITE
    );

    font.drawText(
      `FULLSCREEN: ${isInstalled ? 'ON' : 'OFF'}`,
      vec2(-4, yPos - 1),
      0.6,
      false,
      WHITE
    );

    font.drawText(
      `QUIT`,
      vec2(-4, yPos - 2),
      0.6,
      false,
      WHITE
    );

  }
}
