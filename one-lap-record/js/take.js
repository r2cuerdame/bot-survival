import { SLOT, BAR, RINGS, AIR, EDGE, REACH, PERFECT } from './core.js';

export const RULES = 1;
export const REST = 16;
export const LONG = 22;
export const PACK = 6;
export const SIGHT = 7;
export const FORGIVE = 3;
export const GRAZE = 0.12;
const STEP = SLOT * 1000;
const FLY = AIR * 1000;

const crowded = (notes, max) => {
  const n = new Map();
  for (const [s] of notes) n.set(s >> 3, (n.get(s >> 3) || 0) + 1);
  return [...n.values()].some((x) => x > max);
};

export function press(rounds, long = LONG) {
  const rings = rounds.map((r) => ({ ...r, notes: r.notes.map((n) => [...n]) }));
  const size = () => rings.reduce((a, r) => a + r.bars, 0);
  while (size() > long) {
    let best = null;
    for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) {
      if (rings[i].bars !== rings[j].bars) continue;
      const notes = [...new Map([...rings[i].notes, ...rings[j].notes])].sort((a, b) => a[0] - b[0]);
      if (crowded(notes, PACK)) continue;
      const cost = notes.length / rings[i].bars + (rings[i].notes.length + rings[j].notes.length - notes.length) + (j - i) * 0.01;
      if (!best || cost < best.cost) best = { i, j, notes, cost };
    }
    if (!best) break;
    rings[best.i] = { ...rings[best.j], notes: best.notes };
    rings.splice(best.j, 1);
  }
  return rings;
}

export function layout(rings) {
  const parts = [];
  const thorns = [];
  let k = 0;
  rings.forEach((r, i) => {
    const before = i ? rings[i - 1].bars : r.bars;
    if (before !== r.bars) {
      parts.push({ k, len: REST, rest: true, ring: i, from: before, bars: r.bars, s0: (r.bars * BAR - REST) % (r.bars * BAR) });
      k += REST;
    }
    parts.push({ k, len: r.bars * BAR, rest: false, ring: i, from: r.bars, bars: r.bars, s0: 0 });
    for (const [slot, deg] of r.notes) thorns.push({ k: k + slot, slot, deg, ring: i });
    k += r.bars * BAR;
  });
  const last = rings[rings.length - 1].bars;
  parts.push({ k, len: REST, rest: true, final: true, ring: rings.length, from: last, bars: last, s0: 0 });
  return { parts, thorns, end: k };
}

const whole = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
export function sound(rings) {
  if (!Array.isArray(rings) || rings.length < 3 || rings.length > 40) return false;
  let n = 0;
  let before = 1;
  for (const r of rings) {
    if (!r || !RINGS.includes(r.bars) || r.bars < before || !['minor', 'major'].includes(r.key) || !whole(r.bass, 0, 2) || !whole(r.voice, 0, 2)) return false;
    if (!Array.isArray(r.notes) || !r.notes.length) return false;
    let last = -1;
    for (const q of r.notes) {
      if (!Array.isArray(q) || !whole(q[0], last + 1, r.bars * BAR - 1) || !whole(q[1], 0, 6)) return false;
      last = q[0];
    }
    if (crowded(r.notes, BAR - 1)) return false;
    before = r.bars;
    n += r.notes.length;
  }
  return n >= 16 && before === RINGS[RINGS.length - 1];
}

export function createTake(rings, { graze = GRAZE } = {}) {
  const map = layout(rings);
  const total = map.thorns.length;
  const near = new Map(map.thorns.map((x) => [x.k, x]));
  const g = { phase: 'idle', take: true, rings, map, spikes: new Map(), pile: [], total: 0, cleared: 0, bars: rings[0].bars, taps: [], log: [], marks: [], s0: 0, plan: null, mood: rings[0], rounds: [] };
  const met = new Map();
  let origin = 0;
  let next = 0;
  let part = 0;
  let events = [];
  const emit = (type, data) => events.push({ type, ...data });
  const at = (k) => origin + k * SLOT;
  const REACHED = REACH * 1000;
  const WIDE = Math.max(REACH, graze) * 1000;
  const after = Math.max(FLY / 2, WIDE + 1);

  function enter(i) {
    part = i;
    const m = map.parts[i];
    g.t0 = at(m.k);
    g.s0 = m.s0;
    g.bars = m.bars;
    g.ring = m.ring;
    g.mood = rings[Math.min(m.ring, rings.length - 1)];
    g.plan = m.rest ? { at: g.t0, next: at(m.k + m.len), from: m.from, bars: m.bars, final: !!m.final, n: 6 } : null;
    g.phase = m.rest ? 'drop' : 'run';
    if (m.rest) emit('drop', { t: g.t0, next: g.plan.next, from: m.from, bars: m.bars, final: !!m.final, ring: m.ring });
    else emit('ring', { t: g.t0, ring: m.ring });
  }

  function start(t0) {
    origin = t0;
    next = 0;
    met.clear();
    Object.assign(g, { origin, cleared: 0, scratches: 0, taps: [], log: [], marks: [], spikes: new Map(), deadAt: null, why: null, passed: false });
    enter(0);
  }

  function fall(k, ms, why, err = null) {
    g.phase = 'dead';
    g.deadAt = origin + ms / 1000;
    g.why = why;
    g.failK = k;
    emit('dead', { t: g.deadAt, k, slot: mod(g.s0 + k - map.parts[part].k), why, err, lost: [] });
  }

  const mod = (x) => ((x % (g.bars * BAR)) + g.bars * BAR) % (g.bars * BAR);

  function scratch(k, ms, kind) {
    g.scratches++;
    g.marks.push({ k, kind });
    emit('scratch', { t: origin + ms / 1000, k, n: g.scratches, kind });
    if (g.scratches > FORGIVE) fall(k, ms, 'scratch');
  }

  function settle(t) {
    const ms = (t - origin) * 1000;
    while (g.phase !== 'dead' && g.phase !== 'done') {
      const thorn = map.thorns[next];
      const due = thorn ? thorn.k * STEP + after : Infinity;
      const m = map.parts[part];
      const turn = (m.k + m.len) * STEP;
      if (Math.min(due, turn) > ms) break;
      if (due <= turn || (part === map.parts.length - 1 && thorn)) {
        next++;
        const err = met.get(thorn.k);
        if (err === undefined) {
          fall(thorn.k, due, 'thorn');
          break;
        }
        g.cleared++;
        emit('clear', { t: origin + due / 1000, k: thorn.k, slot: thorn.slot, ring: thorn.ring, deg: thorn.deg, n: g.cleared, ok: Math.abs(err) <= REACHED });
        if (Math.abs(err) > REACHED) scratch(thorn.k, due, 'graze');
      } else if (part < map.parts.length - 1) {
        enter(part + 1);
      } else {
        g.phase = 'done';
        g.passed = true;
        emit('done', { t: origin + turn / 1000 });
      }
    }
    show(ms / STEP);
  }

  function show(now) {
    g.spikes = new Map();
    const m = map.parts[part];
    const early = m.rest && !m.final && now - m.k > SIGHT;
    if (g.phase !== 'run' && g.phase !== 'dead' && !early) return;
    const n = g.bars * BAR;
    for (let i = Math.max(0, next - 2); i < map.thorns.length; i++) {
      const x = map.thorns[i];
      if (x.k >= now + n - 1.5 || rings[x.ring].bars !== g.bars) break;
      if (i < next && !(g.phase === 'dead' && x.k === g.failK)) continue;
      if (met.has(x.k) && now > x.k + 0.41) continue;
      const born = Math.max(x.k - n + 1.5, early || m.k <= x.k - x.slot ? restOf(x.ring) : -99);
      g.spikes.set(x.slot, { slot: x.slot, k: x.k, born: -99, at: at(born), deg: x.deg });
    }
  }

  function restOf(ring) {
    const q = map.parts.find((m) => m.rest && !m.final && m.ring === ring);
    return q ? q.k + SIGHT : -99;
  }

  function tap(t) {
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    const ms = Math.round((t - origin) * 1000);
    settle(origin + ms / 1000);
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    const last = g.log[g.log.length - 1];
    if (last !== undefined && ms - last < FLY * 0.6) return null;
    g.log.push(ms);
    g.taps.push(origin + ms / 1000);
    if (g.taps.length > 24) g.taps.shift();
    const k = Math.round(ms / STEP);
    const err = Math.round(ms - k * STEP);
    const slot = mod(g.s0 + k - map.parts[part].k);
    const thorn = near.get(k);
    if (thorn && !met.has(k) && Math.abs(err) <= WIDE) {
      met.set(k, err);
      const ok = Math.abs(err) <= REACHED;
      return { kind: ok ? 'clear' : 'graze', slot, k, deg: thorn.deg, ring: thorn.ring, err: err / 1000, grade: Math.abs(err) <= PERFECT * 1000 ? 'perfect' : 'good', t };
    }
    const here = map.parts.find((m) => k >= m.k && k < m.k + m.len);
    if (k < 0 || !here || here.rest) return { kind: 'free', slot, k, t };
    scratch(k, ms, thorn ? 'miss' : 'empty');
    return { kind: 'scratch', slot, k, t };
  }

  function advance(t) {
    if (g.phase !== 'idle') settle(t);
    const out = events;
    events = [];
    return out;
  }

  return {
    state: g,
    start,
    advance,
    tap,
    total,
    slots: () => g.bars * BAR,
    slotOf: (k) => mod(g.s0 + k),
    crowd: () => 0,
    slotTime: at,
    phaseAt: (t) => (t - g.t0) / SLOT,
    whole: (t) => (t - origin) / SLOT,
    progress: (t) => Math.max(0, Math.min(1, (t - origin) / SLOT / map.end)),
    needle(t) {
      const k = Math.min(map.end, Math.max(0, ((g.phase === 'dead' ? g.deadAt : t) - origin) / SLOT));
      const m = map.parts.find((q) => k < q.k + q.len) || map.parts[map.parts.length - 1];
      return m.rest ? m.ring : m.ring + (k - m.k) / m.len;
    },
    layer: () => 0,
    deg: (slot) => g.spikes.get(slot)?.deg ?? 0,
    height(t) {
      const last = g.taps[g.taps.length - 1];
      if (last === undefined) return 0;
      const u = (t - last) / AIR;
      return u < 0 || u > 1 ? 0 : 4 * u * (1 - u);
    },
    duty: (k) => near.has(k),
    where(t) {
      const k = (t - origin) / SLOT;
      let i = map.parts.findIndex((m) => k < m.k + m.len - 1e-6);
      if (i < 0) i = map.parts.length;
      const m = map.parts[Math.min(i, map.parts.length - 1)];
      return { k, over: i >= map.parts.length, at: k - m.k, part: m, ring: Math.min(m.ring, rings.length - 1) };
    },
  };
}

export function perfect(rings) {
  return layout(rings).thorns.map((x) => Math.round(x.k * STEP));
}

export function verify(rec) {
  if (!rec || rec.rules !== RULES || !sound(rec.rings) || !Array.isArray(rec.take) || rec.take.length > 1200) return false;
  if (!rec.take.every((x, i) => Number.isInteger(x) && (i === 0 || x > rec.take[i - 1]))) return false;
  const take = createTake(rec.rings);
  take.start(0);
  for (const ms of rec.take) if (!take.tap(ms / 1000)) return false;
  take.advance((take.state.map.end + REST + 1) * SLOT);
  return take.state.passed;
}

export const record = (rings, take = null) => ({ rules: RULES, title: null, rings, take });

export function load(text) {
  try {
    const rec = JSON.parse(text);
    if (!rec || rec.rules !== RULES || !sound(rec.rings)) return null;
    return { ...record(rec.rings, Array.isArray(rec.take) ? rec.take : null), title: null, fail: whole(rec.fail, 0, 9999) ? rec.fail : null, proven: verify(rec) };
  } catch (e) {
    return null;
  }
}
