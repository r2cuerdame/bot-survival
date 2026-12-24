import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, SLOT } from '../js/core.js';
import { createTape, open, press, RULES } from '../js/record/tape.js';

for (const f of ['core', 'draw', 'music', 'view']) assert.ok(readFileSync(new URL(`../js/${f}.js`, import.meta.url)).equals(readFileSync(new URL(`../../one-lap-grow/js/${f}.js`, import.meta.url))), f);

function play(seed, each, sigma, lagMax) {
  let a = seed * 7919 + 1;
  const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const bell = () => (r() + r() + r() + r() - 2) * 1.73;
  const g = createGame();
  const t0 = 12 + r() * 50;
  const drops = [];
  g.start(t0);
  const tape = createTape(t0);
  let t = t0 - 8 * SLOT, round = null, plan = new Set(), seen = new Set(), queue = [];
  for (let n = 0; n < 60000; n++) {
    t += 0.006 + r() * 0.02 + (r() < 0.002 ? 0.12 : 0);
    while (queue.length && queue[0] <= t) {
      const at = Math.max(queue.shift() - r() * 0.001, 0);
      tape.tap(at);
      g.tap(at);
    }
    tape.saw(t);
    for (const e of g.advance(t)) if (e.type === 'drop') drops.push([e.from, ...e.heaps]);
    const s = g.state;
    if (s.phase === 'dead') return { g, tape, dead: true };
    if (s.phase === 'done') return { g, tape, drops };
    if (s.phase !== 'run') continue;
    if (s.t0 !== round) {
      round = s.t0;
      seen = new Set();
      plan = new Set();
      while (plan.size < Math.min(each, g.slots() - s.bars)) {
        const x = Math.floor(r() * g.slots());
        if ([...plan].filter((y) => y >> 3 === x >> 3).length < 7) plan.add(x);
      }
    }
    const k = Math.ceil(g.phaseAt(t));
    if (k < 0 || seen.has(k)) continue;
    if (g.duty(k) || (k < g.slots() && plan.has(g.slotOf(k)) && !s.plan)) {
      seen.add(k);
      queue.push(g.slotTime(k) + bell() * sigma + r() * lagMax);
      queue.sort((x, y) => x - y);
    }
  }
  throw new Error('endless');
}

let whole = 0, fell = 0, late = 0, most = 0, bytes = 0, slow = 0;
for (let seed = 1; seed <= 400; seed++) {
  const { g, tape, dead, drops } = play(seed, 3 + (seed % 5), [0, 0.02, 0.035, 0.055][seed % 4], seed % 3 ? 0 : 0.03);
  const t = performance.now();
  const rec = press(tape);
  slow = Math.max(slow, performance.now() - t);
  late += tape.taps.filter(Array.isArray).length;
  if (dead) {
    assert.equal(rec, null, 'a fallen run is never a record');
    fell++;
    continue;
  }
  whole++;
  assert.ok(rec, 'flawless run ' + seed);
  assert.deepEqual(rec.land, g.state.land);
  assert.equal(rec.stats.perfect, g.state.stats.perfect);
  assert.equal(rec.stats.jumps, g.state.stats.jumps);
  assert.equal(rec.rings.flatMap((x) => x.notes).length > 0, true);
  const text = JSON.stringify({ rules: rec.rules, taps: rec.taps });
  most = Math.max(most, rec.taps.length);
  bytes = Math.max(bytes, text.length);
  assert.deepEqual(open(JSON.parse(text)).land, rec.land);
  const cut = JSON.parse(text);
  cut.taps.splice(cut.taps.length >> 1, 3);
  const bad = open(cut);
  assert.ok(!bad || JSON.stringify(bad.land) !== JSON.stringify(rec.land));
}
for (const x of [null, {}, { rules: RULES }, { rules: RULES, taps: [] }, { rules: RULES, taps: ['a'] }, { rules: RULES, taps: [1, NaN] }, { rules: 9, taps: [1] }, { rules: RULES, taps: [[2, 1]] }, { rules: RULES, taps: new Array(9000).fill(1) }]) assert.equal(open(x), null);
assert.ok(whole > 50 && fell > 50, `${whole} ${fell}`);
console.log(JSON.stringify({ whole, fell, latePairs: late, mostTaps: most, mostBytes: bytes, slowestCheckMs: +slow.toFixed(1) }));
