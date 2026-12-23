import { step, setInput, emit } from '../js/physics.js';
import { createGame, WAVES, RULE } from '../js/morph-game.js';
import { makePlayer, rng } from './player.mjs';

const [mode = 'on', lo = '0.45', hi = '0.95', first = '1', count = '12', lag = '0.04', help = 'help'] = process.argv.slice(2);
const SWAP = 2.9, LIMIT = +(process.argv[9] || 1500), aim = { L: [+lo, +hi], R: [+lo, +hi] };
if (mode === 'off') for (const w of WAVES) if (w.shape === 'B') Object.assign(w, { shape: 'A', foes: ['DL1', 'DL2', 'DR1', 'DR2', 'WL1', 'WR1'] });
if (help === 'nohelp') RULE.help = 1e9;

const waves = WAVES.map((w, n) => ({ n, shape: w.shape, need: w.foes.length, t: 0, hits: 0, ids: {}, runs: 0, stop: 0 })), total = [];
for (let seed = +first; seed < +first + +count; seed++) {
  const game = createGame(), { sim } = game, queue = [], play = makePlayer(rng(seed), (s, k, d) => queue.push([s.t + +lag, k, d]), aim);
  if (mode === 'off') sim.morph.state = 'still';
  while (game.state !== 'clear' && sim.t < LIMIT) {
    play(sim);
    while (queue.length && queue[0][0] <= sim.t) setInput(sim, ...queue.shift().slice(1));
    step(sim);
    if (mode === 'off' && game.state === 'morph' && sim.t - game.since > SWAP) emit(sim, 'morph.lock', 'A');
  }
  if (game.state !== 'clear') { const w = waves[Math.min(game.wave, 3)]; w.stop++; if (game.state === 'wave') w.t += sim.t - game.since; }
  for (const [state, n, t] of game.log) if (state === 'wave') { waves[n].t += t; waves[n].runs++; }
  const lock = [0, ...sim.events.filter((e) => e.ev === 'morph.lock').map((e) => e.t)];
  for (const e of sim.events) if (e.ev === 'foe.hit') { const n = lock.filter((t) => t <= e.t).length - 1; if (waves[n]) { waves[n].hits++; waves[n].ids[e.part] = (waves[n].ids[e.part] || 0) + 1; } }
  total.push(+sim.t.toFixed(1));
}
console.log(JSON.stringify({ mode, lo: +lo, hi: +hi, first: +first, lag: +lag, help, total, waves }));
