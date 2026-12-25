import { writeFileSync } from 'node:fs';
import { LENGTH, score } from '../js/core.js';
import { voices, render, soft, HEAD } from '../js/sound.js';
import { flowLoud, hitLoud } from '../js/timbre.js';

const errors = [], sr = 44100, SETS = [['now', 'now'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['A', 'B'], ['B', 'C'], ['C', 'A']];
const band = (x, a, n, lo, hi, step = 40) => {
  let e = 0;
  for (let f = lo; f < hi; f += step) {
    let re = 0, im = 0;
    const w = (2 * Math.PI * f) / sr;
    for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), y = (x[a + i] || 0) * h; re += y * Math.cos(w * i); im += y * Math.sin(w * i); }
    e += re * re + im * im;
  }
  return 10 * Math.log10(e / (n * n) + 1e-14);
};
const peak = (b) => b.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const onset = (b) => (b.findIndex((x) => Math.abs(x) > 0.1 * peak(b)) / sr) * 1000;
const fall = (b, db) => { let e = 0; const all = b.reduce((a, x) => a + x * x, 0); for (let i = b.length - 1; i >= 0; i--) { e += b[i] * b[i]; if (e > all * 10 ** (-db / 10)) return (i / sr) * 1000; } return 0; };
const pitch = (b) => {
  const y = Array.from(b.slice(Math.round(sr * 0.004), Math.round(sr * 0.034))), n = y.length, ac = (k) => { let s = 0; for (let i = 0; i + k < n; i++) s += y[i] * y[i + k]; return (s * n) / (n - k); };
  const zero = ac(0) || 1e-20;
  let k = 1, best = 0;
  while (k < 200 && ac(k) > 0) k++;
  for (; k < sr * 0.012; k++) best = Math.max(best, ac(k) / zero);
  return best;
};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const table = {};
for (const [hit, seed] of SETS) {
  const name = hit === seed ? hit : `${hit}-${seed}`, expect = (c, m) => { if (!c) errors.push(`${name}: ${m}`); };
  const t = performance.now(), v = voices(sr, hit, seed), s = render(sr, v), ms = performance.now() - t;
  const mono = s.L.map((x, i) => (x + s.R[i]) / 2), n = 2048;
  expect(s.L.every(Number.isFinite) && s.R.every(Number.isFinite), 'not finite');
  expect(Math.max(...[0, 1, 2].map((k) => Math.abs(s.L[s.L.length - 1 - k]))) < 0.01, 'tail does not fade');
  const least = Math.min(...score('player').map((p) => {
    const a = Math.round(p.t * sr), own = (p.len ? v.loops : v.taps)[p.hand], b = p.len ? own : own[0];
    return band(Array.from({ length: n }, (_, i) => (b[i - n / 2] || 0) * 0.78), 0, n, 1000, 4000) - band(mono, a - n / 2, n, 1000, 4000);
  }));
  expect(least > 6, `player sound only ${least.toFixed(1)} dB over the backing`);
  const rt = Math.min(...score('teacher').map((p) => { const a = Math.round(p.t * sr); return band(mono, a, 1024, 1000, 4000) - band(mono, a - 1400, 1024, 1000, 4000); }));
  expect(rt > 6, `teacher onset only ${rt.toFixed(1)} dB`);
  let sum = 0;
  for (const ch of [s.L, s.R]) for (let pick = 0; pick < 6; pick++) {
    const mix = Float32Array.from(ch);
    for (const p of score('player')) {
      const list = (p.len ? v.ends : v.taps)[p.hand], b = list[pick % list.length], a = Math.round((p.len ? p.end : p.t) * sr);
      for (let i = 0; i < b.length && a + i < mix.length; i++) mix[a + i] += b[i] * 0.8;
      if (p.len) for (let i = Math.round(p.t * sr); i < a; i++) mix[i] += v.loops[p.hand][(i - Math.round(p.t * sr)) % v.loops[p.hand].length];
    }
    sum = Math.max(sum, peak(mix));
  }
  expect(sum < HEAD, `mix peak ${sum.toFixed(2)} is over the guard range`);
  expect(soft(sum) < 0.95, 'guard lets the mix clip');
  if (hit === seed) {
    const taps = [...v.taps.L, ...v.taps.R], ends = [...v.ends.L, ...v.ends.R], q = (f, a) => a.map((b) => f(b));
    const row = table[name] = {
      tapLoud: mean(q((b) => hitLoud(b, sr), taps)), endLoud: mean(q((b) => hitLoud(b, sr), ends)), shakeLoud: flowLoud(v.loops.L, sr),
      onset: Math.max(...q(onset, [...taps, ...ends]), onset(v.loops.L.slice(0, 2000))), tap20: mean(q((b) => fall(b, 20), taps)), end10: mean(q((b) => fall(b, 10), ends)), tap10: mean(q((b) => fall(b, 10), taps)),
      pitch: Math.max(...q(pitch, taps)), low: mean(q((b) => band(b, -n / 2, n, 100, 1000) - band(b, -n / 2, n, 2500, 9000, 80), taps)), seedLow: band(v.loops.L, 0, 8192, 300, 2000) - band(v.loops.L, 0, 8192, 4500, 11000, 80),
    };
    if (name !== 'now') {
      expect(row.onset < 0.6, `sound starts ${row.onset.toFixed(2)} ms late`);
      expect(row.pitch < 0.6, `tap rings like a note, ${row.pitch.toFixed(2)}`);
      expect(row.tap20 < 30, `tap lasts ${row.tap20.toFixed(0)} ms`);
      expect(row.end10 > row.tap10 * 2.5 && row.end10 < 60, `release ${row.end10.toFixed(0)} ms is not apart from tap ${row.tap10.toFixed(0)} ms`);
      const seam = Math.abs(v.loops.L[0] - v.loops.L.at(-1));
      expect(seam < 0.2, `loop seam ${seam.toFixed(2)}`);
      expect(v.taps.L.every((b, i) => v.taps.L.every((c, j) => i === j || b.some((x, k) => Math.abs(x - c[k]) > 0.05))), 'variants repeat');
    }
  }
  console.log(name, JSON.stringify({ mixPeak: +sum.toFixed(2), guarded: +soft(sum).toFixed(2), ms: Math.round(ms), sec: +(s.L.length / sr).toFixed(2), rawPeak: +s.peak.toFixed(2), playerOverBed: +least.toFixed(1), teacherOnset: +rt.toFixed(1) }));
  if (process.argv[2]) {
    const N = s.L.length, b = Buffer.alloc(44 + N * 4);
    b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
    for (let i = 0; i < N; i++) { b.writeInt16LE(s.L[i] * 32767, 44 + i * 4); b.writeInt16LE(s.R[i] * 32767, 46 + i * 4); }
    writeFileSync(process.argv[2].replace('.wav', `-${name}.wav`), b);
  }
}
for (const [k, r] of Object.entries(table)) console.log(k.padEnd(4), Object.entries(r).map(([a, b]) => `${a} ${b.toFixed(2)}`).join('  '));
for (const key of ['tapLoud', 'endLoud', 'shakeLoud']) { const a = ['A', 'B', 'C'].map((k) => table[k][key]); if (Math.max(...a) - Math.min(...a) > 1) errors.push(`${key} differs by ${(Math.max(...a) - Math.min(...a)).toFixed(1)} dB`); }
if (!(table.A.low < table.C.low - 6 && table.C.low < table.B.low - 3)) errors.push('taps do not differ in colour');
if (!(table.A.seedLow < table.C.seedLow - 4 && table.C.seedLow < table.B.seedLow - 4)) errors.push('seeds do not differ in colour');
if (errors.length) { console.log(errors.join('\n')); console.log('SOUND_FAIL'); process.exit(1); }
console.log('SOUND_PASS');
