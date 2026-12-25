const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', first = '1'] = process.argv
;(async () => {
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] }), c = await b.newContext({ viewport: { width: +wide, height: +wide === 390 ? 844 : 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  await p.goto(url); await p.waitForFunction(() => window.__copier); const cdp = await c.newCDPSession(p), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
  let seed = +first * 77; const rnd = n => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * n, seen = {}, end = Date.now() + 35000; let n = 0, i = 0
  while (Date.now() < end) {
    if (n++ % 9 === 0) await p.evaluate(i => window.__copier.load(i), i++ % 5)
    const A = { x: rnd(+wide), y: 60 + rnd(300), id: 0 }, B = { x: rnd(+wide), y: 60 + rnd(300), id: 1 }, two = rnd(1) < .3, d = (rnd(1) < .7 ? 1 : -1) * (4 + rnd(40))
    await send('touchStart', [A]); if (two) await send('touchStart', [A, B])
    for (let k = 0; k < 12; k++) { A.y += d * (.5 + rnd(1)); B.y -= d; await send('touchMove', two ? [A, B] : [A]); await p.waitForTimeout(12) }
    await send(rnd(1) < .25 ? 'touchCancel' : 'touchEnd', []); if (rnd(1) < .15) await p.locator('#again').click()
    if (await p.locator('#next').isVisible() && rnd(1) < .5) await p.locator('#next').click({ timeout: 1500 }).catch(() => {})
    const s = await p.evaluate(() => window.__copier.state); seen[s.mode] = (seen[s.mode] || 0) + 1; if (!(s.y >= s.top - 1 && s.y <= 620)) bad.push('line ' + s.y)
  }
  const ms = await p.evaluate(() => new Promise(r => { const a = []; let l = performance.now(); const f = n => { a.push(n - l); l = n; a.length < 120 ? requestAnimationFrame(f) : r(a.sort((x, y) => x - y)[113]) }; requestAnimationFrame(f) }))
  console.log('monkey', wide, 'drags', n, JSON.stringify(seen), 'frame p95', ms.toFixed(1), bad.length ? 'FAIL' : 'PASS', bad.slice(0, 5)); await b.close(); process.exit(bad.length ? 1 : 0)
})()
