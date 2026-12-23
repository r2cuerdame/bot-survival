import { emit } from './physics.js';
import { PLUNGER } from './table.js';

export const SCOOP = { id: 'KS', x: 60, y: 640, r: 13 };
const CATCH_WAIT = 20;
const CLOSE_TIME = 1;
const SWAP_TIME = 1.5;
const OPEN_TIME = 1;
const EJECT_WAIT = 2;
const PEEK_TIME = 0.25;

export function createTransition() {
  return { mode: 'off', since: 0, wall: 0, latched: false, caught: false, empty: false, catchAt: -9, ejectAt: -9, timedOut: false, clears: 0 };
}

export function startTransition(sim, tr) {
  Object.assign(tr, { mode: 'wait', since: sim.t, wall: 0, latched: false, caught: false, empty: false, timedOut: false });
  sim.holdBall = true;
  emit(sim, 'scoop.arm', 'KS');
}

function setMode(sim, tr, mode) {
  tr.mode = mode;
  tr.since = sim.t;
}

function onLift(sim) {
  const car = sim.movers && sim.movers.car, b = sim.ball;
  return !!car && car.hold && car.inside && car.mode === 'board' && Math.hypot(b.vx, b.vy) < 40;
}

function onPlunger(b) {
  return b.mode === 'lane' && b.y > PLUNGER.rest - 12 && Math.abs(b.vy) < 40;
}

function tryCatch(sim, tr) {
  const b = sim.ball;
  if (b.mode === 'field' && onLift(sim)) {
    Object.assign(b, { mode: 'held', vx: 0, vy: 0 });
    tr.caught = true;
    tr.catchAt = sim.t;
    emit(sim, 'scoop.catch', 'EL1');
    return true;
  }
  if (b.mode === 'field' && Math.hypot(b.x - SCOOP.x, b.y - SCOOP.y) < SCOOP.r) {
    Object.assign(b, { mode: 'held', x: SCOOP.x, y: SCOOP.y, vx: 0, vy: 0 });
    tr.caught = true;
    tr.catchAt = sim.t;
    emit(sim, 'scoop.catch', 'KS');
    return true;
  }
  if (b.mode === 'drained' || onPlunger(b)) {
    tr.empty = true;
    return true;
  }
  return false;
}

export function tickTransition(sim, tr, swapSet) {
  if (tr.mode === 'off') return null;
  const age = sim.t - tr.since;
  const walling = tr.mode === 'close' || tr.mode === 'swap' || tr.mode === 'open';
  if (walling && sim.ball.mode === 'field') emit(sim, 'transitionLoss', 'W1');
  if (tr.mode === 'wait') {
    if (!tr.timedOut && age >= CATCH_WAIT) {
      tr.timedOut = true;
      emit(sim, 'waitTimeout', 'KS');
    }
    if (tryCatch(sim, tr)) setMode(sim, tr, 'peek');
  } else if (tr.mode === 'peek' && age >= PEEK_TIME) {
    setMode(sim, tr, 'close');
    emit(sim, 'wall.shutter.close', 'W1');
  } else if (tr.mode === 'close') {
    tr.wall = Math.min(1, age / CLOSE_TIME);
    if (tr.wall >= 1) {
      tr.latched = true;
      setMode(sim, tr, 'swap');
      emit(sim, 'wall.shutter.latch', 'W1');
      swapSet();
      if (tr.caught) Object.assign(sim.ball, { x: SCOOP.x, y: SCOOP.y });
    }
  } else if (tr.mode === 'swap' && age >= SWAP_TIME && !tr.hold) {
    tr.latched = false;
    setMode(sim, tr, 'open');
    emit(sim, 'wall.shutter.open', 'W1');
  } else if (tr.mode === 'open') {
    tr.wall = 1 - Math.min(1, age / OPEN_TIME);
    if (tr.wall <= 0) {
      tr.clears += 1;
      sim.holdBall = false;
      sim.respawnAt = Math.min(sim.respawnAt, sim.t);
      if (!tr.caught) {
        tr.mode = 'off';
        return 'launch';
      }
      Object.assign(sim.ball, { mode: 'field', vx: 0, vy: 60 });
      tr.ejectAt = sim.t;
      setMode(sim, tr, 'eject');
      emit(sim, 'scoop.eject', 'KS');
    }
  } else if (tr.mode === 'eject') {
    if (sim.flippers.L.touch) {
      tr.mode = 'off';
      return 'play';
    }
    if (age >= EJECT_WAIT) {
      emit(sim, 'transitionLoss', 'KS');
      tr.mode = 'off';
      return 'play';
    }
  }
  return null;
}
