import { emit } from './physics.js';

export const TABLE = { id: 'T1', x: 270, y: 230, r: 120, ring: 88 };
const TURN_TIME = 0.9;
const DWELL = 2.2;
const RISE = 0.267;
const DROP = 0.183;
const NAMES = ['E3a', 'E3b', 'E3c', 'E3d'];

export function createTurntable(sim, st) {
  const tt = { angle: 0, from: 0, turning: false, k: 0, nextTurn: Infinity, delayed: false, cards: [] };
  NAMES.forEach((id, i) => {
    const card = { id, slot: i, z: 0, want: 0, down: false, hitAt: -9, x: 0, y: 0 };
    card.target = {
      id, x: 0, y: 0, hw: 20, hh: 7, e: 0.45, solid: false,
      onHit(s, jn, v) {
        if (card.down || card.z < 0.9) return;
        card.hitAt = s.t;
        card.down = true;
        card.want = 0;
        st.score += 800;
        emit(s, `turret.${id}.hit`, id, { jn: +jn.toFixed(1), v: +v.toFixed(1) });
        emit(s, `turret.${id}.drop`, id);
        const left = tt.cards.filter((c) => !c.down).length;
        st.gauge = 2 / 3 + ((4 - left) / 4) / 3;
        emit(s, 'gauge.needle', 'G1', { value: +st.gauge.toFixed(3) });
      },
    };
    tt.cards.push(card);
    sim.targets.push(card.target);
  });
  placeCards(tt);
  return tt;
}

function placeCards(tt) {
  for (const c of tt.cards) {
    const a = Math.PI / 2 + tt.angle + (c.slot * Math.PI) / 2;
    c.x = c.target.x = TABLE.x + Math.cos(a) * TABLE.ring;
    c.y = c.target.y = TABLE.y + Math.sin(a) * TABLE.ring;
  }
}

export function startTurntable(sim, tt) {
  for (const c of tt.cards) {
    c.down = false;
    c.want = 1;
  }
  tt.nextTurn = sim.t + DWELL;
}

function ballOnTable(sim) {
  const b = sim.ball;
  return b.mode !== 'drained' && Math.hypot(b.x - TABLE.x, b.y - TABLE.y) < TABLE.r + b.r + 2;
}

export function tickTurntable(sim, tt, dt, active) {
  const busy = ballOnTable(sim);
  for (const c of tt.cards) {
    if (c.want > c.z) {
      if (c.z === 0 && busy) continue;
      c.z = Math.min(1, c.z + dt / RISE);
    } else if (c.want < c.z) c.z = Math.max(0, c.z - dt / DROP);
    c.target.solid = c.z > 0 && !c.down;
  }
  tt.delayed = false;
  if (active && !tt.turning && sim.t >= tt.nextTurn) {
    if (busy) tt.delayed = true;
    else {
      tt.turning = true;
      tt.from = tt.angle;
      tt.k = 0;
      emit(sim, 'turntable.turn', 'T1');
    }
  }
  if (!tt.turning) return;
  if (busy) {
    tt.delayed = true;
    return;
  }
  tt.k = Math.min(1, tt.k + dt / TURN_TIME);
  tt.angle = tt.from + (tt.k * tt.k * (3 - 2 * tt.k) * Math.PI) / 2;
  placeCards(tt);
  if (tt.k >= 1) {
    tt.turning = false;
    emit(sim, 'turntable.lock', 'T1');
    tt.nextTurn = sim.t + DWELL;
  }
}
