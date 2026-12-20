import { Rng, fnv1a32, fnv1aString, dailySeed, dsin, dcos } from '../js/rng.js';
import { segmentsCross, countCrossings, minNodeDistance, minNodeEdgeClearance, dist, projectToDisks } from '../js/geometry.js';
import { generate, STAGES, dailyParams, PLAY_RECT, D_MIN, CLEARANCE_FACTOR, gimmickCaps } from '../js/graph_gen.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));
const seeds = Number(args.seeds || 2000);
const Ls = String(args.L || '4,5,6,7,8').split(',').map(Number);

let failures = 0;
const fail = (msg) => { failures++; if (failures <= 40) console.log('FAIL', msg); };
const check = (cond, msg) => { if (!cond) fail(msg); };

const r = new Rng(1);
check(r.nextU32() === 270369, 'xorshift32 seed1 first');
check(fnv1a32([]) === 2166136261, 'fnv1a empty');
check(fnv1aString('a') === 0xe40c292c, 'fnv1a a');
check(dailySeed(2026, 12, 20) === dailySeed(2026, 12, 20) && dailySeed(2026, 12, 20) !== dailySeed(2026, 12, 21), 'daily seed');
for (let i = 0; i < 64; i++) {
  const x = -20 + i * 0.7;
  check(Math.abs(dsin(x) - Math.sin(x)) < 1e-12 && Math.abs(dcos(x) - Math.cos(x)) < 1e-12, `dsin/dcos ${x}`);
}

const P = (x, y) => ({ x, y });
check(segmentsCross(P(0, 0), P(10, 10), P(0, 10), P(10, 0)), 'X cross');
check(!segmentsCross(P(0, 0), P(10, 0), P(0, 1), P(10, 1)), 'parallel');
check(segmentsCross(P(0, 0), P(10, 0), P(5, 0), P(15, 0)), 'collinear overlap');
check(!segmentsCross(P(0, 0), P(4, 0), P(5, 0), P(9, 0)), 'collinear disjoint');
check(segmentsCross(P(0, 0), P(10, 0), P(5, 0), P(5, 8)), 'T touch');
check(countCrossings([P(0, 0), P(10, 0), P(10, 10)], [[0, 1], [1, 2]]) === 0, 'shared endpoint');
check(countCrossings([P(0, 0), P(10, 10), P(0, 10), P(10, 0)], [[0, 1], [2, 3]]) === 1, 'count');
const pr = projectToDisks(P(100, 0), [{ x: 0, y: 0, r: 10 }]);
check(Math.abs(pr.x - 10) < 1e-9 && Math.abs(pr.y) < 1e-9, 'project disk');

const t0 = Date.now();
const stats = {};
for (const L of Ls) {
  const s = stats[L] = { n: 0, minD: Infinity, minClr: Infinity, minStartCross: Infinity, belowTarget: 0, maxAttempts: 0, parSum: 0, ms: 0 };
  const tl = Date.now();
  for (let seed = 1; seed <= seeds; seed++) {
    const caps = gimmickCaps(L);
    const opts = { pins: Math.min(seed % 3, caps.pins), taut: Math.min(seed % 4, caps.taut) };
    const g = generate(seed, L, opts);
    const tag = `seed=${seed} L=${L}`;
    s.n++;
    check(g.nodes === L * (L - 1) / 2 && g.edges.length === L * (L - 2), `${tag} size`);
    const sc = countCrossings(g.solution, g.edges);
    check(sc === 0, `${tag} solution crossings ${sc}`);
    const md = minNodeDistance(g.solution);
    check(md >= D_MIN, `${tag} solution min dist ${md.toFixed(1)}`);
    const mc = minNodeEdgeClearance(g.solution, g.edges);
    check(mc >= D_MIN * CLEARANCE_FACTOR, `${tag} solution clearance ${mc.toFixed(1)}`);
    check(g.startCrossings >= 3 && countCrossings(g.start, g.edges) === g.startCrossings, `${tag} start crossings ${g.startCrossings}`);
    const smd = minNodeDistance(g.start);
    check(smd >= D_MIN, `${tag} start min dist ${smd.toFixed(1)}`);
    for (const q of [...g.solution, ...g.start]) {
      check(q.x >= PLAY_RECT.x && q.x <= PLAY_RECT.x + PLAY_RECT.w && q.y >= PLAY_RECT.y && q.y <= PLAY_RECT.y + PLAY_RECT.h, `${tag} inside rect`);
    }
    check(g.pins.length === opts.pins, `${tag} pin count ${g.pins.length}`);
    for (const p of g.pins) check(g.start[p].x === g.solution[p].x && g.start[p].y === g.solution[p].y, `${tag} pin fixed`);
    check(g.taut.length === opts.taut, `${tag} taut count ${g.taut.length}`);
    for (const ei of g.taut) {
      const [a, b] = g.edges[ei];
      check(g.maxLen[ei] >= dist(g.solution[a], g.solution[b]), `${tag} taut solvable`);
      check(dist(g.start[a], g.start[b]) > g.maxLen[ei], `${tag} taut starts slack`);
    }
    check(g.par >= 1 && g.par <= g.nodes, `${tag} par`);
    const seen = new Uint8Array(g.nodes);
    const stack = [0];
    seen[0] = 1;
    while (stack.length) {
      const v = stack.pop();
      for (const e of g.edges) {
        const w = e[0] === v ? e[1] : e[1] === v ? e[0] : -1;
        if (w >= 0 && !seen[w]) { seen[w] = 1; stack.push(w); }
      }
    }
    check(seen.every((x) => x === 1), `${tag} connected`);
    if (seed <= 40) check(generate(seed, L, opts).hash === g.hash, `${tag} deterministic`);
    s.minD = Math.min(s.minD, md);
    s.minClr = Math.min(s.minClr, mc);
    s.minStartCross = Math.min(s.minStartCross, g.startCrossings);
    if (g.startCrossings < Math.ceil(g.edges.length * 0.6)) s.belowTarget++;
    s.maxAttempts = Math.max(s.maxAttempts, g.attempts);
    s.parSum += g.par;
  }
  s.ms = Date.now() - tl;
}

for (const [i, st] of STAGES.entries()) {
  const g = generate(st.seed, st.L);
  check(g.startCrossings >= 3, `stage ${i + 1} crossings`);
}
const dp = dailyParams(2026, 12, 20);
check(generate(dp.seed, dp.L, dp.opts).hash === generate(dp.seed, dp.L, dp.opts).hash, 'daily deterministic');

for (const L of Ls) {
  const s = stats[L];
  console.log(`L=${L} n=${s.n} minDist=${s.minD.toFixed(1)} minClr=${s.minClr.toFixed(1)} minStartCross=${s.minStartCross} belowTarget=${s.belowTarget} maxAttempts=${s.maxAttempts} avgPar=${(s.parSum / s.n).toFixed(1)} ${(s.ms / s.n).toFixed(1)}ms/board`);
}
const g1 = generate(1, 8);
console.log(`hash(seed=1,L=8)=${g1.hash} total ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(failures === 0 ? 'SELF-TEST PASS' : `SELF-TEST FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
