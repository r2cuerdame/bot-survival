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

  play(name, n = 0) {
    if (name === 'fire') this.tone(300, 900, 0.09, 0.09, 'sawtooth');
    if (name === 'stab') { const f = 392 * 2 ** ([0, 4, 7, 12, 16][n - 1] / 12); this.tone(f, f * 1.01, 0.16, 0.2); this.tone(160, 70, 0.07, 0.2, 'square'); }
    if (name === 'sell') for (let i = 0; i < n; i++) { const f = 784 * 2 ** ([0, 4, 7, 12, 16][i] / 12); this.tone(f, f * 1.005, 0.22, 0.13, 'triangle', 0.05 + i * 0.06); }
    if (name === 'miss') this.tone(420, 210, 0.16, 0.1, 'sine');
    if (name === 'snap') { this.tone(1400, 160, 0.07, 0.24, 'square'); this.tone(240, 90, 0.3, 0.2, 'sawtooth', 0.05); }
    if (name === 'cat') { this.tone(620, 980, 0.13, 0.17, 'sawtooth'); this.tone(980, 480, 0.3, 0.17, 'sawtooth', 0.13); }
    if (name === 'tick') this.tone(1250, 1200, 0.04, 0.07, 'square');
    if (name === 'over') [440, 370, 294].forEach((f, i) => this.tone(f, f * 0.97, 0.34, 0.18, 'triangle', 0.25 + i * 0.2));
    if (name === 'clear') [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.005, 0.4, 0.17, 'triangle', 0.3 + i * 0.1));
  }
}
