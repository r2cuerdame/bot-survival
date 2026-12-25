import { split } from './hangul.js'

const ring = Array.from({ length: 25 }, (_, i) => [0.5 + Math.cos(i / 24 * Math.PI * 2) * 0.5, 0.5 + Math.sin(i / 24 * Math.PI * 2) * 0.5])
const JAMO = {
  ㄱ: [[[0, 0], [1, 0], [1, 1]]],
  ㄴ: [[[0, 0], [0, 1], [1, 1]]],
  ㄹ: [[[0, 0], [1, 0], [1, 0.5], [0, 0.5], [0, 1], [1, 1]]],
  ㅁ: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
  ㅂ: [[[0, 0], [0, 1], [1, 1], [1, 0]], [[0, 0.5], [1, 0.5]]],
  ㅇ: [ring]
}
const place = (lines, x, y, w, h) => lines.map(l => l.map(([a, b]) => [x + a * w, y + b * h]))

const HEAD_TALL = { ㅗ: [0.22, 0.05, 0.56, 0.25], ㅜ: [0.22, 0.05, 0.56, 0.25] }
const VOWEL = {
  ㅗ: [[[0.5, 0.42], [0.5, 0.58]], [[0.04, 0.58], [0.96, 0.58]]],
  ㅜ: [[[0.04, 0.42], [0.96, 0.42]], [[0.5, 0.42], [0.5, 0.58]]],
  ㅏ: [[[0.78, 0.02], [0.78, 0.6]], [[0.78, 0.3], [0.97, 0.3]]],
  ㅓ: [[[0.86, 0.02], [0.86, 0.6]], [[0.62, 0.3], [0.86, 0.3]]],
  ㅕ: [[[0.86, 0.02], [0.86, 0.6]], [[0.62, 0.2], [0.86, 0.2]], [[0.62, 0.4], [0.86, 0.4]]]
}
const wide = v => v === 'ㅗ' || v === 'ㅜ'

export function body(c) {
  const [a, b] = split(c)
  const head = HEAD_TALL[b] || [0.06, 0.06, b === 'ㅏ' ? 0.48 : 0.42, 0.44]
  return [...place(JAMO[a], ...head), ...VOWEL[b]]
}
export function tail(c) {
  const [, b, f] = split(c)
  const y = 0.7
  if (f === 'ㅇ' && !wide(b)) return place(JAMO[f], 0.32, y, 0.5, 0.26)
  return wide(b) ? place(JAMO[f], 0.22, y, 0.56, 0.25) : place(JAMO[f], 0.28, y, 0.58, 0.26)
}

export const COLOR = {
  곰: '#8a5a3a', 문: '#a8693a', 물: '#2f86c9', 불: '#e8502e', 벽: '#b0654c', 북: '#c4372f', 별: '#f2b01e',
  강: '#1f9a9a', 감: '#ee7a22', 공: '#e0435f', 논: '#5f9a35', 국: '#d08a34', 굴: '#6f6678'
}
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
export const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('') }

function trace(g, lines, s, dx, dy) {
  g.beginPath()
  for (const l of lines) l.forEach(([x, y], i) => { const px = (x - 0.5) * s + dx, py = (y - 1) * s + dy; i ? g.lineTo(px, py) : g.moveTo(px, py) })
  g.stroke()
}
export function strokes(g, lines, s, color, turn = 0) {
  g.save()
  g.lineCap = g.lineJoin = 'round'
  const w = s * 0.094, d = s * 0.042
  const c = Math.cos(turn), n = Math.sin(turn)
  const off = (x, y) => [x * c + y * n, -x * n + y * c]
  g.lineWidth = w
  g.strokeStyle = mix(color, '#2a1610', 0.45)
  for (let i = 4; i > 0; i--) trace(g, lines, s, ...off(0, d * i / 4))
  g.strokeStyle = color
  trace(g, lines, s, 0, 0)
  g.lineWidth = w * 0.2
  g.strokeStyle = mix(color, '#ffffff', 0.5)
  trace(g, lines, s, ...off(-w * 0.12, -w * 0.24))
  g.restore()
}
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
const oval = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill() }
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }

export function back(g, c, s, t, open) {
  if (c === '곰') {
    for (const k of [-1, 1]) { dot(g, k * s * 0.33, -s * 0.98, s * 0.13, '#6e4529'); dot(g, k * s * 0.33, -s * 0.98, s * 0.065, '#d9a27c') }
    box(g, -s * 0.47, -s * 1.03, s * 0.94, s * 1.03, s * 0.3, '#c79468')
  }
  if (c === '문') {
    box(g, -s * 0.52, -s * 1.12, s * 1.04, s * 1.12, s * 0.08, '#6b3f22')
    box(g, -s * 0.44, -s * 1.05, s * 0.88, s * 1.05, s * 0.05, '#ffe9a8')
    const w = s * 0.88 * (1 - open * 0.82)
    box(g, -s * 0.44, -s * 1.05, w, s * 1.05, s * 0.05, '#e0ad72')
  }
  if (c === '벽') {
    box(g, -s * 0.56, -s * 1.08, s * 1.12, s * 1.08, s * 0.03, '#dcb49c')
    g.strokeStyle = '#c4917a'; g.lineWidth = s * 0.022; g.beginPath()
    for (let r = 0; r < 6; r++) { const y = -s * 1.08 + r * s * 0.18; g.moveTo(-s * 0.56, y); g.lineTo(s * 0.56, y); for (let k = 0; k < 3; k++) { const x = -s * 0.56 + (k + (r % 2 ? 0.5 : 1)) * s * 0.373; if (x < s * 0.55) { g.moveTo(x, y); g.lineTo(x, y + s * 0.18) } } }
    g.stroke()
  }
  if (c === '북') {
    box(g, -s * 0.56, -s * 0.95, s * 1.12, s * 0.9, s * 0.2, '#f0c9a0')
    oval(g, 0, -s * 0.95, s * 0.56, s * 0.13, '#fff3dc'); g.strokeStyle = '#8a2a22'; g.lineWidth = s * 0.035; g.stroke()
    oval(g, 0, -s * 0.07, s * 0.54, s * 0.07, '#8a2a22')
  }
  if (c === '별') {
    g.fillStyle = '#fbe08a'
    g.beginPath()
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + Math.sin(t) * 0.06, r = s * (i % 2 ? 0.48 : 0.74); g.lineTo(Math.cos(a) * r, -s * 0.5 + Math.sin(a) * r) }
    g.closePath(); g.fill()
  }
  if (c === '공') { dot(g, 0, -s * 0.52, s * 0.62, '#fff6ee'); g.strokeStyle = '#f0a9b4'; g.lineWidth = s * 0.05; g.beginPath(); g.arc(-s * 0.75, -s * 0.52, s * 0.5, -0.85, 0.85); g.moveTo(s * 0.42, -s * 0.9); g.arc(s * 0.75, -s * 0.52, s * 0.5, Math.PI + 0.85, Math.PI - 0.85, true); g.stroke() }
  if (c === '감') { oval(g, 0, -s * 0.48, s * 0.64, s * 0.56, '#ffbf80'); g.fillStyle = '#5b8a35'; for (let i = 0; i < 4; i++) { g.save(); g.translate(0, -s * 1.02); g.rotate(-1.2 + i * 0.8); g.beginPath(); g.ellipse(0, s * 0.03 - s * 0.1, s * 0.07, s * 0.15, 0, 0, 7); g.fill(); g.restore() } }
  if (c === '굴') { g.fillStyle = '#b3a99f'; g.beginPath(); g.moveTo(-s * 0.68, 0); g.quadraticCurveTo(-s * 0.7, -s * 1.22, 0, -s * 1.2); g.quadraticCurveTo(s * 0.7, -s * 1.22, s * 0.68, 0); g.fill(); g.fillStyle = '#e4dccf'; g.beginPath(); g.moveTo(-s * 0.53, 0); g.quadraticCurveTo(-s * 0.55, -s * 1.08, 0, -s * 1.07); g.quadraticCurveTo(s * 0.55, -s * 1.08, s * 0.53, 0); g.fill() }
  if (c === '국') { g.fillStyle = '#fff1d6'; g.beginPath(); g.moveTo(-s * 0.62, -s * 0.62); g.quadraticCurveTo(-s * 0.55, 0, -s * 0.25, 0); g.lineTo(s * 0.25, 0); g.quadraticCurveTo(s * 0.55, 0, s * 0.62, -s * 0.62); g.fill(); oval(g, 0, -s * 0.62, s * 0.62, s * 0.1, '#e9b25c')
    g.strokeStyle = '#ffffffcc'; g.lineWidth = s * 0.05; g.lineCap = 'round'; for (const k of [-1, 0, 1]) { g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(k * s * 0.3 + Math.sin(t * 3 + i * 0.8 + k) * s * 0.04, -s * (1.02 + i * 0.035)); g.stroke() } }
  if (c === '강' || c === '물') {
    const w = c === '강' ? 0.86 : 0.66, col = c === '강' ? '#8fd6d2' : '#a5d4f2', h = c === '강' ? 0.5 : 0.9
    g.fillStyle = col; g.beginPath(); g.moveTo(-s * w, 0)
    for (let i = 0; i <= 24; i++) { const x = -w + i / 24 * 2 * w; g.lineTo(x * s, -s * (h + Math.sin(i * 0.9 + t * 3) * 0.035 - Math.pow(Math.abs(x) / w, 6) * h * 0.9)) }
    g.lineTo(s * w, 0); g.fill()
  }
  if (c === '논') { box(g, -s * 0.72, -s * 0.34, s * 1.44, s * 0.34, s * 0.12, '#b99a63'); g.strokeStyle = '#86b84a'; g.lineWidth = s * 0.03; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const x = (-0.64 + i * 0.116) * s, b = Math.sin(t * 1.6 + i * 0.5) * s * 0.05; for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(x, -s * 0.28); g.quadraticCurveTo(x, -s * 0.45, x + k * s * 0.06 + b, -s * (0.62 - Math.abs(k) * 0.08)); g.stroke() } } }
  if (c === '불') {
    for (const [k, col] of [[1, '#ffa63a'], [0.78, '#ffd873']]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(-s * 0.58 * k, 0)
      const tips = [[-0.5, 0.62], [-0.26, 1.02], [0.04, 1.3], [0.3, 0.98], [0.52, 0.66]]
      tips.forEach(([x, h], i) => { const px = x * s * k + Math.sin(t * 6 + i * 1.7) * s * 0.05, py = -s * k * (h + Math.sin(t * 8 + i * 2.3) * 0.07); g.quadraticCurveTo((x - 0.13) * s * k, -s * k * h * 0.72, px, py); g.quadraticCurveTo((x + 0.05) * s * k, -s * k * h * 0.7, (x + 0.12) * s * k, -s * k * h * 0.5) })
      g.lineTo(s * 0.58 * k, 0); g.closePath(); g.fill()
    }
    for (let i = 0; i < 5; i++) { const k = (t * 0.7 + i / 5) % 1; dot(g, Math.sin(i * 2.4 + k * 2) * s * 0.4, -s * (0.8 + k * 0.6), s * 0.03 * (1 - k), '#f0662e') }
  }
}

export function front(g, c, s, t, mad) {
  if (c === '곰') {
    const b = Math.sin(t * 1.3) > 0.97 ? 0.15 : 1
    for (const k of [-1, 1]) { oval(g, k * s * 0.14, -s * 0.79, s * 0.05, s * 0.06 * b, '#1f120c'); if (b === 1) dot(g, k * s * 0.14 + s * 0.015, -s * 0.81, s * 0.016, '#fff') }
    oval(g, 0, -s * 0.21, s * 0.1, s * 0.065, '#1f120c')
    if (mad > 0) { g.strokeStyle = '#1f120c'; g.lineWidth = s * 0.03; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * s * 0.22, -s * 0.9); g.lineTo(k * s * 0.08, -s * 0.86); g.stroke() } }
  }
  if (c === '문') { box(g, -s * 0.2, -s * 0.87, s * 0.4, s * 0.14, s * 0.02, '#ffe28a'); dot(g, s * 0.33, -s * 0.42 - s * 0.02, s * 0.05, '#ffd24a') }
  if (c === '별') for (let i = 0; i < 4; i++) { const a = t * 0.7 + i * 1.57, r = s * 0.95; dot(g, Math.cos(a) * r, -s * 0.5 + Math.sin(a) * r * 0.8, s * 0.03 * (1 + Math.sin(t * 5 + i)), '#f2b01e') }
  if (c === '물') { g.fillStyle = '#ffffffb0'; for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; dot(g, (i - 1) * s * 0.4, -s * (0.1 + k * 0.7), s * 0.035 * (1 - k * 0.4), '#ffffffb0') } }
  if (c === '강') { g.strokeStyle = '#ffffffb0'; g.lineWidth = s * 0.03; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const k = (t * 0.45 + i / 4) % 1, x = (-0.85 + k * 1.6) * s; g.beginPath(); g.moveTo(x, -s * (0.1 + (i % 2) * 0.22)); g.lineTo(x + s * 0.14, -s * (0.1 + (i % 2) * 0.22)); g.stroke() } }
}
