import assert from 'node:assert/strict';
import { AIR, BAR, LAG, REACH, SLOT, WAIT, createGame } from '../js/core.js';
import { INNER_LATE, createTake, layout } from '../js/record/course.js';

const due = BAR * SLOT + AIR / 2;
const touch = BAR * SLOT + REACH - 0.001;

function planted() {
  const g = createGame();
  g.start(0);
  g.advance(0, WAIT);
  assert.equal(g.tap(0).kind, 'plant');
  return g;
}

for (const late of [0, 0.02, 0.045, 0.07, LAG]) {
  const g = planted();
  const seen = g.advance(Math.min(touch + late, due + WAIT - 0.001), WAIT);
  assert.equal(seen.length, 0);
  assert.equal(g.tap(touch).kind, 'clear');
  assert.equal(g.advance(due + WAIT, WAIT).find((e) => e.type === 'clear').t, due);

  const take = createTake(layout([{ ks: [8, 10] }], 4));
  take.start(0);
  assert.equal(take.advance(Math.min(touch + late, due + WAIT - 0.001), WAIT).length, 0);
  assert.equal(take.tap(touch).kind, 'clear');
  assert.equal(take.advance(due + WAIT, WAIT)[0].type, 'clear');
}

for (const offset of [-0.42, -0.3, -0.139, -0.05, 0, 0.05, 0.139]) {
  const g = createGame();
  g.start(0);
  const at = 3 * SLOT + offset;
  g.advance(at, WAIT);
  const slot = g.tap(at).slot;
  const lap = (slot + BAR) * SLOT + AIR / 2;
  assert.equal(g.advance(lap - 0.001, WAIT).length, 0);
  const fall = g.advance(lap + WAIT, WAIT);
  assert.equal(fall[0].type, 'dead');
  assert.equal(fall[0].t, lap);
}

const take = createTake(layout([{ ks: [8, 10] }], 4));
take.start(0);
take.advance(due + 0.01, WAIT);
assert.equal(take.state.phase, 'run');
assert.ok(Math.abs(take.state.waiting - due) < 1e-9);
const [fall] = take.advance(BAR * SLOT + REACH + INNER_LATE + LAG + 0.001, WAIT);
assert.equal(fall.why, 'still');
assert.ok(Math.abs(fall.t - due) < 1e-9);
console.log('LATE_PASS a touch inside the window counts when it arrives up to 100 ms late, a planted thorn waits a whole lap, a real miss keeps its time');
