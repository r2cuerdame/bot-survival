import { emit } from './physics.js';

export const FACE = { x: 270, y: 222, r: 58 };
export const BELL = { dx: 85, y: 227, r: 25 };
export const BOB = { orbit: 80, r: 20 };
export const ROOF = [[270, 130], [364, 190], [364, 202], [176, 202], [176, 190]];
export const OPEN_TIME = 25;
const CATCH = 0.6;
const CATCH_SPEED = 1.6;
const SWING = { 1: 0.5, 2: 0.6, 3: 0.6 };
const PERIOD = { 1: 2.8, 2: 2.4, 3: 2 };
const SWAT = 380;
const SWAT_GAP = 0.15;
const BELL_HP = 3;

function place(bo, w) {
  bo.bob.x = FACE.x + Math.sin(bo.swing) * BOB.orbit;
  bo.bob.y = FACE.y + Math.cos(bo.swing) * BOB.orbit;
  bo.bob.spin.w = -w;
}

const YARD = { phaseHp: [0, 5, 2, 3], bellHp: BELL_HP, bob: BOB.r, open: OPEN_TIME, catches: [-CATCH, CATCH] };
export const TOWER_CHIME = {
  phaseHp: [0, 5, 2, 3], bellHp: BELL_HP, bob: BOB.r, open: 60, catches: [CATCH, CATCH],
  throws: { bell: [925, -450], face: [775, -150], bob: [775, -100] },
};

const chime = (cfg) => ({
  cfg,
  phaseHp: cfg.phaseHp,
  lift: { hw: 112, y0: 130, y1: 324 },
  build(bo, weak) {
    Object.assign(bo, { swing: 0, beat: 0, openUntil: -9, coverOpen: false, swatAt: -9, bellHp: [cfg.bellHp, cfg.bellHp], bellAt: [-9, -9] });
    bo.roof = { id: 'B2.roof', poly: ROOF, e: 0.4, solid: false };
    bo.face = weak('B2.face', { x: FACE.x, y: FACE.y, cr: FACE.r, e: 0.45 });
    bo.bells = [-1, 1].map((s, i) => weak(`B2.bell${i + 1}`, { x: FACE.x + s * BELL.dx, y: BELL.y, cr: BELL.r, e: 0.55 }));
    bo.bob = weak('B2.bob', { x: 0, y: 0, cr: cfg.bob, e: 0.5, kick: SWAT, spin: { x: FACE.x, y: FACE.y, w: 0 } });
    place(bo, 0);
    return [bo.roof, bo.face, ...bo.bells, bo.bob];
  },
  start(bo) {
    Object.assign(bo, { swing: 0, beat: 0, openUntil: -9, coverOpen: false, bellHp: [cfg.bellHp, cfg.bellHp] });
  },
  enter(sim, bo, phase) {
    bo.openUntil = -9;
    bo.bellHp = phase === 1 ? [cfg.bellHp, cfg.bellHp] : [0, 0];
  },
  strike(sim, bo, id) {
    if (id === 'B2.bob') {
      if (bo.phase === 3) return 'hit';
      if (sim.t - bo.swatAt < SWAT_GAP) return null;
      bo.swatAt = sim.t;
      emit(sim, 'boss.swat', 'B2');
      return null;
    }
    if (id === 'B2.face') return bo.coverOpen ? 'hit' : 'block';
    const i = id === 'B2.bell1' ? 0 : 1;
    if (bo.phase === 1) {
      if (!bo.bellHp[i]) return 'block';
      bo.bellHp[i] -= 1;
      bo.bellAt[i] = sim.t;
      return 'hit';
    }
    if (bo.phase === 3 || bo.coverOpen) return 'block';
    bo.bellAt[i] = sim.t;
    bo.openUntil = sim.t + cfg.open;
    bo.caught = cfg.catches[i];
    emit(sim, 'boss.open', 'B2');
    return null;
  },
  move(sim, bo, dt) {
    const prev = bo.swing;
    if (bo.mode === 'lift') bo.swing = bo.beat = 0;
    else if (bo.coverOpen && bo.mode === 'fight') {
      const gap = bo.caught - bo.swing, most = CATCH_SPEED * dt;
      bo.swing += Math.max(-most, Math.min(most, gap));
      bo.beat = Math.asin(Math.max(-1, Math.min(1, bo.swing / SWING[2])));
    }
    else if (bo.mode === 'fight') {
      bo.beat += (dt * Math.PI * 2) / PERIOD[bo.phase];
      const amp = SWING[Math.max(1, bo.phase - 1)] + (SWING[bo.phase] - SWING[Math.max(1, bo.phase - 1)]) * Math.min(1, bo.clock);
      bo.swing = Math.sin(bo.beat) * amp;
    }
    const was = bo.coverOpen;
    bo.coverOpen = bo.mode === 'fight' && bo.phase === 2 && sim.t < bo.openUntil;
    if (was && !bo.coverOpen && bo.mode === 'fight') emit(sim, 'boss.shut', 'B2');
    place(bo, bo.mode === 'fight' ? (bo.swing - prev) / dt : 0);
  },
  solids(bo, up) {
    for (const t of bo.targets) t.solid = up;
  },
  attack() {},
  liftThrow(bo) {
    if (bo.mode !== 'fight') return null;
    return cfg.throws[bo.phase === 3 ? 'bob' : bo.coverOpen ? 'face' : 'bell'];
  },
});

export const CHIME = chime(YARD);
export const CHIME_TOWER = chime(TOWER_CHIME);
