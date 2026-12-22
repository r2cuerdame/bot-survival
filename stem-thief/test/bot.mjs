import { Sim } from '../js/core.js';

const DT = 1 / 30;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clone(sim) {
  const { grid, def, events, ...rest } = sim;
  return Object.assign(Object.create(Sim.prototype), structuredClone(rest), { grid, def, events: [] });
}

function fear(sim) {
  const { grid } = sim;
  const cost = new Float32Array(grid.w * grid.h).fill(1);
  const add = (x, z, v) => {
    if (!grid.solid(x, z)) cost[z * grid.w + x] += v;
  };
  for (const g of sim.guards) {
    if (g.mode === 'asleep') continue;
    for (const [x, z] of g.path.slice(0, 9)) {
      add(Math.floor(x), Math.floor(z), 4);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(Math.floor(x) + dx, Math.floor(z) + dz, 1.5);
    }
    for (let z = Math.floor(g.z) - 4; z <= g.z + 4; z += 1) {
      for (let x = Math.floor(g.x) - 4; x <= g.x + 4; x += 1) {
        if (grid.solid(x, z)) continue;
        const [dx, dz] = [x + 0.5 - g.x, z + 0.5 - g.z];
        const d = Math.hypot(dx, dz);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - g.angle), Math.cos(Math.atan2(dx, dz) - g.angle)));
        if (d < 1.6) add(x, z, 6);
        else if (d < sim.viewRange(g) + 0.1 && off < 0.7 && grid.sees(g.x, g.z, x + 0.5, z + 0.5)) add(x, z, 4);
      }
    }
  }
  return cost;
}

function wary(sim, sx, sz, tx, tz) {
  const { grid } = sim;
  const cost = fear(sim);
  const { w } = grid;
  const best = new Float32Array(cost.length).fill(Infinity);
  const from = new Int32Array(cost.length).fill(-1);
  const queue = [sz * w + sx];
  best[queue[0]] = 0;
  while (queue.length) {
    const k = queue.shift();
    const [x, z] = [k % w, Math.floor(k / w)];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (grid.solid(x + dx, z + dz)) continue;
      const n = (z + dz) * w + x + dx;
      if (best[k] + cost[n] >= best[n] - 1e-4) continue;
      best[n] = best[k] + cost[n];
      from[n] = k;
      queue.push(n);
    }
  }
  const path = [];
  for (let k = tz * w + tx; k !== -1; k = from[k]) path.push([(k % w) + 0.5, Math.floor(k / w) + 0.5]);
  return path.reverse();
}

function route(sim, goal, plain = false) {
  const p = sim.player;
  const [sx, sz] = sim.grid.near(p.x, p.z);
  const [tx, tz] = goal.cell;
  const path = plain ? sim.grid.path(sx, sz, tx, tz) : wary(sim, sx, sz, tx, tz);
  if (goal.exit) path.push([5.5, sim.grid.h - 0.6]);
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
    if (deaf) c.heardCount = 0;
    for (const g of c.guards) worst = Math.max(worst, g.eye, deaf ? 0 : g.ear * 0.5);
    if (c.state === 'caught') return 100 - t;
    if (c.state === 'escaped') return -1;
  }
  return worst + (deaf ? 0 : (c.heardCount - heard) * 2);
}

export const STYLES = {
  rush: { plan: false, hear: false },
  music: { plan: false, hear: true },
  careful: { plan: true, hear: true, horizon: 1.5, hold: 0.1 },
  deaf: { plan: true, hear: false, horizon: 1.5, hold: 0.1 },
  human: { plan: true, hear: true, horizon: 1.1, hold: 0.2, delay: 4, slip: 0.1 },
  humanDeaf: { plan: true, hear: false, horizon: 1.1, hold: 0.2, delay: 4, slip: 0.1 },
};

export function makeBot(order, style = 'careful', seed = 1) {
  const o = STYLES[style];
  const rand = rng(seed);
  const still = { x: 0, y: 0 };
  const line = Array.from({ length: o.delay || 0 }, () => still);
  let choice = null;
  let hold = 0;
  let slip = 0;
  let stuck = still;
  const think = (sim) => {
    const next = order.map((id) => sim.items.find((i) => i.id === id && !i.taken) || sim.horns.find((h) => h.id === id && h.state === 'ready' && sim.until < 0)).find(Boolean);
    const goal = next ? { cell: [Math.floor(next.fx), Math.floor(next.fz)] } : { cell: [5, sim.grid.h - 2], exit: true };
    const path = route(sim, goal, !o.plan);
    if (next && Math.hypot(next.x - sim.player.x, next.z - sim.player.z) < (next.state ? 1.22 : 1.38) && !sim.guards.some((g) => g.eye > 0.1)) return still;
    if (!o.plan) return o.hear && !sim.cover.loud ? still : steer(sim, path);
    hold -= DT;
    if (hold > 0 && choice) return choice.kind === 'stay' ? still : steer(sim, choice.live());
    const plans = [
      { kind: 'go', path, until: 0.3, bias: 0, live: () => route(sim, goal) },
      { kind: 'stay', path: [], until: 0, bias: 0.12, live: () => [] },
    ];
    const p = sim.player;
    const [px, pz] = [Math.floor(p.x), Math.floor(p.z)];
    for (const [dx, dz] of [[0, 4], [0, -3], [3, 0], [-3, 0], [3, 3], [-3, 3], [3, -3], [-3, -3], [1, 1], [-1, 1]]) {
      const cell = [px + dx, pz + dz];
      if (sim.grid.solid(...cell)) continue;
      const q = route(sim, { cell }, true);
      if (q.length > 1 && q.length < 9) plans.push({ kind: 'back', path: q, until: 0.9, bias: 0.5, live: () => route(sim, { cell }, true) });
    }
    let best = null;
    for (const plan of plans) {
      const r = risk(sim, plan, o.horizon, !o.hear) + plan.bias;
      if (!best || r < best.r) best = { r, plan };
      if (plan.kind !== 'back' && r < 0.14) break;
    }
    choice = best.plan;
    hold = o.hold;
    return choice.kind === 'stay' ? still : steer(sim, choice.live());
  };
  return (sim) => {
    let out = think(sim);
    if (o.slip) {
      slip -= DT;
      if (slip <= 0 && rand() < o.slip * DT) {
        slip = 0.45;
        stuck = Math.hypot(out.x, out.y) > 0.1 ? out : stuck;
      }
      if (slip > 0) out = stuck;
    }
    if (!line.length) return out;
    line.push(out);
    return line.shift();
  };
}

export function play(stage, order, style, seed) {
  const sim = new Sim(stage);
  const rand = rng(seed * 977 + stage);
  const wait = rand() * 7;
  const bot = makeBot(order, style, seed);
  while (sim.time < wait) sim.step(DT, { x: 0, y: 0 });
  sim.take();
  const log = { quiet: 0, masked: 0, horns: 0, lured: 0 };
  while (sim.state === 'play' && sim.time < 150) {
    sim.step(DT, bot(sim));
    for (const e of sim.take()) {
      if (e.type === 'step') e.masked ? (log.masked += 1) : (log.quiet += 1);
      if (e.type === 'horn') log.horns += 1;
      if (e.type === 'shut') log.lured += 1;
    }
  }
  return { state: sim.state, t: sim.time, got: sim.items.filter((i) => i.taken).length, heard: sim.heardCount, ear: sim.alarmed, main: sim.open(), ...log };
}
