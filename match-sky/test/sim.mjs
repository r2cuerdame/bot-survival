import { Match, TOTAL } from '../js/core.js';
import { Rival, LEVELS } from '../js/ai.js';

const [, , n = '60', a = 'even', b = 'even', first = '1', opts = '{}'] = process.argv;
const runs = [];
let broken = 0;
for (let seed = +first; seed < +first + +n; seed++) {
  const m = new Match(seed, JSON.parse(opts));
  const bots = [];
  if (LEVELS[a]) bots.push(new Rival(m, 0, LEVELS[a], seed));
  if (LEVELS[b]) bots.push(new Rival(m, 1, LEVELS[b], seed + 5000));
  let swing = 0;
  let lead = 0;
  while (!m.over && m.t < 180) {
    bots.forEach((x) => x.step(1 / 60));
    m.step(1 / 60);
    if (m.total() !== TOTAL) broken++;
    const now = Math.sign(m.count(0) - m.count(1));
    if (Math.abs(m.count(0) - m.count(1)) > 3 && now !== lead) { if (lead) swing++; lead = now; }
    m.drain();
  }
  runs.push({ seed, over: m.over, swing, s: m.stats });
}
const done = runs.filter((r) => r.over);
const ts = done.map((r) => r.over.t).sort((x, y) => x - y);
const q = (p) => ts.length ? +ts[Math.min(ts.length - 1, Math.floor(ts.length * p))].toFixed(1) : null;
const avg = (f) => +(runs.reduce((x, r) => x + f(r), 0) / runs.length).toFixed(2);
console.log(JSON.stringify({
  a, b, n: runs.length, unfinished: runs.length - done.length, broken,
  win0: +(done.filter((r) => r.over.winner === 0).length / done.length).toFixed(3),
  t: { min: q(0), p10: q(0.1), med: q(0.5), p90: q(0.9), max: q(1) },
  early30: done.filter((r) => r.over.t < 30).length, late: done.filter((r) => r.over.last).length,
  launches: [avg((r) => r.s.launches[0]), avg((r) => r.s.launches[1])],
  weight: +(runs.reduce((x, r) => x + r.s.weight[0] + r.s.weight[1], 0) / runs.reduce((x, r) => x + r.s.launches[0] + r.s.launches[1], 0)).toFixed(2),
  clashes: avg((r) => r.s.clashes), returns: avg((r) => r.s.returns), swings: avg((r) => r.swing)
}));
