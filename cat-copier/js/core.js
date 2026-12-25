export const W = 390, H = 620, ROW = 2, ROWS = H / ROW, R = 11
const soft = Math.asin(.85)
export const xAt = (o, t) => o.cx + o.amp * Math.asin(.85 * Math.sin(Math.PI * 2 * (t / o.per + o.ph))) / soft
export const half = (o, y) => {
  const d = y - o.y0, L = o.y1 - o.y0
  if (d < 0 || d > L) return 0
  if (o.kind === 'cactus') return d < 14 ? 6 + d * .75 : d > L - 10 ? 16.5 - (d - L + 10) * .5 : 16.5
  if (d < 46) return 27 * Math.sqrt(Math.max(.12, 1 - ((d - 24) / 26) ** 2))
  const b = 19 + 6 * Math.min(1, (d - 46) / (L - 46))
  return d > L - 12 ? b + 3 : b
}
const poly = (p, kind) => p.map((a, i) => [...a, ...p[(i + 1) % p.length], kind])
export const segments = (level, T) => {
  const out = []
  for (const b of level.fixed) out.push(...poly(b.pts, b.kind === 'pin' ? 'cactus' : 'fixed'))
  for (const o of level.things) {
    const l = [], r = [], a = Math.ceil(o.y0 / ROW), b = Math.floor(o.y1 / ROW)
    for (let i = a; i <= b && i < ROWS; i++) { if (T[i] < 0) break; const x = xAt(o, T[i]), h = half(o, i * ROW); l.push([x - h, i * ROW]); r.push([x + h, i * ROW]) }
    if (l.length > 1) out.push(...poly([...r, ...l.reverse()], o.kind))
  }
  return out
}
export const roll = (level, T) => {
  const segs = segments(level, T), bins = Array.from({ length: 32 }, () => [])
  for (const s of segs) { const a = Math.max(0, Math.floor((Math.min(s[1], s[3]) - R - 4) / 20)), b = Math.min(31, Math.floor((Math.max(s[1], s[3]) + R + 4) / 20)); for (let i = a; i <= b; i++) bins[i].push(s) }
  let [x, y] = level.mouse, vx = level.push ?? 40, vy = 0, still = 0, spin = 0, hit = 0
  const path = [[x, y, 0, 0]], h = 1 / 480, dir = Math.sign(vx)
  const end = (win, why) => ({ win, why, path, x, y })
  for (let n = 1; n < 480 * 16; n++) {
    vy += 900 * h; vx *= 1 - .25 * h; vy *= 1 - .25 * h
    x += vx * h; y += vy * h; hit = 0
    if (x < R) { x = R; vx = Math.abs(vx) * .2 } if (x > W - R) { x = W - R; vx = -Math.abs(vx) * .2 }
    for (const s of bins[Math.max(0, Math.min(31, Math.floor(y / 20)))]) {
      const ex = s[2] - s[0], ey = s[3] - s[1], q = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey || 1)))
      const dx = x - s[0] - ex * q, dy = y - s[1] - ey * q, d = Math.hypot(dx, dy)
      if (d >= R || d === 0) continue
      if (s[4] === 'cactus') { path.push([x, y, spin, 0]); return end(false, 'cactus') }
      const a = dx / d, b = dy / d, v = vx * a + vy * b; x += a * (R - d); y += b * (R - d)
      if (v < 0) { const k = v < -120 ? 1.22 : 1; vx -= k * v * a; vy -= k * v * b; hit = Math.max(hit, -v) }
    }
    spin += vx * h / R
    if (n % 8 === 0) path.push([x, y, spin, hit])
    if (Math.hypot(x - level.cheese[0], y - level.cheese[1]) < R + 17) { path.push([x, y, spin, 0]); return end(true, 'cheese') }
    if (y > H + 30) return end(false, 'fall')
    still = Math.hypot(vx, vy) < 9 ? still + h : 0
    if (still > .7) return end(false, 'stuck')
  }
  return end(false, 'stuck')
}
export const fresh = () => new Float64Array(ROWS).fill(-1)
export const plan = (t0, legs) => {
  const T = fresh(); let t = t0, y = 0
  for (const g of legs) { t += g.wait || 0; for (; y < Math.min(H, g.to); y += ROW) { T[y / ROW] = t; t += ROW / g.v } }
  return T
}
