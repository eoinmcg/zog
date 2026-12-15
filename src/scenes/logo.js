import {
  keyWasPressed,
  vec2, drawText,
} from 'littlejsengine';

import config from '../data/config';
import Scene from './scene';
import { createOrbitronLogoCanvas } from './splash';

const VARIANTS = [
  {
    name: 'logo',
    label: 'SPLASH (ORBITRON)',
    build: () => trimCanvas(createOrbitronLogoCanvas(), 16),
  },
  {
    name: 'logo-green-badge',
    label: 'GREEN BADGE (NG STYLE)',
    build: () => trimCanvas(createGreenBadgeLogoCanvas(), 16),
  },
  {
    name: 'logo-sunset-badge',
    label: 'SUNSET BADGE',
    build: () => trimCanvas(createSunsetBadgeLogoCanvas(), 16),
  },
];

export default class Logo extends Scene {
  enter() {
    super.enter();
    this.index = 0;
    this.canvases = {};
    this.shown = null;
  }

  exit() {
    this.hidePreview();
    super.exit();
  }

  get current() {
    return VARIANTS[this.index];
  }

  canvas() {
    const v = this.current;
    return this.canvases[v.name] ||= v.build();
  }

  showPreview() {
    const c = this.canvas();
    if (!c || this.shown === c) return;
    this.hidePreview();
    Object.assign(c.style, {
      position: 'fixed',
      left: '50%',
      top: '45%',
      transform: 'translate(-50%, -50%)',
      maxWidth: '80vw',
      maxHeight: '62vh',
      width: 'auto',
      height: 'auto',
      pointerEvents: 'none',
    });
    document.body.appendChild(c);
    this.shown = c;
  }

  hidePreview() {
    this.shown?.remove();
    this.shown = null;
  }

  update() {
    super.update();

    if (keyWasPressed('Space') || keyWasPressed('ArrowRight')) {
      this.index = (this.index + 1) % VARIANTS.length;
    } else if (keyWasPressed('ArrowLeft')) {
      this.index = (this.index - 1 + VARIANTS.length) % VARIANTS.length;
    }

    if (keyWasPressed('KeyX') || keyWasPressed('KeyS')) {
      downloadCanvas(this.canvas(), `${this.current.name}.png`);
    }
  }

  render() {
    const p = config.palette;
    const c = this.canvas();
    const sizeLabel = `${c.width}x${c.height}`;
    drawText(
      `${this.current.label}  (${this.index + 1}/${VARIANTS.length})`,
      vec2(0, -7.6), .95, p.yellow.col, 0, undefined, 'center', config.font
    );
    drawText(
      `SPACE: SWITCH STYLE  |  X / S: SAVE ${this.current.name}.png (${sizeLabel})`,
      vec2(0, -9.4), .7, p.grass.col, 0, undefined, 'center', config.font
    );
    this.showPreview();
  }
}

function drawRoundedRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// Promo badge matching promo/ng.webp: slanted black rounded plate, crisp green border,
// bold glowing green Orbitron-ExtraBold "ESCAPE / FROM ZOG!" text.
function createGreenBadgeLogoCanvas(w = 1024, h = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const fontName = `"${config.font}", sans-serif`;

  const bw = 760;
  const bh = 304;
  const r = 56;

  g.save();
  g.translate(w / 2, h / 2);
  g.transform(1, 0, -.22, 1, 0, 0); // forward-leaning promo badge slant

  // Outer drop shadow + dark plate fill
  g.save();
  g.shadowColor = 'rgba(0, 0, 0, .85)';
  g.shadowBlur = 20;
  g.shadowOffsetX = 6;
  g.shadowOffsetY = 10;
  drawRoundedRectPath(g, -bw / 2, -bh / 2, bw, bh, r);
  g.fillStyle = '#0d100d';
  g.fill();
  g.restore();

  // Outer black trim + crisp vivid neon-green border
  drawRoundedRectPath(g, -bw / 2, -bh / 2, bw, bh, r);
  g.strokeStyle = '#000000';
  g.lineWidth = 16;
  g.stroke();

  drawRoundedRectPath(g, -bw / 2, -bh / 2, bw, bh, r);
  g.strokeStyle = '#2cff22';
  g.lineWidth = 8;
  g.stroke();

  // Centered stacked Orbitron text inside the slanted badge
  g.font = `900 104px ${fontName}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.miterLimit = 2;

  const lines = [
    { text: 'ESCAPE', y: -56 },
    { text: 'FROM ZOG!', y: 58 },
  ];

  for (const { text, y } of lines) {
    // Hard black offset shadow
    g.fillStyle = '#000000';
    g.fillText(text, 6, y + 8);

    // Subtle green neon glow + crisp dark outline
    g.save();
    g.shadowColor = 'rgba(44, 255, 34, .5)';
    g.shadowBlur = 16;
    g.strokeStyle = '#041a04';
    g.lineWidth = 8;
    g.strokeText(text, 0, y);
    g.restore();

    // Vivid lime-green fill matching ng.webp
    const grad = g.createLinearGradient(0, y - 50, 0, y + 48);
    grad.addColorStop(0, '#7dff4a');
    grad.addColorStop(.55, '#26f01c');
    grad.addColorStop(1, '#08b824');
    g.fillStyle = grad;
    g.fillText(text, 0, y);
  }

  g.restore();
  return canvas;
}

// Same slanted black rounded badge with the splash Orbitron sunset logo centered inside
function createSunsetBadgeLogoCanvas(w = 1024, h = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');

  const bw = 780;
  const bh = 350;
  const r = 56;

  g.save();
  g.translate(w / 2, h / 2);
  g.transform(1, 0, -.18, 1, 0, 0);

  g.save();
  g.shadowColor = 'rgba(0, 0, 0, .85)';
  g.shadowBlur = 20;
  g.shadowOffsetX = 6;
  g.shadowOffsetY = 10;
  drawRoundedRectPath(g, -bw / 2, -bh / 2, bw, bh, r);
  g.fillStyle = '#0d100d';
  g.fill();
  g.restore();

  drawRoundedRectPath(g, -bw / 2, -bh / 2, bw, bh, r);
  g.strokeStyle = '#000000';
  g.lineWidth = 16;
  g.stroke();

  drawRoundedRectPath(g, -bw / 2, -bh / 2, bw, bh, r);
  g.strokeStyle = '#2cff22';
  g.lineWidth = 8;
  g.stroke();
  g.restore();

  // Stamp trimmed Orbitron splash logo centered on the badge
  const splashLogo = trimCanvas(createOrbitronLogoCanvas(), 0);
  const scale = Math.min((bw - 120) / splashLogo.width, (bh - 76) / splashLogo.height);
  const dw = splashLogo.width * scale;
  const dh = splashLogo.height * scale;
  g.drawImage(splashLogo, (w - dw) / 2, (h - dh) / 2, dw, dh);

  return canvas;
}

// Crop transparent empty margin down to tight content bounds + uniform padding
function trimCanvas(source, padding = 16) {
  const { width, height } = source;
  const ctx = source.getContext('2d');
  const { data } = ctx.getImageData(0, 0, width, height);

  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return source;

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cropW + padding * 2;
  out.height = cropH + padding * 2;
  out.getContext('2d').drawImage(source, minX, minY, cropW, cropH, padding, padding, cropW, cropH);
  return out;
}

function downloadCanvas(canvas, filename) {
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/png');
}
