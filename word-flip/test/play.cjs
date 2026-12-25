const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', engine = 'chromium', shots = ''] = process.argv
;(async () => {
  const { solve } = await import('../js/hangul.js')
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] })
  const c = await b.newContext({ viewport: { width: +wide, height: +wide === 390 ? 844 : 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  if (engine === 'webkit') await c.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined })
  const p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
  await p.goto(url); await p.waitForFunction(() => window.__wordFlip); await p.evaluate(() => document.fonts.ready)
  const st = () => p.evaluate(() => window.__wordFlip.state), spot = i => p.evaluate(k => window.__wordFlip.spot(k), i)
  const shot = async n => { if (shots) await p.screenshot({ path: `${shots}/${engine[0]}${wide}-${n}.png` }) }
  const cdp = engine === 'chromium' ? await c.newCDPSession(p) : null
  const touch = async (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }) : type === 'touchStart' ? (await p.mouse.move(x, y), p.mouse.down()) : type === 'touchMove' ? p.mouse.move(x, y) : p.mouse.up()
  const tap = async (x, y) => { await touch('touchStart', x, y); await p.waitForTimeout(40); await touch('touchEnd') }
  await p.waitForTimeout(1400); await shot('title')
  await p.locator('#go').click()
  let ok = true
  for (let s = 0; s < 6; s++) {
    await p.waitForTimeout(s ? 500 : 2600); await shot(`${s + 1}a`)
    const t0 = Date.now(); let n = 0
    while (Date.now() - t0 < 45000) {
      const a = await st(); if (a.done) break
      const path = solve([...a.words], a.at)
      if (a.busy || a.inside || !path.length) { await p.waitForTimeout(60); continue }
      const m = path[0], A = await spot(m.i)
      if (m.kind === 'flip') await tap(...A)
      else { const B = await spot(m.j); await touch('touchStart', ...A); for (let k = 1; k <= 8; k++) { await touch('touchMove', A[0] + (B[0] - A[0]) * k / 8 + 20 * Math.sin(k / 8 * 3.14), A[1] + (B[1] - A[1]) * k / 8); await p.waitForTimeout(16); if (k === 4 && !n) await shot(`${s + 1}b`) } await touch('touchEnd') }
      n++; await p.waitForTimeout(700); if (n < 3) await shot(`${s + 1}c${n}`)
    }
    const a = await st(); ok &&= a.done
    await p.waitForTimeout(1000); await shot(`${s + 1}z`)
    console.log(engine, wide, 'stage', s + 1, a.done ? 'clear' : 'FAIL', 'moves', a.count, a.words, ((Date.now() - t0) / 1000).toFixed(1) + 's')
    await p.locator('#next').click()
  }
  console.log(ok && !bad.length ? 'PASS' : 'FAIL', bad); await b.close(); process.exit(ok && !bad.length ? 0 : 1)
})()
