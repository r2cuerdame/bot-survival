import { createAudio, THEMES, noteFreq, clear } from '../../shared-audio/js/index.js';
import { tone, noise } from '../../shared-audio/js/voices.js';

const T = THEMES.stone;
const CHORD = [0, 2, 3];
const OFFSET = { F: 0, W: 1, L: 2 };
const STAGGER = 0.035;
const MUTE_KEY = 'dungeonHero.muted';

const num = (v, d) => (Number.isFinite(v) ? v : d);
const elem = (e) => (OFFSET[e] != null ? e : 'F');
const isBone = (d) => d.e === 'K' || d.sk === 1;

function bone(engine, t, o) {
  const f = o.freq || 1500 + engine.rand() * 1600;
  const g = o.gain == null ? 0.5 : o.gain;
  const bus = o.bus || 'sfx';
  noise(engine, t, { freq: f * 1.3, q: 7, dur: 0.014, gain: g * 1.6, bus });
  tone(engine, t, { wave: 'triangle', freq: f * 0.5, partials: [1, 3.92], amps: [1, 0.45], decays: [1, 0.5], dur: 0.05, gain: g * 0.22, attack: 0.001, bus });
}

function bones(engine, t, gaps, o) {
  let at = t;
  gaps.forEach((gap, i) => {
    at += gap;
    const k = gaps.length > 1 ? i / (gaps.length - 1) : 0;
    const lo = o.lo + (o.hi - o.lo) * (o.rise ? k : 0);
    bone(engine, at, { freq: lo * (1 + engine.rand() * o.spread), gain: o.g0 + (o.g1 - o.g0) * k, bus: o.bus });
  });
  return at;
}

function knock(engine, t, f, g, bus) {
  tone(engine, t, { wave: 'triangle', freq: f, partials: [1, 2.3, 4.1], amps: [1, 0.5, 0.3], decays: [1, 0.6, 0.35], dur: 0.13, gain: g, lp: 3000, attack: 0.001, bus });
  noise(engine, t, { freq: 1200, q: 3, dur: 0.025, gain: g * 2.2, bus });
  tone(engine, t, { wave: 'sine', freq: 85, to: 45, dur: 0.1, gain: g * 0.7, bus });
}

export function elemFreq(e, lv) {
  const k = OFFSET[elem(e)] + Math.max(0, Math.min(8, num(lv, 1) - 1));
  return noteFreq(T, CHORD[k % 3] + 5 * Math.floor(k / 3));
}

function elemVoice(engine, t, e, f, o) {
  const bus = o.bus || 'sfx';
  const dur = o.dur || 0.22;
  const gain = o.gain || 0.2;
  if (e === 'F') {
    tone(engine, t, { wave: 'sawtooth', freq: f, to: o.to, glide: o.glide, dur, gain: gain * 0.8, lp: 1800, lpq: 1.1, attack: 0.004, bus });
    tone(engine, t, { wave: 'sine', freq: f / 2, dur: dur * 0.8, gain: gain * 0.5, bus });
  } else if (e === 'W') {
    tone(engine, t, { wave: 'sine', freq: f * 1.25, to: o.to || f * 0.82, glide: dur * 0.35, partials: [1, 2], amps: [1, 0.25], dur, gain, attack: 0.002, bus });
  } else {
    tone(engine, t, { wave: 'triangle', freq: f, to: o.to, glide: o.glide, partials: [1, 3], amps: [1, 0.2], dur, gain: gain * 1.1, attack: 0.002, bus });
    noise(engine, t, { freq: 2300, q: 3, dur: 0.012, gain: gain * 2.2, bus });
  }
}

const SOUNDS = {
  S1(engine, t, d, bus) {
    const v = engine.rand();
    noise(engine, t, { freq: 1900 + v * 700, q: 1.5, dur: 0.03, gain: 0.75, bus });
    tone(engine, t, { wave: 'sine', freq: 95 + v * 25, to: 52, dur: 0.04, gain: 0.12, bus });
  },
  S2(engine, t, d, bus) {
    noise(engine, t, { type: 'bandpass', freq: 900, to: 420, q: 0.9, dur: 0.13, attack: 0.02, gain: 0.5, bus });
    noise(engine, t + 0.12, { freq: 1600, q: 1.2, dur: 0.02, gain: 0.6, bus });
    tone(engine, t + 0.12, { ...T.body, freq: 120, to: 44, dur: 0.09, gain: 0.32, bus });
  },
  S3(engine, t, d, bus) {
    const e = elem(d.e);
    const lv = num(d.lv, 2);
    const f = elemFreq(e, lv);
    elemVoice(engine, t, e, f, { dur: 0.28, gain: 0.2, bus });
    elemVoice(engine, t + 0.045, e, f * 1.5, { dur: 0.26, gain: 0.14, bus });
    tone(engine, t + 0.045, { wave: 'triangle', freq: f * 2, dur: 0.16, gain: 0.06 + 0.015 * Math.min(4, lv), lp: 4200, bus });
    noise(engine, t, { freq: 2500, q: 1.6, dur: 0.014, gain: 0.35, bus });
  },
  S4(engine, t, d, bus) {
    const e = elem(d.e);
    const lv = num(d.lv, 1);
    const f = elemFreq(e, lv);
    elemVoice(engine, t, e, f / 2, { to: f, glide: 0.11, dur: 0.18, gain: 0.16 + 0.02 * Math.min(4, lv), bus });
    if (lv >= 2) elemVoice(engine, t + 0.02, e, f / 1.33, { to: f * 1.5, glide: 0.11, dur: 0.16, gain: 0.07 + 0.015 * Math.min(4, lv), bus });
    const sp = Math.max(1100, f * 2);
    tone(engine, t + 0.03, { wave: 'triangle', freq: sp, to: sp * 2, glide: 0.1, dur: 0.14, gain: 0.15 + 0.01 * Math.min(4, lv), lp: 5000, bus });
  },
  S5(engine, t, d, bus) {
    const e = elem(d.e);
    tone(engine, t, { wave: 'sine', freq: 2637, partials: [1, 1.5, 2.76], amps: [1, 0.6, 0.35], decays: [1, 0.7, 0.4], dur: 0.32, gain: 0.08, bus });
    tone(engine, t + 0.03, { wave: 'sine', freq: 3951, dur: 0.2, gain: 0.04, bus });
    elemVoice(engine, t + 0.06, e, elemFreq(e, 1), { dur: 0.24, gain: d.hero ? 0.16 : 0.12, bus });
  },
  S6(engine, t, d, bus) {
    if (isBone(d)) return boneDown(engine, t, d, bus);
    const e = elem(d.e);
    const lv = num(d.lv, 1);
    const spare = num(d.pow, lv) > lv;
    const f = elemFreq(e, lv);
    noise(engine, t, { freq: 2500, q: 1.6, dur: 0.016, gain: 0.7, bus });
    noise(engine, t + 0.004, { freq: 3200, q: 1.2, dur: 0.05, gain: 0.55, bus });
    tone(engine, t, { ...T.body, dur: 0.09, gain: 0.26, bus });
    noise(engine, t + 0.03, { type: 'lowpass', freq: 2200, to: 300, q: 0.7, dur: 0.26, gain: 0.32, bus });
    elemVoice(engine, t + 0.03, e, f, { to: f * 0.5, glide: 0.22, dur: 0.26, gain: 0.15, bus });
    tone(engine, t + 0.03, { wave: 'triangle', freq: f * 2, to: f, glide: 0.2, dur: 0.22, gain: 0.08, lp: 4200, bus });
    if (spare) tone(engine, t + 0.03, { wave: 'triangle', freq: f * 3, dur: 0.18, gain: 0.06, lp: 5000, bus });
  },
  S7(engine, t, d, bus) {
    clear(engine, { at: t, theme: 'stone', stars: 3, bus });
  },
  S8(engine, t, d, bus) {
    noise(engine, t, { freq: 520, to: 340, q: 1.4, dur: 0.16, attack: 0.02, gain: 0.6, bus });
    noise(engine, t, { freq: 2100, to: 1400, q: 2.5, dur: 0.14, attack: 0.015, gain: 0.36, bus });
    knock(engine, t + 0.14, 210, 0.3, bus);
  },
  S9(engine, t, d, bus) {
    const lv = num(d.lv, 1);
    noise(engine, t, { freq: 1800, q: 4, dur: 0.03, gain: 0.85, bus });
    noise(engine, t + 0.01, { type: 'lowpass', freq: 3200, to: 380, q: 0.7, dur: 0.3, gain: 0.5, bus });
    tone(engine, t + 0.03, { ...T.body, dur: 0.11, gain: 0.32, bus });
    tone(engine, t + 0.03, { wave: 'sine', freq: 72, to: 38, dur: 0.24, gain: 0.34, bus });
    bones(engine, t + 0.02, [0, 0.014, 0.012, 0.018, 0.013, 0.02, 0.016, 0.024].slice(0, 6 + Math.min(2, lv)), { lo: 1700, hi: 1700, spread: 0.9, g0: 0.75, g1: 0.35, bus });
  },
  S10(engine, t, d, bus) {
    const last = num(d.left, 2) <= 1;
    const gaps = last ? [0, 0.03, 0.026, 0.034, 0.028] : [0, 0.05, 0.045];
    bones(engine, t, gaps, { lo: last ? 1900 : 1500, hi: last ? 1900 : 1500, spread: 0.7, g0: last ? 0.5 : 0.36, g1: last ? 0.42 : 0.26, bus });
    if (last) {
      const g = noteFreq(T, 0) / 4;
      tone(engine, t + 0.02, { wave: 'sawtooth', freq: g, dur: 0.24, attack: 0.03, gain: 0.07, lp: 700, bus });
      tone(engine, t + 0.02, { wave: 'sawtooth', freq: g * Math.pow(2, 6 / 12), dur: 0.24, attack: 0.03, gain: 0.05, lp: 700, bus });
    }
  },
  S11(engine, t, d, bus) {
    const g = noteFreq(T, 0) / 4;
    const end = bones(engine, t, [0, 0.065, 0.052, 0.043, 0.036, 0.03, 0.026], { lo: 1100, hi: 2900, rise: true, spread: 0.25, g0: 0.3, g1: 0.6, bus });
    tone(engine, t, { wave: 'sawtooth', freq: g, to: g * 2, glide: 0.3, dur: 0.42, attack: 0.08, gain: 0.1, lp: 1100, lpq: 2, bus });
    tone(engine, t, { wave: 'sawtooth', freq: g * Math.pow(2, 1 / 12), to: g * 2 * Math.pow(2, 1 / 12), glide: 0.3, dur: 0.42, attack: 0.08, gain: 0.07, lp: 1100, lpq: 2, bus });
    const top = end + 0.05;
    noise(engine, top, { freq: 2300, q: 2, dur: 0.022, gain: 0.85, bus });
    tone(engine, top, { ...T.body, dur: 0.08, gain: 0.22, bus });
    tone(engine, top, { wave: 'triangle', freq: g * 8, to: g * 8 * Math.pow(2, 1 / 12), glide: 0.12, dur: 0.2, gain: 0.07, lp: 4000, bus });
  },
};

function boneDown(engine, t, d, bus) {
  const lv = num(d.lv, 1);
  noise(engine, t, { freq: 2500, q: 1.6, dur: 0.016, gain: 0.7, bus });
  noise(engine, t + 0.004, { freq: 3200, q: 1.2, dur: 0.05, gain: 0.5, bus });
  tone(engine, t, { ...T.body, dur: 0.09, gain: 0.26, bus });
  const end = bones(engine, t + 0.03, [0, 0.028, 0.034, 0.041, 0.05, 0.062, 0.075].slice(0, 5 + Math.min(2, lv - 1)), { lo: 2600, hi: 1300, rise: true, spread: 0.5, g0: 0.8, g1: 0.38, bus });
  tone(engine, end + 0.02, { wave: 'sine', freq: 90, to: 50, dur: 0.09, gain: 0.14, bus });
}

export const SOUND_KEYS = Object.keys(SOUNDS);

export function createDungeonAudio(engine, o = {}) {
  const canPlay = o.canPlay || (() => engine.ready && engine.state === 'running');
  let lastAt = -1;
  let lastCall = -1;

  function play(id, detail, at) {
    try {
      const fn = SOUNDS[id];
      if (!fn || !canPlay()) return false;
      const now = at != null ? at : engine.now();
      let t = now;
      if (lastCall >= 0 && now - lastCall < 0.001 && lastAt >= now) t = lastAt + STAGGER;
      lastCall = now;
      lastAt = t;
      fn(engine, t, detail && typeof detail === 'object' ? detail : {}, o.bus || 'sfx');
      return true;
    } catch (e) {
      return false;
    }
  }

  function warm() {
    if (!engine.ready) return false;
    const t = engine.now();
    for (const id of SOUND_KEYS) {
      for (const e of ['F', 'W', 'L', 'K']) SOUNDS[id](engine, t, { e, lv: 2, pow: 3, hero: true, sk: e === 'K' ? 1 : 0, left: e === 'K' ? 1 : 2 }, 'mute');
    }
    return true;
  }

  return { play, warm };
}

function readMuted() {
  try {
    return globalThis.localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {
    return false;
  }
}

function install() {
  if (typeof window === 'undefined' || window.DungeonHeroAudio) return;
  const engine = createAudio({ theme: 'stone', seed: 7, latencyKey: null });
  const dh = createDungeonAudio(engine);
  let muted = readMuted();
  const applyMute = () => engine.setVolume('master', muted ? -Infinity : 0);
  const unlock = () => {
    const p = engine.unlock();
    applyMute();
    dh.warm();
    return p;
  };
  engine.attachUnlock(window, () => {
    applyMute();
    dh.warm();
  });
  window.DungeonHeroAudio = {
    play: (id, detail) => (muted ? false : dh.play(id, detail)),
    unlock,
    warm: dh.warm,
    setMuted(on) {
      muted = !!on;
      try {
        globalThis.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch (e) {}
      applyMute();
    },
    get muted() {
      return muted;
    },
    get state() {
      return engine.state;
    },
  };
}

install();
