import assert from 'node:assert/strict';
import { Match, TOTAL, COLS, KINDS, lineThrough } from '../js/core.js';

const make = (cols0, cols1 = []) => {
  const m = new Match(1);
  let id = 1;
  const fill = (cols) => Array.from({ length: COLS }, (_, c) => [...(cols[c] || '')].map((k) => ({ id: id++, k: +k, hard: 0, grp: null, locked: false })));
  m.sides = [fill(cols0), fill(cols1)];
  return m;
};
const run = (m, s) => { for (let i = 0; i < s * 60; i++) m.step(1 / 60); };
const types = (m) => m.drain().map((e) => e.type);
let n = 0;
const ok = (name, f) => { f(); n++; console.log('ok', name); };

ok('시작은 25 대 26, 이미 맞은 줄 없음', () => {
  for (let s = 1; s < 200; s++) {
    const m = new Match(s);
    assert.deepEqual([m.count(0), m.count(1)], [25, 26]);
    m.sides.forEach((cols) => cols.forEach((col, c) => col.forEach((_, r) => assert(!lineThrough(cols, c, r)))));
  }
});
ok('셋을 붙이면 불이 붙고 날아가 상대 쪽에 떨어짐', () => {
  const m = make(['0', '0', '1', '0'], ['1']);
  const id = m.sides[0][3][0].id;
  assert(m.move(0, id, -1, 0));
  assert(types(m).includes('light'));
  run(m, 6);
  assert.equal(m.count(0), 1);
  assert.equal(m.count(1), 4);
  assert.equal(m.thrown[0][KINDS[0]], 3);
});
ok('불이 붙은 동안 더 붙이면 무거워짐', () => {
  const m = make(['0', '0', '1', '0', '0'], ['1']);
  m.move(0, m.sides[0][3][0].id, -1, 0);
  assert.equal(m.groups[0].items.length, 3);
  const before = m.groups[0].left;
  m.move(0, m.sides[0][4][0].id, -1, 0);
  assert.equal(m.groups[0].items.length, 4);
  assert(m.groups[0].left > before);
});
ok('무거운 쪽이 밀고 가고 두 덩어리가 함께 떨어짐', () => {
  const m = make([], []);
  const item = (i) => ({ id: 900 + i, k: 0, hard: 0, grp: null, locked: false });
  const ball = (id, y, w, c) => ({ id, items: Array.from({ length: c }, (_, i) => item(id * 20 + i)), x: 3, y, w, age: 0, stall: 0, lastDir: Math.sign(w[1] - w[0]), sealed: false });
  m.balls = [ball(1, 1.5, [5, 0], 5), ball(2, -1.5, [0, 3], 3)];
  run(m, 6);
  assert.equal(m.count(1), 8);
  assert.equal(m.count(0), 0);
});
ok('굳은 짐은 못 옮기고 1.5초 뒤 풀림', () => {
  const m = make(['0'], []);
  const it = m.sides[0][0][0];
  it.hard = 1.5; it.locked = true;
  assert(!m.move(0, it.id, 1, 0));
  run(m, 1.6);
  assert(m.move(0, it.id, 1, 0));
});
ok('넘친 뒤 6초 안에 덜어 내면 살고, 못 하면 짐', () => {
  const full = Array(7).fill('010101');
  full[0] = '0101010';
  const m = make(full, []);
  run(m, 5.8);
  assert(!m.over && m.spill[0] > 5);
  run(m, 0.4);
  assert.equal(m.over.loser, 0);
  const s = make(full, []);
  run(s, 3);
  s.sides[0][0].pop();
  run(s, 0.1);
  assert.equal(s.spill[0], 0);
  assert(types(s).includes('relief'));
});
ok('넘칠 때 던지면 무게 두 배', () => {
  const m = make([], []);
  assert.equal(m.force(0, 4), 4);
  m.spill[0] = 1;
  assert.equal(m.force(0, 4), 8);
});
ok('75초에 하늘이 닫히면 짐이 많은 쪽이 짐, 총 51개 유지', () => {
  const m = new Match(3);
  run(m, 76);
  assert.equal(m.over.loser, 1);
  assert.equal(m.total(), TOTAL);
});
console.log(`CORE_PASS ${n}`);
