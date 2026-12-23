import * as THREE from 'three';

export const SNACK = {
  reach: 0.25, raise: 0.2, bite: 0.24, sip: 0.3, lower: 0.2, rest: 0.17, cut: 0.12, most: 3,
  plane: 3.02, shrink: 0.36,
  mug: { grip: [0.1, -0.1], mouth: [-0.35, -0.04, -0.4], arc: -0.06, lean: [0.05, 0.3], roll: [0, 0.4], tip: 0.95, nod: 0.3 },
  donut: { grip: [0.06, -0.1], mouth: [-0.26, -0.03, -0.38], arc: 0.03, lean: [0.05, 0.24], roll: [0, 0.1], tip: 1.2, nod: -0.16 }
};
const UPPER = 0.52, FORE = 0.56, HIP = 1.5, SIZE = 0.545;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const { sin, cos, PI } = Math;
const DOWN = new THREE.Vector3(0, -1, 0), POLE = new THREE.Vector3(-1, -0.75, 0.35);

export function makeSnack(guard, camera, take, swallow) {
  const { left, wrist, man, head, palms } = guard;
  const goal = new THREE.Vector3(), from = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), elbow = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Quaternion(), held = new THREE.Vector3(), palm = new THREE.Vector3();
  let what = null, step = '', t = 0, left0 = 0, w = 1, next = null, far = 0, roll = 0, cutting = false, chew = 9, prev = null;
  const go = (s) => { step = s; t = 0; };
  const start = (kind) => { what = kind; left0 = 1; w = 1; next = null; cutting = false; prev = null; go('reach'); };
  const swap = (kind) => { const was = what; start(kind); if (kind === was) go('raise'); else prev = was; };
  const end = () => { if (what) take(what, null, 0); what = null; step = ''; w = 1; roll = 0; cutting = false; left0 = 0; };
  const reset = () => { next = null; end(); chew = 9; palms[0].userData.curl(0); man.position.x = 0; man.rotation.z = 0; };

  function ask(kind) {
    if (!what) { start(kind); return true; }
    if (cutting) return false;
    if (kind !== what) { next = kind; return true; }
    if (['reach', 'raise', 'hold'].includes(step)) { if (left0 >= SNACK.most) return kind === 'donut'; left0++; return true; }
    next = kind; return true;
  }
  function advance(dt) {
    t += dt; const each = what === 'mug' ? SNACK.sip : SNACK.bite;
    if (step === 'reach' && t >= SNACK.reach) go('raise');
    else if (step === 'raise' && t >= SNACK.raise) { go('hold'); swallow(what); }
    else if (step === 'hold' && t >= each) { left0--; chew = 0; if (left0 > 0) { t = 0; swallow(what); } else go('lower'); }
    else if (step === 'lower' && t >= SNACK.lower) { take(what, null, 0, true); if (next) swap(next); else go('rest'); }
    else if (step === 'rest' && t >= SNACK.rest) { const n = next; end(); if (n) start(n); }
    if (step !== 'reach') prev = null;
  }
  const level = () => (step === 'reach' ? (prev ? 1 : ease(t / SNACK.reach)) : step === 'raise' ? 1 + ease(t / SNACK.raise) : step === 'hold' ? 2 : step === 'lower' ? 2 - ease(t / SNACK.lower) : 1 - ease(t / SNACK.rest));

  function bend(k) {
    dir.copy(goal).sub(left.position); const long = clamp(dir.length(), 0.2, UPPER + FORE - 0.01); dir.normalize();
    const a = (UPPER * UPPER - FORE * FORE + long * long) / (2 * long), h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
    side.copy(POLE).addScaledVector(dir, -POLE.dot(dir)).normalize(); elbow.copy(dir).multiplyScalar(a).addScaledVector(side, h);
    q.setFromUnitVectors(DOWN, side.copy(elbow).normalize()); palm.copy(dir).multiplyScalar(long).sub(elbow).normalize().applyQuaternion(p.copy(q).invert());
    left.quaternion.slerp(q, k); wrist.quaternion.slerp(q.setFromUnitVectors(DOWN, palm), k); palms[0].userData.curl(0.42 * k);
  }

  return {
    ask, reset,
    get busy() { return !!what; },
    get step() { return step; },
    get roll() { return roll; },
    frame(dt, chair, stop) {
      chew += dt;
      if (!what) { if (chew < 0.7 && !stop) head.rotation.x += sin(chew * 26) * 0.03 * (1 - chew / 0.7); return; }
      if (stop && !cutting) { cutting = true; next = null; chew = 9; }
      if (cutting) { w -= dt / SNACK.cut; if (w <= 0) { reset(); return; } } else advance(dt);
      if (!what) { reset(); return; }
      const o = SNACK[what], h = level(), k = ease(w), near = clamp(h) * k, up = clamp(h - 1);
      far = clamp((chair + 1) / 2);
      const slide = prev ? ease(t / SNACK.reach) : 1, z = SNACK[prev || what], blend = (f) => f(z) + (f(o) - f(z)) * slide;
      const lean = blend((x) => x.lean[0] + (x.lean[1] - x.lean[0]) * far) * near * (1 - 0.72 * up);
      roll = blend((x) => x.roll[1]) * far * near * (1 - 0.35 * up) * SIZE;
      guard.root.position.x -= roll;
      man.rotation.z = lean; man.position.x = -HIP * sin(lean); man.position.y += HIP * (cos(lean) - 1);
      const bite = step === 'hold' ? sin(clamp(t / (what === 'mug' ? SNACK.sip : SNACK.bite)) * PI) : 0;
      head.rotation.x += (o.nod * (what === 'mug' ? up : bite) + (what === 'mug' ? 0.08 * bite : 0)) * k; head.rotation.z -= 0.5 * lean + 0.07 * up * k;
      guard.root.updateMatrixWorld(true);
      const has = step === 'raise' || step === 'hold' || step === 'lower' ? up * k : 0, size = 1 - SNACK.shrink * has;
      take(what, from); if (prev) { take(prev, held); from.lerpVectors(held, from, slide); } held.set(...o.mouth); man.localToWorld(held); held.lerp(from, 1 - (has || up)); held.y += o.arc * sin(up * PI);
      goal.copy(held); goal.x += blend((x) => x.grip[0]) * size; goal.y += blend((x) => x.grip[1]) * size;
      goal.sub(camera).multiplyScalar((camera.z - SNACK.plane) / (-goal.z)).add(camera); man.worldToLocal(goal);
      bend(near);
      const tip = o.tip * (what === 'mug' ? up * (0.35 + 0.65 * (step === 'hold' ? 1 : up)) : up);
      take(what, held, has, false, tip * k);
    }
  };
}
