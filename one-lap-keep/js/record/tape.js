import { createGame, BAR } from '../core.js';

export const RULES = 1;
const PACK = 6;
const LONG = 22;
const MOST = 6000;
const round = (x) => Math.round(x * 1e6) / 1e6;

export function createTape(t0) {
  const taps = [];
  let seen = -Infinity;
  return {
    taps,
    saw(t) {
      seen = Math.max(seen, t);
    },
    tap(t) {
      taps.push(seen > t ? [round(t - t0), round(seen - t0)] : round(t - t0));
      seen = Math.max(seen, t);
    },
  };
}

export const timing = (x) => (Array.isArray(x) ? { t: x[0], seen: x[1] } : { t: x, seen: x });

export function feed(game, x, t0 = 0) {
  const { t, seen } = timing(x);
  const before = seen > t ? game.advance(t0 + seen) : [];
  return { before, jump: game.tap(t0 + t) };
}

function shaped(taps) {
  const num = (x) => typeof x === 'number' && Number.isFinite(x) && x > -60 && x < 7200;
  return Array.isArray(taps) && taps.length > 0 && taps.length <= MOST && taps.every((x) => num(x) || (Array.isArray(x) && x.length === 2 && x.every(num) && x[1] >= x[0]));
}

export function replay(taps) {
  const game = createGame();
  const rounds = [];
  const take = (events) => {
    for (const e of events) if (e.type === 'drop') rounds.push({ bars: e.from, slots: e.heaps });
  };
  game.start(0);
  let last = -60;
  for (const x of taps) {
    take(game.advance(last));
    const r = feed(game, x);
    take(r.before);
    last = Math.max(last, timing(x).seen);
  }
  take(game.advance(last + 1));
  if (game.state.plan) take(game.advance(game.state.plan.next + 0.001));
  return { game, rounds };
}

const crowded = (notes) => {
  const n = new Map();
  for (const s of notes) n.set(s >> 3, (n.get(s >> 3) || 0) + 1);
  return [...n.values()].some((x) => x > PACK);
};

function fold(rounds) {
  const rings = rounds.map((r) => ({ bars: r.bars, slots: [...r.slots] }));
  const size = () => rings.reduce((a, r) => a + r.bars, 0);
  while (size() > LONG) {
    let best = null;
    for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) {
      if (rings[i].bars !== rings[j].bars) continue;
      const slots = [...new Set([...rings[i].slots, ...rings[j].slots])].sort((a, b) => a - b);
      const cost = slots.length / rings[i].bars + (rings[i].slots.length + rings[j].slots.length - slots.length) + (j - i) * 0.01 + (crowded(slots) ? 100 : 0);
      if (!best || cost < best.cost) best = { i, j, slots, cost };
    }
    if (!best) break;
    rings[best.i] = { bars: rings[best.i].bars, slots: best.slots };
    rings.splice(best.j, 1);
  }
  return rings;
}

const RISE = [1, 2, 3, 2, 4, 3, 5, 4];
const height = (slot) => RISE[slot % BAR] + (Math.floor(slot / BAR) % 2);

export function open(raw) {
  if (!raw || raw.rules !== RULES || !shaped(raw.taps)) return null;
  const { game, rounds } = replay(raw.taps);
  const s = game.state;
  if (s.phase !== 'done' || s.stats.falls !== 0) return null;
  const rings = fold(rounds).map((r) => ({ bars: r.bars, notes: r.slots.map((slot) => [slot, height(slot)]) }));
  return { rules: RULES, taps: raw.taps, cover: raw.cover, rings, proven: true, land: [...s.land], stats: { ...s.stats }, length: s.plan.next };
}

export const press = (tape) => open({ rules: RULES, taps: [...tape.taps] });
