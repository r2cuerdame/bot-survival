import { createSim, step, penetration, targetPenetration } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { STEP } from '../js/table.js';
import { HOURS } from '../js/clock-hand.js';
import { TOWER } from '../js/tower.js';

const [PART, PARTS] = (process.argv[2] || '0/1').split('/').map(Number);
const LIMIT = 15, GRID = +(process.argv[3] || 24);
const cases = [];
for (let level = 0; level < HOURS; level++) cases.push(['S3', 1, (st) => Object.assign(st.table, { side: level ? 1 : 0, level, phi: (level * Math.PI) / HOURS })]);
for (const phase of [1, 2, 3]) for (const beat of [0, 0.7, 1.4, 2.1]) cases.push(['S4', phase, () => {}, beat]);
const inside = (x, y) => TOWER.roof.slice(1).every(([bx, by], i) => {
  const [ax, ay] = TOWER.roof[i];
  return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0;
});
const scalars = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v === null || typeof v !== 'object' && typeof v !== 'function'));
const fails = [];
let drops = 0, longest = 0;
cases.forEach(([state, phase, setup, beat = 0], n) => {
  if (n % PARTS !== PART) return;
  const sim = createSim({ set: 1 }), st = attachStage(sim, 1);
  sim.ball.mode = 'drained';
  sim.respawnAt = 1e9;
  jumpTo(sim, state, phase);
  if (state === 'S4') while (st.boss.mode !== 'fight' || sim.movers.floor.open < 1) step(sim);
  else while (st.table.z < 1) step(sim);
  setup(st);
  for (let t = 0; t < beat + 0.05; t += STEP) step(sim);
  const kept = [sim, st, st.table, st.boss, sim.movers.car, sim.movers.floor, sim.movers.wheel].map((o) => [o, scalars(o)]);
  const ball = { ...sim.ball };
  for (let x = 40; x <= 505; x += GRID) {
    for (let y = 50; y <= 400; y += GRID) {
      if (!inside(x, y)) continue;
      for (const [o, v] of kept) Object.assign(o, v);
      sim.events.length = 0;
      sim.ball = { ...ball };
      step(sim);
      const b = Object.assign(sim.ball, { mode: 'field', x, y, vx: 0, vy: 0, gatePassed: true, angPrev: null, linePrev: undefined });
      if (targetPenetration(sim, b) > 0 || penetration(sim, b) > 0) continue;
      drops++;
      const t0 = sim.t, hour = st.table.level;
      while (b.y < 600 && b.mode === 'field' && st.table.level === hour && sim.t - t0 < LIMIT) {
        step(sim);
        const pen = Math.max(penetration(sim, b), targetPenetration(sim, b));
        if (pen > 0.5) {
          fails.push({ kind: 'pinch', state, phase, x, y, pen: +pen.toFixed(2), at: [+b.x.toFixed(1), +b.y.toFixed(1)] });
          break;
        }
      }
      longest = Math.max(longest, sim.t - t0);
      if (sim.t - t0 >= LIMIT) fails.push({ kind: 'trapped', state, phase, level: st.table.level, x, y, at: [+b.x.toFixed(1), +b.y.toFixed(1)], v: [+b.vx.toFixed(0), +b.vy.toFixed(0)] });
    }
  }
});
console.log(JSON.stringify({ cases: cases.length, drops, longest: +longest.toFixed(2), fails: fails.length, sample: fails.slice(0, 4) }));
console.log(fails.length ? 'SETTLE_FAIL' : 'SETTLE_PASS');
process.exit(fails.length ? 1 : 0);
