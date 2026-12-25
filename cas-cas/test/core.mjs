import { BEAT, LENGTH, OKAY, GOOD, PHRASES, TURN, WIN, along, joinBeat, score, turnAt, createJudge } from '../js/core.js';

const errors = [];
const expect = (c, m) => { if (!c) errors.push(m); };
const near = (a, b) => Math.abs(a - b) < 1e-9;

expect(LENGTH >= 30 && LENGTH <= 60, `length ${LENGTH}`);
const T = score('teacher'), P = score('player');
expect(T.length === P.length, 'teacher and player differ in length');
T.forEach((n, i) => expect(near(P[i].t - n.t, TURN * BEAT) && P[i].hand === n.hand && P[i].len === n.len, `copy ${i}`));
for (const n of T) expect(turnAt(n.beat).who === 'teacher' && turnAt(n.beat + n.len).who === 'teacher', `teacher note outside turn ${n.beat}`);
for (const n of P) expect(turnAt(n.beat).who === 'player' && turnAt(n.beat + n.len).who === 'player', `player note outside turn ${n.beat}`);

for (const h of ['L', 'R']) {
  const mine = P.filter((n) => n.hand === h);
  for (let i = 1; i < mine.length; i++) expect(mine[i].t - mine[i - 1].end > 2 * OKAY, `windows overlap ${h} ${mine[i].beat}`);
}
for (const [k, p] of PHRASES.entries()) {
  const off = [...new Set(p.notes.map((n) => n.at))].sort((a, b) => a - b);
  let run = 0;
  for (const a of off) { run = a % 1 ? run + 1 : 0; expect(run < 2, `off-beat run in phrase ${k}`); }
}

function play(late, opt = {}) {
  const j = createJudge(), acts = [];
  for (const n of P) {
    acts.push([n.t + late, 'press', n.hand]);
    acts.push([(n.len ? n.end + (opt.early ?? 0) : n.t + 0.08) + late, 'release', n.hand]);
  }
  acts.sort((a, b) => a[0] - b[0]);
  for (const [t, k, h] of acts) if (!opt.skip) j[k](h, t);
  j.tick(LENGTH + 1);
  return j;
}
const all = play(0).total();
expect(all.good === all.total && !play(0).stray, `exact ${JSON.stringify(all)}`);
for (const d of [GOOD + 0.02, -GOOD - 0.02, OKAY - 0.005, 0.005 - OKAY]) {
  const r = play(d).total();
  expect(r.okay === r.total, `shift ${d} ${JSON.stringify(r)}`);
}
for (const d of [OKAY + 0.02, -OKAY - 0.02]) {
  const j = play(d), r = j.total();
  const strays = P.filter((n) => turnAt((n.t + d) / BEAT).who === 'player').length;
  expect(r.miss === r.total && j.stray === strays, `outside ${d} ${JSON.stringify(r)} stray ${j.stray}`);
}
const none = play(0, { skip: true }).total();
expect(none.miss === none.total && none.open === 0, `idle ${JSON.stringify(none)}`);
const early = play(0, { early: -0.3 }).total(), holds = P.filter((n) => n.len).length;
expect(early.miss === holds && early.good === early.total - holds, `early release ${JSON.stringify(early)}`);

const s = createJudge(), split = P.filter((n) => n.phrase === 6), left = split.find((n) => n.len);
s.press('L', left.t);
for (const n of split.filter((x) => !x.len)) { s.press('R', n.t); s.release('R', n.t + 0.07); }
expect(s.held.L !== null, 'right taps dropped the left hold');
s.release('L', left.end);
expect(s.phrase(6).good === s.phrase(6).total, `split ${JSON.stringify(s.phrase(6))}`);
const mash = createJudge();
for (let t = 0.3, i = 0; t < LENGTH; t += 0.11, i++) { mash.press(i % 2 ? 'L' : 'R', t); mash.release(i % 2 ? 'L' : 'R', t + 0.08); }
mash.tick(LENGTH + 1);
const mashed = PHRASES.reduce((a, _, k) => a + mash.rate(k), 0) / PHRASES.length;
expect(mashed < 0.4, `mashing scores ${mashed.toFixed(2)}`);
expect(PHRASES.every((_, k) => play(0).rate(k) === 1), 'exact play is not full rate');
for (let k = 0; k < PHRASES.length; k++) {
  const last = Math.max(...P.filter((n) => n.phrase === k).map((n) => n.end)) + OKAY, at = joinBeat(k) * BEAT;
  expect(last < at - 0.1, `phrase ${k} is not settled before the crowd cue`);
  expect(turnAt(joinBeat(k)).phrase === k, `crowd cue ${k} outside its phrase`);
}
expect(PHRASES.every((_, k) => mash.rate(k) < WIN && createJudge().rate(k) < WIN), 'mashing or idling draws a crowd');
const tapped = createJudge(), taps = P.flatMap((n) => [[n.t, 'press', n.hand], [n.t + 0.09, 'release', n.hand]]).sort((a, b) => a[0] - b[0]);
for (const [t, k, h] of taps) tapped[k](h, t);
tapped.tick(LENGTH + 1);
PHRASES.forEach((p, k) => expect(tapped.pass(k) === !p.notes.some((n) => n.len), `tapping every hold: phrase ${k} pass ${tapped.pass(k)}`));
expect(PHRASES.every((_, k) => play(0).pass(k)), 'exact play does not pass every phrase');
expect(along().every((n) => P.some((p) => p.t === n.t && p.hand === n.hand)), 'ensemble notes differ from the player');
const demo = createJudge();
demo.press('R', T[0].t);
expect(demo.log.length === 0 && demo.stray === 0, 'press during the demo was judged');

console.log(JSON.stringify({ sec: LENGTH, notes: P.length, judged: all.total, holds }));
if (errors.length) { console.log(errors.slice(0, 12).join('\n')); console.log('CORE_FAIL'); process.exit(1); }
console.log('CORE_PASS');
