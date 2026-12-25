import { half, xAt, ROW } from './core.js'
export const INK = '#1d2b4f'
const TAU = Math.PI * 2
const furs = [
  { fur: '#f29a45', dark: '#d9702b', belly: '#fff1da', ink: '#f0713a', inkDark: '#c9482a' },
  { fur: '#9fb3c8', dark: '#6d86a3', belly: '#f3f6fa', ink: '#7fa3cf', inkDark: '#4c71a8' },
  { fur: '#f6dfb4', dark: '#8b5d43', belly: '#fff6e2', ink: '#f7c45e', inkDark: '#a8623a' }
]
const ell = (g, x, y, a, b, c) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fillStyle = c; g.fill() }
const line = (g, p, w, c) => { g.beginPath(); p.forEach((a, i) => i ? g.lineTo(...a) : g.moveTo(...a)); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke() }
const shape = (g, o) => {
  g.beginPath(); for (let y = o.y0; y <= o.y1; y += 1) g.lineTo(-half(o, y), y - o.y0); for (let y = o.y1; y >= o.y0; y -= 1) g.lineTo(half(o, y), y - o.y0); g.closePath()
}
export const thing = (g, o, print, look = 0, t = 0) => {
  const L = o.y1 - o.y0
  if (o.kind === 'cactus') {
    shape(g, o); g.fillStyle = print ? '#2f9e73' : '#4cb06b'; g.fill(); g.save(); g.clip()
    for (const x of [-9, 0, 9]) line(g, [[x, 6], [x, L]], 2.5, print ? '#1f7a58' : '#2f8a50'); g.restore()
    for (let y = 16; y < L - 8; y += 15) for (const s of [-1, 1]) line(g, [[s * 14, y], [s * 20, y - 3]], 2, print ? INK : '#eafff0')
    ell(g, 0, 3, 8, 5, print ? '#f0713a' : '#ff8fa8'); return
  }
  const c = furs[o.fur || 0], F = print ? c.ink : c.fur, D = print ? c.inkDark : c.dark, B = print ? '#fff8e8' : c.belly
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 24, 22); g.lineTo(s * 21, -9); g.lineTo(s * 5, 5); g.closePath(); g.fillStyle = F; g.fill(); g.beginPath(); g.moveTo(s * 20, 13); g.lineTo(s * 18.5, -2); g.lineTo(s * 10, 6); g.closePath(); g.fillStyle = print ? '#f7a48c' : '#f7a7a0'; g.fill() }
  shape(g, o); g.fillStyle = F; g.fill(); g.save(); g.clip()
  ell(g, 0, 50 + (L - 60) / 2, 11, (L - 60) / 2 + 6, B)
  for (let y = 66; y < L - 26; y += 24) for (const s of [-1, 1]) line(g, [[s * 30, y - 4], [s * 14, y]], 6, D)
  for (const x of [-7, 0, 7]) line(g, [[x, -4], [x * .8, 9]], 4, D)
  ell(g, 0, 34, 13, 9, B)
  for (const s of [-1, 1]) { ell(g, s * 10, L - 5, 11, 8, B); for (const q of [-3, 3]) line(g, [[s * 10 + q, L - 8], [s * 10 + q, L - 3]], 1.6, INK) }
  g.restore()
  for (const s of [-1, 1]) {
    const blink = !print && (t + (o.cx || 0)) % 3.7 < .13
    if (blink) line(g, [[s * 11 - 4, 22], [s * 11 + 4, 22]], 2.5, INK)
    else { ell(g, s * 11, 22, 5.6, 6.6, print ? '#fff8e8' : '#fffbe0'); ell(g, s * 11, 22 + look * 2.5, 3, 4.6, INK) }
    line(g, [[s * 17, 32], [s * 31, 29]], 1.5, print ? INK : '#fff'); line(g, [[s * 17, 35], [s * 31, 36]], 1.5, print ? INK : '#fff')
  }
  ell(g, 0, 30, 3.2, 2.3, '#d6455d'); line(g, [[-6, 36], [-3, 38], [0, 34], [3, 38], [6, 36]], 1.8, INK)
}
export const sprite = o => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 144; c.height = (o.y1 - o.y0 + 24) * 2
  g.scale(2, 2); g.translate(36, 12); thing(g, o, true)
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ffffff30'
  for (let y = -12, n = 0; y < o.y1 - o.y0 + 12; y += 4, n++) for (let x = -36 + n % 2 * 2; x < 36; x += 4) { g.beginPath(); g.arc(x, y, .9, 0, TAU); g.fill() }
  return c
}
export const stamp = (g, o, sp, y0, y1, time) => {
  if (y1 <= o.y0) return
  for (let y = y0 <= o.y0 ? o.y0 - 12 : y0; y < Math.min(y1, o.y1 + 4); y += .5) g.drawImage(sp, 0, (y - o.y0 + 12) * 2, 144, 1, (xAt(o, time(Math.max(y, o.y0))) - 36) * 2, y * 2, 144, 1.6)
}
export const outline = (g, o, T) => {
  const l = [], r = []; for (let i = Math.ceil(o.y0 / ROW); i * ROW <= o.y1; i++) { if (T[i] < 0) break; const x = xAt(o, T[i]), h = half(o, i * ROW); l.push([x - h, i * ROW]); r.push([x + h, i * ROW]) }
  if (l.length < 2) return
  line(g, l, 3, INK); line(g, r, 3, INK); line(g, [l[0], r[0]], 3, INK); if (l.at(-1)[1] >= o.y1 - ROW) line(g, [l.at(-1), r.at(-1)], 3, INK)
}
export const fixed = (g, b, lit) => {
  const [a, c, d, e] = b.pts, path = () => { g.beginPath(); b.pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath() }
  if (b.kind === 'pin') { for (let x = a[0] + 10; x < c[0]; x += 15) { g.beginPath(); g.moveTo(x - 5, a[1] + 3); g.lineTo(x, a[1] - 8); g.lineTo(x + 5, a[1] + 3); g.closePath(); g.fillStyle = lit ? INK : '#d7e3ee'; g.fill() } path(); g.fillStyle = '#d6455d'; g.fill(); if (lit) line(g, [...b.pts, a], 2.5, INK); return }
  path(); g.fillStyle = b.kind === 'ruler' ? '#ffd35c' : '#f7a48c'; g.fill()
  if (b.kind === 'ruler') { const n = Math.floor((c[0] - a[0]) / 8); for (let i = 1; i < n; i++) { const x = a[0] + i * 8, y = a[1] + (c[1] - a[1]) * i / n; line(g, [[x, y + 1], [x, y + (i % 5 ? 4 : 7)]], 1.2, INK) } }
  else { g.save(); path(); g.clip(); g.fillStyle = '#5c86c9'; g.fillRect(c[0] - 34, a[1], 34, 60); g.restore() }
  if (lit) line(g, [a, c, d, e, a], 2.5, INK)
}
export const cheese = (g, x, y, k = 1, t = 0) => {
  g.save(); g.translate(x, y + Math.sin(t * 3) * 1.2); g.scale(k, k)
  g.beginPath(); g.moveTo(-19, 14); g.lineTo(-19, 1); g.lineTo(13, -14); g.quadraticCurveTo(20, -9, 19, 1); g.lineTo(19, 14); g.closePath(); g.fillStyle = '#ffc531'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); line(g, [[-19, 1], [19, 1]], 2, INK)
  ell(g, -8, 8, 3.2, 2.8, '#d98d12'); ell(g, 6, 6, 2.3, 2, '#d98d12'); ell(g, 12, 10, 1.8, 1.6, '#d98d12'); g.restore()
}
export const mouse = (g, x, y, a, mood, t) => {
  g.save(); g.translate(x, y); g.rotate(a)
  line(g, [[-9, 5], [-15, 7], [-18, 2 + Math.sin(t * 8) * 2]], 2.4, '#e58c98')
  for (const s of [-1, 1]) { ell(g, s * 8, -9, 6.2, 6.2, INK); ell(g, s * 8, -9, 4.4, 4.4, '#f3a9b4') }
  ell(g, 0, 0, 12.2, 12.2, INK); ell(g, 0, 0, 10, 10, '#b9c0cf'); ell(g, 2, 5, 6, 4, '#eef1f6')
  if (mood === 'dizzy') for (const x of [-3, 5]) { line(g, [[x - 2, -4], [x + 2, 0]], 1.7, INK); line(g, [[x + 2, -4], [x - 2, 0]], 1.7, INK) }
  else for (const x of [-3, 5]) ell(g, x, -2, 1.7, mood === 'happy' ? .8 : 2.1, INK)
  ell(g, 2, 3, 1.8, 1.4, '#d6455d'); g.restore()
}
export { line, ell }
