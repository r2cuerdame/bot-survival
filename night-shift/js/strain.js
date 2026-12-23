export const STRAIN = {
  blink: { every: 0.6, depth: 0.55, restEvery: 2.4, restDepth: 0.25, clear: 0.45 },
  sway: { hz: 0.95, reach: 1, restReach: 0.4, drop: 0.55, restDrop: 0.3, office: 0.5 }
};
export const CALM = { dim: 0, room: 1, tilt: 0, warm: 0, office: 0 };
const dip = (u) => (u < 0.04 ? u / 0.04 : u < 0.14 ? 1 : u < 0.28 ? 1 - (u - 0.14) / 0.14 : 0);
const mix = (a, b, k) => a + (b - a) * k;
export function strainAt(stage, age, lit, left = 9) {
  const { blink: b, sway: s } = STRAIN;
  if (stage === 1) {
    const u = age % b.every;
    return { ...CALM, dim: Math.max(lit > 0.5 ? 0 : b.restDepth * dip(age % b.restEvery), left + u > b.clear ? lit * b.depth * dip(u) : 0) };
  }
  if (stage === 2) {
    const on = Math.min(1, age / 0.08), k = on * mix(0.85, 1, lit);
    return { dim: 0, room: 1 - on * mix(s.restDrop, s.drop, lit), tilt: on * Math.sin(age * s.hz * Math.PI * 2) * mix(s.restReach, s.reach, lit), warm: k, office: on * lit * s.office };
  }
  return CALM;
}
