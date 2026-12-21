import { sharedAudio } from './handoff.mjs';

const cues = {
  start: [160, 85, .09, .16],
  reveal: [790, 180, .11, .13],
  pin: [1200, 670, .055, .10],
  select: [410, 160, .045, .10],
  thread: [680, 510, .18, .10],
  miss: [155, 54, .25, .19],
  clear: [185, 73, .32, .22],
};
const durations = { start: 10, reveal: 10, pin: 10, select: 10, thread: 16, miss: 30, clear: 24 };
let context;
let output;
let hum;
let sound = true;
let vibration = true;
let shared;
let engine;
let haptics;

if (sharedAudio) import(new URL(sharedAudio, import.meta.url)).then((module) => {
  shared = module;
}).catch(() => {});

function initialize() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return;
  }
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return;
  if (shared) {
    engine = shared.createAudio({ theme: 'paper', sfxDb: -8, uiDb: -16 });
    haptics = shared.createHaptics({ enabled: vibration, storageKey: '' });
    engine.unlock();
    context = engine.context;
    output = context.createGain();
    output.connect(engine.bus('music'));
    shared.warm(engine);
  } else {
    context = new Audio();
    context.resume().catch(() => {});
    output = context.createGain();
    output.connect(context.destination);
  }
  output.gain.value = sound ? 1 : 0;

  hum = context.createGain();
  hum.gain.value = .0001;
  hum.connect(output);
  for (const frequency of [54.8, 110.1, 164.6]) {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.connect(hum);
    oscillator.start();
  }
}

export function setSound(value) {
  sound = value;
  if (!output) return;
  output.gain.setTargetAtTime(value ? 1 : 0, context.currentTime, .03);
  engine?.setVolume('master', value ? 0 : -100);
}

export function setVibration(value) {
  vibration = value;
  haptics?.setEnabled(value);
  if (!value) navigator.vibrate?.(0);
}

export function ambience(active) {
  if (!hum) return;
  hum.gain.setTargetAtTime(active ? .016 : .0001, context.currentTime, .09);
}

export function playCue(event, pan = 0) {
  if (vibration) {
    if (haptics) haptics.pulse(durations[event]);
    else navigator.vibrate?.(durations[event]);
  }
  if (!sound) return;

  initialize();
  if (!context) return;
  if (engine) {
    if (event === 'miss') shared.miss(engine, { pan });
    else if (event === 'thread') shared.hit(engine, { grade: 'good', pan });
    else if (event !== 'clear') shared.tap(engine, { ui: event !== 'reveal', strong: event === 'start', pan });
    if (event !== 'clear') return;
  }

  const [from, to, length, volume] = cues[event];
  const at = context.currentTime;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = event === 'thread' ? 'sine' : 'triangle';
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  envelope.gain.setValueAtTime(.001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + .012);
  envelope.gain.exponentialRampToValueAtTime(.001, at + length);
  oscillator.connect(envelope);
  if (context.createStereoPanner) {
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    envelope.connect(stereo).connect(output);
  } else envelope.connect(output);
  oscillator.start(at);
  oscillator.stop(at + length + .01);
}
