import { emit } from './physics.js';

export const VANE_HALF = 0.2;
export const CORE_R = 34;
export const COVER_HW = 46;
const FORK_SWING = 40;
const FORK_PERIOD = 3;
const COVER_OPEN = 1.8;
const COVER_SHUT = 0.6;
const VANE_PERIOD = 2.4;
const VANE_SWING = Math.PI / 2;
const FIRE_EVERY = { 2: 2, 3: 1.5 };
const FRONT = { 1: 290, 2: 240, 3: 225 };

function bodyPoly(front) {
  return [[270, 150], [340, 182], [340, front], [200, front], [200, 182]];
}

export const FORK = {
  phaseHp: [0, 4, 3, 3],
  lift: { hw: 122, y0: 150, y1: 312 },
  build(bo, weak) {
    Object.assign(bo, { coverOpen: false, vane: 0, forkX: 0, nextFire: 0, muzzle: 0 });
    bo.body = { id: 'B1.body', poly: bodyPoly(FRONT[1]), e: 0.4, solid: false };
    bo.forks = [230, 310].map((x, i) => ({ baseX: x, target: weak(`B1.fork${i + 1}`, { x, y: 300, hw: 12, hh: 12, e: 0.45, svx: 0 }) }));
    bo.cover = weak('B1.cover', { x: 270, y: 248, hw: COVER_HW, hh: 12, e: 0.45 });
    bo.core = weak('B1.core', { x: 270, y: 230, cr: CORE_R, e: 0.5 });
    return [bo.body, ...bo.forks.map((f) => f.target), bo.cover, bo.core];
  },
  start(bo) {
    bo.body.poly = bodyPoly(FRONT[1]);
  },
  enter(sim, bo, phase) {
    bo.body.poly = bodyPoly(FRONT[phase]);
    bo.nextFire = sim.t + (FIRE_EVERY[phase] || Infinity);
  },
  strike(sim, bo, id) {
    if (id.startsWith('B1.fork')) return 'hit';
    if (id === 'B1.cover') return bo.coverOpen ? 'hit' : 'block';
    const a = Math.atan2(sim.ball.x - 270, sim.ball.y - 230);
    return Math.abs(a - bo.vane) > VANE_HALF && Math.abs(a + bo.vane) > VANE_HALF ? 'hit' : 'block';
  },
  move(sim, bo, dt) {
    const prev = bo.forkX;
    const w = (Math.PI * 2) / FORK_PERIOD;
    if (bo.phase === 1 && bo.mode === 'fight') bo.forkX = Math.sin(bo.clock * w) * FORK_SWING;
    else if (bo.mode === 'lift') bo.forkX = 0;
    for (const f of bo.forks) {
      f.target.x = f.baseX + bo.forkX;
      f.target.svx = (bo.forkX - prev) / dt;
    }
    bo.coverOpen = bo.phase === 2 && bo.mode === 'fight' && bo.clock % (COVER_OPEN + COVER_SHUT) < COVER_OPEN;
    bo.vane = bo.phase === 3 ? Math.sin((bo.clock * Math.PI * 2) / VANE_PERIOD) * VANE_SWING : 0;
  },
  solids(bo, up) {
    bo.body.solid = up;
    for (const f of bo.forks) f.target.solid = up && bo.phase === 1;
    bo.cover.solid = up && bo.phase === 2;
    bo.core.solid = up && bo.phase === 3;
  },
  attack(sim, st, bo) {
    if (sim.t < bo.nextFire) return;
    bo.nextFire = sim.t + FIRE_EVERY[bo.phase];
    bo.muzzle = 1 - bo.muzzle;
    st.shots.push({ x: bo.muzzle ? 318 : 222, y: FRONT[bo.phase] + 8, r: 5, alive: true });
    emit(sim, 'boss.fire', 'B1');
    emit(sim, 'shot.spawn', 'SH1');
  },
};
