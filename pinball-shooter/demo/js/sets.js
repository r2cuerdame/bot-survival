import { W, WALL_L, WALL_R, ARCH, LANE, E, FRICTION, RAILS, APRON } from './table.js';
import { TOWER, buildTower } from './tower.js';

const mx = (p) => [W - p[0], p[1]];
const seg = (id, a, b, o = {}) => ({ id, ax: a[0], ay: a[1], bx: b[0], by: b[1], e: o.e ?? E.wall, f: o.f ?? FRICTION.wall, kind: o.kind || 'wall', fixed: !!o.fixed });
const chain = (id, pts, o) => pts.slice(1).map((p, i) => seg(`${id}.${i + 1}`, pts[i], p, o));

const base = (roofY, laneTop) => [
  seg('wallL', [WALL_L, roofY], RAILS.L[0]),
  seg('railL', ...RAILS.L, { kind: 'rail', fixed: true }),
  seg('wallR', [WALL_R, laneTop], [WALL_R, LANE.floor], { fixed: true }),
  seg('laneWall', [LANE.inner, laneTop], [LANE.inner, LANE.floor], { fixed: true }),
  seg('laneFloor', [LANE.inner, LANE.floor], [WALL_R, LANE.floor], { e: 0.1, fixed: true }),
  seg('railR', ...RAILS.R, { kind: 'rail', fixed: true }),
  seg('apronL', ...APRON.L, { fixed: true }),
  seg('apronR', ...APRON.R, { fixed: true }),
];

const slingSegments = (slings) => slings.flatMap((s) => [
  seg(s.id + '.back', s.a, s.b),
  seg(s.id + '.base', s.b, s.c),
  seg(s.id + '.face', s.c, s.a, { kind: 'sling', e: E.sling }),
]);

const bumpers = (pts) => pts.map(([x, y], i) => ({ id: `BP0${i + 1}`, x, y, r: 26, note: i }));
const shutters = (pts) => pts.map(([x, y], i) => ({ id: `E1${'abc'[i]}`, x, y }));
const pistons = (pts) => pts.map(([x, y], i) => ({ id: `P${i + 1}`, n: i + 1, x, y, phase: i * 1.25 }));

export const SLINGS = [
  { id: 'SL', side: 'L', a: [86, 690], b: [86, 770], c: [146, 800] },
  { id: 'SR', side: 'R', a: mx([86, 690]), b: mx([86, 770]), c: mx([146, 800]) },
];
export const GATE = { id: 'GT', a: [LANE.inner, LANE.top], b: [LANE.outer, LANE.top - 10] };
export const RO1 = { id: 'RO1', x: 430, y: 110 };

const archWall = base(ARCH.cy, LANE.top);
archWall[2] = seg('wallR', [WALL_R, ARCH.cy], [WALL_R, LANE.floor], { fixed: true });

const arched = (o) => ({
  arch: ARCH, laneTop: LANE.top, gate: GATE, rollover: { arc: RO1 }, slings: SLINGS,
  segments: [...archWall, ...slingSegments(SLINGS)], movers: null, ...o,
});

const TOWER_SLINGS = [
  { id: 'SL', side: 'L', a: [104, 668], b: [84, 752], c: [150, 792] },
  { id: 'SR', side: 'R', a: [430, 706], b: [452, 764], c: [398, 796] },
];

const S = TOWER.shaft, F = TOWER.floor, C = TOWER.stairs, M = TOWER.mouth;

export const SETS = [
  arched({
    name: 'yard',
    bumpers: bumpers([[140, 500], [400, 500], [340, 610]]),
    shutters: shutters([[170, 200], [270, 170], [370, 200]]),
    pistons: pistons([[180, 260], [360, 260]]),
  }),
  arched({
    name: 'yard-clock',
    bumpers: bumpers([[110, 470], [430, 560], [200, 610]]),
    shutters: shutters([[140, 250], [270, 200], [400, 250]]),
    pistons: pistons([[150, 215], [380, 290]]),
  }),
  {
    name: 'tower',
    arch: null,
    laneTop: M.laneTop,
    gate: { id: 'GT', a: [LANE.inner, M.laneTop], b: M.gateTop },
    rollover: { line: M.line },
    slings: TOWER_SLINGS,
    segments: [
      ...base(TOWER.roof[0][1], M.laneTop),
      ...chain('roof', TOWER.roof),
      seg('wallT', TOWER.roof.at(-1), [WALL_R, M.laneTop]),
      seg('shaft', [S.x1, F.L[1] - 1], [S.x1, S.doorTop], { f: 0.005 }),
      seg('shaftSill', [S.x1, F.L[1] - 1], F.L, { f: 0.01 }),
      seg('shaftBase', [S.x1, S.base], [S.x0, S.base + 22]),
      seg('shaftPost', [S.x1, S.doorBottom + 2], [S.x1, S.base], { f: 0.005 }),
      ...chain('shaftPad', TOWER.shaft.pad, { e: 0.03, f: 0.15 }),
      ...chain('guide', TOWER.guide, { e: 0.2, f: 0.01 }),
      seg('stairSill', F.R, [C.x0, F.R[1] + 1], { f: 0.01 }),
      seg('stairWall', [C.x0, F.R[1] + 1], [C.x0, C.wallEnd], { f: 0.005 }),
      ...C.steps.map(([a, b], i) => seg(`step.${i + 1}`, a, b, { e: 0.2, f: 0.05 })),
      ...chain('mouthTop', M.top, { e: 0.2, f: 0.05 }),
      ...chain('mouth', M.under, { e: 0.1, f: 0.02 }),
      ...slingSegments(TOWER_SLINGS),
    ],
    bumpers: [],
    shutters: shutters([[150, 400], [270, 390], [370, 400]]),
    pistons: pistons([[170, 420], [350, 430]]),
    movers: buildTower,
    tower: true,
  },
];

export const PLAY_SETS = 2;
