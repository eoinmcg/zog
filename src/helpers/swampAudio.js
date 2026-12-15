import { Sound } from 'littlejsengine';
import state from '../data/state';

const sounds = {
  // Soft night swamp crickets
  cricket: new Sound([.11, .05, 4100, .01, .06, .08, 0, 1, , , 200, .02, .05, , 35, , , .5, .02]),
  // Deep bullfrog croak
  frog: new Sound([.26, .08, 92, .03, .12, .18, 2, 1.4, 2.5, , , , , .15, 22, .1, , .6, .04]),
  // Gentle BBQ grill sizzle
  sizzle: new Sound([.07, .1, 2200, .05, .25, .15, 4, 1, , , , , , .5, , , , .4, .05, , 1800]),
  // Twangy 8-bit swamp banjo pluck (base A3 = 220Hz, zero randomness for clean tuning)
  banjo: new Sound([.28, 0, 220, .003, .02, .18, 2, 2.2, , , , , , , , .05, , .45, .06]),
  // Classic 1950s sci-fi UFO theremin warble
  theremin: new Sound([.22, 0, 560, .2, .9, .5, 0, 1, 1.6, -.35, , , , , 6.5, , , .75, .1, .22]),
  // Airy upward suction whoosh as Kroki vanishes into the UFO
  whoosh: new Sound([.45, .05, 240, .06, .08, .28, 0, 1.2, 14, , , , , .95, , , , .65, .08, , 850]),
  // Bright retro arcade brass/triangle sting (base C4 = 261.63Hz)
  fanfare: new Sound([.34, 0, 261.63, .01, .07, .24, 1, 1.6, , , , , , , , , , .65, .04]),
};

// Laid-back Southern blues/banjo pluck pattern (pitch ratios relative to A3)
const BANJO_RIFF = [
  1.0,   // A3
  1.26,  // C#4
  1.498, // E4
  1.782, // G4
  1.498, // E4
  1.26,  // C#4
  1.0,   // A3
  .749,  // E3
  1.0,   // A3
  1.335, // D4
  1.498, // E4
  1.335, // D4
  1.189, // C4
  1.26,  // C#4
  1.0,   // A3
  .891,  // G3
];

function playSound(key, volume = 1, pitch = 1) {
  if (state.mute) return;
  sounds[key]?.play(undefined, volume, pitch, 0);
}

export function playCricket() {
  playSound('cricket', 1, .95 + Math.random() * .1);
}

export function playFrog() {
  playSound('frog', 1, .9 + Math.random() * .2);
}

export function playSizzle() {
  playSound('sizzle', 1, .9 + Math.random() * .2);
}

export function playBanjoStep(step) {
  const pitch = BANJO_RIFF[step % BANJO_RIFF.length];
  playSound('banjo', 1, pitch);
}

export function playUfoTheremin(pitch = 1) {
  playSound('theremin', 1, pitch);
}

export function playWhoosh(pitch = 1) {
  playSound('whoosh', 1, pitch);
}

export function scheduleVictorySting() {
  const notes = [
    [0,   1.0],   // C4
    [.09, 1.26],  // E4
    [.18, 1.498], // G4
    [.29, 2.0],   // C5
  ];
  for (const [delay, pitch] of notes) {
    if (delay === 0) playSound('fanfare', 1, pitch);
    else state.events.add(delay, () => playSound('fanfare', 1, pitch));
  }
}
