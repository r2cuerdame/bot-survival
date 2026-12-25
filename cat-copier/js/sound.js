const Ctx = window.AudioContext || window.webkitAudioContext
let ac, out, hum, motor, on = true
export const wake = () => {
  if (!Ctx) return
  if (!ac) {
    ac = new Ctx(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination)
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), l = ac.createBiquadFilter(); hum = ac.createGain(); hum.gain.value = 0; motor = ac.createOscillator()
    s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.4; l.type = 'lowpass'; l.frequency.value = 420; motor.type = 'sawtooth'; motor.frequency.value = 80
    const n = ac.createGain(); n.gain.value = .3; s.connect(f).connect(n).connect(hum); motor.connect(l).connect(hum); hum.connect(out); s.start(); motor.start()
  }
  if (ac.state !== 'running') ac.resume().catch(() => {})
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .02) }
export const scan = v => { if (!hum) return; const t = ac.currentTime; hum.gain.setTargetAtTime(v > 3 ? .16 : 0, t, .05); motor.frequency.setTargetAtTime(70 + Math.min(500, v) * .35, t, .06) }
const tone = (f0, f1, len, vol, type = 'sine', wait = 0) => {
  if (!ac || ac.state !== 'running') return
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len + .05)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .08)
}
export const bump = v => tone(240 + Math.random() * 60, 120, .07, Math.min(.35, v / 900))
export const go = () => { tone(1250, 1900, .07, .16, 'triangle'); tone(1500, 2200, .07, .14, 'triangle', .1) }
export const thaw = () => tone(700, 300, .09, .12, 'triangle')
export const fail = () => { tone(420, 190, .22, .22, 'triangle'); tone(300, 120, .25, .18, 'triangle', .16) }
export const win = () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .16, .2, 'triangle', i * .09)) }
export const paper = () => { tone(180, 520, .3, .1, 'sawtooth') }
