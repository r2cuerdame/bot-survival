export const W = 390, H = 700, NIGHT = 60, ROPE = 640, GAP = 6, SPEED = 158, TOUCH = 14
export const rng = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const K = { on: true, slide: .8, n0: 2.6, n1: 4.4, g0: 4.4, g1: 1.4, s0: 40, s1: 28, blast: 90, pad: 20, keep: 7 }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const born = (g, x, y, sp, age = 0) => g.ghosts.push({ id: g.id++, x, y, vx: 0, vy: 0, sp, hand: g.r() < .5 ? -1 : 1, age, held: 0, stun: 0 })
export const newRun = seed => {
  const g = { seed, r: rng(seed), t: 0, state: 'play', x: W / 2, y: H * .56, fx: 0, fy: 1, rope: [], ghosts: [], marks: [], next: 2.4, wave: 0, last: -1, score: 0, best: 0, caught: 0, rings: 0, id: 0, events: [] }
  const x = 120 + g.r() * 150, y = g.r() < .5 ? 190 : 580; for (const [a, b] of [[0, -16], [-17, 12], [17, 12]]) born(g, x + a, y + b, 34 + g.r() * 8, 1)
  return g
}
export const waveSize = t => Math.round(K.n0 + t / 60 * K.n1)
export const waveGap = t => K.g0 - t / 60 * K.g1
export const ghostSpeed = t => K.s0 + t / 60 * K.s1
const spots = (g, n) => {
  const r = g.r; let k; do k = Math.floor(r() * 5); while (k === g.last); g.last = k
  const side = (s, u) => s === 0 ? [u * W, 14] : s === 1 ? [W - 14, u * H] : s === 2 ? [u * W, H - 14] : [14, u * H]
  const s = Math.floor(r() * 4), u = r(), out = []
  for (let i = 0; i < n; i++) {
    const q = (i + .5) / n
    if (k === 0) out.push([...side(s, .1 + .8 * q), 0])
    if (k === 1) { const a = q * 6.283 + u * 6.283; out.push([clamp(W / 2 + Math.cos(a) * W * .6, 14, W - 14), clamp(H / 2 + Math.sin(a) * H * .6, 14, H - 14), 0]) }
    if (k === 2) out.push([...side(i % 2 ? s : (s + 2) % 4, .25 + .5 * q), 0])
    if (k === 3) out.push([...side(s, .1 + .8 * u), i * .26])
    if (k === 4) out.push([...side(Math.floor(r() * 4), .1 + .8 * r()), r() * .8])
  }
  return out.map(([x, y, w]) => Math.hypot(x - g.x, y - g.y) < 100 ? [W - x, H - y, w] : [x, y, w])
}
const cross = (ax, ay, bx, by, cx, cy, dx, dy) => {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, d = rx * sy - ry * sx; if (Math.abs(d) < 1e-9) return -1
  const t = ((cx - ax) * sy - (cy - ay) * sx) / d, u = ((cx - ax) * ry - (cy - ay) * rx) / d
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1
}
export const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
const close = (g, from) => {
  const ring = g.rope.slice(from).concat([[g.x, g.y]]), got = g.ghosts.filter(e => inside(ring, e.x, e.y)); if (!got.length) return
  const n = got.length, pts = n * n * 10
  g.ghosts = g.ghosts.filter(e => !got.includes(e)); g.score += pts; g.caught += n; g.rings++; g.best = Math.max(g.best, n); g.rope = []
  for (const e of g.ghosts) { const d = Math.hypot(e.x - g.x, e.y - g.y); if (d < K.blast) e.stun = .9 }
  g.events.push({ type: 'ring', n, pts, ring, got, x: got.reduce((a, e) => a + e.x, 0) / n, y: got.reduce((a, e) => a + e.y, 0) / n })
}
const walk = (g, dx, dy, dt) => {
  const m = Math.hypot(dx, dy); if (m < .01) return
  const px = g.x, py = g.y; g.fx = dx / m; g.fy = dy / m
  g.x = clamp(px + g.fx * SPEED * dt, 12, W - 12); g.y = clamp(py + g.fy * SPEED * dt, 12, H - 12)
  if (g.x === px && g.y === py) return
  const R = g.rope, l = R.at(-1); if (!l || Math.hypot(g.x - l[0], g.y - l[1]) >= GAP) R.push([g.x, g.y])
  while (R.length > ROPE / GAP) R.shift()
  for (let i = 0; i < R.length - 9; i++) if (cross(px, py, g.x, g.y, ...R[i], ...R[i + 1]) >= 0 || (R.length - i > 14 && Math.hypot(g.x - R[i][0], g.y - R[i][1]) < K.pad)) { close(g, i); break }
}
const chase = (g, e, dt) => {
  const dx = g.x - e.x, dy = g.y - e.y, d = Math.hypot(dx, dy) || 1; let vx = dx / d, vy = dy / d
  for (const o of g.ghosts) if (o !== e) { const ax = e.x - o.x, ay = e.y - o.y, q = Math.hypot(ax, ay); if (q < 24 && q > 0) { const f = (24 - q) / 24 * 1.3; vx += ax / q * f; vy += ay / q * f } }
  const m = Math.hypot(vx, vy) || 1; vx /= m; vy /= m
  e.held = Math.max(0, e.held - dt)
  if (K.on) {
    let b = 1e9, nx = 0, ny = 0
    for (let i = 0; i < g.rope.length - 2; i++) { const p = g.rope[i], ax = e.x - p[0], ay = e.y - p[1], q = ax * ax + ay * ay; if (q < b) { b = q; nx = ax; ny = ay } }
    b = Math.sqrt(b)
    if (b < K.keep && b > 0) {
      nx /= b; ny /= b; const into = vx * nx + vy * ny
      if (into < 0) { let tx = -ny, ty = nx; const s = vx * tx + vy * ty; const w = Math.abs(s) > .25 ? Math.sign(s) : e.hand; vx = tx * w * K.slide; vy = ty * w * K.slide; e.held = .15 }
      const push = (K.keep - b) * 8 * dt; e.x += nx * push; e.y += ny * push
    }
  }
  if (e.stun > 0) { e.stun -= dt; vx = -dx / d * .9; vy = -dy / d * .9 }
  const s = e.sp * Math.min(1, e.age / .5); e.age += dt
  e.x = clamp(e.x + vx * s * dt, 6, W - 6); e.y = clamp(e.y + vy * s * dt, 6, H - 6); e.vx = vx; e.vy = vy
}
export const tick = (g, dx, dy, dt) => {
  if (g.state !== 'play') return
  g.t += dt; walk(g, dx, dy, dt)
  if (g.t >= g.next && g.t < NIGHT - 2) { for (const [x, y, w] of spots(g, waveSize(g.t))) g.marks.push({ x, y, at: g.t + 1 + w, from: g.t + w }); g.wave++; g.next = g.t + waveGap(g.t) }
  g.marks = g.marks.filter(m => { if (g.t < m.at) return true; born(g, m.x, m.y, ghostSpeed(g.t) * (.82 + g.r() * .36)); return false })
  for (const e of g.ghosts) chase(g, e, dt)
  const hit = g.ghosts.find(e => e.age > .25 && Math.hypot(e.x - g.x, e.y - g.y) < TOUCH)
  if (hit) { g.state = 'lost'; g.hit = hit; return }
  if (g.t >= NIGHT) g.state = 'won'
}
