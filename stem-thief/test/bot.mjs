import { SPOTS, findPath, openCellNear } from '../js/core.js';

const DT = 1 / 30;

function clone(sim) {
  const c = Object.create(Object.getPrototypeOf(sim));
  Object.assign(c, structuredClone({ ...sim }));
  return c;
}

function route(sim, goal) {
  const p = sim.player;
  const [sx, sz] = openCellNear(p.x, p.z);
  const [tx, tz] = goal.cell;
  const path = findPath(sx, sz, tx, tz);
  if (goal.exit) path.push([5.5, 16.4]);
  if (path.length > 1) {
    const [a, b] = path;
    const off = a[0] === b[0] ? Math.abs(p.x - a[0]) : Math.abs(p.z - a[1]);
    if (off < 0.2) path.shift();
  }
  return path;
}

function steer(sim, path) {
  const p = sim.player;
  while (path.length && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 0.16) path.shift();
  if (!path.length) return { x: 0, y: 0 };
  const dx = path[0][0] - p.x;
  const dz = path[0][1] - p.z;
  const d = Math.hypot(dx, dz);
  return { x: dx / d, y: dz / d };
}

function risk(sim, plan, horizon, deaf) {
  const c = clone(sim);
  const path = plan.path.map((q) => q.slice());
  let worst = 0;
  const heard = c.heardCount;
  for (let t = 0; t < horizon; t += DT) {
    const go = plan.kind === 'stay' || t > plan.until ? { x: 0, y: 0 } : steer(c, path);
    c.step(DT, go);
    for (const g of c.guards) worst = Math.max(worst, g.eye, deaf ? 0 : g.ear * 0.5);
    if (c.state === 'caught') return 100 - t;
    if (c.state === 'escaped') return -1;
  }
  return worst + (deaf ? 0 : (c.heardCount - heard) * 2);
}

export function makeBot(order, style = 'careful') {
  let choice = null;
  let hold = 0;
  return (sim) => {
    const next = order.find((s) => !sim.stolen.includes(s));
    const m = next && SPOTS[next];
    const goal = m ? { cell: [Math.floor(m.fx), Math.floor(m.fz)] } : { cell: [5, 15], exit: true };
    const path = route(sim, goal);
    if (style === 'rush') return steer(sim, path);
    if (style === 'music') return sim.cover && !sim.cover.loud ? { x: 0, y: 0 } : steer(sim, path);
    hold -= DT;
    if (hold > 0 && choice) return choice.kind === 'stay' ? { x: 0, y: 0 } : steer(sim, choice.live());
    const back = [];
    for (const cell of [[5, 15], [1, 12], [9, 12], [1, 10], [9, 10], [1, 6], [9, 6], [1, 4], [9, 4], [1, 1], [9, 1]]) {
      const q = route(sim, { cell });
      if (q.length > 1 && q.length < 9) back.push({ kind: 'back', path: q, until: 0.9, bias: 0.5, live: () => route(sim, { cell }) });
    }
    const plans = [
      { kind: 'go', path, until: 0.3, bias: 0, live: () => route(sim, goal) },
      { kind: 'stay', path: [], until: 0, bias: 0.12, live: () => [] },
      ...back,
    ];
    let best = null;
    for (const plan of plans) {
      const r = risk(sim, plan, 1.5, style === 'deaf') + plan.bias;
      if (!best || r < best.r) best = { r, plan };
      if (plan.kind === 'go' && r < 0.1) break;
    }
    choice = best.plan;
    hold = 0.1;
    return choice.kind === 'stay' ? { x: 0, y: 0 } : steer(sim, choice.live());
  };
}
