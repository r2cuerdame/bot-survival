import assert from 'node:assert/strict';
import { Game, RULE } from '../js/core.js';

const DT = 1 / 120;
const go = (g, sec) => { for (let i = 0; i < Math.round(sec / DT); i++) g.step(DT); return g; };
const bare = () => { const g = new Game(1); g.birds = []; g.wait = 1e9; return g; };
const seat = (g, kind, x) => { const b = g.make(kind, x); b.sat = true; b.age = 1; b.stay = 1e9; g.birds.push(b); return b; };

let g = bare();
seat(g, 'crow', 180);
g.pluck(80);
go(g, 3);
assert.equal(g.launched, 0, '물결 하나로는 안 날아간다');
g.pluck(100); g.pluck(260);
go(g, 1);
assert.equal(g.launched, 1, '두 물결이 만난 자리에서 날아간다');

g = bare();
seat(g, 'crow', 180);
g.pluck(100); go(g, 0.2); g.pluck(260 - 0.2 * RULE.speed);
const at = g.meets[0].x;
assert.ok(Math.abs(at - 180) < 1.5, `늦게 튕긴 만큼 가까이 누르면 같은 자리 ${at}`);

g = bare();
seat(g, 'tit', 180);
g.pluck(100); g.pluck(260); go(g, 1);
assert.equal(g.hearts, RULE.hearts - 1);
assert.equal(g.events.filter((e) => e.name === 'oops').length, 1);

g = bare();
seat(g, 'big', 180);
g.pluck(100); g.pluck(260); go(g, 1);
assert.equal(g.launched, 0);
g.pluck(100); g.pluck(260); go(g, 1);
assert.equal(g.launched, 1, '큰 까마귀는 두 번');

g = bare();
seat(g, 'crow', 180);
assert.equal(g.pluck(190), false, '까마귀 바로 밑은 쪼인다');
assert.equal(g.pulses.length, 0);

g = bare();
seat(g, 'crow', 170); seat(g, 'crow', 192);
g.pluck(101); g.pluck(261); go(g, 1);
assert.equal(g.launched, 2);
assert.equal(g.doubles, 1);

g = bare();
g.pluck(100); g.pluck(100); go(g, 3);
assert.ok(!g.events.some((e) => e.name === 'meet'), '같은 자리 두 번은 만나지 않는다');
assert.equal(g.pulses.length, 0);

for (let seed = 0; seed < 300; seed++) {
  const n = new Game(seed);
  let guard = 0;
  while (n.state === 'play' && guard++ < 120 * 120) {
    const c = n.crows.find((b) => b.sat);
    if (c && guard % 90 === 0 && !n.meets.length) { n.pluck(c.x - 40); n.pluck(c.x + 40); }
    n.step(DT);
    assert.ok(n.hearts >= 0 && n.crows.length <= 3 && n.birds.every((b) => b.x > 0 && b.x < RULE.wire));
  }
  assert.notEqual(n.state, 'play', `시드 ${seed}가 안 끝남`);
  if (n.state === 'clear') assert.equal(n.launched + n.stolen.length, RULE.total);
}
let left = 0;
for (let seed = 0; seed < 100; seed++) {
  const n = new Game(seed);
  while (n.state === 'play' && n.time < 120) {
    const before = n.birds.filter((b) => b.kind === 'tit'), hearts = n.hearts;
    n.step(DT);
    const gone = before.filter((b) => !n.birds.includes(b)).length, events = n.events.splice(0), count = (name) => events.filter((e) => e.name === name).length;
    assert.equal(gone, count('leave') + count('oops'), '자는 새가 빠질 때마다 알림이 정확히 한 번');
    assert.equal(hearts - n.hearts, count('oops') + count('steal'), '비켜 주는 새는 하트를 줄이지 않는다');
    left += count('leave');
    const c = n.crows.find((b) => b.sat && b.age > 0.9);
    if (c && !n.meets.length) { n.pluck(c.x - 34); n.pluck(c.x + 34); n.events.length = 0; }
  }
}
assert.ok(left > 50);
console.log('CORE_PASS');
