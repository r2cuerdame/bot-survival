export const pilot = async (p, { secs = 30, shot = async () => { }, every = 3 } = {}) => {
  await p.evaluate(() => {
    const f = document.getElementById('c'), send = (t, x, y) => f.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); let X = 200, Y = 500, down = false
    const go = () => {
      const s = __ff.state, g = __ff.game; if (s.mode === 'play') {
        if (!s.finger) { X = 200; Y = 400; send('pointerdown', X, Y); down = true }
        const p = g.p; let best = -1e9, bx = p.x, by = p.y
        for (let i = 0; i < 17; i++) for (const L of i ? [18, 46] : [0]) {
          const a = i / 16 * 6.283, x = Math.max(14, Math.min(376, p.x + Math.cos(a) * L)), y = Math.max(g.top, Math.min(g.bottom, p.y + Math.sin(a) * L)); let v = -Math.hypot(x - 195, y - g.floor * .7) * .03 - L * .01
          if (p.bloom > .6) { v = 0; for (const s of g.sparks) if (Math.hypot(s.x + s.vx * .1 - x, s.y + s.vy * .1 - y) < 40) v++; for (const c of g.core) v -= Math.hypot(c.x - x, c.y - y) * .25 }
          else { for (const s of g.sparks) for (const q of [.06, .16, .3, .48]) { const k = Math.min(1, q * 420 / Math.max(L, 1)), d = Math.hypot(s.x + s.vx * q - p.x - (x - p.x) * k, s.y + s.vy * q - p.y - (y - p.y) * k); if (d < 12) v -= 60 / (q + .2); else if (d < 18) v -= 14; else if (d < 28 && !s.grz) v += .4 } for (const c of g.core) if (Math.hypot(c.x - x, c.y - y) < 80) v -= 200; for (const s of g.shells) if (Math.hypot(s.tx - x, s.ty - y) < 40) v -= 30 }
          if (v > best) { best = v; bx = x; by = y }
        }
        const dx = bx - p.x, dy = by - p.y, d = Math.hypot(dx, dy), m = Math.min(d, 7); if (d > .5) { X += dx / d * m * s.scale / 1.25; Y += dy / d * m * s.scale / 1.25; send('pointermove', X, Y) }
      }
      window.__raf = requestAnimationFrame(go)
    }; go()
  })
  const t0 = Date.now(), taken = {}; let s, f0 = (await p.evaluate(() => __ff.state)).frames
  const want = [['bloom', s => s.bloom > 1.5 && s.bloom < 2.9], ['boss', s => s.phase === 'boss' && s.sparks > 45], ['act2', s => s.act === 1 && s.sparks > 45], ['bossbloom', s => s.phase === 'boss' && s.bloom > .8], ['act3', s => s.act === 2 && s.sparks > 60], ['busy', s => s.sparks > 90]]
  while (Date.now() - t0 < secs * 1000) { s = await p.evaluate(() => __ff.state); if (s.ended) break; for (const [k, f] of want) if (!taken[k] && f(s)) { taken[k] = 1; await shot(k) } await p.waitForTimeout(60) }
  await p.evaluate(() => cancelAnimationFrame(window.__raf)); return { fps: Math.round((s.frames - f0) / (Date.now() - t0) * 1000), ...s }
}
