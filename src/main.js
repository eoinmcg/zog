'use strict';

import {
  engineInit, vec2,
  setTileDefaultBleed, setFontDefault,
  setCanvasFixedSize, setCanvasMaxSize, setCameraScale,
  setShowSplashScreen, setLoadingScreen, setDebugWatermark, isTouchDevice,
  mouseWasPressed, inputClear,
  Render3DPlugin, render3D,
  WavedashPlugin, NewgroundsPlugin, Medal, medalsInit,
} from "littlejsengine";

import config from "./data/config";
import state from "./data/state";
import { preloadAudio, preloadFont, preloadModels, setLoadProgress } from "./helpers/loaders";
import favIcon from "./helpers/favicon";
import SceneManager from "./core/sceneManager";
import keys from './data/keys.js';
import medals from './data/medals'
import DualMedal from './helpers/dualMedal'
import Portal from './sprites/portal'

let waitingForFocus = !document.hasFocus();

async function gameInit() {
  window.focus();
  document.title = config.title
  setTileDefaultBleed(.5);

  favIcon()
  setFontDefault(config.font);

  config.lowQuality = isTouchDevice;
  config.resScale = config.lowQuality ? .65 : 1;

  const size = vec2(
    Math.round(config.W * config.resScale),
    Math.round(config.H * config.resScale)
  );
  setCanvasFixedSize(size);
  setCanvasMaxSize(size);
  setCameraScale(32 * config.resScale);

  new Render3DPlugin;

  render3D.shadows = !config.lowQuality;
  render3D.shadowMapSize = config.lowQuality ? 512 : 2048;
  render3D.bloom = false;

  Portal.preloadMeshes();

  config.sceneManager = new SceneManager()
  config.sceneManager.changeScene(config.startScene);

  setLoadProgress(100);
  const loadingDiv = document.querySelector('.loading');
  if (loadingDiv) {
    loadingDiv.remove();
  }

  if (window.BUILD) {
    setShowSplashScreen(true);
    console.log(`Built: ${BUILD}  [commit: ${COMMIT}]\n\n`);
    console.log(
      "%c" + `👽️ Greetings, Human!`,
      "font-size: 24px; font-family: monospace; font-weight: bold; color: hotpink;",
    );
    console.log(`Check the source: https://github.com/eoinmcg/escape-from-zog`);
    console.log(`code & GFX by @eoinmcg`);
    console.log(`made with: https://github.com/KilledByAPixel/LittleJS`);
    console.log(`music: https://davidkbd.itch.io/interstellar-vol2-edm-metal-music-pack `);
  } else {
    console.log('DEV MODE')
  }


  config.medalByKey = {};
  for (const [key, a] of Object.entries(medals))
    config.medalByKey[key] = new DualMedal(a);
  medalsInit(config.title);

  new NewgroundsPlugin(keys.ng.appId, keys.ng.encryptionKey);
  new WavedashPlugin({
    HIGH_SCORE: {},
  });
}


function gameUpdate() {
    if (waitingForFocus) {
        if (document.hasFocus()) {
            waitingForFocus = false;
            if (mouseWasPressed(0)) {
                inputClear(); // eat this click so the menu doesn't see it
                return;
            }
        } else {
            return; // skip menu/game logic while unfocused
        }
    }

  config.sceneManager.update();
}

function gameUpdatePost() {
  config.sceneManager.updatePost();
}

function gameRender() {
  config.sceneManager.render();
}

function gameRenderPost() {
  config.sceneManager.renderPost();
}

async function startGame() {
  setLoadingScreen(undefined);
  engineInit(
    gameInit,
    gameUpdate,
    gameUpdatePost,
    gameRender,
    gameRenderPost,
    config.tiles
  )
}

// for debugging ?l=levelNum or ?s=Tutorial etc
const params = Object.fromEntries(new URLSearchParams(location.search));
if (params.l) {
  config.startScene = "Play";
  state.currentLevel = parseInt(params.l, 10)
  state.equipment.raygun.owned = true
  console.log('SKIPPING TO LEVEL', state.currentLevel)
}
if (params.s) {
  config.startScene = params.s.charAt(0).toUpperCase() + params.s.slice(1);
}
if (!window.BUILD && params.nohud === '1') {
  config.noHud = true;
}
if (params.callout === 'classic' || params.callout === 'sega') {
  config.calloutStyle = params.callout;
}

await preloadFont()
setLoadProgress(10)
config.models = await preloadModels(config.modelPaths)
setLoadProgress(25)
preloadAudio(startGame)


// non-enumerable so `for..in` loops over arrays never see 'rnd'
Object.defineProperty(Array.prototype, 'rnd', {
  value() {
    return this[Math.floor(Math.random() * this.length)];
  },
  configurable: true,
});
