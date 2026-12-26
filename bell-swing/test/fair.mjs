import assert from 'node:assert/strict';
const { Game, W, TOP, BOT, rng, reach, runway } = await import(process.argv[2] || '../js/core.js');
const N = 400, r = rng(77), span = (a, b) => a + r() * (b - a), out = {};
const quiet = (act) => { const g = new Game(5, act); g.owed = 0; g.wantPick = false; g.state = 'play'; g.nextWave = 1e9; g.props.length = 0; g.bell.x = 0; return g; };
const put = (g, x, y) => Object.assign(g.hero, { x, y, tx: x, ty: y, inv: 0 });
const edge = (R) => R * 0.97, lit = reach ? (e) => [reach(e) / 0.93 * 0.95, runway(e)] : (e) => [e.r * 1.05 * 0.95, 9];
const tally = (name, seen, safe, hit) => { const t = out[name] ||= { outside: 0, outsideHit: 0, inside: 0, insideMiss: 0 }; if (seen === 'out') { t.outside++; t.outsideHit += hit; } else if (safe) { t.inside++; t.insideMiss += !hit; } };
for (let i = 0; i < N; i++) {
  const g = quiet(i % 3), x = span(-3.7, 3.7), y = span(TOP + 1, BOT - 1), a = r() * 7, d = span(1.1, 1.75), s = { x, y, r: 1.45, t: 0, w: 1 };
  g.slams.push(s); const hx = x + Math.cos(a) * d, hy = y + Math.sin(a) * d; if (Math.abs(hx) > W - 0.4 || hy < TOP + 0.9 || hy > BOT - 0.5) continue;
  put(g, hx, hy); for (let k = 0; k < 130; k++) g.step(); tally('slam', d > edge(1.45) ? 'out' : 'in', d < 1.35, g.hero.hp < 5);
}
for (const [name, act, n] of [['ram', 1], ['monday', 1, 1], ['overtime', 2, 2]]) for (let i = 0; i < N * 3; i++) {
  const g = quiet(act); let e;
  put(g, span(-4, 4), span(-6, 6.7));
  if (n === undefined) e = g.spawn('ram', span(-3.9, 3.9), span(-6.9, 5), { st: 'walk', cd: 0 });
  else { g.callBoss(); e = Object.assign(g.boss, { x: span(-3.3, 3.3), y: span(-6.4, 5), st: 'walk', cd: 0, call: 1e9, turn: 2 }); }
  if (Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 2.4) continue;
  g.step(); if (e.st !== 'aim') continue;
  const [half, len] = lit(e), c = Math.cos(e.a), s = Math.sin(e.a), along = span(e.r + 0.5, 14), side = (r() < 0.5 ? -1 : 1) * span(0, half + 0.5), hx = e.x + c * along - s * side, hy = e.y + s * along + c * side;
  if (Math.abs(hx) > W - 0.4 || hy < TOP + 0.9 || hy > BOT - 0.5) continue;
  put(g, hx, hy); let hit = false;
  for (let k = 0; k < 400 && (e.st === 'aim' || e.st === 'charge'); k++) { const was = e.st; g.step(); for (const v of g.events) if (v.k === 'ouch' && v.by === (n === undefined ? 'ram' : 'boss')) hit = true; g.events.length = 0; if (was === 'charge' && e.st === 'aim') break; }
  tally(name, Math.abs(side) > half || along > len ? 'out' : 'in', Math.abs(side) < e.r + 0.2 && along < len - e.r - 0.3, hit);
}
console.table(out);
for (const [k, t] of Object.entries(out)) { assert.ok(t.outside > 20 && t.inside > 20, k + ' samples'); assert.equal(t.outsideHit, 0, k + ' hits outside the red mark'); assert.equal(t.insideMiss, 0, k + ' misses inside the red mark'); }
console.log('FAIR_PASS');
