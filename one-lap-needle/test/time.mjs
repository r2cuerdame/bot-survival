import assert from 'node:assert/strict';
import { createGame, SLOT, AIR, BAR, REACH } from '../../one-lap-grow/js/core.js';
import { NOTES, ROWS, LAP, CYCLE, tapTime, noteTime, slotAt, reader } from '../js/course.js';
import { lens, place, needleAt, VIEWS } from '../js/lens.js';

const T0 = 3.21;
const judged = [];
for (const [row, r] of ROWS.entries()) {
  const g = createGame();
  const from = T0 + row * LAP * SLOT;
  g.start(from);
  Object.assign(g.state, { bars: LAP / BAR, land: new Array(LAP).fill(0), pile: new Array(LAP).fill(0) });
  for (const s of r.notes) g.state.spikes.set(s, { slot: s, born: -1, at: from });
  for (const s of r.notes) {
    const res = g.tap(from + s * SLOT);
    assert.equal(res.kind, 'clear');
    for (const e of g.advance(from + s * SLOT + AIR / 2 + 1e-6)) if (e.type === 'clear') judged.push([row, e.slot, e.t]);
  }
  assert.equal(g.state.phase, 'run');
}
assert.equal(judged.length, NOTES.length);

let worst = 0;
const lists = {};
for (const [W, H] of [[390, 844], [320, 568]]) for (const [name, tilt] of Object.entries(VIEWS)) {
  const L = lens(W, H, tilt);
  lists[name] = [];
  for (const cycle of [0, 3]) NOTES.forEach((n, i) => {
    const off = (t) => place(L, n.k, needleAt(slotAt(t, T0) - cycle * CYCLE)).x - L.x;
    let lo = tapTime(n, cycle, T0) - SLOT;
    let hi = lo + 3 * SLOT;
    assert.ok(off(lo) > 0 && off(hi) < 0);
    for (let j = 0; j < 60; j++) {
      const mid = (lo + hi) / 2;
      if (off(mid) > 0) lo = mid;
      else hi = mid;
    }
    const core = judged[i][2] + cycle * CYCLE * SLOT;
    assert.ok(Math.abs(noteTime(n, cycle, T0) - core) < 1e-9);
    const p = place(L, n.k, needleAt(slotAt(core, T0) - cycle * CYCLE));
    worst = Math.max(worst, Math.abs(lo - core) * 1000);
    assert.ok(Math.hypot(p.x - L.x, p.y - L.y) < 0.01, 'note must sit on the needle point');
    if (!cycle) lists[name].push(lo.toFixed(6));
  });
}
assert.ok(worst < 1);
assert.deepEqual(lists.a, lists.b);
assert.deepEqual(lists.a, lists.c);

const g = reader(T0);
for (const n of NOTES) {
  const w = g.where(tapTime(n, 1, T0));
  assert.equal(Math.round(w.k), n.slot);
  assert.equal(g.state.spikes.has(n.slot), true);
}
for (const [a, b] of NOTES.map((n, i) => [n, NOTES[i + 1]]).filter((x) => x[1])) assert.ok((b.k - a.k) * SLOT > AIR + 0.03);
console.log(`TIME_PASS ${NOTES.length} notes, worst ${worst.toExponential(1)} ms, reach +-${Math.round(REACH * 1000)} ms untouched`);
