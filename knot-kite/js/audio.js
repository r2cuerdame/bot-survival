const PENTATONIC_HZ = [
  261.63, 293.66, 329.63, 392.00, 440.00,
  523.25, 587.33, 659.25, 783.99, 880.00,
  1046.50, 1174.66, 1318.51,
];

export class SoundEngine {
  constructor(settingsRef) {
    this.settings = settingsRef;
    this.ctx = null;
    this.noiseBuffer = null;
    this.lastPluckMs = 0;
    this.lastStrainMs = 0;
    this.lastHapticMs = 0;
  }

  unlock() {
    if (!this.settings.sound) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.settings.sound && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  buildNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 1.8);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    return buf;
  }

  haptic(ms = 12) {
    if (!this.settings.haptic) return;
    const now = performance.now();
    if (now - this.lastHapticMs < 35) return;
    this.lastHapticMs = now;
    try {
      if (window.KnotKiteNative && typeof window.KnotKiteNative.haptic === 'function') {
        if (Array.isArray(ms)) {
          window.KnotKiteNative.haptic(ms[0] || 16);
        } else {
          window.KnotKiteNative.haptic(ms | 0);
        }
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch {
      return;
    }
  }

  pluckVoice(freq, startTime, duration = 0.42, gainPeak = 0.15) {
    if (!this.ctx || !this.settings.sound) return;
    const ctx = this.ctx;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28, startTime);
    g2.gain.exponentialRampToValueAtTime(0.01, startTime + duration * 0.65);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 5.2), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.35), startTime + duration);
    filter.Q.setValueAtTime(1.4, startTime);

    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(gainPeak, startTime + 0.007);
    amp.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.02);
    osc2.stop(startTime + duration + 0.02);
  }

  playGrab() {
    this.haptic(8);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.055);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  playUntangle(progressRatio, deltaCount = 1) {
    this.haptic(11);
    const now = performance.now();
    if (now - this.lastPluckMs < 52) return;
    this.lastPluckMs = now;
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const clamped = Math.max(0, Math.min(1, progressRatio));
    const baseIdx = Math.min(PENTATONIC_HZ.length - 1, Math.floor(clamped * (PENTATONIC_HZ.length - 2)));
    const notes = Math.min(3, Math.max(1, deltaCount));
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < notes; i++) {
      const idx = Math.min(PENTATONIC_HZ.length - 1, baseIdx + i);
      this.pluckVoice(PENTATONIC_HZ[idx], t0 + i * 0.042, 0.38, 0.135);
    }
  }

  playZeroReady() {
    this.haptic(14);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    this.pluckVoice(523.25, t, 0.45, 0.09);
    this.pluckVoice(783.99, t + 0.05, 0.5, 0.09);
  }

  playPegLock() {
    this.haptic([14, 35, 14]);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.09);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playTautLatch() {
    this.haptic(16);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    this.pluckVoice(880.0, t, 0.24, 0.1);
    this.pluckVoice(1318.51, t + 0.035, 0.28, 0.085);
  }

  playTautStrain() {
    const now = performance.now();
    if (now - this.lastStrainMs < 190) return;
    this.lastStrainMs = now;
    this.haptic(7);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.linearRampToValueAtTime(385, t + 0.045);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.04, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playUndo() {
    this.haptic(10);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    this.pluckVoice(440.0, t, 0.22, 0.09);
    this.pluckVoice(329.63, t + 0.045, 0.25, 0.08);
  }

  playRestart() {
    this.haptic([18, 30, 22]);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const t = this.ctx.currentTime;
    this.pluckVoice(523.25, t, 0.2, 0.09);
    this.pluckVoice(392.0, t + 0.05, 0.22, 0.09);
    this.pluckVoice(261.63, t + 0.1, 0.3, 0.1);
  }

  playVictory(stars = 3) {
    this.haptic([20, 45, 32]);
    this.unlock();
    if (!this.ctx || !this.settings.sound) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.8, t0);
      bp.frequency.setValueAtTime(320, t0);
      bp.frequency.exponentialRampToValueAtTime(980, t0 + 0.55);
      bp.frequency.exponentialRampToValueAtTime(410, t0 + 1.55);

      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.0001, t0);
      wg.gain.linearRampToValueAtTime(0.16, t0 + 0.32);
      wg.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.6);

      src.connect(bp);
      bp.connect(wg);
      wg.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + 1.65);
    }

    const chord = stars >= 3
      ? [523.25, 587.33, 659.25, 783.99, 1046.5, 1318.51]
      : [523.25, 587.33, 659.25, 783.99, 1046.5];
    chord.forEach((hz, idx) => {
      this.pluckVoice(hz, t0 + 0.06 + idx * 0.085, 0.85, 0.14);
    });
  }
}
