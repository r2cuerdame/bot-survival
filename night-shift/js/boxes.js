import * as THREE from 'three';

export const BOXES = {
  on: true, id: 'hall', row: 'H2', prop: 'boxes',
  zone: [0.41, 0.74, 0.7, 0.95],
  down: [
    { at: [-0.6, 0, 1.06], turn: [0, 0.42, 0] },
    { at: [-0.2, 0, 1.72], turn: [0, -0.5, -Math.PI / 2] },
    { at: [-0.02, 0, 1.2], turn: [-Math.PI / 2, 0.35, 0] },
    { at: [0.28, 0, 1.78], turn: [0, 0.9, 0] }
  ],
  fall: { last: 1.15, lag: [0.3, 0.16, 0.08, 0], time: [0.3, 0.5, 0.6, 0.62], hop: [0, 0.1, 0.22, 0.3] },
  drop: 0.34, late: 0.17,
  lift: { come: 0.12, go: 0.9, high: 0.22, stand: [0.3, 0, 0.42], pile: [0.1, 0, 0.52], aside: [0.85, 0, 0.28], near: 0.66, clear: 0.4, settle: 0.6 },
  shake: 0.5
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const { sin, PI, abs } = Math;

export function makeSpill() {
  let owner = null, was = 'up', nudge = null, seen = 0, fall = null, rattle = null, lifted = 0, drop = null, stay = null, spot = null, here = false;
  const reach = () => (here ? ease(lifted / BOXES.lift.come) : 1);
  return {
    watch(shift, dt) {
      const state = shift.props?.[BOXES.prop] ?? 'up', n = shift.nudge?.prop === BOXES.prop ? shift.nudge : null, lift = shift.lift?.prop === BOXES.prop ? shift.lift : null, sheep = shift.crew.find((a) => a.who === 'sheep');
      if (shift !== owner) { owner = shift; was = state; nudge = n; seen = n?.t ?? 0; fall = rattle = drop = stay = null; lifted = 0; spot = sheep?.at; here = false; }
      if (fall !== null && (fall += dt) > BOXES.fall.last) fall = null;
      if (rattle !== null && (rattle += dt) > BOXES.shake) rattle = null;
      if (drop && (drop.t += dt) > BOXES.drop) drop = null;
      if (stay) { stay.t += dt; if (!sheep?.task) stay = null; }
      if (n && (n !== nudge || n.t < seen)) { if (n.fell) { fall = n.t; drop = null; } else rattle = n.t; }
      nudge = n; seen = n?.t ?? 0;
      if (was === 'lifting' && state === 'down' && !n?.fell) { drop = { from: lifted, t: -BOXES.late }; stay = { t: 0, k: reach() }; }
      if (state === 'lifting' && was !== 'lifting') here = !!sheep && spot === sheep.at;
      if (state === 'lifting') { fall = drop = stay = null; if (lift) lifted = clamp(lift.t / lift.dur); } else if (was === 'lifting' && state === 'up') stay = { t: 0, k: 1 };
      if (state === 'up') fall = drop = null;
      was = state; spot = sheep?.at;
    },
    get state() { return was; },
    get fall() { return fall; }, get rattle() { return rattle; }, get drop() { return drop; }, get lifted() { return lifted; },
    hand(shift, who, id) {
      if (who !== 'sheep' || id !== BOXES.id || shift !== owner) return null;
      if (was === 'lifting') { const { come, go } = BOXES.lift; return { k: reach(), work: lifted > come && lifted < go, u: lifted }; }
      return stay ? { k: stay.k + (1 - stay.k) * ease(stay.t / BOXES.lift.settle), work: false, u: 1 } : null;
    }
  };
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), AXIS = new THREE.Vector3();
export function makeLoose(scene, list) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const items = list.map(({ mesh, size, at, turn }, i) => {
    const g = new THREE.Group(), d = BOXES.down[i], down = new THREE.Quaternion().setFromEuler(E.set(...d.turn, 'YXZ'));
    mesh.position.y = -size.y / 2; g.add(mesh); root.add(g);
    const low = [[1, 0, 0, size.x], [0, 1, 0, size.y], [0, 0, 1, size.z]].reduce((n, [x, y, z, s]) => n + abs(V.set(x, y, z).applyQuaternion(down).y) * s / 2, 0);
    return { g, up: { at, turn }, down: { at: new THREE.Vector3(d.at[0], low, d.at[2]), turn: down }, now: 0 };
  });
  const n = items.length, slot = (u, i) => { const { come, go } = BOXES.lift, one = (go - come) / (n - 1); return i ? clamp((u - come - (i - 1) * one) / one) : ease((u - come) / one * 2); };
  const raise = (o, i, u) => {
    const k = slot(u, i), t = i ? ease((k - 0.22) / 0.62) : k;
    o.g.position.lerpVectors(o.down.at, o.up.at, t); if (i) { o.g.position.y = o.down.at.y + (o.up.at.y - o.down.at.y) * ease((k - 0.18) / 0.45) + sin(clamp((k - 0.18) / 0.7) * PI) * BOXES.lift.high; }
    o.g.quaternion.slerpQuaternions(o.down.turn, o.up.turn, t);
  };
  return {
    root, items,
    busy(u) { for (let i = 1; i < n; i++) { const k = slot(u, i); if (k < 1) return { i, k, at: items[i].g.position }; } return null; },
    pose(s) {
      root.visible = s.state !== 'up'; if (!root.visible) return false;
      const f = BOXES.fall;
      items.forEach((o, i) => {
        if (s.state === 'lifting') raise(o, i, s.lifted);
        else if (s.fall !== null) {
          const u = clamp((s.fall - f.lag[i]) / f.time[i]), sway = s.fall < f.lag[i] ? sin(s.fall * 26) * 0.03 * i : 0, h = o.up.at.y - o.down.at.y;
          o.g.position.lerpVectors(o.up.at, o.down.at, 1 - (1 - u) ** 1.6); o.g.position.x += sway;
          const land = 0.74, y = u < land ? o.up.at.y + sin(u / land * PI) * f.hop[i] * 0.4 - h * (u / land) ** 2 : o.down.at.y + sin((u - land) / (1 - land) * PI) * f.hop[i] * 0.28;
          o.g.position.y = Math.max(y, Math.min(o.down.at.y, o.up.at.y)); o.g.quaternion.slerpQuaternions(o.up.turn, o.down.turn, ease(u / 0.8));
        } else {
          o.g.position.copy(o.down.at); o.g.quaternion.copy(o.down.turn);
          if (s.drop) { raise(o, i, s.drop.from); const u = clamp(s.drop.t / BOXES.drop); V.copy(o.g.position); Q.copy(o.g.quaternion); o.g.position.lerpVectors(V, o.down.at, u); o.g.position.y = V.y + (o.down.at.y - V.y) * u * u; o.g.quaternion.slerpQuaternions(Q, o.down.turn, ease(u)); }
        }
        if (s.rattle !== null) { const a = (1 - s.rattle / BOXES.shake) ** 2, w = sin(s.rattle * 48 + i * 1.7) * a; o.g.position.y += abs(w) * 0.025; o.g.quaternion.premultiply(Q.setFromAxisAngle(AXIS.set(0.4, 0.8, 0.45).normalize(), w * 0.05)); }
      });
      return true;
    }
  };
}
// where the sheep stands and how it bends for the carton it is on
export function toil(loose, hand, out, others = []) {
  const b = hand.work ? loose.busy(hand.u) : null, k = b ? b.k : 0, near = b ? ease((k - 0.25) / 0.45) * (1 - ease((k - 0.86) / 0.14)) : 0;
  W.set(...BOXES.lift.stand).lerp(V.set(...BOXES.lift.pile), near);
  const close = others.reduce((n, o) => Math.min(n, Math.hypot(o.x - W.x, o.z - W.z)), 9), away = ease((BOXES.lift.near - close) / (BOXES.lift.near - BOXES.lift.clear));
  out.lerp(W.lerp(V.set(...BOXES.lift.aside), away), hand.k);
  if (!b) return { stoop: 0, high: 0, step: 0, at: null };
  return { stoop: sin(clamp(k / 0.42) * PI), high: clamp((b.at.y - 0.2) / 1.1), step: k > 0.25 && k < 0.7 || k > 0.86 ? 1 : 0, at: b.at };
}
