const Ctx = window.AudioContext || window.webkitAudioContext
let ac, out, hiss, on = true
export const wake = () => {
  if (!Ctx) return
  if (!ac) {
    ac = new Ctx(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination)
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .8
    hiss = ac.createGain(); hiss.gain.value = 0; s.connect(f).connect(hiss).connect(out); s.start()
  }
  if (ac.state !== 'running') ac.resume().catch(() => {})
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .02) }
export const slide = v => { if (hiss) hiss.gain.setTargetAtTime(Math.min(.14, v / 4200), ac.currentTime, .04) }
const tone = (f0, f1, len, vol, type = 'sine', wait = 0) => {
  if (!ac || ac.state !== 'running') return
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len + .05)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .08)
}
export const push = p => tone(180 + p, 420 + p * 1.5, .1, .2, 'triangle')
export const bump = v => { tone(330 + Math.random() * 80, 170, .07, Math.min(.35, v / 700), 'triangle'); tone(900, 620, .06, Math.min(.12, v / 1800), 'square', .03) }
export const seat = p => { const f = 440 + p * 22; tone(f, f, .1, .2, 'triangle'); if (p >= 20) tone(f * 1.5, f * 1.5, .16, .2, 'triangle', .09) }
export const wobble = () => tone(620, 480, .08, .07, 'triangle')
export const fall = () => tone(900, 160, .5, .22, 'triangle')
export const splash = () => { tone(240, 60, .25, .4); if (hiss) { hiss.gain.cancelScheduledValues(ac.currentTime); hiss.gain.setValueAtTime(.5, ac.currentTime); hiss.gain.setTargetAtTime(0, ac.currentTime + .05, .16) } }
export const win = () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .16, .2, 'triangle', i * .09))
