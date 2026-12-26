export const plan = p => p.evaluate(() => {
  const g = __two.game, W = 390, G = g.G, r = document.getElementById('c').getBoundingClientRect(), u = r.width / W, out = (x, y, a, l, why) => { const c = Math.cos(a), s = Math.sin(a), f = (px, py) => [Math.max(3, Math.min(r.width - 3, px * u)) + r.left, Math.max(3, Math.min(r.height - 3, py * u)) + r.top]; return { a: f(x - c * l, y - s * l), b: f(x + c * l, y + s * l), why } }
  if (g.freeze > 0 || __two.view.tear) return null
  if (g.phase === 'pick' || g.phase === 'title' || g.phase === 'over' || g.phase === 'win') { const b = g.bodies.find(b => b.still); return b ? out(b.x, b.y, -.35, b.tw * .62, b.kind) : null }
  if (g.boss?.open) return out(g.boss.x, g.boss.y, -.62, g.boss.R * 1.35, 'finish')
  if (g.full && g.bodies.filter(b => !b.crumb && b.y > 20).length > (g.phase === 'boss' ? 1 : 3)) return out(W / 2, g.H * .42, -.4, 190, 'sever')
  let best = null, top = .6
  for (const b of g.bodies) {
    if (b.crumb || b.hot || b.y < 130 || !['rock', 'ember'].includes(b.kind)) continue; const low = Math.max(0, (b.y - G * .45) / G) * 7, by = b.y + b.vy * .07; if (b.kind === 'ember') { const n = g.bodies.filter(t => t.kind === 'iron' && Math.hypot(t.x - b.x, t.y - b.y) < 130).length, v = b.y > G - 125 ? -5 : n * 3 + low; if (v > top) { top = v; best = out(b.x, by, 1.57, b.r * 1.8, 'ember') } continue }
    for (const i of [6, 5, 7, 4, 8, 3, 9, 2, 10, 1, 11, 0]) { const a = i / 12 * Math.PI; let v = low; for (const s of [1, -1]) { const nx = -Math.sin(a) * s, ny = Math.cos(a) * s; let k = 0; for (const t of g.bodies) { if (t === b || t.crumb || t.hot) continue; const dx = t.x - b.x, dy = t.y - b.y, al = dx * nx + dy * ny, sd = Math.abs(dx * ny - dy * nx); if (al > 0 && al < 430 && sd < (t.kind === 'boss' ? t.R : t.r + b.r * .55)) k += { iron: 3, boss: 5, ember: 3 }[t.kind] || 1.4 } v += k; if (!k && ny > -.2) { const x = b.x + nx * (G - b.y) / (ny + .2); if (x > -30 && x < W + 30) v -= 7 } } if (v > top) { top = v; best = out(b.x, by, a, b.r * 1.8, 'cut') } }
  } return best
})
export const drive = async (p, { ms = 60000, touch, shot, stop, rest = 150, act }) => {
  const end = Date.now() + ms; let last = null
  while (Date.now() < end) {
    const s = await p.evaluate(() => __two.state); if (stop?.(s)) return s; await act?.(s); const m = await plan(p); if (!m) { await p.waitForTimeout(30); continue } if (['title', 'card'].includes(m.why)) { await p.waitForTimeout(500); await shot?.(m.why + (s.act || '') + s.runs) }
    const P = k => ({ x: m.a[0] + (m.b[0] - m.a[0]) * k, y: m.a[1] + (m.b[1] - m.a[1]) * k, id: 1 }); await touch('touchStart', [P(0)]); for (let i = 1; i <= 6; i++) await touch('touchMove', [P(i / 6)]); await touch('touchEnd', []); await shot?.(m.why); last = m; await p.waitForTimeout(rest)
  } return p.evaluate(() => __two.state)
}
