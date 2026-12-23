import { STAGES } from '../js/stages.js';
import { createSim } from '../js/sim.js';
for (const st of STAGES) {
  const sim = createSim(st);
  for (let t = 0; t < 60; t++) { sim.step(0.1); if (t % 6 === 0) console.log(sim.s.time.toFixed(1), sim.s.x.toFixed(2), sim.s.y.toFixed(2), sim.s.on, sim.s.edge, sim.s.goal, sim.s.done); }
  for (let x = -2; x <= 2; x += 0.25) console.log(x, st.toys.map((_, i) => sim.topAt(1 + st.shelves.length + i, x, sim.s.lx, sim.s.lz).toFixed(2)).join(' '));
}
