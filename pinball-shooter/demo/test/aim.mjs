import { createSim, step, setInput, flipperPose } from '../js/physics.js';
import { attachStage } from '../js/stage.js';
import { TOWER } from '../js/tower.js';
import { STEP, FLIPPER, BALL_R } from '../js/table.js';
import { rng } from './player.mjs';

const [goal, ...nums] = process.argv.slice(2);
const [set, first, count, limit = 600, jitter = 0.02] = nums.map(Number);
const CELL = 20, LOOK = 0.012, AHEAD = 0.75, MIDDLE = [205, 335], HIGH = 430, HOLD = Math.round(0.16 / STEP);

const GOALS = {
  middle: (b) => b.y < HIGH && b.vy < 0 && b.x > MIDDLE[0] && b.x < MIDDLE[1],
  lift: (b) => b.x + b.r < TOWER.shaft.x1 && b.y > TOWER.shaft.doorTop - 10 && b.y < TOWER.shaft.base,
};

function shotLands(ghost, sim, side) {
  const aimAt = sim.stage.state === 'S1' ? 'middle' : goal;
  Object.assign(ghost.ball, sim.ball);
  for (const k of ['L', 'R']) Object.assign(ghost.flippers[k], sim.flippers[k]);
  ghost.flippers[side].held = true;
  for (let i = 0; i < AHEAD / STEP; i++) {
    step(ghost);
    if (ghost.ball.mode !== 'field') return false;
    if (GOALS[aimAt](ghost.ball)) return true;
    if (i === HOLD) ghost.flippers[side].held = false;
  }
  return false;
}

function makeAimer(r) {
  const ghost = createSim({ set });
  const p = { L: { at: 0, up: false }, R: { at: 0, up: false }, pull: 0, look: 0, shots: 0, aimed: 0 };
  const act = (sim) => {
    const b = sim.ball, t = sim.t;
    if (b.mode === 'lane' && !sim.holdBall && Math.abs(b.vy) < 1 && !sim.plunger.held && t >= p.pull) {
      setInput(sim, 'P', true);
      p.pull = t + 0.3 + r() * 0.7;
    } else if (sim.plunger.held && t >= p.pull) {
      setInput(sim, 'P', false);
      p.pull = t + 1;
    }
    const look = t >= p.look;
    if (look) p.look = t + LOOK;
    for (const side of ['L', 'R']) {
      const f = sim.flippers[side], me = p[side];
      if (f.held) {
        if (t >= me.at) { setInput(sim, side, false); me.at = t + 0.08; }
        continue;
      }
      if (me.up) {
        if (t >= me.at) { me.up = false; setInput(sim, side, true); me.at = t + 0.16; }
        continue;
      }
      if (!look || b.mode !== 'field' || t < me.at || b.vy < -50) continue;
      const q = flipperPose(f);
      const ux = (q.tx - q.px) / FLIPPER.len, uy = (q.ty - q.py) / FLIPPER.len;
      const along = ((b.x - q.px) * ux + (b.y - q.py) * uy) / FLIPPER.len;
      const off = Math.abs((b.x - q.px) * uy - (b.y - q.py) * ux) - BALL_R - 8;
      if (along < 0.2 || along > 1.1 || off > Math.max(6, b.vy * 0.03)) continue;
      const good = shotLands(ghost, sim, side);
      const last = along + (Math.abs(b.vx) * 0.03) / FLIPPER.len > 0.95;
      if (!good && !last) continue;
      p.shots += 1;
      if (good) p.aimed += 1;
      me.up = true;
      me.at = t + r() * jitter;
    }
  };
  return { p, act };
}

for (let seed = first; seed < first + count; seed++) {
  const sim = createSim(), st = attachStage(sim, set), heat = {}, enter = {};
  const { p, act } = makeAimer(rng(seed));
  let prev = '';
  for (let i = 0; i < limit / STEP && !st.trans.clears; i++) {
    act(sim);
    step(sim);
    if (st.state !== prev && !st.state.includes('>')) enter[prev = st.state] ??= Math.round(sim.t);
    if (i % 8 === 0 && sim.ball.mode === 'field') {
      const key = `${Math.floor(sim.ball.x / CELL)},${Math.floor(sim.ball.y / CELL)}`;
      heat[key] = (heat[key] || 0) + 1;
    }
  }
  const rides = sim.events.filter((e) => e.ev === 'lift.throw').length;
  console.log(JSON.stringify({ goal, set, seed, clear: st.trans.clears > 0, t: Math.round(sim.t), balls: sim.stats.launches, rides, shots: p.shots, aimed: p.aimed, enter, heat }));
}
