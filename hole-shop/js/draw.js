export const C = { ink: '#1f2747', cream: '#fff3dc', paper: '#f3e2c0', red: '#e4553a', deep: '#b23a28', gold: '#ffc94d', amber: '#e59a2f', teal: '#2f958c', dteal: '#1f6b68', pink: '#f6a9a0', sky: '#a9dcdc', brown: '#8a5134', dbrown: '#5d3426', green: '#5fa052' }
export const TAU = Math.PI * 2
export const lerp = (a, b, k) => a + (b - a) * k
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const ease = k => 1 - (1 - clamp(k)) ** 3
export const near = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step)
export const circ = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = f; g.fill() }
export const ell = (g, x, y, a, b, f, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot, 0, TAU); g.fillStyle = f; g.fill() }
export const box = (g, x, y, w, h, r, f) => {
  if (w <= 0 || h <= 0) return
  const q = Math.min(r, w / 2, h / 2)
  g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath(); g.fillStyle = f; g.fill()
}
export const poly = (g, pts, f) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = f; g.fill() }
export const line = (g, pts, w, f) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = f; g.stroke() }
export const arc = (g, x, y, r, a, b, w, f) => { g.beginPath(); g.arc(x, y, r, a, b); g.lineWidth = w; g.lineCap = 'round'; g.strokeStyle = f; g.stroke() }
export const at = (g, x, y, rot, sx, sy, fn) => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); fn(); g.restore() }
export const eye = (g, x, y, r, open = 1, dx = 0, dy = 0) => {
  if (open < .2) return arc(g, x, y - r * .3, r, .3, Math.PI - .3, r * .5, C.ink)
  circ(g, x, y, r, C.ink); circ(g, x - r * .3 + dx, y - r * .35 + dy, r * .34, '#fff')
}
export const mouse = (g, x, y, t, o = {}) => at(g, x, y, 0, (o.face || 1) * (o.s || 1), o.s || 1, () => {
  const b = o.walk ? Math.abs(Math.sin(t * 14)) * 4 : Math.sin(t * 3)
  g.beginPath(); g.moveTo(-18, -8); g.quadraticCurveTo(-42, -4, -46, -26 + Math.sin(t * 4) * 5); g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = C.pink; g.stroke()
  ell(g, -9, -1, 6, 3.5, C.pink); ell(g, 9, -1, 6, 3.5, C.pink)
  ell(g, 0, -18 - b, 22, 18, '#8d93ad'); ell(g, 3, -13 - b, 13, 11, '#c9ccdb')
  circ(g, -4, -42 - b, 10, '#8d93ad'); circ(g, -4, -42 - b, 6, C.pink); circ(g, 20, -41 - b, 9, '#8d93ad'); circ(g, 20, -41 - b, 5.5, C.pink)
  ell(g, 10, -30 - b, 17, 14, '#9ca2ba'); circ(g, 27, -27 - b, 3.6, C.red)
  eye(g, 9, -33 - b, 3.2, o.happy ? 0 : 1); eye(g, 19, -33 - b, 3.2, o.happy ? 0 : 1)
})
export const cat = (g, x, y, t, o = {}) => at(g, x, y, 0, o.s || 1, o.s || 1, () => {
  const f = o.fur || C.amber, wet = o.wet || 0
  g.beginPath(); g.moveTo(18, -8); g.quadraticCurveTo(42, -10, 34 + Math.sin(t * 2) * 5, -36); g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = f; g.stroke()
  ell(g, 0, -18, 22, 20, f); ell(g, 0, -13, 12, 13, C.cream)
  poly(g, [[-19, -44], [-17, -66 + wet * 12], [-3, -54]], f); poly(g, [[19, -44], [17, -66 + wet * 12], [3, -54]], f)
  ell(g, 0, -42, 21, 17, f)
  eye(g, -8, -43, 3.4, o.happy || o.sleep ? 0 : 1); eye(g, 8, -43, 3.4, o.happy || o.sleep ? 0 : 1)
  poly(g, [[-3, -37], [3, -37], [0, -34]], C.red)
  if (o.sad) arc(g, 0, -28, 4, Math.PI + .4, TAU - .4, 2, C.ink); else { arc(g, -3, -34, 3, .2, 2.6, 1.8, C.ink); arc(g, 3, -34, 3, .5, 2.9, 1.8, C.ink) }
  line(g, [[-13, -36], [-25, -38]], 1.4, C.ink); line(g, [[13, -36], [25, -38]], 1.4, C.ink)
})
export const mole = (g, x, y, t, o = {}) => at(g, x, y, 0, 1, 1, () => {
  ell(g, 0, 0, 34, 40, C.dbrown); ell(g, 0, 14, 22, 24, '#a8714f'); box(g, -24, 12, 48, 34, 8, C.teal)
  circ(g, -13, -13, 10, '#fff'); circ(g, 13, -13, 10, '#fff'); arc(g, -13, -13, 10, 0, TAU, 3, C.gold); arc(g, 13, -13, 10, 0, TAU, 3, C.gold)
  circ(g, -12 + (o.look || 0), -12, 3.5, C.ink); circ(g, 12 + (o.look || 0), -12, 3.5, C.ink); ell(g, 0, 0, 9, 7, C.pink)
  arc(g, 0, 6, 6, .3, 2.8, 2.2, C.ink)
  at(g, 36, 10, -.5 + Math.sin(t * 6) * .35, 1, 1, () => ell(g, 6, -6, 9, 13, C.pink))
})
export const drop = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r * 2); g.quadraticCurveTo(x + r * 1.5, y, x, y + r); g.quadraticCurveTo(x - r * 1.5, y, x, y - r * 2); g.fillStyle = '#5fb4d6'; g.fill() }
export const stream = (g, x, y0, y1, w, t) => {
  if (y1 <= y0 || w < .5) return
  g.beginPath(); g.moveTo(x - w, y0)
  for (let y = y0; y <= y1; y += 8) g.lineTo(x - w + Math.sin(y * .09 - t * 18) * 1.6, y)
  for (let y = y1; y >= y0; y -= 8) g.lineTo(x + w + Math.sin(y * .08 - t * 17 + 2) * 1.6, y)
  g.closePath(); g.fillStyle = '#5fb4d6'; g.fill(); line(g, [[x - w * .3, y0 + 3], [x - w * .3, y1]], w * .35, '#bfe6ee')
  for (let i = 0; i < 5; i++) { const k = (t * 2.4 + i / 5) % 1; circ(g, x + (i - 2) * 9 * k * 1.6, y1 - Math.sin(k * 3.1) * 15, 3 * (1 - k) + 1, '#9ed4e6') }
}
