import {
  EngineObject3D, Color,
  vec3, PI,
} from 'littlejsengine'

import alienGreen from '../weather/alienGreen';
import redDesert from '../weather/redDesert';
import lunarNight from '../weather/lunarNight';
import darkTunnel from '../weather/darkTunnel';
import mushroomTrip from '../weather/mushroomTrip';
import meteorShower from '../weather/meteorShower';
import deepSpace from '../weather/deepSpace';
import spacePort from '../weather/spacePort';

import Boss from '../sprites/boss';
import Grass from "../sprites/grass";
import Ground, { getGroundConfig } from "../sprites/ground";
import config from './config';
import state from './state';
import { alienStompIntro, alienChunks, tunnelChunks, showerChunks, nightChunks, swampChunks } from './chunks';

const bgs = [
  alienGreen,
  lunarNight,
  darkTunnel,
  mushroomTrip,
  meteorShower,
  redDesert,
  deepSpace,
  spacePort
]

// @note: level.phases: start & end are % of distance

export default [
  {
    title: 'ALIENOPOLIS',
    speed: .65,
    distance: 68,
    weather: bgs[0],
    music: 3,
    groundCol: new Color(.1, .5, .5),
    setUp() { makeGround(this.groundCol, 'alien') },
    chunks: alienChunks,
    chunkOptions: {
      startDist: 335, // ~8.6s at speed 0.65: crates enter right as final air-stomp hint appears
      opener: alienStompIntro,
    },
    phases: [
      { start: 18, end: 95, types: ['coins'], freq: [4, 6] },
      // { start: 0, end: 75, types: ['seeker'], freq: [3, 5] },
      { start: 40, end: 70, types: ['bat'], freq: [.5, 1.5] },
      // { start: 0, end: 75, types: ['crate'], freq: [3, 5] },
      { start: 18, end: 90, types: ['crate'], freq: [2, 4] },
      { start: 24, end: 48, types: ['totem'], freq: [.4, .8] },
      { start: 60, end: 90, types: ['totem'], freq: [.4, .8] },
      // { start: 0, end: 75, types: ['wave.left', 'wave.right', 'wave.center'], freq: [3, 5] },
    ],
    ground: {
      scrollingPattern: false, // #1: scrolling patterned outer ground
      laneBorders: true,      // #2: center track with ±12 playable lane rails
    },

  },
  {
    title: 'CRAWLSPACE',
    speed: .72,
    distance: 72,
    weather: bgs[2],
    music: 2,
    groundCol: new Color(.1, .4, .4),
    ground: {
      scrollingPattern: false, // #1: scrolling patterned outer ground
      laneBorders: true,      // #2: center track with ±12 playable lane rails
      roadsideProps: false,    // #4: 3D upright roadside props (false = original flat grass tiles)
      grass: false,            // no grass/props inside the tunnel
      outerHills: false,       // #5: rolling 3D hills outside the playable track
    },

    setUp() { makeGround(this.groundCol, 'tunnel') },
    chunks: tunnelChunks,
    phases: [
      { start: 3, end: 90, types: ['crawler'], freq: [1, 2] },
      { start: 0, end: 45, types: ['obstacle.long'], freq: [.5, 1] },
      { start: 50, end: 95, types: ['obstacle.long'], freq: [.4, .9] },
      { start: 0, end: 100, types: ['coins'], freq: [5, 8] },
      { start: 45, end: 50, types: ['crate'], freq: [1, 2] },
    ],
    obstacles: {
      col: 'plum',
      tile: 31
    }
  },
  {
    title: 'A LITTLE SHOWER',
    speed: .78,
    distance: 62,
    weather: bgs[4],
    music: 4,
    groundCol: new Color(.9, .6, .6),

    ground: {
      laneBorders: false,
      hillStyle: 'jagged',
    },
    setUp() { makeGround(this.groundCol, 'desert') },
    chunks: showerChunks,
    phases: [
      { start: 5, end: 95, types: ['coins'], freq: [5, 7] },
      { start: 5, end: 15, types: ['meteor'], freq: [1, 2] },
      { start: 15, end: 30, types: ['seeker'], freq: [2, 3] },
      { start: 25, end: 30, types: ['meteor'], freq: [1, 2] },
      { start: 5, end: 15, types: ['meteor'], freq: [1, 1.5] },
      { start: 30, end: 50, types: ['seeker'], freq: [1, 2] },
      { start: 30, end: 50, types: ['crate'], freq: [1, 3] },
      { start: 50, end: 65, types: ['meteor'], freq: [.5, 1] },
      { start: 65, end: 80, types: ['seeker'], freq: [1, 3] },
      { start: 75, end: 90, types: ['meteor'], freq: [.2, .7] },
      { start: 90, end: 100, types: ['crate'], freq: [.2, .7] },
    ],
  },
  {
    title: 'NIGHT FRIGHT',
    speed: .84,
    distance: 62,
    weather: bgs[1],
    music: 5,
    groundCol: new Color(.4, .3, .4),
    setUp() { makeGround(this.groundCol, 'night') },
    chunks: nightChunks,
    phases: [
      { start: 3, end: 95, types: ['crawler'], freq: [1, 2] },
      { start: 0, end: 95, types: ['obstacle'], freq: [.3, .8] },
      { start: 0, end: 95, types: ['coins'], freq: [5, 8] },
      // { start: 20, end: 95, types: ['wave.left', 'wave.right', 'wave.center'], freq: [3, 5] },
      { start: 20, end: 95, types: ['skull'], freq: [1, 2] },

    ],
    ground: {
      laneBorders: false,
      hillStyle: 'mesa',
      hillAmp: 72,
    },
    obstacles: {
      col: 'white',
      tile: 31,
      shape: 'spike'
    }
  },
  {
    title: 'SHROOM SWAMP',
    speed: .86,
    distance: 68,
    weather: bgs[3],
    music: 8,
    groundCol: new Color(.68, .54, .82),
    totemCol: 'grass',
    totemHeadCol: 'white',
    totemGlow: true,
    batGlow: true,
    crateGlow: true,
    setUp() { makeGround(this.groundCol, 'swamp') },
    chunks: swampChunks,
    phases: [
      { start: 0, end: 95, types: ['obstacle.flat'], freq: [.6, 1.3] },
      { start: 10, end: 90, types: ['totem'], freq: [2.2, 4] },
      { start: 10, end: 90, types: ['seeker'], freq: [1.5, 3] },
      { start: 15, end: 90, types: ['bat'], freq: [1.5, 3] },
      { start: 10, end: 95, types: ['coins'], freq: [5, 7] },
      { start: 25, end: 90, types: ['crate'], freq: [3, 5] },
    ],
    ground: {
      laneBorders: false,
      perLevelThemes: true,
      hillStyle: 'rolling',
      hillAmp: 14,
    },
    obstacles: {
      col: 'grass',
      tile: 31,
      glow: true,
      pool: true,
    }
  },
  {
    title: 'SPACE PORT',
    speed: .9,
    distance: 64,
    weather: bgs[6],
    music: 6,
    groundCol: new Color(.4, .3, .4),
    ground: {
      laneBorders: false,
      hillStyle: 'berms',
    },

    setUp() {
      makeGround(this.groundCol, 'spaceport')
      this.ufo = new EngineObject3D(vec3(6, 10, -200), config.models.ufo.mesh);
      this.ufo.rotation3D.x = -PI * .5
      this.ufo.scale3D = vec3(20);

    },
    phases: [
      { start: 5, end: 90, types: ['seeker'], freq: [2, 4] },
      { start: 5, end: 90, types: ['obstacle.flat'], freq: [2, 4] },
      { start: 10, end: 90, types: ['coins'], freq: [5, 8] },
      { start: 5, end: 88, types: ['wave.swoopLeft', 'wave.swoopRight', 'wave.figureS', 'wave.figureSMirror', 'wave.diveLoop'], freq: [4.5, 7] },
      { start: 90, end: 100, types: ['crate'], freq: [1, 2] },
    ],
    obstacles: {
      col: 'white',
      tile: 31,
      glow: true,
    }
  },
  {
    title: 'PASSPORT CONTROL',
    speed: 0,
    distance: 40,
    weather: bgs[6],
    music: 6,
    groundCol: new Color(.4, .3, .4),
    portal: false,
    boss: true,
    ground: {
      laneBorders: false,
      hillStyle: 'flat',
      roadsideProps: false,
      grass: false
    },


    setUp() {
      makeGround(this.groundCol, 'spaceport')
      this.ufo = new EngineObject3D(vec3(6, 2, -80), config.models.ufo.mesh);
      this.ufo.rotation3D.x = -PI * .5
      this.ufo.scale3D = vec3(20);
      state.level.ufo = this.ufo
      state.events.add(2, () => {
        new Boss()
      })
    },
    phases: [
    ],
  },
]

function makeGround(col, theme = 'alien', grassNum = 36, grassTile = 0) {
  const opts = getGroundConfig();
  new Ground(theme, col);
  if (opts.grass === false) return;
  const baseCount = opts.roadsideProps !== false ? grassNum : 50;
  const count = config.lowQuality ? Math.ceil(baseCount * .45) : baseCount;
  for (let i = count; i--;) {
    new Grass(true, col, theme, grassTile);
  }
}
