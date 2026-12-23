import { createGame, SLOT, BAR, CAP } from '../js/core.js';

export function rng(seed) {
  let a = seed * 7919 + 13;
  const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  r();
  return { r, gauss: () => Math.sqrt(-2 * Math.log(r())) * Math.cos(6.283185 * r()) };
}

function spread(n, slots, r) {
  const pool = [...Array(slots).keys()];
  const out = [];
  while (out.length < n && pool.length) {
    const s = pool.splice(Math.floor(r() * pool.length), 1)[0];
    if (out.filter((q) => Math.floor(q / BAR) === Math.floor(s / BAR)).length < BAR - 1) out.push(s);
  }
  return new Set(out);
}

export const BOTS = {
  '하나씩': { each: 1 },
  '3개씩': { each: 3 },
  '5개씩': { each: 5 },
  '7개씩': { each: 7 },
  '계속 벌이기': { hold: 4 },
  '모든 칸 연타': { mash: true },
};

export function brain(bot, r) {
  let plan = null;
  let key = null;
  return (g, k) => {
    const s = g.state;
    if (bot.mash) return true;
    if (g.duty(k)) return true;
    if (s.plan || s.phase !== 'run') return false;
    const id = s.t0;
    if (id !== key) {
      key = id;
      plan = bot.each ? spread(bot.each, g.slots(), r) : null;
    }
    const slot = g.slotOf(k);
    if (s.spikes.has(slot)) return false;
    if (bot.each) return k < g.slots() && plan.has(slot);
    return s.cleared + s.spikes.size < CAP + 4 && s.spikes.size < bot.hold && r() < 0.6;
  };
}

export function run(bot, { sd = 0, seed = 1, limit = 1200, shift = null, watch = null, retry = true, make = createGame } = {}) {
  const { r, gauss } = rng(seed);
  const g = make();
  g.start(1);
  const think = brain(bot, r);
  const seen = new Map();
  const log = [];
  const flow = [];
  let base = 1;
  let back = 0;
  let lostTime = 0;
  let t = 0.9;
  while (t < limit) {
    t += 0.005;
    for (const e of g.advance(t)) {
      log.push(e);
      if (e.type === 'dead') {
        lostTime += e.t - g.state.t0;
        if (!retry) return { g, log, t, flow, lostTime, end: 'dead' };
        back = e.t + 0.55 + 4 * SLOT;
      }
    }
    const s = g.state;
    watch?.(g, t);
    if (s.phase === 'done') break;
    if (s.phase === 'dead') {
      if (t >= back - 4 * SLOT) g.retry(back);
      continue;
    }
    if (s.t0 !== base) {
      base = s.t0;
      seen.clear();
    }
    const k = Math.round(g.phaseAt(t));
    if (k >= 0 && s.phase === 'run' && flow[flow.length - 1]?.k !== k) flow.push({ k, n: s.spikes.size });
    for (const q of [k, k + 1]) {
      if (q < 0 || s.phase !== 'run') continue;
      if (!seen.has(q)) {
        if (t < g.slotTime(q) - 0.13) continue;
        seen.set(q, think(g, q) ? (shift && g.duty(q) ? shift(q) : (Math.max(-3, Math.min(3, gauss())) * sd) / 1000) : null);
      }
      const e = seen.get(q);
      if (e !== null && t >= g.slotTime(q) + e) {
        seen.set(q, null);
        const out = g.tap(g.slotTime(q) + e);
        if (out) log.push({ type: 'tap', ...out });
      }
    }
  }
  return { g, log, t: t - 1, flow, lostTime, end: g.state.phase };
}
