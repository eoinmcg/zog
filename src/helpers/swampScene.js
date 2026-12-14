import {
  EngineObject3D, Light3D, Mesh,
  buildBox, buildCylinder, buildCone, buildSphere, buildGrid, buildMatrix,
  render3D, vec2, vec3, hsl, rgb, PI, rand,
} from 'littlejsengine';

let treeMesh;
let bbqMesh;
let chairMesh;

function getTreeMesh() {
  if (treeMesh) return treeMesh;
  const m = new Mesh();
  const cyl = buildCylinder(1, 1, 6, false);
  const cone = buildCone(1, 1, 5, false);
  m.combine(cone, buildMatrix(vec3(0, .6, 0), vec3(.08, 0, -.12), vec3(1.2, 1.3, 1.1)), hsl(.09, .32, .2));
  m.combine(cyl, buildMatrix(vec3(.2, 2.0, 0), vec3(.06, 0, -.16), vec3(.45, 3.3, .45)), hsl(.08, .3, .22));
  m.combine(cone, buildMatrix(vec3(.55, 3.7, .1), vec3(.1, .4, -.18), vec3(3.1, 1.5, 2.7)), hsl(.3, .38, .2));
  m.combine(cone, buildMatrix(vec3(.2, 4.6, -.2), vec3(-.08, 1.1, .14), vec3(2.1, 1.4, 2.0)), hsl(.33, .42, .24));
  m.combine(cone, buildMatrix(vec3(-.7, 2.8, .3), vec3(PI, 0, .08), vec3(.4, 1.3, .35)), hsl(.26, .22, .3));
  m.combine(cone, buildMatrix(vec3(1.4, 2.7, -.2), vec3(PI, 0, -.1), vec3(.35, 1.4, .35)), hsl(.26, .22, .28));
  return treeMesh = m;
}

function getBbqMesh() {
  if (bbqMesh) return bbqMesh;
  const m = new Mesh();
  const cyl = buildCylinder(1, 1, 10, false);
  const box = buildBox(1);
  // Rusty cinder-block stand
  m.combine(box, buildMatrix(vec3(-.65, .38, .2), vec3(0, .1, .08), vec3(.35, .75, .5)), hsl(0, 0, .42));
  m.combine(box, buildMatrix(vec3(.65, .36, -.15), vec3(.06, -.15, -.06), vec3(.35, .72, .5)), hsl(0, 0, .38));
  // Cut-in-half rusty oil drum barrel
  m.combine(cyl, buildMatrix(vec3(0, .95, 0), vec3(0, 0, PI * .5 + .03), vec3(.95, 1.7, .95)), hsl(.04, .55, .28));
  // Charred dark rim + bent lid propped behind
  m.combine(box, buildMatrix(vec3(0, 1.18, 0), vec3(0, 0, .03), vec3(1.72, .1, .92)), hsl(0, 0, .16));
  m.combine(box, buildMatrix(vec3(0, 1.65, -.52), vec3(-.45, 0, .04), vec3(1.68, .75, .08)), hsl(.03, .5, .22));
  // Vegan grill spread: yellow corn on the cob + colorful tofu/veggie skewers!
  m.combine(cyl, buildMatrix(vec3(-.42, 1.3, .12), vec3(0, .35, PI * .5), vec3(.2, .5, .2)), hsl(.14, .95, .56)); // corn
  m.combine(box, buildMatrix(vec3(.08, 1.29, -.12), vec3(0, -.2, 0), vec3(.16, .14, .16)), hsl(.33, .85, .42));  // green pepper
  m.combine(box, buildMatrix(vec3(.24, 1.29, -.08), vec3(0, -.2, 0), vec3(.16, .14, .16)), hsl(.12, .45, .82));  // tofu cube
  m.combine(box, buildMatrix(vec3(.4, 1.29, -.04), vec3(0, -.2, 0), vec3(.16, .14, .16)), hsl(.02, .85, .5));    // tomato/pepper
  m.combine(cyl, buildMatrix(vec3(.42, 1.3, .2), vec3(0, -.4, PI * .5), vec3(.18, .44, .18)), hsl(.14, .95, .54)); // corn #2
  return bbqMesh = m;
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
  render3D.setSky(
    hsl(.62, .35, .14),
    hsl(.08, .75, .44),
    hsl(.24, .35, .16),
    .9
  );
  render3D.setFog(20, 85);

  new Light3D(vec3(-5, 7, 9), 36, rgb(1, .82, .62), 1.35);
  const bbqPos = vec3(1.9, .05, .4);
  const grillLight = new Light3D(vec3(1.9, 1.5, .4), 6, hsl(.06, 1, .52), 1.2);

  // Murky swamp water + lumpy mud bank
  const water = new EngineObject3D(vec3(0, -.22, -20), buildGrid(vec2(180), 1, hsl(.38, .35, .12)));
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

  // Crooked weathered planks
  const plankMesh = buildBox(vec3(1.6, .1, .35));
  for (let i = 0; i < 5; i++) {
    const p = new EngineObject3D(
      vec3(-2.6 + i * .55, .04, 1.7 + rand(-.15, .15)),
      plankMesh,
      undefined,
      hsl(.08, .35, .24 + rand(-.04, .04))
    );
    p.rotation3D = vec3(rand(-.05, .05), rand(-.25, .25), rand(-.04, .04));
    p.castShadow = false;
  }

  // Dense cypress treeline (25 trees, 1 instanced draw call)
  const trees = getTreeMesh();
  const treeSpots = [
    [-6.0, -3.5, 1.15, .1], [-8.5, -6.5, 1.35, -.09], [-5.2, -7.8, 1.1, .07],
    [6.2, -4.2, 1.2, -.12], [8.8, -7.2, 1.4, .08], [5.0, -8.5, 1.05, -.06],
    [-14, -10, 1.5, .1], [-11, -12, 1.4, -.08], [-7.5, -11.5, 1.35, .11],
    [-4.0, -12.5, 1.25, -.07], [-1.0, -13.5, 1.3, .06], [2.2, -13, 1.25, -.1],
    [5.5, -12, 1.35, .09], [9.0, -11.5, 1.45, -.08], [12.5, -10.5, 1.5, .12],
    [15.5, -9.5, 1.4, -.1],
    [-18, -18, 1.8, -.07], [-13, -19, 1.7, .09], [-8.5, -18, 1.65, -.11],
    [-4.5, -19.5, 1.6, .08], [0, -20, 1.75, -.06], [4.5, -18.5, 1.65, .1],
    [9.5, -19.5, 1.7, -.09], [14, -18, 1.8, .07], [19, -17, 1.75, -.1],
  ];
  for (const [x, z, s, lean] of treeSpots) {
    const t = new EngineObject3D(vec3(x, -.18, z), trees);
    t.scale3D = vec3(s);
    t.rotation3D = vec3(0, rand(0, PI * 2), lean);
    t.castShadow = false;
  }

  // Oil-drum vegan BBQ + glowing coals
  const bbq = new EngineObject3D(bbqPos, getBbqMesh());
  bbq.rotation3D.y = -.22;
  bbq.castShadow = false;
  const coals = new EngineObject3D(
    bbqPos.add(vec3(0, 1.2, 0)),
    buildBox(vec3(1.45, .06, .75)),
    undefined,
    hsl(.05, 1, .52)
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
