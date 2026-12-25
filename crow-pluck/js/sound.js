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

  pluck(x) {
    const scale = [0, 2, 4, 7, 9], n = Math.round(x / 360 * 12);
    const f = 220 * 2 ** ((Math.floor(n / 5) * 12 + scale[n % 5]) / 12);
    this.tone(f, f * 0.995, 0.5, 0.2);
    this.tone(f * 2, f * 1.99, 0.25, 0.09, 'sine');
    this.tone(f * 4, f * 3.9, 0.06, 0.05, 'square');
  }

  play(name, n = 0) {
    if (name === 'meet') { this.tone(880, 1320, 0.12, 0.08, 'sine'); }
    if (name === 'launch') { this.tone(260, 1500, 0.32, 0.2); this.tone(760, 420, 0.22, 0.12, 'sawtooth', 0.05); if (n > 1) this.tone(1320, 1980, 0.3, 0.16, 'triangle', 0.16); }
    if (name === 'jolt') this.tone(180, 420, 0.14, 0.2, 'square');
    if (name === 'peck') { this.tone(900, 500, 0.07, 0.16, 'square'); this.tone(900, 500, 0.07, 0.14, 'square', 0.09); }
    if (name === 'land') this.tone(520, 380, 0.16, 0.08, 'sawtooth');
    if (name === 'tit') this.tone(1500, 2100, 0.1, 0.07, 'sine');
    if (name === 'leave') for (let i = 0; i < 3; i++) this.tone(1500, 1050, 0.05, 0.05 - i * 0.01, 'triangle', i * 0.07);
    if (name === 'oops') { this.tone(1900, 900, 0.35, 0.18, 'sine'); this.tone(300, 170, 0.3, 0.14, 'triangle', 0.1); }
    if (name === 'steal') { this.tone(480, 300, 0.18, 0.16, 'sawtooth'); this.tone(420, 220, 0.3, 0.16, 'sawtooth', 0.18); }
    if (name === 'over') [440, 370, 294].forEach((f, i) => this.tone(f, f * 0.97, 0.34, 0.18, 'triangle', 0.25 + i * 0.2));
    if (name === 'clear') [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.005, 0.4, 0.17, 'triangle', 0.3 + i * 0.1));
  }
}
