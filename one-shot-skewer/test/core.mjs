import assert from 'node:assert/strict';
import { CAT, Game, LEEK, MEAT, RULE } from '../js/core.js';

const still = (kinds, money = 0) => {
  const g = new Game(3);
  g.money = money;
  g.lanes.forEach((lane, i) => { lane.speed = 0; lane.gap = 1e9; lane.items = kinds[i] ? [{ id: i, kind: kinds[i], x: 180 }] : []; });
  return g;
};
const shoot = (g, x = 180) => { assert.equal(g.fire(x), true); const seen = []; for (let i = 0; i < 60; i++) { g.step(1 / 120); seen.push(...g.events.splice(0)); } return seen.map((e) => e.name); };
const M = MEAT, L = LEEK;

for (const [kinds, n] of [[[M, L, M, L, M], 5], [[L, null, M, L, null], 3], [[M, null, null, null, L], 2]]) {
  const g = still(kinds), seen = shoot(g);
  assert.equal(g.money, RULE.price[n]); assert.equal(g.best, n); assert.equal(g.hearts, 3);
  assert.equal(seen.filter((k) => k === 'stab').length, n); assert.equal(seen.filter((k) => k === 'sell').length, 1);
}
{ const g = still([M, null, M, L, M]); assert.ok(shoot(g).includes('snap')); assert.equal(g.hearts, 2); assert.equal(g.money, 0); assert.equal(g.lanes[3].items.length, 1); }
{ const g = still([M, L, CAT, L, M]); assert.ok(shoot(g).includes('cat')); assert.equal(g.hearts, 2); assert.equal(g.money, 0); }
{ const g = still([M]); assert.ok(shoot(g).includes('miss')); assert.equal(g.hearts, 3); assert.equal(g.money, 0); }
{ const g = still([M, L, M, L, M], RULE.goal - 8000); shoot(g); assert.equal(g.state, 'clear'); }
{ const g = still([M, M]); g.fire(180); assert.equal(g.fire(180), false); g.hearts = 1; for (let i = 0; i < 30; i++) g.step(1 / 120); assert.equal(g.state, 'over'); }
{ const g = still([]); g.time = 0.05; g.fire(180); for (let i = 0; i < 60; i++) g.step(1 / 120); assert.equal(g.state, 'over'); assert.equal(g.fire(180), false); }

let good = 0;
for (let seed = 1; seed <= 300; seed++) {
  const g = new Game(seed), again = new Game(seed);
  let three = 0, looks = 0;
  for (let i = 0; i < 60 * 120 + 5; i++) {
    if (i === 2400) g.money = again.money = RULE.goal * 0.8;
    g.step(1 / 120); again.step(1 / 120);
    if (i % 60 === 0) { looks += 1; if (g.spot().n >= 3) three += 1; }
    if (i % 600 === 0) for (const lane of g.lanes) { const xs = lane.items.map((o) => o.x).sort((a, b) => a - b); for (let k = 1; k < xs.length; k++) assert.ok(xs[k] - xs[k - 1] > RULE.near - 2, `${seed} overlap`); assert.ok(lane.items.length >= 3); }
  }
  assert.equal(g.state, 'over');
  assert.deepEqual(g.lanes, again.lanes);
  assert.ok(three / looks > 0.7, `${seed} ${three}/${looks}`);
  good += three / looks;
}
for (let seed = 1; seed <= 200; seed++) {
  const g = new Game(seed);
  for (let i = 0; i < 200; i++) g.step(1 / 120);
  const { n, x } = g.spot(0, 1);
  if (!n) continue;
  g.fire(x); while (g.shot) g.step(1 / 120);
  assert.equal(g.best, n, `peek ${seed}`);
}
console.log('CORE_PASS', `세 개 이상 꿸 자리가 있는 시간 ${(good / 3).toFixed(0)}%`);
