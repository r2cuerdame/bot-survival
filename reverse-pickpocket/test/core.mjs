import assert from 'node:assert/strict';
import { Game, ITEMS, RULE } from '../js/core.js';

const DT = 1 / 120;
const quiet = () => { const g = new Game(1); g.left = 1e9; return g; };
const go = (g, sec, held) => { for (let i = 0; i < Math.round(sec / DT); i++) g.step(DT, held); return g; };

let g = quiet();
go(g, RULE.reach + ITEMS[0].need + 0.05, true);
assert.equal(g.index, 1);
go(g, 5, true);
assert.equal(g.index, 1, '넣은 뒤에는 손을 뺐다가 다시 넣어야 한다');
go(g, RULE.retreat + 0.02, false);
go(g, RULE.reach + 0.3, true);
assert.ok(g.fill > 0.3);
go(g, RULE.retreat + 0.02, false);
assert.equal(g.fill, 0, '덜 넣고 빼면 처음부터');
assert.equal(g.slips, 1);

g = quiet();
go(g, 0.2, true);
g.mode = 'look';
g.step(DT, true);
assert.equal(g.state, 'caught');

g = quiet();
g.mode = 'look';
go(g, 1, false);
assert.equal(g.state, 'play');

g = quiet();
go(g, RULE.limit + 0.1, false);
assert.equal(g.state, 'late');

g = quiet();
for (let i = 0; i < ITEMS.length; i++) { go(g, RULE.reach + ITEMS[i].need + 0.05, true); go(g, 0.25, false); }
assert.equal(g.state, 'clear');
assert.ok(ITEMS.every((item, i) => !i || (item.need > ITEMS[i - 1].need && item.won > ITEMS[i - 1].won)));

for (let seed = 0; seed < 400; seed++) {
  const n = new Game(seed), seen = [];
  while (n.state === 'play') { n.step(DT, n.time < 1); for (const e of n.events.splice(0)) seen.push(e); }
  seen.forEach((e, i) => {
    if (e === 'look') assert.deepEqual(seen.slice(i - 2, i), ['lift', 'nose'], '돌아보기 전에는 늘 코가 먼저 보인다');
    if (e === 'feint') assert.equal(seen[i - 1], 'lift');
  });
}
console.log('CORE_PASS');
