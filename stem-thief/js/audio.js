import { SPB } from './core.js';

const LOOP = 1263761 / 44100;
const PRE = 0.25;
const STEMS = ['drums', 'bass', 'lead'];

export class Sound {
  constructor() {
    this.ctx = null;
    this.bytes = {};
    this.buffers = {};
    this.stems = {};
    this.muted = false;
    this.playing = false;
    this.rate = 1;
    this.slowing = false;
    for (const s of STEMS) {
      this.bytes[s] = fetch(`audio/${s}.mp3`).then((r) => {
        if (!r.ok) throw new Error(`audio ${s} ${r.status}`);
        return r.arrayBuffer();
      });
      this.bytes[s].catch(() => {});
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
    this.dim = ctx.createBiquadFilter();
    this.dim.type = 'lowpass';
    this.dim.frequency.value = 18000;
    this.dim.Q.value = 0.4;
    this.hush.connect(this.dim).connect(this.music).connect(this.master);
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
      const room = ctx.createGain();
      input.connect(room).connect(this.hush);
      this.stems[s] = { input, room, source: null };
      this.bytes[s].then((b) => ctx.decodeAudioData(b)).then((buf) => {
        this.buffers[s] = buf;
        if (this.playing) this.start(this.beat);
      }).catch(() => {});
    }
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
    this.slowing = false;
    const when = this.ctx.currentTime + 0.03;
    const at = ((beat * SPB + (0.03 + this.lag()) * this.rate) % LOOP + LOOP) % LOOP;
    this.anchor = { when, at };
    for (const s of STEMS) this.launch(s, when, at);
  }

  launch(s, when, at) {
    const buf = this.buffers[s];
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = PRE;
    src.loopEnd = PRE + LOOP;
    src.playbackRate.value = this.rate;
    src.connect(this.stems[s].input);
    src.start(when, PRE + at);
    this.stems[s].source = src;
  }

  place() {
    return (this.anchor.at + (this.ctx.currentTime - this.anchor.when) * this.rate) % LOOP;
  }

  tempo(rate) {
    if (Math.abs(rate - this.rate) < 0.001) return;
    if (this.ctx && this.anchor) {
      this.anchor = { at: this.place(), when: this.ctx.currentTime };
      for (const s of STEMS) if (this.stems[s].source && !(s === 'lead' && this.slowing)) this.stems[s].source.playbackRate.setValueAtTime(rate, this.ctx.currentTime);
    }
    this.rate = rate;
  }

  horn() {
    if (this.ctx && this.anchor && this.slowing) {
      this.slowing = false;
      const src = this.stems.lead.source;
      if (src) {
        src.stop();
        src.disconnect();
      }
      this.launch('lead', this.ctx.currentTime, this.place());
    }
    this.burst(3200, 0.8, 0.5, 0.35, 0, 1);
    this.tone(196, 392, 0.35, 0.25, 'triangle', 0, 1);
  }

  windDown(seconds) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.slowing = true;
    const { source, room } = this.stems.lead;
    if (source) {
      source.playbackRate.setValueAtTime(this.rate, t);
      source.playbackRate.linearRampToValueAtTime(this.rate * 0.42, t + seconds);
    }
    room.gain.cancelScheduledValues(t);
    room.gain.setTargetAtTime(0.02, t + seconds * 0.1, seconds * 0.27);
    this.burst(1400, 5, 0.06, 0.8, 0, 1);
  }

  sync(beat) {
    this.beat = beat;
    if (!this.playing || !this.anchor || !this.ctx || this.ctx.state !== 'running') return;
    const here = this.place();
    const want = (beat * SPB + this.lag() * this.rate) % LOOP;
    let d = Math.abs(here - want);
    d = Math.min(d, LOOP - d);
    if (d > 0.07 && !this.slowing) this.start(beat);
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
    }
  }

  set(param, v, tc = 0.02) {
    param.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  mix(sim, loud, mode) {
    if (!this.ctx) return;
    const play = mode === 'play';
    const dead = play ? sim.horns.filter((h) => h.state === 'dead').length : 0;
    this.tempo(play ? sim.tempo : 1);
    this.set(this.hush.gain, mode === 'home' ? 1 : mode === 'title' ? 0.5 : mode === 'caught' ? 0 : loud ? 1 : 0.05, loud ? 0.008 : 0.03);
    this.set(this.dim.frequency, [18000, 5200, 2400][Math.min(2, dead)], 0.4);
    const band = [1, 0.86, 0.74][Math.min(2, dead)];
    this.set(this.stems.drums.room.gain, band, 0.3);
    this.set(this.stems.bass.room.gain, band, 0.3);
    if (!(play && this.slowing && sim.until > 0)) this.set(this.stems.lead.room.gain, !play || sim.until > 0 ? 1.15 : 0, 0.05);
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

  step(masked, weight = 0) {
    if (weight > 1) this.tone(95, 48, 0.1, (masked ? 0.07 : 0.16) * weight, 'sine');
    if (masked) {
      this.burst(420, 1.2, 0.05, 0.16);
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

  stolen(main, weight) {
    const root = main ? 466 : 392;
    [1, 1.25, 1.5, 2].forEach((r, i) => this.tone(root * r, root * r, 0.5, 0.22, 'triangle', i * 0.06, 1));
    this.tone(150, 38, 0.4 + weight * 0.15, 0.4 + weight * 0.12, 'sine', 0.02);
    this.burst(5200, 1, 0.4, 0.2, 0.05, 1);
  }

  perk() {
    this.tone(660, 880, 0.12, 0.2, 'square', 0, 1);
  }

  heard() {
    this.tone(587, 587, 0.12, 0.24, 'square', 0, 1);
    this.tone(831, 831, 0.22, 0.24, 'square', 0.11, 1);
  }

  rush() {
    for (let i = 0; i < 4; i += 1) this.tone(622 + (i % 2) * 208, 622 + (i % 2) * 208, 0.13, 0.2, 'square', 0.35 + i * 0.14, 1);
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
