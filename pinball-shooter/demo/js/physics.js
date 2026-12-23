import { H, BALL_R, GRAVITY, STEP, MAX_SPEED, LANE, FLIPPER, E, FRICTION, KICK, DRAIN, PLUNGER } from './table.js';
import { SETS } from './sets.js';

export function createSim(opts = {}) {
  const sim = {
    t: 0,
    ball: null,
    flippers: {
      L: { side: 'L', a: FLIPPER.rest, w: 0, held: false, touch: false },
      R: { side: 'R', a: FLIPPER.rest, w: 0, held: false, touch: false },
    },
    plunger: { held: false, pull: 0, power: 0 },
    events: [],
    log: opts.log || null,
    respawnAt: 0,
    holdBall: false,
    stats: { launches: 0, drains: 0 },
    bumperFlash: [0, 0, 0],
    bumperJn: [0, 0, 0],
    slingFlash: { SL: 0, SR: 0 },
    contactAt: { flipper: 0 },
    targets: [],
    tickers: [],
    listeners: [],
    movers: null,
  };
  mountSet(sim, opts.set || 0);
  spawnBall(sim);
  return sim;
}

export function mountSet(sim, n) {
  const set = SETS[n];
  if (sim.movers) sim.targets = sim.targets.filter((t) => !sim.movers.targets.includes(t));
  sim.set = set;
  sim.bumpers = set.bumpers;
  sim.movers = set.movers ? set.movers(sim) : null;
  if (sim.movers) sim.targets.push(...sim.movers.targets);
}

export function spawnBall(sim) {
  sim.ball = { x: LANE.x, y: PLUNGER.rest, vx: 0, vy: 0, r: BALL_R, mode: 'lane', angPrev: null, gatePassed: false, roPassed: false };
}

function emit(sim, ev, part, extra = {}) {
  const e = { t: +sim.t.toFixed(5), ev, part, ...extra };
  sim.events.push(e);
  if (sim.log) sim.log(e);
  for (const fn of sim.listeners) fn(e, sim);
}

export { emit };

export function flipperPose(f) {
  const p = FLIPPER[f.side];
  const s = f.side === 'L' ? 1 : -1;
  const tx = p.x + s * FLIPPER.len * Math.cos(f.a);
  const ty = p.y + FLIPPER.len * Math.sin(f.a);
  return { px: p.x, py: p.y, tx, ty, s };
}

export function setInput(sim, key, down) {
  if (key === 'L' || key === 'R') {
    const f = sim.flippers[key];
    if (f.held !== down) emit(sim, down ? `flipper.${key}.up` : `flipper.${key}.down`, 'F' + key);
    f.held = down;
  } else if (key === 'P') {
    const pl = sim.plunger;
    if (down && !pl.held) {
      pl.held = true;
      pl.pull = 0;
      emit(sim, 'plunger.pull', 'PL');
    } else if (!down && pl.held) {
      pl.held = false;
      pl.power = Math.min(1, pl.pull);
      emit(sim, 'plunger.release', 'PL', { power: +pl.power.toFixed(3) });
      fire(sim, pl.power);
      pl.pull = 0;
    }
  }
}

export function launchSpeed(power) {
  if (power < 0.15) return (power / 0.15) * 700;
  return 1350 + ((power - 0.15) / 0.85) * 650;
}

function fire(sim, power) {
  const b = sim.ball;
  if (!b || b.mode !== 'lane' || sim.holdBall) return;
  if (b.x < LANE.inner || b.y < PLUNGER.rest - 12 || Math.abs(b.vy) > 40) return;
  const v = launchSpeed(power);
  b.vy = -v;
  b.vx = 0;
  sim.stats.launches++;
  emit(sim, 'plunger.hit', 'PL', { jn: +v.toFixed(1), power: +power.toFixed(3) });
}

function updateFlipper(f, dt) {
  const target = f.held ? FLIPPER.up : FLIPPER.rest;
  const speed = f.held ? FLIPPER.upSpeed : FLIPPER.downSpeed;
  const prev = f.a;
  if (f.a > target) f.a = Math.max(target, f.a - speed * dt);
  else if (f.a < target) f.a = Math.min(target, f.a + speed * dt);
  f.w = (f.a - prev) / dt;
}

function resolve(b, nx, ny, o) {
  const svx = o.svx || 0, svy = o.svy || 0;
  const rvx = b.vx - svx;
  const rvy = b.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0;
  let tx = rvx - vn * nx;
  let ty = rvy - vn * ny;
  let out = -vn * (o.e ?? E.wall);
  if (o.kick && -vn >= (o.kickMin || 0)) out = Math.max(out, o.kick);
  const vt = Math.hypot(tx, ty);
  if (vt > 1e-9) {
    const k = Math.max(0, vt - (o.f ?? FRICTION.wall) * -vn) / vt;
    tx *= k;
    ty *= k;
  }
  b.vx = tx + nx * out + svx;
  b.vy = ty + ny * out + svy;
  return out - vn;
}

function closest(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const l2 = abx * abx + aby * aby;
  let t = l2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return [ax + abx * t, ay + aby * t, t];
}

function pushFrom(b, cx, cy, min, fnx, fny) {
  const dx = b.x - cx, dy = b.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return null;
  const d = Math.sqrt(d2);
  const nx = d > 1e-6 ? dx / d : fnx;
  const ny = d > 1e-6 ? dy / d : fny;
  b.x = cx + nx * min;
  b.y = cy + ny * min;
  return [nx, ny];
}

function railContact(sim, jn, x, y) {
  sim.contactAt.rail = sim.t;
  if (jn < 150 || sim.t - (sim.railHitAt ?? -9) < 0.06) return;
  sim.railHitAt = sim.t;
  emit(sim, 'rail.hit', 'WALL', { jn: +jn.toFixed(1), x: +x.toFixed(1), y: +y.toFixed(1) });
}

const PERCH = 20;
const perched = (b, corner) => corner && Math.hypot(b.vx, b.vy) < PERCH;

function collideStatic(sim, b) {
  for (const s of sim.set.segments) {
    const [cx, cy, at] = closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
    const n = pushFrom(b, cx, cy, b.r, -(s.by - s.ay), s.bx - s.ax);
    if (!n) continue;
    if (s.kind === 'sling') {
      const jn = resolve(b, n[0], n[1], { e: s.e, f: s.f, kick: KICK.sling, kickMin: KICK.slingMin });
      if (jn > KICK.slingMin) {
        const id = s.id.slice(0, 2);
        sim.slingFlash[id] = sim.t;
        emit(sim, `sling.${id === 'SL' ? 'L' : 'R'}.hit`, id, { jn: +jn.toFixed(1), x: +cx.toFixed(1), y: +cy.toFixed(1) });
      }
    } else railContact(sim, resolve(b, n[0], n[1], { e: s.e, f: perched(b, at === 0 || at === 1) ? 0 : s.f }), cx, cy);
  }
  const ARCH = sim.set.arch;
  if (ARCH && b.y < ARCH.cy) {
    const dx = b.x - ARCH.cx, dy = b.y - ARCH.cy;
    const d = Math.hypot(dx, dy);
    const lim = ARCH.r - b.r;
    if (d > lim) {
      const nx = -dx / d, ny = -dy / d;
      b.x = ARCH.cx - nx * lim;
      b.y = ARCH.cy - ny * lim;
      railContact(sim, resolve(b, nx, ny, { e: 0.15, f: FRICTION.arch }), b.x, b.y);
    }
  }
}

function collideGate(sim, b) {
  const g = sim.set.gate, laneTop = sim.set.laneTop;
  const ex = g.b[0] - g.a[0], ey = g.b[1] - g.a[1];
  const l = Math.hypot(ex, ey);
  const nx = ey / l, ny = -ex / l;
  const side = (b.x - g.a[0]) * nx + (b.y - g.a[1]) * ny;
  if (b.x > LANE.inner - 2 && b.y < laneTop - 2 && !b.gatePassed && b.mode === 'field') {
    b.gatePassed = true;
    sim.gateAt = sim.t;
    emit(sim, 'gate.lane.pass', 'GT');
  }
  if (side <= 0) return;
  const [cx, cy] = closest(b.x, b.y, g.a[0], g.a[1], g.b[0], g.b[1]);
  const n = pushFrom(b, cx, cy, b.r, nx, ny);
  if (!n) return;
  if (n[0] * nx + n[1] * ny < 0) return;
  resolve(b, n[0], n[1], { e: E.gate, f: 0.01 });
}

function collideBumpers(sim, b) {
  sim.bumpers.forEach((bp, i) => {
    const n = pushFrom(b, bp.x, bp.y, bp.r + b.r, 0, -1);
    if (!n) return;
    const vIn = Math.hypot(b.vx, b.vy);
    const jn = resolve(b, n[0], n[1], { e: E.bumper, f: 0, kick: KICK.bumper, kickMin: 0 });
    if (jn > 0) {
      sim.bumperFlash[i] = sim.t;
      sim.bumperJn[i] = jn;
      emit(sim, `bumper.0${i + 1}.hit`, bp.id, { jn: +jn.toFixed(1), v: +vIn.toFixed(1) });
    }
  });
}

function collideFlipper(sim, b, f) {
  const p = flipperPose(f);
  const [cx, cy, t] = closest(b.x, b.y, p.px, p.py, p.tx, p.ty);
  const rad = FLIPPER.rp + (FLIPPER.rt - FLIPPER.rp) * t;
  const n = pushFrom(b, cx, cy, b.r + rad, 0, -1);
  if (!n) return false;
  const w = p.s * f.w;
  const qx = cx + n[0] * rad, qy = cy + n[1] * rad;
  const svx = -w * (qy - p.py), svy = w * (qx - p.px);
  const vIn = Math.hypot(b.vx, b.vy);
  const jn = resolve(b, n[0], n[1], { e: E.flipper, f: FRICTION.flipper, svx, svy });
  sim.contactAt.flipper = sim.t;
  if (jn > 120 && (!f.lastHit || sim.t - f.lastHit > 0.08)) {
    f.lastHit = sim.t;
    emit(sim, `flipper.${f.side}.hit`, 'F' + f.side, { jn: +jn.toFixed(1), v: +vIn.toFixed(1), x: +qx.toFixed(1), y: +qy.toFixed(1) });
  }
  return true;
}

export function targetContact(tg, b) {
  if (tg.cr) {
    const dx = b.x - tg.x, dy = b.y - tg.y;
    const d = Math.hypot(dx, dy);
    return { depth: tg.cr + b.r - d, nx: d > 1e-6 ? dx / d : 0, ny: d > 1e-6 ? dy / d : 1 };
  }
  const p = tg.poly || [
    [tg.x - tg.hw, tg.y - tg.hh], [tg.x + tg.hw, tg.y - tg.hh],
    [tg.x + tg.hw, tg.y + tg.hh], [tg.x - tg.hw, tg.y + tg.hh],
  ];
  let near = null, face = null;
  for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
    const l = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / l, ny = -(bx - ax) / l;
    const side = (b.x - ax) * nx + (b.y - ay) * ny;
    if (!face || side > face.side) face = { side, nx, ny };
    const [cx, cy, at] = closest(b.x, b.y, ax, ay, bx, by);
    const d = Math.hypot(b.x - cx, b.y - cy);
    if (!near || d < near.d) near = { d, cx, cy, corner: at === 0 || at === 1 };
  }
  if (face.side <= 1e-6) return { depth: b.r - face.side, nx: face.nx, ny: face.ny };
  return { depth: b.r - near.d, nx: (b.x - near.cx) / near.d, ny: (b.y - near.cy) / near.d, corner: near.corner };
}

function collideTargets(sim, b) {
  for (const tg of sim.targets) {
    if (!tg.solid) continue;
    const c = targetContact(tg, b);
    if (c.depth <= 0) continue;
    b.x += c.nx * c.depth;
    b.y += c.ny * c.depth;
    const vIn = Math.hypot(b.vx, b.vy);
    let svx = tg.svx || 0, svy = tg.svy || 0;
    if (tg.spin) {
      svx = -tg.spin.w * (b.y - c.ny * b.r - tg.spin.y);
      svy = tg.spin.w * (b.x - c.nx * b.r - tg.spin.x);
    }
    const jn = resolve(b, c.nx, c.ny, { e: tg.e ?? 0.45, f: perched(b, c.corner) ? 0 : tg.f ?? 0.05, svx, svy, kick: tg.kick });
    if (tg.onTouch) tg.onTouch(sim, c, jn);
    if (jn > 30 && tg.onHit) tg.onHit(sim, jn, vIn);
  }
}

function passRollover(sim, b) {
  b.roPassed = true;
  sim.roFlash = sim.t;
  emit(sim, 'rollover.01.pass', 'RO1');
}

function checkRollover(sim, b) {
  const { arc, line } = sim.set.rollover;
  if (line) {
    const prev = b.linePrev;
    b.linePrev = b.x;
    if (prev >= line.x && b.x < line.x && b.y > line.y0 && b.y < line.y1) passRollover(sim, b);
    return;
  }
  const ARCH = sim.set.arch;
  const RO1_ANG = Math.atan2(arc.y - ARCH.cy, arc.x - ARCH.cx);
  const dx = b.x - ARCH.cx, dy = b.y - ARCH.cy;
  if (dy >= 0 || Math.hypot(dx, dy) < 180) { b.angPrev = null; return; }
  const ang = Math.atan2(dy, dx);
  if (b.angPrev !== null && b.angPrev > RO1_ANG && ang <= RO1_ANG) passRollover(sim, b);
  b.angPrev = ang;
}

function stepBall(sim, b, dt) {
  b.vy += GRAVITY * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  collideStatic(sim, b);
  collideGate(sim, b);
  collideBumpers(sim, b);
  collideTargets(sim, b);
  sim.flippers.L.touch = collideFlipper(sim, b, sim.flippers.L);
  sim.flippers.R.touch = collideFlipper(sim, b, sim.flippers.R);
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_SPEED) {
    b.vx *= MAX_SPEED / sp;
    b.vy *= MAX_SPEED / sp;
  }
  if (b.mode === 'lane' && b.y < sim.set.laneTop - 20) b.mode = 'field';
  if (b.mode === 'field' && b.x > LANE.inner + b.r && b.y > sim.set.laneTop + 20) b.mode = 'lane';
  checkRollover(sim, b);
  if (b.y > H + 30) {
    b.mode = 'drained';
    sim.stats.drains++;
    emit(sim, 'drain', 'DR', { x: +b.x.toFixed(1) });
    sim.respawnAt = sim.t + 0.8;
  }
}

export function step(sim, dt = STEP) {
  sim.t += dt;
  for (const f of Object.values(sim.flippers)) updateFlipper(f, dt);
  const pl = sim.plunger;
  if (pl.held) pl.pull = Math.min(1, pl.pull + dt);
  if (sim.movers) sim.movers.tick(sim, dt);
  const b = sim.ball;
  if (b.mode === 'drained') {
    if (!sim.holdBall && sim.t >= sim.respawnAt) spawnBall(sim);
  } else if (b.mode !== 'held') stepBall(sim, b, dt);
  for (const fn of sim.tickers) fn(sim, dt);
}

export function advance(sim, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) step(sim);
}

export function penetration(sim, b) {
  let worst = 0;
  for (const s of sim.set.segments) {
    const [cx, cy] = closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
    const d = Math.hypot(b.x - cx, b.y - cy);
    worst = Math.max(worst, b.r - d);
  }
  for (const bp of sim.bumpers) worst = Math.max(worst, bp.r + b.r - Math.hypot(b.x - bp.x, b.y - bp.y));
  return worst;
}

export function targetPenetration(sim, b) {
  let worst = 0;
  for (const tg of sim.targets) if (tg.solid) worst = Math.max(worst, targetContact(tg, b).depth);
  return worst;
}

export { DRAIN };
