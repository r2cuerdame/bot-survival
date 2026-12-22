import { BAR } from './core.js';
import { pitchAt } from './stages.js';

const CHORDS = {
  G: { root: 43, tones: [59, 62, 67, 69] },
  Em: { root: 40, tones: [59, 62, 64, 67] },
  C: { root: 36, tones: [59, 62, 64, 67] },
  D: { root: 38, tones: [57, 62, 64, 69] },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export class Sound {
  constructor(ctx) {
    this.ctx = ctx;
    this.master = ctx.createDynamicsCompressor();
    this.master.threshold.value = -10;
    this.master.ratio.value = 5;
    this.master.attack.value = 0.004;
    this.master.release.value = 0.12;
    this.out = ctx.createGain();
    this.out.gain.value = 1.35;
    this.soft = ctx.createWaveShaper();
    this.soft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.5) * 0.92);
    this.master.connect(this.out).connect(this.soft).connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let a = 7;
    for (let i = 0; i < len; i += 1) {
      a = (Math.imul(a, 1103515245) + 12345) >>> 0;
      d[i] = (a / 2147483648) - 1;
    }
    this.room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.4), ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const r = this.room.getChannelData(c);
      for (let i = 0; i < r.length; i += 1) {
        a = (Math.imul(a, 1103515245) + 12345) >>> 0;
        r[i] = ((a / 2147483648) - 1) * (1 - i / r.length) ** 3.2;
      }
    }
    this.log = [];
  }

  begin(stage, zero) {
    this.stop(0.03);
    const { ctx } = this;
    this.stage = stage;
    this.zero = zero;
    this.spb = 60 / stage.bpm;
    this.bus = ctx.createGain();
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 18000;
    this.band = ctx.createGain();
    this.band.gain.value = 0.5;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.2;
    const verb = ctx.createConvolver();
    verb.buffer = this.room;
    this.band.connect(this.bus);
    this.wet.connect(verb).connect(this.bus);
    this.bus.connect(this.tone).connect(this.master);
    this.next = null;
    this.log.length = 0;
  }

  stop(fade = 0.08) {
    if (!this.bus) return;
    const { bus, ctx } = this;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
    setTimeout(() => bus.disconnect(), fade * 1000 + 80);
    this.bus = null;
  }

  when(beat) {
    return this.zero + beat * this.spb;
  }

  osc(type, freq, at, dur, gain, to, { attack = 0.004, glide = 0, wet = 0, pan = 0, cents = 0 } = {}) {
    const { ctx } = this;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, at + dur * 0.6);
    o.detune.value = cents;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let last = o.connect(g);
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      last = last.connect(p);
    }
    last.connect(to);
    if (wet) {
      const w = ctx.createGain();
      w.gain.value = wet;
      last.connect(w).connect(this.wet);
    }
    o.start(at);
    o.stop(at + dur + 0.02);
    return o;
  }

  hiss(at, dur, gain, freq, to, type = 'highpass', q = 0.8) {
    const { ctx } = this;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(to);
    s.start(at, 0, dur + 0.02);
  }

  sing(who, midi, at) {
    const me = who === 'me';
    const f = hz(me ? midi : midi - 12);
    const pan = me ? 0.22 : -0.32;
    const to = this.bus;
    if (me) {
      this.osc('triangle', f, at, 0.6, 0.46, to, { wet: 0.5, pan });
      this.osc('sine', f * 2, at, 0.34, 0.17, to, { pan });
      this.osc('sine', f * 4, at, 0.09, 0.09, to, { pan });
      this.hiss(at, 0.03, 0.12, 2600, to, 'bandpass');
    } else {
      this.osc('sawtooth', f, at, 0.7, 0.085, to, { attack: 0.02, wet: 1.1, pan, cents: -6 });
      this.osc('triangle', f, at, 0.78, 0.42, to, { attack: 0.014, wet: 1.2, pan });
      this.osc('sine', f * 2, at, 0.5, 0.12, to, { attack: 0.014, wet: 0.8, pan, cents: 5 });
    }
    this.log.push({ who, midi, at });
  }

  tap(start) {
    const midi = pitchAt(this.stage, start);
    this.sing('me', midi, Math.max(this.ctx.currentTime, this.when(start)));
    if (this.stage.echo) this.sing('echo', midi, this.when(start + BAR));
    return midi;
  }

  kick(at, v = 1) {
    this.osc('sine', 150, at, 0.24, 0.9 * v, this.band, { glide: 46, attack: 0.002 });
    this.hiss(at, 0.012, 0.2 * v, 1800, this.band);
  }

  clap(at, v = 1) {
    for (const d of [0, 0.011, 0.023]) this.hiss(at + d, d === 0.023 ? 0.14 : 0.02, 0.34 * v, 1500, this.band, 'bandpass', 0.9);
  }

  eighth(i) {
    const { stage } = this;
    const at = this.when(i / 2);
    const slot = ((i % 8) + 8) % 8;
    const bar = Math.floor(i / 8);
    if (bar < 0) {
      if (slot % 2 === 0) {
        this.osc('square', slot === 0 ? 1320 : 990, at, 0.06, 0.12, this.band);
        this.hiss(at, 0.05, 0.16, 5000, this.band);
      }
      return;
    }
    const total = stage.bars.length + (stage.echo ? 1 : 0);
    if (bar === total && slot === 0) this.finale(at);
    if (bar >= total) return;
    const tail = bar >= stage.bars.length;
    const part = tail ? 0 : bar < 2 ? 1 : bar < total / 2 ? 2 : 3;
    const chord = CHORDS[stage.chords[bar % stage.chords.length]];
    const k = stage.key;
    if (slot === 0 || slot === 4 || (part > 2 && slot === 7)) this.kick(at, slot === 7 ? 0.55 : 1);
    if (part > 0 && (slot === 2 || slot === 6)) this.clap(at, part > 1 ? 1 : 0.6);
    if (part > 1 || slot % 2 === 1) this.hiss(at, slot % 2 ? 0.07 : 0.03, slot % 2 ? 0.16 : 0.08, 7500, this.band);
    const bass = { 0: 0, 3: 0, 4: 12, 6: 7 }[slot];
    if (bass !== undefined && (part > 0 || slot === 0)) {
      const f = hz(chord.root + k + bass);
      this.osc('triangle', f, at, this.spb * 0.62, 0.55, this.band, { attack: 0.008 });
      this.osc('sine', f * 2, at, this.spb * 0.4, 0.16, this.band, { attack: 0.008 });
    }
    if (part > 1 ? slot === 1 || slot === 5 || slot === 3 : slot === 1) {
      chord.tones.forEach((m, n) => this.osc('triangle', hz(m + k), at + n * 0.006, 0.2, 0.085, this.band, { wet: 0.35, pan: (n - 1.5) * 0.3 }));
    }
    if (part > 2 && slot % 2 === 0) {
      this.osc('sine', hz(chord.tones[(slot / 2 + bar) % 4] + k + 12), at, 0.16, 0.05, this.band, { wet: 0.6, pan: slot % 4 ? 0.5 : -0.5 });
    }
  }

  fill(until, from = -8) {
    if (!this.bus) return;
    if (this.next === null) this.next = from;
    while (this.when(this.next / 2) < until) {
      if (this.when(this.next / 2) >= this.ctx.currentTime - 0.02) this.eighth(this.next);
      this.next += 1;
    }
  }

  bonk(who) {
    const { ctx, tone } = this;
    const t = ctx.currentTime;
    const hold = this.bus;
    tone.frequency.setValueAtTime(18000, t);
    tone.frequency.exponentialRampToValueAtTime(140, t + 0.35);
    this.osc('square', who === 'me' ? 330 : 220, t, 0.32, 0.16, this.master, { glide: who === 'me' ? 110 : 70 });
    this.osc('sine', 120, t, 0.3, 0.8, this.master, { glide: 38 });
    this.hiss(t, 0.09, 0.4, 900, this.master, 'bandpass');
    setTimeout(() => this.bus === hold && this.stop(0.12), 330);
  }

  warn() {
    const t = this.ctx.currentTime;
    this.osc('sine', 466, t, 0.16, 0.1, this.master);
    this.osc('sine', 440, t + 0.09, 0.2, 0.1, this.master);
  }

  finale(at) {
    const k = this.stage.key + (this.stage.chords[0] === 'Em' ? -3 : 0);
    [43, 55, 59, 62, 67, 71, 74, 79].forEach((m, i) => this.osc(i ? 'triangle' : 'sine', hz(m + k), at + i * 0.045, 2, i ? 0.13 : 0.4, this.bus, { wet: 0.6, pan: i % 2 ? 0.3 : -0.3 }));
    this.kick(at, 1);
    this.hiss(at, 0.45, 0.12, 6000, this.band);
  }
}

export class Clock {
  constructor(ctx) {
    this.ctx = ctx;
    this.offset = null;
  }

  latency() {
    return this.ctx.outputLatency || this.ctx.baseLatency || 0;
  }

  update(ms) {
    if (this.ctx.state !== 'running') return;
    const raw = this.ctx.currentTime - this.latency() - ms / 1000;
    if (this.offset === null || Math.abs(raw - this.offset) > 0.06) this.offset = raw;
    else this.offset += (raw - this.offset) * 0.06;
  }

  at(ms) {
    return ms / 1000 + this.offset;
  }
}
