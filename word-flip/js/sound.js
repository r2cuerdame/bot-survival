let ctx, out, on = true
export function wake() {
  const A = window.AudioContext || window.webkitAudioContext
  if (!A) return
  if (!ctx) { ctx = new A(); out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ctx.destination) }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}
export function toggle() { on = !on; if (out) out.gain.value = on ? 0.5 : 0; return on }
function tone(type, from, to, len, vol = 0.3, at = 0) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02)
}
function hiss(freq, len, vol = 0.2, at = 0) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol
  s.connect(f).connect(g).connect(out); s.start(t)
}
export const sfx = {
  turn() { hiss(900, 0.22, 0.25); tone('triangle', 260, 520, 0.2, 0.18) },
  lift() { tone('triangle', 420, 640, 0.09, 0.2) },
  no() { tone('square', 170, 120, 0.12, 0.08); tone('square', 150, 105, 0.14, 0.08, 0.12) },
  walk() { hiss(1800, 0.03, 0.06) },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.35, 0.22, i * 0.11)) },
  곰() { tone('sawtooth', 95, 60, 0.45, 0.22) },
  문() { tone('triangle', 330, 392, 0.12, 0.22); tone('triangle', 494, 494, 0.3, 0.22, 0.12) },
  물() { tone('sine', 700, 300, 0.12, 0.25); tone('sine', 900, 420, 0.14, 0.22, 0.1) },
  강() { hiss(700, 0.6, 0.3) },
  불() { hiss(1500, 0.5, 0.35) },
  벽() { tone('sine', 110, 55, 0.2, 0.5); hiss(400, 0.12, 0.3) },
  북() { tone('sine', 150, 62, 0.45, 0.8); hiss(300, 0.05, 0.4) },
  별() { [1319, 1568, 2093].forEach((f, i) => tone('sine', f, f, 0.4, 0.14, i * 0.08)) },
  감() { tone('triangle', 300, 480, 0.08, 0.25); hiss(2500, 0.08, 0.2, 0.09) },
  공() { tone('sine', 220, 440, 0.12, 0.4); tone('sine', 220, 400, 0.1, 0.2, 0.2) },
  논() { tone('sine', 260, 120, 0.2, 0.3); hiss(500, 0.15, 0.2) },
  국() { hiss(1100, 0.35, 0.18); tone('sine', 380, 520, 0.2, 0.2) },
  굴() { tone('sine', 330, 220, 0.4, 0.25); tone('sine', 330, 220, 0.4, 0.1, 0.22) }
}
