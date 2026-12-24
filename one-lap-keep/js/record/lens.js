import { far, near, smooth } from './view.js';

const TAU = Math.PI * 2;
const TILT = 0.4;
const FAR = 4;
const FLAT = Math.sqrt(1 - TILT * TILT);
const EDGE_ANGLE = Math.acos(FLAT / FAR);
const perspective = (z) => FAR / (FAR - z * FLAT);

export function lowLens(W, H, slots, overview = 0) {
  const { R, u } = near(W, H, slots);
  const nearAngle = -1.24 + 0.42 * smooth((slots - 8) / 8);
  const angle = nearAngle + (-0.82 - nearAngle) * overview;
  const edge = TAU / slots;
  const f0 = perspective(Math.cos(angle));
  const edgeX = (a) => Math.sin(a) * perspective(Math.cos(a)) / f0;
  const edgeY = (a) => TILT * Math.cos(a) * perspective(Math.cos(a)) / f0;
  const x0 = edgeX(angle);
  const y0 = edgeY(angle);
  const x = W * 0.27;
  const y = H * 0.57;
  const ahead = edgeX(Math.min(EDGE_ANGLE, angle + 6.68 * edge)) - x0;
  const playWidth = Math.min(R * (1.08 - 0.08 * smooth((slots - 8) / 8)), (W - x - 27 * u) / ahead);
  let wide = playWidth;
  let vertical = R;
  if (overview) {
    const rim = edgeX(EDGE_ANGLE);
    const margin = 24 * u;
    const fit = Math.min((x - margin) / (rim + x0), (W - x - margin) / (rim - x0));
    const dropRadius = fit * far(W, H, slots, 'play').R / far(W, H, 32, 'play').R;
    wide += (dropRadius - wide) * overview;
    vertical += (dropRadius - vertical) * overview;
  }

  function at(turn, radius = 1, height = 0, depth = 0) {
    const a = angle + turn;
    const z = radius * Math.cos(a);
    const f = perspective(z) / f0;
    return [x + wide * (radius * Math.sin(a) * f - x0), y + vertical * (TILT * z * f - y0) + (depth - height) * f, f];
  }

  return { x, y, u, at };
}
