const TAU = Math.PI * 2;

export const VIEWS = {
  a: { label: '가 고정', spin: false, calm: 1, map: false },
  b: { label: '나 회전', spin: true, calm: 0.4, map: false },
  c: { label: '다 가까이', spin: true, calm: 0.4, map: true },
};
export const FIRST = 'b';

const LEAP = 99;
const FOOT = 30;

function between(top, bottom, W, H, leap = LEAP) {
  const u = Math.min(W * 0.31, H * 0.2, ((bottom - top) / (200 + leap + FOOT)) * 100) / 100;
  const slack = bottom - top - (200 + leap + FOOT) * u;
  return { cx: W / 2, cy: top + slack * 0.5 + (leap + 100) * u, R: u * 100, u };
}

export function cameraFor(view, scene, W, H) {
  const R = Math.min(W * 0.31, H * 0.2);
  if (!VIEWS[view].spin) return { cx: W / 2, cy: H * 0.53, R, u: R / 100 };
  if (scene === 'title') return between(H * 0.3, H * 0.835, W, H);
  if (scene === 'result') return between(H * 0.335, H * 0.75, W, H, LEAP + 20);
  if (view === 'b') return { cx: W / 2, cy: H * 0.57, R, u: R / 100 };
  const near = Math.min(W * 0.5, H * 0.36);
  return { cx: Math.max(W * 0.28, W / 2 - near * 0.44), cy: H * 0.45 + near, R: near, u: (near / 100) * 0.75 };
}

export function mixCamera(a, b, q) {
  const e = q * q * (3 - 2 * q);
  const out = {};
  for (const n of ['cx', 'cy', 'R', 'u']) out[n] = a[n] + (b[n] - a[n]) * e;
  return out;
}

export const wrap = (a) => a - TAU * Math.round(a / TAU);

export function brake(q, d) {
  const soft = 0.12;
  return (soft / d) * (1 - Math.exp(-Math.max(0, q) / soft));
}

