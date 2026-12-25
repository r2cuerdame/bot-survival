const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', seed0 = '1', part = 'a'] = process.argv
let seed = +seed0 * 7919; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
;(async () => {
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] })
  const c = await b.newContext({ viewport: { width: +wide, height: +wide === 390 ? 844 : 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const p = await c.newPage(), bad = [], cdp = await c.newCDPSession(p)
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  await p.goto(url); await p.waitForFunction(() => window.__holes)
  const st = () => p.evaluate(() => window.__holes.state), at = (x, y) => p.evaluate(a => window.__holes.at(...a), [x, y])
  const T = (type, ...q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q.map(([x, y], id) => ({ x, y, id })) })
  const drag = async (A, B, two) => { await T('touchStart', A); for (let n = 1; n <= 6; n++) { const q = [A[0] + (B[0] - A[0]) * n / 6, A[1] + (B[1] - A[1]) * n / 6]; await T('touchMove', q); await p.waitForTimeout(16) } if (two) { await T('touchStart', B, [40, 300]); await T('touchMove', B, [90, 350]) } if (two === 2) await T('touchCancel'); else await T('touchEnd') }
  const to = async (i, X, Y) => { const s = await st(), B = await at(X, Y); await drag(s.pos[i], [B[0], B[1] + 42 * s.k]); await p.waitForTimeout(350) }
  const H = await p.evaluate(() => [innerWidth, innerHeight]); let ok = true
  const solve = [null, () => to(0, 285, 300), () => to(0, 195, 190), async () => { const s = await st(); await (s.st.pool > .4 ? to(0, 300, 423) : to(0, 273, 270)); await p.waitForTimeout(700) }, async () => { const s = await st(), i = s.hosts.indexOf('cheese'); if (i >= 0) await to(i, 250, 408) }, () => to(0, 106, 500)]
  for (const i of part === 'a' ? [1, 2, 4] : [3, 5]) {
    await p.evaluate(k => window.__holes.go(k), i); await p.waitForTimeout(1100)
    let n = 0
    for (; n < 22 && !(await st()).done; n++) { const s = await st(), A = rnd() < .8 ? s.pos[Math.floor(rnd() * s.pos.length)] : [rnd() * H[0], 80 + rnd() * (H[1] - 160)]; await drag(A, [rnd() * H[0], 70 + rnd() * (H[1] - 140)], rnd() < .15 ? 1 : rnd() < .1 ? 2 : 0); await p.waitForTimeout(rnd() * 160) }
    await p.waitForTimeout(400); const early = (await st()).done, end = Date.now() + 16000
    while (!(await st()).done && Date.now() < end) { const s = await st(); if (s.busy) { await p.waitForTimeout(60); continue } if (!(i === 1 || i === 2 || i === 5) || !solve.t || Date.now() - solve.t > 6500) { solve.t = Date.now(); await solve[i]() } await p.waitForTimeout(150) }
    solve.t = 0; const s = await st(); ok &&= s.done && s.hosts.every(Boolean); console.log(wide, 'seed', seed0, s.name, s.done ? 'ok' : 'STUCK', early ? 'early' : '', n, JSON.stringify(s.hosts))
  }
  console.log(ok && !bad.length ? 'PASS' : 'FAIL', bad); await b.close(); process.exit(ok && !bad.length ? 0 : 1)
})()
