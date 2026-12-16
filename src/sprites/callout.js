import {
  EngineObject, Color, WHITE, BLACK,
  vec2, vec3, clamp, lerp, timeDelta,
  drawPoly, engineImageFont, render3D, screenToWorld,
} from 'littlejsengine';

import config from '../data/config';

const SLANT = 0.36; // Classic SEGA arcade italic shear (dx / dy)

// Build a centered parallelogram with consistent horizontal slant (top shifted right)
function skewQuad(cx, cy, w, h, slant = SLANT) {
  const hw = w * .5;
  const hh = h * .5;
  const hs = h * slant * .5;
  return [
    vec2(cx - hw + hs, cy + hh),
    vec2(cx + hw + hs, cy + hh),
    vec2(cx + hw - hs, cy - hh),
    vec2(cx - hw - hs, cy - hh),
  ];
}

// Build a horizontal strip inside a parent parallelogram, shifted to match slant
function skewStrip(cx, cy, w, stripH, offsetY, slant = SLANT) {
  return skewQuad(cx + offsetY * slant, cy + offsetY, w, stripH, slant);
}

// Draw pixel font text with crisp 4-way black outline + hard drop shadow
function drawOutlinedText(text, pos, size, color, alpha = 1, outlineCol = BLACK) {
  const sx = typeof size === 'number' ? size : size.x;
  const sy = typeof size === 'number' ? size : size.y;
  if (sx <= 0.02 || sy <= 0.02) return;

  const ox = Math.max(0.055, sx * 0.09);
  const oy = Math.max(0.055, sy * 0.09);
  const out = outlineCol.withAlpha(alpha);
  const shadow = BLACK.withAlpha(alpha * 0.85);
  const main = color.withAlpha(alpha);

  // Hard arcade drop shadow
  engineImageFont.drawText(text, pos.add(vec2(ox * 1.4, -oy * 1.7)), size, true, shadow);

  // 4-way crisp outline
  engineImageFont.drawText(text, pos.add(vec2(-ox, 0)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(ox, 0)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(0, -oy)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(0, oy)), size, true, out);

  // Foreground glyphs
  engineImageFont.drawText(text, pos, size, true, main);
}

// Draw bold 16-bit arcade sprite text: heavy 8-way black outline + deep stepped drop shadow
function drawClassic16BitText(text, pos, size, color, alpha = 1, shadowTint = BLACK) {
  const sx = typeof size === 'number' ? size : size.x;
  const sy = typeof size === 'number' ? size : size.y;
  if (sx <= 0.02 || sy <= 0.02) return;

  const ox = Math.max(0.08, sx * 0.125);
  const oy = Math.max(0.08, sy * 0.125);
  const out = BLACK.withAlpha(alpha);
  const deepShadow = shadowTint.withAlpha(alpha * 0.92);
  const main = color.withAlpha(alpha);

  // Deep stepped 16-bit arcade drop shadow (offset down-right)
  engineImageFont.drawText(text, pos.add(vec2(ox * 2.1, -oy * 2.3)), size, true, deepShadow);
  engineImageFont.drawText(text, pos.add(vec2(ox * 1.3, -oy * 1.5)), size, true, out);

  // Full 8-way thick black pixel border (cardinals + diagonals)
  engineImageFont.drawText(text, pos.add(vec2(-ox, 0)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(ox, 0)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(0, -oy)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(0, oy)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(-ox, -oy)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(ox, -oy)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(-ox, oy)), size, true, out);
  engineImageFont.drawText(text, pos.add(vec2(ox, oy)), size, true, out);

  // Foreground glyphs
  engineImageFont.drawText(text, pos, size, true, main);
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInCubic(t) {
  const u = clamp(t, 0, 1);
  return u * u * u;
}

function easeOutBack(t, overshoot = 1.7) {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

function resolveColor(c, fallback = WHITE) {
  if (!c) return fallback;
  if (typeof c === 'string') return config.palette[c]?.col || fallback;
  return c;
}

const activeBanners = [];
const BANNER_BASE_Y = 6.6;
const BANNER_SLOT_SPACING = 2.55;
const BANNER_MAX_STACK = 3;

function pruneBanners() {
  for (let i = activeBanners.length - 1; i >= 0; i--) {
    if (activeBanners[i].destroyed) activeBanners.splice(i, 1);
  }
}

export class SegaBanner extends EngineObject {
  constructor({
    label = 'BONUS!',
    reward = '',
    accent = 'yellow',
    stripe = 'orange',
    rewardTextCol = 'black',
    ttl = 1.25,
    style = null,
  } = {}) {
    super(vec2(0, BANNER_BASE_Y));

    this.label = String(label);
    this.reward = reward ? String(reward) : '';
    this.accentCol = resolveColor(accent, config.palette.yellow.col);
    this.stripeCol = resolveColor(stripe, config.palette.orange.col);
    this.rewardTextCol = resolveColor(rewardTextCol, BLACK);
    this.bodyCol = config.palette.navy2?.col || new Color(0.06, 0.09, 0.18, 1);
    this.style = style || config.calloutStyle || 'classic';

    this.age = 0;
    this.ttl = ttl;
    this.enterDur = this.style === 'classic' ? 0.12 : 0.15;
    this.exitDur = this.style === 'classic' ? 0.22 : 0.17;

    this.renderOrder = 1100;

    // Register at slot 0 (newest at top, older banners smoothly glide down)
    pruneBanners();
    activeBanners.unshift(this);
    while (activeBanners.length > BANNER_MAX_STACK) {
      const oldest = activeBanners.pop();
      if (oldest && !oldest.destroyed) {
        oldest.forceExit();
      }
    }

    this.slotY = BANNER_BASE_Y;
  }

  forceExit() {
    const exitStart = this.ttl - this.exitDur;
    if (this.age < exitStart) this.age = exitStart;
  }

  destroy() {
    const idx = activeBanners.indexOf(this);
    if (idx !== -1) activeBanners.splice(idx, 1);
    super.destroy();
  }

  update() {
    this.age += timeDelta;
    if (this.age >= this.ttl) {
      this.destroy();
      return;
    }

    pruneBanners();
    const slot = activeBanners.indexOf(this);
    const targetY = BANNER_BASE_Y - Math.max(0, slot) * BANNER_SLOT_SPACING;
    this.slotY = lerp(this.slotY, targetY, 0.24);
  }

  render() {
    if (config.noHud) return;
    if (this.style === 'classic') {
      this.renderClassic();
    } else {
      this.renderSega();
    }
  }

  // Classic 16-bit outlined strobe (Space Harrier / CPS-1 / System 16 arcade look)
  renderClassic() {
    const t = this.age;
    const exitStart = this.ttl - this.exitDur;

    // Rapid hardware sprite blink-out on final frames
    if (t > exitStart && ((t * 24) | 0) % 2 === 1) {
      return;
    }

    let scale = 1;
    let offsetY = 0;

    if (t < this.enterDur) {
      const u = t / this.enterDur;
      // Zoom-slam overshoot (1.75x -> 1.0x)
      scale = lerp(1.75, 1, easeOutBack(u, 1.1));
      offsetY = lerp(0.5, 0, easeOutCubic(u));
    } else if (t > exitStart) {
      const u = (t - exitStart) / this.exitDur;
      offsetY = u * 0.7;
    }

    const cy = this.slotY + offsetY;

    // 16-bit palette ramp cycle: initial white slam -> brisk accent/white/stripe shimmer
    let labelCol;
    let rewardCol;
    if (t < 0.09) {
      labelCol = WHITE;
      rewardCol = WHITE;
    } else {
      const step = ((t * 14) | 0) % 4;
      const ramp = [WHITE, this.accentCol, this.stripeCol, this.accentCol];
      labelCol = ramp[step];
      rewardCol = step % 2 === 0 ? config.palette.yellow.col : WHITE;
    }

    const labelSize = 0.96 * scale;
    const rewardSize = 0.84 * scale;

    if (this.reward) {
      drawClassic16BitText(this.label, vec2(0, cy + 0.36 * scale), labelSize, labelCol, 1);
      drawClassic16BitText(this.reward, vec2(0, cy - 0.66 * scale), rewardSize, rewardCol, 1);
    } else {
      drawClassic16BitText(this.label, vec2(0, cy), labelSize, labelCol, 1);
    }
  }

  // SEGA Model 2 / OutRun / Crazy Taxi skewed arcade ribbon banner
  renderSega() {
    const t = this.age;
    const exitStart = this.ttl - this.exitDur;

    // Motion envelope: Slam-in from left -> Hold -> Speed-zip exit to right
    let offsetX = 0;
    let scaleX = 1;
    let scaleY = 1;
    let alpha = 1;
    let stripeLag = 0;

    if (t < this.enterDur) {
      const u = t / this.enterDur;
      const slide = easeOutBack(u, 0.85);
      offsetX = lerp(-18, 0, slide);
      scaleX = lerp(1.22, 1, easeOutCubic(u));
      scaleY = lerp(0.72, 1, easeOutBack(u, 1.4));
      alpha = clamp(u * 4, 0, 1);
      stripeLag = lerp(-1.8, 0, easeOutCubic(u));
    } else if (t > exitStart) {
      const u = (t - exitStart) / this.exitDur;
      const zip = easeInCubic(u);
      offsetX = lerp(0, 22, zip);
      scaleX = lerp(1, 1.28, zip);
      scaleY = lerp(1, 0.18, zip);
      alpha = clamp(1 - u * 1.15, 0, 1);
      stripeLag = lerp(0, -1.2, zip);
    }

    if (alpha <= 0.02 || scaleY <= 0.05) return;

    const labelSize = 0.82;
    const rewardSize = 0.82;
    const labelW = Math.max(7.2, this.label.length * labelSize + 1.9);
    const rewardW = this.reward ? Math.max(2.9, this.reward.length * rewardSize + 1.35) : 0;
    const totalW = labelW + rewardW;
    const baseH = 1.72;

    const h = baseH * scaleY;
    const lw = labelW * scaleX;
    const rw = rewardW * scaleX;
    const tw = totalW * scaleX;

    const cx = offsetX;
    const cy = this.slotY;

    const leftEdge = cx - tw * .5;
    const labelCx = leftEdge + lw * .5;
    const rewardCx = leftEdge + lw + rw * .5;

    // Hard arcade drop shadow behind entire ribbon + speed stripes
    const shadowCol = BLACK.withAlpha(0.55 * alpha);
    const shOffX = 0.26 * scaleX;
    const shOffY = -0.24 * scaleY;
    drawPoly(skewQuad(cx + shOffX, cy + shOffY, tw + 0.16, h + 0.12), shadowCol);

    // Left SEGA speed stripes (two crisp slanted racing slashes)
    const gap1 = 0.24 * scaleX;
    const stripe1W = 0.44 * scaleX;
    const stripe2W = 0.22 * scaleX;
    const s1x = leftEdge - gap1 - stripe1W * .5 + stripeLag;
    const s2x = s1x - stripe1W * .5 - gap1 * .9 - stripe2W * .5 + stripeLag * .45;

    drawPoly(skewQuad(s1x + shOffX * .8, cy + shOffY * .8, stripe1W, h), shadowCol);
    drawPoly(skewQuad(s2x + shOffX * .8, cy + shOffY * .8, stripe2W, h), shadowCol);
    drawPoly(skewQuad(s1x, cy, stripe1W, h), this.accentCol.withAlpha(alpha));
    drawPoly(skewQuad(s2x, cy, stripe2W, h), this.stripeCol.withAlpha(alpha));

    // Main dark skewed chassis (label section)
    const bodyFill = this.bodyCol.withAlpha(0.93 * alpha);
    drawPoly(skewQuad(labelCx, cy, lw, h), bodyFill);

    // Top & bottom neon accent trim bars along the main chassis
    const topBarH = 0.17 * scaleY;
    const botBarH = 0.14 * scaleY;
    drawPoly(
      skewStrip(labelCx, cy, lw, topBarH, (h - topBarH) * .5),
      this.accentCol.withAlpha(alpha)
    );
    drawPoly(
      skewStrip(labelCx, cy, lw, botBarH, -(h - botBarH) * .5),
      this.stripeCol.withAlpha(alpha)
    );

    // Seamless skewed reward tab on the right side
    if (rw > 0) {
      drawPoly(skewQuad(rewardCx, cy, rw, h), this.accentCol.withAlpha(alpha));
      drawPoly(
        skewStrip(rewardCx, cy, rw, botBarH, -(h - botBarH) * .5),
        this.stripeCol.withAlpha(alpha)
      );
      const seamW = 0.12 * scaleX;
      drawPoly(skewQuad(leftEdge + lw, cy, seamW, h), WHITE.withAlpha(0.9 * alpha));
    }

    // Diagonal white arcade gloss sheen sweep right after slam-in
    const sheenStart = 0.12;
    const sheenDur = 0.24;
    if (t >= sheenStart && t <= sheenStart + sheenDur) {
      const su = (t - sheenStart) / sheenDur;
      const sheenW = Math.min(2.1 * scaleX, tw * 0.35);
      const minX = leftEdge + sheenW * .5;
      const maxX = leftEdge + tw - sheenW * .5;
      if (maxX > minX) {
        const sheenX = lerp(minX, maxX, easeOutCubic(su));
        const sheenAlpha = Math.sin(su * Math.PI) * 0.42 * alpha;
        drawPoly(skewQuad(sheenX, cy, sheenW, h), WHITE.withAlpha(sheenAlpha));
      }
    }

    // Crisp outer border frame around the joined ribbon
    drawPoly(skewQuad(cx, cy, tw, h), new Color(0, 0, 0, 0), 0.07, BLACK.withAlpha(0.9 * alpha));

    // Typography: label strobes white/accent briefly on impact, then locks crisp white
    const strobe = t < 0.26 && ((t * 28) | 0) % 2 === 1;
    const titleCol = strobe ? this.accentCol : WHITE;
    const textScale = vec2(labelSize * scaleX, labelSize * scaleY);
    drawOutlinedText(this.label, vec2(labelCx, cy + 0.02 * scaleY), textScale, titleCol, alpha);

    // Reward value inside the bright skewed tab
    if (rw > 0) {
      const rewScale = vec2(rewardSize * scaleX, rewardSize * scaleY);
      const rewCol = this.rewardTextCol.withAlpha(alpha);
      engineImageFont.drawText(
        this.reward,
        vec2(rewardCx + 0.05 * scaleX, cy - 0.05 * scaleY),
        rewScale,
        true,
        WHITE.withAlpha(0.45 * alpha)
      );
      engineImageFont.drawText(this.reward, vec2(rewardCx, cy + 0.02 * scaleY), rewScale, true, rewCol);
    }

    // 2-frame white impact flash overlay right on slam
    const flashDur = 0.09;
    if (t < flashDur) {
      const fu = 1 - t / flashDur;
      drawPoly(skewQuad(cx, cy, tw, h), WHITE.withAlpha(fu * 0.72 * alpha));
    }
  }
}

export class CloseCallPop extends EngineObject {
  constructor({
    pos3D = null,
    bonus = 50,
    dodgeDir = 1,
    ttl = 0.82,
    style = null,
  } = {}) {
    super(vec2(0, 0));

    this.anchor3D = pos3D
      ? pos3D.add(vec3(dodgeDir * 1.45, 1.95, 0))
      : null;
    this.projected = false;
    this.basePos = vec2(dodgeDir * 3.5, -1.5);
    this.bonusText = `+${bonus}`;
    this.age = 0;
    this.ttl = ttl;
    this.enterDur = 0.11;
    this.exitDur = 0.18;
    this.style = style || config.calloutStyle || 'classic';

    this.accentCol = config.palette.pink.col;
    this.bonusCol = config.palette.yellow.col;
    this.bodyCol = config.palette.navy2?.col || new Color(0.06, 0.09, 0.18, 1);

    this.renderOrder = 1120;
  }

  projectAnchor() {
    if (this.projected) return;
    this.projected = true;
    if (!this.anchor3D) return;

    const screenPos = render3D.worldToScreen(this.anchor3D);
    if (!screenPos) return;

    const world2D = screenToWorld(screenPos);
    // Keep comfortably inside viewport and below the upper SEGA banner zone
    this.basePos = vec2(
      clamp(world2D.x, -15.5, 15.5),
      clamp(world2D.y, -7.8, 3.8)
    );
  }

  update() {
    this.age += timeDelta;
    if (this.age >= this.ttl) {
      this.destroy();
    }
  }

  render() {
    if (config.noHud) return;
    this.projectAnchor();

    if (this.style === 'classic') {
      this.renderClassic();
    } else {
      this.renderSega();
    }
  }

  // Classic 16-bit outlined strobe near player (no backing plate)
  renderClassic() {
    const t = this.age;
    const exitStart = this.ttl - this.exitDur;

    if (t > exitStart && ((t * 24) | 0) % 2 === 1) {
      return;
    }

    let scale = 1;
    let rise = 0;

    if (t < this.enterDur) {
      const u = t / this.enterDur;
      scale = lerp(0.4, 1, easeOutBack(u, 2.1));
      rise = lerp(-0.4, 0, easeOutCubic(u));
    } else if (t > exitStart) {
      const u = (t - exitStart) / this.exitDur;
      rise = 0.6 + u * 1.1;
    } else {
      const holdU = (t - this.enterDur) / Math.max(0.01, exitStart - this.enterDur);
      rise = holdU * 0.6;
    }

    const cx = this.basePos.x;
    const cy = this.basePos.y + rise;

    const flash = t < 0.075;
    const step = ((t * 16) | 0) % 2;
    const labelCol = flash || step === 0 ? WHITE : this.accentCol;
    const bonusCol = flash || step === 1 ? WHITE : this.bonusCol;

    drawClassic16BitText('CLOSE CALL!', vec2(cx, cy + 0.36 * scale), 0.64 * scale, labelCol, 1);
    drawClassic16BitText(this.bonusText, vec2(cx, cy - 0.36 * scale), 0.72 * scale, bonusCol, 1);
  }

  // Compact SEGA mini-badge near player
  renderSega() {
    const t = this.age;
    const exitStart = this.ttl - this.exitDur;

    let scale = 1;
    let rise = 0;
    let alpha = 1;

    if (t < this.enterDur) {
      const u = t / this.enterDur;
      scale = lerp(0.35, 1, easeOutBack(u, 2.0));
      rise = lerp(-0.5, 0, easeOutCubic(u));
      alpha = clamp(u * 5, 0, 1);
    } else if (t > exitStart) {
      const u = (t - exitStart) / this.exitDur;
      scale = lerp(1, 0.92, u);
      rise = 0.55 + easeInCubic(u) * 1.35;
      const blink = ((t * 30) | 0) % 2 === 0 ? 1 : 0.35;
      alpha = clamp(1 - u * 1.05, 0, 1) * blink;
    } else {
      const holdU = (t - this.enterDur) / Math.max(0.01, exitStart - this.enterDur);
      rise = holdU * 0.55;
    }

    if (alpha <= 0.03 || scale <= 0.05) return;

    const cx = this.basePos.x;
    const cy = this.basePos.y + rise;

    const labelSize = 0.52 * scale;
    const bonusSize = 0.56 * scale;
    const w = 7.2 * scale;
    const h = 1.62 * scale;

    const shadowCol = BLACK.withAlpha(0.55 * alpha);
    drawPoly(skewQuad(cx + 0.18 * scale, cy - 0.18 * scale, w, h), shadowCol);
    drawPoly(skewQuad(cx, cy, w, h), this.bodyCol.withAlpha(0.9 * alpha));

    const barW = 0.34 * scale;
    drawPoly(
      skewQuad(cx - w * .5 + barW * .5, cy, barW, h),
      this.accentCol.withAlpha(alpha)
    );

    const trimH = 0.11 * scale;
    drawPoly(
      skewStrip(cx, cy, w, trimH, (h - trimH) * .5),
      this.accentCol.withAlpha(alpha)
    );
    drawPoly(
      skewStrip(cx, cy, w, trimH, -(h - trimH) * .5),
      this.accentCol.withAlpha(alpha)
    );
    drawPoly(skewQuad(cx, cy, w, h), new Color(0, 0, 0, 0), 0.055, BLACK.withAlpha(0.85 * alpha));

    const textX = cx + barW * 0.45;
    const topY = 0.30 * scale;
    const botY = -0.32 * scale;
    const strobe = t < 0.18 && ((t * 28) | 0) % 2 === 1;
    const labelCol = strobe ? WHITE : this.accentCol;

    drawOutlinedText('CLOSE CALL!', vec2(textX + topY * SLANT, cy + topY), labelSize, labelCol, alpha);
    drawOutlinedText(this.bonusText, vec2(textX + botY * SLANT, cy + botY), bonusSize, this.bonusCol, alpha);

    if (t < 0.075) {
      const fu = 1 - t / 0.075;
      drawPoly(skewQuad(cx, cy, w, h), WHITE.withAlpha(fu * 0.7 * alpha));
    }
  }
}

export function showBanner(opts) {
  return new SegaBanner(opts);
}

export function showCloseCall(opts) {
  return new CloseCallPop(opts);
}

export function toggleCalloutStyle() {
  config.calloutStyle = config.calloutStyle === 'classic' ? 'sega' : 'classic';
  return config.calloutStyle;
}
