const Ctx = window.AudioContext || window.webkitAudioContext
let ac, out, music, noise, on = true, cheerGain, nextBeat = 0, base = 0
export const wake = () => {
  if (!Ctx) return
  if (!ac) {
    ac = new Ctx(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; out = ac.createGain(); out.gain.value = on ? .75 : 0; lim.connect(out); out.connect(ac.destination)
    music = ac.createGain(); music.gain.value = .5; music.connect(lim); base = lim; noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .8; f2.type = 'lowpass'; f2.frequency.value = 2400; cheerGain = ac.createGain(); cheerGain.gain.value = 0; s.connect(f); f.connect(f2); f2.connect(cheerGain); cheerGain.connect(lim); s.start()
  }
  if (ac.state !== 'running') Promise.resolve(ac.resume()).catch(() => {})
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .75 : 0, ac.currentTime, .02) }
export const sleep = () => { if (cheerGain) cheerGain.gain.setTargetAtTime(0, ac.currentTime, .1) }
const live = () => ac && ac.state === 'running' && on
let count = 0
const tone = (f0, f1, len, vol, type = 'sine', wait = 0, to = base) => {
  if (!live() || (to === base && count > 40)) return
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .03); const own = to === base; if (own) count++; o.onended = () => { if (own) count--; g.disconnect() }
}
const hiss = (f0, f1, len, vol, q = 1, wait = 0, to = base, type = 'bandpass') => {
  if (!live() || (to === base && count > 40)) return
  const t = ac.currentTime + wait, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + len + .03); const own = to === base; if (own) count++; s.onended = () => { if (own) count--; g.disconnect() }
}
const hz = n => 440 * 2 ** ((n - 69) / 12), PENTA = [0, 3, 5, 7, 10], note = n => hz(62 + PENTA[n % 5] + 12 * Math.floor(n / 5))
const last = {}, gate = (k, ms) => { const t = performance.now(); if (t - (last[k] || 0) < ms) return false; last[k] = t; return true }
export const fx = {
  rise: () => { if (gate('rise', 90)) { tone(420, 1500, .85, .035, 'sine'); hiss(1400, 3600, .8, .03, 3) } },
  boom: () => { if (!gate('boom', 45)) return; tone(150, 38, .5, .5); hiss(900, 120, .55, .42, .6); for (let i = 0; i < 4; i++) hiss(5200, 3800, .05, .05, 2, .28 + Math.random() * .5) },
  crack: () => { if (gate('crack', 30)) hiss(4600, 2600, .09, .12, 1.4) },
  pop: () => { tone(220, 90, .14, .2, 'triangle'); hiss(1800, 700, .1, .14) },
  shoot: () => { if (gate('shoot', 110)) tone(190, 120, .1, .1, 'triangle') },
  graze: (g, close) => { if (gate('graze', 24)) { const n = note(Math.floor(g * 11)); tone(n, n, .13, close ? .17 : .1, 'triangle'); if (close) { tone(n * 2, n * 2, .1, .08); hiss(6000, 7600, .05, .08, 3) } } },
  bloom: () => { [0, 4, 7, 10, 12].forEach((k, i) => tone(note(5 + i), note(5 + i), .55, .13, 'triangle', i * .035)); tone(70, 210, .4, .4); hiss(500, 7000, .5, .22, .8) },
  eat: n => { if (gate('eat', 26)) { const f = note(4 + Math.min(n, 44) % 15); tone(f, f * 1.02, .1, .11, 'square'); hiss(3200, 5200, .04, .05) } },
  green: () => { tone(120, 44, .4, .42); hiss(1500, 300, .3, .3); [7, 9, 11].forEach((k, i) => tone(note(k), note(k), .3, .1, 'triangle', i * .05)) },
  end: () => tone(660, 220, .22, .1, 'triangle'),
  warn: () => { if (gate('warn', 160)) tone(980, 980, .05, .09, 'square') },
  ram: left => { tone(240, 34, .45, .62); hiss(2600, 160, .4, .5, .5); const f = note(6 + Math.max(0, 6 - left)); tone(f, f, .4, .16, 'sawtooth') },
  shut: () => { tone(900, 700, .12, .16, 'square'); hiss(3000, 1600, .08, .16, 2) },
  hurt: () => { tone(300, 46, .6, .4, 'sawtooth'); hiss(700, 90, .5, .4, .7) },
  crown: () => { [0, 2, 4, 5, 7, 9, 10].forEach((k, i) => tone(note(5 + k), note(5 + k), .7, .13, 'triangle', i * .07)); tone(110, 30, 1.1, .6); hiss(3000, 120, 1.2, .45, .4) },
  over: () => { [9, 7, 5, 2].forEach((k, i) => tone(note(k), note(k) * .98, .5, .14, 'triangle', i * .16)) },
  tap: () => tone(520, 780, .09, .14, 'triangle')
}
export const cheer = v => { if (cheerGain && ac) cheerGain.gain.setTargetAtTime(on ? v * .11 : 0, ac.currentTime, .18) }
const ROOT = [38, 34, 41, 36], ARP = [0, 7, 12, 15, 12, 7, 19, 15]
export const tick = (clock, speed, mood) => {
  if (!live()) return
  const at = clock * 4; if (nextBeat < at - 2 || nextBeat > at + 3) nextBeat = Math.ceil(at)
  while (nextBeat < at + .45 * Math.max(.3, speed)) {
    const i = nextBeat++, w = Math.max(0, (i - at) / 4 / Math.max(.3, speed)), s = i % 8, bar = Math.floor(i / 8) % 4, r = ROOT[bar], heavy = mood.boss || mood.act > 0
    if (s % 2 === 0) tone(118, 40, .17, .5, 'sine', w, music)
    if (s === 2 || s === 6) { hiss(1700, 900, .13, .26, .7, w, music); if (heavy) tone(210, 130, .09, .14, 'triangle', w, music) }
    hiss(8200, 7200, .035, s % 2 ? .13 : .06, 1, w, music, 'highpass')
    if (s !== 3) tone(hz(r), hz(r), .2, .3, 'sawtooth', w, music); if (mood.boss && s % 2) tone(hz(r + 12), hz(r + 12), .09, .14, 'square', w, music)
    if (mood.hot || heavy || Math.floor(i / 32) % 2) tone(hz(r + 24 + ARP[s]), hz(r + 24 + ARP[s]), .14, mood.hot ? .14 : .075, mood.hot ? 'square' : 'triangle', w, music)
    if (s === 0) [0, 7, 15].forEach(k => tone(hz(r + 24 + k), hz(r + 24 + k), 1.5, .045, 'triangle', w, music))
  }
}
