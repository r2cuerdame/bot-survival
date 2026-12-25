import assert from 'node:assert/strict';
import { AIR, CHARGE_AIR, createGame, REACH, SLOT } from '../js/core.js';
import { createDraft, createTake, DUO_RULES, layout, openCourse, openRecord } from '../js/record/course.js';
import { duo, MIN_HOLD } from '../js/record/mixed.js';

const HOLD = 0.4;

function grow({ plants = [[2], [], []], gold = () => ({ from: -HOLD, to: 0 }), round = () => 0, first = false } = {}) {
  const game = createGame(duo);
  const draft = createDraft();
  const falls = [];
  const holds = [];
  const met = new Set();
  let done = false;
  let key = 0;
  game.start(10);
  for (let t = 10; t < 200 && !done; t += 0.001) {
    for (const e of game.advance(t)) {
      draft.see(e);
      if (e.type === 'dead') falls.push(e);
      if (e.type === 'done') done = true;
    }
    const s = game.state;
    if (falls.length && (first || falls.length > 3)) break;
    if (s.phase === 'dead') {
      game.retry(t + 1);
      key++;
      continue;
    }
    if (s.phase !== 'run' || s.plan) continue;
    const id = (k) => `${key}:${s.rounds.length}:${k}`;
    for (const k of plants[s.rounds.length]) if (!met.has(id(k)) && t >= game.slotTime(k)) {
      met.add(id(k));
      game.tap(t);
    }
    const next = game.upcoming(t);
    if (!next) continue;
    if (!next.charge) {
      if (next.wait <= -round(next) && !met.has(id(next.k))) {
        met.add(id(next.k));
        game.tap(t);
      }
      continue;
    }
    const plan = gold(next, falls.length);
    if (plan && s.heldAt === null && next.wait <= -plan.from && !met.has(id(next.k))) {
      met.add(id(next.k));
      holds.push(game.tap(t)?.kind);
    }
    if (plan && s.heldAt !== null && plan.to !== null && next.wait <= -plan.to) game.release(t, plan.cancel);
  }
  return { game, draft, falls, holds, done };
}

const clean = grow();
assert.equal(clean.done, true);
assert.equal(clean.falls.length, 0);
assert.deepEqual(clean.holds, ['hold', 'hold', 'hold']);
assert.deepEqual(clean.game.state.rounds.map((r) => r.bars), [1, 2, 4]);
const rounds = clean.draft.rounds(true);
assert.deepEqual(rounds.map((r) => r.gold), [[], [10], [16, 28]]);

const why = (gold) => grow({ gold, first: true }).falls[0]?.why;
assert.equal(why(() => null), 'hold');
assert.equal(why(() => ({ from: -0.1, to: 0.05 })), 'hold');
assert.equal(why(() => ({ from: -HOLD, to: -0.12 })), 'releaseEarly');
assert.equal(why(() => ({ from: -HOLD, to: 0.12 })), 'releaseLate');
assert.equal(why(() => ({ from: -HOLD, to: null })), 'releaseLate');
assert.equal(why(() => ({ from: -HOLD, to: -0.2, cancel: true })), 'hold');
assert.equal(why(() => ({ from: -HOLD, to: -REACH + 0.004 })), undefined);
assert.equal(why(() => ({ from: -HOLD, to: REACH - 0.004 })), undefined);
const again = grow({ gold: (n, falls) => ({ from: falls ? -HOLD : -0.1, to: 0.02 }) });
assert.equal(again.done, true);
assert.equal(again.falls.length, 1);
assert.deepEqual(again.draft.rounds(true), rounds);

const beside = createGame(duo);
beside.start(0);
Object.assign(beside.state, { bars: 4, rounds: [{}, {}] });
beside.retry(1);
for (const [k, kind] of [[10, 'clear'], [12, 'clear'], [14, 'hold'], [15, 'hold']]) assert.equal(beside.tap(beside.slotTime(k))?.kind, kind);

const raw = { rules: DUO_RULES, rounds };
const course = openCourse(raw);
assert.ok(course);
assert.equal(course.proven, false);
assert.equal(openCourse({ ...raw, rounds: rounds.slice(0, 2) }), null);
assert.equal(openCourse({ ...raw, rounds: rounds.map(({ ks }) => ({ ks })) }), null);

let smallest = 99;
let straight = 0;
let count = 0;
for (let a = 0; a < 8; a++) for (let b = 0; b < 16; b += 3) for (let c = 0; c < 32; c += 5) {
  const run = grow({ plants: [[a], [b], [c]] });
  if (!run.done) continue;
  const mixed = run.draft.rounds(true);
  assert.ok(openCourse({ rules: DUO_RULES, rounds: mixed }), JSON.stringify([a, b, c, mixed]));
  const map = layout(mixed, DUO_RULES);
  assert.equal(map.thorns.filter((x) => x.charge).length, 3);
  map.thorns.forEach((x, i) => {
    const near = map.thorns[i + 1];
    if (near && (x.charge || near.charge)) smallest = Math.min(smallest, near.k - x.k);
  });
  if (map.turns.some((x) => x.from === 2 && !x.slope)) straight++;
  const take = createTake(map);
  take.start(0);
  for (const x of map.thorns) {
    const at = x.k * SLOT;
    if (x.charge) {
      assert.equal(take.tap(at - HOLD), null);
      assert.equal(take.release(at)?.kind, 'clear');
    } else assert.equal(take.tap(at)?.kind, 'clear');
  }
  take.advance((map.end + 1) * SLOT);
  assert.equal(take.state.phase, 'done');
  const record = openRecord({ rules: DUO_RULES, rounds: mixed, taps: take.state.taps });
  assert.ok(record?.proven);
  assert.equal(openRecord({ rules: DUO_RULES, rounds: mixed, taps: take.state.taps.slice(1) }), null);
  assert.ok(openRecord(JSON.parse(JSON.stringify(record))));
  count++;
}
assert.ok(count > 200, String(count));
assert.ok(smallest >= 3, String(smallest));
assert.ok(MIN_HOLD < HOLD && CHARGE_AIR > AIR);
assert.ok(straight < count * 0.1, String(straight));
console.log(`DUO_PASS ${count} grown courses, smallest gap beside gold ${smallest} slots, straight joins into the last ring ${straight}, finish ${course.notes} thorns ${course.length.toFixed(1)} s`);
