import { createSim, step, setInput, penetration, targetPenetration } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { SETS } from '../js/sets.js';
import { STEP, MAX_SPEED, W, H } from '../js/table.js';
import { makePlayer, rng } from './player.mjs';

const FIRST = +(process.argv[2] || 1);
const COUNT = +(process.argv[3] || 100);
const PAIR = (process.env.PAIR || '0,1').split(',').map(Number);
const PLAY = [0.1, 9], AFTER = 3, WAIT_MAX = 180;
const FROM = ['S0', 'S1', 'S2', 'S3', 'S4', 'S4', 'S4'];
const key = (s) => [s.ax, s.ay, s.bx, s.by].map((v) => v.toFixed(3)).join();
const fails = [], seen = { caught: 0, empty: 0, waits: [], state: {}, ball: {} };
let swaps = 0;

function bad(kind, seed, sim, note = '') {
  const b = sim.ball, tr = sim.stage.trans;
  fails.push({ kind, seed, set: sim.stage.set, t: +sim.t.toFixed(3), trans: tr.mode, ball: b.mode, x: +b.x.toFixed(1), y: +b.y.toFixed(1), vx: +b.vx.toFixed(0), vy: +b.vy.toFixed(0), note });
}

function check(seed, sim) {
  const b = sim.ball;
  if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) return bad('nan', seed, sim) || true;
  if (b.mode === 'drained') return false;
  if (b.x < 0 || b.x > W || b.y < 0 || b.y > H + 40) return bad('out', seed, sim) || true;
  if (Math.hypot(b.vx, b.vy) > MAX_SPEED + 1) return bad('speed', seed, sim) || true;
  const pen = Math.max(penetration(sim, b), targetPenetration(sim, b));
  if (pen > 0.5) return bad('overlap', seed, sim, pen.toFixed(2)) || true;
  return false;
}

function once(seed) {
  const r = rng(seed), from = PAIR[seed % 2], to = PAIR[1 - (seed % 2)];
  const sim = createSim({ set: from }), st = attachStage(sim, from), play = makePlayer(r, setInput);
  const state = FROM[Math.floor(r() * FROM.length)];
  if (state !== 'S0') jumpTo(sim, state, 1 + Math.floor(r() * 3));
  const until = PLAY[0] + r() * (PLAY[1] - PLAY[0]);
  while (sim.t < until) {
    play(sim);
    step(sim);
    if (check(seed, sim)) return;
    if (st.state === 'S5') break;
  }
  const at = `${sim.ball.mode}${sim.ball.mode === 'lane' && Math.abs(sim.ball.vy) > 40 ? '-moving' : ''}`;
  if (st.state !== 'S5') jumpTo(sim, 'S5');
  seen.state[state] = (seen.state[state] || 0) + 1;
  seen.ball[at] = (seen.ball[at] || 0) + 1;
  const old = sim.set, start = sim.t, tr = st.trans;
  let ended = 0, was = tr.mode, stuck = 0;
  while (!ended || sim.t < ended + AFTER) {
    play(sim);
    step(sim);
    if (check(seed, sim)) return;
    if (tr.mode !== was) {
      if (was === 'wait') seen.waits.push(sim.t - start);
      if (was === 'close') {
        swaps++;
        seen[tr.caught ? 'caught' : 'empty']++;
        if (st.set !== to || sim.set !== SETS[to] || sim.set === old) return bad('sameSet', seed, sim);
        const before = new Set(old.segments.filter((s) => !s.fixed).map(key));
        if (sim.set.segments.some((s) => !s.fixed && before.has(key(s)))) return bad('sameWall', seed, sim);
        const movers = sim.targets.filter((t) => /^(EL|EW|FL)/.test(t.id)).length;
        if (movers !== (sim.movers ? sim.movers.targets.length : 0)) return bad('oldMovers', seed, sim, movers);
        if (sim.targets.some((t) => t.solid && !(sim.movers && sim.movers.targets.includes(t)))) return bad('leftover', seed, sim, sim.targets.filter((t) => t.solid).map((t) => t.id).join());
      }
      was = tr.mode;
      if (was === 'off') ended = sim.t;
    }
    if (sim.events.length && sim.events.at(-1).ev === 'transitionLoss') return bad('loss', seed, sim);
    const b = sim.ball;
    stuck = b.mode === 'field' && Math.hypot(b.vx, b.vy) < 5 && !sim.flippers.L.touch && !sim.flippers.R.touch && tr.mode !== 'peek' ? stuck + STEP : 0;
    if (stuck > 1.5) return bad('stuck', seed, sim);
    if (!ended && sim.t - start > WAIT_MAX) return bad('never', seed, sim);
  }
}

for (let s = FIRST; s < FIRST + COUNT; s++) once(s);
const w = seen.waits.sort((a, b) => a - b), q = (p) => +(w[Math.floor(p * (w.length - 1))] || 0).toFixed(1);
console.log(JSON.stringify({ runs: COUNT, swaps, caught: seen.caught, empty: seen.empty, wait: { mid: q(0.5), p90: q(0.9), max: q(1) }, state: seen.state, ball: seen.ball, fails: fails.length, sample: fails.slice(0, 5) }));
console.log(fails.length ? 'SWAP_FAIL' : 'SWAP_PASS');
process.exit(fails.length ? 1 : 0);
