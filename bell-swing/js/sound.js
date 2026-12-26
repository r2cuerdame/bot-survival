const SR = 44100, TAU = Math.PI * 2;
const make = (s, f) => { const b = new AudioBuffer({ length: SR * s | 0, sampleRate: SR, numberOfChannels: 1 }); f(b.getChannelData(0)); return b; };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823 - 1;
const PART = [[0.5, 0.5, 0.6], [1, 1, 1], [1.183, 0.7, 1.3], [1.506, 0.45, 1.6], [2, 0.7, 1.7], [2.514, 0.35, 2.6], [2.662, 0.25, 3], [3.011, 0.3, 3.6], [4.166, 0.2, 5], [5.433, 0.13, 7.5]];
const bell = (hz, long, k, beat = 0) => make(long, (d) => { let n = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; let v = 0; for (const [p, a, q] of PART) v += Math.sin(TAU * hz * p * t) * a * Math.exp(-t * k * q) * (beat ? 1 + 0.35 * Math.sin(TAU * beat * p * t) : 1); n += (rnd() - n) * 0.5; d[i] = Math.tanh((v * 0.32 + n * Math.exp(-t * 130) * 0.7) * Math.min(1, i / 40)) * Math.min(1, (d.length - i) / 2500); } });
const thump = (a, b, long, k, noise) => make(long, (d) => { let ph = 0, n = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph += (b + (a - b) * Math.exp(-t * 34)) / SR * TAU; n += (rnd() - n) * 0.4; d[i] = Math.tanh((Math.sin(ph) * 1.4 + n * noise * Math.exp(-t * 45)) * Math.exp(-t * k)); } });
const noise = (long, k, lo, hi, up) => make(long, (d) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, q = i / d.length, c = up ? lo + (hi - lo) * q : hi - (hi - lo) * Math.sqrt(q); a += (rnd() - a) * c; b += (a - b) * 0.05; d[i] = (a - b) * (up ? q * q : Math.exp(-t * k)) * Math.min(1, i / 60) * 1.8; } });
const saw = (hz, long, k, cut) => make(long, (d) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, p = t * hz % 1 * 2 - 1, q = t * hz * 1.006 % 1 * 2 - 1, c = cut * (0.25 + 0.75 * Math.exp(-t * k * 1.6)); a += ((p + q) * 0.5 - a) * c; b += (a - b) * c; d[i] = Math.tanh(b * 1.8) * Math.exp(-t * k) * Math.min(1, i / 30) * Math.min(1, (d.length - i) / 800); } });
const SC = [0, 3, 5, 7, 10], semi = (n) => Math.floor(n / 5) * 12 + SC[(n % 5 + 5) % 5];
const BASS = ['0...0.0.0...3.0.', '0...0.0.5...3.2.', '3...3.3.3...5.3.', '2...2.2.4...3.2.'];
const LEAD = ['5.7.8.7.5...3.5.', '7.8.10.8.7...5.7.', '8.10.11.10.8.7.5.7.', '10...8...7.8.7.5.'].map((s) => s.match(/\d+|\./g).slice(0, 16));

export class Sound {
  constructor() { this.muted = false; this.on = false; this.heat = 0; this.act = 0; this.boss = false; this.last = {}; }
  recipes() { return { bell: () => bell(220, 1.7, 2.1), big: () => bell(82, 4.6, 0.62, 0.8), ting: () => bell(660, 0.8, 5), clang: () => bell(415, 0.5, 9), dull: () => thump(150, 90, 0.18, 24, 0.6), body: () => thump(210, 62, 0.28, 13, 1.1), boom: () => thump(170, 36, 1, 4.5, 2), crack: () => noise(0.32, 13, 0.1, 0.9), pop: () => noise(0.12, 38, 0.3, 0.9), whoosh: () => noise(0.4, 7, 0.05, 0.4), rise: () => noise(0.45, 0, 0.05, 0.6, true), kick: () => thump(165, 46, 0.34, 11, 0.7), snare: () => noise(0.2, 21, 0.35, 0.95), hat: () => noise(0.06, 75, 0.8, 1), tom: () => thump(230, 105, 0.3, 12, 0.5), bass: () => saw(55, 0.3, 7, 0.17), lead: () => saw(220, 0.34, 6, 0.4), ouch: () => saw(140, 0.4, 7, 0.3) }; }
  load() { this.b ||= {}; for (const [k, f] of Object.entries(this.recipes())) this.b[k] ||= f(); }
  preload() { if (!window.AudioBuffer) return; this.b ||= {}; const l = Object.entries(this.recipes()), go = () => { const n = l.shift(); if (!n) return; try { this.b[n[0]] ||= n[1](); } catch { return; } setTimeout(go, 30); }; setTimeout(go, 60); }
  unlock() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    if (!this.c) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      const c = this.c = new A({ latencyHint: 'interactive' }); this.load();
      this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1;
      const sh = c.createWaveShaper(); sh.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2.2) * 0.86); const pre = c.createGain(); pre.gain.value = 0.4;
      this.fx = c.createGain(); this.duck = c.createGain(); this.mus = c.createGain(); this.mus.gain.value = 0.5; this.cut = c.createBiquadFilter(); this.cut.type = 'lowpass'; this.cut.frequency.value = 15000;
      this.mus.connect(this.cut).connect(this.duck).connect(pre); this.fx.connect(pre); pre.connect(sh).connect(this.out).connect(c.destination);
      const w = this.wind = c.createBufferSource(), wn = make(2, (d) => { let a = 0; for (let i = 0; i < d.length; i++) { a += (rnd() - a) * 0.3; d[i] = a; } }); w.buffer = wn; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = 2.2; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.fx); w.start();
      this.next = c.currentTime + 0.1; this.i = 0;
    }
    if (this.c.state !== 'running') this.c.resume().catch(() => {});
  }
  setMute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.c.currentTime, 0.02); }
  play(k, g = 0.5, rate = 1, x = 0, at = 0, bus = this.fx) {
    const c = this.c; if (!c || c.state !== 'running') return;
    const s = c.createBufferSource(), v = c.createGain(); s.buffer = this.b[k]; s.playbackRate.value = rate; v.gain.value = g; s.connect(v);
    if (x && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, x / 6)); v.connect(p).connect(bus); } else v.connect(bus);
    s.start(at || c.currentTime);
  }
  once(k, gap) { const t = this.c?.currentTime || 0; if (t - (this.last[k] ?? -9) < gap) return false; this.last[k] = t; return true; }
  swing(v, act) { if (!this.c) return; const t = this.c.currentTime, q = Math.max(0, Math.min(1, (v - 5) / 17)); this.wg.gain.setTargetAtTime(act ? q * q * 0.55 : 0, t, 0.03); this.wf.frequency.setTargetAtTime(260 + q * 1250, t, 0.03); }
  hush(s) { if (!this.c) return; const t = this.c.currentTime; this.cut.frequency.cancelScheduledValues(t); this.cut.frequency.setTargetAtTime(500, t, 0.02); this.cut.frequency.setTargetAtTime(15000, t + s, 0.12); }
  dip(a = 0.35, s = 0.5) { if (!this.c) return; const g = this.duck.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(a, t, 0.01); g.setTargetAtTime(1, t + s * 0.4, s * 0.4); }
  event(e) {
    if (!this.c) return; const x = e.x || 0;
    if (e.k === 'strike' && this.once('st', 0.035)) { if (e.tier < 2) this.play('dull', 0.5, 1, x); else this.play('body', 0.5 + e.tier * 0.12, 1.05 - e.tier * 0.06, x); }
    if (e.k === 'kill' && this.once('k', 0.028)) { const n = Math.min(e.chain - 1, 17); this.play('bell', 0.3 + Math.min(0.24, n * 0.016), 2 ** (semi(n) / 12) * 0.75, x); this.play('pop', 0.42, 0.9 + Math.random() * 0.3, x); }
    if (e.k === 'knock' && this.once('kn', 0.04)) this.play('dull', 0.42, 1.5, x);
    if (e.k === 'clang') { this.play('clang', 0.55, 1, x); this.play('clang', 0.3, 1.51, x); }
    if (e.k === 'bosshit') e.block ? this.play('clang', 0.5, 0.8, x) : (this.play('body', 0.9, 0.7, x), this.play('bell', 0.5, 0.56, x));
    if (e.k === 'throw') { this.play('whoosh', 0.9, 1.1, x); this.play('ting', 0.16, 0.75, x); }
    if (e.k === 'recall') this.play('rise', 0.55, 1.5, x);
    if (e.k === 'catch') { this.play('dull', 0.6, 0.8, x); this.play('ting', 0.3, 1, x); }
    if (e.k === 'land') { this.play('body', 0.55, 0.65, x); this.play('bell', 0.16, 0.5, x); }
    if (e.k === 'wall') this.play('bell', 0.2, 0.63, x);
    if (e.k === 'smash' && this.once('sm', 0.05)) { this.play('crack', 0.6, 0.8 + Math.random() * 0.4, x); this.play('body', 0.4, 1.2, x); }
    if (e.k === 'blast') { this.play('boom', 1, 1, x); this.play('crack', 0.8, 0.6, x); this.dip(0.4, 0.4); }
    if (e.k === 'toll') { this.play('big', e.big ? 1.1 : 0.8, e.big ? 0.84 : 1); this.dip(0.3, e.big ? 1.4 : 0.7); }
    if (e.k === 'slam' || e.k === 'crash') { this.play('boom', e.boss || e.k === 'slam' ? 0.85 : 0.5, 1.2, x); this.play('crack', 0.35, 0.5, x); }
    if (e.k === 'counter') { this.play('big', 0.7, 1.5, x); this.play('boom', 0.8, 1, x); }
    if (e.k === 'echo') this.play('bell', 0.26, 0.375, x);
    if (e.k === 'hop') this.play('ting', 0.26, 1.2, x);
    if (e.k === 'freeze') { this.play('ting', 0.36, 1.8, x); this.play('ting', 0.25, 2.4, x); }
    if (e.k === 'open') this.play('clang', 0.45, 0.6, x);
    if (e.k === 'latch') this.play('dull', 0.7, 0.5, x);
    if (e.k === 'aim' || e.k === 'mark') if (this.once('aim', 0.12)) { this.play('lead', 0.3, 2, x); this.play('lead', 0.3, 2, x, this.c.currentTime + 0.12); }
    if (e.k === 'wind') this.play('ting', 0.14, 2, x);
    if (e.k === 'shot') this.play('whoosh', 0.4, 1.7, x);
    if (e.k === 'bat') this.play('ting', 0.42, 1.5, x);
    if (e.k === 'ouch') { this.play('ouch', 0.8); this.play('body', 0.8, 0.8); this.hush(0.5); }
    if (e.k === 'soup' || e.k === 'gift') [0, 2, 4, 7].forEach((n, i) => this.play('ting', 0.3, 2 ** (semi(n) / 12) * 0.75, 0, this.c.currentTime + i * 0.07));
    if (e.k === 'boss' || e.k === 'roar') { this.play('boom', 1, 0.6); this.play('ouch', 0.6, 0.5); this.dip(0.3, 0.9); }
    if (e.k === 'bossdown' || e.k === 'won') { this.play('boom', 1.1, 0.7); this.play('crack', 0.9, 0.4); this.dip(0.15, 2); }
    if (e.k === 'won') { this.play('big', 1.2, 0.75); this.play('big', 0.7, 1.125, 0, this.c.currentTime + 0.05); }
    if (e.k === 'over') { this.play('big', 0.8, 0.6); this.hush(2.5); }
    if (e.k === 'fire') { this.play('crack', 0.35, 0.7 + Math.random() * 0.5); }
  }
  tick(level) {
    const c = this.c; if (!c || c.state !== 'running') return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    const bpm = this.boss ? 152 : 138 + this.act * 5, st = 15 / bpm;
    while (this.next < c.currentTime + 0.16) {
      const t = this.next, i = this.i % 16, bar = (this.i >> 4) % 4, up = [0, 2, -2][this.act] || 0, m = this.mus, sh = 2 ** (up / 12), l = this.boss ? 4 : level;
      if (this.on) {
        if (i % 4 === 0 || l > 2 && i === 14) this.play('kick', 0.95, 1, 0, t, m);
        if (l > 0 && (i === 4 || i === 12)) this.play('snare', 0.55, 1, 0, t, m);
        if (l > 0 && i % 2 === 0 || l > 2) this.play('hat', i % 4 === 2 ? 0.36 : 0.17, 1, 0, t, m);
        if ([3, 6, 11].includes(i) || bar === 3 && i > 12) this.play('tom', 0.36, bar % 2 ? 1 : 1.25, 0, t, m);
        const b = BASS[bar][i]; if (b !== '.') this.play('bass', 0.62, 2 ** (semi(+b) / 12) * sh, 0, t, m);
        const n = LEAD[bar][i]; if (l > 1 && n !== '.') { this.play('lead', 0.27, 2 ** (semi(+n - (this.boss ? 5 : 0)) / 12) * sh, 0, t, m); this.play('lead', 0.1, 2 ** (semi(+n) / 12) * sh * 2, 2, t + st * 3, m); }
        if (l > 1 && i === 0 && bar === 0) this.play('ting', 0.2, sh * 0.667, 0, t, m);
      } else if (i === 0 && bar % 2 === 0) this.play('bell', 0.24, 0.5, 0, t, m);
      this.i++; this.next += st;
    }
  }
}
