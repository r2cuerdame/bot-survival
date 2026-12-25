import * as C from '../js/core.js'
const N = +process.argv[2] || 200, only = process.argv[3], DT = 1 / 60
if (process.argv.includes('nowall')) C.wall.on = false
const danger = (g, a, horizon = .7) => {
  let s = 0; const vx = Math.cos(a) * C.SPEED, vy = Math.sin(a) * C.SPEED
  for (let k = 1; k <= 5; k++) {
    const t = horizon * k / 5, x = Math.max(12, Math.min(C.W - 12, g.x + vx * t)), y = Math.max(12, Math.min(C.H - 12, g.y + vy * t))
    for (const e of g.ghosts) { const ex = e.x + e.vx * e.sp * t, ey = e.y + e.vy * e.sp * t, d = Math.hypot(ex - x, ey - y); s += d < 24 ? 60 / k : d < 60 ? (60 - d) / 24 / k : 0 }
    for (const m of g.marks) if (Math.hypot(m.x - x, m.y - y) < 36) s += 3
    const w = Math.min(x, C.W - x, y, C.H - y); if (w < 40) s += (40 - w) / 40
  }
  return s
}
const pick = (g, want, w) => { let b = 1e9, r = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, q = danger(g, a) + w * (1 - Math.cos(a - want)); if (q < b) { b = q; r = a } } return r }
export const ringer = greed => { let phase = 0; return g => {
  const near = g.ghosts.filter(e => Math.hypot(e.x - g.x, e.y - g.y) < 210)
  if (near.length < greed) { const a = Math.atan2(C.H / 2 - g.y, C.W / 2 - g.x); return pick(g, a + 1.1, .5) }
  let best = near[0], n = -1; for (const e of near) { const k = near.filter(o => Math.hypot(o.x - e.x, o.y - e.y) < 62).length; if (k > n) { n = k; best = e } }
  const pack = near.filter(o => Math.hypot(o.x - best.x, o.y - best.y) < 62), cx = pack.reduce((s, e) => s + e.x, 0) / n, cy = pack.reduce((s, e) => s + e.y, 0) / n
  const rad = Math.min(95, 38 + Math.max(...pack.map(e => Math.hypot(e.x - cx, e.y - cy)))), ax = g.x - cx, ay = g.y - cy, d = Math.hypot(ax, ay), th = Math.atan2(ay, ax)
  if (!phase) phase = Math.sin(Math.atan2(g.fy, g.fx) - th) >= 0 ? 1 : -1
  if (d > rad * 2) phase = 0
  return pick(g, th + (phase || 1) * (1.57 + Math.max(-1.2, Math.min(1.2, (d - rad) / 40))), 6)
} }
const bots = {
  still: () => () => null,
  random: () => { let a = 0; return () => a += (Math.random() - .5) * 1.6 },
  flee: () => g => pick(g, Math.atan2(C.H / 2 - g.y, C.W / 2 - g.x) + 1.2, .3),
  spin30: () => g => g.t * C.SPEED / 30,
  spin60: () => g => g.t * C.SPEED / 60,
  spin90: () => g => g.t * C.SPEED / 90,
  greed1: () => ringer(1), greed3: () => ringer(3), greed5: () => ringer(5), greed8: () => ringer(8), greed12: () => ringer(12)
}
const med = a => a.sort((x, y) => x - y)[a.length >> 1]
if (process.argv[1].endsWith('bots.mjs')) for (const [name, make] of Object.entries(bots)) {
  if (only && only !== 'nowall' && only !== name) continue
  const T = [], S = [], M = []; let won = 0, rings = 0, caught = 0
  for (let s = 0; s < N; s++) {
    const g = C.newRun(s * 77 + 5), bot = make(); let a = null, q = [], k = 0
    while (g.state === 'play') { if (k++ % 6 === 0) q.push(bot(g)); if (q.length > 2) a = q.shift(); const j = a === null ? 0 : a + Math.sin(k * .13 + s) * .12; C.tick(g, a === null ? 0 : Math.cos(j), a === null ? 0 : Math.sin(j), DT); g.events.length = 0 }
    T.push(g.t); S.push(g.score); M.push(g.best); won += g.state === 'won'; rings += g.rings; caught += g.caught
  }
  console.log(name.padEnd(8), 'dawn', (won / N * 100).toFixed(0).padStart(3) + '%', 'time', med(T).toFixed(1).padStart(5), 'score', String(med(S)).padStart(5), 'p90', S[Math.floor(N * .9)], 'biggest', med(M), 'per ring', (caught / rings || 0).toFixed(1))
}
