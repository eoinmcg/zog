import { hsl, vec3, rgb } from 'littlejsengine';
// swampDusk - simple, earthy twilight over Kroki's home swamp on Earth
//
// Intentionally grounded and understated (muted warm sunset, rolling wooded hills,
// cypress treeline, soft clouds, no lens flares or storms) so the alien worlds
// feel striking and otherworldly by contrast.

import { painters } from './weather';

const random = (min, max) => min + Math.random() * (max - min);

// ----------------------------------------------------------------------------
// Painters
// ----------------------------------------------------------------------------

// Faint early-evening stars high in the sky
const duskStars = (g, w, h) => {
  for (let i = 0; i < 240; i++) {
    const x = random(0, w);
    const y = h * Math.pow(Math.random(), 1.6); // mostly high up
    const radius = random(.5, 1.3);
    const alpha = random(.2, .65) * (1 - y / h);
    g.fillStyle = `rgba(255, 245, 225, ${alpha})`;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fill();
  }
};

// Gentle, seamlessly tiling wooded hills
const rollingHills = (g, w, h) => {
  const drawRidge = (baseHeight, amp1, amp2, p1, p2, topCol, botCol) => {
    g.beginPath();
    g.moveTo(0, h);
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * w;
      const u = (i / steps) * Math.PI * 2;
      const y = h - (
        baseHeight
        + Math.sin(u * 2 + p1) * amp1
        + Math.sin(u * 5 + p2) * amp2
        + Math.sin(u * 9 + p1 * 1.7) * (amp2 * .35)
      );
      g.lineTo(x, y);
    }
    g.lineTo(w, h);
    g.closePath();

    const grad = g.createLinearGradient(0, h - baseHeight - amp1 - amp2, 0, h);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    g.fillStyle = grad;
    g.fill();
  };

  // Far misty hill ridge
  drawRidge(h * .46, h * .14, h * .06, .7, 2.1, '#4c4648', '#252622');
  // Nearer earthy green-brown ridge
  drawRidge(h * .30, h * .10, h * .045, 2.8, .9, '#2b3626', '#141c13');
};

// Simple earthy cypress & willow treeline silhouette with connected trunks,
// hanging moss, and seamless horizontal wrapping
const swampTreeline = (g, w, h) => {
  const drawWrapped = (cx, fn) => {
    for (const wrap of [-w, 0, w]) {
      if (cx + wrap < -120 || cx + wrap > w + 120) continue;
      fn(cx + wrap);
    }
  };

  // Back row: softer, evenly distributed broadleaf trees
  const backCount = 46;
  const backStep = w / backCount;
  for (let i = 0; i < backCount; i++) {
    const cx = (i + random(.15, .85)) * backStep;
    const treeH = random(h * .34, h * .60);
    const crownR = random(18, 34);
    const crownY = h - treeH + crownR * .55;
    const col = `hsl(${random(105, 130)}, 22%, ${random(11, 16)}%)`;

    drawWrapped(cx, (tx) => {
      g.fillStyle = col;
      // Trunk extends solidly all the way into the center of the crown
      g.fillRect(tx - 3.5, crownY, 7, h - crownY);

      // Angled branches connecting trunk into side lobes
      g.strokeStyle = col;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(tx, crownY + crownR * .55);
      g.lineTo(tx - crownR * .52, crownY + 8);
      g.moveTo(tx, crownY + crownR * .55);
      g.lineTo(tx + crownR * .52, crownY + 8);
      g.stroke();

      // Overlapping multi-lobe canopy
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.ellipse(
          tx + k * crownR * .52,
          crownY + Math.abs(k) * 7,
          crownR * (k === 0 ? 1 : .74),
          crownR * (k === 0 ? .65 : .54),
          0, 0, Math.PI * 2
        );
        g.fill();
      }
    });
  }

  // Front row: darker cypress silhouettes + hanging moss wisps
  const frontCount = 30;
  const frontStep = w / frontCount;
  for (let i = 0; i < frontCount; i++) {
    const cx = (i + random(.15, .85)) * frontStep;
    const treeH = random(h * .40, h * .76);
    const span = random(26, 46);
    const lean = random(-7, 7);
    const topY = h - treeH;
    const col = `hsl(${random(110, 135)}, 26%, ${random(6, 10)}%)`;

    drawWrapped(cx, (tx) => {
      g.fillStyle = col;
      // Gently flared cypress trunk rising straight into the top canopy tier
      const crownTopY = topY + 12;
      g.beginPath();
      g.moveTo(tx - 9, h);
      g.lineTo(tx + lean - 3, crownTopY);
      g.lineTo(tx + lean + 3, crownTopY);
      g.lineTo(tx + 9, h);
      g.closePath();
      g.fill();

      // Branches tying the upper trunk into the lower side tiers
      const forkY = Math.min(h - 14, topY + 38);
      const forkX = tx + lean * (1 - (forkY - crownTopY) / Math.max(1, h - crownTopY));
      g.strokeStyle = col;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(forkX, forkY);
      g.lineTo(tx + lean - span * .36, topY + 25);
      g.moveTo(forkX, forkY);
      g.lineTo(tx + lean + span * .38, topY + 23);
      g.stroke();

      // Flat-topped cypress canopy tiers
      const tiers = [
        [lean, crownTopY, span * .72, 13],
        [lean - span * .36, topY + 25, span * .52, 11],
        [lean + span * .38, topY + 23, span * .56, 12],
      ];
      for (const [ox, cy, rx, ry] of tiers) {
        g.beginPath();
        g.ellipse(tx + ox, cy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Subtle hanging Spanish moss strands anchored inside the canopy
      for (let m = 0; m < 4; m++) {
        const mx = tx + lean + random(-span * .58, span * .58);
        const my = topY + random(18, 28);
        const mLen = random(10, 22);
        g.fillRect(mx, my, 2, mLen);
      }
    });
  }

  // Solid shoreline bank & brush across the entire width so there are no gaps
  g.fillStyle = '#0e160d';
  g.fillRect(0, h - 16, w, 16);
  const brushCount = 110;
  const brushStep = w / brushCount;
  for (let i = 0; i < brushCount; i++) {
    const cx = (i + random(.1, .9)) * brushStep;
    const r = random(11, 23);
    drawWrapped(cx, (tx) => {
      g.beginPath();
      g.arc(tx, h - 12, r, Math.PI, 0);
      g.fill();
    });
  }
};

// ----------------------------------------------------------------------------
// The preset
// ----------------------------------------------------------------------------

export default {
  name: 'swampDusk',

  sky: {
    top: hsl(.60, .30, .17),       // quiet twilight slate-blue
    horizon: hsl(.08, .55, .44),   // warm earthy amber dusk
    bottom: hsl(.26, .30, .13),    // mossy swamp dark green
    ambient: .95,
  },

  // Gentle evening mist that softens the distant hills without hiding the treeline
  fog: { start: 70, end: 360 },

  // Low, warm setting sun — no sci-fi lens flare so Earth feels simple and grounded
  sun: {
    direction: vec3(.28, .15, -1),
    color: hsl(.09, .55, .82),
    pos: [64, 34, -225],
    glow: { size: 150, color: rgb(1, .68, .35, .45) },
    disc: { size: 22, color: rgb(1, .92, .75, .95) },
    flare: null,
  },

  // Soft warm fill from behind the camera so Kroki & BBQ props stay warmly lit
  lights: [
    { from: vec3(-.3, .35, 1), color: rgb(1, .84, .66), intensity: .75 },
  ],

  sprites: [],

  layers: [
    // Faint twilight stars high overhead (revealed as the UFO blasts into the sky)
    { paint: duskStars, texWidth: 2048, texHeight: 512, z: -270, y: 112, w: 840, h: 170, scroll: .08, tint: [1, 1, 1, .85] },
    // Soft warm dusk clouds
    { paint: painters.clouds('rgba(215,145,95,', 22), texWidth: 1024, texHeight: 256, z: -210, y: 66, w: 640, h: 95, scroll: 1.0, tint: [1, .92, .85, .36] },
    // Rolling earthy hills wider than the viewport so no billboard seam appears even during camera pan
    { paint: rollingHills, texWidth: 2048, texHeight: 256, z: -230, y: 34, w: 720, h: 76, scroll: 0, tint: [1, .95, .88, 1] },
    // Cypress & willow swamp treeline wider than the viewport
    { paint: swampTreeline, texWidth: 2048, texHeight: 256, z: -155, y: 26, w: 520, h: 58, scroll: 0, tint: [1, .96, .9, 1] },
    // Gentle closer twilight cloud wisps
    { paint: painters.clouds('rgba(75,85,105,', 20), texWidth: 1024, texHeight: 256, z: -145, y: 58, w: 520, h: 75, scroll: 1.8, tint: [1, .95, .92, .28] },
  ],

  rain: null,
  lightning: null,
};
