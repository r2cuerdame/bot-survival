import { createGame } from '../js/core.js';
import { createGame as original } from '../../one-lap-grow/js/core.js';
import { slopes, heightAt, LAYER, TALL } from '../js/draw.js';
import { play } from './course.mjs';

const TAU = Math.PI * 2;
const mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
const top = (x) => Math.max(...x);

export function shape(land, R = 156, u = 0.55) {
  const h = slopes(land);
  const N = land.length;
  const pts = Array.from({ length: 720 }, (_, i) => {
    const a = (i / 720) * TAU;
    return [a, heightAt(h, (i / 720) * N) * u];
  });
  let x = 0, y = 0, sum = 0;
  for (const [a, q] of pts) { x += q * Math.sin(a); y += q * Math.cos(a); sum += q; }
  const lean = sum ? Math.hypot(x, y) / sum : 0;
  const centre = Math.hypot(x, y) / pts.length * 2;
  const eight = Array.from({ length: 8 }, (_, d) => { const part = pts.slice(d * 90, d * 90 + 90); return part.reduce((s, p) => s + p[1], 0) / 90; });
  const mean = sum / pts.length;
  const rough = Math.sqrt(pts.reduce((s, p) => s + (p[1] - mean) ** 2, 0) / pts.length);
  const opposite = Math.max(...[0, 1, 2, 3].map((d) => Math.abs(eight[d] - eight[d + 4])));
  const bumps = land.filter((n) => n > 0).length / N;
  return { lean: lean * 100, centre: (centre / R) * 100, opposite: (opposite / R) * 100, spread: ((top(eight) - Math.min(...eight)) / R) * 100, rough, bumps: bumps * 100 };
}

const kinds = { '3개씩': [3, null], '5개씩': [5, null], '7개씩': [7, null], '1개씩 (가장 길게)': [1, null], '늘 한쪽 마디만': [3, (r, n) => Math.floor(r() * 8)], '늘 같은 두 칸': [2, (r) => (r() < 0.5 ? 1 : 4)] };
const rows = [];
let bad = 0;
for (const [name, [each, pick]] of Object.entries(kinds)) for (const [label, make] of [['원본', original], ['이 판', createGame]]) {
  const grown = [], end = [], laps = [];
  for (let seed = 1; seed <= 60; seed++) {
    const run = play(make, seed, each, 0, pick);
    for (const g of run.grown) if (g.from !== g.bars) {
      const q = shape(g.land);
      grown.push(q);
      if (make === createGame && (q.lean > 0.01 || q.opposite > 0.01)) bad++;
    }
    end.push(shape(run.g.state.land));
    laps.push(run.laps);
  }
  rows.push({ 심는법: name, 판: label, 드롭수: mid(laps), '커진 직후 쏠림%': +top(grown.map((q) => q.lean)).toFixed(1), '완주 쏠림% 중앙': +mid(end.map((q) => q.lean)).toFixed(1), '완주 최대': +top(end.map((q) => q.lean)).toFixed(1), '중심 어긋남%R 최대': +top(end.map((q) => q.centre)).toFixed(2), '반대쪽 차이%R 최대': +top(end.map((q) => q.opposite)).toFixed(2), '울퉁불퉁 px': +mid(end.map((q) => q.rough)).toFixed(2), '굴곡 있는 칸%': Math.round(mid(end.map((q) => q.bumps))) });
}
console.table(rows);
console.log(`layer ${LAYER}, drawn up to ${TALL}`, bad ? `EVEN_FAIL ${bad}` : 'EVEN_PASS every growth leaves the planet balanced');
process.exitCode = bad ? 1 : 0;
