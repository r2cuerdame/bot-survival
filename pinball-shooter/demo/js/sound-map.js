import { FLIPPER } from './table.js';
import { SETS } from './sets.js';

const X = { T2: 270, 'B2.bell1': 190, 'B2.bell2': 350, PL: 507, GT: 507, RO1: 430, FL: FLIPPER.L.x, FR: FLIPPER.R.x, SL: 118, SR: 422, G1: 60, KS: 60, DR: 270, LED: 270 };
const SPOTS = SETS.map((l) => Object.fromEntries([...l.bumpers, ...l.shutters, ...l.pistons].map((p) => [p.id, p.x])));

const CHIME = [1, 1.1892, 1.4983, 2];
const BELLS = { 'B2.bell1': 'bell.1', 'B2.bell2': 'bell.2' };

const s01 = (jn, lo, hi) => Math.max(0, Math.min(1, (jn - lo) / (hi - lo)));

export const SILENT = new Set([
  'shot.spawn', 'boss.lift.nudge', 'waitTimeout', 'transitionLoss',
]);

export function soundsFor(e, ctx = {}) {
  const x = e.x ?? SPOTS[ctx.set || 0][e.part] ?? X[e.part] ?? 270;
  const one = (name, o = {}) => [{ name, x, s: 1, ...o }];
  const ev = e.ev;
  if (ev === 'plunger.pull') return one(ev, { hold: 'pull' });
  if (ev === 'plunger.release') return one(ev, { stop: 'pull' });
  if (ev === 'plunger.hit') return one(ev, { s: 0.3 + 0.7 * (e.power ?? 1), hap: Math.round(12 + 12 * (e.power ?? 1)) });
  if (ev === 'gate.lane.pass' || ev === 'rollover.01.pass') return one(ev);
  let m = ev.match(/^flipper\.([LR])\.(up|down|hit)$/);
  if (m) {
    if (m[2] === 'up') return one('flipper.up', { hap: 6 });
    if (m[2] === 'down') return one('flipper.down');
    const s = s01(e.jn, 120, 1500);
    return one('flipper.hit', { s, hap: Math.round(8 + 10 * s) });
  }
  if (ev.startsWith('sling.')) return one('sling.hit', { x: X[e.part], hap: 10 });
  m = ev.match(/^bumper\.0(\d)\.hit$/);
  if (m) return one(`bumper.${m[1]}`, { hap: 12, jitter: 0.004 });
  if (ev === 'rail.hit') {
    const s = s01(e.jn, 150, 1200);
    return one('rail.hit', { s, hap: s >= 0.9 ? 6 : 0 });
  }
  if (ev === 'drum.advance') return one(ev, { hapAt: [1.05, 30], jitter: 0 });
  if (ev === 'gauge.needle') return one(e.value >= 0.999 ? 'gauge.redline' : ev, { mat: e.value >= 0.999 ? 'A' : undefined, jitter: 0 });
  m = ev.match(/^shutter\.E1.\.(rise|hit|drop)$/);
  if (m) return one(`shutter.${m[1]}`, m[1] === 'rise' ? {} : { at: m[1] === 'drop' ? 0.02 : 0, s: m[1] === 'hit' ? 0.3 + 0.7 * s01(e.jn, 30, 1200) : 1, hap: m[1] === 'hit' ? 8 : 16 });
  m = ev.match(/^turret\.E3.\.(hit|drop)$/);
  if (m) return one(`shutter.${m[1]}.low`, { at: m[1] === 'drop' ? 0.02 : 0, hap: m[1] === 'hit' ? 8 : 16 });
  m = ev.match(/^piston\.0\d\.(rise|load|fire|hit|break)$/);
  if (m) {
    if (m[1] === 'rise') return one('shutter.rise', { rate: 0.72 });
    if (m[1] === 'load') return one('piston.fire');
    if (m[1] === 'fire') return [];
    if (m[1] === 'hit') return one('piston.hit', { s: 0.3 + 0.7 * s01(e.jn, 30, 1200), hap: 12 });
    return one('piston.break', { hap: 35 });
  }
  if (ev === 'shot.graze') return one(ev, { hap: 4 });
  if (ev === 'turntable.turn') return one(ev, { jitter: 0 });
  if (ev === 'turntable.lock') return one(ev);
  if (ev === 'hand.rise') return one(ev);
  if (ev === 'hand.push') return [
    { name: 'hand.hit', x, s: 0.4 + 0.6 * s01(e.jn, 60, 1200), hap: 10 },
    ...Array.from({ length: e.step }, (_, i) => ({ name: 'hand.chime', x, s: 0.8, at: 0.06 + i * 0.1, rate: CHIME[e.level - e.step + i], jitter: 0, twin: true })),
  ];
  if (ev === 'hand.load') return one('hand.slip', { s: 0.75, hap: 5 });
  if (ev === 'hand.twelve') return [
    { name: 'turntable.lock', x, s: 1, rate: 0.7, hap: 35, jitter: 0 },
    { name: 'tower.strike', x, s: 1, at: 0.05, jitter: 0, twin: true },
    { name: 'tower.strike', x, s: 0.9, at: 0.65, jitter: 0, twin: true },
  ];
  if (ev === 'steam.vent') return one(ev, { hap: 40 });
  if (ev === 'boss.lift.up') return one(ev, { jitter: 0, hap: [10, 190, 10, 190, 10, 190, 10, 190, 10] });
  if (ev === 'boss.hit') {
    const s = 0.4 + 0.6 * s01(e.jn, 30, 1200);
    const bell = BELLS[e.part];
    return bell ? [{ name: bell, x, s, hap: 18, jitter: 0 }, { name: ev, x, s: s * 0.7 }] : one(ev, { s, hap: 18 });
  }
  if (ev === 'boss.swat') return one('chime.swat', { x: 270, s: 0.9, hap: 10 });
  if (ev === 'boss.open') return [
    { name: 'bell.1', x: X['B2.bell1'], s: 0.9, jitter: 0, hap: 20 },
    { name: 'chime.open', x: 270, s: 1, at: 0.1 },
  ];
  if (ev === 'boss.shut') return one('chime.shut', { x: 270, s: 0.9 });
  if (ev === 'boss.block') return one('piston.hit', { s: 0.45, rate: 1.35, hap: 6 });
  if (ev === 'boss.fire') return one('piston.fire', { skip: 0.3 });
  if (ev === 'led.hp.tick') return one(ev, { x: 172 + (e.hp ?? 5) * 20, at: 0.04 });
  if (/^boss\.phase\.\d$/.test(ev)) return one('boss.phase', { jitter: 0, hap: [30, 60, 30] });
  if (ev === 'boss.down') return one(ev, { jitter: 0, hapAt: [1.7, 60] });
  if (ev === 'scoop.arm') return one('rollover.01.pass', { rate: 0.8 });
  if (ev === 'scoop.catch') return one(ev, { hap: 14 });
  if (ev === 'scoop.eject') return one(ev, { hap: 10 });
  if (ev === 'wall.shutter.close') return [
    { name: 'wall.roll.close', x: 50, x1: 270, dur: 1, s: 0.8, rate: 0.98, jitter: 0 },
    { name: 'wall.roll.close', x: 490, x1: 270, dur: 1, s: 0.8, rate: 1.03, jitter: 0, twin: true },
    ...(ctx.orgel === false ? [] : [{ name: 'orgel', x: 200, s: 1, jitter: 0 }]),
  ];
  if (ev === 'wall.shutter.latch') return one(ev, { hap: 40, jitter: 0 });
  if (ev === 'wall.shutter.open') return [
    { name: 'wall.roll.open', x: 270, x1: 50, dur: 1, s: 0.8, rate: 0.98, jitter: 0 },
    { name: 'wall.roll.open', x: 270, x1: 490, dur: 1, s: 0.8, rate: 1.03, jitter: 0, twin: true },
    { name: 'turntable.lock', x: 270, s: 0.9, at: 0.98 },
  ];
  if (ev === 'drain') return one(ev, { hap: 25 });
  return SILENT.has(ev) ? [] : null;
}

export function matFor(sim) {
  const bo = sim.stage?.boss;
  return bo && bo.phase === 3 && bo.mode !== 'off' && bo.mode !== 'vent' && bo.mode !== 'lift' ? 'B' : 'C';
}
