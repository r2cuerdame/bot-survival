const DOOR = [1.8, -1.95], DUCT = [-0.35, -1.95], WALL = -3.3, LEAP = 2.05;
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const HOLD = 0.35, STRIDE = 1.5, CLIMB = 0.5;
const far = (slot, [x, z]) => Math.hypot(x - slot.x, z - slot.z), depth = (z) => z - WALL;
const upward = (a, cams) => !!a.route && cams[a.route[0]] === 'vent' && a.who !== 'sheep';

export const outTime = (a, slot, R, cams) => (a.who === 'sheep' ? (far(slot, DOOR) + depth(DOOR[1])) / R.walk.speed.sheep : upward(a, cams) ? R.walk.climb : R.walk.out);

export function roomWalk(a, slot, R, cams, out) {
  const W = R.walk, up = upward(a, cams), gate = up ? DUCT : DOOR, [x, z] = gate;
  const between = (k, [gx, gz] = gate) => { out.set(slot.x + (gx - slot.x) * k, 0, slot.z + (gz - slot.z) * k); };
  const to = Math.atan2(x - slot.x, z - slot.z);
  if (a.state === 'hint') { const k = ease((a.t - HOLD) / STRIDE); between(k); return { seen: true, size: 1, face: k < 0.98 ? to : up ? Math.PI : Math.PI * 0.86, still: k <= 0.01 || k >= 0.98 }; }
  if (a.state === 'gap') {
    const T = outTime(a, slot, R, cams), seen = a.t < T;
    if (a.who === 'sheep') { const d = a.t * W.speed.sheep, near = far(slot, DOOR); if (d < near) { between(d / near); return { seen, size: 1, face: to, still: false }; } out.set(x, 0, Math.max(WALL, z - (d - near))); return { seen, size: 1, face: Math.PI, still: false }; }
    const rise = up ? ease(a.t / CLIMB) : 0, k = clamp(up ? (a.t - CLIMB) / (T - CLIMB) : a.t / T);
    out.set(x, LEAP * rise, z + (WALL - z) * k);
    return { seen, size: 1 - 0.45 * rise, face: Math.PI, still: false };
  }
  if (a.state === 'idle' && a.came < W.indoors) {
    const from = a.peek === 'duct' ? DUCT : DOOR, near = far(slot, from), lead = a.peek ? 0 : depth(DOOR[1]);
    const d = a.came * (a.peek ? W.speed[a.who] : (near + lead) / W.indoors);
    if (d < lead) { out.set(from[0], 0, WALL + d); return { seen: true, size: 1, face: 0, still: false }; }
    const k = near > 0 ? (d - lead) / near : 1; if (k >= 1) return null;
    between(1 - k, from);
    return { seen: true, size: 1, face: Math.atan2(slot.x - from[0], slot.z - from[1]), still: false };
  }
  return null;
}
