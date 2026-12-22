import { createSim, step, penetration, targetPenetration } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { STEP } from '../js/table.js';
import { HOURS } from '../js/clock-hand.js';

const LIMIT = 15;
const cases = [];
for (const side of [-1, 1]) for (let level = 0; level < HOURS; level++) if (level || side > 0) cases.push(['S3', 1, (st) => Object.assign(st.table, { side: level ? side : 0, level, phi: (side * level * Math.PI) / HOURS })]);
for (const phase of [1, 2, 3]) for (const beat of [0, 0.7, 1.4, 2.1]) cases.push(['S4', phase, () => {}, beat]);
const fails = [];
let drops = 0, longest = 0;
for (const [state, phase, setup, beat = 0] of cases) {
  for (let x = 120; x <= 420; x += 12) {
    for (let y = 80; y <= 350; y += 12) {
      const sim = createSim({ set: 1 }), st = attachStage(sim, 1);
      sim.ball.mode = 'drained';
      sim.respawnAt = 1e9;
      jumpTo(sim, state, phase);
      if (state === 'S4') while (st.boss.mode !== 'fight') step(sim);
      else while (st.table.z < 1) step(sim);
      setup(st);
      for (let t = 0; t < beat + 0.05; t += STEP) step(sim);
      const b = Object.assign(sim.ball, { mode: 'field', x, y, vx: 0, vy: 0, gatePassed: true, angPrev: null });
      if (targetPenetration(sim, b) > 0 || Math.hypot(x - 270, y - 268) > 235) continue;
      drops++;
      const t0 = sim.t;
      while (b.y < 400 && b.mode === 'field' && sim.t - t0 < LIMIT) {
        step(sim);
        const pen = Math.max(penetration(b, sim.bumpers), targetPenetration(sim, b));
        if (pen > 0.5) {
          fails.push({ kind: 'pinch', state, phase, x, y, pen: +pen.toFixed(2) });
          break;
        }
      }
      longest = Math.max(longest, sim.t - t0);
      if (sim.t - t0 >= LIMIT) fails.push({ kind: 'trapped', state, phase, level: st.table.level, x, y, at: [+b.x.toFixed(1), +b.y.toFixed(1)] });
    }
  }
}
console.log(JSON.stringify({ cases: cases.length, drops, longest: +longest.toFixed(2), fails: fails.length, sample: fails.slice(0, 6) }));
console.log(fails.length ? 'SETTLE_FAIL' : 'SETTLE_PASS');
process.exit(fails.length ? 1 : 0);
