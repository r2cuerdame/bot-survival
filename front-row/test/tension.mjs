import * as C from '../js/core.js'
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r())
for (const [name, len, ang] of [['novice', .12, .06], ['normal', .06, .03], ['good', .03, .015]]) {
  let shots = 0, close = 0, bumped = 0, saved = 0, time = 0, runs = 600, wet = 0, slight = 0, others = 0; const first = []
  for (let i = 0; i < runs; i++) {
    const g = C.newRun(i * 31 + 9), r = C.random(i + 77); let first0 = 0
    while (g.state === 'aim') {
      let top = -1, p; for (let n = 0; n < 12; n++) { const x = 45 + r() * 300, y = C.edge(g, x) - C.BAND / 2, d = Math.min(400, ...g.birds.map(b => Math.hypot(b.x - x, b.y - y))); if (d > top) { top = d; p = [x, y] } }
      const k = 1 + gauss(r) * len, t = gauss(r) * ang, a = [(p[0] - 195) / C.PULL * k, (p[1] - C.START.y) / C.PULL * k], q = [a[0] * Math.cos(t) - a[1] * Math.sin(t), a[0] * Math.sin(t) + a[1] * Math.cos(t)]
      const was = new Set(g.birds.filter(b => b.seated).map(b => b.id)), short = g.birds.filter(b => !b.seated).map(b => b.id)
      C.launch(g, ...q); const id = g.birds.at(-1).id; C.finish(g); shots++; time += g.t + 1.3
      if (g.hits.length) bumped++; g.hits.length = 0
      if (g.birds.some(b => b.seated && !was.has(b.id) && short.includes(b.id))) saved++
      if (g.birds.some(b => Math.abs(C.edge(g, b.x) - b.y) < 20 && (b.id === id || b.fresh))) close++
      if (g.why === 'wet') { wet++; if (g.wet.id !== id) others++; if (Math.hypot(g.wet.vx, g.wet.vy) ** 2 / 860 < 25) slight++ }
    }
    first.push(time)
  }
  console.log(name, 'sec per run', (time / runs).toFixed(1), '| throws ending within 20 of the edge or over it', (close / shots * 100).toFixed(0) + '%', '| touching another', (bumped / shots * 100).toFixed(0) + '%', '| short one pushed in', (saved / shots * 100).toFixed(1) + '%', '| falls: seated one knocked off', (others / wet * 100).toFixed(0) + '%', 'by less than a body', (slight / wet * 100).toFixed(0) + '%')
}
