import { step, setInput, penetration, targetPenetration } from '../js/physics.js';
import { createMorph, startMorph, behind, gap, tips, cull } from '../js/morph-sim.js';
import { STEP, MAX_SPEED, W, H } from '../js/table.js';
import { makePlayer, rng } from './player.mjs';

const [mode = 'play', first = 1, count = 72, lag = 0] = process.argv.slice(2).map((v, i) => (i ? +v : v));
const fails = [], took = [], tally = { drops: 0, skipped: 0, morphs: 0, drains: 0, pinchHolds: 0, rescues: 0 };
const PLAY = 60, STUCK = 2;

function bad(kind, seed, sim, note = '') {
  const b = sim.ball, m = sim.morph;
  fails.push({ kind, seed, t: +sim.t.toFixed(2), x: +b.x.toFixed(1), y: +b.y.toFixed(1), vx: +b.vx.toFixed(0), vy: +b.vy.toFixed(0), want: m.want, state: m.state, g: Object.values(m.g).map((v) => +v.toFixed(2)), note });
  return true;
}

function check(seed, sim, mem) {
  const b = sim.ball;
  if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) return bad('nan', seed, sim);
  if (b.mode === 'drained') { mem.still = 0; mem.px = null; return false; }
  if (b.x < 0 || b.x > W || b.y < 0 || b.y > H + 40) return bad('out', seed, sim);
  if (Math.hypot(b.vx, b.vy) > MAX_SPEED + 1) return bad('speed', seed, sim);
  const pen = Math.max(penetration(sim, b), targetPenetration(sim, b));
  if (pen > 1) return bad('overlap', seed, sim, pen.toFixed(2));
  if (behind(sim.morph, b)) return bad('behind', seed, sim);
  const rest = b.mode === 'field' && !sim.flippers.L.touch && !sim.flippers.R.touch;
  if (!rest || mem.px === null || Math.hypot(b.x - mem.px, b.y - mem.py) > 6) Object.assign(mem, { px: b.x, py: b.y, still: 0 });
  else mem.still += STEP;
  if (mem.still > STUCK) return bad('stuck', seed, sim);
  if (sim.morph.state === 'move' && sim.t - sim.morph.movedAt > 30) return bad('never', seed, sim);
  return false;
}

function drive(sim, r) {
  const queue = [], play = makePlayer(r, (s, k, d) => queue.push([s.t + lag, k, d]));
  return () => {
    play(sim);
    while (queue.length && queue[0][0] <= sim.t) setInput(sim, ...queue.shift().slice(1));
    step(sim);
  };
}

function playRun(seed) {
  const r = rng(seed), sim = createMorph(), go = drive(sim, r), mem = { px: null, still: 0 };
  let next = 6 + r() * 6;
  while (sim.t < PLAY) {
    if (sim.t >= next && startMorph(sim)) next = Infinity;
    if (next === Infinity && sim.morph.state === 'rest') next = sim.t + 5 + r() * 6;
    go();
    if (check(seed, sim, mem)) break;
  }
  took.push(...sim.morph.took);
  tally.morphs += sim.morph.took.length;
  tally.drains += sim.stats.drains;
  tally.rescues += sim.morph.rescues;
  tally.pinchHolds += sim.morph.pinches;
}

function reach(m, b, since) {
  const [l, r] = tips(m), low = Math.max(l[1], r[1]);
  if (b.y > low + 24) return true;
  if (gap(m) < 20) return false;
  if (m.g.L >= 1 && m.g.R >= 1) return true;
  const u = Math.max(l[0], Math.min(r[0], b.x)), far = Math.hypot(b.x - u, b.y - low);
  return far < (m.want === 'B' ? Math.min(1, since) * 1500 : 24);
}

function dropRun(seed) {
  const r = rng(seed), from = seed % 2 ? 'A' : 'B', sim = createMorph({ shape: from }), mem = { px: null, still: 0 };
  sim.ball.mode = 'held';
  startMorph(sim);
  const at = 0.8 + r() * 2.6;
  let opened = null;
  while (sim.t < at && sim.morph.state !== 'rest') {
    step(sim);
    if (sim.morph.want === 'B' && opened === null && gap(sim.morph) > 18) opened = sim.t;
  }
  const m = sim.morph, b = sim.ball;
  let ok = false;
  b.mode = 'field';
  for (let k = 0; k < 60 && !ok; k++) {
    Object.assign(b, { x: 32 + r() * 476, y: 60 + r() * 700 });
    if (behind(m, b)) continue;
    if (!reach(m, b, sim.t - opened)) continue;
    if (b.y < 320 && (m.g.top < 1 || Math.hypot(b.x - 270, Math.min(0, b.y - 250)) > 143)) continue;
    if (b.y > 540 && b.x > 420) continue;
    cull(sim);
    ok = Math.max(penetration(sim, b), targetPenetration(sim, b)) <= 0;
  }
  if (!ok) { tally.skipped++; return; }
  const v = r() * 1800, a = r() * 2 * Math.PI;
  Object.assign(b, { vx: v * Math.cos(a), vy: v * Math.sin(a), mode: 'field' });
  if (b.y < Math.max(...tips(m).map((t) => t[1])) + 24) m.closing = false;
  tally.drops++;
  const go = drive(sim, r), start = sim.t;
  while (sim.t < start + 4 || (m.state !== 'rest' && sim.t < start + 34)) {
    go();
    if (check(seed, sim, mem)) break;
  }
  tally.rescues += sim.morph.rescues;
  tally.pinchHolds += m.pinches;
  took.push(...m.took);
}

for (let s = first; s < first + count; s++) (mode === 'drop' ? dropRun : playRun)(s);
took.sort((a, b) => a - b);
const q = (p) => +(took[Math.floor(p * (took.length - 1))] || 0).toFixed(2);
const kinds = {};
for (const f of fails) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
console.log(JSON.stringify({ mode, first, count, lag, ...tally, took: { min: q(0), mid: q(0.5), p90: q(0.9), max: q(1) }, fails: fails.length, kinds, sample: fails.slice(0, 6) }));
process.exit(fails.length ? 1 : 0);
