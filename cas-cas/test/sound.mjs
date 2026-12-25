import { writeFileSync } from 'node:fs';
import { BEAT, LENGTH, score } from '../js/core.js';
import { voices, render, soft, HEAD, TAIL } from '../js/sound.js';

const errors = [], expect = (c, m) => { if (!c) errors.push(m); };
const sr = 44100, t = performance.now(), v = voices(sr), s = render(sr, v), ms = performance.now() - t;
const band = (x, a, n, lo, hi) => {
  let e = 0;
  for (let f = lo; f < hi; f += 40) {
    let re = 0, im = 0;
    const w = (2 * Math.PI * f) / sr;
    for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), y = (x[a + i] || 0) * h; re += y * Math.cos(w * i); im += y * Math.sin(w * i); }
    e += re * re + im * im;
  }
  return 10 * Math.log10(e / (n * n) + 1e-14);
};
const mono = s.L.map((x, i) => (x + s.R[i]) / 2);
expect(s.L.every(Number.isFinite) && s.R.every(Number.isFinite), 'not finite');
expect(Math.max(...[0, 1, 2].map((k) => Math.abs(s.L[s.L.length - 1 - k]))) < 0.01, 'tail does not fade');
const n = 2048, rows = [];
for (const p of score('player')) {
  const a = Math.round(p.t * sr), bed = band(mono, a, n, 1000, 4000);
  const own = band((p.len ? v.loop : v[p.hand]).map((x) => x * 0.78), 0, n, 1000, 4000);
  rows.push(own - bed);
}
const least = Math.min(...rows);
expect(least > 6, `player sound only ${least.toFixed(1)} dB over the backing at 1-4 kHz`);
let rt = [];
for (const p of score('teacher')) {
  const a = Math.round(p.t * sr);
  rt.push(band(mono, a, 1024, 1000, 4000) - band(mono, a - 1400, 1024, 1000, 4000));
}
expect(Math.min(...rt) > 6, `teacher onset only ${Math.min(...rt).toFixed(1)} dB`);
const mix = Float32Array.from(s.L);
for (const p of score('player')) {
  const b = p.len ? v['end' + p.hand] : v[p.hand], a = Math.round((p.len ? p.end : p.t) * sr);
  for (let i = 0; i < b.length && a + i < mix.length; i++) mix[a + i] += b[i] * 0.8;
}
let sum = 0;
for (const x of mix) sum = Math.max(sum, Math.abs(x));
expect(sum < HEAD, `mix peak ${sum.toFixed(2)} is over the guard range`);
expect(soft(sum) < 0.95, 'guard lets the mix clip');
console.log(JSON.stringify({ mixPeak: +sum.toFixed(2), guarded: +soft(sum).toFixed(2), ms: Math.round(ms), sec: +(s.L.length / sr).toFixed(2), rawPeak: +s.peak.toFixed(2), playerOverBed: +least.toFixed(1), teacherOnset: +Math.min(...rt).toFixed(1) }));
if (process.argv[2]) {
  const N = s.L.length, b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { b.writeInt16LE(s.L[i] * 32767, 44 + i * 4); b.writeInt16LE(s.R[i] * 32767, 46 + i * 4); }
  writeFileSync(process.argv[2], b);
}
if (errors.length) { console.log(errors.join('\n')); console.log('SOUND_FAIL'); process.exit(1); }
console.log('SOUND_PASS');
