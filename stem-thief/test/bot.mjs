import { BOX, Sim } from '../js/core.js';

const DT = 1 / 30;
const ROLL = 1 / 15;
const STOP = { x: 0, y: 0, fast: false };
const NOOKS = [
  [[1, 17], [9, 17], [5, 13], [1, 12], [9, 12], [1, 14], [9, 14], [1, 7], [9, 10], [1, 10], [5, 9], [1, 2], [9, 2], [9, 4], [5, 5]],
  [[5, 15], [1, 12], [9, 12], [9, 15], [1, 15], [1, 10], [9, 10], [1, 6], [9, 6], [5, 8], [1, 4], [9, 4], [1, 1], [9, 1]],
];

function clone(sim, view) {
  const c = Object.create(Sim.prototype);
  Object.assign(c, sim, view, {
    stolen: sim.stolen.slice(),
    pull: { ...sim.pull },
    player: { ...sim.player },
    guards: sim.guards.map((g) => ({ ...g, path: g.path.slice() })),
    events: [],
  });
  return c;
}

function around(sim, sx, sz, tx, tz) {
  const sleepers = sim.guards.filter((g) => g.mode === 'asleep');
  const { W, H } = sim.level;
  const near = sim.radiusFor('walk') + 0.5;
  const cost = (x, z) => 1 + (sleepers.some((g) => Math.hypot(g.x - x - 0.5, g.z - z - 0.5) < near) ? 12 : 0);
  const best = new Float32Array(W * H).fill(Infinity);
  const from = new Int16Array(W * H).fill(-1);
  const start = sz * W + sx;
  best[start] = 0;
  const queue = [start];
  while (queue.length) {
    const at = queue.shift();
    const x = at % W;
    const z = (at - x) / W;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [nx, nz] = [x + dx, z + dz];
      if (sim.level.solid(nx, nz)) continue;
      const k = nz * W + nx;
      const c = best[at] + cost(nx, nz);
      if (c >= best[k]) continue;
      best[k] = c;
      from[k] = at;
      queue.push(k);
    }
  }
  const path = [];
  for (let k = tz * W + tx; k !== -1; k = from[k]) path.push([(k % W) + 0.5, Math.floor(k / W) + 0.5]);
  return path.reverse();
}

function route(sim, goal, wary) {
  const p = sim.player;
  const path = (wary ? around.bind(null, sim) : sim.level.findPath.bind(sim.level))(...sim.level.openCellNear(p.x, p.z), ...goal.cell);
  if (goal.exit) path.push([sim.level.exit.x, sim.level.exit.z]);
  if (path.length > 1) {
    const [a, b] = path;
    const off = a[0] === b[0] ? Math.abs(p.x - a[0]) : Math.abs(p.z - a[1]);
    if (off < 0.2) path.shift();
  }
  return path;
}

function steer(sim, path, fast) {
  const p = sim.player;
  while (path.length && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 0.16) path.shift();
  if (!path.length) return STOP;
  const dx = path[0][0] - p.x;
  const dz = path[0][1] - p.z;
  const d = Math.hypot(dx, dz);
  return { x: dx / d, y: dz / d, fast };
}

function risk(sim, plan, view, lag, before) {
  const c = clone(sim, view);
  const path = plan.path.slice();
  let worst = 0;
  for (let t = -lag; t < plan.horizon; t += ROLL) {
    c.step(ROLL, t < -1e-9 ? before(c) : t > plan.until ? STOP : steer(c, path, plan.fast));
    if (c.state === 'escaped') return -1;
    if (c.state === 'caught') return 100 - t;
    for (const g of c.guards) {
      const ear = g.mode === 'search' && !g.hears ? 0 : Math.min(1, g.ear) * (g.mode === 'asleep' ? 0.6 : 0.8);
      worst = Math.max(worst, g.eye, ear);
    }
  }
  return worst + (c.heardCount - sim.heardCount) * 1.5;
}

const same = (a, b) => !!a && (a.goal && b.goal
  ? a.fast === b.fast && !a.goal.exit === !b.goal.exit && a.goal.cell[0] === b.goal.cell[0] && a.goal.cell[1] === b.goal.cell[1]
  : !a.goal && !b.goal);

export function makeBot(order, style = 'careful', random = Math.random, delay = 0.35, react = null, usual = 0) {
  const late = style === 'late';
  const view = late ? {} : style === 'deaf' ? { deaf: true } : style === 'offbeat' ? { deafToMusic: true } : {};
  const clumsy = style === 'clumsy';
  const wary = style === 'careful' || late || clumsy || style === 'offbeat';
  let waited = 0;
  let choice = null;
  let hold = 0;
  let pending = null;
  return (sim) => {
    if (late) {
      const knew = !view.deafToBox;
      view.deafToBox = sim.stolen.includes('musicbox') && (sim.box === 'rest' || (sim.box === 'wind' && BOX.wind - sim.boxLeft() < delay));
      if (!knew && !view.deafToBox) hold = 0;
    }
    const next = order.find((s) => !sim.stolen.includes(s));
    const { level } = sim;
    const m = next && level.places[next];
    const goal = m ? { cell: [Math.floor(m.fx), Math.floor(m.fz)] } : { cell: [Math.floor(level.start.x), Math.floor(level.exit.z) - 1], exit: true };
    if (style === 'rush') return steer(sim, route(sim, goal), true);
    hold -= DT;
    const act = () => (choice && choice.goal ? steer(sim, route(sim, choice.goal, wary), choice.fast) : STOP);
    if (pending) {
      if (sim.time < pending.at) return act();
      choice = pending.plan;
      pending = null;
      hold = 0.12;
    }
    if (hold > 0 && choice) return act();
    const path = route(sim, goal, wary);
    const plans = [
      { goal, path, fast: true, until: 0.4, horizon: 2, bias: 0 },
      { goal, path, fast: false, until: 0.7, horizon: 2.2, bias: 0.06 },
      { goal: null, path: [], fast: false, until: 0, horizon: 2, bias: 0.16 + waited * 0.05 },
    ];
    for (const spot of NOOKS[level.index]) {
      const q = route(sim, { cell: spot });
      if (q.length < 2 || q.length > 8) continue;
      for (const fast of [true, false]) plans.push({ goal: { cell: spot }, path: q, fast, until: 1.6, horizon: 2.2, bias: 0.42 + waited * 0.03 });
    }
    const old = choice && choice.goal && usual ? route(sim, choice.goal, wary) : null;
    let best = null;
    for (const plan of plans) {
      if (style === 'runner' && plan.goal && !plan.fast) continue;
      const path = old && old.slice();
      const r = risk(sim, plan, view, same(choice, plan) ? 0 : usual, (c) => (path ? steer(c, path, choice.fast) : STOP)) + plan.bias;
      if (!best || r < best.r) best = { r, plan };
      if (plan.goal === goal && r < 0.15) break;
    }
    waited = best.plan.goal === goal ? Math.max(0, waited - 0.5) : waited + 0.12;
    if (react && !same(choice, best.plan)) {
      pending = { plan: best.plan, at: sim.time + react() };
      return act();
    }
    choice = best.plan;
    hold = 0.12;
    if (clumsy) {
      hold = 0.35 + random() * 0.2;
      if (random() < 0.12) choice = { ...choice, goal: choice.goal || goal, fast: true };
    }
    return act();
  };
}
