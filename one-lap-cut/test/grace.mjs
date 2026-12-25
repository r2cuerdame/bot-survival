import assert from 'node:assert/strict';
import { LAG, REACH, SLOT } from '../js/core.js';
import { INNER_LATE } from '../js/record/course.js';
import { createCut, LAND_TIME } from '../js/record/cut.js';

let now = 0;
const misses = [];
const pulses = [];
const stage = { clearParts() {}, sink() {}, burst() {}, look() {}, render() {} };
const music = { start() {}, stop() {}, tick() {}, heap() {} };
const cutter = createCut({
  stage, music, audio: { now: () => now }, heard: () => now,
  buzz: { pulse: (name) => pulses.push(name) }, onMiss: (share) => misses.push(share),
});

function start(lead) {
  now += 10;
  cutter.begin(now, lead);
  return cutter.probe().take.state;
}

function tapAt(state, offset) {
  now = state.origin + offset;
  cutter.tap(now, now);
  cutter.frame(now);
}

const first = 8 * SLOT;
const opens = first - SLOT;
cutter.load({ rules: 4, rounds: [{ ks: [8, 10] }] });
let state = start(LAND_TIME);
for (const offset of [-0.06, 0.025, opens - 0.001]) {
  tapAt(state, offset);
  assert.equal(cutter.probe().view.previewHopAt, state.origin + offset);
}
assert.equal(cutter.phase, 'run');
assert.deepEqual(state.taps, []);
assert.deepEqual(cutter.probe().scene.state.taps, []);
assert.deepEqual(pulses, []);
assert.deepEqual(misses, []);
tapAt(state, opens);
assert.equal(state.why, 'empty');
assert.equal(state.failK, 7);

state = start();
assert.equal(cutter.probe().view.previewHopAt, undefined);
tapAt(state, opens - 0.001);
assert.deepEqual(state.taps, []);
tapAt(state, first - 0.084);
assert.ok(state.met.has(8));
assert.equal(cutter.probe().view.previewHopAt, undefined);
tapAt(state, 9 * SLOT);
assert.equal(state.why, 'empty');
assert.equal(state.failK, 9);

for (const [offset, why] of [[-0.11, 'early'], [0.137, 'late']]) {
  state = start();
  tapAt(state, first + offset);
  now = state.origin + first + REACH + INNER_LATE + LAG + 0.001;
  cutter.frame(now);
  assert.equal(state.why, why);
  assert.equal(state.failK, 8);
}

state = start();
now = state.origin + first + REACH + INNER_LATE + LAG + 0.001;
cutter.frame(now);
assert.equal(state.why, 'still');
assert.equal(state.failK, 8);

cutter.load({ rules: 1, rounds: [[0, 2]] });
state = start();
tapAt(state, -0.084);
assert.ok(state.met.has(0));
console.log('GRACE_PASS landing, retry, gate boundary, first-thorn hit and misses, later empty slot, legacy slot zero');
