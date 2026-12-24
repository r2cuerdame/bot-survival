import { AIR, SLOT } from '../core.js';
import { LEAD, SIGHT, SPAN } from './course.js';

export function createScene(map) {
  const land = [...Array(SPAN).keys()].map((i) => map.land[i] || 0);
  const state = { phase: 'idle', take: true, fixed: true, t0: 0, origin: 0, deadAt: null, s0: map.start, bars: SPAN / 8, plan: null, total: 0, cleared: 0, taps: [], spikes: new Map(), pile: [] };
  const scene = {
    state,
    track: {
      point: map.point ?? ((k) => ({ turn: (map.start + Math.max(0, k)) / SPAN, radius: 1 })),
      terrain: map.terrain ?? new Map([[SPAN / 8, land]]),
      turns: map.turns ?? [],
      barsAt: (k) => map.point ? map.parts[map.at.get(Math.round(k)).part].bars : SPAN / 8,
    },
    slots: () => SPAN,
    crowd: () => 0,
    layer: (i) => land[i],
    phaseAt: (t) => (t - state.t0) / SLOT,
    slotTime: (k) => state.t0 + k * SLOT,
    height(t) {
      const last = state.taps[state.taps.length - 1];
      if (last === undefined) return 0;
      const u = (t - last) / AIR;
      return u < 0 || u > 1 ? 0 : 4 * u * (1 - u);
    },
    start(t0) {
      Object.assign(state, { phase: 'run', t0, origin: t0, deadAt: null, taps: [], spikes: new Map() });
    },
    show(t, gone) {
      const k = (t - state.t0) / SLOT;
      const spikes = new Map();
      for (const x of map.thorns) {
        if (x.k > k + SIGHT) break;
        if (gone(x.k) || x.k < k - 1) continue;
        const seen = Math.max(x.k - SIGHT, -LEAD - 1);
        const slot = map.spot(x.k);
        const key = map.point ? `${map.parts[x.part].bars}:${x.slot}` : slot;
        if (map.point && spikes.has(key)) continue;
        spikes.set(key, { slot, k: x.k, born: -99, at: state.t0 + seen * SLOT });
      }
      state.spikes = spikes;
    },
  };
  return scene;
}

export const freshView = (game, now, sky) => ({ game, t: 0, now, dt: 0, sky, prev: sky, mix: 1, turn: 0, party: 0, kick: 0, shake: 0, flash: 0, hurt: -1, smile: 0, auto: undefined });

export function pace(view, t, now, dt) {
  const k = view.game.phaseAt(t);
  const beat = (((k / 2) % 1) + 1) % 1;
  const party = view.game.state.phase === 'done' ? 1 : 0;
  Object.assign(view, {
    t,
    now,
    dt,
    auto: party && !view.game.track ? view.game.slotTime(Math.floor(k / 4) * 4) : undefined,
    kick: view.game.state.phase === 'dead' ? 0 : Math.pow(1 - beat, 3),
    shake: Math.max(0, view.shake - dt * 3.4),
    flash: Math.max(0, view.flash - dt * 3.2),
    turn: view.turn + dt * 0.05,
  });
  view.party += (party - view.party) * Math.min(1, dt * 7);
}
