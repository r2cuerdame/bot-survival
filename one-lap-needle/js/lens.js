import { near, smooth } from '../../one-lap-grow/js/view.js';
import { LAP, PLAY, CYCLE, MID } from './course.js';

const TAU = Math.PI * 2;
export const FIRST = 0.58;
export const PITCH = 0.125;
export const HUB = 0.44;
export const FAR = 4;
export const TALL = 30;
export const LEAST = 11;
export const RISE = [11.2, 9.8];
export const VIEWS = { a: null, b: 0.6, c: 0.4 };

export const track = (k) => FIRST + (PITCH * k) / LAP;
export const turnOf = (k) => (k / LAP) * TAU;
export const needleAt = (c) => c - MID;

export function follow(q) {
  if (q < PLAY) return track(q);
  const back = smooth((q - PLAY - 0.6) / 6.4);
  return track(PLAY) + (track(q - CYCLE) - track(PLAY)) * back;
}

export function lens(W, H, tilt) {
  const base = near(W, H, LAP);
  const { R, u } = base;
  if (tilt === null) {
    return {
      top: true, u, R, x: base.cx, y: base.cy - R, cx: base.cx, cy: base.cy, horizon: 0,
      zoom: () => 1,
      at(turn, r, h = 0) {
        const d = r * R + h;
        return [base.cx + Math.sin(turn) * d, base.cy - Math.cos(turn) * d, 1];
      },
    };
  }
  const flat = Math.sqrt(1 - tilt * tilt);
  const f0 = FAR / (FAR - flat);
  const S = R / f0;
  const x = W * 0.46;
  const y = Math.min(H * 0.64, H - 176);
  const cy = y - S * tilt * f0;
  const at = (turn, r, h = 0) => {
    const z = r * Math.cos(turn);
    const f = FAR / (FAR - z * flat);
    return [x + S * r * Math.sin(turn) * f, cy + S * z * tilt * f - (h * f) / f0, f / f0];
  };
  return { top: false, u, R, x, y, cx: x, cy, at, tilt, horizon: at(Math.PI, 2.55)[1], lip: at(0, 1.96)[1], zoom: (r) => 1 / r };
}

export function place(L, k, q, next = 0) {
  const ahead = k + next - q;
  const now = follow(q);
  const turn = turnOf(ahead);
  const r = L.top ? 1 : track(k) * L.zoom(now);
  const [x, y, f] = L.at(turn, r);
  const size = L.top ? 27 * L.u : Math.max(LEAST, TALL * L.u * f);
  return { ahead, turn, x, y, f, size, lean: L.top ? turn : 0 };
}

export const upright = (ahead, top) => (top ? 1 : smooth((RISE[0] - ahead) / (RISE[0] - RISE[1])));

export function arm(L, side) {
  const s = side === 'right' ? 1 : -1;
  const p = side === 'right'
    ? [[1.25, -2, 34], [1.36, -0.9, 44], [1.12, 0.16, 46], [0.56, 0.86, 34], [0.16, 1, 13]]
    : [[-1.25, -2, 34], [-1.36, -0.9, 38], [-1.12, 0.16, 32], [-0.56, 0.86, 21], [-0.17, 1, 13]];
  return { s, thick: side === 'right' ? 5 : 9, points: p.map(([x, z, h]) => L.at(Math.atan2(x, z), Math.hypot(x, z), h * L.u)), foot: L.at(Math.atan2(p[0][0], p[0][1]), Math.hypot(p[0][0], p[0][1])) };
}
