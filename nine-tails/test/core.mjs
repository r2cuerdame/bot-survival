import assert from 'node:assert/strict';
import { Game, GIFTS, STEP, D } from '../js/core.js';
const run = (g, s, each) => { for (let i = 0; i < s / STEP; i++) { each?.(g, i); g.step(STEP); } return g; };
const put = (g, n, z = 24, hp = 1) => { g.nextAt = 1e9; for (let i = 0; i < n; i++) g.enemies.push({ id: 900 + i, kind: 'lantern', hp, full: hp, r: 1.35, x: (i - (n - 1) / 2) * 1.8, y: 2, z, t: 0, path: () => [(i - (n - 1) / 2) * 1.8, 2, z], life: 99, locks: 0, flash: 0, fire: [], fan: 1 }); };
const sweep = (g, s = 1.6) => run(g, s, (q, i) => q.aim(-0.33 + 0.66 * (i * STEP / s), 2 / 31));

let g = new Game(1); put(g, 9); g.press(); sweep(g);
assert.equal(g.locks.length, 9); g.shots.push({ x: 0, y: 9, z: 30, sx: 0, sy: 9, sz: 30, tx: 2, ty: 3, t: 0, long: 9 });
g.release(); assert.equal(g.shots.length, 0); assert.equal(g.nines, 1); assert.equal(g.chain, 2);
run(g, 3); assert.equal(g.kills, 9); assert.equal(g.score, Math.round(150 * 1.5) + 9 * 100 * 9 * 1.5 * 2); assert.equal(g.enemies.length, 0);

g = new Game(1); g.tails = 5;
for (let i = 0; i < 4; i++) { g.enemies.length = 0; put(g, 9); g.press(); sweep(g); assert.equal(g.locks.length, 5); g.release(); assert.equal(g.tails, i < 3 ? 5 : 6); run(g, 1.4); }

g = new Game(1); g.nextAt = 1e9; run(g, 0.5);
for (let i = 0; i < 5; i++) { g.safe = 0; assert.equal(g.hurt(), true); assert.equal(g.hurt(), false); }
assert.equal(g.tails, 0); assert.equal(g.state, 'over');

g = new Game(1); g.nextAt = 1e9; run(g, 0.5); g.press(); g.release(); assert.ok(g.safe > 0.3); g.safe = 0; g.press(); g.release(); assert.equal(g.safe, 0);

for (const dodge of [false, true]) {
  g = new Game(1); g.nextAt = 1e9; run(g, 0.5); g.shoot({ x: 3, y: 2, z: 24 });
  if (dodge) g.aim(0.3, -0.12); run(g, 3); assert.equal(g.hits, dodge ? 0 : 1);
}

g = new Game(1); put(g, 3); g.press(); sweep(g); assert.equal(g.locks.length, 3); g.safe = 0; g.hurt(); assert.equal(g.locks.length, 0); assert.ok(g.enemies.every((e) => e.locks === 0));

const trace = (seed) => { const q = new Game(seed); q.hurt = () => false; let s = ''; run(q, 40, (k, i) => { if (i % 60 === 0) { k.release(); k.press(); k.aim(Math.sin(i) * 0.3, Math.cos(i) * 0.3); s += k.score + ',' + k.enemies.length + ';'; } }); return s; };
assert.equal(trace(7), trace(7)); assert.notEqual(trace(7), trace(8));

g = new Game(1); g.nextAt = 1e9; g.summon(); g.hurt = () => false; run(g, 40, (q) => q.boss.parts.forEach((p) => assert.ok(Number.isFinite(p.x + p.y + p.z))));
assert.ok(g.boss.rushes >= 1); g.boss.hp = 0.1; g.land({ l: { e: g.boss.parts[2] }, volley: { n: 3, left: 1 }, k: 0 }); run(g, 5); assert.equal(g.state, 'clear');
for (const [from, to] of [[0, 0.33], [0, -0.33], [0.3, -0.33], [-0.3, 0.33]]) for (const late of [0.2, 0.4, 0.6, 0.8, null]) {
  g = new Game(1); g.nextAt = 1e9; g.summon(); g.aim(from, -0.12);
  const calm = (q) => { q.shots.length = 0; };
  while (g.boss.mode !== 'warn') run(g, STEP, calm);
  assert.equal(g.hits, 0);
  if (late !== null) { run(g, late, calm); g.aim(to, -0.12); }
  while (g.boss.mode !== 'enter') run(g, STEP, calm);
  assert.equal(g.hits, late === null ? 1 : 0, `rush from ${from} to ${to} late ${late}`);
}
void D;
g = new Game(3); g.nextAt = 1e9; g.offer(); const [a, b] = g.gates; assert.notEqual(a.gift, b.gift); g.aim(b.x / (D * 0.92), -0.1); run(g, 6); assert.deepEqual(g.gifts, [b.gift]); assert.equal(g.gates.length, 0);
g = new Game(3); g.nextAt = 1e9; g.offer(); g.aim(0.33, 0.5); run(g, 6); assert.deepEqual(g.gifts, []);
g = new Game(3); g.gifts = Object.keys(GIFTS).filter((k) => k !== 'heal'); g.tails = 4; g.offer(); assert.ok(g.gates.every((o) => o.gift === 'heal')); g.accept('heal'); assert.equal(g.tails, 7);
g = new Game(1); put(g, 9); g.gifts = ['spread']; g.press(); run(g, 0.7, (q, i) => q.aim(-0.33 + 0.66 * (i * STEP / 1.6), 2 / 31)); const n = g.locks.length; assert.ok(n >= 2 && n < 8); g.release(); run(g, 2); assert.ok(g.kills > n);
console.log('CORE_PASS');
