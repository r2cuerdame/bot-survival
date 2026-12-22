import { emit } from './physics.js';

export const BOSS = { id: 'B1', x: 270, y: 230 };
export const PHASE_HP = [0, 4, 3, 3];
export const TOTAL_HP = 10;
export const VENT = { x: 270, y: 420 };
export const VANE_HALF = 0.2;
export const CORE_R = 34;
const VENT_TIME = 1;
const HATCH_TIME = 0.4;
const LIFT_TIME = 1.6;
const PHASE_TIME = 0.65;
const DOWN_TIME = { stop: 0.45, lower: 1.25, hatch: 0.3 };
const LIFT_WAIT = 3;
const HIT_GAP = 0.12;
const FORK_SWING = 40;
const FORK_PERIOD = 3;
export const COVER_HW = 46;
const COVER_OPEN = 1.8;
const COVER_SHUT = 0.6;
const VANE_PERIOD = 2.4;
const VANE_SWING = Math.PI / 2;
const FIRE_EVERY = { 2: 2, 3: 1.5 };
const FRONT = { 1: 290, 2: 240, 3: 225 };

function bodyPoly(front) {
  return [[270, 150], [340, 182], [340, front], [200, front], [200, 182]];
}

export function createBoss(sim, st) {
  const bo = {
    mode: 'off', since: 0, phase: 0, hp: 0, phaseHp: 0, z: 0, hatch: 0, clock: 0, waitFrom: null,
    hitAt: -9, hitJn: 0, blockAt: -9, ventAt: -9, ledAt: -9, coverOpen: false, vane: 0, forkX: 0, nextFire: 0, muzzle: 0,
  };
  bo.body = { id: 'B1.body', poly: bodyPoly(FRONT[1]), e: 0.4, solid: false };
  const weak = (id, shape) => ({
    id, ...shape, solid: false,
    onHit(s, jn, v) { hitWeak(s, st, bo, id, jn, v); },
  });
  bo.forks = [230, 310].map((x, i) => ({ baseX: x, target: weak(`B1.fork${i + 1}`, { x, y: 300, hw: 12, hh: 12, e: 0.45, svx: 0 }) }));
  bo.cover = weak('B1.cover', { x: 270, y: 248, hw: COVER_HW, hh: 12, e: 0.45 });
  bo.core = weak('B1.core', { x: 270, y: 230, cr: CORE_R, e: 0.5 });
  sim.targets.push(bo.body, ...bo.forks.map((f) => f.target), bo.cover, bo.core);
  return bo;
}

function vent(sim, bo) {
  bo.ventAt = sim.t;
  emit(sim, 'steam.vent', 'ST1');
}

export function startBoss(sim, bo) {
  Object.assign(bo, { mode: 'vent', since: sim.t, phase: 1, hp: TOTAL_HP, phaseHp: PHASE_HP[1], z: 0, hatch: 0, clock: 0, waitFrom: null });
  bo.body.poly = bodyPoly(FRONT[1]);
  vent(sim, bo);
}

function exposed(sim, bo, id) {
  if (id.startsWith('B1.fork')) return true;
  if (id === 'B1.cover') return bo.coverOpen;
  const a = Math.atan2(sim.ball.x - BOSS.x, sim.ball.y - BOSS.y);
  return Math.abs(a - bo.vane) > VANE_HALF && Math.abs(a + bo.vane) > VANE_HALF;
}

function hitWeak(sim, st, bo, id, jn, v) {
  if (bo.mode !== 'fight' || sim.t - bo.hitAt < HIT_GAP) return;
  if (!exposed(sim, bo, id)) {
    if (sim.t - bo.blockAt < HIT_GAP) return;
    bo.blockAt = sim.t;
    emit(sim, 'boss.block', id, { jn: +jn.toFixed(1), v: +v.toFixed(1) });
    return;
  }
  bo.hitAt = sim.t;
  bo.hitJn = jn;
  bo.ledAt = sim.t;
  bo.hp -= 1;
  bo.phaseHp -= 1;
  st.score += 1000;
  emit(sim, 'boss.hit', id, { jn: +jn.toFixed(1), v: +v.toFixed(1), hp: bo.hp, phase: bo.phase });
  emit(sim, 'led.hp.tick', 'LED', { hp: bo.hp });
  st.gauge = bo.hp / TOTAL_HP;
  if (bo.phaseHp > 0) return;
  bo.since = sim.t;
  if (bo.phase < 3) {
    bo.mode = 'morph';
    emit(sim, `boss.phase.${bo.phase + 1}`, 'B1');
    vent(sim, bo);
  } else {
    bo.mode = 'down';
    st.score += 10000;
    emit(sim, 'boss.down', 'B1');
  }
}

function ballUnderLift(sim) {
  const b = sim.ball;
  return b.mode !== 'drained' && Math.abs(b.x - BOSS.x) < 122 + b.r && b.y > 150 - b.r - 4 && b.y < 312 + b.r + 4;
}

function enterPhase(sim, bo, phase) {
  bo.mode = 'fight';
  bo.phase = phase;
  bo.phaseHp = PHASE_HP[phase];
  bo.clock = 0;
  bo.body.poly = bodyPoly(FRONT[phase]);
  bo.nextFire = sim.t + (FIRE_EVERY[phase] || Infinity);
}

export function bossTargetsOff(bo) {
  for (const t of [bo.body, bo.cover, bo.core, ...bo.forks.map((f) => f.target)]) t.solid = false;
}

function moveParts(bo, dt) {
  const prev = bo.forkX;
  const w = (Math.PI * 2) / FORK_PERIOD;
  if (bo.phase === 1 && bo.mode === 'fight') bo.forkX = Math.sin(bo.clock * w) * FORK_SWING;
  else if (bo.mode === 'lift') bo.forkX = 0;
  for (const f of bo.forks) {
    f.target.x = f.baseX + bo.forkX;
    f.target.svx = (bo.forkX - prev) / dt;
  }
  bo.coverOpen = bo.phase === 2 && bo.mode === 'fight' && bo.clock % (COVER_OPEN + COVER_SHUT) < COVER_OPEN;
  bo.vane = bo.phase === 3 ? Math.sin((bo.clock * Math.PI * 2) / VANE_PERIOD) * VANE_SWING : 0;
}

export function tickBoss(sim, st, bo, dt) {
  if (bo.mode === 'off') return false;
  const age = sim.t - bo.since;
  if (bo.mode === 'vent' && age >= VENT_TIME) {
    if (ballUnderLift(sim)) {
      if (bo.waitFrom === null) bo.waitFrom = sim.t;
      if (sim.t - bo.waitFrom >= LIFT_WAIT) {
        sim.ball.vy = -700;
        bo.waitFrom = sim.t;
        emit(sim, 'boss.lift.nudge', 'B1');
      }
    } else {
      bo.mode = 'lift';
      bo.since = sim.t;
      emit(sim, 'boss.lift.up', 'B1');
    }
  } else if (bo.mode === 'lift') {
    bo.hatch = Math.min(1, age / HATCH_TIME);
    bo.z = Math.max(0, Math.min(1, (age - HATCH_TIME) / LIFT_TIME));
    if (bo.z >= 1) {
      const phase = bo.skipTo || 1;
      bo.skipTo = 0;
      bo.hp = PHASE_HP.slice(phase).reduce((a, n) => a + n, 0);
      enterPhase(sim, bo, phase);
    }
  } else if (bo.mode === 'morph' && age >= PHASE_TIME) enterPhase(sim, bo, bo.phase + 1);
  else if (bo.mode === 'down') {
    bo.z = 1 - Math.max(0, Math.min(1, (age - DOWN_TIME.stop) / DOWN_TIME.lower));
    bo.hatch = 1 - Math.max(0, Math.min(1, (age - DOWN_TIME.stop - DOWN_TIME.lower) / DOWN_TIME.hatch));
    if (bo.hatch <= 0) {
      bo.mode = 'off';
      bossTargetsOff(bo);
      return true;
    }
  }
  if (bo.mode === 'fight') bo.clock += dt;
  moveParts(bo, dt);
  const up = (bo.mode === 'lift' && bo.hatch > 0) || bo.mode === 'fight' || bo.mode === 'morph' || (bo.mode === 'down' && bo.z > 0);
  bo.body.solid = up;
  for (const f of bo.forks) f.target.solid = up && bo.phase === 1;
  bo.cover.solid = up && bo.phase === 2;
  bo.core.solid = up && bo.phase === 3;
  if (bo.mode === 'fight' && sim.t >= bo.nextFire) {
    bo.nextFire = sim.t + FIRE_EVERY[bo.phase];
    bo.muzzle = 1 - bo.muzzle;
    st.shots.push({ x: bo.muzzle ? 318 : 222, y: FRONT[bo.phase] + 8, r: 5, alive: true });
    emit(sim, 'boss.fire', 'B1');
    emit(sim, 'shot.spawn', 'SH1');
  }
  return false;
}
