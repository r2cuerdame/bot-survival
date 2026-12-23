import { STAGES } from '../js/stages.js';
import { createSim, LAMP } from '../js/sim.js';

export function hand(index, s) {
  const near = LAMP.near;
  const toy = 1 + STAGES[index].shelves.length;
  if (index === 0) {
    if (s.goal === 0) return s.on === toy && Math.abs(s.x - 0.1) < 0.06 ? [s.lx, near] : [1, 4.6];
    return [0.2, near];
  }
  if (index === 1) {
    if (s.goal === 0) {
      if (s.on !== toy) return s.x < -1.2 ? [-0.4, 4.5] : [s.lx, s.lz];
      return s.y < 0.9 && s.lz > 4.3 ? [-0.1, 4.5] : [0.35, near];
    }
    return s.on === toy + 1 ? [s.lx, s.lz] : [-0.1, near];
  }
  if (s.goal === 0) {
    if (s.on === 0) return s.x < 0.5 ? [1.6, 4.6] : [-1.7, 4.6];
    if (s.on === toy && s.lz > 4.05 && s.y < 0.98) return [-1.7, 4.6];
    if (s.on === toy) return [-1.05, near];
    return [s.lx, s.lz];
  }
  if (s.on === 2) return s.y < 1.64 && s.lz > near ? [-1.05, near] : [-1.05, 4.6];
  if (s.on === 0) return s.x < 0.5 ? [1.6, 4.6] : [-1.7, 4.6];
  if (s.on === 1 && s.lz < 4.4 && s.lx < 1) return [s.lx, 4.6];
  if (s.on === 1 && s.lx < 1.6) return [1.65, 4.6];
  return s.on === toy + 1 ? [1.25, near] : [1.4, near];
}

if (process.argv[1].endsWith('hand.mjs')) STAGES.forEach((stage, i) => {
  const sim = createSim(stage);
  while (!sim.s.done && sim.s.time < 20) {
    const [x, z] = hand(i, sim.s);
    const d = [x - sim.s.lx, z - sim.s.lz];
    const v = Math.min(1, 0.05 / Math.max(1e-6, Math.hypot(...d)));
    sim.step(0.05, sim.s.lx + d[0] * v, sim.s.lz + d[1] * v);
    if (process.argv[2] && Math.round(sim.s.time * 20) % 20 === 0) console.log(sim.s.time.toFixed(1), sim.s.on, sim.s.x.toFixed(2), sim.s.y.toFixed(2), sim.s.lx.toFixed(2), sim.s.lz.toFixed(2), sim.s.goal);
  }
  console.log('stage', i + 1, sim.s.done ? 'clear' : 'STUCK', sim.s.time.toFixed(1));
});
