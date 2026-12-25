const SR = 44100, SC = [0, 3, 5, 7, 10], note = (n, base = 220) => base * 2 ** ((Math.floor(n / 5) * 12 + SC[((n % 5) + 5) % 5]) / 12);
const make = (long, f) => { const b = new AudioBuffer({ length: (SR * long) | 0, sampleRate: SR, numberOfChannels: 1 }), d = b.getChannelData(0); f(d); return b; };
const pluck = (hz, long = 1.1, soft = 0.5) => make(long, (d) => {
  const n = Math.round(SR / hz), r = new Float32Array(n); let s = 7, last = 0;
  for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; r[i] = last = last * soft + (s / 1073741823 - 1) * (1 - soft); }
  let p = 0; for (let i = 0; i < d.length; i++) { const v = r[p], q = (p + 1) % n; r[p] = (v + r[q]) * 0.4985; p = q; d[i] = v * Math.min(1, (d.length - i) / 2000) * 1.6; }
});
const drum = (a, b, long, noise, k = 9) => make(long, (d) => { let ph = 0, lp = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph += (b + (a - b) * Math.exp(-t * 38)) / SR * 6.28318; lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = Math.tanh((Math.sin(ph) * Math.exp(-t * k) + lp * noise * Math.exp(-t * 55)) * 1.5) * Math.min(1, (d.length - i) / 500); } });
const metal = (hz, long, k, parts = [1, 1.48, 2.13, 2.76, 3.41, 4.7]) => make(long, (d) => { for (let i = 0; i < d.length; i++) { const t = i / SR; let v = 0; parts.forEach((p, j) => { v += Math.sin(6.28318 * hz * p * t + Math.sin(t * 31) * 0.3) * Math.exp(-t * k * (0.6 + j * 0.5)) / (j + 1.6); }); d[i] = v * 0.7 * Math.min(1, i / 60, (d.length - i) / 800); } });
const hiss = (long, up) => make(long, (d) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const q = i / d.length, c = up ? 0.05 + q * 0.5 : 0.55 * (1 - q) ** 2 + 0.02; a += ((Math.random() * 2 - 1) - a) * c; b += (a - b) * 0.03; d[i] = (a - b) * Math.sin(Math.PI * Math.min(1, up ? q * 0.98 : q ** 0.45)) * 1.3; } });

export class Sound {
  constructor() { this.level = 0; this.mute = false; this.step = 0; this.next = 0; }

  load() {
    if (this.b || !window.AudioBuffer) return;
    this.b = { buk: drum(150, 52, 0.5, 0.5), tak: drum(420, 260, 0.13, 1.5, 30), deep: drum(210, 34, 1.1, 0.8, 4.2), gong: metal(98, 2.6, 1.5), kk: metal(880, 0.28, 13), chime: metal(1320, 0.7, 6, [1, 2.01, 3.02]), whoosh: hiss(0.3), rise: hiss(0.9, true), crack: hiss(0.16), p: Array.from({ length: 20 }, (_, i) => pluck(note(i - 5, 220), i < 5 ? 1.4 : 0.9)) };
  }

  unlock() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    if (!this.ctx) {
      this.load();
      const c = this.ctx = new A();
      this.out = c.createGain(); this.out.gain.value = this.mute ? 0 : 0.9;
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; const soft = c.createWaveShaper(), trim = c.createGain(); trim.gain.value = 0.46; soft.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 1; return Math.tanh(x * 1.25) / Math.tanh(1.25) * 0.92; }); lim.attack.value = 0.003; lim.release.value = 0.16;
      this.fx = c.createGain(); this.mus = c.createGain(); this.mus.gain.value = 0.62;
      this.fx.connect(lim); this.mus.connect(lim); lim.connect(trim).connect(soft).connect(this.out).connect(c.destination);
      this.next = c.currentTime + 0.08; this.step = 0;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  setMute(m) { this.mute = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02); }

  hit(buf, gain = 0.5, rate = 1, at = 0, bus = this.fx, pan = 0) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p).connect(bus); } else g.connect(bus);
    s.start(at || c.currentTime);
  }

  osc(type, a, b, long, gain, at = 0, bus = this.fx, cut = 0) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = at || c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * 0.3, t + long); o.connect(f).connect(g); } else o.connect(g);
    g.connect(bus); o.start(t); o.stop(t + long + 0.02);
  }

  tick() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.14) { this.beat(this.step++, this.next); this.next += 60 / 132 / 4 * (this.step % 2 ? 1.08 : 0.92); }
  }

  beat(n, t) {
    const s = n % 16, bar = (n >> 4) % 8, L = this.level, B = this.b, M = this.mus, root = [0, 0, -2, -1, 0, 0, 2, -1][bar], r = note(root, 55);
    if (L === 0) { if ([0, 6, 10].includes(s)) this.hit(B.p[5 + ((n * 7 + bar * 3) % 9)], 0.3, 1, t, M, Math.sin(n) * 0.5); if (s === 0 && !(bar % 2)) this.hit(B.buk, 0.4, 0.8, t, M); return; }
    if ([0, 6, 8, 11].includes(s) || (L > 1 && s === 14)) this.hit(B.buk, s % 8 ? 0.42 : 0.72, 1, t, M);
    if ([2, 4, 7, 10, 12, 13, 15].includes(s)) this.hit(B.tak, s % 4 ? 0.13 : 0.34, s % 4 ? 1.3 : 1, t, M, s % 4 ? 0.35 : -0.15);
    if (s % 2 === 0 || L > 1) this.osc('sawtooth', r * (s % 8 === 6 ? 2 : 1), r * (s % 8 === 6 ? 2 : 1) * 0.998, 0.12, s % 4 ? 0.17 : 0.25, t, M, 420 + L * 330);
    const riff = [[0, 4], [3, 5], [4, 7], [6, 6], [8, 9], [10, 7], [12, 5], [14, 6]].find((q) => q[0] === s);
    if (riff) this.hit(B.p[Math.max(0, Math.min(19, 3 + riff[1] + root + (bar % 4 === 3 ? 2 : 0)))], 0.42, 1, t, M, s % 4 ? 0.3 : -0.3);
    if (L > 1 && s % 4 === 2) this.hit(B.kk, 0.12, 1 + (s === 14 ? 0.12 : 0), t, M, 0.4);
    if (L > 1 && [0, 3, 6, 12].includes(s)) this.osc('square', note([5, 7, 8, 6][bar % 4] + (s === 12 ? 1 : 0), 220), note([5, 7, 8, 6][bar % 4], 220), 0.2, 0.05, t, M, 2400);
    if (L > 2 && s % 2) this.hit(B.kk, 0.09, 1.5, t, M, -0.4);
    if (s === 0 && bar === 0) this.hit(B.gong, 0.34, 1, t, M);
  }

  duck(v, long) { if (!this.mus) return; const g = this.mus.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0.62 * v, t); g.linearRampToValueAtTime(0.62, t + long); }

  event(e) {
    const B = this.b;
    if (!this.ctx || !B) return;
    const pan = (e.x || 0) / 12;
    if (e.type === 'lock') { this.hit(B.p[8 + e.n], 0.5 + e.n * 0.02); this.osc('square', 1500 + e.n * 160, 1500 + e.n * 160, 0.03, 0.05); if (e.full) { this.hit(B.chime, 0.4); this.hit(B.chime, 0.3, 1.5, this.ctx.currentTime + 0.05); } }
    if (e.type === 'launch') { this.hit(B.whoosh, 0.42, 1 + e.k * 0.09); this.osc('sine', 500 + e.k * 90, 1500 + e.k * 120, 0.09, 0.09); }
    if (e.type === 'hit') { this.hit(B.crack, 0.42, 1 + e.k * 0.05, 0, this.fx, pan); this.hit(B.buk, 0.5, 1.15 + e.k * 0.07, 0, this.fx, pan); this.hit(B.p[10 + Math.min(9, e.k)], 0.42, 1, 0, this.fx, pan); if (e.last && e.n >= 5) { this.hit(B.deep, e.nine ? 1 : 0.6); this.hit(B.gong, e.nine ? 0.6 : 0.25, e.nine ? 1 : 1.5); if (e.nine) this.duck(0.15, 0.9); } }
    if (e.type === 'burst') { this.hit(B.rise, 0.4, 1.5); this.hit(B.chime, 0.35, 0.75); }
    if (e.type === 'hurt') { this.hit(B.deep, 0.95, 0.8); this.hit(B.kk, 0.4, 0.45); this.osc('sawtooth', 320, 70, 0.4, 0.16); this.duck(0.2, 1.1); }
    if (e.type === 'graze') { this.hit(B.crack, 0.24, 2.1); this.osc('sine', 2300, 3100, 0.06, 0.05); }
    if (e.type === 'burn') this.hit(B.crack, 0.4, 0.8, 0, this.fx, pan);
    if (e.type === 'offer') this.hit(B.gong, 0.3, 2);
    if (e.type === 'gift' || e.type === 'tail') [0, 2, 4].forEach((k) => this.hit(B.p[12 + k], 0.4, 1, this.ctx.currentTime + k * 0.035));
    if (e.type === 'told') this.osc('square', 760, 1100, 0.14, 0.07);
    if (e.type === 'boss') { this.hit(B.gong, 0.8, 0.6); this.hit(B.deep, 0.8, 0.7); }
    if (e.type === 'warn') { this.hit(B.rise, 0.6); this.osc('sawtooth', 90, 260, 1.1, 0.14, 0, this.fx, 900); }
    if (e.type === 'rush') this.hit(B.whoosh, 0.8, 0.5);
    if (e.type === 'fell') { [1, 0.75, 0.5].forEach((k, i) => this.hit(B.gong, 0.7, k, this.ctx.currentTime + i * 0.22)); this.duck(0.05, 3); }
    if (e.type === 'over') { [9, 7, 5, 3].forEach((k, i) => this.hit(B.p[k], 0.55, 1, this.ctx.currentTime + 0.25 + i * 0.17)); this.duck(0.05, 2.5); }
    if (e.type === 'clear') [8, 10, 11, 13, 15, 18].forEach((k, i) => this.hit(B.p[k], 0.5, 1, this.ctx.currentTime + i * 0.09));
  }
}
