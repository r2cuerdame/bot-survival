const ROOTS = [38, 38, 34, 33, 38, 41, 43, 33];
const CHORDS = [[62, 65, 69], [62, 65, 69], [58, 62, 65], [61, 64, 67], [62, 65, 69], [60, 65, 69], [62, 67, 70], [61, 64, 67]];
const LEAD = [
  [[0, 74, 3], [3, 77, 3], [6, 81, 2], [8, 80, 2], [10, 81, 2], [12, 77, 2], [14, 74, 2]],
  [[0, 74, 3], [3, 76, 3], [6, 77, 2], [8, 76, 2], [10, 73, 2], [12, 69, 4]],
  [[0, 70, 3], [3, 74, 3], [6, 77, 2], [8, 76, 2], [10, 77, 2], [12, 74, 2], [14, 70, 2]],
  [[0, 69, 3], [3, 73, 3], [6, 76, 2], [8, 79, 2], [10, 76, 2], [12, 73, 4]],
  [[0, 74, 3], [3, 77, 3], [6, 81, 2], [8, 80, 2], [10, 81, 2], [12, 77, 2], [14, 74, 2]],
  [[0, 72, 3], [3, 77, 3], [6, 81, 2], [8, 79, 2], [10, 81, 2], [12, 84, 4]],
  [[0, 82, 3], [3, 81, 3], [6, 79, 2], [8, 74, 2], [10, 76, 2], [12, 77, 4]],
  [[0, 76, 3], [3, 73, 3], [6, 69, 2], [8, 73, 2], [10, 76, 2], [12, 79, 2], [14, 81, 2]],
];
const BASS = [[0, 0], [3, 12], [6, 7], [8, 0], [11, 12], [14, 7]];
export const LEVELS = [
  { bpm: 112, kick: [0, 8], hat: 0, clank: 0, stab: 0, lead: 0, tick: 1, key: 0 },
  { bpm: 116, kick: [0, 6, 8], hat: 1, clank: 1, stab: 0, lead: 0, tick: 1, key: 0 },
  { bpm: 120, kick: [0, 4, 8, 12], hat: 1, clank: 1, stab: 1, lead: 0, tick: 1, key: 0 },
  { bpm: 126, kick: [0, 4, 8, 12], hat: 1, clank: 1, stab: 1, lead: 1, tick: 0, key: 0 },
  { bpm: 130, kick: [0, 4, 8, 12], hat: 2, clank: 1, stab: 1, lead: 1, tick: 1, key: 0 },
  { bpm: 136, kick: [0, 4, 8, 12, 14], hat: 2, clank: 2, stab: 1, lead: 2, tick: 1, key: 2 },
];
const AHEAD = 0.22;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function levelFor(stage) {
  const bo = stage.boss;
  if (stage.state === 'S5' || bo.mode === 'down') return -1;
  if (stage.state.startsWith('S4')) return bo.mode === 'fight' || bo.mode === 'morph' ? 2 + Math.max(1, bo.phase) : 2;
  return Math.max(0, Math.min(2, (+stage.state[1] || 1) - 1));
}

export function createBgm(c, out, gain = 0.5) {
  const bgm = { level: 0, want: 0, bar: 0, step: 0, notes: 0, at: null, bars: [] };
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 16000;
  tone.Q.value = 0.4;
  const vol = c.createGain();
  vol.gain.value = gain;
  tone.connect(vol).connect(out);
  const pump = c.createGain();
  pump.connect(tone);
  const drums = c.createGain();
  drums.connect(tone);
  const nz = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const nd = nz.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  function env(t, peak, attack, dur, to) {
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    g.connect(to);
    bgm.notes++;
    return g;
  }
  function osc(type, f, t, dur, to, cents = 0) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = cents;
    o.connect(to);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }
  function hiss(type, f, q, t, dur, to) {
    const s = c.createBufferSource(), fl = c.createBiquadFilter();
    s.buffer = nz;
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    s.connect(fl).connect(to);
    s.start(t, Math.random() * 0.7, dur + 0.02);
  }
  function filtered(f0, f1, q, t, dur, to) {
    const fl = c.createBiquadFilter();
    fl.type = 'lowpass';
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    fl.connect(to);
    return fl;
  }

  const kick = (t) => {
    const o = osc('sine', 150, t, 0.24, env(t, 0.62, 0.002, 0.24, drums));
    o.frequency.exponentialRampToValueAtTime(48, t + 0.07);
    pump.gain.cancelScheduledValues(t);
    pump.gain.setValueAtTime(0.5, t);
    pump.gain.linearRampToValueAtTime(1, t + 0.16);
  };
  const clank = (t, v) => {
    const g = env(t, 0.13 * v, 0.001, 0.16, drums);
    for (const f of [523, 811, 1307]) osc('square', f, t, 0.16, g);
    hiss('bandpass', 2600, 0.8, t, 0.13, env(t, 0.42 * v, 0.001, 0.13, drums));
  };
  const hat = (t, v) => hiss('highpass', 7500, 0.7, t, 0.05, env(t, 0.2 * v, 0.001, 0.05, drums));
  const tick = (t, m) => {
    osc('triangle', hz(m), t, 0.12, env(t, 0.2, 0.002, 0.12, pump));
    osc('triangle', hz(m + 12), t, 0.09, env(t, 0.2, 0.001, 0.09, pump));
    osc('sine', hz(m + 24), t, 0.05, env(t, 0.08, 0.001, 0.05, pump));
  };
  const bass = (t, m, d) => {
    const f = filtered(900, 180, 3, t, d, env(t, 0.34, 0.004, d, pump));
    osc('sawtooth', hz(m), t, d, f);
    osc('square', hz(m), t, d, f, -6);
  };
  const stab = (t, ms, d) => {
    const f = filtered(5200, 1100, 1.2, t, d, env(t, 0.13, 0.004, d, pump));
    for (const m of ms) { osc('sawtooth', hz(m), t, d, f, 7); osc('sawtooth', hz(m), t, d, f, -7); }
  };
  const lead = (t, m, d, oct) => {
    const f = filtered(6500, 2200, 1.5, t, d, env(t, 0.2, 0.006, d, pump));
    osc('square', hz(m), t, d, f, 4);
    osc('sawtooth', hz(m), t, d, f, -4);
    if (oct) osc('square', hz(m + 12), t, d, env(t, 0.035, 0.006, d, pump));
  };

  function put(t, L, s, sec) {
    const b = bgm.bar % 8, r = ROOTS[b] + L.key;
    if (L.kick.includes(s)) kick(t);
    if (L.clank && (s === 4 || s === 12)) clank(t, 1);
    if (b === 7 && L.clank && s >= 12) clank(t, 0.35 + (s - 12) * 0.12);
    if (L.clank === 2 && s === 10) clank(t, 0.4);
    if (L.hat && s % 4 === 2) hat(t, 1);
    else if (L.hat === 2) hat(t, 0.4);
    if (L.tick && s % 2 === 0) tick(t, CHORDS[b][[0, 2, 1, 2][(s / 2) % 4]] + 12 + L.key);
    for (const [at, up] of BASS) if (at === s) bass(t, r + up, sec * 1.9);
    if (L.stab && s % 4 === 2) stab(t, CHORDS[b].map((m) => m + L.key), sec * 1.3);
    if (L.lead) for (const [at, m, n] of LEAD[b]) if (at === s) lead(t, m + L.key, sec * n * 0.95, L.lead === 2);
  }

  bgm.fill = (until) => {
    if (bgm.at === null) bgm.at = c.currentTime + 0.06;
    if (bgm.at < c.currentTime - 0.05) bgm.at = c.currentTime + 0.03;
    while (bgm.at < until) {
      if (bgm.step === 0) {
        if (bgm.level < 0 && bgm.want >= 0) bgm.bar = 0;
        if (bgm.want < 0 && bgm.level >= 0) {
          stab(bgm.at, [50, 57, 62, 66, 69], 2.6);
          bass(bgm.at, 26, 2.2);
          kick(bgm.at);
        }
        bgm.level = bgm.want;
        bgm.bars.push([bgm.at, bgm.level]);
        if (bgm.bars.length > 64) bgm.bars.shift();
      }
      const L = LEVELS[Math.max(0, bgm.level)], sec = 15 / L.bpm;
      if (bgm.level >= 0) put(bgm.at + (bgm.step % 2 ? sec * 0.12 : 0), L, bgm.step, sec);
      bgm.at += sec;
      bgm.step = (bgm.step + 1) % 16;
      if (bgm.step === 0) bgm.bar++;
    }
  };
  bgm.frame = (stage) => {
    const t = c.currentTime, shut = stage.trans.wall > 0;
    bgm.want = levelFor(stage);
    tone.frequency.setTargetAtTime(shut ? 420 : 16000, t, shut ? 0.12 : 0.3);
    vol.gain.setTargetAtTime(shut ? gain * 0.4 : gain, t, 0.15);
    bgm.fill(t + AHEAD);
  };
  return bgm;
}
