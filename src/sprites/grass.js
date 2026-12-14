import {
  EngineObject3D, Mesh, buildBox, buildCone, buildCylinder, buildExtrude, buildMatrix,
  render3D, tile, vec2, vec3, hsl, WHITE, PI, rand, randSign,
} from 'littlejsengine';

import config from '../data/config';
import state from '../data/state';
import { getGroundConfig } from './ground';

const propMeshCache = new Map();
const flatGrassMeshCache = new Map();

function buildThemeProps(theme) {
  const cone5 = buildCone(1, 1, 5, false);
  const cone6 = buildCone(1, 1, 6, false);
  const box = buildBox(1);

  if (theme === 'alien') {
    // Variant 0: Alien grass blade cluster
    const tuft = new Mesh();
    tuft.combine(cone5, buildMatrix(vec3(0, 1.1, 0), vec3(0, 0, .12), vec3(.55, 2.2, .55)), hsl(.42, .8, .55));
    tuft.combine(cone5, buildMatrix(vec3(-.38, .8, .15), vec3(.1, 0, .42), vec3(.45, 1.7, .45)), hsl(.46, .75, .45));
    tuft.combine(cone5, buildMatrix(vec3(.38, .75, -.15), vec3(-.1, 0, -.38), vec3(.45, 1.6, .45)), hsl(.38, .85, .5));

    // Variant 1: Alien crystal spire cluster
    const crystal = new Mesh();
    crystal.combine(cone6, buildMatrix(vec3(0, 1.4, 0), vec3(0, 0, -.08), vec3(.7, 2.8, .7)), hsl(.48, .9, .62));
    crystal.combine(cone6, buildMatrix(vec3(.45, .85, .2), vec3(.15, 0, -.32), vec3(.5, 1.8, .5)), hsl(.52, .95, .68));
    crystal.combine(cone6, buildMatrix(vec3(-.4, .65, -.2), vec3(-.12, 0, .28), vec3(.45, 1.4, .45)), hsl(.44, .85, .52));

    return [tuft, crystal];
  }

  if (theme === 'tunnel') {
    // Variant 0: Industrial yellow-capped safety bollard
    const bollard = new Mesh();
    bollard.combine(box, buildMatrix(vec3(0, .15, 0), vec3(), vec3(.9, .3, .9)), hsl(.55, .2, .22));
    bollard.combine(box, buildMatrix(vec3(0, .9, 0), vec3(), vec3(.45, 1.3, .45)), hsl(.55, .25, .32));
    bollard.combine(box, buildMatrix(vec3(0, 1.65, 0), vec3(), vec3(.5, .25, .5)), hsl(.13, .95, .6));

    // Variant 1: Conduit junction box
    const conduit = new Mesh();
    conduit.combine(box, buildMatrix(vec3(0, .65, 0), vec3(), vec3(1.1, 1.3, .9)), hsl(.56, .22, .26));
    conduit.combine(box, buildMatrix(vec3(0, 1.38, 0), vec3(), vec3(.9, .18, .7)), hsl(.52, .7, .52));

    return [bollard, conduit];
  }

  if (theme === 'desert') {
    // Variant 0: Martian rock spire cluster
    const spire = new Mesh();
    spire.combine(cone5, buildMatrix(vec3(0, 1.5, 0), vec3(.05, 0, .06), vec3(1.3, 3.0, 1.2)), hsl(.04, .48, .44));
    spire.combine(cone5, buildMatrix(vec3(.75, .75, .2), vec3(0, .5, -.15), vec3(.9, 1.6, .85)), hsl(.03, .42, .36));

    // Variant 1: Low faceted boulders
    const rocks = new Mesh();
    rocks.combine(cone6, buildMatrix(vec3(0, .55, 0), vec3(.1, .4, .08), vec3(1.5, 1.2, 1.3)), hsl(.05, .45, .48));
    rocks.combine(cone5, buildMatrix(vec3(-.75, .4, .35), vec3(-.1, 1.1, .15), vec3(.95, .9, .95)), hsl(.03, .4, .38));

    return [spire, rocks];
  }

  if (theme === 'night') {
    // Variant 0: Crooked moonlit monolith with violet shard
    const monolith = new Mesh();
    monolith.combine(box, buildMatrix(vec3(0, 1.4, 0), vec3(.06, .15, -.1), vec3(.85, 2.8, .55)), hsl(.76, .22, .3));
    monolith.combine(cone5, buildMatrix(vec3(0, 3.0, 0), vec3(.06, .15, -.1), vec3(.55, .9, .55)), hsl(.78, .85, .66));

    // Variant 1: Weathered crooked gravestone / cairn
    const stone = new Mesh();
    stone.combine(box, buildMatrix(vec3(0, .95, 0), vec3(-.05, 0, .14), vec3(1.1, 1.9, .4)), hsl(.75, .18, .36));
    stone.combine(box, buildMatrix(vec3(.65, .45, .2), vec3(0, .4, -.18), vec3(.55, .9, .45)), hsl(.76, .2, .28));

    return [monolith, stone];
  }

  if (theme === 'swamp') {
    const cyl6 = buildCylinder(1, 1, 6, false);

    // Variant 0: Giant glowing magenta toadstool + companion shroom
    const shroomA = new Mesh();
    shroomA.combine(cyl6, buildMatrix(vec3(0, .9, 0), vec3(0, 0, .06), vec3(.42, 1.8, .42)), hsl(.82, .25, .82));
    shroomA.combine(cone6, buildMatrix(vec3(.08, 2.0, 0), vec3(0, 0, .06), vec3(2.2, 1.0, 2.2)), hsl(.88, .92, .56));
    shroomA.combine(cyl6, buildMatrix(vec3(.95, .45, .3), vec3(0, 0, -.14), vec3(.25, .9, .25)), hsl(.82, .25, .8));
    shroomA.combine(cone6, buildMatrix(vec3(1.05, 1.0, .3), vec3(0, 0, -.14), vec3(1.2, .55, 1.2)), hsl(.5, .95, .58));

    // Variant 1: Tall cyan bioluminescent mushroom + lime sprout
    const shroomB = new Mesh();
    shroomB.combine(cyl6, buildMatrix(vec3(0, 1.15, 0), vec3(0, 0, -.08), vec3(.38, 2.3, .38)), hsl(.52, .25, .84));
    shroomB.combine(cone6, buildMatrix(vec3(-.1, 2.45, 0), vec3(0, 0, -.08), vec3(1.9, 1.1, 1.9)), hsl(.5, .95, .54));
    shroomB.combine(cyl6, buildMatrix(vec3(-.85, .4, -.25), vec3(0, 0, .16), vec3(.22, .8, .22)), hsl(.3, .3, .8));
    shroomB.combine(cone6, buildMatrix(vec3(-.95, .9, -.25), vec3(0, 0, .16), vec3(1.1, .55, 1.1)), hsl(.28, .92, .54));

    return [shroomA, shroomB];
  }

  // Spaceport: sleek runway beacon pylons
  const pylonA = new Mesh();
  pylonA.combine(box, buildMatrix(vec3(0, .18, 0), vec3(), vec3(1.0, .36, 1.0)), hsl(.72, .18, .24));
  pylonA.combine(box, buildMatrix(vec3(0, 1.2, 0), vec3(), vec3(.36, 1.8, .36)), hsl(.72, .15, .36));
  pylonA.combine(box, buildMatrix(vec3(0, 2.25, 0), vec3(), vec3(.5, .36, .5)), hsl(.52, 1, .65));

  const pylonB = new Mesh();
  pylonB.combine(box, buildMatrix(vec3(0, .18, 0), vec3(), vec3(1.0, .36, 1.0)), hsl(.72, .18, .24));
  pylonB.combine(box, buildMatrix(vec3(0, 1.0, 0), vec3(), vec3(.36, 1.4, .36)), hsl(.72, .15, .36));
  pylonB.combine(box, buildMatrix(vec3(0, 1.85, 0), vec3(), vec3(.5, .36, .5)), hsl(.92, 1, .66));

  return [pylonA, pylonB];
}

function getPropMeshes(theme) {
  let cached = propMeshCache.get(theme);
  if (!cached) {
    cached = buildThemeProps(theme);
    propMeshCache.set(theme, cached);
  }
  return cached;
}

function getFlatGrassMesh(tileIndex = 0) {
  let mesh = flatGrassMeshCache.get(tileIndex);
  if (!mesh) {
    mesh = buildExtrude(tile(tileIndex, config.tileSize), vec2(1), .1);
    flatGrassMeshCache.set(tileIndex, mesh);
  }
  return mesh;
}

export default class Grass extends EngineObject3D {
  static spawnZ = -200;   // horizon
  static laneHalf = 14.2; // keep the playable track clear

  constructor(randomZ = false, groundColor = WHITE, theme = 'alien', grassTile = 0) {
    const opts = getGroundConfig();
    const useProps = opts.roadsideProps !== false;
    const useThemes = opts.perLevelThemes !== false;
    const effectiveTheme = useThemes ? (opts.theme || theme) : 'alien';

    let mesh;
    if (useProps) {
      const meshes = getPropMeshes(effectiveTheme);
      mesh = meshes[Math.floor(rand(0, meshes.length))];
    } else {
      mesh = getFlatGrassMesh(grassTile);
    }

    super(vec3(), mesh, undefined, WHITE);
    this.useProps = useProps;
    this.useThemes = useThemes;
    this.theme = effectiveTheme;
    this.groundColor = groundColor;
    this.castShadow = false;
    this.receiveShadow = true;
    this.velocity3D = vec3(0, 0, state.speed);
    this.respawn(randomZ);
  }

  respawn(randomZ) {
    const opts = getGroundConfig();
    const z = randomZ
      ? rand(Grass.spawnZ, render3D.camera.pos.z)
      : Grass.spawnZ - rand(0, 20);

    if (!this.useProps) {
      // Original flat grass tiles
      const laneHalf = opts.laneBorders !== false ? 13.5 : 0;
      const x = (laneHalf + rand(0, 24)) * randSign();
      const s = rand(.6, 2);
      this.scale3D = vec3(s);
      this.rotation3D = vec3(-PI / 2, 0, 0);
      this.color = this.groundColor.scale(rand(.7, .9), 1);
      const y = (state.level?.groundObj?.getHeightAt(x, z) || 0) + .05;
      this.pos3D = vec3(x, y, z);
      return;
    }

    const tightLane = this.theme === 'tunnel' || this.theme === 'spaceport';
    const spreadX = tightLane ? rand(0, 5.5) : rand(0, 24);
    const x = (Grass.laneHalf + spreadX) * randSign();

    const s = tightLane ? rand(.85, 1.15) : rand(.75, 1.45);
    this.scale3D = vec3(s);
    this.rotation3D = vec3(0, tightLane ? 0 : rand(0, PI * 2), 0);

    const shade = rand(.85, 1.05);
    this.color = this.useThemes
      ? WHITE.scale(shade, 1)
      : this.groundColor.scale(shade, 1);

    const y = (state.level?.groundObj?.getHeightAt(x, z) || 0) - .35;
    this.pos3D = vec3(x, y, z);
  }

  update() {
    this.velocity3D.z = state.speed;
    if (this.pos3D.z > render3D.camera.pos.z + 2) {
      this.respawn(false);
    } else if (state.level?.groundObj?.hasHills) {
      const yOff = this.useProps ? -.35 : .05;
      this.pos3D.y = state.level.groundObj.getHeightAt(this.pos3D.x, this.pos3D.z) + yOff;
    }
  }
}
