const Ctx = window.AudioContext || window.webkitAudioContext
let ac, out, noise, on = true
export const wake = () => {
  if (!Ctx) return
  if (!ac) { ac = new Ctx(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  if (ac.state !== 'running') ac.resume().catch(() => {})
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .02) }
const live = () => ac && ac.state === 'running'
const tone = (f0, f1, len, vol, type = 'sine', wait = 0) => {
  if (!live()) return
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len + .05)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .08)
}
const hiss = (f, len, vol) => { if (!live()) return; const t = ac.currentTime, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = 'bandpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(q).connect(g).connect(out); s.start(t); s.stop(t + len) }
const scale = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760]
export const ring = n => { tone(120, 46, .22, Math.min(.6, .3 + n * .03)); hiss(1800, .3, .3); for (let i = 0; i < Math.min(n, 12); i++) tone(scale[i], scale[i], .16, .16, 'triangle', .04 + i * .045) }
export const omen = () => tone(300, 210, .3, .06)
export const step = () => hiss(700, .04, .03)
export const caught = () => { tone(520, 70, .5, .3, 'sawtooth'); hiss(400, .35, .4) }
export const dawn = () => { [[640, 900, .14, 0], [900, 880, .16, .2], [880, 1080, .3, .4], [1080, 560, .5, .74]].forEach(([a, b, l, w]) => tone(a, b, l, .16, 'sawtooth', w)) }
