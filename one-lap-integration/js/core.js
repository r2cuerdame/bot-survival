export const BPM = 108;
export const SLOT = 30 / BPM;
export const BAR = 8;
export const RINGS = [1, 2, 4];
export const STEPS = [10, 40];
export const GOAL = 90;
export const CAP = 8;
export const DROP = 16;
export const LEAD = 2;
export const AIR = 0.23;
export const EDGE = 0.03;
export const REACH = AIR / 2 - EDGE;
export const PERFECT = 0.04;

export const worth = (n) => (Math.min(n, CAP) * (Math.min(n, CAP) + 1)) / 2;
export const ringFor = (total) => RINGS[STEPS.filter((s) => total >= s).length];

export const TOP = 6;
export const HOP = [[1, -1, 2, -2, 3], [-1, 2, 3, -3, 1]];

export function sing(line, gap, slot) {
  if (line.deg === null) return { deg: slot % (TOP + 1), dir: 1 };
  let dir = line.dir;
  let deg = line.deg + HOP[slot % 2][(gap - 1) % HOP[0].length] * dir;
  if (deg > TOP || deg < 0) {
    deg = deg > TOP ? 2 * TOP - deg : -deg;
    dir = -dir;
  }
  return { deg, dir };
}

export function nextMood(m, n) {
  if (n >= 5) return { ...m, key: 'major' };
  if (n >= 3) return { ...m, key: 'minor', bass: (m.bass + 1) % 3 };
  return { ...m, key: 'minor', voice: (m.voice + 1) % 3 };
}

export function createGame() {
  const g = { phase: 'idle' };
  let events = [];
  const emit = (type, data) => events.push({ type, ...data });
  const at = (k) => g.t0 + k * SLOT;
  const slots = () => g.bars * BAR;
  const slotOf = (k) => (((g.s0 + k) % slots()) + slots()) % slots();

  function round(t0, s0) {
    Object.assign(g, { phase: 'run', t0, s0, spikes: new Map(), pile: new Array(slots()).fill(0), fresh: new Map(), last: null, line: g.tune, cleared: 0, plan: null, deadAt: null, checked: -1, doneK: -1 });
    emit('round', { t: t0 });
  }

  function start(t0) {
    Object.assign(g, { bars: 1, total: 0, land: new Array(BAR).fill(0), old: new Map(), tune: { deg: null, dir: 1 }, rings: [], taps: [], mood: { key: 'minor', bass: 0, voice: 0 }, rounds: [], stats: { jumps: 0, perfect: 0, falls: 0, best: 0, lost: 0 } });
    round(t0, 0);
  }

  function retry(t0) {
    g.taps = [];
    round(t0, g.s0);
  }

  function covered(ts) {
    return g.taps.some((t) => ts - t >= EDGE - 1e-9 && ts - t <= AIR - EDGE + 1e-9);
  }

  function fall(slot, t, full = false) {
    g.phase = 'dead';
    g.deadAt = t;
    g.stats.falls++;
    g.stats.lost += g.cleared;
    const lost = g.pile.map((n, i) => (n ? i : -1)).filter((i) => i >= 0);
    g.pile = g.pile.map(() => 0);
    emit('dead', { slot, t, full, lost });
  }

  function commit(k) {
    const when = Math.ceil((k + LEAD) / BAR) * BAR;
    const total = g.total + worth(g.cleared);
    g.plan = { at: at(when), next: at(when + DROP), slot: slotOf(when), total, from: g.bars, bars: ringFor(total), mood: nextMood(g.mood, g.cleared), n: g.cleared, final: total >= GOAL };
    emit('commit', { ...g.plan });
  }

  function drop() {
    const p = g.plan;
    const heaps = g.pile.map((n, i) => (n ? i : -1)).filter((i) => i >= 0);
    g.rounds.push({ n: p.n, t: p.at, bars: g.bars });
    g.rings.push({ bars: g.bars, key: g.mood.key, bass: g.mood.bass, voice: g.mood.voice, notes: [...g.fresh].sort((a, b) => a[0] - b[0]) });
    for (const [s, d] of g.fresh) g.old.set(s, d);
    g.fresh = new Map();
    g.tune = g.line;
    g.stats.best = Math.max(g.stats.best, p.n);
    const old = g.land.map((n, i) => n + g.pile[i]);
    g.total = p.total;
    g.bars = p.bars;
    g.mood = p.mood;
    g.land = Array.from({ length: slots() }, (_, i) => old[i % old.length]);
    g.pile = new Array(slots()).fill(0);
    g.t0 = p.at;
    g.s0 = p.slot;
    g.phase = 'drop';
    g.heaps = heaps;
    emit('drop', { ...p, t: p.at, heaps });
  }

  function settle(t) {
    while (g.phase === 'run') {
      const k = g.checked + 1;
      const ts = at(k) + AIR / 2;
      if (g.plan && t >= g.plan.at && ts > g.plan.at) drop();
      if (g.phase !== 'run' || t < ts) break;
      g.checked = k;
      const slot = slotOf(k);
      const s = g.spikes.get(slot);
      if (!s || s.born >= k) continue;
      if (!covered(ts)) fall(slot, ts);
      else {
        g.spikes.delete(slot);
        g.pile[slot]++;
        g.fresh.set(slot, s.deg);
        g.cleared++;
        g.doneK = k;
        emit('clear', { slot, t: ts, n: g.cleared, left: g.spikes.size, layer: g.land[slot] + g.pile[slot] });
        if (!g.spikes.size) commit(k);
      }
    }
    if (g.phase === 'drop' && t >= g.plan.next - (g.plan.final ? 0 : SLOT / 2)) {
      if (g.plan.final) {
        g.phase = 'done';
        emit('done', { t: g.plan.next });
      } else round(g.plan.next, slotOf(DROP));
    }
  }

  function advance(t) {
    if (g.phase !== 'idle') settle(t);
    if (g.taps) while (g.taps.length > 24) g.taps.shift();
    const out = events;
    events = [];
    return out;
  }

  const crowd = (bar) => [...g.spikes.keys()].filter((s) => Math.floor(s / BAR) === bar).length;

  function filled(slot) {
    const bar = Math.floor(slot / BAR);
    let n = 0;
    for (let s = bar * BAR; s < (bar + 1) * BAR; s++) if (s !== slot && (g.spikes.has(s) || g.pile[s])) n++;
    return n;
  }

  function tap(t) {
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    settle(t);
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    const last = g.taps[g.taps.length - 1];
    if (last !== undefined && t - last < AIR * 0.6) return null;
    g.taps.push(t);
    const k = Math.round((t - g.t0) / SLOT);
    const slot = slotOf(k);
    if (g.phase === 'drop' || g.plan || k < 0 || k === g.doneK) return { kind: 'free', slot, t };
    const err = t - at(k);
    const grade = Math.abs(err) <= PERFECT ? 'perfect' : 'good';
    const old = g.spikes.get(slot);
    if (old && old.born >= k) return { kind: 'free', slot, t };
    g.stats.jumps++;
    if (grade === 'perfect') g.stats.perfect++;
    if (old) return { kind: Math.abs(err) <= REACH ? 'clear' : 'off', slot, err, grade, t };
    const full = crowd(Math.floor(slot / BAR)) + 1;
    if (full < BAR && filled(slot) >= BAR - 1) return { kind: 'packed', slot, t };
    g.line = sing(g.line, g.last === null ? 1 : k - g.last, slot);
    g.last = k;
    g.spikes.set(slot, { slot, born: k, at: t, deg: g.line.deg });
    if (full >= BAR) fall(slot, t, true);
    return { kind: 'plant', slot, err, grade, t, crowd: full };
  }

  return {
    state: g,
    start,
    retry,
    advance,
    tap,
    slots,
    slotOf,
    crowd,
    slotTime: at,
    phaseAt: (t) => (t - g.t0) / SLOT,
    deg: (slot) => g.spikes.get(slot)?.deg ?? g.fresh.get(slot) ?? g.old.get(slot) ?? 2,
    layer: (slot) => (g.land[slot] || 0) + (g.pile[slot] || 0),
    height(t) {
      const last = g.taps[g.taps.length - 1];
      if (last === undefined) return 0;
      const u = (t - last) / AIR;
      return u < 0 || u > 1 ? 0 : 4 * u * (1 - u);
    },
    duty(k) {
      const s = g.phase === 'run' && g.spikes.get(slotOf(k));
      return !!s && s.born < k;
    },
    where(t) {
      const p = g.plan;
      if (p && t >= p.at - 1e-4) return { k: (t - p.at) / SLOT, s0: p.slot, bars: p.bars, mood: p.mood, part: t >= p.next - 1e-4 ? (p.final ? 'end' : 'run') : 'drop', final: p.final, fresh: true };
      return { k: (t - g.t0) / SLOT, s0: g.s0, bars: g.bars, mood: g.mood, part: p ? 'lift' : 'run', final: false, fresh: false };
    },
  };
}
