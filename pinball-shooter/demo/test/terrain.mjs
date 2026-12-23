import { createSim, step, setInput, mountSet, penetration, targetPenetration } from '../js/physics.js';
import { foldFloor, TOWER } from '../js/tower.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { SETS } from '../js/sets.js';
import { STEP, MAX_SPEED, W } from '../js/table.js';
import { makePlayer, rng } from './player.mjs';

const MODE = process.argv[2] || 'swap';
const FIRST = +(process.argv[3] || 1);
const COUNT = +(process.argv[4] || 10);
const SEC = +(process.argv[5] || 60);
const fails = [], ev = {};
let thrown = 0, launches = 0;
const roofed = (b) => TOWER.roof.slice(1).every(([bx, by], i) => {
  const [ax, ay] = TOWER.roof[i];
  return (bx - ax) * (b.y - ay) - (by - ay) * (b.x - ax) > 0;
});
const zone = { loft: 0, shaft: 0, stairs: 0, hall: 0, low: 0 };

function zoneOf(b) {
  const F = TOWER.floor;
  if (b.x < TOWER.shaft.x1 && b.y < TOWER.shaft.base && b.y > F.L[1]) return 'shaft';
  if (b.x > TOWER.stairs.x0 && b.y > F.R[1] && b.y < 590) return 'stairs';
  const line = F.L[1] + ((b.x - F.L[0]) * (F.R[1] - F.L[1])) / (F.R[0] - F.L[0]);
  if (b.y < line) return 'loft';
  return b.y < 650 ? 'hall' : 'low';
}

function watch(sim, m, label) {
  const b = sim.ball;
  if (b.mode === 'drained') { m.slow = 0; m.since = sim.t; return false; }
  const bad = (kind, note = '') => {
    fails.push({ kind, label, t: +sim.t.toFixed(2), x: +b.x.toFixed(1), y: +b.y.toFixed(1), vx: +b.vx.toFixed(0), vy: +b.vy.toFixed(0), car: `${sim.movers.car.mode} ${sim.movers.car.y.toFixed(0)}`, open: +sim.movers.floor.open.toFixed(2), note });
    return true;
  };
  if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) return bad('nan');
  if (b.x < 0 || b.x > W || !roofed(b)) return bad('out');
  const pen = Math.max(penetration(sim, b), targetPenetration(sim, b));
  if (pen > 0.5) return bad('tunnel', pen.toFixed(2));
  if (Math.hypot(b.vx, b.vy) > MAX_SPEED + 1) return bad('speed');
  const held = Object.values(sim.flippers).some((f) => f.held && f.touch);
  m.slow = b.mode === 'field' && Math.hypot(b.vx, b.vy) < 5 && !held ? m.slow + STEP : 0;
  if (m.slow >= 1.5) return bad('stuck');
  if (b.mode !== 'field' || sim.flippers.L.touch || sim.flippers.R.touch) m.since = sim.t;
  if (sim.t - m.since > 30) return bad('stall');
  if (sim.stage && sim.events.at(-1)?.ev === 'transitionLoss') return bad('transitionLoss');
  zone[zoneOf(b)] += STEP;
  return false;
}

function tally(sim) {
  for (const e of sim.events) ev[e.ev] = (ev[e.ev] || 0) + 1;
  launches += sim.stats.launches;
}

function rain(seed) {
  const r = rng(seed), sim = createSim({ set: 1 }), m = { slow: 0, since: 0 };
  let next = 0, fold = 1 + r() * 4;
  sim.holdBall = true;
  for (let i = 0; i < SEC / STEP; i++) {
    if (sim.t >= fold) { foldFloor(sim, !sim.movers.floor.want); fold = sim.t + 1 + r() * 5; }
    if (sim.t >= next || sim.ball.mode === 'drained') {
      const boxes = [[60, 480, 90, 330], [31, 57, 200, 540], [440, 508, 350, 560], [80, 420, 340, 640]];
      const [x0, x1, y0, y1] = boxes[Math.floor(r() * 4)];
      const b = { ...sim.ball, mode: 'field', gatePassed: true, linePrev: undefined };
      for (let k = 0; k < 80; k++) {
        b.x = x0 + r() * (x1 - x0);
        b.y = y0 + r() * (y1 - y0);
        if (roofed(b) && penetration(sim, b) <= 0 && targetPenetration(sim, b) <= 0) break;
        b.x = 0;
      }
      if (b.x) {
        const a = r() * 2 * Math.PI, v = r() * 1700;
        sim.ball = Object.assign(b, { vx: Math.cos(a) * v, vy: Math.sin(a) * v });
        thrown++;
        m.slow = 0;
        m.since = sim.t;
      }
      next = sim.t + 1 + r() * 7;
    }
    step(sim);
    if (watch(sim, m, `rain ${seed}`)) break;
  }
  tally(sim);
}

function soak(seed) {
  const r = rng(seed), sim = createSim({ set: 1 });
  if (MODE === 'stage') {
    attachStage(sim, 1);
    const from = ['S1', 'S2', 'S3', 'S4', 'S4', 'S4'][seed % 6];
    jumpTo(sim, from, from === 'S4' ? (seed % 6) - 2 : 1);
  }
  const play = makePlayer(r, setInput), m = { slow: 0, since: 0 };
  for (let i = 0; i < SEC / STEP && !(sim.stage && sim.stage.trans.clears); i++) {
    play(sim);
    step(sim);
    if (watch(sim, m, `soak ${seed}`)) break;
  }
  tally(sim);
}

function swap() {
  const key = (s) => [s.ax, s.ay, s.bx, s.by].map((v) => v.toFixed(3)).join();
  const sim = createSim({ set: 0 });
  const before = sim.set.segments;
  mountSet(sim, 1);
  const after = sim.set.segments;
  const old = new Set(before.filter((s) => !s.fixed).map(key));
  const same = after.filter((s) => !s.fixed && old.has(key(s))).map((s) => s.id);
  const targets = sim.targets.length;
  mountSet(sim, 0);
  if (same.length || sim.targets.length || !targets || SETS.length !== 2) fails.push({ kind: 'swap', same, left: sim.targets.length });
  console.log(JSON.stringify({ before: before.map((s) => s.id), after: after.map((s) => s.id), fixed: after.filter((s) => s.fixed).map((s) => s.id), same }));
}

if (MODE === 'swap') swap();
else for (let s = FIRST; s < FIRST + COUNT; s++) (MODE === 'rain' ? rain : soak)(s);
const total = Object.values(zone).reduce((a, n) => a + n, 0) || 1;
const share = Object.fromEntries(Object.entries(zone).map(([k, v]) => [k, +((100 * v) / total).toFixed(1)]));
console.log(JSON.stringify({ mode: MODE, seeds: COUNT, sec: SEC, thrown, launches, share, ev, fails: fails.length, sample: fails.slice(0, 6) }));
console.log(fails.length ? 'TERRAIN_FAIL' : 'TERRAIN_PASS');
process.exit(fails.length ? 1 : 0);
