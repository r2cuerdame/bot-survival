import { SLOT } from '../core.js';

const TAU = Math.PI * 2;
export const FIRM = 0.6;
const SWELL = 0.4;

export const smooth = (q) => {
  const x = Math.max(0, Math.min(1, q));
  return x * x * (3 - 2 * x);
};
export const wrap = (a) => a - TAU * Math.round(a / TAU);

export function brake(q) {
  const soft = 0.12;
  return (soft / SLOT) * (1 - Math.exp(-Math.max(0, q) / soft));
}

export function near(W, H, N) {
  const p = Math.min(W * 0.187, H * 0.1, 96);
  const R = (N * p) / TAU;
  const side = Math.min(W * 0.13, p * 0.7) * Math.log2(N / 8);
  return { cx: W / 2 - side, cy: H * 0.43 + R, R, u: p / 72 };
}

export function far(W, H, N, scene) {
  const own = near(W, H, N);
  if (scene === 'disc') {
    const D = Math.min(W * 0.36, H * 0.205);
    return { cx: W / 2, cy: H * 0.49, R: D, u: own.u * Math.pow(D / own.R, FIRM) };
  }
  const top = { title: Math.min(W * 0.27, H * 0.145), result: Math.min(W * 0.32, H * 0.17), play: Math.min(W * 0.4, H * 0.22) }[scene];
  const R = top * Math.pow(Math.min(1, N / (scene === 'title' ? 16 : 32)), SWELL);
  const cy = H * (scene === 'title' ? 0.6 : scene === 'result' ? 0.52 : 0.55);
  return { cx: W / 2, cy, R, u: own.u * Math.pow(R / own.R, FIRM) };
}

export function mix(a, b, q) {
  const out = {};
  for (const n of ['cx', 'cy', 'R', 'u']) out[n] = a[n] + (b[n] - a[n]) * q;
  return out;
}

export function growth(plan, k) {
  if (!plan) return { e: 1, wide: 0 };
  const grew = plan.bars !== plan.from;
  const e = grew ? smooth((k - 2) / 6) : 1;
  const wide = !grew && !plan.final ? 0 : smooth((k - 0.2) / 1.8) * (plan.final ? 1 : 1 - smooth((k - 10) / 4));
  return { e, wide };
}
