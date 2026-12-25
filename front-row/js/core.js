export const W = 390, H = 692, R = 23, START = { x: 195, y: 118 }, NEED = 6, FLOCK = 9, BAND = 76, PULL = 3.1, MAXPULL = 175
const DRAG = 430, BOUNCE = .82, STEP = 1 / 240, WALL = 14
export const random = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32 }
export const newRun = seed => {
  const r = random(seed)
  return { seed, shape: [r() * 6.3, 12 + r() * 14, r() * 6.3, 5 + r() * 6, (r() - .5) * 44], birds: [], left: FLOCK, score: 0, seats: 0, state: 'aim', why: '', hits: [], t: 0 }
}
export const edge = (g, x) => { const s = g.shape, u = (x - W / 2) / W; return 552 + Math.sin(u * 5 + s[0]) * s[1] + Math.sin(u * 13 + s[2]) * s[3] + u * s[4] }
export const speedFor = pull => Math.sqrt(2 * DRAG * Math.min(MAXPULL, pull) * PULL)
export const launch = (g, ax, ay) => {
  const pull = Math.hypot(ax, ay)
  if (g.state !== 'aim' || pull < 12 || !g.left) return false
  const v = speedFor(pull)
  g.birds.push({ id: FLOCK - g.left, x: START.x, y: START.y, vx: ax / pull * v, vy: ay / pull * v, seated: false, face: Math.atan2(ay, ax), pts: 0 })
  g.left--; g.state = 'slide'; g.t = 0
  return true
}
export const inRow = (g, b) => b.y > edge(g, b.x) - BAND
export const worth = (g, b) => { const d = edge(g, b.x) - b.y; return d < 9 ? 20 : Math.max(1, 10 - Math.floor(d / 9)) }
export const tick = g => {
  if (g.state !== 'slide') return
  g.t += STEP; let live = false
  for (const b of g.birds) {
    const v = Math.hypot(b.vx, b.vy)
    if (!v) continue
    const n = Math.max(0, v - DRAG * STEP), k = n / v
    b.x += (b.vx + b.vx * k) / 2 * STEP; b.y += (b.vy + b.vy * k) / 2 * STEP; b.vx *= k; b.vy *= k
    if (n) live = true
    if (b.x < WALL + R && b.vx < 0) { b.x = WALL + R; b.vx *= -.6 }
    if (b.x > W - WALL - R && b.vx > 0) { b.x = W - WALL - R; b.vx *= -.6 }
    if (b.y < 60 && b.vy < 0) { b.y = 60; b.vy *= -.6 }
  }
  for (let i = 0; i < g.birds.length; i++) for (let j = i + 1; j < g.birds.length; j++) {
    const a = g.birds[i], b = g.birds[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1
    if (d >= 2 * R) continue
    const nx = dx / d, ny = dy / d, o = (2 * R - d) / 2 + .01, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
    a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o
    if (rel > 0) { const p = rel * (1 + BOUNCE) / 2; a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny; g.hits.push({ v: rel, x: a.x + nx * R, y: a.y + ny * R, a: a.id, b: b.id }) }
    live = true
  }
  const wet = g.birds.find(b => b.y > edge(g, b.x))
  if (wet) { g.state = 'lost'; g.why = 'wet'; g.wet = wet; return }
  if (!live) settle(g)
}
const settle = g => {
  g.seats = 0; g.score = 0
  for (const b of g.birds) { const was = b.seated; b.vx = b.vy = 0; b.seated = inRow(g, b); b.pts = b.seated ? worth(g, b) : 0; b.fresh = b.seated && !was; if (b.seated) { g.seats++; g.score += b.pts } }
  g.state = g.seats >= NEED ? 'won' : g.left + g.seats < 1 || (!g.left) ? 'lost' : 'aim'
  if (g.state === 'lost') g.why = 'few'
  if (g.state === 'won') g.score += g.left * 10
}
export const finish = g => { while (g.state === 'slide') tick(g); return g }
export const clone = g => ({ ...g, birds: g.birds.map(b => ({ ...b })), hits: [] })
