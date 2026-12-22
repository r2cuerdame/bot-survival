export const W = 540;
export const H = 960;
export const BALL_R = 9;
export const GRAVITY = 1100;
export const STEP = 1 / 960;
export const MAX_SPEED = 2200;

export const ARCH = { cx: 270, cy: 268, r: 248 };
export const WALL_L = 22;
export const WALL_R = 518;
export const LANE = { inner: 494, outer: 518, top: 300, floor: 930, x: 506 };

export const FLIPPER = {
  len: 84, rp: 11, rt: 6, rest: 0.46, up: -0.42, upSpeed: 26, downSpeed: 16,
  L: { x: 168, y: 852 }, R: { x: 372, y: 852 },
};

export const E = { wall: 0.4, flipper: 0.25, sling: 0.3, bumper: 0.6, gate: 0.2 };
export const FRICTION = { wall: 0.08, flipper: 0.2, arch: 0.02 };
export const KICK = { bumper: 420, sling: 430, slingMin: 60 };

const bumpers = (pts) => pts.map(([x, y], i) => ({ id: `BP0${i + 1}`, x, y, r: 26, note: i }));
const shutters = (pts) => pts.map(([x, y], i) => ({ id: `E1${'abc'[i]}`, x, y }));
const pistons = (pts) => pts.map(([x, y], i) => ({ id: `P${i + 1}`, n: i + 1, x, y, phase: i * 1.25 }));

export const LAYOUTS = [
  {
    bumpers: bumpers([[140, 500], [400, 500], [340, 610]]),
    shutters: shutters([[170, 200], [270, 170], [370, 200]]),
    pistons: pistons([[180, 260], [360, 260]]),
  },
  {
    bumpers: bumpers([[110, 470], [430, 560], [200, 610]]),
    shutters: shutters([[140, 250], [270, 200], [400, 250]]),
    pistons: pistons([[150, 215], [380, 290]]),
  },
];

export const RO1 = { id: 'RO1', x: 430, y: 110 };
export const GAUGE = { x: 60, y: 400 };
export const DRAIN = { x0: 214, x1: 326, y: 940 };
export const PLUNGER = { x: 506, y: 915, stroke: 40, rest: LANE.floor - BALL_R };

const mx = (p) => [W - p[0], p[1]];

function railLine() {
  const a = FLIPPER.rest;
  const d = [Math.cos(a), Math.sin(a)];
  const n = [Math.sin(a), -Math.cos(a)];
  const t0 = [FLIPPER.L.x + FLIPPER.rp * n[0], FLIPPER.L.y + FLIPPER.rp * n[1]];
  const at = (x) => [x, t0[1] - (t0[0] - x) * (d[1] / d[0])];
  const end = [t0[0] - 6 * d[0], t0[1] - 6 * d[1]];
  return { at, end };
}

const rail = railLine();
const railStartL = rail.at(WALL_L);
const railEndL = rail.end;
const railStartR = [LANE.inner, rail.at(W - LANE.inner)[1]];
const railEndR = mx(railEndL);

export const SLINGS = [
  { id: 'SL', side: 'L', a: [86, 690], b: [86, 770], c: [146, 800] },
  { id: 'SR', side: 'R', a: mx([86, 690]), b: mx([86, 770]), c: mx([146, 800]) },
];

export const APRON = {
  L: [[FLIPPER.L.x - 9, FLIPPER.L.y + 7], [DRAIN.x0, H + 40]],
  R: [[FLIPPER.R.x + 9, FLIPPER.R.y + 7], [DRAIN.x1, H + 40]],
};

export const GATE = { id: 'GT', a: [LANE.inner, LANE.top], b: [LANE.outer, LANE.top - 10] };

export function staticSegments() {
  const segs = [];
  const add = (id, a, b, o = {}) => segs.push({ id, ax: a[0], ay: a[1], bx: b[0], by: b[1], e: o.e ?? E.wall, f: o.f ?? FRICTION.wall, kind: o.kind || 'wall' });
  add('wallL', [WALL_L, ARCH.cy], railStartL);
  add('railL', railStartL, railEndL, { kind: 'rail' });
  add('wallR', [WALL_R, ARCH.cy], [WALL_R, LANE.floor]);
  add('laneWall', [LANE.inner, LANE.top], [LANE.inner, LANE.floor]);
  add('laneFloor', [LANE.inner, LANE.floor], [WALL_R, LANE.floor], { e: 0.1 });
  add('railR', railStartR, railEndR, { kind: 'rail' });
  add('apronL', APRON.L[0], APRON.L[1]);
  add('apronR', APRON.R[0], APRON.R[1]);
  for (const s of SLINGS) {
    add(s.id + '.back', s.a, s.b);
    add(s.id + '.base', s.b, s.c);
    add(s.id + '.face', s.c, s.a, { kind: 'sling', e: E.sling });
  }
  return segs;
}

export const RAILS = { L: [railStartL, railEndL], R: [railStartR, railEndR] };
