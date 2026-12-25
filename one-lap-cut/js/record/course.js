import { AIR, BAR, DROP, GOAL, LEAD as REST, PERFECT, REACH, RINGS, SLOT, nextMood, ringFor, worth } from '../core.js';
import { CHARGE_LEAD, CHARGE_ROOM, MIN_HOLD, flight } from './mixed.js';

export const RULES = 4;
export const DUO_RULES = 5;
const LEGACY_RULES = 1;
const GROWTH_RULES = 2;
const SHORT_JOIN_RULES = 3;
export const SPAN = RINGS[RINGS.length - 1] * BAR;
export const LEAD = 8;
const PACK = 6;
const LONG = 22;
const MOST = 200;
const STEP = SLOT * 1000;
const WIDE = REACH * 1000;
const FLY = AIR * 1000;
const JOIN_SPEED_LIMIT = 1.25;
const mod = (a, n) => ((a % n) + n) % n;
const ringAt = (rules, round, total) => (rules === DUO_RULES ? RINGS[Math.min(round, RINGS.length - 1)] : ringFor(total));
const whole = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

export function layout(rounds, rules = Array.isArray(rounds[0]) ? LEGACY_RULES : RULES) {
  const continuous = rules !== LEGACY_RULES;
  const parts = [];
  const thorns = [];
  const terrain = new Map();
  let mood = { key: 'minor', bass: 0, voice: 0 };
  let land = new Array(BAR).fill(0);
  let total = 0;
  let k = 0;
  let s0 = 0;
  let last = null;
  let turn = 0;
  rounds.forEach((row, i) => {
    const ks = continuous ? row.ks : row;
    const bars = ringAt(rules, i, total);
    const n = bars * BAR;
    if (last && (continuous || last.bars !== bars || n === SPAN)) {
      const from = last.bars;
      const slope = (s0 + DROP) / n - s0 / (from * BAR);
      parts.push({ k, len: DROP, rest: true, final: false, from, bars, mood, land, s0, slots: last.slots, n: last.n, turn, slope });
      turn += slope;
      k += DROP;
      s0 = (s0 + DROP) % n;
    }
    const len = Math.ceil((ks[ks.length - 1] + REST) / BAR) * BAR;
    const own = ks.map((q) => (s0 + q) % n);
    last = { k, len, rest: false, final: false, from: bars, bars, mood, land, s0, ks, own, gold: row.gold ?? [], slots: [...new Set(own)].sort((x, y) => x - y), n: ks.length, turn, slope: len / n };
    parts.push(last);
    ks.forEach((q, j) => thorns.push({ k: k + q, slot: own[j], part: parts.length - 1, round: i, ...(last.gold.includes(q) && { charge: true }) }));
    k += len;
    turn += last.slope;
    s0 = (s0 + len) % n;
    const pile = land.map((x, j) => x + own.filter((q) => q === j).length);
    terrain.set(bars, pile);
    total += worth(ks.length);
    const size = ringAt(rules, i + 1, total) * BAR;
    land = Array.from({ length: size }, (_, j) => pile[j % n]);
    mood = nextMood(mood, ks.length);
  });
  const start = mod(last.s0 - last.k, SPAN);
  const bars = RINGS.at(-1);
  const from = last.bars;
  const slope = (s0 + DROP) / SPAN - s0 / (from * BAR);
  parts.push({ k, len: DROP, rest: true, final: true, from, bars, mood, land, s0, slots: last.slots, n: last.n, turn, slope });
  const stop = k + DROP;
  const map = { parts, thorns, end: continuous ? stop : k, stop, land, total, start, spot: (q) => mod(start + q, SPAN), at: new Map(thorns.map((x) => [x.k, x])) };
  if (continuous) {
    terrain.set(bars, land);
    map.terrain = terrain;
    map.spot = (q) => q;
    const track = rules >= SHORT_JOIN_RULES ? joinWaves(map, rules >= RULES) : parts;
    map.turns = track.filter((p) => p.from !== p.bars);
    map.point = (q) => {
      const part = track.find((p) => q < p.k + p.len) ?? track.at(-1);
      const u = Math.max(0, Math.min(1, (q - part.k) / part.len));
      const turn = part.turn + u * part.slope;
      const radial = u * u * (3 - 2 * u);
      return { turn, radius: (part.from + (part.bars - part.from) * radial) / bars, from: part.from, bars: part.bars, radial };
    };
  }
  return map;
}

function joinWaves(map, paced) {
  const waves = map.parts.filter((part) => !part.rest);
  const finish = map.parts.at(-1);
  const parts = [];
  const track = [];
  const thorns = [];
  let first = 0;
  let turnShift = 0;
  let previousLast = null;
  let previousTurn = 0;
  waves.forEach((wave, round) => {
    const firstNote = wave.ks[0];
    const lastNote = wave.ks.at(-1);
    if (previousLast !== null) {
      const from = waves[round - 1].bars;
      const sourceTurn = wave.turn + firstNote / (wave.bars * BAR);
      const delta = sourceTurn - previousTurn;
      const forward = paced ? mod(Math.round(delta * SPAN), SPAN) / SPAN : mod(delta, 1);
      const slope = forward || (from === wave.bars ? 1 : 0);
      const baseGap = 2 - mod(firstNote - previousLast, 2);
      const gold = wave.gold.includes(firstNote) || waves[round - 1].gold.includes(waves[round - 1].ks.at(-1));
      const minGap = Math.max(slope * wave.bars * BAR / JOIN_SPEED_LIMIT, gold ? CHARGE_ROOM + 1 : 0);
      const gap = paced ? baseGap + 2 * Math.max(0, Math.ceil((minGap - baseGap) / 2)) : baseGap;
      first = previousLast + gap;
      track.push({ k: previousLast, len: gap, from, bars: wave.bars, turn: previousTurn, slope });
      turnShift = previousTurn + slope - sourceTurn;
    }
    const origin = round === 0 ? 0 : first - firstNote;
    const start = round === 0 ? 0 : first;
    const last = origin + lastNote;
    const final = round === waves.length - 1;
    const startOfMusic = round === 0 ? 0 : paced ? first - 0.5 : previousLast + 0.5;
    if (paced && round > 0) parts.at(-1).len = startOfMusic - parts.at(-1).k;
    const endOfMusic = final ? origin + wave.len : last + 0.5;
    const startOfTrack = start - origin;
    const endOfTrack = final ? origin + wave.len : last;
    parts.push({ ...wave, k: startOfMusic, len: endOfMusic - startOfMusic, offset: startOfMusic - origin });
    if (endOfTrack > start) track.push({
      ...wave, k: start, len: endOfTrack - start, turn: wave.turn + turnShift + startOfTrack / (wave.bars * BAR),
      slope: (endOfTrack - start) / (wave.bars * BAR),
    });
    wave.ks.forEach((q, j) => thorns.push({ k: origin + q, slot: wave.own[j], part: round, round, ...(wave.gold.includes(q) && { charge: true }) }));
    previousLast = last;
    previousTurn = wave.turn + turnShift + lastNote / (wave.bars * BAR);
  });
  const end = parts.at(-1).k + parts.at(-1).len;
  const outro = { ...finish, k: end, turn: finish.turn + turnShift };
  parts.push(outro);
  track.push(outro);
  Object.assign(map, { parts, thorns, end: end + outro.len, stop: end + outro.len, at: new Map(thorns.map((x) => [x.k, x])) });
  return track;
}

export function sound(rounds, rules = RULES) {
  if (!Array.isArray(rounds) || !rounds.length || rounds.length > MOST) return false;
  const duo = rules === DUO_RULES;
  if (duo && rounds.length !== RINGS.length) return false;
  let total = 0;
  for (const [round, row] of rounds.entries()) {
    const r = rules === LEGACY_RULES ? row : row?.ks;
    const n = ringAt(rules, round, total) * BAR;
    if ((!duo && total >= GOAL) || !Array.isArray(r) || !r.length || r.length > 200) return false;
    const first = rules === LEGACY_RULES ? n - 1 : Math.floor(Number.MAX_SAFE_INTEGER / STEP / MOST);
    if (!r.every((q, i) => (i ? whole(q, r[i - 1] + 1, r[i - 1] + 2 * n) : whole(q, 0, first)))) return false;
    if (duo && !(Array.isArray(row.gold) && row.gold.every((q) => r.includes(q) && r.every((x) => x === q || Math.abs(x - q) > CHARGE_ROOM)))) return false;
    total += worth(r.length);
  }
  return duo || total >= GOAL;
}

export function createDraft() {
  const rounds = [];
  let now = [];
  let gold = [];
  let t0 = 0;
  return {
    see(e) {
      if (e.type === 'round') t0 = e.t;
      if (e.type === 'round' || e.type === 'dead') now = [], gold = [];
      if (e.type === 'clear') {
        const k = Math.round((e.t - flight(e) / 2 - t0) / SLOT);
        now.push(k);
        if (e.charge) gold.push(k);
      }
      if (e.type === 'drop') {
        rounds.push({ ks: now, gold });
        now = [];
        gold = [];
      }
    },
    rounds: (mixed = false) => rounds.map(({ ks, gold }) => ({ ks: [...ks], ...(mixed && { gold: [...gold] }) })),
  };
}

export function createTake(map) {
  const s = { phase: 'idle', origin: 0, met: new Map(), taps: [], next: 0, heldAt: null, why: '', failK: null, deadAt: null };
  let events = [];
  const kNow = (ms) => ms / STEP;

  function fall(k, ms, why) {
    Object.assign(s, { phase: 'dead', heldAt: null, failK: k, why, deadAt: s.origin + ms / 1000 });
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
      const due = thorn.k * STEP + flight(thorn) * 500;
      if (ms < due) break;
      if (!s.met.has(thorn.k)) {
        const miss = s.taps.map((q) => q - thorn.k * STEP).filter((q) => Math.abs(q) < STEP * 0.9).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
        const why = thorn.charge ? (s.heldAt === null ? 'hold' : 'releaseLate') : miss === undefined ? 'still' : miss < 0 ? 'early' : 'late';
        fall(thorn.k, due, why);
        break;
      }
      s.next++;
      events.push({ type: 'clear', k: thorn.k, slot: thorn.slot, part: thorn.part, n: s.next, t: s.origin + due / 1000 });
    }
  }

  function jump(ms, charged = false) {
    const last = s.taps[s.taps.length - 1];
    if (last !== undefined && ms - last < FLY * 0.6) return null;
    s.taps.push(ms);
    const k = Math.round(kNow(ms));
    const err = ms - k * STEP;
    const thorn = map.at.get(k);
    const out = { k, err: err / 1000, t: s.origin + ms / 1000, charged };
    if (thorn) {
      if (s.met.has(k)) return { ...out, kind: 'free' };
      if (Math.abs(err) > WIDE || !!thorn.charge !== charged) return { ...out, kind: 'off' };
      s.met.set(k, ms);
      return { ...out, kind: 'clear', slot: thorn.slot, part: thorn.part, grade: Math.abs(err) <= PERFECT * 1000 ? 'perfect' : 'good' };
    }
    if (k < 0 || map.parts.some((m) => m.rest && k >= m.k && k < m.k + m.len)) return { ...out, kind: 'free' };
    const ahead = map.at.has(k + 1) && !s.met.has(k + 1) && err > 0;
    fall(k, ms, ahead ? 'early' : 'empty');
    return { ...out, kind: 'stray' };
  }

  return {
    state: s,
    start(t0) {
      Object.assign(s, { phase: 'run', origin: t0, met: new Map(), taps: [], next: 0, heldAt: null, why: '', failK: null, deadAt: null });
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
      const thorn = map.thorns[s.next];
      if (thorn?.charge && !s.met.has(thorn.k) && ms >= thorn.k * STEP - CHARGE_LEAD * 1000) {
        s.heldAt ??= ms;
        return null;
      }
      return jump(ms);
    },
    release(t, cancelled) {
      if (s.heldAt === null) return null;
      if (cancelled) {
        s.heldAt = null;
        return null;
      }
      const ms = Math.round((t - s.origin) * 1000);
      settle(ms);
      if (s.phase !== 'run') return null;
      const thorn = map.thorns[s.next];
      const held = ms - s.heldAt;
      s.heldAt = null;
      const err = ms - thorn.k * STEP;
      if (held < MIN_HOLD * 1000) fall(thorn.k, ms, 'hold');
      else if (err < -WIDE) fall(thorn.k, ms, 'releaseEarly');
      else if (err > WIDE) fall(thorn.k, ms, 'releaseLate');
      else return jump(ms, true);
      return null;
    },
    share: (t) => Math.max(0, Math.min(1, (t - s.origin) / SLOT / map.end)),
  };
}

export function proven(rounds, taps, rules = RULES) {
  if (!sound(rounds, rules) || !Array.isArray(taps) || !taps.length || taps.length > 9000) return false;
  const map = layout(rounds, rules);
  const last = rules === LEGACY_RULES ? 3600000 : Math.ceil(map.end * STEP) + 1;
  if (!taps.every((x, i) => Number.isInteger(x) && x > -60000 && x < last && (!i || x > taps[i - 1]))) return false;
  const take = createTake(map);
  take.start(0);
  for (const ms of taps) {
    const k = Math.round(ms / STEP);
    if (map.at.get(k)?.charge && !take.state.met.has(k)) {
      take.tap((ms - MIN_HOLD * 1000 - 20) / 1000);
      if (!take.release(ms / 1000)) return false;
    } else if (!take.tap(ms / 1000)) return false;
  }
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
  if (!raw || ![LEGACY_RULES, GROWTH_RULES, SHORT_JOIN_RULES, RULES, DUO_RULES].includes(raw.rules) || !sound(raw.rounds, raw.rules)) return null;
  const map = layout(raw.rounds, raw.rules);
  const rounds = raw.rules === LEGACY_RULES ? raw.rounds.map((r) => [...r]) : raw.rounds.map(({ ks, gold }) => ({ ks: [...ks], ...(raw.rules === DUO_RULES && { gold: [...gold] }) }));
  return freeze({ rules: raw.rules, rounds, rings: grooves(map), proven: false, notes: map.thorns.length, length: map.end * SLOT });
}

export function openRecord(raw) {
  const course = openCourse(raw);
  if (!course || !proven(raw.rounds, raw.taps, raw.rules)) return null;
  return freeze({ ...course, taps: [...raw.taps], proven: true });
}

export function openDraft(raw) {
  return openCourse([GROWTH_RULES, SHORT_JOIN_RULES].includes(raw?.rules) ? { ...raw, rules: RULES } : raw);
}

export function createSong(map) {
  let part = map.parts[0];
  let origin = 0;
  let here = 0;
  const after = (m) => map.parts[map.parts.indexOf(m) + 1];
  const find = (k) => map.parts.find((m) => k < m.k + m.len - 1e-6) || map.parts[map.parts.length - 1];
  const state = {
    get spikes() {
      const n = part.bars * BAR;
      const near = part.rest ? [] : part.ks.map((q, i) => [q, part.own[i]]).filter(([q]) => q > here - 0.5 && q < here + n - 0.5);
      return new Map(near.map(([, slot]) => [slot, { slot, born: -1 }]));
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
      const m = part.rest ? part : after(part);
      return { at: origin + m.k * SLOT, next: origin + (m.k + m.len) * SLOT, n: m.n };
    },
  };
  return {
    state,
    begin(t0) {
      origin = t0;
    },
    layer: (slot) => (part.land[slot] || 0) + (part.rest ? 0 : part.own.filter((q, i) => q === slot && part.ks[i] < here - 0.4).length),
    where(t) {
      const k = (t - origin) / SLOT;
      part = find(k);
      here = k - part.k + (part.offset ?? 0);
      const lift = !part.rest && after(part).rest && here > part.ks[part.ks.length - 1] + 0.4;
      const kind = part.rest ? (here >= part.len - 1e-4 ? 'end' : 'drop') : lift ? 'lift' : 'run';
      return { k: here, s0: part.s0, bars: part.bars, mood: part.mood, part: kind, final: part.final, fresh: false };
    },
  };
}
