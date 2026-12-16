import {
  EngineObject3D, render3D, Light3D, buildExtrude, buildCylinder,
  vec2, vec3, drawText, drawRect, tile, sin, time, timeDelta,
  engineImageFont, Color, BLACK, WHITE, hsl, lerp, PI,
  isTouchDevice, drawTextScreen, rand,
} from "littlejsengine";

import Scene from "./scene";
import config from "../data/config";
import state from "../data/state";
import levels from "../data/levels";
import { boom, buy } from "../helpers/particles";

const OPTIONS = {
  jetpack: {
    name: 'JetPack',
    subtitle: '+1 AIR JUMP',
    equipment: 'jetpack',
    props: { tile: 24, size: 1, extrude: .2 },
    pos: vec3(-4.5, .55, 0),
    textPos: vec2(-12, 3.4),
    quip: 'runs on swamp gas.\nmostly legal.',
  },
  raygun: {
    name: 'RayGun',
    subtitle: '+1 LASER BEAM',
    equipment: 'raygun',
    props: { tile: 8, size: 1.4, extrude: .2 },
    pos: vec3(0, .55, 0),
    textPos: vec2(0, 3.4),
    quip: 'fell off a saucer.\ndont ask whose.',
  },
  surprise: {
    name: 'Surprise!',
    props: { tile: 27, size: 1, extrude: .8 },
    pos: vec3(4.5, .55, 0),
    textPos: vec2(12, 3.4),
    quip: 'could be treasure.\ncould be lint.',
  },
};

const BUY_QUIPS = [
  'sold! no receipt!',
  'nice doing crime\nwith ya!',
  'tell nobody\nyou saw me.',
];

const BROKE_QUIPS = [
  'i dont take\nswamp IOUs.',
  'coins first,\ngator.',
];

const MID_GREETINGS = [
  'you again?\nstill in one piece!',
  'back so soon,\nswamp-thing?',
];

let pedestalBaseMesh;
let pedestalRimMesh;

function buildPedestal(pos) {
  pedestalBaseMesh ||= buildCylinder(1.05, .22, 18);
  pedestalRimMesh ||= buildCylinder(1.12, .07, 18);

  const base = new EngineObject3D(
    vec3(pos.x, pos.y - 1.15, pos.z),
    pedestalBaseMesh,
    undefined,
    hsl(.72, .25, .22)
  );
  base.castShadow = false;

  const rim = new EngineObject3D(
    vec3(0, .14, 0),
    pedestalRimMesh,
    undefined,
    hsl(.75, .5, .4)
  );
  rim.emissive = 1;
  rim.castShadow = false;
  base.addChild(rim);
  base.rim = rim;

  return base;
}

export default class Shop extends Scene {

  enter() {
    super.enter();

    render3D.bloom = false;
    render3D.camera.pos = vec3(0, 0, 8);
    render3D.camera.lookAt(vec3(0));

    const navy = config.palette.navy.col;
    const plum = config.palette.plum.col;
    const black = config.palette.black.col;
    render3D.setSky(black, navy, plum, .5);

    // Key light + sliding spotlight that follows the selected item
    new Light3D(vec3(0, 6, 8), 30, new Color(.9, .9, 1), 1.2);
    this.spotlight = new Light3D(vec3(-4.5, 2.6, 2.5), 14, config.palette.yellow.col, 2.2);

    this.initItems();
    const nextLevel = levels[state.currentLevel - 1];
    const greeting = nextLevel?.boss
      ? 'passport control\nahead. gear up!'
      : state.currentLevel <= 2
        ? 'psst... gator!\nneed contraband?'
        : MID_GREETINGS[Math.floor(rand(0, MID_GREETINGS.length))];
    this.zoggy = new Zoggy(greeting);
    this.zogPreview = new ZogPreview();

    this.active = 0;
    this.exitSelected = false;
    this.finished = false;
    this.displayCoins = state.coins;
  }

  update() {
    super.update();

    this.handleInput();

    const maxOptions = this.items.length - 1;
    if (this.active < 0) this.active = maxOptions;
    if (this.active > maxOptions) this.active = 0;

    // Smoothly roll coin counter on purchase
    if (Math.abs(this.displayCoins - state.coins) < .5) {
      this.displayCoins = state.coins;
    } else {
      this.displayCoins = lerp(this.displayCoins, state.coins, .18);
    }

    // Slide spotlight over active item
    const targetLightX = this.exitSelected ? 0 : this.items[this.active].pos.x;
    this.spotlight.pos3D.x = lerp(this.spotlight.pos3D.x, targetLightX, .14);
    this.spotlight.intensity = lerp(this.spotlight.intensity, this.exitSelected ? .7 : 2.2, .12);

    this.animateItems();
  }

  render() {
    const text = 'ZOGGYS DODGY MERCH';
    drawText(text, vec2(0, 9.9), 2, BLACK);
    drawText(text, vec2(0, 10), 2);

    const font = engineImageFont;
    const numCoins = Math.round(this.displayCoins).toString().padStart(3, '0');

    font.drawText('COINS: ' + numCoins, vec2(0, 6.9), .8, true, config.palette.black.col);
    font.drawText('COINS: ' + numCoins, vec2(0, 7), .8, true, config.palette.yellow.col);

    const activeCol = config.palette.red.col;
    const col = config.palette.gray.col;

    this.items.forEach((o, i) => {
      const selected = !this.exitSelected && i === this.active;
      const shakeX = o.shakeTimer > 0 ? Math.sin(time * 55) * .35 : 0;

      if (selected) {
        drawRect(
          o.textPos.add(vec2(shakeX, -3.5)),
          vec2(8.4, 10.4),
          config.palette.black.mk(.25)
        );

        // Price tag
        const maxed = o.stats && o.stats.current >= o.stats.max;
        const price = this.getPrice(o);
        const canAfford = state.coins >= price;
        const priceText = maxed ? 'MAX' : `${price}C`;
        const tagCol = maxed
          ? config.palette.grass.col
          : canAfford
            ? config.palette.yellow.col
            : config.palette.red.col;

        const tagPos = o.textPos.add(vec2(-3.4 + shakeX, .8));
        const tagSize = vec2(1.9);

        // Dark offset shadow
        drawRect(tagPos.add(vec2(.12, -.12)), tagSize, config.palette.black.col, 0, 0, 1);

        // Circular tag
        drawRect(tagPos, tagSize, tagCol, 0, 0, 1);
        font.drawText(priceText, tagPos.add(vec2(-1, 1)), .8, true, tagCol);
      }

      font.drawText(
        o.name.toUpperCase(),
        o.textPos.add(vec2(shakeX, -.1)),
        .7,
        true,
        BLACK
      );

      font.drawText(
        o.name.toUpperCase(),
        o.textPos.add(vec2(shakeX, 0)),
        .7,
        true,
        selected ? activeCol : col
      );

      this.drawUpgradeBar(o);

      // 1-line perk subtitle under upgrade bar (selected item only)
      if (selected && o.subtitle) {
        font.drawText(o.subtitle, o.textPos.add(vec2(shakeX, -8.2)), .42, true, BLACK);
        font.drawText(o.subtitle, o.textPos.add(vec2(shakeX, -8.1)), .42, true, config.palette.yellow.col);
      }
    });

    const exitCol = this.exitSelected ? activeCol : col;
    const exitPos = vec2(0, -6.5);

    if (this.exitSelected) {
      drawRect(
        exitPos,
        vec2(8, 1.5),
        config.palette.black.mk(.35)
      );
    }

    font.drawText('EXIT', exitPos.add(vec2(0, -.1)), .8, true, BLACK);
    font.drawText('EXIT', exitPos, .8, true, exitCol);

    const uiHint = isTouchDevice
      ? this.exitSelected
        ? 'SWIPE UP: CANCEL | TAP: EXIT'
        : 'SWIPE L&R: SELECT | DOWN: EXIT | TAP: BUY'
      : this.exitSelected
        ? 'UP: CANCEL | ENTER: EXIT'
        : 'LEFT/RIGHT: SELECT | DOWN: EXIT | ENTER: BUY';

    engineImageFont.drawText(uiHint, vec2(0, -9.5), .52, true, config.palette.grass.col);
  }

  renderPost() {
    super.renderPost?.();

    const zoggy = this.zoggy;
    if (!zoggy?.visibleText) return;

    const worldPos = zoggy.pos3D.copy().add(vec3(0, 1.7, 0));
    const screenPos = render3D.worldToScreen(worldPos);
    if (!screenPos) return;

    const scale = config.resScale || 1;
    const fontSize = Math.round(28 * scale);
    const lineHeight = Math.round(fontSize * 1.15);
    const lines = zoggy.visibleText.split('\n').map(l => l.trim());
    const startY = screenPos.y - (lines.length - 1) * lineHeight * .5;

    // Keep centered speech bubble from clipping past the left edge (use full message so it doesn't shift while typing)
    const fullLines = zoggy.message.split('\n').map(l => l.trim());
    const maxChars = Math.max(...fullLines.map(l => l.length));
    const minX = Math.round(maxChars * fontSize * .36 + 16 * scale);
    const textX = Math.max(minX, screenPos.x);

    const outlineWidth = Math.max(3, Math.round(6 * scale));
    lines.forEach((line, idx) => {
      drawTextScreen(
        line,
        vec2(textX, startY + idx * lineHeight),
        fontSize,
        config.palette.grass.col,
        outlineWidth,
        config.palette.black.col
      );
    });
  }

  getUncollectedHats() {
    const hat = state.equipment.hat;
    hat.collected ||= [hat.tile];
    return hat.tiles.filter(t => !hat.collected.includes(t));
  }

  drawUpgradeBar(o) {
    if (o.stats?.current === undefined || !o.stats.max) return;

    const size = vec2(1.4, .35);
    const gap = .15;
    const width = o.stats.max * size.x + (o.stats.max - 1) * gap;
    const start = o.textPos.x - width / 2 + size.x / 2;
    const y = o.textPos.y - 7;

    for (let i = 0; i < o.stats.max; i++) {
      const pos = vec2(start + i * (size.x + gap), y);
      const col = i < o.stats.current
        ? config.palette.grass.col
        : config.palette.gray.col;

      drawRect(pos, size, col);
    }
  }

  handleInput() {
    if (this.finished) return;
    this.handleUiInput();

    if (this.uiInput === 'left') {
      if (this.exitSelected) {
        this.exitSelected = false;
      } else {
        this.active = (this.active - 1 + this.items.length) % this.items.length;
      }
      config.sfx.play('walk');
      this.zoggy.say(this.items[this.active].quip);
    } else if (this.uiInput === 'right') {
      if (this.exitSelected) {
        this.exitSelected = false;
      } else {
        this.active = (this.active + 1) % this.items.length;
      }
      config.sfx.play('walk');
      this.zoggy.say(this.items[this.active].quip);
    } else if (this.uiInput === 'down') {
      if (!this.exitSelected) {
        this.exitSelected = true;
        config.sfx.play('walk');
        this.zoggy.say('act natural.\nkeep zig-zagging.');
      }
    } else if (this.uiInput === 'up') {
      if (this.exitSelected) {
        this.exitSelected = false;
        config.sfx.play('walk');
        this.zoggy.say(this.items[this.active].quip);
      }
    } else if (this.uiInput === 'enter') {
      if (this.exitSelected) {
        this.finished = true;
        config.sceneManager.changeScene('Play');
      } else {
        this.handlePurchase();
      }
    }
  }

  handlePurchase() {
    const o = this.items[this.active];
    const cost = this.getPrice(o);

    if (this.finished) return;

    if (o.stats && o.stats.current >= o.stats.max) {
      config.sfx.play('blip');
      o.shakeTimer = .25;
      this.zoggy.say("any more power\nand you'll explode.");
      return;
    }

    if (state.coins < cost) {
      config.sfx.play('blip');
      o.shakeTimer = .3;
      this.zoggy.say(BROKE_QUIPS[Math.floor(rand(0, BROKE_QUIPS.length))]);
      return;
    }

    if (o.isSurprise) {
      this.purchaseSurprise(o, cost);
      return;
    }

    state.coins -= cost;
    o.stats.current += 1;
    o.stats.owned = true;
    if (o.stats.max && o.stats.current >= o.stats.max) {
      config.medalByKey?.locked_loaded?.unlock();
    }

    o.popScale = 1.35;
    o.spinBoost = .28;
    config.sfx.play('score');
    buy(o.model.pos3D.copy());

    this.zoggy.say(BUY_QUIPS[Math.floor(rand(0, BUY_QUIPS.length))], true);
    this.zogPreview.refreshEquipment(true);
  }

  purchaseSurprise(o, cost) {
    state.coins -= cost;
    config.sfx.play('smash');
    boom(o.model.pos3D.copy(), 0);
    o.popScale = 1.4;
    o.spinBoost = .32;

    let tileIndex;
    const uncollectedHats = this.getUncollectedHats();

    if (!state.equipment.glasses.owned) {
      state.equipment.glasses.owned = true;
      config.medalByKey.look_cool.unlock();
      o.name = 'Sunglasses';
      tileIndex = state.equipment.glasses.tile;
      this.zoggy.say('instant cool.\nvery illegal.', true);
    } else if (uncollectedHats.length) {
      tileIndex = uncollectedHats[Math.floor(rand(0, uncollectedHats.length))];
      state.equipment.hat.tile = tileIndex;
      state.equipment.hat.collected.push(tileIndex);
      o.name = 'New Hat';
      this.zoggy.say('stolen from\nking zog.', true);
    } else if (state.lives < config.maxLives) {
      state.lives += 1;
      o.name = '+1 Life';
      tileIndex = 26; // heart tile
      this.zoggy.say('spare heart.\ndont ask where.', true);
    } else {
      state.score += 250;
      o.name = '+250 Pts';
      tileIndex = 20; // coin/score tile
      this.zoggy.say('too healthy!\ntake points.', true);
    }

    o.mesh = buildExtrude(tile(tileIndex, config.tileSize), vec2(1), .2);
    o.model.mesh = o.mesh;
    this.zogPreview.refreshEquipment(true);
  }

  animateItems() {
    this.items.forEach((o, i) => {
      if (!o.model) return;
      const selected = !this.exitSelected && i === this.active;

      if (o.shakeTimer > 0) o.shakeTimer = Math.max(0, o.shakeTimer - timeDelta);
      o.spinBoost = lerp(o.spinBoost, 0, .08);

      const targetScale = selected ? 1.0 : .72;
      o.popScale = lerp(o.popScale, targetScale, .14);
      o.model.scale3D = vec3(o.popScale);

      const targetZ = selected ? .55 : -.35;
      const bob = selected ? sin(time * 3.5 + i) * .14 : sin(time * 1.8 + i) * .05;
      const shakeX = o.shakeTimer > 0 ? Math.sin(time * 55) * .22 : 0;

      o.model.pos3D.x = o.pos.x + shakeX;
      o.model.pos3D.y = lerp(o.model.pos3D.y, o.pos.y + bob, .18);
      o.model.pos3D.z = lerp(o.model.pos3D.z, targetZ, .14);
      o.model.rotation3D.y += (selected ? .028 : .007) + o.spinBoost;

      const shade = selected ? 1 : .62;
      o.model.color = WHITE.scale(shade, 1);

      // Pedestal tracks Z slightly and lights up rim when selected
      if (o.pedestal) {
        o.pedestal.pos3D.z = lerp(o.pedestal.pos3D.z, selected ? .4 : -.35, .14);
        o.pedestal.rotation3D.y += selected ? .02 : .004;
        o.pedestal.rim.color = selected
          ? hsl(.14, 1, .6)
          : hsl(.75, .45, .32);
      }
    });
  }

  initItems() {
    this.items = Object.entries(OPTIONS).map(([key, o]) => {
      const mesh = buildExtrude(
        tile(o.props.tile, config.tileSize),
        vec2(o.props.size),
        o.props.extrude
      );

      const model = new EngineObject3D(o.pos.copy(), mesh);
      model.castShadow = false;
      const pedestal = buildPedestal(o.pos);

      return {
        ...o,
        isSurprise: key === 'surprise',
        mesh,
        model,
        pedestal,
        popScale: 1,
        spinBoost: 0,
        shakeTimer: 0,
        stats: o.equipment ? state.equipment[o.equipment] : null,
      };
    });
  }

  getPrice(o) {
    if (!o.stats) return 30; // Surprise!
    return 30 * (o.stats.current + 1);
  }

}

class Zoggy extends EngineObject3D {
  constructor(msg = 'welcome\nearthling!') {
    super(
      vec3(-6.8, -3.3, 0),
      buildExtrude(tile(62, config.tileSize), vec2(2.5), .5)
    );
    this.castShadow = false;
    this.baseY = this.pos3D.y;
    this.bobAmount = .06;
    this.bobSpeed = 1.5;
    this.bounce = 0;

    this.charDelay = .045;
    this.say(msg);
  }

  say(msg, celebrate = false) {
    this.message = msg;
    this.visibleText = '';
    this.speechStart = time;
    this.bounce = celebrate ? .55 : .25;
  }

  update() {
    super.update();

    this.bounce = lerp(this.bounce, 0, .15);
    this.pos3D.y =
      this.baseY +
      Math.sin(time * this.bobSpeed) * this.bobAmount +
      this.bounce;

    const elapsed = time - this.speechStart;
    if (elapsed < 0) return;

    const count = Math.min(
      this.message.length,
      Math.max(0, Math.floor(elapsed / this.charDelay))
    );

    if (count > this.visibleText.length) {
      this.visibleText = this.message.slice(0, count);
      if (this.message[count - 1] !== ' ' && this.message[count - 1] !== '\n') {
        config.sfx.play('walk');
      }
    }
  }
}

class ZogPreview extends EngineObject3D {
  constructor() {
    super(
      vec3(6.8, -3.0, 0),
      buildExtrude(tile(1, config.tileSize), vec2(1), .2)
    );
    this.scale3D = vec3(1.7);
    this.castShadow = false;
    this.baseY = this.pos3D.y;
    this.bounce = 0;
    this.spinBoost = 0;
    this.parts = [];

    this.refreshEquipment(false);
  }

  refreshEquipment(celebrate = false) {
    for (const part of this.parts) {
      part.destroy();
    }
    this.parts = [];

    const { raygun, jetpack, glasses, hat } = state.equipment;

    if (jetpack.owned) {
      const p = new EngineObject3D(
        vec3(-.5, -.1, 0),
        buildExtrude(tile(jetpack.tile, config.tileSize), vec2(.6), .2)
      );
      p.rotation3D.y = PI / 2;
      p.castShadow = false;
      this.addChild(p);
      this.parts.push(p);
    }
    if (raygun.owned) {
      const p = new EngineObject3D(
        vec3(.2, -.2, 0),
        buildExtrude(tile(raygun.tile, config.tileSize), vec2(.6), .3)
      );
      p.castShadow = false;
      this.addChild(p);
      this.parts.push(p);
    }
    if (glasses.owned) {
      const p = new EngineObject3D(
        vec3(-.24, .42, 0),
        buildExtrude(tile(glasses.tile, config.tileSize), vec2(.9), .32)
      );
      p.castShadow = false;
      this.addChild(p);
      this.parts.push(p);
    }
    if (hat.owned) {
      const p = new EngineObject3D(
        vec3(-.2, .45, 0),
        buildExtrude(tile(hat.tile, config.tileSize), vec2(1), .3)
      );
      p.castShadow = false;
      this.addChild(p);
      this.parts.push(p);
    }

    if (celebrate) {
      this.bounce = .65;
    }
  }

  update() {
    super.update();
    this.bounce = lerp(this.bounce, 0, .14);

    this.pos3D.y = this.baseY + Math.sin(time * 2.2) * .08 + this.bounce;
    const targetRot = PI + Math.sin(time * 1.1) * .22;
    this.rotation3D.y = lerp(this.rotation3D.y, targetRot, .08);
  }
}
