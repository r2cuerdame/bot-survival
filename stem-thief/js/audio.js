import { SPB, STEMS } from './core.js';

const CARRY = {
  clock: { level: 1.1, takes: ['clock_tick', 'clock_tock'] },
  glasses: { level: 1.6, takes: ['glasses_walk_1', 'glasses_walk_2', 'glasses_walk_3'] },
  parrot: { level: 0.5, takes: ['parrot_squawk_1', 'parrot_squawk_2', 'parrot_squawk_3'] },
};
const GRAB = { clock: 'clock_tock', glasses: 'glasses_run_1', parrot: 'parrot_squawk_1' };
const TAKES = [...new Set([...Object.values(CARRY).flatMap((c) => c.takes), ...Object.values(GRAB)])];

const LOOP = 1263761 / 44100;
const PRE = 0.25;
const HUSH = 0.04;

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
    this.walked = 0;
    this.carried = new Set();
    this.meta = {};
    const get = (f) => fetch(`audio/items/${f}`).then((r) => {
      if (!r.ok) throw new Error(`audio ${f} ${r.status}`);
      return r;
    });
    this.items = Promise.all([get('items.json').then((r) => r.json()), ...TAKES.map((n) => get(`${n}.wav`).then((r) => r.arrayBuffer()))]);
    this.items.then(([meta]) => {
      this.meta = meta.files;
    }).catch(() => {});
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
    this.items.then(([, ...raw]) => raw.forEach((b, i) => ctx.decodeAudioData(b).then((buf) => {
      this.takes[TAKES[i]] = buf;
    }))).catch(() => {});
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
    if (this.ctx) this.stopSources();
    this.hushItems();
  }

  hushItems() {
    for (const { src, g } of this.carried) {
      const t = this.ctx.currentTime;
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + HUSH);
      src.stop(t + HUSH);
    }
    this.carried.clear();
  }

  set(param, v, tc = 0.02) {
    param.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  mix(loud, mode) {
    if (!this.ctx) return;
    const quiet = !loud || mode === 'caught';
    if (quiet && !this.quiet) this.hushItems();
    this.quiet = quiet;
    this.set(this.hush.gain, mode === 'home' ? 1 : mode === 'title' ? 0.5 : mode === 'caught' ? 0 : loud ? 1 : 0.05, loud ? 0.008 : 0.03);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.set(this.master.gain, m ? 0 : 0.85, 0.02);
  }

  tone(freq, to, len, level, type = 'sine', delay = 0, wet = 0) {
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
    o.connect(g).connect(this.sfx);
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

  take(name, level = 1, delay = 0) {
    this.voice = null;
    const buffer = this.takes[name];
    if (!this.ctx || !buffer) return;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = buffer;
    g.gain.value = this.meta[`${name}.wav`].gain * level;
    src.connect(g).connect(this.sfx);
    src.start(this.ctx.currentTime + delay);
    this.voice = { src, g };
  }

  grab(item) {
    this.walked = 0;
    this.take(GRAB[item], 1, 0.3);
    return this.meta[`${GRAB[item]}.wav`]?.vibrate || null;
  }

  step(masked, stolen) {
    if (masked) {
      const n = stolen.length;
      this.burst(420 + n * 140, 1.2, 0.05, 0.16 + n * 0.12);
      if (!n || this.quiet) return;
      if (this.walked % 4 === 0) {
        const turn = this.walked / 4;
        const { takes, level } = CARRY[stolen[turn % n]];
        this.take(takes[Math.floor(turn / n) % takes.length], level);
        const { voice } = this;
        if (voice) {
          this.carried.add(voice);
          voice.src.onended = () => this.carried.delete(voice);
        }
      }
      this.walked += 1;
      return;
    }
    this.burst(1700, 2.2, 0.07, 1.3, 0, 1);
    this.tone(240, 90, 0.09, 0.5, 'triangle', 0, 1);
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
    const root = [0, 392, 466, 587][n];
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
