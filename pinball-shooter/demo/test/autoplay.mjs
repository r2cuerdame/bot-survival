import { createSim, step, setInput } from '../js/physics.js';
import { attachStage } from '../js/stage.js';
import { STEP } from '../js/table.js';
import { makePlayer, rng } from './player.mjs';

const SEEDS = +(process.env.SEEDS || 16);
const FIRST = +(process.env.FIRST || 1);
const SET = +(process.env.SET || 0);
const LAG = +(process.env.LAG || 0) / 1000;
const LIMIT = +(process.env.LIMIT || 900);

const rows = [];
for (let seed = FIRST; seed < FIRST + SEEDS; seed++) {
  const sim = createSim();
  const st = attachStage(sim, SET);
  const queue = [];
  const play = makePlayer(rng(seed), LAG ? (s, k, down) => queue.push([s.t + LAG, k, down]) : setInput);
  const enter = {};
  let prev = '';
  for (let i = 0; i < LIMIT / STEP && !st.trans.clears; i++) {
    play(sim);
    while (queue.length && queue[0][0] <= sim.t) {
      const [, k, down] = queue.shift();
      setInput(sim, k, down);
    }
    step(sim);
    const key = st.state === 'S4' ? `S4-${st.boss.phase}` : st.state;
    if (key !== prev && !key.includes('>')) { enter[key] ??= Math.round(sim.t); prev = key; }
  }
  rows.push({ seed, clear: st.trans.clears > 0, t: Math.round(sim.t), balls: sim.stats.launches, score: st.score, enter });
}
for (const r of rows) console.log(JSON.stringify(r));
const ok = rows.filter((r) => r.clear);
const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(JSON.stringify({ cleared: `${ok.length}/${rows.length}`, medianSec: med(ok.map((r) => r.t)), medianBalls: med(ok.map((r) => r.balls)) }));
if (ok.length < rows.length) {
  console.log('AUTOPLAY_FAIL');
  process.exit(1);
}
console.log('AUTOPLAY_PASS');
