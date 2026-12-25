const pw = require(process.env.PLAYWRIGHT || 'playwright'), [, , url, dir] = process.argv
;(async () => {
  const { best } = await import('./plan.mjs'), size = { width: 390, height: 844 }, b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] }), c = await b.newContext({ viewport: size, hasTouch: true, isMobile: true, recordVideo: { dir, size } }), p = await c.newPage(), d = await c.newCDPSession(p)
  const st = () => p.evaluate(() => window.__row.state), wait = ms => p.waitForTimeout(ms), send = (type, x, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), until = async f => { for (;;) { const s = await st(); if (f(s)) return s; await wait(25) } }
  const drag = async ([ax, ay]) => { const s = await st(), X = s.ox + 195 * s.k, Y = s.oy + 150 * s.k; await send('touchStart', X, Y); for (let i = 1; i <= 22; i++) { const q = 1 - (1 - i / 22) ** 2; await send('touchMove', X + ax * s.k * q, Y + ay * s.k * q); await wait(16) } await wait(180); await send('touchEnd'); return until(s => s.state !== 'slide') }
  await p.goto(url + '?seed=4'); await p.waitForFunction(() => window.__row); await wait(1500); let s
  for (let q = 0; q < 3; q++) { await drag(best(await p.evaluate(() => window.__row.game), 5 + q, .2, .02)); await wait(350) }
  await drag([4, 157]); await until(s => s.over); await wait(1300)
  for (let n = 0; n < 6; n++) {
    await send('touchStart', 150, 300); await send('touchEnd'); await wait(450)
    for (let q = 0; q < 9; q++) { s = await drag(best(await p.evaluate(() => window.__row.game), 40 + n * 10 + q, .15, .02)); if (s.state !== 'aim') break; await wait(300) }
    await until(s => s.over); await wait(s.state === 'won' ? 2500 : 1000); if (s.state === 'won') break
  }
  console.log('film', s.state, s.score); await c.close(); await b.close()
})()
