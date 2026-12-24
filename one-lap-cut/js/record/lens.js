import { near } from './view.js';

const TAU = Math.PI * 2;
const TILT = 0.4;
const FAR = 4;
const FLAT = Math.sqrt(1 - TILT * TILT);
const EDGE_ANGLE = Math.acos(FLAT / FAR);
const ANGLE = -0.36;
const perspective = (z) => FAR / (FAR - z * FLAT);

export function lowLens(W, H, slots, full = false) {
  const { u } = near(W, H, slots);
  const f0 = perspective(Math.cos(ANGLE));
  const edgeX = (a) => (Math.sin(a) * perspective(Math.cos(a))) / f0;
  const x0 = edgeX(ANGLE);
  const y0 = (TILT * Math.cos(ANGLE) * perspective(Math.cos(ANGLE))) / f0;
  const y = H * 0.6;
  const half = edgeX(EDGE_ANGLE);
  const margin = Math.min(W / 4, Math.max(24, 32 * u));
  const span = full ? (W / 2 - margin) / half : (W * 0.77 - 14 * u) / (half - x0);
  const wide = Math.min(span, H * 0.42);
  const x = full ? W / 2 + wide * x0 : W * 0.23;

  function at(turn, radius = 1, height = 0, depth = 0) {
    const a = ANGLE + turn;
    const z = radius * Math.cos(a);
    const f = perspective(z) / f0;
    return [x + wide * (radius * Math.sin(a) * f - x0), y + wide * (TILT * z * f - y0) + (depth - height) * f, f];
  }

  const [cx, cy] = at(0, 0);
  return { x, y, u, cx, cy, wide, tilt: TILT, at, step: (wide * TAU) / slots };
}
