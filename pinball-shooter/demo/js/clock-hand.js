import { emit } from './physics.js';

export const DIAL = { id: 'T2', x: 270, y: 230, r: 118, hub: 28, len: 120, marks: 101 };
export const LOFT_DIAL = { ...DIAL, y: 165, r: 92, hub: 24, len: 90, tail: true, most: 1 };
export const HOURS = 4;
export const HAND_SHAPE = [[-14, 0], [-17, 96], [-5, 120], [5, 120], [17, 96], [14, 0]];
const HOUR = Math.PI / HOURS;
const RISE = 0.3;
const DROP = 0.25;
const HIT_GAP = 0.12;
const PUSH = [60, 240, 560];
const SWING = 7;
const SINK = 1.6;
const RETURN = 1;
const RETURN_WAIT = 0.25;
const REST = 0.5;

export function createHand(sim, st, dial = DIAL) {
  const hd = {
    dial,
    phi: 0, w: 0, side: 0, level: 0, z: 0, want: 0, down: false, done: false, hitAt: -9, loadAt: -9, restAt: -9, restFrom: 0, slipAt: -9, doneAt: -9, loaded: false,
    spin: { x: dial.x, y: dial.y, w: 0 },
  };
  hd.shape = HAND_SHAPE.map(([u, v]) => [u, (v * dial.len) / DIAL.len]);
  if (dial.tail) hd.shape = [...hd.shape.slice(2, 4), [9, 0], [5, -dial.len], [-5, -dial.len], [-9, 0]].map(([u, v]) => [u, v]);
  hd.hub = { id: 'T2.hub', x: hd.dial.x, y: hd.dial.y, cr: hd.dial.hub, e: 0.45, solid: false };
  hd.arm = {
    id: 'T2.hand', poly: [], e: 0.45, solid: false, spin: hd.spin,
    onTouch(s, c, jn) { touch(s, st, hd, c, jn); },
  };
  sim.targets.push(hd.hub, hd.arm);
  place(hd);
  return hd;
}

function place(hd) {
  const s = Math.sin(hd.phi), c = Math.cos(hd.phi);
  hd.arm.poly = hd.shape.map(([u, v]) => [hd.dial.x + u * c + v * s, hd.dial.y - u * s + v * c]).reverse();
  hd.spin.w = -hd.w;
}

function touch(sim, st, hd, c, jn) {
  if (hd.done || hd.z < 0.9) return;
  const b = sim.ball, s = Math.sin(hd.phi), k = Math.cos(hd.phi);
  const along = ((b.x - hd.dial.x) * s + (b.y - hd.dial.y) * k) / hd.dial.len;
  const back = hd.dial.tail && along < 0;
  const push = (back ? 1 : -1) * (c.nx * k - c.ny * s);
  const lever = Math.min(1, Math.max(0, back ? -along : along));
  const dir = Math.sign(push);
  if ((hd.side || hd.dial.tail) && dir !== (hd.side || 1)) {
    if (sim.t - hd.loadAt > 0.4 && jn > 60) {
      hd.slipAt = sim.t;
      emit(sim, 'hand.load', 'T2', { jn: +jn.toFixed(1) });
    }
    hd.loadAt = sim.t;
    hd.loaded = true;
    return;
  }
  const force = jn * Math.abs(push) * lever;
  if (sim.t - hd.restAt > 0.1) hd.restFrom = sim.t;
  hd.restAt = sim.t;
  const rested = sim.t - hd.restFrom > REST ? 1 : 0;
  if (rested) hd.restFrom = sim.t;
  const step = Math.min(hd.dial.most || PUSH.length, Math.max(rested, PUSH.filter((v) => force >= v).length));
  if (!step || sim.t - hd.hitAt < HIT_GAP) return;
  hd.hitAt = sim.t;
  hd.loaded = false;
  hd.side = dir;
  const from = hd.level;
  hd.level = Math.min(HOURS, hd.level + step);
  st.score += 400 * (hd.level - from);
  emit(sim, 'hand.push', 'T2', { jn: +jn.toFixed(1), level: hd.level, step: hd.level - from });
  st.gauge = 2 / 3 + hd.level / HOURS / 3;
  emit(sim, 'gauge.needle', 'G1', { value: +st.gauge.toFixed(3) });
}

export function startHand(sim, hd) {
  Object.assign(hd, { phi: 0, w: 0, side: 0, level: 0, want: 1, down: false, done: false, loaded: false, loadAt: -9, hitAt: -9 });
  place(hd);
}

export function handOff(hd) {
  hd.want = hd.z = 0;
  hd.hub.solid = hd.arm.solid = false;
}

function ballOnDial(sim, hd) {
  const b = sim.ball;
  return b.mode !== 'drained' && Math.hypot(b.x - hd.dial.x, b.y - hd.dial.y) < hd.dial.len + b.r + 6;
}

export function tickHand(sim, hd, dt) {
  if (hd.want > hd.z) {
    if (hd.z > 0 || !ballOnDial(sim, hd)) {
      if (hd.z === 0) emit(sim, 'hand.rise', 'T2');
      hd.z = Math.min(1, hd.z + dt / RISE);
    }
  } else if (hd.want < hd.z) hd.z = Math.max(0, hd.z - dt / DROP);
  hd.hub.solid = hd.arm.solid = hd.z > 0 && !hd.done;
  if (hd.loaded && !ballOnDial(sim, hd)) {
    hd.loaded = false;
    hd.loadAt = sim.t;
  }
  const goal = hd.side * hd.level * HOUR;
  let v = 0;
  if (hd.loaded) v = Math.abs(hd.phi) > 0.02 ? -hd.side * SINK : 0;
  else if (sim.t - hd.loadAt > RETURN_WAIT || sim.t - hd.hitAt < 0.5) {
    const top = sim.t - hd.hitAt < 0.5 ? SWING : RETURN;
    v = Math.max(-top, Math.min(top, (goal - hd.phi) * 16));
  }
  hd.w = v;
  hd.phi += v * dt;
  place(hd);
  if (hd.level === HOURS && !hd.done && Math.abs(goal - hd.phi) < 0.03) {
    hd.done = true;
    hd.doneAt = sim.t;
    hd.want = 0;
    emit(sim, 'hand.twelve', 'T2');
  }
}
