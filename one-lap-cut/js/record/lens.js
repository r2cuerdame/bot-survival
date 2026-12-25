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

const CAMERA = { rho: [104, 172, 258], x: 0.31, y: 0.6, tilt: 0.4, far: 1500 };

export function stillLens(W, H, slots, track, k) {
  const { u } = near(W, H, slots);
  const { tilt, far } = CAMERA;
  const S = Math.min(W * 0.43, H * 0.31);
  const x = W / 2;
  const cy = H * 0.52;
  const flat = Math.sqrt(1 - tilt * tilt);

  function at(turn, radius, height = 0) {
    const a = turn * TAU;
    const c = Math.cos(a);
    const z = S * radius * c;
    const f = far / (far - z * flat);
    return [x + S * radius * Math.sin(a) * f, cy + z * f * tilt - height * f, f, c];
  }

  return { u: u * 0.62, S, wide: S, me: track.point(k), x, y: cy, cx: x, cy, at };
}

export function trackLens(W, H, slots, track, k, innerRadius, landing) {
  const { u } = near(W, H, slots);
  const me = track.point(k);
  let sight = 0;
  for (let i = 0; i < 8; i++) sight += Math.log2(track.point(k + 1 + i * 0.7).radius / innerRadius) / 8;
  const { rho, tilt, far } = CAMERA;
  const i = Math.min(rho.length - 2, Math.floor(sight));
  const S = ((W / 390) * rho[i] * (rho[i + 1] / rho[i]) ** (sight - i)) / (innerRadius * 2 ** sight);
  const wide = S * me.radius;
  const blend = landing?.blend ?? 1;
  const x = W * (landing ? landing.x + (CAMERA.x - landing.x) * blend : CAMERA.x);
  const y = H * (landing ? landing.y + (CAMERA.y - landing.y) * blend : CAMERA.y);
  const flat = Math.sqrt(1 - tilt * tilt);

  function at(turn, radius, height = 0) {
    const a = (turn - me.turn) * TAU;
    const c = Math.cos(a);
    const z = S * radius * c;
    const f = (far - wide * flat) / (far - z * flat);
    return [x + S * radius * Math.sin(a) * f, y + (z * f - wide) * tilt - height * f, f, c];
  }

  return { u: landing ? landing.u + (u - landing.u) * blend : u, S, wide, me, x, y, cx: x, cy: y - wide * tilt, at };
}
