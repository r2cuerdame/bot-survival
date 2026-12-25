import { Game, STEP, D } from '../js/core.js';
import { rng } from '../js/core.js';
const N = +(process.argv[2] || 200), NIGHTS = +(process.argv[3] || 1);
const BOTS = {
  still: null,
  one: { want: () => 1, wait: 0 },
  three: { want: () => 3, wait: 1.2 },
  six: { want: () => 6, wait: 2.2 },
  full: { want: (g) => g.cap, wait: 3.2 },
  greedy: { want: (g) => g.cap, wait: 99 },
  smart: { want: (g) => g.cap, wait: 2.4, alarm: true },
  blind: { want: (g) => g.cap, wait: 1.6, noDodge: true },
  novice: { want: (g) => Math.min(g.cap, 6), wait: 2.6, speed: 0.75, lag: 0.2, miss: 0.55 },
  human: { want: (g) => g.cap, wait: 2.8, speed: 1, lag: 0.12, miss: 0.25 },
  mash: { mash: true },
};
const run = (name, seed) => {
  const b = BOTS[name], g = new Game(seed), r = rng(seed ^ 0x5bd1e995);
  let su = 0, sv = -0.1, held = 0, off = 0, think = 0, tu = 0, tv = -0.1, flee = null, t = 0;
  while (g.state !== 'over' && t < 400) {
    g.events.length = 0;
    if (g.state === 'clear') { if (g.night >= NIGHTS) break; g.begin(g.night + 1); g.nextAt = g.time + 1.6; }
    if (b) {
      if (b.mash) { if ((t * 8 | 0) % 2) g.press(); else g.release(); tu = Math.sin(t * 2.3) * 0.3; tv = Math.sin(t * 1.7) * 0.3; } else {
        if ((think -= STEP) <= 0) {
          think = 0.13 + r() * 0.08 + (b.lag || 0);
          const list = g.lockable().filter((e) => e.locks < e.hp && e.z > 3 && e.z < 46);
          let best = null, near = 9;
          for (const e of list) { const w = e.z + D, d = Math.hypot(e.x / w - su, e.y / w - sv); if (d < near && Math.abs(e.x / w) < 0.35) { near = d; best = e; } }
          if (best && g.locks.length < g.cap) { const w = best.z + D; tu = best.x / w + (r() - 0.5) * 0.05; tv = best.y / w + (r() - 0.5) * 0.05; }
          const door = !b.noDodge && g.gates.find((o) => o.z > 0 && o.z < 13 && (o.x > 0) === (seed % 2 > 0));
          if (door) { tu = door.x / (D * 0.92); tv = -0.05; }
          flee = null;
          if (!b.noDodge) for (const s of g.shots) if (s.z > 0 && s.t > 0.25 && s.long - s.t < 0.55 && Math.hypot(s.tx - g.x, s.ty - g.y) < 0.75 && r() >= (b.miss || 0)) flee = s;
          const rush = g.boss?.mode === 'rush' && g.boss.w > 0.2 && g.boss.w < 2 || g.enemies.some((e) => e.rush && e.t > e.rush + 0.75);
          if (flee || rush && !b.noDodge) { const s = flee || { tx: g.boss?.tx ?? g.x }; tu = g.x + (s.tx > 0 || s.tx === g.x && g.x > 0 ? -1.5 : 1.5); tu /= D * 0.92; }
        }
        if (off > 0) off -= STEP; else {
          if (!g.held) { g.press(); held = 0; }
          held += STEP;
          const n = g.locks.length;
          if (n && (n >= b.want(g) || held > b.wait && b.wait || b.alarm && flee && flee.long - flee.t < 0.2 && g.rollWait <= 0)) { g.release(); off = 0.12; }
        }
      }
      const du = tu - su, dv = tv - sv, d = Math.hypot(du, dv) || 1, m = Math.min(d, (b.speed || 1.5) * STEP);
      su += du / d * m; sv += dv / d * m;
      g.aim(su, sv);
    }
    g.step(STEP);
    t += STEP;
  }
  return g;
};
const pct = (a, p) => a[Math.min(a.length - 1, (a.length * p) | 0)];
for (const name of Object.keys(BOTS)) {
  const only = process.argv[4]?.split(','); if (only && !only.includes(name)) continue;
  const all = Array.from({ length: N }, (_, i) => run(name, 1000 + i * 77));
  const s = all.map((g) => g.score).sort((a, b) => a - b), avg = (f) => (all.reduce((a, g) => a + f(g), 0) / N).toFixed(1);
  console.log(name.padEnd(7), 'clear', (all.filter((g) => g.state === 'clear').length / N * 100).toFixed(0) + '%', 'score', pct(s, 0.1), pct(s, 0.5), pct(s, 0.9), 'time', avg((g) => g.time), 'hits', avg((g) => g.hits), 'nines', avg((g) => g.nines), 'volleys', avg((g) => g.volleys), 'boss', (all.filter((g) => g.boss).length / N * 100).toFixed(0) + '%');
}
