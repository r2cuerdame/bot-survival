import { THEMES } from './themes.js';
import { tone, noise } from './voices.js';

const GRADE = { perfect: 1, great: 0.8, good: 0.6 };

const pick = (engine, o) => THEMES[o.theme || engine.theme] || THEMES.neon;
const when = (engine, o) => (o.at != null ? o.at : engine.now());
const live = (engine) => engine.ready && !!engine.context;
const gate = (engine, key, t, o) => o.bus === 'mute' || engine.once(key, t);

export function noteFreq(theme, step) {
  const n = theme.scale.length;
  const s = Math.max(0, Math.floor(step));
  return theme.root * Math.pow(2, (theme.scale[s % n] + 12 * Math.floor(s / n)) / 12);
}

export function tap(engine, o = {}) {
  if (!live(engine)) return false;
  const t = when(engine, o);
  if (!gate(engine, o.ui ? 'ui' : 'tap', t, o)) return false;
  const T = pick(engine, o);
  const kc = o.strong ? 1.25 : 0.62;
  const kb = o.strong ? 0.85 : 0.62;
  const bus = o.bus || (o.ui ? 'ui' : 'sfx');
  noise(engine, t, { ...T.click, freq: T.click.freq * (o.strong ? 1.1 : 1), gain: T.click.gain * kc, bus, pan: o.pan });
  tone(engine, t, { ...T.body, freq: T.body.freq * (o.strong ? 1.26 : 1), gain: T.body.gain * kb, bus, pan: o.pan });
  return true;
}

export function hit(engine, o = {}) {
  if (!live(engine)) return false;
  const t = when(engine, o);
  if (!gate(engine, 'hit', t, o)) return false;
  const T = pick(engine, o);
  const grade = GRADE[o.grade] ? o.grade : 'great';
  const k = GRADE[grade];
  const c = Math.max(0, o.combo || 0);
  const f = noteFreq(T, o.step != null ? o.step : c % 8);
  const bus = o.bus || 'sfx';
  const len = T.note.decay * (grade === 'perfect' ? 1.25 : 1);
  tone(engine, t, { ...T.note, freq: f, dur: len, gain: 0.3 * k, bus, pan: o.pan });
  if (T.bright && grade !== 'good') tone(engine, t, { wave: T.bright.wave, freq: f * 2, dur: len * 0.6, gain: T.bright.gain * 0.3 * k, lp: 4200, bus, pan: o.pan });
  noise(engine, t, { freq: 2500, q: 1.6, dur: 0.014, gain: 0.55 * k, bus, pan: o.pan });
  if (grade === 'perfect') {
    noise(engine, t, { type: 'highpass', freq: T.air, q: 0.7, dur: 0.02, gain: 0.16, bus, pan: o.pan });
    tone(engine, t, { wave: 'sine', freq: 90, to: 45, dur: 0.12, gain: 0.15, bus });
  }
  if (c >= 8 && grade !== 'good') tone(engine, t, { wave: 'sine', freq: f * 2, dur: 0.35, attack: 0.004, gain: 0.04 + 0.025 * Math.min(3, Math.floor(c / 8)), bus, pan: o.pan });
  return true;
}

export function miss(engine, o = {}) {
  if (!live(engine)) return false;
  const t = when(engine, o);
  if (!gate(engine, 'miss', t, o)) return false;
  const T = pick(engine, o);
  const bus = o.bus || 'sfx';
  tone(engine, t, { ...T.miss, glide: T.miss.dur * 0.9, attack: 0.003, bus, pan: o.pan });
  noise(engine, t, { freq: 1500, to: 700, q: 0.8, dur: 0.09, gain: 0.7, bus, pan: o.pan });
  return true;
}

export function combo(engine, n, o = {}) {
  if (!live(engine)) return false;
  const t = when(engine, o);
  if (!gate(engine, 'combo', t, o)) return false;
  const T = pick(engine, o);
  const tier = n >= 100 ? 3 : n >= 50 ? 2 : n >= 25 ? 1 : 0;
  const base = T.scale.length + tier;
  const count = tier >= 2 ? 4 : 3;
  const bus = o.bus || 'sfx';
  for (let i = 0; i < count; i++) {
    tone(engine, t + i * 0.055, { ...T.note, freq: noteFreq(T, base + i * 2), dur: Math.max(0.22, T.note.decay), gain: 0.17, bus, pan: o.pan });
  }
  noise(engine, t + (count - 1) * 0.055, { type: 'highpass', freq: T.air, q: 0.6, dur: 0.18, attack: 0.02, gain: 0.05 + 0.015 * tier, bus, pan: o.pan });
  return true;
}

export function clear(engine, o = {}) {
  if (!live(engine)) return false;
  const t = when(engine, o);
  if (!gate(engine, 'clear', t, o)) return false;
  const T = pick(engine, o);
  const stars = Math.max(0, Math.min(3, o.stars == null ? 3 : o.stars));
  const n = T.scale.length;
  const bus = o.bus || 'sfx';
  [0, 2, 3, n].forEach((s, i) => {
    tone(engine, t + i * 0.1, { ...T.note, freq: noteFreq(T, s), dur: Math.max(0.3, T.note.decay), gain: 0.18, bus, pan: o.pan });
  });
  const hold = t + 0.45;
  const chord = stars >= 2 ? [n, n + 2, n + 3, 2 * n] : [n, n + 2, n + 3];
  chord.forEach((s) => {
    tone(engine, hold, { ...T.note, freq: noteFreq(T, s), dur: 1.6, attack: 0.02, gain: 0.1, bus, pan: o.pan });
  });
  tone(engine, hold, { wave: 'sine', freq: 110, to: 55, dur: 0.3, gain: 0.22, bus });
  for (let i = 0; i < stars; i++) {
    tone(engine, hold + 0.3 + i * 0.16, { wave: 'sine', freq: noteFreq(T, 2 * n + 2 * i), dur: 0.4, gain: 0.07, bus, pan: o.pan == null ? (i - 1) * 0.4 : o.pan });
  }
  return true;
}

export function warm(engine, theme) {
  if (!live(engine)) return false;
  const o = { bus: 'mute', theme };
  tap(engine, o);
  tap(engine, { ...o, strong: true });
  hit(engine, { ...o, grade: 'perfect', combo: 8 });
  miss(engine, o);
  combo(engine, 50, o);
  clear(engine, o);
  return true;
}
