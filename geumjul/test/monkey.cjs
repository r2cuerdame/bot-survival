const pw = require(process.env.PLAYWRIGHT || 'playwright'), [, , url, wide = '390', secs = '40'] = process.argv
;(async () => {
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] }), h = +wide === 390 ? 844 : 568, c = await b.newContext({ viewport: { width: +wide, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  await p.goto(url); await p.waitForFunction(() => window.__geum); const d = await c.newCDPSession(p), send = (type, touchPoints) => d.send('Input.dispatchTouchEvent', { type, touchPoints }), R = n => Math.random() * n
  const until = Date.now() + secs * 1000; let n = 0, rings = 0, held = 0
  while (Date.now() < until) {
    const a = { x: R(+wide), y: R(h - 70), id: 1 }, z = { x: R(+wide), y: R(h - 70), id: 2 }, two = R(1) < .3; await send('touchStart', [a]); if (two) await send('touchStart', [a, z])
    for (let i = 0, q = R(6.28), w = R(.5) - .25; i < 10 + R(30); i++, q += w) { a.x = Math.max(1, Math.min(+wide - 1, a.x + Math.cos(q) * 9)); a.y = Math.max(1, Math.min(h - 1, a.y + Math.sin(q) * 9)); await send('touchMove', two ? [a, z] : [a]); await p.waitForTimeout(12) }
    await send(R(1) < .2 ? 'touchCancel' : 'touchEnd', []); n++; await p.waitForTimeout(R(200))
    const s = await p.evaluate(() => window.__geum.state); rings += s.rings > 0; if (s.finger) held++; if (![s.x, s.y, s.score].every(Number.isFinite)) bad.push('NaN')
  }
  const s = await p.evaluate(() => window.__geum.state); if (held) bad.push('finger stuck ' + held); if (s.runs < 2) bad.push('no restart'); console.log('monkey', wide, bad.length ? 'FAIL' : 'PASS', 'drags', n, 'runs', s.runs, 'best', s.best, bad); await b.close(); process.exit(bad.length ? 1 : 0)
})()
