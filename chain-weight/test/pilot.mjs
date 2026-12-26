import { R, wrap } from '../js/core.js'
const DT = 1 / 120
const whirl = (g, m, x, z, r = .62, w = 9) => { m.p = (m.p || 0) + w * DT; return { x: x + Math.cos(m.p) * r, z: z + Math.sin(m.p) * r } }
const clampA = w => Math.sign(w) * Math.min(1.1, Math.abs(w))
export const bots = {
  idle: () => ({ x: 0, z: 3.2 }),
  spinHere: (g, m) => whirl(g, m, 0, 3.2),
  spinClose: (g, m) => whirl(g, m, g.giant.x, g.giant.z + 2.6),
  spinHug: (g, m) => { const a = Math.atan2(g.hand.x - g.giant.x, g.hand.z - g.giant.z); return whirl(g, m, g.giant.x + Math.sin(a) * 2.3, g.giant.z + Math.cos(a) * 2.3) },
  random: (g, m) => { if (!m.n || m.n-- < 1) { m.n = 30; m.q = { x: (Math.random() * 2 - 1) * R.ax, z: Math.random() * 7 - 2.5 } } return m.q },
  late: (g, m) => {
    m.log ??= []; m.log.push(JSON.stringify({ b: g.giant, h: g.hand })); if (m.log.length > 24) m.log.shift()
    if (g.giant.tm < DT * 2 || !m.see || m.k++ % 6 === 0) { m.k = m.k || 1; m.see = JSON.parse(m.log[0]) } const b = m.see.b, h = g.hand
    let a = Math.atan2(h.x - b.x, h.z - b.z), dist = 2.75, r = .6
    if (b.wound >= 0) { const w = wrap(b.face + b.wound * Math.PI / 3 - a); if (Math.abs(w) > .3) { a += clampA(w); m.w = Math.abs(w) } }
    if (b.mode === 'wind' || b.mode === 'swing') { dist = 3.9; for (const q of [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2, 1.5, -1.5]) { const px = b.x + Math.sin(a + q) * 3.7, pz = b.z + Math.cos(a + q) * 3.7; if (Math.abs(px) < R.ax - .4 && pz > R.z0 + .4 && pz < R.z1 - .3) { a += q; break } } }
    if (b.mode === 'stuck' || b.mode === 'stag' || b.mode === 'kneel') dist = b.wound >= 0 && b.mode !== 'kneel' && m.w > .5 ? 3 : 2.3
    let x = b.x + Math.sin(a) * dist, z = b.z + Math.cos(a) * dist
    x = Math.max(-R.ax + .5, Math.min(R.ax - .5, x)); z = Math.max(R.z0 + .4, Math.min(R.z1 - .4, z))
    if (b.mode === 'up' && b.tm > .28 && Math.hypot(h.x - b.aim.x, h.z - b.aim.z) < 2.1) {
      let best = -9, bx = x, bz = z
      for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6, px = b.aim.x + Math.cos(q) * 2.3, pz = b.aim.z + Math.sin(q) * 2.3; if (Math.abs(px) > R.ax - .1 || pz < R.z0 + .1 || pz > R.z1 - .1 || Math.hypot(px - b.x, pz - b.z) < 1.9) continue; const v = -Math.hypot(px - h.x, pz - h.z) - .35 * Math.hypot(px - x, pz - z); if (v > best) { best = v; bx = px; bz = pz } }
      return whirl(g, m, bx, bz, .25)
    }
    return whirl(g, m, x, z, r)
  }
}
