import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SLOT } from '../js/core.js';
import { createTake, DUO_RULES, layout, openRecord, RULES } from '../js/record/course.js';
import { createShelf } from '../js/record/shelf.js';

const KEY = 'oneLapCut.records';
const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };

const plain = { rules: RULES, rounds: JSON.parse(readFileSync(new URL('./course.json', import.meta.url))).rounds.map((ks) => ({ ks })) };
const duo = { rules: DUO_RULES, rounds: [{ ks: [10], gold: [] }, { ks: [6, 10], gold: [10] }, { ks: [10, 12, 16, 20, 22, 28], gold: [16, 28] }] };
const cover = { border: null, center: 'strawberry', background: 'moonlight' };

function finish(raw) {
  const map = layout(raw.rounds, raw.rules);
  const take = createTake(map);
  take.start(0);
  for (const x of map.thorns) {
    take.tap(x.k * SLOT - (x.charge ? 0.4 : 0));
    if (x.charge) take.release(x.k * SLOT);
  }
  take.advance((map.end + 1) * SLOT);
  const record = { ...raw, taps: take.state.taps };
  assert.ok(openRecord(record)?.proven);
  return record;
}
const stored = () => JSON.parse(box.get(KEY));

let shelf = createShelf();
const own = shelf.sketch(plain);
shelf.miss(own, 0.4);
const other = shelf.sketch(duo);
assert.ok(own && other);
shelf.miss(other, 0.7);
shelf.miss(other, 0.7);
for (const s of [shelf, createShelf()]) {
  assert.equal(s.draft.rules, RULES);
  assert.deepEqual(s.misses(own), [0.4]);
  assert.deepEqual(s.misses(other), [0.7]);
}
assert.deepEqual(stored().draft.rounds, JSON.parse(JSON.stringify(own.rounds)));

shelf.certify(finish(duo));
assert.equal(shelf.desk.rules, DUO_RULES);
assert.equal(shelf.draft.rules, RULES);
assert.deepEqual(shelf.misses(own), [0.4]);
assert.equal(createShelf().desk.rules, DUO_RULES);
assert.equal(shelf.register(cover), true);
assert.equal(shelf.shelf.rules, DUO_RULES);
assert.equal(shelf.desk, null);
assert.equal(shelf.draft.rules, RULES);

shelf.certify(finish(plain));
shelf.certify(finish(duo));
assert.equal(shelf.desk.rules, DUO_RULES);
shelf.register(cover);
assert.equal(shelf.desk.rules, RULES);
shelf.register(cover);
assert.equal(shelf.shelf.rules, RULES);
assert.equal(shelf.desk, null);
assert.equal(shelf.draft, null);

for (const raw of [plain, duo]) {
  box.set(KEY, JSON.stringify({ shelf: null, desk: null, draft: { ...raw, misses: [0.2] } }));
  shelf = createShelf();
  assert.equal(shelf.draft.rules, raw.rules);
  assert.deepEqual(shelf.misses(shelf.draft), [0.2]);
  shelf.miss(shelf.draft, 0.5);
  assert.deepEqual(createShelf().misses(raw), [0.2, 0.5]);
}
box.set(KEY, 'broken');
assert.equal(createShelf().draft, null);
console.log('SHELF_PASS');
