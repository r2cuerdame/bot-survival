import assert from 'node:assert/strict';
import { AIR, REACH, SLOT, WAIT } from '../js/core.js';
import { INNER_LATE, createTake, layout } from '../js/record/course.js';

const rounds = [{ ks: [8, 10, 11, 12] }, { ks: [18, 20] }, { ks: [18, 20] }, { ks: [18, 20, 21, 22, 23, 24, 25, 26] }, { ks: [40, 42, 44, 45, 46, 47, 48, 49] }, { ks: [40, 42, 44, 45, 46, 47, 48, 49] }];
const map = layout(rounds, 4);
const bars = (thorn) => map.parts[thorn.part].bars;

function reach(index, off, wait = WAIT, handed = 0) {
  const take = createTake(map);
  take.start(0);
  for (const thorn of map.thorns.slice(0, index)) assert.equal(take.tap(thorn.k * SLOT).kind, 'clear');
  const at = map.thorns[index].k * SLOT + off;
  take.advance(at + handed, wait);
  take.tap(at);
  take.advance(map.thorns[index].k * SLOT + SLOT * 0.95, wait);
  return take.state;
}

for (const [index, thorn] of map.thorns.entries()) {
  const late = REACH + (bars(thorn) === 1 ? INNER_LATE : 0);
  assert.equal(reach(index, -REACH + 0.002).next, index + 1);
  assert.equal(reach(index, late - 0.002).next, index + 1);
  assert.equal(reach(index, late - 0.002, WAIT, WAIT * 0.9).next, index + 1);
  assert.equal(reach(index, late + 0.003).why, 'late');
  assert.equal(reach(index, AIR / 2 + WAIT + 0.03).why, 'late');
  assert.equal(reach(index, -REACH - 0.004).why, 'early');
}
assert.ok(new Set(map.thorns.map(bars)).size === 3);

for (const [index, thorn] of map.thorns.entries()) {
  const next = map.thorns[index + 1];
  if (next?.k !== thorn.k + 1) continue;
  const late = REACH + (bars(thorn) === 1 ? INNER_LATE : 0) - 0.002;
  const take = createTake(map);
  take.start(0);
  for (const before of map.thorns.slice(0, index)) take.tap(before.k * SLOT);
  assert.equal(take.tap(thorn.k * SLOT + late).kind, 'clear');
  assert.equal(take.tap(thorn.k * SLOT + late + 0.03), null);
  assert.equal(take.tap(next.k * SLOT - REACH + 0.002).kind, 'clear');
}

for (const k of [8, 9, 10, 11, 12, 13, 14, 15, 16]) for (const off of [126, 134, 135, 136, null]) for (const delay of [0, 70, 71, 88, 99, 100]) for (const order of ['tap', 'frame', 'before']) {
  const take = createTake(layout([{ ks: [k] }], 4));
  take.start(10);
  const at = (ms) => 10 + k * SLOT + ms / 1000;
  take.advance(at(100), WAIT);
  if (off !== null) {
    if (order === 'before') take.advance(at(off + delay - 1000 / 60), WAIT);
    if (order === 'frame') take.advance(at(off + delay), WAIT);
    take.tap(at(off));
    if (order === 'tap') take.advance(at(off + delay), WAIT);
  }
  take.advance(at(320), WAIT);
  const clear = off !== null && off <= 135;
  assert.equal(take.state.phase, clear ? 'run' : 'dead', `${k} ${off} ${delay} ${order}`);
  if (!clear) assert.equal(take.state.why, off === null ? 'still' : 'late');
}

const idle = createTake(map);
idle.start(0);
idle.advance(map.end * SLOT, WAIT);
assert.equal(idle.state.why, 'still');
assert.equal(idle.state.next, 0);

for (const every of [0.14, 0.16, 0.2, SLOT / 2, SLOT]) for (let start = 0; start < SLOT; start += 0.02) {
  const mash = createTake(map);
  mash.start(0);
  for (let t = 7 * SLOT + start; t < map.end * SLOT; t += every) {
    mash.advance(t, WAIT);
    mash.tap(t);
  }
  assert.equal(mash.state.phase, 'dead');
  assert.ok(mash.state.next < 5);
}
console.log('INNER_PASS inner-lap thorns take a finger up to 135 ms late in any order with the frames and handed over up to 100 ms later, all others 85 ms, a landed finger is never told to jump, idling and mashing still fail');
