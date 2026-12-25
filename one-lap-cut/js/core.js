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
export const CHARGE_AIR = 0.36;
export const CHARGE_LEAD = 2 * SLOT;
export const MIN_HOLD = 0.2;
export const CHARGE_HEIGHT = 1.65;
export const CHARGE_ROOM = 2;
const PLANT_GRACE = 0.015;

export const worth = (n) => (Math.min(n, CAP) * (Math.min(n, CAP) + 1)) / 2;
export const ringFor = (total) => RINGS[STEPS.filter((s) => total >= s).length];

export function nextMood(m, n) {
  if (n >= 5) return { ...m, key: 'major' };
  if (n >= 3) return { ...m, key: 'minor', bass: (m.bass + 1) % 3 };
  return { ...m, key: 'minor', voice: (m.voice + 1) % 3 };
}

export function createGame(script = null) {
  const g = { phase: 'idle' };
  let events = [];
  const emit = (type, data) => events.push({ type, ...data });
  const at = (k) => g.t0 + k * SLOT;
  const slots = () => g.bars * BAR;
  const slotOf = (k) => (((g.s0 + k) % slots()) + slots()) % slots();

  function round(t0, s0) {
    Object.assign(g, { phase: 'run', t0, s0, spikes: new Map(), pile: new Array(slots()).fill(0), cleared: 0, plan: null, deadAt: null, checked: -1, doneK: -1, heldAt: null });
    for (const { k, charge } of script?.thorns[g.rounds.length] ?? []) g.spikes.set(slotOf(k), { slot: slotOf(k), born: k - 1, at: t0 - SLOT / 2, due: k, charge, placed: true });
    emit('round', { t: t0 });
  }

  function start(t0) {
    Object.assign(g, { bars: 1, total: 0, land: new Array(BAR).fill(0), taps: [], mood: { key: 'minor', bass: 0, voice: 0 }, rounds: [], stats: { jumps: 0, perfect: 0, falls: 0, best: 0, lost: 0 } });
    round(t0, 0);
  }

  function retry(t0) {
    g.taps = [];
    round(t0, g.s0);
  }

  function covered(ts) {
    return g.taps.some((t) => ts - t >= EDGE - 1e-9 && ts - t <= AIR - EDGE + 1e-9);
  }

  function fall(slot, t, full = false, why = '') {
    g.phase = 'dead';
    g.heldAt = null;
    g.deadAt = t;
    g.stats.falls++;
    g.stats.lost += g.cleared;
    const lost = g.pile.map((n, i) => (n ? i : -1)).filter((i) => i >= 0);
    g.pile = g.pile.map(() => 0);
    emit('dead', { slot, t, full, lost, why });
  }

  function commit(k) {
    const when = Math.ceil((k + LEAD) / BAR) * BAR;
    const total = g.total + worth(g.cleared);
    const grown = g.rounds.length + 1;
    const bars = script ? script.rings[Math.min(grown, script.rings.length - 1)] : ringFor(total);
    const final = script ? grown >= script.rings.length : total >= GOAL;
    g.plan = { at: at(when), next: at(when + DROP), slot: slotOf(when), total, from: g.bars, bars, mood: nextMood(g.mood, g.cleared), n: g.cleared, final };
    emit('commit', { ...g.plan });
  }

  function drop() {
    const p = g.plan;
    const heaps = g.pile.map((n, i) => (n ? i : -1)).filter((i) => i >= 0);
    g.rounds.push({ n: p.n, t: p.at, bars: g.bars });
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
      const s = g.spikes.get(slotOf(k));
      const ts = at(k) + (s?.charge && s.born < k ? CHARGE_AIR : AIR) / 2;
      if (g.plan && t >= g.plan.at && ts > g.plan.at) drop();
      if (g.phase !== 'run' || t < ts) break;
      g.checked = k;
      const slot = slotOf(k);
      if (!s || s.born >= k) continue;
      const full = crowd(Math.floor(slot / BAR)) >= BAR;
      if (s.charge && !full && !s.met) fall(slot, ts, false, g.heldAt === null ? 'hold' : 'releaseLate');
      else if (full || (!s.charge && !covered(ts))) fall(slot, ts, full);
      else {
        g.spikes.delete(slot);
        g.pile[slot]++;
        g.cleared++;
        g.doneK = k;
        emit('clear', { slot, t: ts, n: g.cleared, left: g.spikes.size, layer: g.land[slot] + g.pile[slot], charge: !!s.charge });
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
  const duty = (k) => {
    const s = g.phase === 'run' && g.spikes.get(slotOf(k));
    return !!s && s.born < k;
  };

  const charging = () => (g.phase === 'run' && !g.plan ? [...g.spikes.values()].filter((s) => s.charge && !s.met).sort((a, b) => a.due - b.due)[0] : undefined);
  const beside = (slot) => [...g.spikes.values()].some((s) => {
    const gap = Math.abs(s.slot - slot);
    return s.charge && Math.min(gap, slots() - gap) <= CHARGE_ROOM;
  });

  function leap(t, charged) {
    g.taps.push(t);
    g.air = charged ? CHARGE_AIR : AIR;
  }

  function tap(t) {
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    settle(t);
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    const gold = charging();
    if (gold && t >= at(gold.due) - CHARGE_LEAD) {
      g.heldAt ??= t;
      return { kind: 'hold', slot: gold.slot, t };
    }
    const last = g.taps[g.taps.length - 1];
    if (last !== undefined && t - last < (g.air === CHARGE_AIR ? CHARGE_AIR : AIR * 0.6)) return null;
    leap(t, false);
    const k = Math.round((t - g.t0) / SLOT);
    const slot = slotOf(k);
    if (g.phase === 'drop' || g.plan || k < 0 || k === g.doneK) return { kind: 'free', slot, t };
    const err = t - at(k);
    const grade = Math.abs(err) <= PERFECT ? 'perfect' : 'good';
    const old = g.spikes.get(slot);
    if (old && old.born >= k) return { kind: 'free', slot, t };
    g.stats.jumps++;
    if (!old && err > PLANT_GRACE && duty(k + 1)) return { kind: 'off', slot: slotOf(k + 1), err: t - at(k + 1), grade: 'good', t };
    if (grade === 'perfect') g.stats.perfect++;
    if (old) return { kind: Math.abs(err) <= REACH ? 'clear' : 'off', slot, err, grade, t };
    if (beside(slot)) return { kind: 'free', slot, t };
    g.spikes.set(slot, { slot, born: k, at: t });
    const full = crowd(Math.floor(slot / BAR));
    return { kind: 'plant', slot, err, grade, t, crowd: full };
  }

  function release(t, cancelled = false) {
    settle(t);
    const from = g.heldAt;
    const gold = charging();
    if (from === null || from === undefined || !gold) return null;
    g.heldAt = null;
    if (cancelled) return null;
    const err = t - at(gold.due);
    const why = t - from < MIN_HOLD ? 'hold' : err < -REACH ? 'releaseEarly' : err > REACH ? 'releaseLate' : '';
    if (why) {
      fall(gold.slot, t, false, why);
      return null;
    }
    gold.met = true;
    leap(t, true);
    g.stats.jumps++;
    const grade = Math.abs(err) <= PERFECT ? 'perfect' : 'good';
    if (grade === 'perfect') g.stats.perfect++;
    return { kind: 'clear', slot: gold.slot, err, grade, t, charged: true };
  }

  function upcoming(t) {
    if (g.phase !== 'run' || g.plan) return null;
    for (let k = Math.max(0, g.checked + 1); k <= g.checked + 1 + slots(); k++) {
      const s = duty(k) && g.spikes.get(slotOf(k));
      if (s && !(s.charge ? s.met : covered(at(k) + AIR / 2))) return { k, charge: !!s.charge, wait: at(k) - t };
    }
    return null;
  }

  return {
    state: g,
    start,
    retry,
    advance,
    tap,
    release,
    upcoming,
    slots,
    slotOf,
    crowd,
    slotTime: at,
    phaseAt: (t) => (t - g.t0) / SLOT,
    layer: (slot) => (g.land[slot] || 0) + (g.pile[slot] || 0),
    height(t) {
      const last = g.taps[g.taps.length - 1];
      if (last === undefined) return 0;
      const u = (t - last) / (g.air ?? AIR);
      return u < 0 || u > 1 ? 0 : 4 * u * (1 - u) * (g.air === CHARGE_AIR ? CHARGE_HEIGHT : 1);
    },
    duty,
    where(t) {
      const p = g.plan;
      if (p && t >= p.at - 1e-4) return { k: (t - p.at) / SLOT, s0: p.slot, bars: p.bars, mood: p.mood, part: t >= p.next - 1e-4 ? (p.final ? 'end' : 'run') : 'drop', final: p.final, fresh: true };
      return { k: (t - g.t0) / SLOT, s0: g.s0, bars: g.bars, mood: g.mood, part: p ? 'lift' : 'run', final: false, fresh: false };
    },
  };
}
