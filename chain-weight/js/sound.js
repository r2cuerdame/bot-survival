const Ctx = window.AudioContext || window.webkitAudioContext
let ac, bus, noise, air, airF, airG, n = 0
export const wake = () => {
  if (!Ctx) return
  if (!ac) {
    ac = new Ctx(); const c = ac.createDynamicsCompressor(), o = ac.createGain(); c.threshold.value = -12; c.ratio.value = 8; o.gain.value = .85; bus = ac.createGain(); bus.connect(c); c.connect(o); o.connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    air = ac.createBufferSource(); air.buffer = noise; air.loop = true; airF = ac.createBiquadFilter(); airF.type = 'bandpass'; airF.Q.value = 1.4; airG = ac.createGain(); airG.gain.value = 0; air.connect(airF); airF.connect(airG); airG.connect(bus); air.start()
  }
  if (ac.state !== 'running') Promise.resolve(ac.resume()).catch(() => {})
}
const ok = () => ac && ac.state === 'running' && n < 60
const env = (g, t, v, len, a = .002) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + len) }
const tone = (f, z, len, v, type = 'sine', w = 0) => { if (!ok()) return; const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, z), t + len); env(g, t, v, len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + .02); n++; o.onended = () => { n--; g.disconnect() } }
const hiss = (f, z, len, v, q = .8, w = 0, type = 'bandpass') => { if (!ok()) return; const t = ac.currentTime + w, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, z), t + len); env(g, t, v, len); s.connect(b); b.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + len + .02); n++; s.onended = () => { n--; g.disconnect() } }
const iron = (f, len, v, w = 0) => [1, 1.47, 2.09, 2.56, 3.91, 5.23].forEach((k, i) => tone(f * k * (1 + Math.random() * .01), f * k * .992, len / (1 + i * .45), v / (1 + i * .55), 'sine', w))
export const spin = (heat, pan) => { if (!ac || ac.state !== 'running') return; const t = ac.currentTime; airF.frequency.setTargetAtTime(180 + heat * 900 + Math.max(0, pan) * 260 * heat, t, .03); airG.gain.setTargetAtTime(heat * heat * (.2 + .22 * Math.max(0, pan)), t, .03) }
export const fx = {
  tink: () => { iron(900, .14, .07); hiss(5200, 3000, .04, .16, 2) },
  armor: p => { tone(150 - p * 30, 34, .26 + p * .2, .5 + p * .5); hiss(2600, 260, .16 + p * .12, .4 + p * .4, .5); iron(250 + Math.random() * 60, .5 + p * .6, .12 + p * .16); for (let i = 0; i < 3 + p * 7; i++) iron(1300 + Math.random() * 1900, .09, .025, .12 + Math.random() * .5) },
  bare: () => { hiss(1200, 90, .8, .7, .4); iron(150, 1.6, .24); tone(74, 40, 1.1, .5, 'sawtooth') },
  core: () => { tone(190, 24, .7, 1.1); hiss(900, 60, .7, .9, .4); hiss(7000, 1200, .3, .5, .7); tone(98, 52, 1.2, .42, 'sawtooth', .08); tone(103, 49, 1.2, .35, 'sawtooth', .08) },
  block: () => { iron(330, .6, .22); hiss(4200, 900, .08, .4, 1) },
  fist: p => { tone(120, 30, .4, .8); hiss(1700, 160, .3, .7, .5); iron(210, .5, .14) },
  parry: () => { iron(520, 1.7, .32); hiss(8200, 2600, .18, .7, .8); tone(88, 30, .7, .8) },
  raise: () => { tone(46, 82, .7, .4, 'sawtooth'); hiss(260, 700, .6, .22, 1) }, wind: () => { tone(82, 50, .7, .4, 'sawtooth'); iron(120, .7, .08) }, swing: () => hiss(300, 1500, .36, .9, .9),
  slam: () => { tone(110, 22, .8, 1.2); hiss(700, 50, .8, 1, .3); for (let i = 0; i < 7; i++) hiss(900 + Math.random() * 1400, 300, .06, .2, 1.5, .1 + Math.random() * .5) },
  hurt: () => { tone(240, 40, .35, .7, 'square'); hiss(1500, 120, .35, .8, .5) }, kneel: () => { tone(60, 24, 1.3, .9); iron(110, 1.8, .2); hiss(400, 60, 1, .7, .4) }, rise: () => tone(50, 90, .9, .5, 'sawtooth'),
  final: () => { iron(196, 3, .34); tone(200, 20, 1.6, 1.2); hiss(9000, 200, .9, 1, .4); tone(60, 18, 2.4, 1, 'sine', .9); hiss(1600, 40, 2.2, 1, .3, .9); for (let i = 0; i < 26; i++) iron(700 + Math.random() * 2400, .12, .03, 1.2 + Math.random() * 1.7) }, fall: () => { tone(120, 30, 1.4, .7, 'sawtooth'); iron(98, 2.2, .14, .1) },
  drum: h => { tone(h ? 118 : 74, h ? 58 : 34, h ? .22 : .42, h ? .26 : .42); hiss(h ? 900 : 240, 90, .09, .12) }
}
