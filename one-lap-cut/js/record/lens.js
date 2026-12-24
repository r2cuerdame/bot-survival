import { near } from './view.js';

const TAU = Math.PI * 2;
const TILT = 0.4;
const FAR = 4;
const FLAT = Math.sqrt(1 - TILT * TILT);
const EDGE_ANGLE = Math.acos(FLAT / FAR);
const ANGLE = -0.36;
const perspective = (z) => FAR / (FAR - z * FLAT);

export function lowLens(W, H, slots) {
  const { u } = near(W, H, slots);
  const f0 = perspective(Math.cos(ANGLE));
  const edgeX = (a) => (Math.sin(a) * perspective(Math.cos(a))) / f0;
  const x0 = edgeX(ANGLE);
  const y0 = (TILT * Math.cos(ANGLE) * perspective(Math.cos(ANGLE))) / f0;
  const x = W * 0.23;
  const y = H * 0.6;
  const wide = Math.min((W - x - 14 * u) / (edgeX(EDGE_ANGLE) - x0), H * 0.42);

  function at(turn, radius = 1, height = 0, depth = 0) {
    const a = ANGLE + turn;
    const z = radius * Math.cos(a);
    const f = perspective(z) / f0;
    return [x + wide * (radius * Math.sin(a) * f - x0), y + wide * (TILT * z * f - y0) + (depth - height) * f, f];
  }

  const [cx, cy] = at(0, 0);
  return { x, y, u, cx, cy, wide, tilt: TILT, at, step: (wide * TAU) / slots };
}
