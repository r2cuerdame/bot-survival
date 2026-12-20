import { Rng, fnv1a32, fnv1aString, dailySeed, dsin, dcos } from '../js/rng.js';
import { segmentsCross, countCrossings, minNodeDistance, minNodeEdgeClearance, dist, projectToDisks } from '../js/geometry.js';
import { generate, STAGES, FREE_CROSS, dailyParams, PLAY_RECT, D_MIN, CLEARANCE_FACTOR, TANGLE_BAND, gimmickCaps } from '../js/graph_gen.js';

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

const hiOf = (c) => c + Math.max(1, Math.floor(c * TANGLE_BAND));
const tangleCheck = (g, L, opts, tag) => {
  check(g.nodes === L * (L - 1) / 2, `${tag} size`);
  check(countCrossings(g.solution, g.edges) === 0, `${tag} solution crossings`);
  check(countCrossings(g.start, g.edges) === g.startCrossings, `${tag} start recount`);
  check(minNodeDistance(g.start) >= D_MIN, `${tag} start min dist`);
  check(g.pins.length === opts.pins, `${tag} pins ${g.pins.length}/${opts.pins}`);
  check(g.taut.length === opts.taut, `${tag} taut ${g.taut.length}/${opts.taut}`);
  for (const p of g.pins) check(g.start[p].x === g.solution[p].x && g.start[p].y === g.solution[p].y, `${tag} pin fixed`);
  for (const ei of g.taut) {
    const [a, b] = g.edges[ei];
    check(g.maxLen[ei] >= dist(g.solution[a], g.solution[b]) && dist(g.start[a], g.start[b]) > g.maxLen[ei], `${tag} taut`);
  }
  for (const q of g.start) check(q.x >= PLAY_RECT.x && q.x <= PLAY_RECT.x + PLAY_RECT.w && q.y >= PLAY_RECT.y && q.y <= PLAY_RECT.y + PLAY_RECT.h, `${tag} start inside rect`);
};
const stageLog = [];
let prevL = 0;
for (const [i, st] of STAGES.entries()) {
  const g = generate(st.seed, st.L, st.opts);
  const tag = `stage ${i + 1}`;
  tangleCheck(g, st.L, st.opts, tag);
  check(g.startCrossings >= st.opts.cross && g.startCrossings <= hiOf(st.opts.cross), `${tag} crossings ${g.startCrossings} target ${st.opts.cross}`);
  check(st.L >= prevL, `${tag} L non-decreasing`);
  check(generate(st.seed, st.L, st.opts).hash === g.hash, `${tag} deterministic`);
  prevL = st.L;
  stageLog.push(`${i + 1}:L${st.L}/x${g.startCrossings}/p${g.pins.length}/t${g.taut.length}/par${g.par}`);
}
check(STAGES.length === 30, 'stage count 30');
const crossStats = {};
for (const L of Ls) {
  const s = crossStats[L] = { n: 0, below: 0, above: 0, sum: 0 };
  const caps = gimmickCaps(L);
  for (let seed = 1; seed <= Math.min(seeds, 400); seed++) {
    const opts = { cross: FREE_CROSS[L], pins: Math.min(seed % 3, caps.pins), taut: Math.min(seed % 4, caps.taut) };
    const g = generate(seed, L, opts);
    tangleCheck(g, L, opts, `cross seed=${seed} L=${L}`);
    check(g.startCrossings >= opts.cross, `cross seed=${seed} L=${L} below target ${g.startCrossings}`);
    s.n++; s.sum += g.startCrossings;
    if (g.startCrossings > hiOf(opts.cross)) s.above++;
  }
}
for (const [y, m, d] of [[2026, 12, 20], [2026, 12, 21], [2026, 12, 27], [2027, 1, 1]]) {
  const dp = dailyParams(y, m, d);
  const g = generate(dp.seed, dp.L, dp.opts);
  check(generate(dp.seed, dp.L, dp.opts).hash === g.hash, `daily ${y}-${m}-${d} deterministic`);
  tangleCheck(g, dp.L, { pins: dp.opts.pins, taut: dp.opts.taut }, `daily ${y}-${m}-${d}`);
  if (dp.opts.cross) check(g.startCrossings >= dp.opts.cross, `daily ${y}-${m}-${d} crossings`);
}
check(dailyParams(2026, 12, 20).opts.cross === undefined, 'daily 2026-12-20 legacy');

for (const L of Ls) {
  const s = stats[L];
  console.log(`L=${L} n=${s.n} minDist=${s.minD.toFixed(1)} minClr=${s.minClr.toFixed(1)} minStartCross=${s.minStartCross} belowTarget=${s.belowTarget} maxAttempts=${s.maxAttempts} avgPar=${(s.parSum / s.n).toFixed(1)} ${(s.ms / s.n).toFixed(1)}ms/board`);
}
for (const L of Ls) {
  const s = crossStats[L];
  console.log(`cross L=${L} target=${FREE_CROSS[L]} n=${s.n} avgStart=${(s.sum / s.n).toFixed(1)} aboveBand=${s.above}`);
}
console.log(`stages ${stageLog.join(' ')}`);
const g1 = generate(1, 8);
console.log(`hash(seed=1,L=8)=${g1.hash} total ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(failures === 0 ? 'SELF-TEST PASS' : `SELF-TEST FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
