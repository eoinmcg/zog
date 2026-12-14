import { rand } from "littlejsengine";
import { wavePatterns } from "../data/wavePatterns";
import Wave from '../sprites/wave';
import state from "../data/state";

export default function spawnWave(pattern = 'swoopLeft', num = 5) {
  const id = rand().toString(36).slice(2, 11);
  pattern = pattern || Object.keys(wavePatterns).rnd();

  state.waves.set(id, { remaining: num, total: num });
  for (let i = 0; i < num; i += 1) {
    state.events.add(.26 * i, () => {
      if (state.gameOver || state.level?.exitReached) return;
      new Wave(pattern, id);
    });
  }
}
