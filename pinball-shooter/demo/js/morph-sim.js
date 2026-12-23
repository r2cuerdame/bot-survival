import { W, WALL_L, WALL_R, LANE, E, FRICTION, RAILS, APRON } from './table.js';
import { TOWER } from './tower.js';
import { createSim, emit, targetContact, spawnBall } from './physics.js';
import { PARTS, poseOf, place, BLOCK, ARCH2 } from './morph-parts.js';

const seg = (id, a, b, o = {}) => ({ id, ax: a[0], ay: a[1], bx: b[0], by: b[1], e: o.e ?? E.wall, f: o.f ?? FRICTION.wall, kind: o.kind || 'wall', fixed: true });
const chain = (id, pts, o) => pts.slice(1).map((p, i) => seg(`${id}.${i + 1}`, pts[i], p, o));
const M = TOWER.mouth;
export const ROOF = [[WALL_L, 150], [80, 60], [270, 24], [460, 60], [WALL_R, 150]];

export const FRAME = {
  name: 'morph', arch: null, laneTop: M.laneTop,
  gate: { id: 'GT', a: [LANE.inner, M.laneTop], b: M.gateTop },
  rollover: { line: M.line }, slings: [], bumpers: [], shutters: [], pistons: [], movers: null,
  segments: [
    seg('wallL', ROOF[0], RAILS.L[0], { f: 0.02 }),
    seg('railL', ...RAILS.L, { kind: 'rail' }),
    seg('wallR', [WALL_R, ROOF[4][1]], [WALL_R, LANE.floor]),
    seg('laneWall', [LANE.inner, M.laneTop], [LANE.inner, LANE.floor]),
    seg('laneFloor', [LANE.inner, LANE.floor], [WALL_R, LANE.floor], { e: 0.1 }),
    seg('railR', ...RAILS.R, { kind: 'rail' }),
    seg('apronL', ...APRON.L),
    seg('apronR', ...APRON.R),
    ...chain('roof', ROOF),
    ...chain('mouthTop', M.top, { e: 0.2, f: 0.02 }),
    ...chain('mouth', M.under, { e: 0.1, f: 0.02 }),
  ],
};

export const TIME = { warn: 0.8, top: 0.7, spine: 0.7, block: 1.15 };
const REACH = 40, RESCUE = 0.6;
const PINCH = { slack: 0.3, wait: 0.2, back: 0.35, clear: 0.85, snap: 1.7, pad: 2 };

function nearest(b, s) {
  const dx = s.bx - s.ax, dy = s.by - s.ay;
  const u = Math.max(0, Math.min(1, ((b.x - s.ax) * dx + (b.y - s.ay) * dy) / (dx * dx + dy * dy)));
  return [s.ax + dx * u, s.ay + dy * u];
}

export function relax(sim, b, pad = 0, rounds = 12) {
  const p = { x: b.x, y: b.y, r: b.r + pad };
  let worst = 0;
  for (let k = 0; k < rounds; k++) {
    worst = 0;
    for (const t of sim.targets) {
      if (!t.solid) continue;
      const c = targetContact(t, p);
      if (c.depth <= 0) continue;
      worst = Math.max(worst, c.depth);
      p.x += c.nx * c.depth;
      p.y += c.ny * c.depth;
    }
    for (const s of sim.set.segments) {
      const [cx, cy] = nearest(p, s), dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d >= p.r || d < 1e-6) continue;
      worst = Math.max(worst, p.r - d);
      p.x = cx + (dx / d) * p.r;
      p.y = cy + (dy / d) * p.r;
    }
    if (worst < PINCH.slack) break;
  }
  return { worst, x: p.x, y: p.y };
}

function buildParts(mo) {
  const targets = [];
  for (const def of PARTS) {
    const part = { ...def, pose: poseOf(def.id, def.side, mo.g), group: /^(wing|deck)/.test(def.id) ? (def.side > 0 ? 'L' : 'R') : def.id === 'spine' ? 'S' : 'T', bodyT: [], foeT: [] };
    const make = (id, local, extra) => {
      const t = { id, poly: [], local, solid: true, e: def.e ?? 0.35, f: def.f ?? 0.02, svx: 0, svy: 0, off: false, mid: [0, 0], span: 0, still: { x: 0, y: 0, w: 0 }, ...extra };
      t.mid = local.reduce((s, q) => [s[0] + q[0] / local.length, s[1] + q[1] / local.length], [0, 0]);
      t.span = Math.max(...local.map((q) => Math.hypot(q[0] - t.mid[0], q[1] - t.mid[1])));
      targets.push(t);
      return t;
    };
    def.bodies.forEach((p, i) => part.bodyT.push(make(`${def.id}.${i}`, p, {})));
    for (const f of def.foes) {
      const t = make(f.id, f.poly, { e: 0.45, foe: true, part, n: [f.nx, f.ny] });
      t.onHit = (sim, jn, v) => { if (mo.onFoe) mo.onFoe(sim, t, jn, v); };
      part.foeT.push(t);
    }
    part.all = [...part.bodyT, ...part.foeT];
    mo.parts.push(part);
  }
  return targets;
}

function setPart(part, pose, dt) {
  const o = part.pose;
  const vx = dt ? (pose.x - o.x) / dt : 0, vy = dt ? (pose.y - o.y) / dt : 0, w = dt ? (pose.a - o.a) / dt : 0;
  part.pose = pose;
  for (const t of part.all) {
    place(t.local, pose, t.poly);
    t.svx = vx;
    t.svy = vy;
    if (Math.abs(w) > 1e-6) {
      t.still.x = pose.x - vy / w;
      t.still.y = pose.y + vx / w;
      t.still.w = w;
      t.spin = t.still;
    } else t.spin = null;
  }
  part.moving = vx !== 0 || vy !== 0 || w !== 0;
}

// A panel slides down from each arch foot to the block below it, so the opening board leaves no hole beside the arch.
const SKIRT = { deep: 12, in: ARCH2.r, out: ARCH2.r + ARCH2.wall };
const skirtX = (side) => [ARCH2.cx - side * SKIRT.in, ARCH2.cx - side * SKIRT.out].sort((a, b) => a - b);

function buildSkirts(mo) {
  mo.skirts = [1, -1].map((side) => {
    const [l, r] = skirtX(side), y = ARCH2.foot;
    return { id: `skirt${side > 0 ? 'L' : 'R'}`, side, group: side > 0 ? 'L' : 'R', poly: [[l, y], [r, y], [r, y], [l, y]], solid: false, e: 0.1, f: 0.01, svx: 0, svy: 0, spin: null };
  });
  return mo.skirts;
}

function setSkirts(mo) {
  for (const t of mo.skirts) {
    const x = (t.poly[0][0] + t.poly[1][0]) / 2;
    let top = Infinity;
    for (const p of mo.parts) {
      if (p.group !== t.group) continue;
      const q = p.bodyT[0].poly;
      q.forEach(([ax, ay], i) => {
        const [bx, by] = q[(i + 1) % q.length];
        if ((ax - x) * (bx - x) < 0) top = Math.min(top, ay + ((x - ax) / (bx - ax)) * (by - ay));
      });
    }
    const low = Number.isFinite(top) ? Math.max(ARCH2.foot, top + SKIRT.deep) : ARCH2.foot;
    t.poly[2][1] = t.poly[3][1] = low;
    t.solid = mo.g.top >= 1 && low > ARCH2.foot + 1;
  }
}

export function cull(sim) {
  setSkirts(sim.morph);
  const b = sim.ball;
  for (const p of sim.morph.parts) {
    const c = Math.cos(p.pose.a), s = Math.sin(p.pose.a);
    for (const t of p.all) {
      const dx = p.pose.x + c * t.mid[0] - s * t.mid[1] - b.x, dy = p.pose.y + s * t.mid[0] + c * t.mid[1] - b.y, d = t.span + b.r + REACH;
      t.solid = !t.off && dx * dx + dy * dy < d * d;
    }
  }
}

export function foeWay(t) {
  const { a } = t.part.pose, [x, y] = t.n;
  return [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
}

export const foeAt = (t) => t.poly.reduce((s, p) => [s[0] + p[0] / t.poly.length, s[1] + p[1] / t.poly.length], [0, 0]);

export function tips(mo) {
  return ['deckL', 'deckR'].map((id) => {
    const part = mo.parts.find((p) => p.id === id), t = part.bodyT[0];
    return place([[part.side * BLOCK.deck, 0]], part.pose)[0].concat(t.id);
  });
}

export const gap = (mo) => { const [l, r] = tips(mo); return r[0] - l[0]; };

export function behind(mo, b) {
  if (b.mode !== 'field') return false;
  if (mo.g.top >= 1 && Math.abs(b.x - ARCH2.cx) < SKIRT.in && gap(mo) > 0) return false;
  return mo.parts.some((p) => {
    if (p.group !== 'L' && p.group !== 'R') return false;
    const c = Math.cos(p.pose.a), s = Math.sin(p.pose.a), dx = b.x - p.pose.x, dy = b.y - p.pose.y;
    const x = (c * dx + s * dy) * p.side, y = -s * dx + c * dy;
    if (p.piece !== 'deck') return x > -20 && x < BLOCK.wing && y < 2 - BLOCK.thick;
    return x > 0 && x < BLOCK.deck && y < 2 - BLOCK.thick * Math.min(1, x / BLOCK.notch);
  });
}

function goals(sim, mo, b) {
  const { g } = mo, live = b.mode === 'field';
  if (mo.want === 'B') {
    const up = g.top >= 1;
    return { T: 1, L: up ? 1 : g.L, R: up ? 1 : g.R, S: up && Math.min(g.L, g.R) > 0.72 ? 1 : g.spine };
  }
  const free = g.spine <= 0, shut = g.L <= 0 && g.R <= 0, open = gap(mo) > 15;
  const low = Math.max(...tips(mo).map((t) => t[1]));
  const ahead = b.y + Math.min(0, b.vy) * 0.05;
  const was = mo.closing;
  if (!open) mo.closing = true;
  else if (!live) mo.closing = true;
  else if (mo.closing) mo.closing = ahead > low + 24;
  else mo.closing = g.L >= 1 && g.R >= 1 && ahead > 610;
  if (was !== mo.closing) mo.turnAt = sim.t;
  const to = mo.closing ? 0 : 1;
  return { S: 0, L: free ? to : g.L, R: free ? to : g.R, T: shut ? 0 : g.top };
}

const KEY = { L: 'L', R: 'R', S: 'spine', T: 'top' };
const RATE = { L: 1 / TIME.block, R: 1 / TIME.block, S: 1 / TIME.spine, T: 1 / TIME.top };

function moveGroup(sim, mo, id, goal, dt) {
  const k = KEY[id], h = mo.hold[id], b = sim.ball, parts = mo.parts.filter((p) => p.group === id);
  let dir = Math.sign(goal - mo.g[k]);
  if (sim.t < h.back) dir = -h.dir;
  const was = mo.g[k];
  const swing = id === 'L' || id === 'R', back = sim.t < h.back;
  const rate = RATE[id] * (back ? 0.6 : swing && gap(mo) > 15 ? PINCH.snap : 1);
  const raw = was + dir * rate * dt;
  const next = back ? Math.max(0, Math.min(1, raw)) : dir > 0 ? Math.min(goal, raw) : dir < 0 ? Math.max(goal, raw) : was;
  if (next === was) {
    for (const p of parts) if (p.moving) setPart(p, p.pose, 0);
    return;
  }
  mo.g[k] = next;
  const old = parts.map((p) => p.pose);
  for (const p of parts) setPart(p, poseOf(p.id, p.side, mo.g), dt);
  const pad = back ? 0 : PINCH.pad;
  if (b.mode !== 'field' || !parts.some((p) => p.all.some((t) => t.solid && targetContact(t, b).depth > -pad))) return;
  if (relax(sim, b, pad).worst < PINCH.slack) { h.since = null; return; }
  mo.g[k] = was;
  parts.forEach((p, i) => { p.pose = old[i]; setPart(p, old[i], 0); });
  mo.pinches += 1;
  h.since ??= sim.t;
  if (sim.t >= h.back && sim.t - h.since > PINCH.wait) {
    h.dir = dir;
    h.back = sim.t + (id === 'L' || id === 'R' ? PINCH.clear : PINCH.back);
    h.since = null;
  }
}

function tick(sim, mo, dt) {
  if (mo.state === 'warn' && sim.t - mo.at >= TIME.warn) {
    mo.state = 'move';
    mo.movedAt = sim.t;
    mo.want = mo.next;
    mo.closing = false;
    emit(sim, 'morph.move', mo.next);
  }
  mo.spine.group = mo.g.spine > 0 || mo.g.top >= 1 ? 'S' : 'T';
  const go = mo.state === 'move' ? goals(sim, mo, sim.ball) : { L: mo.g.L, R: mo.g.R, S: mo.g.spine, T: mo.g.top };
  for (const id of ['T', 'L', 'R', 'S']) moveGroup(sim, mo, id, go[id], dt);
  cull(sim);
  if (!behind(mo, sim.ball)) mo.lostAt = sim.t;
  else if (sim.t - mo.lostAt > RESCUE) {
    mo.rescues += 1;
    emit(sim, 'morph.rescue', 'BALL');
    spawnBall(sim);
  }
  if (mo.state !== 'move') return;
  const end = mo.want === 'B' ? 1 : 0;
  if (Object.values(mo.g).every((v) => v === end)) {
    mo.state = 'rest';
    mo.shape = mo.want;
    mo.took.push(sim.t - mo.movedAt);
    emit(sim, 'morph.lock', mo.shape);
  }
}

export function startMorph(sim, to = sim.morph.shape === 'A' ? 'B' : 'A') {
  const mo = sim.morph;
  if (mo.state !== 'rest' || to === mo.shape) return false;
  Object.assign(mo, { state: 'warn', next: to, at: sim.t });
  emit(sim, 'morph.warn', to);
  return true;
}

export function createMorph(opts = {}) {
  const sim = createSim(), v = opts.shape === 'B' ? 1 : 0;
  const hold = () => ({ since: null, back: -9, dir: 0 });
  const mo = { shape: v ? 'B' : 'A', want: v ? 'B' : 'A', next: null, state: 'rest', at: 0, movedAt: 0, g: { L: v, R: v, spine: v, top: v }, hold: { L: hold(), R: hold(), S: hold(), T: hold() }, parts: [], took: [], pinches: 0, rescues: 0, lostAt: 0, closing: false, onFoe: null };
  sim.set = FRAME;
  sim.bumpers = FRAME.bumpers;
  sim.morph = mo;
  const targets = [...buildParts(mo), ...buildSkirts(mo)];
  mo.spine = mo.parts.find((p) => p.id === 'spine');
  for (const p of mo.parts) setPart(p, p.pose, 0);
  sim.movers = { targets, tick: (s, dt) => tick(s, mo, dt) };
  sim.targets.push(...targets);
  sim.tickers.push((s) => {
    if (mo.state !== 'move' || s.ball.mode !== 'field') return;
    const e = relax(s, s.ball, 0, 80);
    if (e.worst < 1) Object.assign(s.ball, { x: e.x, y: e.y });
  });
  return sim;
}

export const foes = (sim) => sim.targets.filter((t) => t.foe);
