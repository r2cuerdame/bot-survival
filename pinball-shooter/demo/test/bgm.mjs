import { createSim, step, setInput } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { LEVELS, levelFor } from '../js/bgm.js';
import { makePlayer, rng } from './player.mjs';

const sim = createSim();
const st = attachStage(sim);
const play = makePlayer(rng(3), setInput);
const seen = [];
const bad = [];
let after = 0;
jumpTo(sim, 'S4', 3);
while (sim.t < 400 && after < 2) {
  play(sim);
  step(sim);
  const want = levelFor(st);
  if (!Number.isInteger(want) || want < -1 || want >= LEVELS.length) bad.push([sim.t, want]);
  if (seen.at(-1) !== want) seen.push(want);
  if (st.trans.clears) after += sim.dt || 1 / 960;
}
const table = [['S0', 'off', 0, 0], ['S1', 'off', 0, 0], ['S1>S2', 'off', 0, 0], ['S2', 'off', 0, 1], ['S3', 'off', 0, 2], ['S4', 'lift', 1, 2], ['S4', 'fight', 1, 3], ['S4', 'morph', 2, 4], ['S4', 'fight', 3, 5], ['S4', 'down', 3, -1], ['S5', 'down', 3, -1]];
for (const [state, mode, phase, want] of table) {
  const got = levelFor({ state, boss: { mode, phase } });
  if (got !== want) bad.push([state, mode, phase, got, want]);
}
const ok = !bad.length && st.trans.clears > 0 && seen.join() === '2,5,-1,0';
console.log(JSON.stringify({ seen, clears: st.trans.clears, t: +sim.t.toFixed(1), bad: bad.slice(0, 5) }));
console.log(ok ? 'BGM_PASS' : 'BGM_FAIL');
process.exit(ok ? 0 : 1);
