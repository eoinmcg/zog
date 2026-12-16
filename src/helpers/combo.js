import config from '../data/config';
import state from '../data/state';

const COMBO_DURATION = 4.5;
const THRESHOLDS = [
  { min: 35, mult: 5 },
  { min: 22, mult: 4 },
  { min: 12, mult: 3 },
  { min: 5,  mult: 2 },
];

export function getMultiplier(combo) {
  for (const t of THRESHOLDS) {
    if (combo >= t.min) return t.mult;
  }
  return 1;
}

export function addCombo(amount = 1) {
  const prevMult = state.multiplier || 1;
  state.combo = (state.combo || 0) + amount;
  state.comboTimer = COMBO_DURATION;
  state.comboMaxTimer = COMBO_DURATION;
  state.multiplier = getMultiplier(state.combo);
  const leveledUp = state.multiplier > prevMult;
  if (leveledUp) {
    config.sfx?.play('comboUp', false, 1, .88 + state.multiplier * .09, 0);
  }
  if (state.multiplier >= 5) {
    config.medalByKey?.streak_freak?.unlock();
  }
  return leveledUp;
}

export function addScore(points) {
  const mult = state.multiplier || 1;
  const total = Math.round(points * mult);
  state.score += total;
  return total;
}

export function resetCombo() {
  state.combo = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  state.comboMaxTimer = COMBO_DURATION;
}

export function updateCombo(dt) {
  if (!state.combo || state.gameOver || state.level?.exitReached) return;
  state.comboTimer -= dt;
  if (state.comboTimer <= 0) {
    if (state.multiplier >= 3) {
      config.sfx?.play('comboBreak', false, 1, 1, 0);
    }
    resetCombo();
  }
}
