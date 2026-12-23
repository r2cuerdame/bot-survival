import { SLOT, BAR, CAP } from './core.js';

const SR = 44100;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [48, 55, 60, 64],
  [55, 59, 62, 67],
];
const ROOTS = [45, 41, 48, 43];
const SEQ = {
  minor: { 1: [0], 2: [0, 1], 4: [0, 1, 2, 3] },
  major: { 1: [2], 2: [2, 3], 4: [2, 3, 0, 1] },
};
const LADDER = CHORDS.map((ch) => {
  const pcs = new Set(ch.map((m) => m % 12));
  return [...Array(30).keys()].map((i) => 67 + i).filter((m) => pcs.has(m % 12));
});
const NOTES = [...new Set(LADDER.flatMap((l) => l.slice(0, 7)))];
const BASS = [
  [2, 6, 10, 14],
  [2, 3, 6, 10, 11, 14],
  [0, 3, 6, 8, 11, 14],
];
export const chordAt = (key, bars, bar) => SEQ[key][bars][((bar % bars) + bars) % bars];
export const noteAt = (chord, deg) => LADDER[chord][deg];
export const tension = (n) => (n >= 6 ? 4 : n >= 4 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0);

async function render(sec, build) {
  const c = new OfflineAudioContext(1, Math.ceil(sec * SR), SR);
  build(c);
  return c.startRendering();
}

function noiseSrc(c, sec, seed = 7) {
  const b = c.createBuffer(1, Math.ceil(sec * SR), SR);
  const d = b.getChannelData(0);
  let a = seed;
  for (let i = 0; i < d.length; i++) {
    a = (a * 16807) % 2147483647;
    d[i] = (a / 2147483647) * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = b;
  s.start(0);
  return s;
}

function env(c, points) {
  const g = c.createGain();
  g.gain.setValueAtTime(points[0][1], points[0][0]);
  for (let i = 1; i < points.length; i++) g.gain.linearRampToValueAtTime(points[i][1], points[i][0]);
  return g;
}

function decay(c, peak, sec, attack = 0.002) {
  const g = c.createGain();
  g.gain.setValueAtTime(0, 0);
  g.gain.linearRampToValueAtTime(peak, attack);
  g.gain.exponentialRampToValueAtTime(0.0008, sec);
  g.gain.linearRampToValueAtTime(0, sec + 0.01);
  return g;
}

function filt(c, type, f, q = 0.7) {
  const n = c.createBiquadFilter();
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  return n;
}

function osc(c, type, f, out, det = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = det;
  o.connect(out);
  o.start(0);
  return o;
}

function chain(...n) {
  for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]);
  return n[0];
}

export async function bake() {
  const b = {};
  const jobs = [];
  const add = (name, sec, build) => jobs.push(render(sec, build).then((x) => (b[name] = x)));

  add('kick', 0.36, (c) => {
    const g = decay(c, 0.95, 0.32);
    g.connect(c.destination);
    const o = osc(c, 'sine', 170, g);
    o.frequency.setValueAtTime(190, 0);
    o.frequency.exponentialRampToValueAtTime(48, 0.09);
    chain(noiseSrc(c, 0.02), filt(c, 'highpass', 2500), decay(c, 0.35, 0.014), c.destination);
  });
  add('clap', 0.3, (c) => {
    const g = env(c, [[0, 0], [0.001, 0.8], [0.009, 0.1], [0.011, 0.8], [0.02, 0.1], [0.022, 0.9], [0.07, 0.22], [0.26, 0]]);
    chain(noiseSrc(c, 0.3, 11), filt(c, 'bandpass', 1700, 0.8), g, c.destination);
  });
  add('hat', 0.07, (c) => chain(noiseSrc(c, 0.07, 23), filt(c, 'highpass', 8200), decay(c, 0.5, 0.045), c.destination));
  add('open', 0.24, (c) => chain(noiseSrc(c, 0.24, 29), filt(c, 'highpass', 7000), decay(c, 0.45, 0.2), c.destination));
  add('snare', 0.18, (c) => {
    chain(noiseSrc(c, 0.18, 31), filt(c, 'highpass', 1400), decay(c, 0.5, 0.13), c.destination);
    const g = decay(c, 0.4, 0.09);
    g.connect(c.destination);
    osc(c, 'triangle', 210, g);
  });
  add('crash', 1.8, (c) => chain(noiseSrc(c, 1.8, 37), filt(c, 'highpass', 4200), decay(c, 0.55, 1.7), c.destination));
  add('riser', 2.4, (c) => {
    const f = filt(c, 'bandpass', 400, 1.6);
    f.frequency.setValueAtTime(400, 0);
    f.frequency.exponentialRampToValueAtTime(7500, 2.35);
    chain(noiseSrc(c, 2.4, 41), f, env(c, [[0, 0], [2.3, 0.75], [2.38, 0]]), c.destination);
  });
  add('heap', 0.3, (c) => {
    chain(noiseSrc(c, 0.3, 53), filt(c, 'lowpass', 900, 0.8), decay(c, 0.7, 0.2), c.destination);
    const g = decay(c, 0.5, 0.2);
    g.connect(c.destination);
    const o = osc(c, 'sine', 210, g);
    o.frequency.setValueAtTime(230, 0);
    o.frequency.exponentialRampToValueAtTime(95, 0.12);
  });
  ROOTS.forEach((m, i) =>
    add('bass' + i, 0.24, (c) => {
      const f = filt(c, 'lowpass', 900, 4);
      f.frequency.setValueAtTime(1500, 0);
      f.frequency.exponentialRampToValueAtTime(260, 0.2);
      chain(f, env(c, [[0, 0], [0.004, 0.5], [0.15, 0.36], [0.22, 0]]), c.destination);
      osc(c, 'sawtooth', hz(m - 12), f, -6);
      osc(c, 'sawtooth', hz(m - 12), f, 7);
      osc(c, 'square', hz(m - 12), f);
    }),
  );
  CHORDS.forEach((ch, i) => {
    add('saw' + i, 2.6, (c) => {
      const mix = c.createGain();
      mix.gain.value = 0.05;
      chain(mix, filt(c, 'highpass', 180), filt(c, 'lowpass', 6800), env(c, [[0, 0], [0.012, 1], [2.45, 0.9], [2.58, 0]]), c.destination);
      for (const m of [...ch, ch[0] + 24, ch[2] + 12]) for (const d of [-17, -8, 0, 9, 16]) osc(c, 'sawtooth', hz(m + 12), mix, d);
    });
    add('stab' + i, 0.34, (c) => {
      const f = filt(c, 'lowpass', 2600, 1);
      f.frequency.setValueAtTime(3400, 0);
      f.frequency.exponentialRampToValueAtTime(500, 0.3);
      chain(f, decay(c, 0.085, 0.3), c.destination);
      for (const m of ch) for (const d of [-9, 8]) osc(c, 'sawtooth', hz(m + 12), f, d);
    });
  });
  for (const m of new Set(NOTES)) {
    add('sing' + m, 0.6, (c) => {
      const g = decay(c, 0.42, 0.5, 0.006);
      const v1 = filt(c, 'bandpass', 900, 3);
      const v2 = filt(c, 'bandpass', 2300, 5);
      const dry = c.createGain();
      dry.gain.value = 0.3;
      const src = c.createGain();
      src.connect(v1).connect(g);
      src.connect(v2).connect(g);
      src.connect(dry).connect(g);
      g.connect(c.destination);
      const o = osc(c, 'sawtooth', hz(m), src);
      o.frequency.setValueAtTime(hz(m) * 0.94, 0);
      o.frequency.exponentialRampToValueAtTime(hz(m), 0.035);
      osc(c, 'square', hz(m), src, 5);
      osc(c, 'sine', hz(m + 12), src);
    });
    add('soil0_' + m, 0.42, (c) => {
      const f = filt(c, 'lowpass', 3600, 2);
      f.frequency.setValueAtTime(4200, 0);
      f.frequency.exponentialRampToValueAtTime(700, 0.3);
      chain(f, decay(c, 0.3, 0.36), c.destination);
      osc(c, 'triangle', hz(m), f);
      osc(c, 'sawtooth', hz(m), f, 6);
    });
    add('soil1_' + m, 0.4, (c) => {
      const g = decay(c, 0.5, 0.34);
      g.connect(c.destination);
      osc(c, 'sine', hz(m), g);
      const h = decay(c, 0.2, 0.09);
      h.connect(c.destination);
      osc(c, 'sine', hz(m) * 3.93, h);
    });
    add('soil2_' + m, 0.36, (c) => {
      const f = filt(c, 'lowpass', 5200);
      chain(f, env(c, [[0, 0], [0.003, 0.2], [0.09, 0.13], [0.2, 0.05], [0.34, 0]]), c.destination);
      osc(c, 'square', hz(m), f, -4);
      osc(c, 'square', hz(m), f, 5);
    });
    add('bell' + m, 0.9, (c) => {
      for (const [q, peak, sec] of [[2, 0.16, 0.8], [5.4, 0.07, 0.4], [4, 0.05, 0.55]]) {
        const g = decay(c, peak, sec);
        g.connect(c.destination);
        osc(c, 'sine', hz(m) * q, g);
      }
    });
    add('lead' + m, 0.62, (c) => {
      const f = filt(c, 'lowpass', 7200, 0.8);
      chain(f, decay(c, 0.11, 0.55, 0.004), c.destination);
      for (const d of [-14, -5, 4, 13]) {
        osc(c, 'sawtooth', hz(m), f, d);
        osc(c, 'sawtooth', hz(m + 12), f, d);
      }
    });
  }
  await Promise.all(jobs);
  return b;
}

export function createMusic(audio, bank) {
  let line = null;
  let game = null;
  let out = null;
  let duck = null;
  let thin = null;
  let live = [];
  let log = null;
  const ctx = () => audio.context;

  function play(name, t, gain = 1, bus = out, o = {}) {
    const c = ctx();
    const s = c.createBufferSource();
    s.buffer = bank[name];
    if (o.rate) s.playbackRate.value = o.rate;
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(g).connect(bus);
    s.start(Math.max(t, c.currentTime), o.skip || 0);
    live.push({ s, g, t });
    if (live.length > 110) live = live.filter((v) => v.t > c.currentTime - 3);
    return { s, g };
  }

  function pump(t) {
    duck.gain.setValueAtTime(0.22, t);
    duck.gain.linearRampToValueAtTime(1, t + SLOT * 1.7);
  }

  function pad(chord, t, gain, slots) {
    const v = play('saw' + chord, t, gain, duck);
    v.g.gain.setValueAtTime(gain, t + SLOT * (slots - 0.5));
    v.g.gain.linearRampToValueAtTime(0, t + SLOT * slots);
  }

  function terrain(slot, note, t, voice, gain) {
    const n = game.layer(slot);
    if (n < 1) return;
    play(`soil${voice}_${note}`, t, gain);
    if (n >= 2) play(`soil${voice}_${note}`, t, gain * 0.5, out, { rate: 2 });
    if (n >= 3) play('bell' + note, t, gain * 0.9);
  }

  function step(t) {
    const g = game.state;
    const w = game.where(t);
    const i = Math.round(w.k * 2);
    const bar = Math.floor(i / 16);
    const s16 = i - bar * 16;
    const quarter = s16 % 4 === 0;
    const beat = Number.isInteger(i / 2);
    const slots = w.bars * BAR;
    const slot = (((w.s0 + i / 2) % slots) + slots) % slots;
    const chord = chordAt(w.mood.key, w.bars, w.s0 / BAR + bar);
    if (s16 === 0 || line.heat === undefined) line.heat = w.part === 'run' && !w.fresh ? tension(g.spikes.size) : 0;
    const heat = line.heat;
    if (log) log.push({ t, s16, part: w.part, bars: w.bars, key: w.mood.key, bass: w.mood.bass, voice: w.mood.voice, chord, heat });
    const note = beat ? noteAt(chord, game.deg(slot)) : 0;

    if (w.part === 'end') {
      const past = (t - g.plan.next) / SLOT;
      if (past < 0.1) {
        play('kick', t, 0.9);
        play('crash', t, 0.5);
      }
      if (past > slots * 3) {
        line = null;
        return;
      }
      if (s16 === 0) pad(chord, t, 0.2, 8);
      if (s16 % 8 === 0) play('bass' + chord, t, 0.35, duck);
      if (beat) terrain(slot, note, t, w.mood.voice, 0.42);
      return;
    }

    if (w.part === 'drop') {
      const n = Math.min(CAP, g.plan.n);
      const big = 0.4 + (0.6 * n) / CAP;
      if (i === 0) play('crash', t, 0.28 + 0.26 * big);
      if (quarter) {
        play('kick', t, 0.95);
        pump(t);
      }
      if (s16 % 8 === 4) play('clap', t, 0.55);
      if (s16 % 4 === 2) play('open', t, 0.18 + 0.16 * big);
      if (s16 % 2 === 1 && n >= 3) play('hat', t, 0.2);
      if (!quarter) play('bass' + chord, t, s16 % 4 === 2 ? 0.62 : 0.42, duck);
      if (s16 === 0) pad(chord, t, 0.62 * big, 8);
      if (beat) {
        const own = g.phase === 'drop' ? g.heaps : g.pile.map((q, j) => (q ? j : -1));
        if (own.some((q) => q >= 0 && q % BAR === slot % BAR)) {
          play('lead' + note, t, 0.5 + 0.25 * big);
        } else if (game.layer(slot)) play('lead' + note, t, 0.34);
        terrain(slot, note, t, w.mood.voice, 0.24);
      }
      return;
    }

    const togo = w.part === 'lift' ? Math.round((g.plan.at - t) / (SLOT / 2)) : 99;
    const hush = togo <= 4;
    if (quarter && !hush) {
      play('kick', t, 0.82);
      pump(t);
    }
    if (bar < 0) {
      if (s16 % 4 === 2) play('hat', t, 0.35);
      return;
    }
    if (w.part === 'lift') {
      if (line.lift !== g.plan.at) {
        line.lift = g.plan.at;
        const left = Math.min(2.34, g.plan.at - t);
        play('riser', t, 0.34, out, { skip: 2.36 - left });
      }
      if (togo <= 8 || s16 % 2 === 0) play('snare', t, 0.1 + 0.24 * Math.max(0, 1 - togo / 18));
    }
    if (!hush) {
      if (s16 % 4 === 2) play('hat', t, 0.34);
      if (s16 % 2 === 1 && heat >= 2) play('hat', t, 0.17);
      if (BASS[w.mood.bass].includes(s16)) play('bass' + chord, t, 0.5, duck);
      if (s16 % 8 === 4 && (w.bars > 1 || heat >= 1)) play('clap', t, 0.4);
      if (heat >= 3 && (s16 === 6 || s16 === 12 || s16 === 0)) play('stab' + chord, t, 0.75, duck);
      if (heat >= 4 && s16 % 2 === 0) play('snare', t, 0.12);
      if (w.bars === 4 && s16 === 0) pad(chord, t, 0.14, 8);
    }
    if (beat) {
      const sp = !w.fresh && g.spikes.get(slot);
      if (sp && sp.born < i / 2) play('sing' + note, t, 0.6);
      else terrain(slot, note, t, w.mood.voice, 0.34);
    }
  }

  function stack(w, slot, chord) {
    const rings = game.state.rings;
    const upto = w.part.rest ? w.part.ring : w.ring;
    const got = new Map();
    for (let i = upto - 1, age = 0; i >= 0; i--, age++) {
      const r = rings[i];
      const hit = r.notes.find(([q]) => q === slot % (r.bars * BAR));
      if (!hit) continue;
      const note = noteAt(chord, hit[1]);
      if (!got.has(note) && got.size < 4) got.set(note, { voice: r.voice, gain: Math.max(0.17, 0.44 * Math.pow(0.86, age)) });
    }
    return got;
  }

  function stepTake(t) {
    const w = game.where(t);
    const S = game.state;
    const mood = S.rings[w.ring];
    const i = Math.round((w.k < 0 ? w.k : w.at) * 2);
    const s16 = ((i % 16) + 16) % 16;
    const beat = i % 2 === 0;
    const quarter = s16 % 4 === 0;
    const chord = chordAt(mood.key, w.part.bars, Math.floor(i / 16));
    const raw = line.how === 'raw';
    const bus = raw ? thin : out;
    if (log) log.push({ t, s16, k: w.k, ring: w.ring, rest: w.part.rest, chord });
    if (w.k < -0.01) {
      if (raw) return;
      if (quarter) play('kick', t, 0.8);
      if (s16 % 4 === 2) play('hat', t, 0.35);
      if (i >= -4) play('snare', t, 0.12 + 0.05 * (i + 4));
      return;
    }
    if (w.over) {
      if (!raw) {
        play('kick', t, 0.9);
        play('crash', t, 0.5);
        pad(chord, t, 0.36, 12);
      }
      line = null;
      return;
    }
    const full = w.ring / Math.max(1, S.rings.length - 1);
    if (beat) {
      const slot = i / 2;
      const under = stack(w, slot, chord);
      const own = w.part.rest ? null : mood.notes.find(([q]) => q === slot);
      if (own) {
        const n = noteAt(chord, own[1]);
        under.delete(n);
        if (line.how === 'rec') play('sing' + n, t, 0.5);
        else play((raw ? `soil${mood.voice}_` : 'lead') + n, t, raw ? 1.4 : 0.72, bus);
      }
      for (const [n, v] of under) {
        play(`soil${v.voice}_${n}`, t, v.gain * (raw ? 2.4 : 1), bus);
        if (w.part.rest && !raw) play('lead' + n, t, v.gain * 1.1);
      }
    }
    if (raw) return;
    if (quarter) {
      play('kick', t, w.part.rest ? 0.92 : 0.58 + 0.24 * full);
      pump(t);
    }
    if (s16 % 4 === 2) play(w.part.rest ? 'open' : 'hat', t, w.part.rest ? 0.26 : 0.16 + 0.2 * full);
    if (w.part.rest) {
      if (i === 0) play('crash', t, 0.42);
      if (!quarter) play('bass' + chord, t, s16 % 4 === 2 ? 0.58 : 0.4, duck);
      if (s16 === 0) pad(chord, t, 0.44, 8);
      if (s16 % 2 === 1) play('hat', t, 0.18);
    } else {
      if (full > 0 && BASS[mood.bass].includes(s16)) play('bass' + chord, t, 0.3 + 0.28 * full, duck);
      if (s16 % 2 === 1 && full > 0.45) play('hat', t, 0.15);
      if (full > 0.55 && (s16 === 6 || s16 === 12)) play('stab' + chord, t, 0.75, duck);
      if (w.part.bars === 4 && s16 === 0) pad(chord, t, 0.08 + 0.3 * full * full, 8);
    }
    if (s16 % 8 === 4 && (full > 0.25 || w.part.rest)) play('clap', t, 0.42);
  }

  const noteNow = (slot, t) => {
    const w = game.where(t);
    return noteAt(chordAt(w.mood.key, w.bars, Math.floor(slot / BAR)), game.deg(slot));
  };

  return {
    record() {
      log = [];
      return log;
    },
    start(g, t0, leadSlots, how = '') {
      game = g;
      if (!out) {
        out = ctx().createGain();
        duck = ctx().createGain();
        duck.connect(out);
        out.connect(audio.bus('music'));
      }
      if (how === 'raw' && !thin) {
        thin = filt(ctx(), 'lowpass', 1500, 0.5);
        thin.connect(out);
      }
      const now = ctx().currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(0.8, now);
      duck.gain.cancelScheduledValues(now);
      duck.gain.setValueAtTime(1, now);
      line = { t0, i: -leadSlots * 2, how };
    },
    tick() {
      const now = ctx().currentTime;
      while (line) {
        const t = line.t0 + (line.i * SLOT) / 2;
        if (t > now + 0.14) return;
        if (t > now - 0.03) (line.how ? stepTake : step)(t);
        if (line) line.i++;
      }
    },
    sing(slot, t, gain = 0.8) {
      if (out) play('sing' + noteNow(slot, t), t, gain);
    },
    heap(slot, t, layer) {
      if (!out) return;
      play('heap', t, 0.6);
      play(`soil${game.state.mood.voice}_${noteNow(slot, t)}`, t, 0.6, out, { rate: layer > 1 ? 2 : 1 });
      play('lead' + noteNow(slot, t), t, 0.75);
      play('bell' + noteNow(slot, t), t, 0.8);
    },
    pressed(ring, k, deg, t) {
      if (!out) return;
      const w = game.where(game.state.origin + k * SLOT + 1e-4);
      const n = noteAt(chordAt(game.state.rings[ring].key, w.part.bars, Math.floor(w.at / BAR)), deg);
      play('heap', t, 0.45);
      play('lead' + n, t, 1);
      play('bell' + n, t, 0.95);
    },
    scrape(t) {
      if (out) play('open', t, 0.9, out, { rate: 0.45 });
    },
    lead(slot, t) {
      if (out) play('lead' + noteNow(slot, t), t, 0.6);
    },
    stop(fade = 0.12) {
      line = null;
      if (!out) return;
      const now = ctx().currentTime;
      const old = live;
      live = [];
      for (const v of old) {
        try {
          v.g.gain.cancelScheduledValues(now);
          v.g.gain.setValueAtTime(v.g.gain.value, now);
          v.g.gain.linearRampToValueAtTime(0, now + fade);
          v.s.stop(Math.max(now + fade, v.t));
        } catch (e) {}
      }
    },
  };
}
