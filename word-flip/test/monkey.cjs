const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', seed = '1'] = process.argv
let r = +seed * 7919 + 1; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647)
;(async () => {
  const { solve } = await import('../js/hangul.js')
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] })
  const H = +wide === 390 ? 844 : 568, c = await b.newContext({ viewport: { width: +wide, height: H }, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  await p.addInitScript(() => localStorage.setItem('wordFlip.cleared', '[0,1,2,3,4]'))
  await p.goto(url); await p.waitForFunction(() => window.__wordFlip); await p.locator('#go').click()
  const d = await c.newCDPSession(p), send = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
  const spot = i => p.evaluate(k => window.__wordFlip.spot(k), i)
  let n = 0, wins = 0, dead = 0; let turn = 0, hop = Date.now(); const t0 = Date.now(), seen = new Set(), won = new Set(), from = +seed % 2 ? 0 : 3
  const go = async () => { await p.locator('#dots button').nth(from + turn++ % 3).click(); hop = Date.now() }
  await go()
  while (Date.now() - t0 < 24000) {
    const s = await p.evaluate(() => window.__wordFlip.state); seen.add(s.words + s.at)
    if (s.done) { wins++; won.add(s.stage + 1); await p.locator('#next').click(); await go(); continue }
    if (Date.now() - hop > 9000) { await go(); continue }
    if (!solve([...s.words], s.at)) dead++
    const A = await spot(Math.floor(rnd() * s.words.length)), B = await spot(Math.floor(rnd() * s.words.length)), k = rnd(), P = ([x, y], id = 0) => ({ x, y, id })
    n++
    if (k < 0.4) { await send('touchStart', [P(A)]); await send('touchEnd', []) }
    else if (k < 0.8) { await send('touchStart', [P(A)]); await send('touchMove', [P([(A[0] + B[0]) / 2 + 20, (A[1] + B[1]) / 2])]); await p.waitForTimeout(rnd() * 300); await send('touchMove', [P(B)]); await send('touchEnd', []) }
    else if (k < 0.9) { await send('touchStart', [P(A)]); await send('touchMove', [P([rnd() * wide, rnd() * H])]); await send('touchCancel', []) }
    else { await send('touchStart', [P(A)]); await send('touchStart', [P(A), P(B, 1)]); await send('touchMove', [P([A[0] + 30, A[1]]), P([B[0] - 40, B[1]], 1)]); await send('touchEnd', []) }
    await p.waitForTimeout(rnd() * 500)
  }
  await p.waitForTimeout(1200)
  let end = false; const t1 = Date.now()
  while (Date.now() - t1 < 25000) {
    const s = await p.evaluate(() => window.__wordFlip.state); if (s.done) { end = true; break }
    const path = solve([...s.words], s.at); if (s.busy || s.inside || !path?.length) { await p.waitForTimeout(80); continue }
    const m = path[0], A = await spot(m.i), P = ([x, y]) => ({ x, y, id: 0 })
    await send('touchStart', [P(A)]); if (m.kind === 'swap') { const B = await spot(m.j); await send('touchMove', [P([A[0] + 20, (A[1] + B[1]) / 2])]); await send('touchMove', [P(B)]) } await send('touchEnd', []); await p.waitForTimeout(700)
  }
  const s = await p.evaluate(() => window.__wordFlip.state), ok = !bad.length && !dead && !s.busy && end
  console.log(ok ? 'PASS' : 'FAIL', 'monkey', wide, 'inputs', n, 'stages', from + 1 + '-' + (from + 3), 'wins', wins, 'on', [...won].join(), 'states', seen.size, 'dead', dead, 'solved after chaos', end, bad)
  await b.close(); process.exit(ok ? 0 : 1)
})()
