const BELL_RATIOS = [1, 2.32, 4.25, 6.63, 9.38];
const BELL_AMPS = [1, 0.5, 0.3, 0.16, 0.07];
const BELL_BASE = 1396.91;
const WOOD_MODES = [
  [285, 0.0075, 1],
  [612, 0.0048, 0.7],
  [1134, 0.0032, 0.45],
  [2230, 0.0018, 0.22]
];
const PREBAKE_SR = 44100;

function lcg(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function buildNoisePcm(sr) {
  const len = Math.floor(sr * 2);
  const d = new Float32Array(len);
  const r = lcg(91);
  for (let i = 0; i < len; i++) {
    d[i] = r() * 2 - 1;
  }
  return d;
}

function buildWoodPcm(sr, dur, r0, r1, seed) {
  const len = Math.floor(sr * dur);
  const d = new Float32Array(len);
  const r = lcg(seed);
  const modes = WOOD_MODES.map(([f, tau, a]) => [f * (0.94 + r() * 0.12), tau, a]);
  let pos = sr * 0.004;
  while (pos < len) {
    const u = pos / len;
    const shape = Math.sin(Math.PI * Math.min(1, u * 1.15));
    const rate = r0 + (r1 - r0) * Math.sin(Math.PI * Math.min(1, u * 1.3));
    const amp = (0.3 + 0.7 * shape) * (0.5 + 0.5 * r());
    const i0 = Math.floor(pos);
    for (const [f, tau, a] of modes) {
      const w = (2 * Math.PI * f) / sr;
      const k1 = Math.min(len - i0, Math.floor(tau * sr * 6));
      const ph = r() * 0.6;
      for (let k = 0; k < k1; k++) {
        d[i0 + k] += amp * a * Math.exp(-k / (tau * sr)) * Math.sin(w * k + ph);
      }
    }
    pos += (sr / rate) * (0.8 + 0.4 * r());
  }
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(d[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0) {
    for (let i = 0; i < len; i++) d[i] /= peak;
  }
  return d;
}

const PREBAKED_NOISE = buildNoisePcm(PREBAKE_SR);
const PREBAKED_WOOD_BANK = [
  buildWoodPcm(PREBAKE_SR, 0.34, 38, 142, 104729),
  buildWoodPcm(PREBAKE_SR, 0.38, 42, 165, 224737),
  buildWoodPcm(PREBAKE_SR, 0.42, 36, 178, 350377),
  buildWoodPcm(PREBAKE_SR, 0.46, 44, 196, 479909)
];

export class SleepSfx {
  constructor(source, opts = {}) {
    this.source = source;
    this.volume = opts.volume ?? 0.9;
    this.rand = lcg(opts.seed ?? 20261220);
    this.ctxRef = null;
    this.out = null;
    this.noiseBuf = null;
    this.woodBuffers = null;
    this.woodIdx = 0;
    this.hum = null;
    this.fastOn = false;
    this.pullOn = false;
    this.hookLog = [];
    this.synthLog = [];
  }

  isMuted() {
    return Boolean(this.source && this.source.enabled === false);
  }

  recordHook(name) {
    this.hookLog.push(name);
    if (this.hookLog.length > 32) {
      this.hookLog.shift();
    }
  }

  recordSynth(name) {
    this.synthLog.push(name);
    if (this.synthLog.length > 32) {
      this.synthLog.shift();
    }
  }

  context() {
    const s = this.source;
    if (!s) return null;
    if (typeof s.createGain === 'function') return s;
    if (s.enabled === false) return null;
    return s.ctx || null;
  }

  syncMute() {
    if (this.out && this.ctxRef) {
      const now = this.ctxRef.currentTime;
      this.out.gain.cancelScheduledValues(now);
      this.out.gain.setValueAtTime(this.isMuted() ? 0 : this.volume, now);
    }
    if (this.isMuted()) {
      this.stopAll();
    }
  }

  ensureStaticBuffers(ctx) {
    if (!this.noiseBuf) {
      const nb = ctx.createBuffer(1, PREBAKED_NOISE.length, PREBAKE_SR);
      nb.getChannelData(0).set(PREBAKED_NOISE);
      this.noiseBuf = nb;
    }
    if (!this.woodBuffers) {
      this.woodBuffers = PREBAKED_WOOD_BANK.map(pcm => {
        const wb = ctx.createBuffer(1, pcm.length, PREBAKE_SR);
        wb.getChannelData(0).set(pcm);
        return wb;
      });
    }
  }

  initGraph(ctx) {
    if (!ctx) return null;
    if (this.ctxRef !== ctx) {
      this.ctxRef = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 8;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      const g = ctx.createGain();
      g.gain.value = this.isMuted() ? 0 : this.volume;
      g.connect(comp);
      comp.connect(ctx.destination);
      this.out = g;
      this.noiseBuf = null;
      this.woodBuffers = null;
      this.ensureStaticBuffers(ctx);
      this.hum = null;
      this.fastOn = false;
      this.pullOn = false;
    } else {
      this.ensureStaticBuffers(ctx);
      if (this.out && !this.isMuted() && this.out.gain.value === 0) {
        this.out.gain.setValueAtTime(this.volume, ctx.currentTime);
      }
    }
    return ctx;
  }

  prewarm() {
    const rawCtx = this.source && typeof this.source.createGain === 'function'
      ? this.source
      : (this.source ? this.source.ctx : null);
    if (!rawCtx) return null;
    return this.initGraph(rawCtx);
  }

  prep() {
    const ctx = this.context();
    if (!ctx) return null;
    const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    if (!offline && ctx.state !== 'running') return null;
    return this.initGraph(ctx);
  }

  dispatch(cueName, at, renderFn) {
    if (this.isMuted()) return false;
    this.recordHook(cueName);
    const ctx = this.prep();
    if (ctx) {
      this.recordSynth(cueName);
      renderFn(ctx, this.when(ctx, at));
      return true;
    }
    if (at === undefined && this.source && this.source.resumePromise) {
      this.source.resumePromise.then(() => {
        if (this.isMuted()) return;
        const readyCtx = this.prep();
        if (readyCtx) {
          this.recordSynth(cueName);
          renderFn(readyCtx, this.when(readyCtx));
        }
      });
      return true;
    }
    return false;
  }

  when(ctx, at) {
    return at ?? ctx.currentTime + 0.005;
  }

  env(ctx, t, peak, attack, release, dest) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
    g.connect(dest || this.out);
    return g;
  }

  lowpass(ctx, freq, dest) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    f.connect(dest || this.out);
    return f;
  }

  tone(ctx, t, type, f0, f1, dur, peak, attack = 0.008, dest) {
    const g = this.env(ctx, t, peak, attack, Math.max(0.02, dur - attack), dest);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.03);
    return o;
  }

  noiseSrc(ctx) {
    this.ensureStaticBuffers(ctx);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    return src;
  }

  hiss(ctx, t, dur, type, f0, f1, q, peak, attack = 0.01, dest) {
    const src = this.noiseSrc(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.env(ctx, t, peak, attack, Math.max(0.02, dur - attack), dest);
    src.connect(f);
    f.connect(g);
    src.start(t, this.rand() * 1.2);
    src.stop(t + dur + 0.03);
  }

  creak(ctx, t, intensity = 1) {
    this.ensureStaticBuffers(ctx);
    const dur = 0.22 + 0.18 * intensity;
    const bank = this.woodBuffers;
    const buf = bank[this.woodIdx % bank.length];
    this.woodIdx += 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.92 + 0.12 * intensity + (this.rand() - 0.5) * 0.08;
    const g = this.env(ctx, t, 0.15 + 0.11 * intensity, 0.025, dur, this.lowpass(ctx, 3600));
    src.connect(g);
    src.start(t);
    src.stop(t + dur + 0.04);
    this.tone(ctx, t, 'sine', 118, 72, 0.12, 0.055 + 0.045 * intensity, 0.004);
  }

  bell(ctx, t, o = {}) {
    const base = o.base ?? BELL_BASE;
    const peak = o.peak ?? 0.08;
    const decay = o.decay ?? 0.8;
    const trem = o.trem ?? 0;
    const rate = o.rate ?? 6;
    const vib = o.vib ?? 0;
    const bright = o.bright ?? 1;
    const bus = ctx.createGain();
    if (trem > 0) {
      const tg = ctx.createGain();
      tg.gain.value = 1 - trem / 2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const depth = ctx.createGain();
      depth.gain.value = trem / 2;
      lfo.connect(depth);
      depth.connect(tg.gain);
      lfo.start(t);
      lfo.stop(t + decay + 0.1);
      bus.connect(tg);
      tg.connect(o.dest || this.out);
    } else {
      bus.connect(o.dest || this.out);
    }
    let vlfo = null;
    if (vib > 0) {
      vlfo = ctx.createOscillator();
      vlfo.frequency.value = rate * 0.5 + 1.3;
      vlfo.start(t);
      vlfo.stop(t + decay + 0.1);
    }
    BELL_RATIOS.forEach((ratio, i) => {
      const amp = BELL_AMPS[i] * (i === 0 ? 1 : bright);
      const g = this.env(ctx, t, peak * amp, 0.002, decay / (1 + i * 0.8), bus);
      const osc = ctx.createOscillator();
      osc.frequency.value = base * ratio;
      if (vlfo) {
        const vg = ctx.createGain();
        vg.gain.value = base * ratio * vib;
        vlfo.connect(vg);
        vg.connect(osc.frequency);
      }
      osc.connect(g);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    });
  }

  renderEarBell(ctx, noise, cap, t) {
    if (!cap || noise <= 0) return;
    const lv = Math.min(1, noise / cap);
    const brink = noise >= cap - 1;
    const strikes = Math.min(noise, 4);
    for (let i = 0; i < strikes; i++) {
      this.bell(ctx, t + i * 0.085, {
        peak: (0.045 + 0.07 * lv) * (i === strikes - 1 ? 1 : 0.7),
        decay: 0.4 + 0.75 * lv,
        trem: 0.2 + 0.65 * lv,
        rate: 5 + (brink ? 14 : 8 * lv),
        vib: 0.002 + (brink ? 0.012 : 0.005 * lv),
        bright: 0.55 + 0.6 * lv
      });
    }
  }

  earBell(noise, cap, at) {
    if (!cap || noise <= 0) return;
    this.dispatch('earBell', at, (ctx, t) => {
      this.renderEarBell(ctx, noise, cap, t);
    });
  }

  slideQuiet(carried = false, at) {
    this.dispatch('slideQuiet', at, (ctx, t) => {
      this.hiss(ctx, t, 0.22, 'lowpass', 480, 1100, 0.7, 0.07, 0.05);
      this.hiss(ctx, t + 0.02, 0.17, 'bandpass', 1700, 850, 0.9, 0.02, 0.06);
      this.tone(ctx, t + 0.16, 'sine', 92, 68, 0.1, 0.05, 0.012);
      if (carried) this.tone(ctx, t + 0.05, 'sine', 520, 700, 0.17, 0.03, 0.03);
    });
  }

  slideLoud(noise, cap, carried = false, at) {
    this.dispatch('slideLoud', at, (ctx, t) => {
      const lv = cap ? Math.min(1, noise / cap) : 0.5;
      this.creak(ctx, t, 0.55 + 0.45 * lv);
      if (carried) this.tone(ctx, t + 0.04, 'sine', 520, 700, 0.15, 0.025, 0.02);
      this.renderEarBell(ctx, noise, cap, t + 0.12);
    });
  }

  earCalm(noise, cap, at) {
    this.dispatch('earCalm', at, (ctx, t) => {
      this.bell(ctx, t, { base: BELL_BASE * 0.997, peak: 0.022, decay: 0.32, bright: 0.15, dest: this.lowpass(ctx, 2200) });
      this.hiss(ctx, t + 0.04, 0.5, 'bandpass', 1300, 480, 1.1, 0.022, 0.16);
      if (cap && noise === 0) this.tone(ctx, t + 0.18, 'sine', 698.46, 659.25, 0.4, 0.018, 0.05);
    });
  }

  flipRug(at) {
    this.dispatch('flipRug', at, (ctx, t) => {
      this.hiss(ctx, t, 0.1, 'bandpass', 600, 3200, 1.3, 0.11, 0.012);
      this.hiss(ctx, t + 0.075, 0.11, 'bandpass', 2700, 700, 1.3, 0.075, 0.01);
      this.tone(ctx, t + 0.15, 'sine', 150, 56, 0.15, 0.16, 0.004);
      this.hiss(ctx, t + 0.15, 0.08, 'lowpass', 900, 300, 0.7, 0.05, 0.003);
      this.tone(ctx, t + 0.17, 'sine', 1318.51, 1318.51, 0.16, 0.018, 0.003);
      this.tone(ctx, t + 0.23, 'sine', 1760, 1760, 0.22, 0.016, 0.003);
    });
  }

  snack(at) {
    this.dispatch('snack', at, (ctx, t) => {
      this.tone(ctx, t, 'sine', 523.25, 783.99, 0.11, 0.085, 0.006);
      this.tone(ctx, t + 0.075, 'triangle', 783.99, 1174.66, 0.15, 0.075, 0.006);
      this.bell(ctx, t + 0.13, { base: 1567.98, peak: 0.048, decay: 0.55, bright: 0.45 });
    });
  }

  stopHum(at) {
    const h = this.hum;
    this.hum = null;
    if (!h) return;
    const ctx = this.ctxRef;
    if (!ctx) return;
    const t = at ?? ctx.currentTime + 0.005;
    h.g.gain.cancelScheduledValues(t);
    h.g.gain.setValueAtTime(h.level, t);
    h.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    h.src.stop(t + 0.12);
    h.lfo.stop(t + 0.12);
  }

  setFast(on, at) {
    on = Boolean(on);
    if (this.hum && !this.context()) {
      this.stopHum(at);
      this.fastOn = false;
    }
    if (!on) {
      if (!this.fastOn && !this.hum) return;
      this.fastOn = false;
      if (!this.isMuted()) this.recordHook('fastOff');
      const ctx = this.prep();
      if (!ctx) {
        this.stopHum(at);
        return;
      }
      this.recordSynth('fastOff');
      const t = this.when(ctx, at);
      this.tone(ctx, t, 'sawtooth', 375, 150, 0.2, 0.016, 0.01, this.lowpass(ctx, 1400));
      this.stopHum(t);
      return;
    }
    if (this.fastOn && this.hum) return;
    if (this.isMuted()) return;
    const ctx = this.prep();
    if (!ctx) return;
    this.fastOn = true;
    this.recordHook('fastOn');
    this.recordSynth('fastOn');
    const t = this.when(ctx, at);
    this.tone(ctx, t, 'sawtooth', 150, 375, 0.18, 0.016, 0.01, this.lowpass(ctx, 1600));
    this.hiss(ctx, t, 0.18, 'bandpass', 900, 3200, 2, 0.018, 0.02);
    this.tone(ctx, t, 'square', 2400, 2400, 0.012, 0.009, 0.001);
    this.stopHum(t);
    const src = this.noiseSrc(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2600;
    f.Q.value = 3;
    const trem = ctx.createGain();
    trem.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 13;
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    lfo.connect(depth);
    depth.connect(trem.gain);
    const level = 0.0095;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.2);
    src.connect(f);
    f.connect(trem);
    trem.connect(g);
    g.connect(this.out);
    src.start(t + 0.02);
    lfo.start(t);
    this.hum = { src, lfo, g, level };
  }

  setBedPull(on, at) {
    on = Boolean(on);
    if (!on) {
      this.pullOn = false;
      return;
    }
    if (this.pullOn || this.isMuted()) return;
    const ctx = this.prep();
    if (!ctx) return;
    this.pullOn = true;
    this.recordHook('bedPull');
    this.recordSynth('bedPull');
    const t = this.when(ctx, at);
    this.hiss(ctx, t, 0.5, 'lowpass', 300, 2600, 1.5, 0.05, 0.38);
    this.tone(ctx, t, 'sine', 330, 990, 0.48, 0.035, 0.36);
    this.tone(ctx, t, 'triangle', 165, 495, 0.48, 0.02, 0.36);
    this.tone(ctx, t + 0.3, 'sine', 1975.53, 2637.02, 0.22, 0.012, 0.05);
  }

  bedLand(at) {
    this.pullOn = false;
    this.dispatch('bedLand', at, (ctx, t) => {
      this.pullOn = false;
      this.tone(ctx, t, 'sine', 132, 48, 0.24, 0.22, 0.006);
      this.hiss(ctx, t, 0.2, 'lowpass', 650, 200, 0.7, 0.08, 0.006);
      this.bell(ctx, t + 0.14, { base: 783.99, peak: 0.045, decay: 1.1, bright: 0.35 });
      this.bell(ctx, t + 0.34, { base: 1046.5, peak: 0.05, decay: 1.4, bright: 0.35 });
    });
  }

  winChime(sRank = false, at) {
    this.stopAll(at);
    this.dispatch(sRank ? 'winChimeS' : 'winChime', at, (ctx, t) => {
      this.stopHum(t);
      this.bell(ctx, t + 0.22, { base: 659.25, peak: 0.042, decay: 1.1, bright: 0.32 });
      if (sRank) {
        this.bell(ctx, t + 0.46, { base: 1318.51, peak: 0.046, decay: 1.2, bright: 0.45 });
        this.bell(ctx, t + 0.6, { base: 1567.98, peak: 0.052, decay: 1.35, bright: 0.5 });
      }
    });
  }

  woke(at) {
    this.stopHum(at);
    this.fastOn = false;
    this.pullOn = false;
    this.dispatch('woke', at, (ctx, t) => {
      this.stopHum(t);
      this.fastOn = false;
      this.pullOn = false;
      this.creak(ctx, t, 1.2);
      const clash = { peak: 0.09, decay: 1.3, trem: 0.85, rate: 17, vib: 0.014, bright: 1.1 };
      this.bell(ctx, t + 0.08, clash);
      this.bell(ctx, t + 0.1, { ...clash, base: BELL_BASE * 1.059, peak: 0.07 });
      this.tone(ctx, t + 0.12, 'square', 523.25, 1046.5, 0.08, 0.035, 0.004, this.lowpass(ctx, 3000));
      this.tone(ctx, t + 0.42, 'triangle', 620, 170, 0.75, 0.07, 0.02);
      this.tone(ctx, t + 0.42, 'sine', 310, 85, 0.75, 0.04, 0.02);
    });
  }

  failOvertime(reason = 'hazard', at) {
    const cue = reason === 'alarm' ? 'failAlarm' : 'failHazard';
    this.stopAll(at);
    this.dispatch(cue, at, (ctx, t) => {
      this.stopHum(t);
      if (reason === 'alarm') {
        this.bell(ctx, t, { base: 1174.66, peak: 0.075, decay: 0.62, trem: 0.9, rate: 20, vib: 0.01, bright: 1.0 });
        this.bell(ctx, t + 0.06, { base: 1244.51, peak: 0.065, decay: 0.62, trem: 0.9, rate: 20, vib: 0.01, bright: 1.0 });
        this.tone(ctx, t + 0.24, 'sawtooth', 330, 110, 0.48, 0.07, 0.015, this.lowpass(ctx, 1300));
      } else {
        this.tone(ctx, t, 'sine', 148, 48, 0.22, 0.2, 0.004);
        this.hiss(ctx, t, 0.14, 'lowpass', 720, 220, 0.8, 0.08, 0.005);
        this.tone(ctx, t + 0.08, 'sawtooth', 246.94, 98, 0.46, 0.075, 0.012, this.lowpass(ctx, 1150));
        this.tone(ctx, t + 0.1, 'triangle', 233.08, 92.5, 0.44, 0.055, 0.012);
      }
    });
  }

  rewind(at) {
    this.stopAll(at);
    this.dispatch('rewind', at, (ctx, t) => {
      this.stopHum(t);
      this.hiss(ctx, t, 0.11, 'bandpass', 2500, 760, 1.8, 0.018, 0.01);
      this.hiss(ctx, t + 0.07, 0.12, 'bandpass', 780, 2900, 1.8, 0.019, 0.01);
      this.tone(ctx, t + 0.018, 'triangle', 440, 587.33, 0.085, 0.016, 0.006);
      this.tone(ctx, t + 0.07, 'triangle', 659.25, 880, 0.095, 0.017, 0.006);
      this.tone(ctx, t + 0.125, 'sine', 987.77, 1318.51, 0.13, 0.018, 0.006);
    });
  }

  uiTap(at) {
    this.dispatch('uiTap', at, (ctx, t) => {
      this.tone(ctx, t, 'triangle', 1760, 2349.32, 0.032, 0.018, 0.003);
    });
  }

  turnTile(at) {
    this.dispatch('turnTile', at, (ctx, t) => {
      this.tone(ctx, t, 'sine', 440, 659.25, 0.11, 0.036, 0.005);
      this.hiss(ctx, t, 0.08, 'bandpass', 1400, 2200, 1.2, 0.014, 0.006);
    });
  }

  phaseShift(at) {
    this.dispatch('phaseShift', at, (ctx, t) => {
      this.tone(ctx, t, 'triangle', 523.25, 783.99, 0.12, 0.042, 0.005);
      this.bell(ctx, t + 0.05, { base: 1046.5, peak: 0.034, decay: 0.45, bright: 0.4 });
    });
  }

  teeter(at) {
    this.dispatch('teeter', at, (ctx, t) => {
      this.tone(ctx, t, 'sawtooth', 310, 196, 0.16, 0.034, 0.006, this.lowpass(ctx, 1350));
    });
  }

  stopAll(at) {
    this.stopHum(at);
    this.fastOn = false;
    this.pullOn = false;
  }

  onSlide(res, s, at) {
    if (!res || !s) return false;
    if (res.woke) this.woke(at);
    else if (s.earCap && res.loud) this.slideLoud(s.noise, s.earCap, res.carried, at);
    else this.slideQuiet(res.carried, at);
    return true;
  }

  onEvents(events, s, at) {
    if (!events || !events.length) return;
    for (const ev of events) {
      if (ev === 'ear-calm') this.earCalm(s ? s.noise : 0, s ? s.earCap : 0, at);
      else if (ev === 'turn') this.turnTile(at);
      else if (ev === 'flip-reverse' || ev === 'flip') this.flipRug(at);
      else if (ev === 'phase') this.phaseShift(at);
      else if (ev === 'teeter') this.teeter(at);
      else if (ev === 'snack') this.snack(at);
      else if (ev === 'sleep') this.bedLand(at);
      else if (ev === 'alarm' || ev === 'hazard') this.stopAll(at);
    }
  }

  getState() {
    const rawCtx = this.source && typeof this.source.createGain === 'function'
      ? this.source
      : (this.source ? this.source.ctx : null);
    return {
      enabled: !this.isMuted(),
      ctxState: rawCtx ? rawCtx.state : 'none',
      humActive: Boolean(this.hum),
      fastOn: this.fastOn,
      pullOn: this.pullOn,
      woodPrebakedCount: PREBAKED_WOOD_BANK.length,
      noisePrebaked: Boolean(PREBAKED_NOISE.length > 0),
      hookLog: this.hookLog.slice(),
      synthLog: this.synthLog.slice()
    };
  }
}
