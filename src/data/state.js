import { TimerSystem } from "../helpers/timer";
import equipment from "./equipment";
import { getItem } from "../helpers/store";

export const DEFAULT_HISCORE = 20000;

const createState = () => ({
  mute: false,
  score: 0,
  coins: 0,
  combo: 0,
  multiplier: 1,
  comboTimer: 0,
  comboMaxTimer: 4.5,
  lives: 2,
  shake: 0,
  speed: 1,
  currentLevel: 1,
  level: {},
  waves: new Map(),
  player: null,
  gameOver: false,
  continued: false,
  continueScore: 0,
  levelExitReached: false,
  hitStop: false,
  newHiscore: false,
  plays: getItem("plays", 0),
  hiScore: getItem("HiScore", DEFAULT_HISCORE),
  equipment: structuredClone(equipment),
  events: new TimerSystem(),
  fade: 0,
});


const state = createState();

export function resetState(keepEquipment = true) {
  const equipment = keepEquipment ? state.equipment : null

  Object.assign(state, createState())

  if (keepEquipment) {
    state.equipment = equipment
  }
}

export function resetEvents() {
  state.events = new TimerSystem()
}

export default state;
