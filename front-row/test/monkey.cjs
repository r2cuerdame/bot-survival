const pw = require(process.env.PLAYWRIGHT || 'playwright'), [, , url, wide = '390', secs = '30'] = process.argv
;(async () => {
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] }), c = await b.newContext({ viewport: { width: +wide, height: +wide === 390 ? 844 : 568 }, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  await p.goto(url); await p.waitForFunction(() => window.__row); const d = await c.newCDPSession(p), send = (type, touchPoints) => d.send('Input.dispatchTouchEvent', { type, touchPoints }), R = n => Math.random() * n
  const until = Date.now() + secs * 1000, seen = {}; let slide = 0, n = 0
  while (Date.now() < until) {
    const a = { x: R(+wide), y: R(500), id: 1 }, z = { x: R(+wide), y: R(500), id: 2 }, two = R(1) < .3; await send('touchStart', [a]); if (two) await send('touchStart', [a, z])
    for (let i = 0; i < 5; i++) { a.x = Math.max(0, Math.min(+wide, a.x + R(60) - 30)); a.y = Math.min(560, a.y + R(50) - 6); await send('touchMove', two ? [a, z] : [a]); await p.waitForTimeout(8) }
    await send(R(1) < .15 ? 'touchCancel' : 'touchEnd', []); n++; await p.waitForTimeout(R(500))
    const s = await p.evaluate(() => window.__row.state); seen[s.state + s.why] = (seen[s.state + s.why] || 0) + 1
    if (s.birds.flat().some(v => !Number.isFinite(v))) bad.push('NaN'); slide = s.state === 'slide' ? slide || s.t : 0; if (slide && s.t - slide > 12) { bad.push('stuck'); break }
  }
  const s = await p.evaluate(() => window.__row.state); console.log('monkey', wide, bad.length ? 'FAIL' : 'PASS', 'drags', n, 'runs', s.runs, JSON.stringify(seen), bad); await b.close(); process.exit(bad.length ? 1 : 0)
})()
