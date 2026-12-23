import { step, setInput, penetration, targetPenetration } from '../js/physics.js';
import { behind } from '../js/morph-sim.js';
import { createGame } from '../js/morph-game.js';
import { STEP, MAX_SPEED, W, H } from '../js/table.js';
import { makePlayer, rng } from './player.mjs';

const [first = 1, count = 24, lag = 0, limit = 600] = process.argv.slice(2).map(Number);
const runs = [], fails = [];

for (let seed = first; seed < first + count; seed++) {
  const game = createGame(), { sim } = game, queue = [], play = makePlayer(rng(seed), (s, k, d) => queue.push([s.t + lag, k, d]));
  const mem = { x: 0, y: 0, still: 0 };
  let bad = null;
  while (game.state !== 'clear' && sim.t < limit && !bad) {
    play(sim);
    while (queue.length && queue[0][0] <= sim.t) setInput(sim, ...queue.shift().slice(1));
    step(sim);
    const b = sim.ball;
    if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) bad = 'nan';
    else if (b.mode === 'drained') mem.still = 0;
    else if (b.x < 0 || b.x > W || b.y < 0 || b.y > H + 40) bad = 'out';
    else if (Math.hypot(b.vx, b.vy) > MAX_SPEED + 200) bad = 'speed';
    else if (Math.max(penetration(sim, b), targetPenetration(sim, b)) > 1) bad = 'overlap';
    else if (behind(sim.morph, b)) bad = 'behind';
    else if (b.mode !== 'field' || sim.flippers.L.touch || sim.flippers.R.touch || Math.hypot(b.x - mem.x, b.y - mem.y) > 6) Object.assign(mem, { x: b.x, y: b.y, still: 0 });
    else if ((mem.still += STEP) > 2) bad = 'stuck';
  }
  if (!bad && game.state !== 'clear') bad = 'late';
  const b = sim.ball, n = (ev) => sim.events.filter((e) => e.ev === ev).length;
  if (bad) fails.push({ bad, seed, t: +sim.t.toFixed(2), state: game.state, wave: game.wave, x: Math.round(b.x), y: Math.round(b.y), g: sim.morph.g });
  runs.push({ seed, t: sim.t, log: game.log, slips: game.slips, lost: game.lost, balls: sim.stats.launches, sweep: n('foe.sweep'), ball: n('shell.ball'), parry: n('shell.parry'), fire: n('foe.fire'), rescues: sim.morph.rescues });
}
const mid = (a, p = 0.5) => { const s = [...a].sort((x, y) => x - y); return +(s[Math.floor(p * (s.length - 1))] ?? 0).toFixed(1); };
const phases = {};
for (const r of runs) for (const [state, wave, t] of r.log) (phases[`${state}${wave}`] ??= []).push(t);
const col = (k) => mid(runs.map((r) => r[k]));
console.log(JSON.stringify({ first, count, lag, t: { mid: col('t'), p90: mid(runs.map((r) => r.t), 0.9), max: mid(runs.map((r) => r.t), 1) }, phases: Object.fromEntries(Object.entries(phases).map(([k, v]) => [k, `${mid(v)}/${mid(v, 0.9)}`])), slips: col('slips'), lost: col('lost'), balls: col('balls'), sweep: col('sweep'), ball: col('ball'), parry: col('parry'), fire: col('fire'), rescues: runs.reduce((s, r) => s + r.rescues, 0), fails: fails.length, sample: fails.slice(0, 5) }));
process.exit(fails.length ? 1 : 0);
