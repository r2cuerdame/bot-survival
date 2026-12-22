import { BOX, SPB } from './core.js';

const LOOP = 1263761 / 44100;
const PRE = 0.25;
const STEMS = ['drums', 'bass', 'lead'];
const TAKES = ['glasses_walk_1', 'glasses_walk_2', 'glasses_walk_3', 'glasses_run_1', 'glasses_run_2', 'glasses_run_3', 'clock_tick', 'clock_tock', 'musicbox_wind', 'musicbox_ring'];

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
    this.tickSide = 0;
    this.nextTick = 0;
    this.nextChirp = 0;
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
    this.wall = ctx.createBiquadFilter();
    this.wall.type = 'lowpass';
    this.wall.frequency.value = 500;
    this.hush.connect(this.wall).connect(this.music).connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);
    this.loot = ctx.createGain();
    this.cloth = ctx.createBiquadFilter();
    this.cloth.type = 'lowpass';
    this.cloth.frequency.value = 18000;
    this.loot.connect(this.cloth).connect(this.sfx);
    Promise.all([this.meta, ...TAKES.map((t) => this.bytes[t])]).then(async ([meta, ...all]) => {
      for (let i = 0; i < all.length; i += 1) this.takes[TAKES[i]] = { buffer: await ctx.decodeAudioData(all[i]), gain: meta[`${TAKES[i]}.wav`].gain };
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

  mix(sim, loud, mode, depth) {
    if (!this.ctx) return;
    const home = mode === 'home';
    const play = mode === 'play';
    const inside = play ? depth : 0.25;
    this.set(this.hush.gain, mode === 'caught' ? 0 : loud || home ? 0.12 + inside * 0.88 : 0.02, loud ? 0.01 : 0.03);
    this.set(this.wall.frequency, 350 + inside ** 2 * 17000, 0.08);
    this.set(this.rumble.gain, play ? 0.14 * (1 - depth) : 0, 0.2);
    const hid = play && sim.player.hidden;
    this.set(this.cloth.frequency, hid ? 620 : 18000, 0.06);
    this.set(this.loot.gain, mode === 'caught' ? 0 : hid ? 0.55 : play && depth === 1 && loud ? 0.4 : 1.25, 0.05);
  }

  take(name, at = 0, level = 1) {
    const t = this.takes[name];
    if (!t || !this.ctx) return null;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = t.buffer;
    g.gain.value = t.gain * level;
    src.connect(g).connect(this.loot);
    src.start(this.ctx.currentTime + at);
    return src;
  }

  oneOf(kind, n, level) {
    let i = 1 + Math.floor(Math.random() * n);
    if (i === this.lastTake[kind]) i = (i % n) + 1;
    this.lastTake[kind] = i;
    this.take(`${kind}_${i}`, 0, level);
  }

  carry(sim, now) {
    if (!this.ctx) return;
    if (sim.stolen.includes('clock') && now >= this.nextTick) {
      this.nextTick = now + 1;
      this.tickSide = 1 - this.tickSide;
      this.take(this.tickSide ? 'clock_tick' : 'clock_tock', 0, 1.2);
    }
    if (sim.stolen.includes('cage') && now >= this.nextChirp) {
      const fast = sim.player.gait === 'fast';
      this.nextChirp = now + (fast ? 0.45 : 1.7) + Math.random() * (fast ? 0.3 : 1.2);
      this.chirp(fast ? 0.34 : 0.17);
    }
  }

  chirp(level) {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i += 1) {
      const f = 2500 + Math.random() * 900;
      this.tone(f, f * (i % 2 ? 1.35 : 0.78), 0.075, level, 'sine', i * 0.1, 0, this.loot);
    }
  }

  boxStart(phase, gone = 0) {
    this.boxStop();
    if (!this.ctx) return;
    if (phase === 'wind' && gone < 0.3) this.box = [this.take('musicbox_wind'), this.take('musicbox_ring', BOX.wind)];
    else if (phase === 'ring' && gone < 0.3) this.box = [this.take('musicbox_ring')];
  }

  boxStop() {
    for (const src of this.box) if (src) src.stop();
    this.box = [];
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

  step(gait, sim, echo) {
    const fast = gait === 'fast';
    if (fast) {
      this.burst(1500, 2, 0.07, echo ? 1.3 : 0.75, 0, echo ? 1 : 0);
      this.tone(230, 90, 0.09, echo ? 0.5 : 0.3, 'triangle', 0, echo ? 1 : 0);
    } else this.burst(520, 1.2, 0.05, echo ? 0.5 : 0.18, 0, echo ? 1 : 0);
    if (sim.stolen.includes('glasses')) this.oneOf(fast ? 'glasses_run' : 'glasses_walk', 3, fast ? 0.8 : 1.6);
  }

  hide() {
    this.burst(900, 0.8, 0.22, 0.5);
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
