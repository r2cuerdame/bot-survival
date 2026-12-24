import { AIR, BAR, DROP, GOAL, PERFECT, REACH, RINGS, SLOT, nextMood, ringFor, worth } from '../core.js';

export const RULES = 1;
export const SPAN = RINGS[RINGS.length - 1] * BAR;
export const LEAD = 8;
export const SIGHT = SPAN - 3;
const LIFT = 8;
const PACK = 6;
const LONG = 22;
const MOST = 200;
const STEP = SLOT * 1000;
const WIDE = REACH * 1000;
const FLY = AIR * 1000;
const mod = (a, n) => ((a % n) + n) % n;
const whole = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

export function layout(rounds) {
  const parts = [];
  const thorns = [];
  let mood = { key: 'minor', bass: 0, voice: 0 };
  let land = new Array(BAR).fill(0);
  let total = 0;
  let k = 0;
  let turn = 0;
  rounds.forEach((cleared, i) => {
    const bars = ringFor(total);
    const n = bars * BAR;
    const was = i ? parts[parts.length - 1].bars : bars;
    if (was !== bars) {
      parts.push({ k, len: DROP, rest: true, final: false, from: was, bars, mood, land, slots: [...new Set(rounds[i - 1])], n: rounds[i - 1].length });
      k += DROP;
      if (bars === RINGS[RINGS.length - 1]) turn = k;
    }
    const slots = [...new Set(cleared)].sort((a, b) => a - b);
    parts.push({ k, len: n, rest: false, final: false, from: bars, bars, mood, land, slots, n: cleared.length });
    for (const slot of slots) thorns.push({ k: k + slot, slot, part: parts.length - 1 });
    k += n;
    const pile = land.map((x, j) => x + cleared.filter((s) => s === j).length);
    total += worth(cleared.length);
    const size = ringFor(total) * BAR;
    land = Array.from({ length: size }, (_, j) => pile[j % n]);
    mood = nextMood(mood, cleared.length);
  });
  const last = rounds[rounds.length - 1];
  parts.push({ k, len: DROP, rest: true, final: true, from: RINGS[2], bars: RINGS[2], mood, land, slots: [...new Set(last)], n: last.length });
  const start = mod(-turn, SPAN);
  return { parts, thorns, end: k, stop: k + DROP, land, total, start, spot: (q) => mod(start + q, SPAN), at: new Map(thorns.map((x) => [x.k, x])) };
}

export function sound(rounds) {
  if (!Array.isArray(rounds) || !rounds.length || rounds.length > MOST) return false;
  let total = 0;
  for (const r of rounds) {
    const top = ringFor(total) * BAR - 1;
    if (total >= GOAL || !Array.isArray(r) || !r.length || r.length > 200 || !r.every((s) => whole(s, 0, top))) return false;
    total += worth(r.length);
  }
  return total >= GOAL;
}

export function createDraft() {
  let rounds = [];
  let now = [];
  return {
    see(e) {
      if (e.type === 'round' || e.type === 'dead') now = [];
      if (e.type === 'clear') now.push(e.slot);
      if (e.type === 'drop') {
        rounds.push(now.sort((a, b) => a - b));
        now = [];
      }
    },
    rounds: () => rounds.map((r) => [...r]),
  };
}

export function createTake(map) {
  const s = { phase: 'idle', origin: 0, met: new Map(), taps: [], next: 0, why: '', failK: null, deadAt: null };
  let events = [];
  const kNow = (ms) => ms / STEP;

  function fall(k, ms, why) {
    Object.assign(s, { phase: 'dead', failK: k, why, deadAt: s.origin + ms / 1000 });
    events.push({ type: 'dead', k, why, t: s.deadAt });
  }

  function settle(ms) {
    while (s.phase === 'run') {
      const thorn = map.thorns[s.next];
      if (!thorn) {
        if (ms < map.end * STEP) break;
        s.phase = 'done';
        events.push({ type: 'done', t: s.origin + (map.end * STEP) / 1000 });
        break;
      }
      const due = thorn.k * STEP + FLY / 2;
      if (ms < due) break;
      if (!s.met.has(thorn.k)) {
        const miss = s.taps.map((q) => q - thorn.k * STEP).filter((q) => Math.abs(q) < STEP * 0.9).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
        fall(thorn.k, due, miss === undefined ? 'still' : miss < 0 ? 'early' : 'late');
        break;
      }
      s.next++;
      events.push({ type: 'clear', k: thorn.k, slot: thorn.slot, part: thorn.part, n: s.next, t: s.origin + due / 1000 });
    }
  }

  return {
    state: s,
    start(t0) {
      Object.assign(s, { phase: 'run', origin: t0, met: new Map(), taps: [], next: 0, why: '', failK: null, deadAt: null });
      events = [];
    },
    advance(t) {
      if (s.phase === 'run') settle((t - s.origin) * 1000);
      const out = events;
      events = [];
      return out;
    },
    tap(t) {
      if (s.phase !== 'run') return null;
      const ms = Math.round((t - s.origin) * 1000);
      settle(ms);
      if (s.phase !== 'run') return null;
      const last = s.taps[s.taps.length - 1];
      if (last !== undefined && ms - last < FLY * 0.6) return null;
      s.taps.push(ms);
      const k = Math.round(kNow(ms));
      const err = ms - k * STEP;
      const thorn = map.at.get(k);
      const out = { k, err: err / 1000, t: s.origin + ms / 1000 };
      if (thorn) {
        if (s.met.has(k)) return { ...out, kind: 'free' };
        if (Math.abs(err) > WIDE) return { ...out, kind: 'off' };
        s.met.set(k, ms);
        return { ...out, kind: 'clear', slot: thorn.slot, part: thorn.part, grade: Math.abs(err) <= PERFECT * 1000 ? 'perfect' : 'good' };
      }
      if (k < 0 || map.parts.some((m) => m.rest && k >= m.k && k < m.k + m.len)) return { ...out, kind: 'free' };
      const ahead = map.at.has(k + 1) && !s.met.has(k + 1) && err > 0;
      fall(k, ms, ahead ? 'early' : 'empty');
      return { ...out, kind: 'stray' };
    },
    share: (t) => Math.max(0, Math.min(1, (t - s.origin) / SLOT / map.end)),
  };
}

export function proven(rounds, taps) {
  if (!sound(rounds) || !Array.isArray(taps) || !taps.length || taps.length > 9000) return false;
  if (!taps.every((x, i) => Number.isInteger(x) && x > -60000 && x < 3600000 && (!i || x > taps[i - 1]))) return false;
  const map = layout(rounds);
  const take = createTake(map);
  take.start(0);
  for (const ms of taps) if (!take.tap(ms / 1000)) return false;
  take.advance((map.end + 1) * SLOT);
  return take.state.phase === 'done';
}

const crowded = (slots) => {
  const n = new Map();
  for (const s of slots) n.set(s >> 3, (n.get(s >> 3) || 0) + 1);
  return [...n.values()].some((x) => x > PACK);
};
const RISE = [1, 2, 3, 2, 4, 3, 5, 4];
const height = (slot) => RISE[slot % BAR] + (Math.floor(slot / BAR) % 2);

function grooves(map) {
  const rings = map.parts.filter((m) => !m.rest).map((m) => ({ bars: m.bars, slots: [...m.slots] }));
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
  return rings.map((r) => ({ bars: r.bars, notes: r.slots.map((s) => [s, height(s)]) }));
}

const freeze = (x) => {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(freeze);
  }
  return x;
};

export function openCourse(raw) {
  if (!raw || raw.rules !== RULES || !sound(raw.rounds)) return null;
  const map = layout(raw.rounds);
  return freeze({ rules: RULES, rounds: raw.rounds.map((r) => [...r]), rings: grooves(map), proven: false, notes: map.thorns.length, length: map.end * SLOT });
}

export function openRecord(raw) {
  const course = openCourse(raw);
  if (!course || !proven(raw.rounds, raw.taps)) return null;
  return freeze({ ...course, taps: [...raw.taps], proven: true });
}

export function createSong(map) {
  let part = map.parts[0];
  let origin = 0;
  const find = (k) => map.parts.find((m) => k < m.k + m.len - 1e-6) || map.parts[map.parts.length - 1];
  const lifted = (m) => !m.rest && map.parts[map.parts.indexOf(m) + 1]?.rest;
  const state = {
    get spikes() {
      return part.rest ? new Map() : new Map(part.slots.map((slot) => [slot, { slot, born: -1 }]));
    },
    get mood() {
      return part.mood;
    },
    get phase() {
      return part.rest ? 'drop' : 'run';
    },
    get heaps() {
      return part.slots;
    },
    get pile() {
      return [];
    },
    get plan() {
      const m = part.rest ? part : map.parts[map.parts.indexOf(part) + 1];
      return { at: origin + m.k * SLOT, next: origin + (m.k + m.len) * SLOT, n: m.n };
    },
  };
  return {
    state,
    begin(t0) {
      origin = t0;
    },
    layer: (slot) => part.land[slot] || 0,
    where(t) {
      const k = (t - origin) / SLOT;
      part = find(k);
      const at = k - part.k;
      const kind = part.rest ? (k >= part.k + part.len - 1e-4 ? 'end' : 'drop') : lifted(part) && part.len - at <= LIFT ? 'lift' : 'run';
      return { k: at, s0: 0, bars: part.bars, mood: part.mood, part: kind, final: part.final, fresh: false };
    },
  };
}
