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

  play(name, step = 0) {
    if (name === 'rub') this.tone(500 + step * 700, 620 + step * 700, 0.05, 0.05);
    if (name === 'drop') { this.tone(420, 1150, 0.11, 0.2, 'sine'); this.tone(1500, 1900, 0.14, 0.1, 'triangle', 0.07); }
    if (name === 'close') { this.tone(420, 1150, 0.11, 0.2, 'sine'); this.tone(1500, 1900, 0.12, 0.12, 'triangle', 0.07); this.tone(2000, 2600, 0.16, 0.12, 'triangle', 0.15); }
    if (name === 'slip') this.tone(620, 300, 0.12, 0.1);
    if (name === 'lift') this.tone(260, 380, 0.12, 0.12);
    if (name === 'nose') this.tone(700, 1250, 0.2, 0.18, 'square');
    if (name === 'feint') { this.tone(1100, 500, 0.12, 0.08, 'sawtooth', 0.12); }
    if (name === 'caught') { this.tone(330, 160, 0.5, 0.24, 'sawtooth'); this.tone(247, 120, 0.5, 0.2, 'sawtooth'); }
    if (name === 'late') { this.tone(1300, 1290, 0.18, 0.18); this.tone(1300, 1290, 0.3, 0.18, 'triangle', 0.24); }
    if (name === 'clear') [660, 830, 990, 1320].forEach((f, i) => this.tone(f, f * 1.01, 0.24, 0.18, 'triangle', i * 0.1));
  }
}
