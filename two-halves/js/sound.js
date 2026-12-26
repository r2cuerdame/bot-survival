const Ctx = window.AudioContext || window.webkitAudioContext
let ac, out, main, music, noise, on = true, beat = 0, busy = 0
export const wake = () => {
  if (!Ctx) return
  if (!ac) { ac = new Ctx(); main = ac.createDynamicsCompressor(); main.threshold.value = -14; main.ratio.value = 7; out = ac.createGain(); out.gain.value = on ? .8 : 0; main.connect(out); out.connect(ac.destination); music = ac.createGain(); music.gain.value = .5; music.connect(main); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  if (ac.state !== 'running') Promise.resolve(ac.resume()).catch(() => {})
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .02) }
const live = () => ac && ac.state === 'running' && on
const env = (g, t, vol, len, att = .003) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0006, t + len) }
const tone = (f, z, len, vol, type = 'sine', wait = 0, to = main) => { if (!live() || busy > 46) return; const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (z !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, z), t + len); env(g, t, vol, len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .02); busy++; o.onended = () => { busy--; g.disconnect() } }
const hiss = (f, z, len, vol, q = 1, wait = 0, to = main, type = 'bandpass') => { if (!live() || busy > 46) return; const t = ac.currentTime + wait, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, z), t + len); env(g, t, vol, len); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * .4); s.stop(t + len + .02); busy++; s.onended = () => { busy--; g.disconnect() } }
const last = {}, gate = (k, ms) => { const t = performance.now(); if (t - (last[k] || 0) < ms) return false; last[k] = t; return true }
const SCALE = [0, 3, 5, 7, 10], note = n => 146.8 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12)
const metal = (f, len, vol, wait = 0) => [1, 2.76, 5.4, 8.1].forEach((k, i) => tone(f * k, f * k * .995, len / (1 + i * .5), vol / (1 + i * .8), 'sine', wait))
export const fx = {
  swish: v => { if (gate('swish', 110)) hiss(1400, 5200, .13, .1 + v * .12, 1.6) },
  cut: (n, half) => { if (!gate('cut', 24)) return; hiss(7600, 2200, .1, .5, .9); metal(880 * (1 + Math.min(n, 5) * .12), .34, .16); hiss(900, 240, .16, .34, .8, .03); if (half) { tone(note(14), note(14), .3, .16, 'triangle', .06); tone(note(16), note(16), .4, .16, 'triangle', .12) } },
  hit: (chain, iron) => { if (!gate('hit', 28)) return; tone(190, 42, .26, .6); hiss(2400, 300, .2, .5, .6); if (iron) metal(420, .5, .2); const f = note(6 + Math.min(chain, 9)); tone(f, f, .22, .17, 'triangle', .02); if (chain > 2) tone(f * 1.5, f * 1.5, .26, .12, 'triangle', .06) },
  clang: () => { metal(1240, .5, .26); hiss(6000, 3000, .06, .3, 2) }, thud: () => { if (gate('thud', 60)) { tone(120, 60, .12, .3); hiss(700, 200, .1, .2) } },
  plate: left => { metal(300, .9, .3); tone(150, 32, .5, .7); hiss(3000, 200, .4, .5, .5); const f = note(7 + Math.max(0, 7 - left)); tone(f, f, .5, .18, 'sawtooth', .03) },
  boom: () => { tone(130, 26, .8, .9); hiss(1600, 80, .7, .7, .4) }, hurt: () => { tone(200, 30, .7, .8, 'sawtooth'); hiss(500, 70, .7, .7, .5); metal(196, 1.4, .16, .05) },
  full: () => [9, 11, 13, 15].forEach((k, i) => tone(note(k), note(k), .4, .14, 'triangle', i * .06)), land: () => { tone(90, 34, .3, .4) },
  sever: () => { hiss(9000, 1200, .34, .8, .7); metal(1760, 1.4, .24); tone(70, 24, 1.3, .9, 'sine', .46); hiss(2600, 90, 1, .7, .4, .46) },
  bare: () => { metal(660, 1.3, .2); tone(60, 60, .9, .4) }, pick: () => { hiss(7600, 2000, .16, .5); metal(990, .6, .2); tone(note(10), note(10), .5, .16, 'triangle', .06) },
  over: () => [10, 7, 5, 2].forEach((k, i) => tone(note(k), note(k) * .97, .8, .18, 'triangle', i * .2)), win: () => [5, 7, 9, 10, 12, 14, 15].forEach((k, i) => tone(note(k), note(k), 1, .15, 'triangle', i * .11)), bounce: () => tone(420, 700, .1, .2, 'triangle')
}
const RIFF = [0, -1, 3, -1, 2, -1, 3, 4, 0, -1, 5, 4, -1, 3, 2, -1], LOW = [73.4, 73.4, 87.3, 65.4]
export const tick = (clock, mood) => {
  if (!live()) return; const at = clock * 8.8; if (beat < at - 2 || beat > at + 6) beat = Math.ceil(at)
  while (beat < at + 1.4) {
    const i = beat++, w = Math.max(0, (i - at) / 8.8), s = i % 16, bar = Math.floor(i / 16) % 4, hard = mood.boss || mood.act > 0; if (mood.calm) { if (s % 8 === 0) tone(LOW[bar] * 2, LOW[bar] * 2, 1.1, .12, 'triangle', w, music); continue }
    if (s % 8 === 0 || s === 6 || (hard && s === 11)) { tone(132, 44, .26, .8, 'sine', w, music); hiss(420, 120, .1, .3, .7, w, music) } if (s === 4 || s === 12) { tone(260, 150, .1, .3, 'triangle', w, music); hiss(1900, 1100, .09, .3, .8, w, music) } if (mood.boss ? s % 2 : s % 4 === 2) hiss(8800, 8000, .03, .16, 1, w, music, 'highpass')
    if (s % 4 === 0 || (hard && s % 4 === 3)) tone(LOW[bar], LOW[bar], .2, .34, 'sawtooth', w, music); const n = RIFF[(s + bar * (mood.boss ? 5 : 0)) % 16]; if (n >= 0 && (bar % 2 || hard)) { const f = note(5 + n); tone(f, f * .995, .2, mood.boss ? .16 : .11, mood.boss ? 'square' : 'triangle', w, music) }
  }
}
