export class NightAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.loopTimer = null;
    this.noteIdx = 0;
    this.notes = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 493.88];
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loopTimer) {
      this.startMusicBox();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled && this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    } else if (this.enabled) {
      this.unlock();
    }
    return this.enabled;
  }

  startMusicBox() {
    if (this.loopTimer) return;
    this.loopTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const freq = this.notes[this.noteIdx % this.notes.length];
      this.noteIdx += 1;
      this.tone(freq, 0.42, 0.026, 'sine', freq * 1.002);
      if (this.noteIdx % 4 === 1) {
        this.tone(freq * 0.5, 0.75, 0.018, 'triangle');
      }
    }, 560);
  }

  tone(freq, dur = 0.16, gainVal = 0.08, type = 'sine', endFreq = null) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playSlide(carriedWalker = false) {
    this.unlock();
    this.tone(175, 0.11, 0.075, 'triangle', 260);
    if (carriedWalker) {
      setTimeout(() => this.tone(540, 0.18, 0.085, 'sine', 760), 45);
    }
  }

  playTurn() {
    this.tone(440, 0.12, 0.055, 'sine', 660);
  }

  playSnack() {
    this.tone(587.33, 0.14, 0.08, 'triangle', 880);
    setTimeout(() => this.tone(880, 0.22, 0.08, 'sine', 1174.66), 85);
  }

  playTeeter() {
    this.tone(330, 0.16, 0.06, 'sawtooth', 220);
  }

  playHazard() {
    this.tone(190, 0.26, 0.09, 'sawtooth', 92);
  }

  playWin() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.45, 0.075, 'triangle', f * 1.01), idx * 70);
    });
  }
}
