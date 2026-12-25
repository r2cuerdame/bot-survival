import { BEAT } from './core.js';

export const KINDS = ['now', 'A', 'B', 'C'];
export const LOOP_STEPS = 24;
const STEP = BEAT / 4, VARIANTS = 6;

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

const SHELL = {
  A: {
    seed: 100, hand: 1.05, twin: 1.083, contact: 0.00011, scrape: 0.55, bounce: [0.0021, 0.0038, 0.34], air: 0.1,
    modes: [[1620, 0.42, 4.2], [2180, 0.75, 4], [2740, 1, 3.7], [3390, 1, 3.3], [4170, 0.85, 2.7], [5080, 0.62, 2.1], [6420, 0.42, 1.5], [8300, 0.26, 1]],
    tail: 0.2,
    seeds: { rate: 62, rise: 0.003, fall: 0.017, back: 0.58, roll: 34, spread: 0.55, grain: 0.00007, dry: 0.5, modes: [[2350, 0.8, 1], [3150, 1.15, 0.85], [4150, 1.1, 0.7], [5500, 0.85, 0.5], [7400, 0.55, 0.34], [9900, 0.32, 0.24]] },
    stop: { count: 330, fall: 0.034, body: 0.12, cut: 0.052 },
  },
  B: {
    seed: 200, hand: 1.06, twin: 1.097, contact: 0.00034, scrape: 0.3, bounce: [0.0034, 0.0056, 0.26], air: 0.1,
    modes: [[540, 0.5, 6.4], [790, 0.86, 6.2], [1060, 1, 5.6], [1390, 0.95, 4.8], [1830, 0.8, 3.8], [2470, 0.6, 2.7], [3380, 0.4, 1.8], [4700, 0.22, 1.2]],
    tail: 0.17,
    seeds: { rate: 9, rise: 0.004, fall: 0.021, back: 0.66, roll: 5, spread: 0.42, grain: 0.0002, dry: 0.16, modes: [[1480, 0.7, 1.9], [2120, 1, 1.6], [2930, 0.95, 1.2], [4100, 0.6, 0.8], [5800, 0.32, 0.5]] },
    stop: { count: 34, fall: 0.036, body: 0.4, cut: 0.062 },
  },
  C: {
    seed: 300, hand: 1.055, twin: 1.128, contact: 0.0002, scrape: 0.4, bounce: [0.0028, 0.0049, 0.3], air: 0.16,
    modes: [[540, 0.4, 7.6], [730, 0.86, 7.6], [985, 0.7, 6], [1420, 0.3, 4], [2480, 0.66, 2.4], [3270, 0.8, 2], [4350, 0.62, 1.4], [6100, 0.36, 0.9]],
    tail: 0.24,
    seeds: { rate: 24, rise: 0.003, fall: 0.015, back: 0.46, roll: 11, spread: 0.5, grain: 0.00013, dry: 0.22, modes: [[720, 0.62, 3.4], [1040, 0.6, 2.8], [2450, 0.6, 1.2], [3500, 0.9, 0.9], [5200, 0.7, 0.6]] },
    stop: { count: 110, fall: 0.034, body: 0.3, cut: 0.056 },
  },
};

export const LEVEL = { tap: -28, shake: -22.5, end: -25.5 };
const CEIL = 0.94, SIGN = [1, -1, -1, 1, 1, -1, 1, -1];

function ring(out, exc, sr, f, g, tau) {
  const r = Math.exp(-1000 / (sr * tau)), w = (2 * Math.PI * Math.min(f, sr * 0.45)) / sr, a = 2 * r * Math.cos(w), b = r * r, k = g * Math.sin(w) * (1 - r) * 2;
  let y1 = 0, y2 = 0;
  for (let i = 0; i < exc.length; i++) { const y = k * exc[i] + a * y1 - b * y2; y2 = y1; y1 = y; out[i] += y; }
}

function shell(sr, exc, modes, { scale = 1, damp = 1, wobble = 0, r = null } = {}) {
  const out = new Float32Array(exc.length);
  modes.forEach(([f, g, tau], i) => ring(out, exc, sr, f * scale * (r ? 1 + wobble * (r() * 2 - 1) : 1), g * SIGN[i % 8] * (r ? 0.82 + 0.36 * r() : 1), tau * damp));
  return out;
}

function poke(exc, at, sr, sec, g) {
  const w = Math.max(1, sr * sec), i0 = Math.floor(at), n = exc.length;
  let area = 0;
  const k = Math.max(1, Math.ceil(w));
  for (let i = 0; i < k; i++) area += Math.sin((Math.PI * (i + 0.5)) / k);
  for (let i = 0; i < k; i++) exc[(((i0 + i) % n) + n) % n] += ((g * Math.sin((Math.PI * (i + 0.5)) / k)) / area) * Math.sqrt(k);
}

export function loud(b, sr) {
  const run = (x, [b0, b1, b2, a1, a2]) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x.map((v) => { const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); };
  const shelf = (() => { const K = Math.tan((Math.PI * 1681.974) / sr), Q = 0.7071752, Vh = 10 ** (3.99984 / 20), Vb = Vh ** 0.4996667, a = 1 + K / Q + K * K; return [(Vh + (Vb * K) / Q + K * K) / a, (2 * (K * K - Vh)) / a, (Vh - (Vb * K) / Q + K * K) / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a]; })();
  const high = (() => { const K = Math.tan((Math.PI * 38.13547) / sr), Q = 0.5003270, a = 1 + K / Q + K * K; return [1, -2, 1, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a]; })();
  let e = 0;
  for (const v of run(run(Float64Array.from(b), shelf), high)) e += v * v;
  return e / sr;
}
export const hitLoud = (b, sr) => 10 * Math.log10(loud(b, sr) + 1e-12);
export const flowLoud = (b, sr) => 10 * Math.log10((loud(b, sr) * sr) / b.length + 1e-12);

function fit(b, sr, target, meter, ceil = CEIL) {
  for (let pass = 0; pass < 6; pass++) {
    const g = 10 ** ((target - meter(b, sr)) / 20);
    let over = false;
    for (let i = 0; i < b.length; i++) { b[i] *= g; if (Math.abs(b[i]) > ceil) over = true; }
    if (!over) break;
    for (let i = 0; i < b.length; i++) { const m = Math.abs(b[i]), knee = ceil * 0.6; if (m > knee) b[i] = Math.sign(b[i]) * (knee + (ceil - knee) * Math.tanh((m - knee) / (ceil - knee))); }
  }
  return b;
}

function close(b, sr, sec) {
  const n = Math.round(sr * sec);
  for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n;
  return b;
}

function knock(sr, k, sec, r, scale) {
  const exc = new Float32Array(Math.round(sr * sec)), out = new Float32Array(exc.length);
  const hit = (at, g) => {
    poke(exc, at, sr, k.contact * (0.85 + 0.3 * r()), g);
    const n = Math.round(sr * 0.0022);
    for (let i = 0; i < n; i++) exc[Math.floor(at) + i] += k.scrape * g * (r() * 2 - 1) * Math.exp(-i / (sr * 0.0007));
  };
  hit(0, 1);
  const [lo, hi, soft] = k.bounce, first = lo + (hi - lo) * r();
  hit(sr * first, soft * (0.6 + 0.7 * r()));
  if (r() < 0.6) hit(sr * (first + (lo + (hi - lo) * r()) * 0.7), soft * 0.4 * r());
  for (const body of [scale, scale * k.twin * (0.985 + 0.03 * r())]) shell(sr, exc, k.modes, { scale: body, wobble: 0.018, r }).forEach((v, i) => { out[i] += v; });
  let last = 0;
  for (let i = 0; i < exc.length; i++) { out[i] += k.air * (exc[i] - last) * 0.5; last = exc[i]; }
  return out;
}

function pour(exc, sr, s, r, at, count, fall, g) {
  for (let i = 0; i < count; i++) {
    const t = i === 0 ? 0 : s.rise * r() - fall * Math.log(1 - 0.97 * r());
    poke(exc, at + t * sr, sr, s.grain * (0.6 + 0.9 * r()), g * (r() < 0.5 ? -1 : 1) * Math.exp(s.spread * (r() + r() + r() - 1.5) * 2) * (i === 0 ? 1.1 : Math.exp(-t / (fall * 2.4))));
  }
}

function inside(sr, exc, s, scale, damp = 1) {
  const out = shell(sr, exc, s.modes, { scale, damp });
  for (let i = 0; i < exc.length; i++) out[i] += s.dry * (exc[i] - (exc[i - 1] ?? 0)) * 0.5;
  return out;
}

function shaker(sr, k, seed, scale) {
  const s = k.seeds, r = rng(seed), half = (sr * STEP) / 2, n = Math.round(sr * STEP * LOOP_STEPS), exc = new Float32Array(n);
  for (let h = 0; h < LOOP_STEPS * 2; h++) {
    const back = h % 2, lead = h % 8 === 0 ? 1.12 : 1, g = (back ? s.back : 1) * lead * (0.82 + 0.36 * r()), slip = back ? (r() - 0.5) * 0.012 * sr : 0;
    pour(exc, sr, s, r, h * half + slip, Math.max(3, Math.round(s.rate * g * (0.8 + 0.4 * r()))), s.fall * (0.8 + 0.4 * r()), g);
    for (let i = 0; i < s.roll; i++) poke(exc, (h + r()) * half, sr, s.grain, 0.16 * (r() * 2 - 1));
  }
  const twice = new Float32Array(n * 2);
  twice.set(exc); twice.set(exc, n);
  return inside(sr, twice, s, scale).slice(n);
}

function stopper(sr, k, seed, scale) {
  const s = k.seeds, r = rng(seed), exc = new Float32Array(Math.round(sr * 0.13)), low = new Float32Array(exc.length);
  pour(exc, sr, { ...s, rise: 0.002, spread: s.spread * 0.8 }, r, 0, k.stop.count, k.stop.fall, 1);
  poke(low, 0, sr, 0.0011, Math.sqrt(k.stop.count) * k.stop.body);
  const out = inside(sr, exc, s, scale, 0.8), body = shell(sr, low, k.modes.slice(0, 4), { scale: scale * 0.94, damp: 0.42, wobble: 0.02, r });
  for (let i = 0; i < out.length; i++) { const t = i / sr; out[i] = (out[i] + body[i]) * (t < k.stop.cut ? 1 : Math.exp(-(t - k.stop.cut) / 0.006)); }
  return close(out, sr, 0.01);
}

export function craft(sr, name, part = 'all') {
  const k = SHELL[name], taps = {}, ends = {}, loops = {}, clash = [];
  const many = (make) => Array.from({ length: VARIANTS }, (_, i) => make(i));
  for (const hand of ['L', 'R']) {
    const scale = hand === 'L' ? 1 : k.hand, base = k.seed + (hand === 'L' ? 0 : 50);
    if (part !== 'seed') taps[hand] = many((i) => {
      const r = rng(base + i), b = knock(sr, k, 0.11, r, scale), exc = new Float32Array(b.length);
      pour(exc, sr, k.seeds, r, sr * 0.004, Math.round(k.seeds.rate * 0.7) + 2, k.seeds.fall * 0.7, 1);
      const rattle = inside(sr, exc, k.seeds, scale), a = Math.sqrt(loud(b, sr) / loud(rattle, sr)) * k.tail;
      for (let j = 0; j < b.length; j++) b[j] += rattle[j] * a;
      return fit(close(b, sr, 0.03), sr, LEVEL.tap, hitLoud);
    });
    if (part === 'hit') continue;
    ends[hand] = many((i) => fit(stopper(sr, k, base + 20 + i, scale), sr, LEVEL.end, hitLoud));
    loops[hand] = fit(shaker(sr, k, base + 40, scale), sr, LEVEL.shake, flowLoud);
  }
  if (part !== 'seed') clash.push(...many((i) => fit(close(knock(sr, k, 0.09, rng(k.seed + 80 + i), (1 + k.hand) / 2), sr, 0.03), sr, LEVEL.tap, hitLoud)));
  return { taps, ends, loops, clash };
}
