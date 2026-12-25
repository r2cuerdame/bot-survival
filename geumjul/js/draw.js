import * as C from './core.js'
const TAU = Math.PI * 2
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c})`
let yard, key = ''
const paint = v => {
  const k = [v.w, v.h, v.dpr].join(); if (k === key) return; key = k
  yard = document.createElement('canvas'); yard.width = v.w * v.dpr; yard.height = v.h * v.dpr
  const c = yard.getContext('2d'), r = C.rng(7); c.setTransform(v.k * v.dpr, 0, 0, v.k * v.dpr, v.ox * v.dpr, v.oy * v.dpr)
  for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? '#ffffff0a' : '#0000001c'; c.beginPath(); c.ellipse(-60 + r() * 510, -60 + r() * 820, 5 + r() * 26, 2 + r() * 9, 0, 0, TAU); c.fill() }
  for (let i = 0; i < 46; i++) { const x = r() * 390, y = r() * 700; c.strokeStyle = '#7f94a83a'; c.lineWidth = 1.6; c.lineCap = 'round'; for (let j = -1; j < 2; j++) { c.beginPath(); c.moveTo(x + j * 2, y); c.lineTo(x + j * 5, y - 6); c.stroke() } }
  for (const [x, y, s] of [[28, 60, 1], [64, 42, .8], [356, 632, 1], [322, 662, .82], [368, 670, .7]]) {
    c.fillStyle = '#00000040'; c.beginPath(); c.ellipse(x + 5, y + 20 * s, 24 * s, 8 * s, 0, 0, TAU); c.fill()
    c.fillStyle = '#3f3040'; c.beginPath(); c.moveTo(x - 12 * s, y - 16 * s); c.bezierCurveTo(x - 28 * s, y - 2 * s, x - 20 * s, y + 20 * s, x - 11 * s, y + 22 * s); c.lineTo(x + 11 * s, y + 22 * s); c.bezierCurveTo(x + 20 * s, y + 20 * s, x + 28 * s, y - 2 * s, x + 12 * s, y - 16 * s); c.fill()
    c.fillStyle = '#5c4752'; c.beginPath(); c.ellipse(x, y - 16 * s, 16 * s, 6 * s, 0, 0, TAU); c.fill(); c.fillStyle = '#ffffff18'; c.beginPath(); c.ellipse(x - 10 * s, y + 1 * s, 3 * s, 10 * s, .25, 0, TAU); c.fill()
  }
}
const straw = (c, p, burn) => {
  if (p.length < 2) return
  const line = (w, s, dy = 0) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy)); c.stroke() }
  c.lineCap = c.lineJoin = 'round'
  line(7, '#00000050', 5); line(7, burn ? '#ff7a2c' : '#8a6426'); line(4.6, burn ? '#fff0a8' : '#e9c767')
  if (burn) return
  c.strokeStyle = '#8a6426'; c.lineWidth = 1.4; c.beginPath()
  for (let i = 1; i < p.length; i++) { const [x, y] = p[i], q = p[i - 1], a = Math.atan2(y - q[1], x - q[0]) + .9; c.moveTo(x - Math.cos(a) * 3, y - Math.sin(a) * 3); c.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3) }
  c.stroke()
}
const charms = (c, p, off, time) => p.forEach(([x, y], i) => {
  const n = i + off; if (n % 5) return; const s = Math.sin(time * 5 + n) * 1.6
  if (n % 15 === 5) { c.fillStyle = '#d8322a'; c.beginPath(); c.moveTo(x - 3, y + 2); c.quadraticCurveTo(x - 3, y + 11, x + 3 + s, y + 15); c.quadraticCurveTo(x + 4, y + 7, x + 3, y + 2); c.fill(); c.fillStyle = '#4d8a3c'; c.fillRect(x - 2, y, 4, 3) }
  else { c.fillStyle = '#fffdf4'; c.beginPath(); c.moveTo(x - 3.5, y + 1); c.lineTo(x + 3.5, y + 1); c.lineTo(x + 5 + s, y + 8); c.lineTo(x + 1 + s, y + 8); c.lineTo(x + 3 + s, y + 15); c.lineTo(x - 4 + s, y + 15); c.closePath(); c.fill() }
})
const ghost = (c, e, time, near, white) => {
  const a = Math.min(1, e.age / .3), s = a * (e.stun > 0 ? .9 : 1), f = time * 7 + e.id * 2.1
  c.save(); c.translate(e.x, e.y); c.fillStyle = '#00000045'; c.beginPath(); c.ellipse(0, 13, 10 * s, 3.5 * s, 0, 0, TAU); c.fill(); c.scale(s, s)
  const body = (r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(Math.sin(f) * 3, -r * 1.75); c.bezierCurveTo(r * .5, -r * 1.1, r * 1.15, -r * .5, r, r * .2); c.bezierCurveTo(r * .9, r * 1.15, -r * .9, r * 1.15, -r, r * .2); c.bezierCurveTo(-r * 1.15, -r * .5, -r * .3 + Math.sin(f + 1) * 2, -r * .9, Math.sin(f) * 3, -r * 1.75); c.fill() }
  body(13, white ? '#fff' : near ? '#ff8a5c' : '#2fb7c4'); body(9.5, white ? '#fff' : near ? '#ffd9a0' : '#b9fff2')
  const lx = e.vx * 2, ly = e.vy * 1.5; c.fillStyle = '#17203c'
  if (e.stun > 0) { c.strokeStyle = '#17203c'; c.lineWidth = 1.8; for (const q of [-4, 4]) { c.beginPath(); c.moveTo(q - 2, -2); c.lineTo(q + 2, 2); c.moveTo(q + 2, -2); c.lineTo(q - 2, 2); c.stroke() } }
  else { c.beginPath(); c.ellipse(-4 + lx, ly, 1.9, 2.8, 0, 0, TAU); c.ellipse(4 + lx, ly, 1.9, 2.8, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(lx, 5 + ly, near ? 2.6 : 1.5, near ? 2.4 : 1, 0, 0, TAU); c.fill() }
  c.restore()
}
const kid = (c, g, ui) => {
  const run = ui.moving ? Math.sin(ui.time * 17) : 0, fall = g.state === 'lost' ? Math.min(1, ui.sinceEnd * 5) : 0, side = g.fx < -.2 ? -1 : 1
  c.save(); c.translate(g.x, g.y); c.fillStyle = '#00000055'; c.beginPath(); c.ellipse(0, 12, 11, 4, 0, 0, TAU); c.fill(); c.scale(side, 1); c.rotate(fall * 1.45); c.translate(0, -Math.abs(run) * 2.5)
  c.fillStyle = '#fff'; c.fillRect(-6 + run * 3, 7, 4.6, 6); c.fillRect(1.4 - run * 3, 7, 4.6, 6)
  c.fillStyle = '#c9342e'; c.beginPath(); c.moveTo(-6, -3); c.lineTo(6, -3); c.lineTo(10, 9); c.quadraticCurveTo(0, 12, -10, 9); c.fill()
  c.fillStyle = '#ffd84f'; c.beginPath(); c.roundRect(-7, -7, 14, 7, 3); c.fill(); c.strokeStyle = '#ffd84f'; c.lineWidth = 4.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -4); c.lineTo(-11, 1 + run * 2); c.moveTo(6, -4); c.lineTo(11, 1 - run * 2); c.stroke()
  c.fillStyle = '#2a1c26'; c.beginPath(); c.arc(0, -14, 9.4, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-7, -14); c.quadraticCurveTo(-17, -10 + run * 2, -14, -1 + run * 3); c.lineTo(-10, -3 + run * 2); c.quadraticCurveTo(-11, -8, -4, -9); c.fill(); c.fillStyle = '#ff5a4d'; c.beginPath(); c.arc(-13, -2 + run * 3, 2.6, 0, TAU); c.fill()
  c.fillStyle = '#ffe2c4'; c.beginPath(); c.ellipse(2.4, -12, 6.8, 6.4, 0, 0, TAU); c.fill(); c.fillStyle = '#2a1c26'; c.beginPath(); c.arc(1, -12, 1.2, 0, TAU); c.arc(6, -12, 1.2, 0, TAU); c.fill(); c.fillStyle = '#ff9d8f88'; c.beginPath(); c.arc(-1.4, -9.6, 1.7, 0, TAU); c.fill()
  c.restore()
}
export const scene = (c, v, g, ui) => {
  const d = g.state === 'won' ? .75 + Math.min(.25, ui.sinceEnd * .4) : Math.max(0, (g.t / C.NIGHT - .55) / .45) ** 1.4 * .7
  paint(v); c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); c.fillStyle = css(mix([34, 45, 80], [214, 138, 104], d)); c.fillRect(0, 0, v.w, v.h)
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(yard, 0, 0)
  const sh = ui.shake * 7, X = v.ox + Math.sin(ui.time * 71) * sh, Y = v.oy + Math.cos(ui.time * 83) * sh
  c.setTransform(v.k * v.dpr, 0, 0, v.k * v.dpr, X * v.dpr, Y * v.dpr)
  for (const m of g.marks) if (g.t > m.from) { const q = 1 - (m.at - g.t); c.strokeStyle = '#66efe0'; c.lineWidth = 2; c.globalAlpha = .35 + .65 * q; c.beginPath(); c.arc(m.x, m.y, 20 - 11 * q, 0, TAU); c.stroke(); c.fillStyle = '#66efe0'; c.beginPath(); c.arc(m.x, m.y, 2 + 7 * q, 0, TAU); c.fill(); c.globalAlpha = 1 }
  for (const b of ui.burns) { const q = b.t / .55; c.globalAlpha = Math.max(0, 1 - q); c.fillStyle = '#ffcf5a'; c.beginPath(); b.ring.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); straw(c, b.ring.concat([b.ring[0]]), true); c.strokeStyle = '#ffe9a6'; c.lineWidth = 3; c.beginPath(); c.arc(b.px, b.py, 20 + 80 * Math.min(1, q * 1.6), 0, TAU); c.stroke(); c.globalAlpha = 1 }
  if (ui.target >= 0 && g.rope[ui.target]) { const p = g.rope[ui.target]; c.strokeStyle = '#fff4c0'; c.lineWidth = 2; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(...p); c.stroke(); c.setLineDash([]) }
  const rope = g.rope.concat([[g.x, g.y]]); straw(c, rope); charms(c, g.rope, ui.off, ui.time)
  for (const e of [...g.ghosts].sort((a, b) => a.y - b.y)) ghost(c, e, ui.time, e === g.hit || Math.hypot(e.x - g.x, e.y - g.y) < 62)
  for (const b of ui.burns) for (const e of b.got) { const q = b.t / .55; if (q < 1) { const x = e.x + (b.x - e.x) * q * q, y = e.y + (b.y - e.y) * q * q; c.globalAlpha = 1 - q * q; ghost(c, { ...e, x, y, age: .3 * (1 - q * .7), stun: 0 }, ui.time, false, b.t < .09); c.globalAlpha = 1 } }
  kid(c, g, ui)
  for (const s of ui.sparks) { c.globalAlpha = Math.min(1, s.a * 1.5); c.fillStyle = s.c; c.beginPath(); c.arc(s.x, s.y, s.r * s.a + .4, 0, TAU); c.fill() } c.globalAlpha = 1
  c.textAlign = 'center'; c.lineJoin = 'round'
  for (const p of ui.pops) { const z = Math.min(1, p.t / .1), y = p.y - 14 - p.t * 26; c.globalAlpha = Math.min(1, (1.25 - p.t) * 3); c.font = `${p.size * (1.25 - .25 * z)}px Jua,sans-serif`; c.lineWidth = 6; c.strokeStyle = '#131a33'; c.fillStyle = p.c; const x = Math.max(p.size * 1.6, Math.min(C.W - p.size * 1.6, p.x)); c.strokeText(p.text, x, y); c.fillText(p.text, x, y); c.font = `${p.size * .55}px Jua,sans-serif`; c.strokeText(p.sub, x, y + p.size * .7); c.fillText(p.sub, x, y + p.size * .7); c.globalAlpha = 1 }
  if (ui.stick) { const s = ui.stick; c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); c.strokeStyle = '#ffffff55'; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, 34, 0, TAU); c.stroke(); c.fillStyle = '#ffffff66'; c.beginPath(); c.arc(s.x + s.dx, s.y + s.dy, 13, 0, TAU); c.fill() }
}
