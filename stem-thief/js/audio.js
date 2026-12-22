import { BOX, ITEMS, LOOT, SPB } from './core.js';

const LOOP = 1263761 / 44100;
const PRE = 0.25;
const STEMS = ['drums', 'bass', 'lead'];
const OWNER = Object.fromEntries(LOOT.filter((k) => ITEMS[k].voice).map((k) => [ITEMS[k].voice, k]));
export const ITEM_SOUNDS = {
  candlestick: { run: ['candlestick_run_1', 'candlestick_run_2', 'candlestick_run_3'] },
  glasses: { walk: ['glasses_walk_1', 'glasses_walk_2', 'glasses_walk_3'], run: ['glasses_run_1', 'glasses_run_2', 'glasses_run_3'] },
  clock: { tick: ['clock_tick'], tock: ['clock_tock'] },
  musicbox: { wind: ['musicbox_wind'], ring: ['musicbox_ring'] },
};
const TAKES = Object.values(ITEM_SOUNDS).flatMap((k) => Object.values(k).flat());

export class Sound {
  constructor() {
    this.ctx = null;
    this.bytes = {};
    this.buffers = {};
    this.stems = {};
    this.muted = false;
    this.playing = false;
    for (const s of STEMS) {
      this.bytes[s] = fetch(`audio/${s}.mp3`).then((r) => {
        if (!r.ok) throw new Error(`audio ${s} ${r.status}`);
        return r.arrayBuffer();
      });
      this.bytes[s].catch(() => {});
    }
    this.takes = {};
    this.lastTake = {};
    this.box = [];
    this.lastTick = -1;
    this.buzz = () => {};
    this.meta = fetch('audio/items/items.json').then((r) => r.json()).then((j) => j.files);
    this.meta.catch(() => {});
    for (const t of TAKES) {
      this.bytes[t] = fetch(`audio/items/${t}.wav`).then((r) => {
        if (!r.ok) throw new Error(`audio ${t} ${r.status}`);
        return r.arrayBuffer();
      });
      this.bytes[t].catch(() => {});
    }
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    ctx.resume();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.ratio.value = 12;
    limit.attack.value = 0.003;
    limit.release.value = 0.12;
    this.master.connect(limit).connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.62;
    this.hush = ctx.createGain();
    this.hush.connect(this.music).connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);
    this.loot = ctx.createGain();
    this.loot.connect(this.sfx);
    Promise.all([this.meta, ...TAKES.map((t) => this.bytes[t])]).then(async ([meta, ...all]) => {
      for (let i = 0; i < all.length; i += 1) this.takes[TAKES[i]] = { buffer: await ctx.decodeAudioData(all[i]), gain: meta[`${TAKES[i]}.wav`].gain, vibrate: meta[`${TAKES[i]}.wav`].vibrate };
    }).catch(() => {});
    this.hall = ctx.createConvolver();
    this.hall.buffer = this.impulse(1.5);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.hall.connect(wet).connect(this.master);
    this.noiseBuffer = this.noise(1);
    for (const s of STEMS) {
      const input = ctx.createGain();
      input.connect(this.hush);
      this.stems[s] = { input, source: null };
      this.bytes[s].then((b) => ctx.decodeAudioData(b)).then((buf) => {
        this.buffers[s] = buf;
        if (this.playing) this.start(this.beat);
      }).catch(() => {});
    }
    this.rumble = this.loopNoise(140, 0);
  }

  impulse(sec) {
    const n = Math.floor(this.ctx.sampleRate * sec);
    const b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
    }
    return b;
  }

  noise(sec) {
    const n = Math.floor(this.ctx.sampleRate * sec);
    const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
    return b;
  }

  loopNoise(freq, level) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = level;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    return g;
  }

  lag() {
    return this.ctx ? Math.min(0.3, this.ctx.outputLatency || this.ctx.baseLatency || 0) : 0;
  }

  start(beat) {
    this.beat = beat;
    this.playing = true;
    if (!this.ctx) return;
    this.stopSources();
    const when = this.ctx.currentTime + 0.03;
    const at = ((beat * SPB + 0.03 + this.lag()) % LOOP + LOOP) % LOOP;
    for (const s of STEMS) {
      const buf = this.buffers[s];
      if (!buf) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = PRE;
      src.loopEnd = PRE + LOOP;
      src.connect(this.stems[s].input);
      src.start(when, PRE + at);
      this.stems[s].source = src;
    }
    this.anchor = { when, at };
  }

  sync(beat) {
    this.beat = beat;
    if (!this.playing || !this.anchor || !this.ctx || this.ctx.state !== 'running') return;
    const here = (this.anchor.at + this.ctx.currentTime - this.anchor.when) % LOOP;
    const want = (beat * SPB + this.lag()) % LOOP;
    let d = Math.abs(here - want);
    d = Math.min(d, LOOP - d);
    if (d > 0.07) this.start(beat);
  }

  stopSources() {
    for (const s of STEMS) {
      const st = this.stems[s];
      if (st && st.source) {
        st.source.stop();
        st.source.disconnect();
        st.source = null;
      }
    }
  }

  stop() {
    this.playing = false;
    this.anchor = null;
    if (this.ctx) {
      this.stopSources();
      this.boxStop();
      this.set(this.rumble.gain, 0, 0.05);
    }
  }

  set(param, v, tc = 0.02) {
    param.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  mix(sim, loud, mode) {
    if (!this.ctx) return;
    const { music } = sim.level;
    const home = mode === 'home';
    const play = mode === 'play';
    this.set(this.hush.gain, home ? 1 : mode === 'caught' || !music ? 0 : loud ? 1 : 0.05, loud ? 0.008 : 0.03);
    for (const s of STEMS) this.set(this.stems[s].input.gain, home || !sim.stolen.includes(OWNER[s]) ? 1 : 0, 0.05);
    const bare = music && STEMS.every((s) => sim.stolen.includes(OWNER[s]));
    this.set(this.rumble.gain, !play ? 0 : music ? (bare && loud ? 0.9 : 0) : 0.12, 0.12);
    this.set(this.loot.gain, mode === 'caught' ? 0 : 1.25, 0.05);
  }

  item(kind, action, at = 0, level = 1) {
    const names = ITEM_SOUNDS[kind][action];
    let i = Math.floor(Math.random() * names.length);
    if (names.length > 1 && i === this.lastTake[kind]) i = (i + 1) % names.length;
    this.lastTake[kind] = i;
    const t = this.takes[names[i]];
    if (!t || !this.ctx) return null;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = t.buffer;
    g.gain.value = t.gain * level;
    src.connect(g).connect(this.loot);
    src.start(this.ctx.currentTime + at);
    src.vibrate = t.vibrate;
    return src;
  }

  carry(sim) {
    if (!this.ctx || !sim.stolen.includes('clock')) return;
    const n = Math.floor(sim.level.music ? sim.beat / 2 : sim.time);
    if (n === this.lastTick) return;
    this.lastTick = n;
    this.item('clock', n % 2 ? 'tock' : 'tick', 0, 1.2);
  }

  boxStart(phase) {
    this.boxStop();
    if (!this.ctx) return;
    this.box = (phase === 'wind' ? [this.item('musicbox', 'wind'), this.item('musicbox', 'ring', BOX.wind)] : [this.item('musicbox', 'ring')]).filter(Boolean);
    if (this.box.length) this.buzz(this.box.flatMap((s) => s.vibrate));
  }

  boxStop() {
    if (!this.box.length) return;
    for (const src of this.box) src.stop();
    this.box = [];
    this.buzz(0);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.set(this.master.gain, m ? 0 : 0.85, 0.02);
  }

  tone(freq, to, len, level, type = 'sine', delay = 0, wet = 0, bus = this.sfx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(bus);
    if (wet) g.connect(this.hall);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  burst(freq, q, len, level, delay = 0, wet = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.sfx);
    if (wet) g.connect(this.hall);
    s.start(t, Math.random() * 0.5, len + 0.05);
  }

  step(gait, sim, masked) {
    const echo = sim.level.music && !masked;
    const wet = echo ? 1 : 0;
    if (masked) this.burst(420, 1.2, 0.05, 0.16);
    else if (gait === 'run') {
      this.burst(1500, 2, 0.07, echo ? 1.3 : 0.75, 0, wet);
      this.tone(230, 90, 0.09, echo ? 0.5 : 0.3, 'triangle', 0, wet);
    } else this.burst(520, 1.2, 0.05, echo ? 0.5 : 0.18, 0, wet);
    for (const kind of ['candlestick', 'glasses']) {
      if (!sim.stolen.includes(kind) || !ITEM_SOUNDS[kind][gait]) continue;
      const src = this.item(kind, gait, 0, gait === 'run' ? 1 : 1.6);
      if (src?.vibrate && sim.box === 'rest') this.buzz(src.vibrate);
    }
  }

  tick(i) {
    this.burst(i % 2 ? 2600 : 3300, 9, 0.03, 0.5, 0, 1);
  }

  press() {
    this.burst(2400, 4, 0.04, 0.5);
    this.tone(520, 780, 0.12, 0.22, 'triangle', 0, 1);
  }

  pull() {
    this.tone(180, 520, 1.25, 0.16, 'sawtooth', 0, 1);
    for (let i = 0; i < 6; i += 1) this.burst(900 + i * 260, 6, 0.05, 0.35, i * 0.21);
  }

  stolen(n) {
    const root = [0, 392, 440, 523, 587][n];
    [1, 1.25, 1.5, 2].forEach((r, i) => this.tone(root * r, root * r, 0.5, 0.22, 'triangle', i * 0.06, 1));
    this.tone(150, 38, 0.6, 0.7, 'sine', 0.02);
    this.burst(5200, 1, 0.4, 0.2, 0.05, 1);
  }

  perk() {
    this.tone(660, 880, 0.12, 0.2, 'square', 0, 1);
  }

  heard() {
    this.tone(587, 587, 0.12, 0.24, 'square', 0, 1);
    this.tone(831, 831, 0.22, 0.24, 'square', 0.11, 1);
  }

  caught() {
    this.tone(300, 60, 0.9, 0.6, 'sawtooth', 0, 1);
    this.burst(900, 0.7, 0.35, 1.1, 0, 1);
    for (let i = 0; i < 5; i += 1) this.tone(988, 740, 0.16, 0.22, 'square', 0.12 + i * 0.2, 1);
  }

  escaped() {
    this.burst(300, 0.8, 0.3, 0.9, 0, 1);
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.5, 0.2, 'triangle', 0.1 + i * 0.08, 1));
  }
}
