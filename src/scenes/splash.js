import {
  engineObjectsDestroy,
  inputClear, sin, time, clamp,
  render3D, Light3D, vec3, vec2,
  EngineObject3D, engineImageFont,
  BLACK, WHITE, Color,
  drawText, drawTile, tile, PI,
  isTouchDevice, TextureInfo, TileInfo,
} from 'littlejsengine';

import config from '../data/config';
import state, { resetState } from '../data/state';
import Scene from "./scene";
import { boom, spark } from '../helpers/particles';

import deepSpace from '../weather/deepSpace';
import { painters } from '../weather/weather';

const random = (min, max) => min + Math.random() * (max - min);

// High-density pinpoint starfield sized for 1:1+ screen texels on the splash screen
const crispStarfield = (count, scale = 1, brightChance = .003) => (g, w, h) => {
  const resRatio = h / 1024;
  const star = (x, y, radius, hue, saturation, alpha, big) => {
    g.fillStyle = `hsla(${hue}, ${saturation}%, ${random(85, 100)}%, ${alpha})`;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fill();
    if (!big) return;

    const haloR = radius * 6;
    const halo = g.createRadialGradient(x, y, 0, x, y, haloR);
    halo.addColorStop(0, `hsla(${hue}, 100%, 88%, .42)`);
    halo.addColorStop(1, `hsla(${hue}, 100%, 88%, 0)`);
    g.fillStyle = halo;
    g.fillRect(x - haloR, y - haloR, haloR * 2, haloR * 2);

    g.strokeStyle = `hsla(${hue}, 100%, 92%, .45)`;
    g.lineWidth = Math.max(.75, .9 * resRatio);
    g.beginPath();
    g.moveTo(x - radius * 5, y); g.lineTo(x + radius * 5, y);
    g.moveTo(x, y - radius * 5); g.lineTo(x, y + radius * 5);
    g.stroke();
  };

  for (let i = 0; i < count; i++) {
    const x = random(0, w), y = random(0, h);
    const big = Math.random() < brightChance;
    const radius = (big ? random(1.3, 2.0) : random(.35, 1.0)) * scale * resRatio;
    const hue = [215, 200, 45, 15][Math.floor(Math.random() * 4)];
    const saturation = random(25, 75);
    const alpha = big ? 1 : random(.3, .95);
    star(x, y, radius, hue, saturation, alpha, big);
    if (big) {
      star(x - w, y, radius, hue, saturation, alpha, big);
      star(x + w, y, radius, hue, saturation, alpha, big);
    }
  }
};

let earth;
let ufo;
let logoTileCache;

// Paint a crisp Orbitron-ExtraBold arcade title ("ESCAPE FROM" over chunky "ZOG!")
// aligned pixel-for-pixel from left to right with black 3D extrusion & sunset gradient.
export function createOrbitronLogoCanvas(w = 1024, h = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const fontName = `"${config.font}", sans-serif`;

  const leftX = 36;
  const heroText = 'ZOG!';
  const heroSize = 248;
  const heroY = 376;

  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.miterLimit = 2;

  // Measure hero width so "ESCAPE FROM" tracks cleanly to match its exact span
  g.font = `900 ${heroSize}px ${fontName}`;
  const heroWidth = Math.min(w - leftX - 48, g.measureText(heroText).width);

  // ---- Top line: tracked-out "ESCAPE FROM" ----
  const topText = 'ESCAPE FROM';
  const topSize = 68;
  const topY = 152;
  g.font = `800 ${topSize}px ${fontName}`;
  const rawTopWidth = Array.from(topText).reduce((sum, ch) => sum + g.measureText(ch).width, 0);
  const tracking = Math.max(2, (heroWidth - rawTopWidth) / (topText.length - 1));

  const drawTracked = (drawFn, ox = 0, oy = 0) => {
    let cx = leftX + ox;
    for (const ch of topText) {
      drawFn(ch, cx, topY + oy);
      cx += g.measureText(ch).width + tracking;
    }
  };

  // Top line black drop shadow
  g.fillStyle = '#000000';
  drawTracked((ch, x, y) => g.fillText(ch, x, y), 5, 6);

  // Top line crisp black outline
  g.strokeStyle = '#000000';
  g.lineWidth = 11;
  drawTracked((ch, x, y) => g.strokeText(ch, x, y));

  // Top line bright white -> warm gold gradient
  const topGrad = g.createLinearGradient(0, topY - topSize, 0, topY + 6);
  topGrad.addColorStop(0, '#ffffff');
  topGrad.addColorStop(.55, '#fff3b0');
  topGrad.addColorStop(1, '#ffb833');
  g.fillStyle = topGrad;
  drawTracked((ch, x, y) => g.fillText(ch, x, y));

  // ---- Hero line: chunky "ZOG!" ----
  g.font = `900 ${heroSize}px ${fontName}`;

  // Pure black stepped 3D shadow/extrusion
  const depth = 18;
  g.fillStyle = '#000000';
  g.strokeStyle = '#000000';
  g.lineWidth = 14;
  for (let i = depth; i >= 1; i--) {
    g.strokeText(heroText, leftX + i * .75, heroY + i);
    g.fillText(heroText, leftX + i * .75, heroY + i);
  }

  // Thick black outline framing the front face
  g.strokeStyle = '#000000';
  g.lineWidth = 16;
  g.strokeText(heroText, leftX, heroY);

  // Vibrant sunset arcade gradient face (bright highlight -> PICO-8 yellow -> orange -> red -> magenta)
  const heroGrad = g.createLinearGradient(0, heroY - heroSize * .78, 0, heroY + 8);
  heroGrad.addColorStop(0, '#ffffff');
  heroGrad.addColorStop(.14, '#fff275');
  heroGrad.addColorStop(.38, '#ffa300');
  heroGrad.addColorStop(.72, '#ff004d');
  heroGrad.addColorStop(1, '#b80c4d');
  g.fillStyle = heroGrad;
  g.fillText(heroText, leftX, heroY);

  return canvas;
}

function getOrbitronLogoTile() {
  if (logoTileCache) return logoTileCache;
  const canvas = createOrbitronLogoCanvas();
  const tex = new TextureInfo(canvas, true, false, false);
  return logoTileCache = new TileInfo(vec2(0, 0), vec2(canvas.width, canvas.height), tex, 0, 0);
}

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
    this.logoTile = getOrbitronLogoTile();

    // Splash-only copy of deepSpace with crisp, deeper parallax star/nebula layers
    // (leaves shared deepSpace untouched for SPACE PORT & PASSPORT CONTROL levels)
    const starW = config.lowQuality ? 1024 : 2048;
    const starH = config.lowQuality ? 512 : 1024;
    const spaceCopy = {
      ...deepSpace,
      meteors: null,
      sprites: deepSpace.sprites.map((s, i) =>
        i === 1 ? { ...s, pos: [200, 50, -300] } : { ...s }
      ),
      layers: [
        // soft, wide distant nebulae
        { paint: painters.clouds('rgba(120,60,255,', 28), texWidth: 1024, texHeight: 512, z: -470, y: 35, w: 1360, h: 560, scroll: .55, tint: [1, 1, 1, .24] },
        { paint: painters.clouds('rgba(40,200,220,', 24), texWidth: 1024, texHeight: 512, z: -450, y: -35, w: 1200, h: 500, scroll: .85, tint: [1, 1, 1, .17] },

        // crisp pinpoint star layers pushed deeper for ~1:1 screen pixel density
        { paint: crispStarfield(2600, .85, .002), texWidth: starW, texHeight: starH, z: -460, y: 5, w: 1240, h: 620, scroll: .22, tint: [1, 1, 1, 1] },
        { paint: crispStarfield(950, 1.0, .003),  texWidth: starW, texHeight: starH, z: -390, y: 5, w: 1060, h: 530, scroll: .5,  tint: [1, 1, 1, 1] },
        { paint: crispStarfield(240, 1.15, .005), texWidth: starW, texHeight: starH, z: -320, y: 5, w: 880,  h: 440, scroll: .95, tint: [1, 1, 1, 1] },
      ],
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
    const scale = .85 + .15 * introEase;
    drawTile(vec2(-7.8, 3.6), vec2(24 * scale, 12 * scale), this.logoTile);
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

