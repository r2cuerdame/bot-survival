import { emit } from './physics.js';
import { FORK } from './boss-fork.js';
import { CHIME, CHIME_TOWER } from './boss-chime.js';

export { VANE_HALF, CORE_R, COVER_HW } from './boss-fork.js';
export const BOSS = { id: 'B1', x: 270, y: 230 };
export const VENT = { x: 270, y: 420 };
export const KINDS = [FORK, CHIME, CHIME_TOWER];
const VENT_TIME = 1;
const HATCH_TIME = 0.4;
const LIFT_TIME = 1.6;
const PHASE_TIME = 0.65;
const DOWN_TIME = { stop: 0.45, lower: 1.25, hatch: 0.3 };
const LIFT_WAIT = 3;
const HIT_GAP = 0.12;
const THROW_TIME = 1.2;
const THROW_HIT = 3;
const PIPS = 10;

export const bossPips = (bo) => Math.ceil((bo.hp / bo.total) * PIPS);

export function createBoss(sim, st, kind) {
  const bo = {
    kind, total: kind.phaseHp.reduce((a, n) => a + n, 0), mode: 'off', since: 0, phase: 0, hp: 0, phaseHp: 0, z: 0, hatch: 0, clock: 0, waitFrom: null,
    hitAt: -9, hitJn: 0, blockAt: -9, ventAt: -9, ledAt: -9,
  };
  bo.targets = kind.build(bo, (id, shape) => ({
    id, ...shape, solid: false,
    onHit(s, jn, v) { hitWeak(s, st, bo, id, jn, v); },
  }));
  sim.targets.push(...bo.targets);
  return bo;
}

function vent(sim, bo) {
  bo.ventAt = sim.t;
  emit(sim, 'steam.vent', 'ST1');
}

export function startBoss(sim, bo) {
  Object.assign(bo, { mode: 'vent', since: sim.t, phase: 1, hp: bo.total, phaseHp: bo.kind.phaseHp[1], z: 0, hatch: 0, clock: 0, waitFrom: null });
  bo.kind.start(bo);
  vent(sim, bo);
}

function hitWeak(sim, st, bo, id, jn, v) {
  if (bo.mode !== 'fight' || sim.t - bo.hitAt < HIT_GAP) return;
  const result = bo.kind.strike(sim, bo, id);
  if (!result) return;
  if (result === 'block') {
    if (sim.t - bo.blockAt < HIT_GAP) return;
    bo.blockAt = sim.t;
    emit(sim, 'boss.block', id, { jn: +jn.toFixed(1), v: +v.toFixed(1) });
    return;
  }
  bo.hitAt = sim.t;
  bo.hitJn = jn;
  bo.ledAt = sim.t;
  const dealt = Math.min(bo.phaseHp, sim.t - (sim.thrownAt ?? -9) < THROW_TIME ? THROW_HIT : 1);
  bo.hp -= dealt;
  bo.phaseHp -= dealt;
  st.score += 1000;
  emit(sim, 'boss.hit', id, { jn: +jn.toFixed(1), v: +v.toFixed(1), hp: bo.hp, phase: bo.phase });
  emit(sim, 'led.hp.tick', 'LED', { hp: bossPips(bo) });
  st.gauge = bo.hp / bo.total;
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
  const { hw, y0, y1 } = sim.stage.boss.kind.lift;
  return b.mode !== 'drained' && Math.abs(b.x - BOSS.x) < hw + b.r && b.y > y0 - b.r - 4 && b.y < y1 + b.r + 4;
}

function enterPhase(sim, bo, phase) {
  bo.mode = 'fight';
  bo.phase = phase;
  bo.phaseHp = bo.kind.phaseHp[phase];
  bo.clock = 0;
  bo.kind.enter(sim, bo, phase);
}

export function bossTargetsOff(bo) {
  for (const t of bo.targets) t.solid = false;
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
      bo.hp = bo.kind.phaseHp.slice(phase).reduce((a, n) => a + n, 0);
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
  bo.kind.move(sim, bo, dt);
  const up = (bo.mode === 'lift' && bo.hatch > 0) || bo.mode === 'fight' || bo.mode === 'morph' || (bo.mode === 'down' && bo.z > 0);
  bo.kind.solids(bo, up);
  if (bo.mode === 'fight') bo.kind.attack(sim, st, bo);
  return false;
}
