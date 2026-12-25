import assert from 'node:assert/strict';
import { Game, RULE } from '../js/core.js';
import { play, watcher } from './bots.mjs';

const at = (light) => { const g = new Game(3); g.cats[0].phase = Math.acos(1 - 2 * light) / (Math.PI * 2); return g; };
let g = at(1);
g.grab(); g.pull(90, 1500); g.release();
assert.ok(g.cats[0].slid < 5 && g.cats[0].gone > 85);
assert.equal(g.clean, 1);
g = at(1);
g.grab(); g.pull(90, 100);
assert.ok(g.cats[0].slid > 85);
g = at(0);
g.grab(); g.pull(90, 1500);
assert.ok(g.cats[0].slid > 85);
g = at(1);
g.grab(); assert.equal(g.pull(500, 1500), RULE.reach); assert.equal(g.pull(50, 1500), 0);
g = at(1);
assert.equal(g.pull(50, 1500), 0);
g.grab(); assert.equal(g.pull(-50, 1500), 0);
g = at(0);
while (g.state === 'play') { g.grab(); g.pull(95, 1500); g.release(); }
assert.equal(g.why, 'fall');
g = new Game(5);
while (g.state === 'play') g.step(1 / 60);
assert.equal(g.why, 'cold');
const a = play(watcher(), 11), b = play(watcher(), 11);
assert.deepEqual([a.time, a.night, a.tugs], [b.time, b.night, b.tugs]);
for (let i = 0; i < 300; i++) { const q = play(watcher({ err: 0.02 }), i); assert.ok(['over', 'clear'].includes(q.state) && q.time < 130); }
console.log('CORE_PASS');
