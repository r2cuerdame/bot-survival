const Ctx = window.AudioContext || window.webkitAudioContext
let ac, out, noise, water, on = true
export const wake = () => {
  if (!Ctx) return
  if (!ac) {
    ac = new Ctx(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); water = ac.createGain(); water.gain.value = 0
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .6; s.connect(f).connect(water).connect(out); s.start()
  }
  if (ac.state !== 'running') ac.resume().catch(() => {})
}
export const setOn = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .02) }
export const setWater = v => { if (water) water.gain.setTargetAtTime(v * .22, ac.currentTime, .08) }
export const tone = (f0, f1 = f0, len = .15, vol = .3, type = 'sine', wait = 0) => {
  if (!ac || ac.state !== 'running') return
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len + .05)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .08)
}
export const pick = () => { tone(260, 780, .09, .35); tone(1300, 1700, .04, .08, 'triangle', .06) }
export const plop = () => { tone(520, 150, .13, .4); tone(90, 60, .1, .3) }
export const boing = () => tone(180, 330, .16, .18, 'triangle')
export const flute = (f, wait = 0, len = .22) => { tone(f, f * 1.003, len, .22, 'triangle', wait); tone(f * 2, f * 2, len * .7, .04, 'sine', wait) }
export const win = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .16, .2, 'triangle', i * .09))
