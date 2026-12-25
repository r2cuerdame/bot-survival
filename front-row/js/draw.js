import { W, R, BAND, START, edge } from './core.js'
const TAU = Math.PI * 2, INK = '#15324a', SCARF = ['#e2582a', '#f2b134', '#2f8f83', '#c43d6b', '#5a6fd0', '#7aa93c', '#e08a2c', '#8b5bb5', '#2c7fb8']
const oval = (c, x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill() }
const wing = (c, x, y, a, len = 25) => { c.save(); c.translate(x, y); c.rotate(a); oval(c, 0, len / 2, 6, len / 2 + 2); c.restore() }
const eyes = (c, y, mood, gap = 7, ink = INK) => {
  c.fillStyle = c.strokeStyle = ink; c.lineWidth = 2.4; c.lineCap = 'round'
  for (const s of [-1, 1]) {
    const x = s * gap
    if (mood === 'ouch') { c.beginPath(); c.moveTo(x - 3 * s, y - 3); c.lineTo(x + 2 * s, y); c.lineTo(x - 3 * s, y + 3); c.stroke() }
    else if (mood === 'joy') { c.beginPath(); c.arc(x, y + 2, 3.4, Math.PI * 1.1, Math.PI * 1.9); c.stroke() }
    else if (mood === 'far') { c.beginPath(); c.moveTo(x - 3.5, y); c.lineTo(x + 3.5, y); c.stroke() }
    else if (mood === 'fear') { c.fillStyle = '#fff'; oval(c, x, y, 5.6, 6.2); c.fillStyle = INK; oval(c, x, y + 2.4, 2.1, 2.3) }
    else oval(c, x, y, 2.7, 3.3)
  }
}
export const stand = (c, x, y, o) => {
  const { id, mood = 'ok', lean = 0, flap = 0, hop = 0, squash = 0 } = o
  c.save(); c.translate(x, y + 8)
  c.fillStyle = '#15324a26'; oval(c, 0, 0, 22, 7)
  c.translate(0, -hop); c.rotate(lean); c.scale(1 + squash * .25, 1 - squash * .3)
  c.fillStyle = '#ee8a2f'; oval(c, -9, 0, 8, 4); oval(c, 9, 0, 8, 4)
  c.fillStyle = INK; wing(c, -19, -34, .35 + flap); wing(c, 19, -34, -.35 - flap)
  oval(c, 0, -28, 23, 29); oval(c, 0, -46, 18, 17)
  c.fillStyle = '#fbf8ef'; oval(c, 0, -22, 16.5, 21); oval(c, -6.5, -45, 9, 9.5); oval(c, 6.5, -45, 9, 9.5)
  eyes(c, -47, mood)
  c.fillStyle = '#ee8a2f'; c.beginPath(); c.moveTo(-5, -42); c.lineTo(5, -42); c.lineTo(0, -35); c.fill()
  c.fillStyle = SCARF[id % 9]; c.beginPath(); c.roundRect(-18, -35, 36, 7.5, 4); c.fill(); c.beginPath(); c.roundRect(8, -32, 7, 15, 3); c.fill()
  c.restore()
}
export const belly = (c, x, y, a, id, t, mood) => {
  c.save(); c.translate(x, y); c.fillStyle = '#15324a22'; oval(c, 0, 9, 24, 15); c.rotate(a - Math.PI / 2)
  c.fillStyle = '#ee8a2f'; oval(c, -8, -29 + Math.sin(t * 40) * 2, 4, 8); oval(c, 8, -29 - Math.sin(t * 40) * 2, 4, 8)
  c.fillStyle = INK; wing(c, -17, -2, 2.5); wing(c, 17, -2, -2.5); oval(c, 0, -4, 20, 26); oval(c, 0, 17, 18, 16)
  c.fillStyle = '#fbf8ef'; oval(c, -6.5, 21, 9, 9.5); oval(c, 6.5, 21, 9, 9.5); eyes(c, 20, mood)
  c.fillStyle = '#ee8a2f'; c.beginPath(); c.moveTo(-5, 25); c.lineTo(5, 25); c.lineTo(0, 33); c.fill()
  c.fillStyle = SCARF[id % 9]; c.beginPath(); c.roundRect(-18, 2, 36, 7.5, 4); c.fill()
  c.restore()
}
const whale = (c, x, y, s, a, joy) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s)
  c.fillStyle = '#28516e'; c.beginPath(); c.moveTo(-92, 40); c.bezierCurveTo(-95, -30, -40, -62, 0, -62); c.bezierCurveTo(40, -62, 95, -30, 92, 40); c.lineTo(84, 460); c.lineTo(-84, 460); c.fill()
  c.fillStyle = '#e4eef0'; c.beginPath(); c.moveTo(-76, 34); c.quadraticCurveTo(0, 74, 76, 34); c.lineTo(66, 460); c.lineTo(-66, 460); c.fill()
  c.strokeStyle = '#28516e55'; c.lineWidth = 3; for (const q of [-36, -12, 12, 36]) { c.beginPath(); c.moveTo(q, 60); c.lineTo(q * .9, 460); c.stroke() }
  c.save(); c.translate(0, 4); c.scale(1.9, 1.9); eyes(c, 0, joy ? 'joy' : 'ok', 33, '#fff'); c.restore(); c.restore()
}
export const scene = (c, v, g, u) => {
  const { w, h, k, ox, oy, dpr } = v, t = u.time, E = x => edge(g, x)
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0f5f76'; c.fillRect(0, 0, w, h)
  c.translate(ox, oy); c.scale(k, k); if (u.shake > 0) c.translate(Math.sin(t * 90) * u.shake * 5, 0)
  const L = -ox / k - 8, Rt = (w - ox) / k + 8, T = -oy / k - 8, B = (h - oy) / k + 8
  c.fillStyle = '#17728a'; for (let i = 0; i < 16; i++) { const y = 640 + (i % 4) * 34 + Math.sin(t + i) * 3, x = L + ((i * 97 + t * 6) % (Rt - L)); oval(c, x, y, 30, 3) }
  const show = u.show, up = u.whale, deep = E(195) + 66 + (1 - up) * 150
  if (!show) whale(c, 195, B + 48 - up * 58, .78, 0, false)
  const path = (d, back) => { for (let x = back ? Rt : L; back ? x >= L - 6 : x <= Rt + 6; x += back ? -6 : 6) c.lineTo(x, E(x) + d) }
  c.fillStyle = '#2a8ca3'; c.beginPath(); path(0); path(76, true); c.fill()
  c.fillStyle = '#7fc3d2'; c.beginPath(); path(0); path(66, true); c.fill()
  c.fillStyle = '#a9dbe4'; c.beginPath(); path(0); path(24, true); c.fill()
  c.strokeStyle = '#5ba9bb'; c.lineWidth = 3; for (let x = Math.ceil(L / 38) * 38; x < Rt; x += 38) { c.beginPath(); c.moveTo(x, E(x) + 20 + (x * 7 % 13)); c.lineTo(x + 6, E(x) + 60); c.stroke() }
  if (show) {
    whale(c, 195, deep, .72, Math.sin(t * 3) * .05, true); c.fillStyle = '#d9f0f3'
    for (let i = 0; i < 26; i++) { const q = (t * .8 + i / 26) % 1, s = i % 2 ? 1 : -1; oval(c, 195 + s * (62 + q * (30 + i * 4)), deep + 46 - Math.sin(q * Math.PI) * (46 + i * 2) + q * 30, 5 - q * 3, 6 - q * 3) }
  }
  c.fillStyle = '#e6f3f4'; c.beginPath(); c.moveTo(L, T); path(0); c.lineTo(Rt, T); c.fill()
  c.strokeStyle = '#cfe6ea'; c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 13; i++) { const x = 30 + (i * 137) % 330, y = 150 + (i * 71) % 330; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y + 9); c.stroke() }
  ;[[BAND, '#f9cfd3'], [BAND * .62, '#f0929f'], [BAND * .28, '#dc4f68']].forEach(([d, f]) => { c.fillStyle = f; c.beginPath(); path(-d); path(-3, true); c.fill() })
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([2, 13]); c.beginPath(); path(-BAND + 7); c.stroke(); c.setLineDash([])
  c.lineWidth = 6; c.beginPath(); path(-1); c.stroke()
  c.fillStyle = '#c9dfe4'; for (const s of [0, 1]) { c.beginPath(); c.moveTo(s ? Rt : L, T); for (let y = T; y < E(s ? W : 0) + 4; y += 22) c.lineTo((s ? W - 11 : 11) + Math.sin(y * .11 + s) * 4, y); c.lineTo(s ? Rt : L, E(s ? W : 0)); c.fill() }
  for (const m of u.trails) { c.strokeStyle = `rgba(176,212,220,${Math.max(0, m.a)})`; c.lineWidth = 26; c.beginPath(); m.p.forEach(q => c.lineTo(q[0], q[1])); c.stroke() }
  const wait = g.left - (g.state === 'aim' ? 1 : 0)
  for (let i = wait - 1; i >= 0; i--) { const s = i % 2 ? 1 : -1, n = (i >> 1) + 1; c.save(); c.translate(START.x + s * (14 + n * 29), START.y - 4 + Math.sin(t * 3 + i) * 1.2); c.scale(.6, .6); stand(c, 0, 0, { id: 9 - g.left + i + (g.state === 'aim' ? 1 : 0), mood: g.why === 'wet' ? 'fear' : 'ok' }); c.restore() }
  if (g.state === 'aim' && g.left) {
    const a = u.aim, p = a ? Math.hypot(a.x, a.y) : 0, id = 9 - g.left
    if (p > 12) {
      const nx = a.x / p, ny = a.y / p, len = 34 + p
      c.strokeStyle = '#a33d17'; c.lineWidth = 9; c.beginPath(); c.moveTo(START.x + nx * 40, START.y + ny * 40); c.lineTo(START.x + nx * len, START.y + ny * len); c.stroke()
      c.fillStyle = '#a33d17'; c.save(); c.translate(START.x + nx * len, START.y + ny * len); c.rotate(Math.atan2(ny, nx)); c.beginPath(); c.moveTo(18, 0); c.lineTo(-4, -14); c.lineTo(-4, 14); c.fill(); c.restore()
      if (u.last) { const q = 34 + u.last + 9; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(START.x, START.y, q, Math.atan2(ny, nx) - .13, Math.atan2(ny, nx) + .13); c.stroke() }
      belly(c, START.x - nx * p * .07, START.y - ny * p * .07 + Math.sin(t * 50) * p * .006, Math.atan2(a.y, a.x), id, t * p * .01, 'ok')
    } else stand(c, START.x, START.y, { id, hop: Math.abs(Math.sin(t * 4)) * 5 })
  }
  const order = g.birds.filter(b => !u.falling || b !== g.wet).sort((a, b) => a.y - b.y)
  for (const b of order) {
    const s = Math.hypot(b.vx, b.vy), d = E(b.x) - b.y
    if (s > 0 && g.state === 'slide') { b.pop = 1; belly(c, b.x, b.y, b.id === u.mover ? Math.atan2(b.vy, b.vx) : Math.PI / 2, b.id, t, d < 70 ? 'fear' : 'ok'); continue }
    b.pop = Math.max(0, (b.pop || 0) - u.dt * 5)
    const near = d < 9, joy = g.state === 'won', hop = joy ? Math.abs(Math.sin(t * 7 + b.id)) * 13 : 0
    stand(c, b.x, b.y, { id: b.id, hop, squash: Math.sin(b.pop * Math.PI), lean: near && !joy ? Math.sin(t * 9 + b.id) * .17 : 0, flap: joy ? 1.9 + Math.sin(t * 16) * .4 : near ? 1.3 + Math.sin(t * 26) * .7 : 0, mood: joy ? 'joy' : g.why === 'wet' || near ? 'fear' : b.seated ? 'ok' : g.state === 'slide' ? 'ok' : 'far' })
  }
  if (u.falling) {
    const f = u.falling, y = f.y0 + 20 * f.t + 620 * f.t * f.t, sea = E(f.x) + 84
    if (y < sea) { c.save(); c.translate(f.x + f.vx * f.t * .4, y); c.rotate(f.t * 5 * (f.x > 195 ? 1 : -1)); stand(c, 0, 24, { id: g.wet.id, mood: 'ouch', flap: 1.6 + Math.sin(t * 40) }); c.restore() }
    else { const z = t - f.hit; c.save(); c.beginPath(); c.rect(L, T, Rt - L, sea + 12 - T); c.clip(); stand(c, f.x, sea + 24 + Math.sin(t * 4) * 3 + Math.max(0, 1 - z * 4) * 30, { id: g.wet.id, mood: 'ouch', flap: .8 }); c.restore(); c.strokeStyle = '#d9f0f3'; c.lineWidth = 4; for (const q of [0, .3]) { const n = z - q; if (n > 0 && n < 1.2) { c.globalAlpha = 1 - n / 1.2; c.beginPath(); c.ellipse(f.x, sea + 12, 20 + n * 50, 6 + n * 12, 0, 0, TAU); c.stroke(); c.globalAlpha = 1 } } c.fillStyle = '#d9f0f3'; if (z < .7) for (let i = 0; i < 14; i++) oval(c, f.x + (i - 6.5) * z * 26, sea + 8 - Math.sin(Math.min(1, z / .7) * Math.PI) * (50 + (i * 37) % 60), 5, 6) }
  }
  c.textAlign = 'center'
  for (const p of u.pops) { c.globalAlpha = Math.min(1, p.a * 2); c.font = `${p.big ? 26 : 22}px Jua`; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = '#fff'; const y = p.y - 66 - (1 - p.a) * 26, x = Math.max(52, Math.min(W - 52, p.x)); c.strokeText(p.text, x, y); c.fillStyle = p.big ? '#a33d17' : INK; c.fillText(p.text, x, y) } c.globalAlpha = 1
  if (u.hint && g.state === 'aim') { const p = (t * .7) % 1, q = Math.min(1, p * 1.5), y = START.y + 40 + q * 120; c.globalAlpha = p > .85 ? (1 - p) / .15 : 1; c.strokeStyle = '#a33d1788'; c.lineWidth = 9; c.beginPath(); c.moveTo(195, START.y + 40); c.lineTo(195, y); c.stroke(); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(195, y, 15, 0, TAU); c.fill(); c.stroke(); c.globalAlpha = 1 }
}
