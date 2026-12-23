import { step } from '../js/physics.js';
import { createGame, restart } from '../js/morph-game.js';
import { makePlayer, rng } from './player.mjs';

const game = createGame(), { sim } = game, out = [];
for (let round = 0; round < 3; round++) {
  const play = makePlayer(rng(40 + round)), limit = sim.t + 400;
  while (game.state !== 'clear' && sim.t < limit) { play(sim); step(sim); }
  out.push([game.state, +(game.endAt - game.startAt).toFixed(1), game.score]);
  const before = restart({ ...game, state: 'wave' });
  for (let i = 0; i < 960 * [0, 1, 4][round]; i++) step(sim);
  if (before || !restart(game) || game.score || sim.holdBall) throw new Error('restart');
}
console.log(JSON.stringify({ rounds: out, best: +game.best.toFixed(1) }));
