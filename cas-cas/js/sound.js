import { BEAT, COUNT_IN, END_BEAT, LENGTH, PHRASES, TURN, along, score } from './core.js';
import { LOOP_STEPS, craft, rng } from './timbre.js';

export { rng };

export const TAIL = 2.6;
export const STEP = BEAT / 4;
export const HEAD = 3;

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

export function voices(sr, hit = 'now', seed = hit) {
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
  v.taps = { L: [v.L], R: [v.R] };
  v.clash = [v.L];
  v.ends = { L: [v.endL], R: [v.endR] };
  v.loops = { L: v.loop, R: v.loop };
  if (hit !== 'now') { const c = craft(sr, hit, 'hit'); v.taps = c.taps; v.clash = c.clash; }
  if (seed !== 'now') { const c = craft(sr, seed, 'seed'); v.ends = c.ends; v.loops = c.loops; v.grain = null; }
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

function strip(sr, loop, sec, k) {
  const n = Math.round(sec * sr), from = Math.round(((k % (LOOP_STEPS / 4)) * loop.length) / (LOOP_STEPS / 4)), fade = Math.round(sr * 0.012);
  return Float32Array.from({ length: n }, (_, i) => loop[(from + i) % loop.length] * Math.min(1, (n - i) / fade));
}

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
  put(v.ends.L[0], END_BEAT, 0.4, -0.3);
  put(v.ends.R[0], END_BEAT, 0.4, 0.3);
  let turn = 0;
  const next = (list) => list[turn++ % list.length];
  for (const m of along()) if (!m.len) put(next(v.taps[m.hand]), m.beat, 0.06, m.hand === 'L' ? -0.5 : 0.5);
  for (const m of score('teacher')) {
    const pan = m.hand === 'L' ? -0.3 : 0.3;
    if (!m.len) put(next(v.taps[m.hand]), m.beat, 0.62, pan);
    else {
      if (v.grain) for (let i = 0; i < Math.round(m.len * 4); i++) put(v.grain[i % 4], m.beat + i / 4, i ? 0.8 : 1.05, pan);
      else put(strip(sr, v.loops[m.hand], m.len * BEAT, turn++), m.beat, 0.85, pan);
      put(next(v.ends[m.hand]), m.beat + m.len, 0.66, pan);
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < n; i++) { L[i] = soft(L[i] * 0.95); R[i] = soft(R[i] * 0.95); }
  return { L, R, peak };
}

export function outlet(ctx) {
  const bus = ctx.createGain(), guard = ctx.createWaveShaper(), curve = new Float32Array(4097);
  bus.gain.value = 1 / HEAD;
  for (let i = 0; i < curve.length; i++) curve[i] = soft(((i - 2048) / 2048) * HEAD);
  guard.curve = curve;
  bus.connect(guard); guard.connect(ctx.destination);
  return bus;
}

export function toBuffer(ctx, ...ch) {
  const b = ctx.createBuffer(ch.length, ch[0].length, ctx.sampleRate);
  ch.forEach((c, i) => b.copyToChannel(c, i));
  return b;
}

export function createHands(ctx, bus, v) {
  const both = (f) => ({ L: f('L'), R: f('R') }), pack = (list) => list.map((b) => toBuffer(ctx, b));
  const taps = both((h) => pack(v.taps[h])), ends = both((h) => pack(v.ends[h])), loops = both((h) => toBuffer(ctx, v.loops[h])), clash = pack(v.clash);
  const held = { L: null, R: null }, last = new Map(), live = new Set(), PAN = { L: -0.3, R: 0.3 };
  const pick = (list) => {
    let i = list.length > 1 ? Math.floor(Math.random() * (list.length - 1)) : 0;
    if (list.length > 1 && i >= (last.get(list) ?? list.length)) i++;
    last.set(list, i);
    return list[i];
  };
  const fire = (b, hand, g, loop = false, at = 0) => {
    const s = ctx.createBufferSource(), a = ctx.createGain();
    s.buffer = b; s.loop = loop; a.gain.value = g;
    s.connect(a);
    if (ctx.createStereoPanner && PAN[hand]) { const p = ctx.createStereoPanner(); p.pan.value = PAN[hand]; a.connect(p); p.connect(bus); }
    else a.connect(bus);
    if (loop && v.loops.L.length > ctx.sampleRate) s.start(at, (Math.floor(Math.random() * (LOOP_STEPS / 4)) * b.duration) / (LOOP_STEPS / 4));
    else s.start(at);
    live.add(s);
    s.onended = () => live.delete(s);
    return { s, a };
  };
  const hush = (hand, at = ctx.currentTime) => {
    const h = held[hand];
    if (!h) return false;
    held[hand] = null;
    h.a.gain.setTargetAtTime(0, at, 0.008);
    h.s.stop(at + 0.06);
    return true;
  };
  return {
    hush,
    clear() { for (const s of live) s.stop(); live.clear(); held.L = held.R = null; },
    tap(hand, at) { fire(pick(taps[hand]), hand, 0.78, false, at); },
    clash(at) { fire(pick(clash), '', 0.78, false, at); },
    grip(hand, at) { hush(hand); held[hand] = fire(loops[hand], hand, 1, true, at); },
    finish(hand, at) { if (hush(hand, at)) fire(pick(ends[hand]), hand, 0.8, false, at); },
    end(hand, at) { fire(pick(ends[hand]), hand, 0.8, false, at); },
  };
}

export function createDeck(hit = 'now', seed = hit) {
  let ctx = null, song = null, join = null, node = null, bus = null, hands = null, t0 = 0;
  const hush = (hand) => !!hands && hands.hush(hand);
  return {
    get ctx() { return ctx; },
    get ready() { return !!song && ctx.state === 'running'; },
    wake() {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        bus = outlet(ctx);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    },
    build() {
      if (song) return;
      const v = voices(ctx.sampleRate, hit, seed), r = render(ctx.sampleRate, v);
      hands = createHands(ctx, bus, v);
      join = toBuffer(ctx, v.join);
      song = toBuffer(ctx, r.L, r.R);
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
    tap(hand) { hands.tap(hand); },
    grip(hand) { hands.grip(hand); },
    finish(hand) { hands.finish(hand); },
    cheer(beat) {
      const s = ctx.createBufferSource(), a = ctx.createGain();
      s.buffer = join; a.gain.value = 0.6;
      s.connect(a); a.connect(bus);
      s.start(Math.max(ctx.currentTime, t0 + beat * BEAT));
    },
    hush,
    pause() { return ctx.suspend(); },
  };
}
