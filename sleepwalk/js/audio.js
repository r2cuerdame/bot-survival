export class NightAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.loopTimer = null;
    this.resumePromise = null;
    this.firstConfirmPlayed = false;
    this.noteIdx = 0;
    this.notes = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 493.88];
  }

  prewarm(onCreated = null) {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AC();
      }
    }
    if (typeof onCreated === 'function' && this.ctx) {
      onCreated(this.ctx);
    }
    return this.ctx;
  }

  unlock(onReady = null) {
    if (!this.enabled) return null;
    if (!this.ctx) {
      this.prewarm();
      if (!this.ctx) return null;
    }
    const triggerReady = () => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      if (!this.firstConfirmPlayed) {
        this.firstConfirmPlayed = true;
        this.playStartConfirmAndLead();
      }
      if (!this.loopTimer) {
        this.startMusicBox();
      }
      if (typeof onReady === 'function') {
        onReady();
      }
    };

    if (this.ctx.state === 'running') {
      triggerReady();
      return Promise.resolve();
    }

    if (!this.resumePromise) {
      this.resumePromise = this.ctx.resume().catch(() => {}).then(() => {
        this.resumePromise = null;
        triggerReady();
      });
    } else if (typeof onReady === 'function') {
      this.resumePromise.then(() => {
        if (this.enabled && this.ctx && this.ctx.state === 'running') {
          onReady();
        }
      });
    }
    if (!this.loopTimer) {
      this.startMusicBox();
    }
    return this.resumePromise;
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

  playMusicBoxStep() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const step = this.noteIdx;
    const freq = this.notes[step % this.notes.length];
    this.noteIdx += 1;
    this.tone(freq, 0.46, 0.108, 'sine', freq * 1.0015);
    this.tone(freq * 2, 0.24, 0.048, 'triangle', freq * 2.002);
    if (step % 2 === 0) {
      this.tone(freq * 0.5, 0.68, 0.042, 'triangle');
    }
  }

  playStartConfirmAndLead() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    this.tone(1046.5, 0.16, 0.046, 'triangle', 1318.51);
    this.tone(2093.0, 0.12, 0.022, 'sine', 2637.02);
    this.playMusicBoxStep();
  }

  startMusicBox() {
    if (this.loopTimer) return;
    this.loopTimer = setInterval(() => {
      this.playMusicBoxStep();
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
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playUiTap() {
    if (!this.enabled) return;
    this.unlock(() => {
      this.tone(1760, 0.032, 0.024, 'triangle', 2349.32);
    });
  }

  playSlide(carriedWalker = false) {
    this.unlock();
    this.tone(175, 0.11, 0.072, 'triangle', 260);
    if (carriedWalker) {
      setTimeout(() => this.tone(540, 0.18, 0.082, 'sine', 760), 45);
    }
  }

  playLoudSlide(carriedWalker = false, danger = false) {
    this.unlock();
    this.tone(195, 0.13, 0.082, 'triangle', 290);
    setTimeout(() => {
      this.tone(danger ? 1174.66 : 932.33, 0.22, danger ? 0.095 : 0.078, 'sine', danger ? 1318.5 : 880);
    }, 28);
    if (carriedWalker) {
      setTimeout(() => this.tone(560, 0.16, 0.076, 'triangle', 790), 65);
    }
  }

  playWoke() {
    this.unlock();
    this.tone(1244.5, 0.34, 0.11, 'sawtooth', 880);
    setTimeout(() => this.tone(1174.66, 0.36, 0.1, 'square', 622.25), 55);
    setTimeout(() => this.tone(220, 0.42, 0.1, 'sawtooth', 110), 120);
  }

  playFlip() {
    this.tone(523.25, 0.11, 0.068, 'triangle', 783.99);
    setTimeout(() => this.tone(783.99, 0.15, 0.065, 'sine', 523.25), 75);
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
