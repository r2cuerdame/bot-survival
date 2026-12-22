export const SLOTS = 8;
export const LAPS = 4;
export const DROP_BARS = 2;
export const AIR = 0.23;
export const EDGE = 0.03;
export const REACH = AIR / 2 - EDGE;
export const PERFECT = 0.04;

export const SETS = [
  { name: '새벽', bpm: 100, pre: [], offers: [[4], [2], [6], [5]] },
  { name: '아침', bpm: 108, pre: [], offers: [[4, 2], [6, 3], [1, 5], [3, 6]] },
  { name: '한낮', bpm: 118, pre: [0], offers: [[3, 4], [6, 5], [2, 4], [1, 5]] },
  { name: '노을', bpm: 126, pre: [0, 3], offers: [[6, 5, 4], [2, 1, 5], [4, 5, 1], [1, 6, 2]] },
];

export const slotDur = (set) => 30 / SETS[set].bpm;

export function createGame() {
  const g = {
    phase: 'idle',
    set: 0,
    t0: 0,
    grown: 0,
    offers: [],
    offerBar: 0,
    spikes: new Map(),
    taps: [],
    dropAt: null,
    nextAt: null,
    deadAt: null,
    checked: -1,
    stats: { jumps: 0, perfect: 0, falls: 0, extra: 0 },
    loops: [],
  };
  let events = [];
  const emit = (type, data) => events.push({ type, ...data });
  const dur = () => slotDur(g.set);
  const at = (k) => g.t0 + k * dur();

  function refill(list) {
    const free = list.filter((s) => !g.spikes.has(s));
    for (const s of [4, 2, 6, 3, 5, 1]) if (free.length < list.length && !g.spikes.has(s) && !free.includes(s)) free.push(s);
    return free;
  }

  function begin(set, t0) {
    g.phase = 'run';
    g.set = set;
    g.t0 = t0;
    g.grown = 0;
    g.dropAt = null;
    g.nextAt = null;
    g.deadAt = null;
    g.checked = -1;
    g.spikes = new Map(SETS[set].pre.map((s) => [s, { slot: s, born: -99, at: t0 - 1, pre: true }]));
    g.offers = refill(SETS[set].offers[0]);
    g.offerBar = 0;
    emit('set', { set, t: t0 });
  }

  function start(set, t0) {
    g.taps = [];
    begin(set, t0);
  }

  function covered(ts) {
    return g.taps.some((t) => ts - t >= EDGE - 1e-9 && ts - t <= AIR - EDGE + 1e-9);
  }

  function advance(t) {
    if (g.phase === 'run') {
      while (g.phase === 'run') {
        const k = g.checked + 1;
        const ts = at(k) + AIR / 2;
        if (t < ts) break;
        if (g.dropAt !== null && k >= g.dropAt * SLOTS) break;
        g.checked = k;
        const s = g.spikes.get(k % SLOTS);
        if (s && s.born < k && !covered(ts)) {
          g.phase = 'dead';
          g.deadAt = ts;
          g.stats.falls++;
          emit('dead', { slot: k % SLOTS, t: ts });
        }
      }
      if (g.phase === 'run' && g.dropAt !== null && t >= at(g.dropAt * SLOTS)) {
        g.phase = 'drop';
        const loop = [...g.spikes.keys()].sort((a, b) => a - b);
        g.loops[g.set] = loop;
        emit('drop', { set: g.set, t: at(g.dropAt * SLOTS), loop, spikes: [...g.spikes.values()] });
        g.spikes = new Map();
      }
    }
    if (g.phase === 'drop') {
      const last = g.set === SETS.length - 1;
      const lead = last ? 0 : slotDur(g.set + 1) / 2;
      if (t >= g.nextAt - lead) {
        if (last) {
          g.phase = 'done';
          emit('done', { t: g.nextAt });
        } else begin(g.set + 1, g.nextAt);
      }
    }
    while (g.taps.length > 24) g.taps.shift();
    const out = events;
    events = [];
    return out;
  }

  function choke(slot, t) {
    if (g.offers.length || g.dropAt !== null) return;
    g.phase = 'dead';
    g.deadAt = t;
    g.stats.falls++;
    emit('dead', { slot, t, full: true });
  }

  function commitDrop(bar) {
    g.dropAt = bar;
    g.nextAt = at((bar + DROP_BARS) * SLOTS);
    emit('commit', { t: at(bar * SLOTS), next: g.nextAt });
  }

  function tap(t) {
    if (g.phase !== 'run' && g.phase !== 'drop') return null;
    const last = g.taps[g.taps.length - 1];
    if (last !== undefined && t - last < AIR * 0.6) return null;
    g.taps.push(t);
    const k = Math.round((t - g.t0) / dur());
    if (g.phase === 'drop' || k < 0) return { kind: 'free', t };
    const slot = k % SLOTS;
    const bar = Math.floor(k / SLOTS);
    const err = t - at(k);
    const grade = Math.abs(err) <= PERFECT ? 'perfect' : 'good';
    g.stats.jumps++;
    if (grade === 'perfect') g.stats.perfect++;
    if (g.spikes.has(slot)) return { kind: Math.abs(err) <= REACH ? 'clear' : 'off', slot, err, grade, t };
    if (g.dropAt !== null && bar >= g.dropAt) return { kind: 'free', t };
    g.spikes.set(slot, { slot, born: k, at: t, pre: false });
    if (bar >= g.offerBar && g.dropAt === null && g.offers.includes(slot)) {
      const missed = g.offers.filter((s) => s !== slot);
      g.grown++;
      if (g.grown >= LAPS) {
        g.offers = [];
        commitDrop(bar + 1);
      } else {
        g.offers = refill(SETS[g.set].offers[g.grown]);
        g.offerBar = bar + 1;
        choke(slot, t);
      }
      return { kind: 'plant', slot, err, grade, t, grown: g.grown, missed };
    }
    g.stats.extra++;
    if (g.offers.includes(slot)) g.offers = refill(g.offers);
    choke(slot, t);
    return { kind: 'extra', slot, err, grade, t };
  }

  return {
    state: g,
    start,
    advance,
    tap,
    slotTime: at,
    phaseAt: (t) => (t - g.t0) / dur(),
    height(t) {
      const last = g.taps[g.taps.length - 1];
      if (last === undefined) return 0;
      const u = (t - last) / AIR;
      return u < 0 || u > 1 ? 0 : 4 * u * (1 - u);
    },
    duties(bar) {
      const out = [...g.spikes.values()].filter((s) => s.born < bar * SLOTS + s.slot).map((s) => s.slot);
      if (g.dropAt !== null && bar >= g.dropAt) return [];
      return out;
    },
  };
}
