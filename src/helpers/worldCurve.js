// gah! runs like crap - dont use :(
import {
  Shader, EngineObject3D, Light3D, LensFlare3D, ParticleEmitter3D,
  engineObjects, render3D, lerp,
} from 'littlejsengine';

import state from '../data/state';
import { getGroundConfig } from '../sprites/ground';

const VERTEX_CODE = `
void mainVertex(inout vec3 pos, inout vec3 normal) {
  float dz = clamp(cameraPos.z - pos.z, 0.0, 220.0);
  float d2 = dz * dz;
  pos.x += d2 * curveX;
  pos.y += d2 * curveY;
}
`;

let curveShader;
let currentX = 0;
let currentY = 0;

function getCurveShader() {
  curveShader ||= new Shader('', VERTEX_CODE, {
    curveX: 0,
    curveY: 0,
  });
  return curveShader;
}

export function resetWorldCurve() {
  currentX = 0;
  currentY = 0;
  if (curveShader) {
    curveShader.setUniform('curveX', 0);
    curveShader.setUniform('curveY', 0);
  }
  render3D.frustumCulling = !(getGroundConfig().worldCurve !== false);
}

export function clearWorldCurve() {
  render3D.frustumCulling = true;
}

export function updateWorldCurve() {
  const enabled = getGroundConfig().worldCurve !== false;
  render3D.frustumCulling = !enabled;

  if (!enabled) {
    if (curveShader) {
      for (const o of engineObjects) {
        if (o.shader === curveShader) o.shader = undefined;
      }
    }
    return;
  }

  const shader = getCurveShader();
  const level = state.level;

  // Keep boss arena straight; gently bend left/right on runner levels
  let targetX = 0;
  let targetY = 0;
  if (level && !level.boss) {
    const t = (level.completed || 0) * .22;
    targetX = (Math.sin(t) * .7 + Math.sin(t * .47 + 1.3) * .3) * .0006;
    targetY = -.00018;
  }

  currentX = lerp(currentX, targetX, .05);
  currentY = lerp(currentY, targetY, .05);

  shader.setUniform('curveX', currentX);
  shader.setUniform('curveY', currentY);

  for (const o of engineObjects) {
    if (o.destroyed || !(o instanceof EngineObject3D)) continue;
    if (o instanceof Light3D || o instanceof LensFlare3D || o instanceof ParticleEmitter3D) continue;
    if (o.shader !== shader) o.shader = shader;
  }
}
