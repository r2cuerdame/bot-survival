import { createSim, step, setInput, penetration, targetPenetration, flipperPose } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { SCOOP } from '../js/transition.js';
import { STEP, MAX_SPEED, FLIPPER, W, H, BALL_R } from '../js/table.js';

const SET = +(process.env.SET || 0);
const [FLIP_PART, FLIP_PARTS] = (process.env.FLIP_PART || '0/1').split('/').map(Number);
const fails = [];
const counts = { runs: 0, steps: 0 };

function monitor(sim, st, label) {
  const b = sim.ball;
  if (b.mode === 'drained') {
    if (!st.drainChecked) {
      st.drainChecked = true;
      if (b.x < 200 || b.x > 340) fail('out', sim, label, 'drain x');
    }
    return;
  }
  st.drainChecked = false;
  if (sim.stage && sim.events.at(-1)?.ev === 'transitionLoss') return fail('transitionLoss', sim, label);
  if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) return fail('nan', sim, label);
  if (b.x < 0 || b.x > W || b.y < -10) return fail('out', sim, label);
  const pen = Math.max(penetration(sim, b), targetPenetration(sim, b));
  if (pen > 0.5) return fail('tunnel', sim, label, `pen ${pen.toFixed(2)}`);
  for (const f of Object.values(sim.flippers)) {
    const p = flipperPose(f);
    const abx = p.tx - p.px, aby = p.ty - p.py;
    let t = ((b.x - p.px) * abx + (b.y - p.py) * aby) / (abx * abx + aby * aby);
    t = Math.max(0, Math.min(1, t));
    const rad = FLIPPER.rp + (FLIPPER.rt - FLIPPER.rp) * t;
    const d = Math.hypot(b.x - (p.px + abx * t), b.y - (p.py + aby * t));
    if (rad + BALL_R - d > 0.5) return fail('tunnel', sim, label, `flipper ${f.side} ${(rad + BALL_R - d).toFixed(2)}`);
  }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_SPEED + 1) return fail('velocityDivergence', sim, label);
  const cradled = Object.values(sim.flippers).some((f) => f.held && f.touch);
  if (b.mode === 'field' && sp < 5 && !cradled) {
    st.slow += STEP;
    if (st.slow >= 1.5) return fail('stuck', sim, label);
  } else st.slow = 0;
  if (b.mode === 'field' && sim.t - sim.contactAt.flipper > 30 && sim.t - st.fieldSince > 30) return fail('stall', sim, label);
  if (b.mode !== 'field') st.fieldSince = sim.t;
}

function fail(kind, sim, label, note = '') {
  const b = sim.ball;
  fails.push({ kind, label, t: +sim.t.toFixed(4), x: +b.x.toFixed(2), y: +b.y.toFixed(2), vx: +b.vx.toFixed(1), vy: +b.vy.toFixed(1), note });
  return true;
}

function run(sim, seconds, label, ctl) {
  const st = { slow: 0, fieldSince: 0, drainChecked: false };
  const n = Math.round(seconds / STEP);
  counts.runs++;
  for (let i = 0; i < n; i++) {
    if (ctl) ctl(sim, i);
    step(sim);
    counts.steps++;
    if (monitor(sim, st, label)) return false;
  }
  return true;
}

function launch(sim, power) {
  setInput(sim, 'P', true);
  const k = Math.round(power / STEP);
  for (let i = 0; i < k; i++) step(sim);
  setInput(sim, 'P', false);
}

const routes = { R0: 0, R1: 0, R1miss: [] };
for (let i = 0; i <= 30; i++) {
  const power = i / 30;
  const sim = createSim({ set: SET });
  launch(sim, power);
  run(sim, 6, `launch ${power.toFixed(3)}`);
  const evs = sim.events.map((e) => e.ev);
  if (power < 0.15) {
    if (!evs.includes('gate.lane.pass') && sim.ball.mode === 'lane') routes.R0++;
    else routes.R1miss.push(`R0 ${power.toFixed(2)}`);
  } else {
    const g = evs.indexOf('gate.lane.pass'), r = evs.indexOf('rollover.01.pass');
    if (g >= 0 && r > g) routes.R1++;
    else routes.R1miss.push(`R1 ${power.toFixed(2)} ${evs.join(',')}`);
  }
}

function placeOnFlipper(sim, side, ratio, speed) {
  const f = sim.flippers[side];
  const p = flipperPose(f);
  const ux = (p.tx - p.px) / FLIPPER.len, uy = (p.ty - p.py) / FLIPPER.len;
  const nx = f.side === 'L' ? uy : -uy, ny = f.side === 'L' ? -ux : ux;
  const rad = FLIPPER.rp + (FLIPPER.rt - FLIPPER.rp) * ratio;
  const b = sim.ball;
  b.mode = 'field';
  b.x = p.px + ux * FLIPPER.len * ratio + nx * (rad + BALL_R + 0.2);
  b.y = p.py + uy * FLIPPER.len * ratio + ny * (rad + BALL_R + 0.2);
  b.vx = ux * speed;
  b.vy = uy * speed;
}

const hitStats = { runs: 0, upward: 0, reachedStage: 0, scoop: 0 };
for (const side of (process.env.SKIP_FLIP ? [] : process.env.FLIP_SIDE ? [process.env.FLIP_SIDE] : ['L', 'R'])) {
  for (let ri = 0; ri < 31; ri++) {
    if (ri % FLIP_PARTS !== FLIP_PART) continue;
    const ratio = 0.1 + (0.9 * ri) / 30;
    for (let vi = 0; vi < 7; vi++) {
      const speed = vi * 100;
      for (let di = 0; di < 14; di++) {
        const delay = di * 0.01;
        const sim = createSim({ set: SET });
        placeOnFlipper(sim, side, ratio, speed);
        const pressAt = Math.round(delay / STEP), releaseAt = pressAt + Math.round(0.25 / STEP);
        let minY = sim.ball.y, scoop = false;
        const ok = run(sim, 2.5, `flip ${side} r${ratio.toFixed(2)} v${speed} d${delay.toFixed(2)}`, (s, i) => {
          if (i === pressAt) setInput(s, side, true);
          if (i === releaseAt) setInput(s, side, false);
          if (Math.hypot(s.ball.x - SCOOP.x, s.ball.y - SCOOP.y) < SCOOP.r) scoop = true;
          if (s.ball.mode === 'field') minY = Math.min(minY, s.ball.y);
        });
        hitStats.runs++;
        if (scoop) hitStats.scoop++;
        if (sim.events.some((e) => e.ev === `flipper.${side}.hit`)) hitStats.upward++;
        if (minY < 420) hitStats.reachedStage++;
        if (!ok) continue;
      }
    }
  }
}

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const soak = { seeds: 0, seconds: 0, launches: 0, drains: 0, waveClears: 0, events: {} };
const SOAK_SEEDS = +(process.env.SOAK_SEEDS || 20);
const SOAK_SEC = +(process.env.SOAK_SEC || 60);
for (let seed = 1; seed <= SOAK_SEEDS; seed++) {
  const r = rng(seed);
  const sim = createSim({ set: SET });
  attachStage(sim, SET);
  let next = { L: 0, R: 0, P: 0 };
  run(sim, SOAK_SEC, `soak seed ${seed}`, (s, i) => {
    const t = s.t;
    const b = s.ball;
    for (const side of ['L', 'R']) {
      const f = s.flippers[side];
      const near = b.mode === 'field' && b.y > 760 && (side === 'L' ? b.x < 280 : b.x > 260);
      if (t >= next[side]) {
        if (f.held) { setInput(s, side, false); next[side] = t + 0.05 + r() * 0.4; }
        else if (near || r() < 0.08) { setInput(s, side, true); next[side] = t + 0.01 + r() * 0.24; }
        else next[side] = t + 0.02;
      }
    }
    if (b.mode === 'lane' && Math.abs(b.vy) < 1 && !s.plunger.held && t >= next.P) {
      setInput(s, 'P', true);
      next.P = t + r() * 1.0;
    } else if (s.plunger.held && t >= next.P) {
      setInput(s, 'P', false);
      next.P = t + 0.5;
    }
  });
  soak.seeds++;
  soak.seconds += SOAK_SEC;
  soak.launches += sim.stats.launches;
  soak.drains += sim.stats.drains;
  soak.waveClears += sim.stage.waveClears;
  for (const e of sim.events) soak.events[e.ev] = (soak.events[e.ev] || 0) + 1;
}

const barrage = {};
const BARRAGE_SEEDS = +(process.env.BARRAGE_SEEDS || 8);
for (const [name, state, phase] of [['S1', 'S1'], ['S2', 'S2'], ['S3', 'S3'], ['S4-1', 'S4', 1], ['S4-2', 'S4', 2], ['S4-3', 'S4', 3], ['S5', 'S5']].filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))) {
  const sum = barrage[name] = { throws: 0, events: {} };
  for (let seed = 1; seed <= BARRAGE_SEEDS; seed++) {
    const r = rng(seed * 7919);
    const sim = createSim({ set: SET });
    attachStage(sim, SET);
    sim.ball.mode = 'drained';
    sim.ball.x = 270;
    sim.respawnAt = 1e9;
    jumpTo(sim, state, phase);
    if (state === 'S5') sim.ball = { ...sim.ball, mode: 'field', x: 80 + r() * 380, y: 150 + r() * 250, vx: (r() - 0.5) * 1200, vy: (r() - 0.5) * 1200 };
    let next = state === 'S4' ? 3.2 : 0.8;
    run(sim, 45, `barrage ${name} seed ${seed}`, (s) => {
      if (s.t < next) return;
      if (s.stage.trans.mode !== 'off') return;
      if (state === 'S5') jumpTo(s, 'S5');
      next = s.t + 1.5 + r() * 2;
      const b = { ...s.ball, mode: 'field', gatePassed: true, angPrev: null };
      for (let k = 0; k < 50; k++) {
        b.x = 60 + r() * 420;
        b.y = r() < 0.5 ? 60 + r() * 100 : 380 + r() * 60;
        if (targetPenetration(s, b) <= 0 && penetration(s, b) <= 0 && Math.hypot(b.x - 270, b.y - 268) < 230) break;
      }
      const a = Math.atan2(230 - b.y, 270 + (r() - 0.5) * 180 - b.x);
      const v = r() * 1600;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      s.ball = b;
      s.contactAt.flipper = s.t;
      sum.throws++;
    });
    for (const e of sim.events) if (/^(shutter|piston|turret|turntable|hand|boss|steam|scoop|wall|wait|led|shot\.graze)/.test(e.ev)) sum.events[e.ev] = (sum.events[e.ev] || 0) + 1;
  }
}

const byKind = {};
for (const f of fails) byKind[f.kind] = (byKind[f.kind] || 0) + 1;
console.log(JSON.stringify({ counts, routes, hitStats, soak, barrage, failures: byKind, sample: fails.slice(0, 8) }, null, 1));
if (fails.length || routes.R1miss.length) {
  console.log('PHYSICS_FAIL');
  process.exit(1);
}
console.log('PHYSICS_PASS');
