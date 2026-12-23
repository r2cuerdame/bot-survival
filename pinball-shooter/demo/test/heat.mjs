import { createSim, step, setInput } from '../js/physics.js';
import { attachStage } from '../js/stage.js';
import { STEP } from '../js/table.js';
import { makePlayer, rng } from './player.mjs';

const [set, first, count] = process.argv.slice(2).map(Number);
const LAG = 0.04, LIMIT = 900, EVERY = 8, CELL = 12;

for (let seed = first; seed < first + count; seed++) {
  const sim = createSim(), st = attachStage(sim, set), queue = [], heat = {}, zone = { top: 0, left: 0, middle: 0, right: 0, low: 0 };
  const play = makePlayer(rng(seed), (s, k, down) => queue.push([s.t + LAG, k, down]));
  let field = 0, onLift = 0;
  for (let i = 0; i < LIMIT / STEP && !st.trans.clears; i++) {
    play(sim);
    while (queue.length && queue[0][0] <= sim.t) setInput(sim, ...queue.shift().slice(1));
    step(sim);
    const b = sim.ball;
    if (i % EVERY || b.mode !== 'field') continue;
    field++;
    const key = `${Math.floor(b.x / CELL)},${Math.floor(b.y / CELL)}`;
    heat[key] = (heat[key] || 0) + 1;
    zone[b.y > 650 ? 'low' : b.y < 300 ? 'top' : b.x < 180 ? 'left' : b.x < 360 ? 'middle' : 'right']++;
    if (sim.movers && sim.movers.car.inside) onLift++;
  }
  console.log(JSON.stringify({ set, seed, clear: st.trans.clears > 0, t: Math.round(sim.t), field, onLift, zone, heat }));
}
