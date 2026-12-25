export class Sound {
  constructor() {
    this.ctx = null;
  }

  unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    this.ctx ??= new Audio();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  tone(from, to, long, gain = 0.16, type = 'triangle', wait = 0) {
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + long + 0.02);
  }

  breathe(cat) {
    const f = 118 / cat.size, long = cat.beat * 0.42;
    this.tone(f, f * 1.5, long, 0.09, 'triangle');
    this.tone(f * 3, f * 4.4, long, 0.025, 'sine');
  }

  play(name, share = 0) {
    if (name === 'tug' && share < 0.15) { this.tone(320, 1500, 0.16, 0.18); this.tone(1200, 2400, 0.12, 0.07, 'sine', 0.05); }
    if (name === 'tug' && share >= 0.15) { this.tone(260, 120, 0.22, 0.2, 'sawtooth'); if (share > 0.5) this.tone(620, 480, 0.2, 0.12, 'triangle', 0.08); }
    if (name === 'free') { this.tone(780, 1560, 0.2, 0.18); this.tone(1170, 2340, 0.22, 0.12, 'sine', 0.09); }
    if (name === 'night') [523, 659, 784].forEach((f, i) => this.tone(f, f * 1.005, 0.3, 0.17, 'triangle', 0.1 + i * 0.09));
    if (name === 'fall') { this.tone(900, 160, 0.4, 0.2, 'sawtooth'); this.tone(140, 60, 0.25, 0.3, 'sine', 0.4); this.tone(700, 1100, 0.35, 0.18, 'square', 0.62); }
    if (name === 'cold') [880, 740, 620, 500].forEach((f, i) => this.tone(f, f * 0.98, 0.3, 0.15, 'triangle', i * 0.13));
    if (name === 'clear') [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.005, 0.4, 0.17, 'triangle', 0.3 + i * 0.1));
  }
}
