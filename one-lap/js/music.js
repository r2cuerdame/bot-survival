import { SETS, SLOTS, slotDur } from './core.js';

const SR = 44100;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [48, 55, 60, 64],
  [55, 59, 62, 67],
];
const ROOTS = [45, 41, 48, 43];
export const SLOT_NOTE = [69, 72, 76, 74, 79, 76, 81, 84];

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
  for (const m of new Set(SLOT_NOTE)) {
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
  let live = [];
  const ctx = () => audio.context;

  function play(name, t, gain = 1, bus = out) {
    const c = ctx();
    const s = c.createBufferSource();
    s.buffer = bank[name];
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(g).connect(bus);
    s.start(Math.max(t, c.currentTime));
    live.push({ s, g, t });
    if (live.length > 90) live = live.filter((v) => v.t > c.currentTime - 3);
    return { s, g };
  }

  function pump(t, d) {
    duck.gain.setValueAtTime(0.22, t);
    duck.gain.linearRampToValueAtTime(1, t + d * 1.7);
  }

  function step(i, t) {
    const g = game.state;
    const set = line.set;
    const d = slotDur(set);
    const bar = Math.floor(i / 16);
    const s16 = ((i % 16) + 16) % 16;
    const quarter = s16 % 4 === 0;
    const slot = s16 / 2;
    const c = ((line.base + bar) % 4 + 4) % 4;
    const same = g.set === set;
    const dropBar = same ? g.dropAt : null;
    if (dropBar !== null && bar >= dropBar) {
      const rel = bar - dropBar;
      if (s16 === 0 && rel === 0) play('crash', t, 0.5);
      if (quarter) {
        play('kick', t, 0.95);
        pump(t, d);
      }
      if (s16 % 8 === 4) play('clap', t, 0.55);
      if (s16 % 4 === 2) play('open', t, 0.32);
      if (s16 % 2 === 1) play('hat', t, 0.2);
      if (!quarter) play('bass' + c, t, s16 % 4 === 2 ? 0.62 : 0.42, duck);
      if (s16 === 0) {
        const v = play('saw' + c, t, 0.62, duck);
        v.g.gain.setValueAtTime(0.62, t + d * 7.6);
        v.g.gain.linearRampToValueAtTime(0, t + d * 8);
      }
      const loop = g.loops[set] || [...g.spikes.keys()];
      if (Number.isInteger(slot) && loop.includes(slot)) {
        play('lead' + SLOT_NOTE[slot], t, 0.8);
        play('sing' + SLOT_NOTE[slot], t, 0.3);
      }
      return;
    }
    const grown = bar < 0 ? 0 : same ? g.grown : 0;
    const lift = same && g.dropAt !== null;
    const hush = lift && s16 >= 12;
    if (quarter && !hush) {
      play('kick', t, 0.82);
      pump(t, d);
    }
    if (bar < 0) {
      if (s16 % 4 === 2) play('hat', t, 0.35);
      return;
    }
    if (s16 % 4 === 2 && (grown >= 1 || set > 0) && !hush) play('hat', t, 0.34);
    if (s16 % 2 === 1 && grown >= 2) play('hat', t, 0.16);
    if (s16 % 4 === 2 && !hush) play('bass' + c, t, 0.5, duck);
    if (s16 % 8 === 4 && grown >= 1 && !hush) play('clap', t, 0.4);
    if ((s16 === 6 || s16 === 12 || s16 === 0) && grown >= 2 && !hush) play('stab' + c, t, 0.75, duck);
    if (grown >= 3) {
      if (s16 === 0) {
        const v = play('riser', t, 0.32);
        v.s.playbackRate.value = 2.36 / (d * 8);
      }
      if (s16 >= 8 ? true : s16 % 2 === 0) play('snare', t, 0.1 + (0.24 * s16) / 16);
    }
    if (Number.isInteger(slot) && same) {
      const sp = g.spikes.get(slot);
      if (sp && sp.born < bar * SLOTS + slot) play('sing' + SLOT_NOTE[slot], t, 0.62);
    }
  }

  return {
    get line() {
      return line;
    },
    start(g, set, t0, leadSlots) {
      game = g;
      if (!out) {
        out = ctx().createGain();
        duck = ctx().createGain();
        duck.connect(out);
        out.connect(audio.bus('music'));
      }
      const now = ctx().currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(0.8, now);
      duck.gain.cancelScheduledValues(now);
      duck.gain.setValueAtTime(1, now);
      line = { set, t0, i: -leadSlots * 2, base: 0 };
    },
    tick() {
      if (!line) return;
      const now = ctx().currentTime;
      for (;;) {
        const g = game.state;
        const t = line.t0 + (line.i * slotDur(line.set)) / 2;
        if (t > now + 0.14) return;
        if (g.set === line.set && g.nextAt !== null && t >= g.nextAt - 0.001) {
          if (line.set === SETS.length - 1) {
            play('kick', t, 0.9);
            play('crash', t, 0.5);
            play('saw0', t, 0.5);
            line = null;
            return;
          }
          line = { set: line.set + 1, t0: g.nextAt, i: 0, base: 0 };
          continue;
        }
        if (t > now - 0.03) step(line.i, t);
        line.i++;
      }
    },
    sing(slot, t, gain = 0.8) {
      if (out) play('sing' + SLOT_NOTE[slot], t, gain);
    },
    lead(slot, t) {
      if (out) play('lead' + SLOT_NOTE[slot], t, 0.6);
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
