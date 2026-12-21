import { tap } from './sfx.js';

const median = (xs) => {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function createCalibration(engine, options = {}) {
  const o = { bpm: 100, beats: 12, lead: 0.8, skip: 2, minTaps: 5, ...options };
  const spb = 60 / o.bpm;
  let beats = [];
  const taps = [];

  return {
    start(sound) {
      const t0 = engine.now() + o.lead;
      beats = Array.from({ length: o.beats }, (_, i) => t0 + i * spb);
      const play = sound || ((e, t, i) => tap(e, { at: t, strong: i % 4 === 0 }));
      beats.forEach((t, i) => play(engine, t, i));
      taps.length = 0;
      return beats.slice();
    },
    tap(evt) {
      const perf = globalThis.performance;
      const lag = evt && evt.timeStamp != null && perf ? Math.max(0, perf.now() - evt.timeStamp) / 1000 : 0;
      taps.push(engine.now() - lag);
      return taps.length;
    },
    get done() {
      return beats.length > 0 && engine.now() > beats[beats.length - 1] + spb;
    },
    result() {
      const offs = [];
      taps.forEach((t) => {
        let best = null;
        let idx = -1;
        beats.forEach((b, i) => {
          const d = t - b;
          if (best === null || Math.abs(d) < Math.abs(best)) {
            best = d;
            idx = i;
          }
        });
        if (best !== null && idx >= o.skip && Math.abs(best) < spb / 2) offs.push(best);
      });
      const m = median(offs);
      const spread = m == null ? null : median(offs.map((d) => Math.abs(d - m)));
      return { offset: m, count: offs.length, spread, ok: offs.length >= o.minTaps };
    },
    apply() {
      const r = this.result();
      if (r.ok) engine.setLatency(r.offset);
      return r;
    },
  };
}
