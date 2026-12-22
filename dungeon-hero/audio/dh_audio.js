import { createAudio, THEMES, noteFreq, clear } from '../../shared-audio/js/index.js';
import { tone, noise } from '../../shared-audio/js/voices.js';

const T = THEMES.paper;
const CHORD = [0, 1, 3];
const OFFSET = { F: 0, W: 1, L: 2 };
const STAGGER = 0.035;
const MUTE_KEY = 'dungeonHero.muted';

const num = (v, d) => (Number.isFinite(v) ? v : d);
const elem = (e) => (OFFSET[e] != null ? e : 'F');
const isBone = (d) => d.e === 'K' || d.sk === 1;
const vary = (engine, lo, hi) => lo + (hi - lo) * engine.rand();

function sheet(engine, t, o) {
  const ctx = engine.context;
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = engine.noise();
  src.loop = true;
  f.type = o.type || 'bandpass';
  f.Q.value = o.q == null ? 0.8 : o.q;
  f.frequency.setValueAtTime(o.freqs[0][1], t);
  o.freqs.slice(1).forEach(([at, v, jump]) => {
    if (jump) f.frequency.setValueAtTime(v, t + at);
    else f.frequency.exponentialRampToValueAtTime(v, t + at);
  });
  g.gain.setValueAtTime(0, t);
  o.gains.forEach(([at, v]) => g.gain.linearRampToValueAtTime(v, t + at));
  src.connect(f);
  f.connect(g);
  g.connect(engine.bus(o.bus || 'sfx'));
  src.start(t, engine.rand() * 0.9);
  src.stop(t + o.gains[o.gains.length - 1][0] + 0.02);
}

function swish(engine, t, o) {
  const d = o.dur;
  const peak = o.peak == null ? 0.4 : o.peak;
  sheet(engine, t, { q: o.q, type: o.type, bus: o.bus, freqs: [[0, o.freq], [d, o.to || o.freq]], gains: [[d * peak, o.gain], [d * (peak + (1 - peak) * 0.45), o.gain * 0.4], [d, 0]] });
}

function crinkle(engine, t, o) {
  const freqs = [[0, vary(engine, o.lo, o.hi)]];
  const gains = [];
  let at = 0;
  for (let i = 0; i < o.n; i++) {
    const k = o.n > 1 ? i / (o.n - 1) : 0;
    const len = vary(engine, 0.6, 1.4) * (o.len || 0.006);
    const g = (o.g0 + (o.g1 - o.g0) * k) * vary(engine, 0.55, 1);
    if (i) freqs.push([at, vary(engine, o.lo, o.hi) * (1 + (o.climb || 0) * k), true]);
    gains.push([at + 0.0008, g], [at + 0.0008 + len * 0.4, g * 0.3], [at + 0.0008 + len, 0]);
    at += 0.0018 + len + vary(engine, 0.2, 1.8) * (o.gap || 0.006) * (1 + (o.slow || 0) * k);
    gains.push([at, 0]);
  }
  sheet(engine, t, { q: o.q == null ? 1.3 : o.q, bus: o.bus, freqs, gains });
  return t + at;
}

function rip(engine, t, o) {
  const d = o.dur;
  swish(engine, t, { freq: o.freq || 1500, to: o.to || 4200, q: 0.8, dur: d, peak: 0.7, gain: o.gain * 0.5, bus: o.bus });
  return crinkle(engine, t, { n: Math.round(d / 0.009), lo: 1500, hi: 3000, climb: 0.7, len: 0.005, gap: 0.002, g0: o.gain * 0.7, g1: o.gain * 1.3, q: 0.9, bus: o.bus });
}

function peg(engine, t, f, g, bus) {
  tone(engine, t, { wave: 'triangle', freq: f, partials: [1, 2.7, 5.1], amps: [1, 0.6, 0.35], decays: [1, 0.6, 0.35], dur: 0.055, gain: g, attack: 0.001, bus });
  noise(engine, t, { freq: 1900, q: 2.5, dur: 0.01, gain: g * 2, bus });
  tone(engine, t, { wave: 'sine', freq: 130, to: 75, dur: 0.05, gain: g * 0.8, bus });
}

function board(engine, t, f, g, bus) {
  tone(engine, t, { wave: 'triangle', freq: f, to: f * 0.72, partials: [1, 1.83, 3.4], amps: [1, 0.55, 0.3], decays: [1, 0.6, 0.35], dur: 0.1, gain: g, lp: 1500, attack: 0.001, bus });
  noise(engine, t, { freq: 1300, q: 0.9, dur: 0.028, gain: g * 1.7, bus });
  tone(engine, t, { wave: 'sine', freq: 92, to: 50, dur: 0.11, gain: g * 0.9, bus });
}

function bone(engine, t, o) {
  noise(engine, t, { freq: o.freq, q: 2.2, dur: 0.012, gain: o.gain * 1.3, bus: o.bus });
  tone(engine, t, { wave: 'triangle', freq: o.freq * 0.42, partials: [1, 2.6], amps: [1, 0.4], decays: [1, 0.5], dur: 0.028, gain: o.gain * 0.3, attack: 0.001, bus: o.bus });
}

function bones(engine, t, gaps, o) {
  let at = t;
  gaps.forEach((gap, i) => {
    at += gap;
    const k = gaps.length > 1 ? i / (gaps.length - 1) : 0;
    bone(engine, at, { freq: (o.lo + (o.hi - o.lo) * k) * (1 + engine.rand() * o.spread), gain: o.g0 + (o.g1 - o.g0) * k, bus: o.bus });
  });
  return at;
}

function bell(engine, t, f, g, bus) {
  tone(engine, t, { wave: 'sine', freq: f, partials: [1, 2.76, 5.4], amps: [1, 0.45, 0.2], decays: [1, 0.5, 0.25], dur: 0.75, gain: g, attack: 0.001, bus });
}

function stamp(engine, t, g, bus) {
  noise(engine, t, { type: 'lowpass', freq: 2600, to: 500, q: 0.7, dur: 0.07, gain: g * 1.4, bus });
  noise(engine, t, { freq: 1900, q: 1.2, dur: 0.02, gain: g * 1.6, bus });
  tone(engine, t, { wave: 'sine', freq: 135, to: 48, dur: 0.16, gain: g, attack: 0.001, bus });
}

function rings(engine, t, times, o) {
  times.forEach((at, i) => {
    const k = times.length > 1 ? i / (times.length - 1) : 0;
    const f = (o.from + (o.to - o.from) * k) * vary(engine, 0.94, 1.06);
    tone(engine, t + at, { wave: 'sine', freq: f, partials: [1, 1.52, 2.31], amps: [1, 0.6, 0.3], decays: [1, 0.7, 0.4], dur: 0.07, gain: o.gain * vary(engine, 0.6, 1), attack: 0.001, bus: o.bus });
  });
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
    tone(engine, t, { wave: 'sawtooth', freq: f, to: o.to, glide: o.glide, dur, gain: gain * 0.7, lp: 2400, lpq: 0.9, attack: 0.006, bus });
    tone(engine, t, { wave: 'sine', freq: f / 2, dur: dur * 0.8, gain: gain * 0.4, bus });
  } else if (e === 'W') {
    tone(engine, t, { wave: 'sine', freq: f * 1.25, to: o.to || f * 0.82, glide: dur * 0.35, partials: [1, 3.01], amps: [1, 0.2], dur, gain, attack: 0.002, bus });
  } else {
    tone(engine, t, { wave: 'triangle', freq: f, to: o.to, glide: o.glide, partials: T.note.partials, amps: [1, 0.3, 0.12], dur, gain: gain * 1.1, attack: 0.002, bus });
  }
}

const SOUNDS = {
  S1(engine, t, d, bus) {
    const v = engine.rand();
    swish(engine, t, { freq: 2300 + v * 700, to: 3300 + v * 500, q: 0.9, dur: 0.05, gain: 0.15, bus });
    peg(engine, t + 0.04, 400 + v * 90, 0.15, bus);
  },
  S2(engine, t, d, bus) {
    swish(engine, t, { freq: 1500, to: 2700, q: 0.8, dur: 0.125, peak: 0.4, gain: 0.36, bus });
    crinkle(engine, t + 0.01, { n: 7, lo: 2200, hi: 4200, len: 0.005, gap: 0.006, g0: 0.2, g1: 0.14, bus });
    peg(engine, t + 0.12, 300, 0.32, bus);
  },
  S3(engine, t, d, bus) {
    const e = elem(d.e);
    const lv = num(d.lv, 2);
    const f = elemFreq(e, lv);
    crinkle(engine, t, { n: 9 + Math.min(5, lv), lo: 2600, hi: 5200, climb: 0.3, len: 0.005, gap: 0.007, slow: 1, g0: 0.55, g1: 0.18, bus });
    elemVoice(engine, t, e, f, { dur: 0.28, gain: 0.19, bus });
    elemVoice(engine, t + 0.045, e, f * 1.5, { dur: 0.26, gain: 0.13, bus });
    tone(engine, t + 0.045, { wave: 'triangle', freq: f * 2, dur: 0.16, gain: 0.06 + 0.015 * Math.min(4, lv), lp: 4200, bus });
  },
  S4(engine, t, d, bus) {
    const e = elem(d.e);
    const lv = num(d.lv, 1);
    const f = elemFreq(e, lv);
    crinkle(engine, t, { n: 8, lo: 2200, hi: 3800, climb: 0.6, len: 0.004, gap: 0.006, g0: 0.2, g1: 0.42, bus });
    elemVoice(engine, t, e, f / 2, { to: f, glide: 0.11, dur: 0.18, gain: 0.16 + 0.02 * Math.min(4, lv), bus });
    if (lv >= 2) elemVoice(engine, t + 0.02, e, f / 1.33, { to: f * 1.5, glide: 0.11, dur: 0.16, gain: 0.07 + 0.015 * Math.min(4, lv), bus });
    const sp = Math.max(1100, f * 2);
    tone(engine, t + 0.03, { wave: 'triangle', freq: sp, to: sp * 2, glide: 0.1, dur: 0.14, gain: 0.12 + 0.01 * Math.min(4, lv), lp: 5000, bus });
  },
  S5(engine, t, d, bus) {
    const e = elem(d.e);
    crinkle(engine, t, { n: 7, lo: 3000, hi: 6000, len: 0.004, gap: 0.004, g0: 0.5, g1: 0.25, bus });
    crinkle(engine, t + 0.085, { n: 6, lo: 2600, hi: 4800, len: 0.005, gap: 0.006, g0: 0.36, g1: 0.12, bus });
    tone(engine, t, { wave: 'sine', freq: 2637, partials: [1, 1.5], amps: [1, 0.5], decays: [1, 0.7], dur: 0.2, gain: 0.04, bus });
    elemVoice(engine, t + 0.06, e, elemFreq(e, 1), { dur: 0.24, gain: d.hero ? 0.16 : 0.12, bus });
  },
  S6(engine, t, d, bus) {
    if (isBone(d)) return boneDown(engine, t, d, bus);
    const e = elem(d.e);
    const lv = num(d.lv, 1);
    const spare = num(d.pow, lv) > lv;
    const f = elemFreq(e, lv);
    noise(engine, t, { freq: 2300, q: 1.2, dur: 0.016, gain: 0.7, bus });
    peg(engine, t, 240, 0.2, bus);
    const end = rip(engine, t + 0.012, { dur: 0.15 + 0.015 * Math.min(4, lv), gain: 0.62, bus });
    swish(engine, end + 0.01, { freq: 2600, to: 1100, q: 0.8, dur: 0.16, peak: 0.35, gain: 0.16, bus });
    elemVoice(engine, t + 0.03, e, f, { to: f * 0.5, glide: 0.22, dur: 0.26, gain: 0.14, bus });
    if (spare) tone(engine, t + 0.03, { wave: 'triangle', freq: f * 3, dur: 0.18, gain: 0.06, lp: 5000, bus });
  },
  S7(engine, t, d, bus) {
    clear(engine, { at: t, theme: 'paper', stars: 3, bus });
    const f = noteFreq(T, 10);
    bell(engine, t, f, 0.13, bus);
    bell(engine, t + 0.12, f, 0.1, bus);
    bell(engine, t + 0.24, f, 0.08, bus);
    stamp(engine, t + 0.43, 0.42, bus);
  },
  S8(engine, t, d, bus) {
    swish(engine, t, { freq: 520, to: 760, q: 0.9, dur: 0.17, peak: 0.6, gain: 0.55, bus });
    crinkle(engine, t, { n: 8, lo: 1100, hi: 2100, len: 0.01, gap: 0.007, g0: 0.26, g1: 0.36, q: 1.1, bus });
    board(engine, t + 0.145, 175, 0.34, bus);
  },
  S9(engine, t, d, bus) {
    const lv = num(d.lv, 1);
    board(engine, t, 150, 0.38, bus);
    crinkle(engine, t + 0.004, { n: 13, lo: 800, hi: 2400, len: 0.013, gap: 0.006, slow: 1.5, g0: 0.85, g1: 0.25, q: 0.9, bus });
    tone(engine, t + 0.02, { wave: 'sine', freq: 72, to: 38, dur: 0.24, gain: 0.32, bus });
    bones(engine, t + 0.02, [0, 0.016, 0.014, 0.02, 0.016, 0.024, 0.02, 0.03].slice(0, 5 + Math.min(3, lv)), { lo: 2700, hi: 1900, spread: 0.5, g0: 0.5, g1: 0.25, bus });
  },
  S10(engine, t, d, bus) {
    const last = num(d.left, 2) <= 1;
    const gaps = last ? [0, 0.03, 0.026, 0.034, 0.028] : [0, 0.05, 0.045];
    const lo = last ? 2300 : 1800;
    bones(engine, t, gaps, { lo, hi: lo, spread: 0.6, g0: last ? 0.5 : 0.36, g1: last ? 0.42 : 0.26, bus });
    crinkle(engine, t + 0.01, { n: last ? 8 : 5, lo: 2600, hi: 4400, len: 0.004, gap: 0.012, g0: 0.1, g1: 0.07, bus });
    if (last) {
      const g = noteFreq(T, 0) / 4;
      tone(engine, t + 0.02, { wave: 'sawtooth', freq: g, dur: 0.24, attack: 0.03, gain: 0.07, lp: 700, bus });
      tone(engine, t + 0.02, { wave: 'sawtooth', freq: g * Math.pow(2, 6 / 12), dur: 0.24, attack: 0.03, gain: 0.05, lp: 700, bus });
    }
  },
  S11(engine, t, d, bus) {
    const g = noteFreq(T, 0) / 4;
    const end = bones(engine, t, [0, 0.065, 0.052, 0.043, 0.036, 0.03, 0.026], { lo: 1300, hi: 3200, spread: 0.2, g0: 0.3, g1: 0.6, bus });
    swish(engine, t, { freq: 900, to: 3000, q: 0.8, dur: 0.3, peak: 0.85, gain: 0.2, bus });
    tone(engine, t, { wave: 'sawtooth', freq: g, to: g * 2, glide: 0.3, dur: 0.42, attack: 0.08, gain: 0.1, lp: 1100, lpq: 2, bus });
    tone(engine, t, { wave: 'sawtooth', freq: g * Math.pow(2, 1 / 12), to: g * 2 * Math.pow(2, 1 / 12), glide: 0.3, dur: 0.42, attack: 0.08, gain: 0.07, lp: 1100, lpq: 2, bus });
    noise(engine, end + 0.05, { freq: 2300, q: 1.2, dur: 0.02, gain: 0.7, bus });
    peg(engine, end + 0.05, 330, 0.2, bus);
  },
  S12(engine, t, d, bus) {
    sheet(engine, t, { q: 0.6, bus, freqs: [[0, 480], [0.45, 1500], [1.1, 700]], gains: [[0.12, 0.1], [0.42, 0.32], [0.75, 0.13], [1.1, 0]] });
    sheet(engine, t, { q: 0.7, bus, freqs: [[0, 2200], [0.45, 3400], [1.0, 2400]], gains: [[0.15, 0.03], [0.42, 0.12], [1.0, 0]] });
    rings(engine, t, [0.08, 0.2, 0.29, 0.36, 0.42, 0.48, 0.55, 0.64, 0.77, 0.94], { from: 2300, to: 3100, gain: 0.15, bus });
  },
  S13(engine, t, d, bus) {
    sheet(engine, t, { q: 0.6, bus, freqs: [[0, 1300], [0.4, 1100], [0.85, 420]], gains: [[0.1, 0.14], [0.45, 0.32], [0.72, 0.22], [0.85, 0]] });
    sheet(engine, t, { q: 0.7, bus, freqs: [[0, 3000], [0.8, 1900]], gains: [[0.12, 0.04], [0.45, 0.11], [0.8, 0]] });
    rings(engine, t, [0.05, 0.16, 0.26, 0.35, 0.43, 0.5, 0.56, 0.61, 0.66], { from: 3100, to: 2200, gain: 0.15, bus });
    noise(engine, t + 0.72, { type: 'lowpass', freq: 1500, to: 300, q: 0.7, dur: 0.18, attack: 0.01, gain: 0.4, bus });
    tone(engine, t + 0.72, { wave: 'sine', freq: 88, to: 48, dur: 0.2, gain: 0.26, attack: 0.008, bus });
  },
};

function boneDown(engine, t, d, bus) {
  const lv = num(d.lv, 1);
  noise(engine, t, { freq: 2600, q: 1.2, dur: 0.014, gain: 0.6, bus });
  peg(engine, t, 260, 0.16, bus);
  rip(engine, t + 0.008, { dur: 0.06, freq: 2200, to: 4600, gain: 0.42, bus });
  const end = bones(engine, t + 0.05, [0, 0.028, 0.034, 0.041, 0.05, 0.062, 0.075].slice(0, 5 + Math.min(2, lv - 1)), { lo: 3200, hi: 1700, spread: 0.35, g0: 0.62, g1: 0.32, bus });
  swish(engine, t + 0.09, { freq: 3000, to: 1300, q: 0.8, dur: 0.24, peak: 0.3, gain: 0.13, bus });
  peg(engine, end + 0.03, 220, 0.07, bus);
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
  const engine = createAudio({ theme: 'paper', seed: 7, latencyKey: null });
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
