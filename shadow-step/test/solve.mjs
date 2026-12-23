import { STAGES } from '../js/stages.js';
import { createSim, LAMP } from '../js/sim.js';

const D = 0.12;
const T = 0.12;
const all = [[0, 0], [D, 0], [-D, 0], [0, D], [0, -D], [D, D], [-D, D], [D, -D], [-D, -D]];
export const MODES = { free: all, sideways: all.filter((a) => !a[1]), depth: all.filter((a) => !a[0]), still: [[0, 0]] };

export function solve(stage, moves, cap = 400000, from) {
  const sim = createSim(stage);
  if (from) sim.load(from);
  const key = (o) => [o.goal, o.on, Math.round(o.x / 0.07), Math.round(o.y / 0.07), Math.round(o.lx / D), Math.round(o.lz / D)].join();
  let layer = [{ o: sim.save(), p: null }];
  const seen = new Set([key(layer[0].o)]);
  let best = 0;
  for (let depth = 1; layer.length && seen.size < cap; depth++) {
    const next = [];
    for (const node of layer) for (const [dx, dz] of moves) {
      sim.load(node.o);
      sim.step(T, node.o.lx + dx, node.o.lz + dz);
      const o = sim.save();
      best = Math.max(best, o.goal);
      const n = { o, p: node };
      if (o.done) {
        const path = [];
        for (let q = n; q; q = q.p) path.unshift([+q.o.lx.toFixed(3), +q.o.lz.toFixed(3), q.o.goal, +q.o.x.toFixed(2), +q.o.y.toFixed(2)]);
        return { ok: true, seconds: +(depth * T).toFixed(1), states: seen.size, path };
      }
      const k = key(o);
      if (!seen.has(k)) { seen.add(k); next.push(n); }
    }
    layer = next;
  }
  return { ok: false, goals: best, states: seen.size, capped: seen.size >= cap };
}

export function rescue(stage, count, from = 3) {
  let seed = 11 + from;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const out = [];
  for (let k = 0; k < count; k++) {
    const sim = createSim(stage);
    const until = 3 + r() * 25;
    let to = [0, 4];
    while (sim.s.time < until && !sim.s.done) {
      if (r() < 0.08) to = [r() * 4 - 2, LAMP.near + r() * (LAMP.far - LAMP.near)];
      sim.step(0.05, sim.s.lx + (to[0] - sim.s.lx) * 0.2, sim.s.lz + (to[1] - sim.s.lz) * 0.2);
    }
    if (sim.s.done) { k--; continue; }
    const o = sim.save();
    const res = solve(stage, MODES.free, 400000, o);
    out.push({ ok: res.ok, seconds: res.seconds, x: +o.x.toFixed(2), y: +o.y.toFixed(2), on: o.on, goal: o.goal });
  }
  return out;
}

export function random(stage, runs, limit) {
  let wins = 0;
  let seed = 7;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < runs; k++) {
    const sim = createSim(stage);
    let to = [r() * 4 - 2, LAMP.near + r() * (LAMP.far - LAMP.near)];
    for (let t = 0; t < limit && !sim.s.done; t += 0.05) {
      const d = [to[0] - sim.s.lx, to[1] - sim.s.lz];
      const len = Math.hypot(...d);
      if (len < 0.03) to = [r() * 4 - 2, LAMP.near + r() * (LAMP.far - LAMP.near)];
      const v = Math.min(1, 0.05 / Math.max(len, 1e-6));
      sim.step(0.05, sim.s.lx + d[0] * v, sim.s.lz + d[1] * v);
    }
    wins += sim.s.done;
  }
  return wins / runs;
}

if (process.argv[1].endsWith('solve.mjs')) {
  const [, , n, mode] = process.argv;
  const stage = STAGES[n - 1];
  if (mode === 'random') console.log(n, 'random 60s', random(stage, 200, 60));
  else if (mode === 'rescue') {
    const list = rescue(stage, 5, +process.argv[4] || 1);
    const bad = list.filter((o) => !o.ok);
    console.log(n, 'rescue', `${list.length - bad.length}/${list.length}`, 'max', Math.max(...list.map((o) => o.seconds || 0)) + 's', JSON.stringify(bad));
  } else {
    const r = solve(stage, MODES[mode]);
    console.log(n, mode, r.ok ? `OK ${r.seconds}s` : `NO goals=${r.goals}${r.capped ? ' capped' : ''}`, r.states);
  }
}
