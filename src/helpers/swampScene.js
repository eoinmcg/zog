import {
  EngineObject3D, Light3D, Mesh,
  buildBox, buildCylinder, buildSphere, buildGrid, buildMatrix,
  render3D, vec2, vec3, hsl, PI, rand,
} from 'littlejsengine';

let bbqMesh;
let chairMesh;

function getBbqMesh() {
  if (bbqMesh) return bbqMesh;
  const m = new Mesh();
  const cyl = buildCylinder(1, 1, 10, false);
  const box = buildBox(1);
  // Steel-gray legs/stand
  m.combine(box, buildMatrix(vec3(-.65, .38, .2), vec3(0, .1, .08), vec3(.35, .75, .5)), hsl(.58, .06, .42));
  m.combine(box, buildMatrix(vec3(.65, .36, -.15), vec3(.06, -.15, -.06), vec3(.35, .72, .5)), hsl(.58, .06, .38));
  // Steel-gray oil-drum BBQ barrel
  m.combine(cyl, buildMatrix(vec3(0, .95, 0), vec3(0, 0, PI * .5 + .03), vec3(.95, 1.7, .95)), hsl(.58, .06, .38));
  // Dark steel rim + propped steel lid behind
  m.combine(box, buildMatrix(vec3(0, 1.16, 0), vec3(0, 0, .03), vec3(1.72, .1, .92)), hsl(.58, .05, .2));
  m.combine(box, buildMatrix(vec3(0, 1.65, -.52), vec3(-.45, 0, .04), vec3(1.68, .75, .08)), hsl(.58, .06, .3));
  // Veggie skewer on the grate (no yellow cylinders)
  m.combine(box, buildMatrix(vec3(.08, 1.38, -.12), vec3(0, -.2, 0), vec3(.16, .14, .16)), hsl(.33, .85, .42));  // green pepper
  m.combine(box, buildMatrix(vec3(.24, 1.38, -.08), vec3(0, -.2, 0), vec3(.16, .14, .16)), hsl(.12, .45, .82));  // tofu cube
  m.combine(box, buildMatrix(vec3(.4, 1.38, -.04), vec3(0, -.2, 0), vec3(.16, .14, .16)), hsl(.02, .85, .5));    // tomato/pepper
  return bbqMesh = m;
}

let coalsMesh;
function getCoalsMesh() {
  if (coalsMesh) return coalsMesh;
  const m = new Mesh();
  const box = buildBox(1);
  const hot = hsl(.08, .25, .92);
  const bright = hsl(.12, .15, 1);
  const deep = hsl(0, 0, .68);
  // Raised glowing ember bed clearly visible over the grill rim
  m.combine(box, buildMatrix(vec3(0, 0, 0), vec3(), vec3(1.52, .14, .78)), deep);
  // Bumpy hot coal mounds peeking above the rim
  const chunks = [
    [-.52, .09, .14, .32, .16, .28, hot],
    [-.2, .11, -.08, .36, .18, .3, bright],
    [.15, .1, .16, .3, .16, .26, hot],
    [.48, .09, -.05, .34, .16, .28, bright],
    [-.38, .08, -.18, .26, .14, .24, hot],
    [.02, .12, .02, .28, .18, .24, bright],
    [.58, .08, .16, .24, .14, .22, hot],
  ];
  for (const [x, y, z, sx, sy, sz, c] of chunks) {
    m.combine(box, buildMatrix(vec3(x, y, z), vec3(.15, x * 2, -.1), vec3(sx, sy, sz)), c);
  }
  return coalsMesh = m;
}

function getLawnChairMesh() {
  if (chairMesh) return chairMesh;
  const m = new Mesh();
  const box = buildBox(1);
  const col = hsl(.48, .55, .68);
  const legCol = hsl(.48, .4, .55);
  m.combine(box, buildMatrix(vec3(-.42, .35, .38), vec3(.1, 0, .08), vec3(.1, .75, .1)), legCol);
  m.combine(box, buildMatrix(vec3(.42, .35, .38), vec3(.1, 0, -.08), vec3(.1, .75, .1)), legCol);
  m.combine(box, buildMatrix(vec3(-.42, .35, -.38), vec3(-.1, 0, .08), vec3(.1, .75, .1)), legCol);
  m.combine(box, buildMatrix(vec3(.42, .35, -.38), vec3(-.1, 0, -.08), vec3(.1, .75, .1)), legCol);
  m.combine(box, buildMatrix(vec3(0, .74, 0), vec3(-.06, 0, 0), vec3(.98, .1, .88)), col);
  m.combine(box, buildMatrix(vec3(0, 1.32, -.44), vec3(-.22, 0, 0), vec3(.96, 1.1, .1)), col);
  m.combine(box, buildMatrix(vec3(-.48, 1.05, -.02), vec3(), vec3(.1, .1, .82)), col);
  m.combine(box, buildMatrix(vec3(.48, 1.05, -.02), vec3(), vec3(.1, .1, .82)), col);
  return chairMesh = m;
}

export function buildSwampBackdrop() {
  render3D.bloom = false;

  const bbqPos = vec3(1.9, .05, .4);
  const grillLight = new Light3D(vec3(1.9, 1.65, .4), 7.5, hsl(.06, 1, .54), 1.6);

  // Murky swamp water + lumpy mud bank
  const water = new EngineObject3D(vec3(0, -.22, -45), buildGrid(vec2(260), 1, hsl(.38, .35, .12)));
  water.castShadow = false;

  const mudSpots = [
    [0, -.12, .2, 6.2, .36, hsl(.28, .38, .2)],
    [-3.5, -.16, -1.5, 4.4, .32, hsl(.14, .32, .2)],
    [3.8, -.15, -.8, 4.0, .34, hsl(.26, .35, .18)],
    [1.2, -.18, 2.2, 3.2, .28, hsl(.12, .3, .19)],
  ];
  for (const [x, y, z, r, h, c] of mudSpots) {
    const m = new EngineObject3D(vec3(x, y, z), buildCylinder(r, h, 10, false), undefined, c);
    m.castShadow = false;
  }

  // Steel-gray oil-drum BBQ + prominent glowing ember bed
  const bbq = new EngineObject3D(bbqPos, getBbqMesh());
  bbq.rotation3D.y = -.22;
  bbq.castShadow = false;
  const coals = new EngineObject3D(
    bbqPos.add(vec3(0, 1.24, 0)),
    getCoalsMesh(),
    undefined,
    hsl(.06, 1, .6)
  );
  coals.rotation3D.y = -.22;
  coals.emissive = 1;
  coals.castShadow = false;

  // Crooked lawn chair + half-sunk tire
  const chair = new EngineObject3D(vec3(-3.3, .05, -.4), getLawnChairMesh());
  chair.rotation3D = vec3(.06, .55, -.08);
  chair.castShadow = false;

  const tire = new EngineObject3D(vec3(3.6, .1, -2.3), buildCylinder(1.1, .4, 10, false), undefined, hsl(0, 0, .14));
  tire.rotation3D = vec3(.45, .3, .25);
  tire.castShadow = false;

  // 26 glowing swamp fireflies
  const fireflies = [];
  const ffMesh = buildSphere(.08, 5, 4);
  for (let i = 0; i < 26; i++) {
    const ff = new EngineObject3D(
      vec3(rand(-9, 9), rand(.5, 4.5), rand(-10, 3.5)),
      ffMesh,
      undefined,
      hsl(rand(.13, .22), 1, .65)
    );
    ff.emissive = 1;
    ff.castShadow = false;
    ff.basePos = ff.pos3D.copy();
    ff.phase = rand(0, PI * 2);
    ff.speed = rand(.8, 2.0);
    fireflies.push(ff);
  }

  return { bbqPos, grillLight, coals, fireflies };
}
