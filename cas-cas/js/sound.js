import { BEAT, COUNT_IN, END_BEAT, LENGTH, PHRASES, TURN, along, score } from './core.js';

export const TAIL = 2.6;
export const STEP = BEAT / 4;
export const HEAD = 3;

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

function tones(sr, sec, parts, noise = 0, seed = 1) {
  const n = Math.round(sr * sec), out = new Float32Array(n), r = rng(seed);
  for (const [f, g, d] of parts) {
    const w = (2 * Math.PI * f) / sr;
    for (let i = 0; i < n; i++) out[i] += g * Math.sin(w * i) * Math.exp(-i / (sr * d));
  }
  if (noise) for (let i = 0; i < sr * 0.012; i++) out[i] += noise * (r() * 2 - 1) * Math.exp(-i / (sr * 0.0022));
  const fade = Math.round(sr * 0.006);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}

function seeds(sr, sec, count, seed, centre) {
  const n = Math.round(sr * sec), out = new Float32Array(n), r = rng(seed);
  for (let k = 0; k < count; k++) {
    const at = Math.floor(n * 0.62 * Math.pow(r(), 1.3)), w = (2 * Math.PI * centre * (0.62 + 0.9 * r())) / sr;
    const g = (0.35 + 0.65 * r()) * Math.exp((-2.2 * at) / n), d = sr * (0.0016 + 0.0028 * r()), ph = r() * 6.28;
    for (let i = at; i < Math.min(n, at + d * 6); i++) out[i] += g * Math.sin(w * (i - at) + ph) * Math.exp(-(i - at) / d);
  }
  const fade = Math.round(sr * 0.004);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}

function norm(b, peak) {
  let m = 0;
  for (const v of b) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < b.length; i++) b[i] *= peak / m;
  return b;
}

function add(out, b, at, g = 1) {
  for (let i = 0; i < b.length && at + i < out.length; i++) out[at + i] += b[i] * g;
  return out;
}

export function voices(sr) {
  const wood = (f, seed) => norm(tones(sr, 0.13, [[f, 1, 0.022], [f * 1.51, 0.62, 0.014], [f * 2.32, 0.4, 0.008], [f * 0.52, 0.35, 0.02]], 0.7, seed), 0.8);
  const v = { L: wood(1180, 3), R: wood(1760, 5) };
  const grain = [0, 1, 2, 3].map((k) => norm(seeds(sr, STEP * 0.92, 46, 20 + k, k % 2 ? 3300 : 4200), [0.62, 0.36, 0.5, 0.36][k]));
  v.loop = new Float32Array(Math.round(sr * STEP) * 4);
  grain.forEach((g, k) => add(v.loop, g, Math.round(sr * STEP) * k));
  v.grain = grain;
  const end = (w, seed) => {
    const b = new Float32Array(Math.round(sr * 0.34));
    add(b, w, 0);
    return norm(add(b, seeds(sr, 0.3, 110, seed, 3800), 0, 0.42), 0.88);
  };
  v.endL = end(v.L, 41);
  v.endR = end(v.R, 43);
  v.block = norm(tones(sr, 0.12, [[784, 1, 0.03], [1170, 0.3, 0.015]], 0.15, 9), 0.5);
  v.blockHi = norm(tones(sr, 0.16, [[1046, 1, 0.04], [1568, 0.3, 0.02]], 0.15, 9), 0.55);
  v.join = new Float32Array(Math.round(sr * 0.24));
  let ph = 0;
  for (let i = 0; i < v.join.length; i++) {
    const t = i / sr, f = t < 0.09 ? 560 + 2600 * t : 980 + 900 * (t - 0.09);
    ph += (2 * Math.PI * f) / sr;
    v.join[i] = (Math.sin(ph) + 0.35 * Math.sin(2 * ph)) * Math.min(1, t / 0.008) * Math.exp(-t / 0.075);
  }
  norm(v.join, 0.42);
  return v;
}

function drum(sr, from, to, sec, seed, slap) {
  const n = Math.round(sr * sec), out = new Float32Array(n), r = rng(seed);
  let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = to + (from - to) * Math.exp(-t / 0.028);
    ph += (2 * Math.PI * f) / sr;
    lp += 0.09 * (r() * 2 - 1 - lp);
    out[i] = Math.sin(ph) * Math.exp(-t / (sec * 0.28)) + 0.3 * Math.sin(2 * ph) * Math.exp(-t / 0.05) + slap * lp * Math.exp(-t / 0.012);
    if (n - i < 300) out[i] *= (n - i) / 300;
  }
  return out;
}

function mallet(sr, f) {
  return tones(sr, 0.62, [[f, 0.8, 0.17], [f * 2, 0.4, 0.09], [f * 3.02, 0.16, 0.035]], 0, 1);
}

const ROOT = [0, 0, 3, 5, 0, 3, 5, 3, 5, 0];
const CHEER = [[0, 12], [0.5, 15], [1, 19], [2, 17], [2.5, 15], [3, 12]];
const CALL = [[0, 0], [1.5, 7], [2, 10], [3, 12]];
const REPLY = [[0, 12], [0.5, 7], [1.5, 10], [2, 7], [3, 5], [3.5, 7]];
const hz = (n) => 146.83 * Math.pow(2, n / 12);

export const soft = (x) => { const m = Math.abs(x); return Math.sign(x) * (m < 0.6 ? m : 0.6 + 0.34 * Math.tanh((m - 0.6) / 0.34)); };

export function render(sr, v = voices(sr)) {
  const n = Math.ceil((LENGTH + TAIL) * sr), L = new Float32Array(n), R = new Float32Array(n);
  const put = (b, beat, g, pan = 0) => {
    const at = Math.round(beat * BEAT * sr);
    add(L, b, at, g * Math.min(1, 1 - pan));
    add(R, b, at, g * Math.min(1, 1 + pan));
  };
  const kick = drum(sr, 150, 62, 0.42, 7, 0.9), tone = drum(sr, 330, 235, 0.2, 8, 1.2), notes = new Map(), pipe = (s) => tones(sr, 0.5, [[hz(s), 0.8, 0.16], [hz(s) * 2, 0.12, 0.05]]);
  const bass = (s) => { if (!notes.has(s)) notes.set(s, mallet(sr, hz(s))); return notes.get(s); };
  for (let b = 0; b < COUNT_IN; b++) put(b === COUNT_IN - 1 ? v.blockHi : v.block, b, 0.55);
  PHRASES.forEach((p, k) => {
    const start = COUNT_IN + k * TURN * 2, thin = p.name === 'split' || p.name === 'mirror', full = k >= 4 && !thin;
    for (const half of [0, 1]) {
      const at = start + half * TURN, bar = half ? REPLY : CALL;
      for (const [b, s] of bar) put(bass(ROOT[k] + s - (s > 9 ? 12 : 0)), at + b, thin ? 0.2 : 0.26, -0.12);
      if (k >= PHRASES.length - 2) for (const [b, s] of CHEER) put(pipe(s + (p.name === 'together' ? 0 : 5)), at + b, 0.17, 0.2);
      for (const b of thin ? [0] : full ? [0, 1, 2, 3] : [0, 2]) put(kick, at + b, b % 2 ? 0.3 : 0.42);
      if (!thin) for (const b of half ? [1, 2.5, 3] : [1, 3]) put(tone, at + b, 0.16, 0.25);
    }
  });
  [0, 7, 12, 15].forEach((s, i) => put(bass(s), END_BEAT + i * 0.04, 0.3));
  put(kick, END_BEAT, 0.5);
  put(v.endL, END_BEAT, 0.4, -0.3);
  put(v.endR, END_BEAT, 0.4, 0.3);
  for (const m of along()) if (!m.len) put(v[m.hand], m.beat, 0.06, m.hand === 'L' ? -0.5 : 0.5);
  for (const m of score('teacher')) {
    const pan = m.hand === 'L' ? -0.3 : 0.3;
    if (!m.len) put(v[m.hand], m.beat, 0.62, pan);
    else {
      for (let i = 0; i < Math.round(m.len * 4); i++) put(v.grain[i % 4], m.beat + i / 4, i ? 0.8 : 1.05, pan);
      put(v['end' + m.hand], m.beat + m.len, 0.66, pan);
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < n; i++) { L[i] = soft(L[i] * 0.95); R[i] = soft(R[i] * 0.95); }
  return { L, R, peak };
}

export function createDeck() {
  let ctx = null, v = null, song = null, node = null, bus = null, t0 = 0;
  const held = { L: null, R: null }, buf = {};
  const toBuffer = (...ch) => { const b = ctx.createBuffer(ch.length, ch[0].length, ctx.sampleRate); ch.forEach((c, i) => b.copyToChannel(c, i)); return b; };
  const fire = (b, hand, g, loop = false) => {
    const s = ctx.createBufferSource(), a = ctx.createGain();
    s.buffer = b; s.loop = loop; a.gain.value = g;
    s.connect(a);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = hand === 'L' ? -0.3 : 0.3; a.connect(p); p.connect(bus); }
    else a.connect(bus);
    s.start();
    return { s, a };
  };
  const hush = (hand) => {
    const h = held[hand];
    if (!h) return false;
    held[hand] = null;
    h.a.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    h.s.stop(ctx.currentTime + 0.06);
    return true;
  };
  return {
    get ctx() { return ctx; },
    get ready() { return !!song && ctx.state === 'running'; },
    wake() {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        bus = ctx.createGain();
        bus.gain.value = 1 / HEAD;
        const guard = ctx.createWaveShaper(), curve = new Float32Array(4097);
        for (let i = 0; i < curve.length; i++) curve[i] = soft(((i - 2048) / 2048) * HEAD);
        guard.curve = curve;
        bus.connect(guard); guard.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    },
    build() {
      if (song) return;
      v = voices(ctx.sampleRate);
      const r = render(ctx.sampleRate, v);
      song = toBuffer(r.L, r.R);
      for (const k of ['L', 'R', 'endL', 'endR', 'loop', 'join']) buf[k] = toBuffer(v[k]);
    },
    start() {
      this.stop();
      node = ctx.createBufferSource();
      node.buffer = song;
      node.connect(bus);
      t0 = ctx.currentTime + 0.25;
      node.start(t0);
    },
    stop() {
      hush('L'); hush('R');
      if (node) { node.stop(); node.disconnect(); node = null; }
    },
    latency() { return Math.min(0.35, ctx.outputLatency || ctx.baseLatency || 0); },
    time() { return ctx.currentTime - t0 - this.latency(); },
    tap(hand) { fire(buf[hand], hand, 0.78); },
    grip(hand) { hush(hand); held[hand] = fire(buf.loop, hand, 1, true); },
    finish(hand) { if (hush(hand)) fire(buf['end' + hand], hand, 0.8); },
    cheer(beat) {
      const s = ctx.createBufferSource(), a = ctx.createGain();
      s.buffer = buf.join; a.gain.value = 0.6;
      s.connect(a); a.connect(bus);
      s.start(Math.max(ctx.currentTime, t0 + beat * BEAT));
    },
    hush,
    pause() { return ctx.suspend(); },
  };
}
