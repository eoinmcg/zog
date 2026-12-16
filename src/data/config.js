import Sfx from './sfx'
import palette from './palette'
import Swiper from '../helpers/swiper'

export default {
  W: 1422,
  H: 800,
  title: 'ESCAPE FROM ZOG!',
  tileSize: 8,
  palette: palette,
  maxX: 12,
  maxY: 9,
  maxLives: 3,
  font: 'Orbitron-ExtraBold',
  startScene: 'Splash',
  swipe: new Swiper(),
  sfx: new Sfx(),
  modelPaths: ['earth.glb', 'ufo.glb'],
  models: {},
  tiles: ['t.png', 'logo.png'],
  trackPaths: [
    "gameOver.m4a",
    "levelComplete.m4a",
    "DeepSpace.m4a",
    "GalacticBattle.m4a",
    "MeteorShower.m4a",
    "CosmicClash.m4a",
    "RedDwarf.m4a",
    "Nebula.m4a",
    "OrbitalAssault.m4a",
  ],
  tracks: [],
  music: null,
  useChunks: true, // true = choreographed encounter chunks (where defined), false = original random phases
  calloutStyle: 'classic', // 'classic' (16-bit outlined strobe) | 'sega' (skewed ribbon banner)
  ground: {
    scrollingPattern: true, // #1: scrolling patterned outer ground
    laneBorders: true,      // #2: center track with ±12 playable lane rails
    perLevelThemes: false,   // #3: per-level ground/prop themes (false = tinted by level.groundCol)
    roadsideProps: true,    // #4: 3D upright roadside props (false = original flat grass tiles)
    grass: true,            // false = disable both 3D roadside props and flat grass tiles
    outerHills: true,       // #5: rolling 3D hills outside the playable track
    worldCurve: false,       // subtle Subway Surfers-style vertex curve toward horizon
  },
}

/** Ground hills usage:
ground: {
  hillStyle: 'mesa', // 'rolling' | 'mesa' | 'jagged' | 'berms' | 'flat'
  hillAmp: 18,       // height
  hillStartX: 15,    // how close to the track hills begin rising
  hillRampW: 16,     // transition slope width
  hillFreq: 2,       // integer Z-frequency (1 or 2, stays seamlessly periodic)
}
 
**/
