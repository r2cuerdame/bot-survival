import { SLOT, AIR, BAR } from '../../one-lap-grow/js/core.js';

export const LAP = 16;
export const ROWS = [
  { name: '드문 홈', notes: [0, 4, 8, 10, 12], mood: { key: 'minor', bass: 0, voice: 0 } },
  { name: '촘촘한 홈', notes: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], mood: { key: 'minor', bass: 1, voice: 1 } },
  { name: '이어진 홈', notes: [0, 1, 2, 3, 4, 6, 8, 9, 10, 12, 13, 14], mood: { key: 'major', bass: 2, voice: 2 } },
];
export const PLAY = LAP * ROWS.length;
export const REST = 16;
export const CYCLE = PLAY + REST;
export const MID = AIR / 2 / SLOT;
export const NOTES = ROWS.flatMap((r, row) => r.notes.map((s) => ({ k: row * LAP + s, slot: s, row })));

export const slotAt = (t, t0) => (t - t0) / SLOT;
export const tapTime = (n, cycle, t0) => t0 + (cycle * CYCLE + n.k) * SLOT;
export const noteTime = (n, cycle, t0) => tapTime(n, cycle, t0) + AIR / 2;

export function split(c) {
  const cycle = Math.max(0, Math.floor((c + 1e-4) / CYCLE));
  return { cycle, m: c - cycle * CYCLE };
}

export function hop(c) {
  const { m } = split(c);
  let last = -99;
  let free = false;
  for (const n of NOTES) if (n.k <= m + 1e-9) last = n.k;
  if (m >= PLAY && m < CYCLE - 4) {
    const h = PLAY + Math.floor((m - PLAY) / 4) * 4;
    if (h > last) {
      last = h;
      free = true;
    }
  }
  const q = ((m - last) * SLOT) / (free ? AIR * 1.15 : AIR);
  return q >= 0 && q <= 1 ? { q, h: 4 * q * (1 - q) * (free ? 1.2 : 1), free } : { q: 1, h: 0, free: false };
}

export function reader(t0) {
  const all = [...new Set(NOTES.map((n) => n.slot))];
  const state = { phase: 'run', spikes: new Map(), plan: null, heaps: all, pile: [], mood: ROWS[0].mood };
  let now = { m: 0, row: 0 };
  return {
    state,
    where(t) {
      const c = slotAt(t, t0);
      const { cycle, m } = split(c);
      const rest = m >= PLAY - 1e-4;
      const row = Math.max(0, Math.min(ROWS.length - 1, Math.floor((m + 1e-4) / LAP)));
      const lift = !rest && m >= PLAY - BAR - 1e-4;
      now = { m, row };
      state.phase = rest ? 'drop' : 'run';
      state.mood = ROWS[row].mood;
      state.plan = rest || lift ? { at: t0 + (cycle * CYCLE + PLAY) * SLOT, n: 6 } : null;
      state.spikes = new Map(rest ? [] : ROWS[row].notes.filter((s) => row * LAP + s >= m - 1e-4).map((s) => [s, { born: -1 }]));
      return { k: rest ? m - PLAY : m - row * LAP, s0: 0, bars: LAP / BAR, mood: state.mood, part: rest ? 'drop' : lift ? 'lift' : 'run', final: false, fresh: rest };
    },
    layer: (slot) => NOTES.filter((n) => n.slot === slot && n.k < now.m - 1e-4).length,
  };
}
