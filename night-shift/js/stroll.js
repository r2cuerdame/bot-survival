const DOOR = [1.8, -1.95], DUCT = [-0.35, -1.95], WALL = -3.3, LEAP = 2.05;
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const HOLD = 0.35, STRIDE = 1.5;

export function roomWalk(a, slot, R, cams, out) {
  const W = R.walk, up = !!a.route && cams[a.route[0]] === 'vent' && a.who !== 'sheep', [x, z] = up ? DUCT : DOOR;
  const between = (k) => { out.set(slot.x + (x - slot.x) * k, 0, slot.z + (z - slot.z) * k); };
  const to = Math.atan2(x - slot.x, z - slot.z);
  if (a.state === 'hint') { const k = ease((a.t - HOLD) / STRIDE); between(k); return { seen: true, size: 1, face: k < 0.98 ? to : up ? Math.PI : Math.PI * 0.86, still: k <= 0.01 || k >= 0.98 }; }
  if (a.state === 'gap') {
    const u = clamp(a.t / W.out);
    if (a.who === 'sheep') { if (u < 0.6) { between(u / 0.6); return { seen: true, size: 1, face: to, still: false }; } out.set(x, 0, z + (WALL - z) * (u - 0.6) / 0.4); return { seen: u < 1, size: 1, face: Math.PI, still: false }; }
    out.set(x, up ? LEAP * ease(u * 1.6) : 0, z + (WALL - z) * (up ? ease(u * 2 - 1) : u));
    return { seen: u < 1, size: up ? 1 - 0.45 * ease(u * 1.6) : 1, face: Math.PI, still: false };
  }
  if (a.state === 'idle' && a.came < W.indoors) {
    const u = a.came / W.indoors, [dx, dz] = DOOR;
    if (u < 0.3) { out.set(dx, 0, WALL + (dz - WALL) * u / 0.3); return { seen: true, size: 1, face: 0, still: false }; }
    const k = ease((u - 0.3) / 0.7); out.set(dx + (slot.x - dx) * k, 0, dz + (slot.z - dz) * k);
    return { seen: true, size: 1, face: Math.atan2(slot.x - dx, slot.z - dz), still: false };
  }
  return null;
}
