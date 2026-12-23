import { emit, targetContact } from './physics.js';
import { FLIPPER, RAILS, BALL_R } from './table.js';
import { createMorph, startMorph, foeWay, foeAt } from './morph-sim.js';

export const WAVES = [
  { shape: 'A', foes: ['DL1', 'DR1', 'WL1', 'WR1'] },
  { shape: 'B', foes: ['DL1', 'DR1', 'WL1', 'WR1', 'SL1', 'SR1'] },
  { shape: 'A', foes: ['DL1', 'DL2', 'DR1', 'DR2', 'WL1', 'WR1'] },
  { shape: 'B', foes: ['DL1', 'DL2', 'DR1', 'DR2', 'WL1', 'WR1', 'SL1', 'SR2'] },
];
export const LATCHES = { A: [['WL1'], ['DL2', 'DR2'], ['WR1']], B: [['WL1'], ['SL2', 'SR2'], ['WR1']] };
export const RULE = { grow: 6, foe: 500, sweep: 1000, latch: 800, shell: 100, tell: 0.55, gap: { A: 1.7, B: 1.3 }, speed: { A: 165, B: 130 }, r: 8, kick: 190, leaks: 6, backs: 2, near: 34, help: 5, line: 905, pop: 2 };

const otherOf = (s) => (s === 'A' ? 'B' : 'A');

export function createGame() {
  const sim = createMorph();
  const foes = Object.fromEntries(sim.targets.filter((t) => t.foe).map((t) => [t.id, t]));
  const game = { sim, foes, wave: 0, state: 'wave', since: 0, hitAt: 0, score: 0, shells: [], leaks: 0, lost: 0, slipAt: -9, slips: 0, latches: [], fireAt: 2.5, turn: 0, startAt: 0, endAt: 0, log: [], best: null };
  sim.game = game;
  for (const t of Object.values(foes)) Object.assign(t, { off: true, role: null, want: null, outAt: -9, downAt: -9, tellAt: -9 });
  for (const p of sim.morph.parts) for (const t of p.bodyT) t.onHit = (s, jn, v) => bodyHit(game, p, jn, v);
  sim.morph.onFoe = (s, t, jn, v) => foeHit(game, t, jn, v);
  sim.listeners.push((e) => { if (e.ev === 'morph.lock') locked(game); });
  sim.tickers.push((s, dt) => tick(game, dt));
  deploy(game, 0);
  return game;
}

function enter(game, state) {
  game.log.push([game.state, game.wave, +(game.sim.t - game.since).toFixed(2)]);
  game.state = state;
  game.since = game.sim.t;
}

function deploy(game, n) {
  game.wave = n;
  game.backs = 0;
  for (const t of Object.values(game.foes)) {
    t.want = WAVES[n] && WAVES[n].foes.includes(t.id) ? 'foe' : null;
    if (!t.want) hide(t);
  }
}

function hide(t) {
  t.off = true;
  t.solid = false;
  t.role = null;
}

function drop(game, t) {
  hide(t);
  t.want = null;
  t.downAt = game.sim.t;
}

function foeHit(game, t, jn, v) {
  if (t.off) return;
  const { sim } = game, x = foeAt(t)[0], bits = { jn: +jn.toFixed(1), v: +v.toFixed(1), x: +x.toFixed(1) };
  if (t.role === 'latch') return openLatch(game, game.latches.find((l) => l.ids.includes(t.id)), bits);
  const sweep = game.state === 'morph';
  t.sweep = sweep;
  game.score += sweep ? RULE.sweep : RULE.foe;
  game.hitAt = sim.t;
  drop(game, t);
  emit(sim, sweep ? 'foe.sweep' : 'foe.hit', t.id, bits);
  if (game.state === 'wave' && left(game) === 0) showLatches(game);
}

export const left = (game) => Object.values(game.foes).filter((t) => t.want === 'foe').length;
export const lateLatch = (game) => game.state === 'latch' && game.sim.t - game.since > RULE.grow;
export const lateFoe = (game) => game.state === 'wave' && game.sim.t - Math.max(game.hitAt, game.since) > RULE.help;

function showLatches(game) {
  enter(game, 'latch');
  game.latches = LATCHES[game.sim.morph.shape].map((ids) => ({ ids, open: false }));
  for (const l of game.latches) for (const id of l.ids) game.foes[id].want = 'latch';
  emit(game.sim, 'latch.show', 'LT');
}

function openLatch(game, l, bits) {
  if (!l || l.open) return;
  l.open = true;
  for (const id of l.ids) drop(game, game.foes[id]);
  game.score += RULE.latch;
  emit(game.sim, 'latch.open', l.ids[0], bits);
  if (game.latches.some((q) => !q.open)) return;
  enter(game, 'morph');
  game.shells = [];
  deploy(game, game.wave + 1);
  startMorph(game.sim, otherOf(game.sim.morph.shape));
}

function bodyHit(game, part, jn, v) {
  const b = game.sim.ball, reach = (t) => { const [x, y] = foeAt(t), [nx, ny] = foeWay(t), dx = b.x - x, dy = b.y - y; return dx * nx + dy * ny > -RULE.near && Math.abs(dx * ny - dy * nx) < RULE.near; };
  const late = lateLatch(game) || lateFoe(game);
  const t = Object.values(game.foes).find((q) => !q.off && (reach(q) && q.part === part || late && q.part.piece === part.piece));
  if (t) foeHit(game, t, jn, v);
}

function locked(game) {
  if (game.state !== 'morph') return;
  if (game.wave >= WAVES.length) {
    enter(game, 'clear');
    game.endAt = game.sim.t;
    game.sim.holdBall = true;
    const took = game.endAt - game.startAt;
    if (!game.best || took < game.best) game.best = took;
    emit(game.sim, 'game.clear', 'GM');
    return;
  }
  enter(game, 'wave');
  game.fireAt = game.sim.t + 1.2;
  if (left(game) === 0) showLatches(game);
}

export function restart(game) {
  if (game.state !== 'clear') return false;
  enter(game, 'wave');
  Object.assign(game, { score: 0, leaks: 0, lost: 0, slips: 0, shells: [], latches: [], startAt: game.sim.t, hitAt: game.sim.t, fireAt: game.sim.t + 2.5, launched: game.sim.stats.launches });
  game.sim.holdBall = false;
  deploy(game, 0);
  return true;
}

function popOut(game) {
  const { sim, foes } = game, b = sim.ball;
  for (const t of Object.values(foes)) {
    if (!t.want || !t.off || sim.t - t.downAt < 0.4) continue;
    if (b.mode === 'field' && targetContact(t, b).depth > -RULE.pop) continue;
    t.off = false;
    t.role = t.want;
    t.outAt = sim.t;
    t.tellAt = -9;
  }
}

function fire(game) {
  const { sim } = game, shape = sim.morph.shape;
  if (game.state !== 'wave' || sim.ball.mode !== 'field') { game.fireAt = Math.max(game.fireAt, sim.t + 0.4); return; }
  for (const t of Object.values(game.foes)) {
    if (t.off || t.role !== 'foe' || t.tellAt < 0 || sim.t - t.tellAt < RULE.tell) continue;
    t.tellAt = -9;
    const [nx, ny] = foeWay(t), [x, y] = foeAt(t), v = RULE.speed[shape];
    game.shells.push({ x: x + nx * 20, y: y + ny * 20, vx: nx * v, vy: ny * v, from: t.part, at: sim.t });
    emit(sim, 'foe.fire', t.id, { x: +x.toFixed(1) });
  }
  if (sim.t < game.fireAt) return;
  const ready = Object.values(game.foes).filter((t) => !t.off && t.role === 'foe' && t.tellAt < 0);
  if (!ready.length) return;
  ready[game.turn++ % ready.length].tellAt = sim.t;
  game.fireAt = sim.t + RULE.gap[shape];
}

const railY = ([a, b], x) => a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);

function rail(q) {
  for (const s of [1, -1]) {
    const line = s > 0 ? RAILS.L : RAILS.R, [a, b] = line;
    if ((b[0] - q.x) * s <= 0 || q.y < railY(line, q.x) - RULE.r) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(q.vx, q.vy);
    q.vx = ((b[0] - a[0]) / l) * v;
    q.vy = ((b[1] - a[1]) / l) * v;
    q.y = railY(line, q.x) - RULE.r;
    q.rolled = true;
    return;
  }
  if (q.rolled && q.x > FLIPPER.L.x && q.x < FLIPPER.R.x) {
    q.vy = Math.hypot(q.vx, q.vy);
    q.vx *= 0.3;
    q.rolled = false;
  }
}

function parried(sim, q) {
  for (const f of Object.values(sim.flippers)) {
    if (!f.held || f.w === 0) continue;
    const p = FLIPPER[f.side], s = f.side === 'L' ? 1 : -1, dx = (q.x - p.x) * s, dy = q.y - p.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d < FLIPPER.len + RULE.r + 4 && a > FLIPPER.up - 0.15 && a < FLIPPER.rest + 0.2) return true;
  }
  return false;
}

const inside = (poly, x, y) => poly.every(([ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (x - ax) * (by - ay) - (y - ay) * (bx - ax) <= 0; });

function leak(game) {
  const { sim } = game;
  game.leaks += 1;
  game.lost += 1;
  emit(sim, 'shell.leak', 'LN', { n: game.leaks });
  if (game.leaks < RULE.leaks) return;
  game.leaks = 0;
  if (game.backs >= RULE.backs) return;
  const back = WAVES[game.wave].foes.map((id) => game.foes[id]).filter((t) => !t.want).sort((p, q) => p.downAt - q.downAt)[0];
  if (!back) return;
  back.want = 'foe';
  game.backs += 1;
  game.slips += 1;
  game.slipAt = sim.t;
  emit(sim, 'foe.back', back.id);
}

function moveShells(game, dt) {
  const { sim } = game, b = sim.ball;
  game.shells = game.shells.filter((q) => {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (b.mode === 'field' && Math.hypot(b.x - q.x, b.y - q.y) < BALL_R + RULE.r) {
      const v = Math.hypot(q.vx, q.vy);
      b.vx += (q.vx / v) * RULE.kick;
      b.vy += (q.vy / v) * RULE.kick;
      game.score += RULE.shell;
      emit(sim, 'shell.ball', 'SH', { x: +q.x.toFixed(1) });
      return false;
    }
    if (parried(sim, q)) {
      game.score += RULE.shell;
      emit(sim, 'shell.parry', 'SH', { x: +q.x.toFixed(1) });
      return false;
    }
    if (sim.morph.parts.some((p) => p !== q.from && p.bodyT.some((t) => inside(t.poly, q.x, q.y)))) return false;
    rail(q);
    if (q.y > RULE.line) { leak(game); return false; }
    return q.x > 14 && q.x < 526;
  });
}

function tick(game, dt) {
  popOut(game);
  fire(game);
  moveShells(game, dt);
}
