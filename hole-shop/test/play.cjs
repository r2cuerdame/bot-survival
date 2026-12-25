const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', engine = 'chromium', shots = '', part = ''] = process.argv
;(async () => {
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] })
  const c = await b.newContext({ viewport: { width: +wide, height: +wide === 390 ? 844 : 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  if (engine === 'webkit') await c.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined })
  const p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
  await p.goto(url); await p.waitForFunction(() => window.__holes)
  const st = () => p.evaluate(() => window.__holes.state), at = (x, y) => p.evaluate(a => window.__holes.at(...a), [x, y])
  const shot = async n => { if (shots) await p.screenshot({ path: `${shots}/${engine[0]}${wide}-${n}.png` }) }
  const cdp = engine === 'chromium' ? await c.newCDPSession(p) : null
  const touch = async (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }) : type === 'touchStart' ? (await p.mouse.move(x, y), p.mouse.down()) : type === 'touchMove' ? p.mouse.move(x, y) : p.mouse.up()
  const drag = async (i, X, Y, name) => {
    const s = await st(), A = s.pos[i], B = await at(X, Y); if (cdp) B[1] += 42 * s.k
    await touch('touchStart', ...A)
    for (let n = 1; n <= 14; n++) { await touch('touchMove', A[0] + (B[0] - A[0]) * n / 14, A[1] + (B[1] - A[1]) * n / 14); await p.waitForTimeout(22) }
    await p.waitForTimeout(120); if (name) await shot(name); await touch('touchEnd')
  }
  const until = async (f, ms = 15000) => { const e = Date.now() + ms; while (Date.now() < e) { const s = await st(); if (f(s)) return s; await p.waitForTimeout(80) } throw Error('timeout ' + JSON.stringify(await st())) }
  const next = async i => { await p.locator('#next').click({ timeout: 9000 }); await until(s => s.idx === i && !s.busy) }
  const say = (...a) => console.log(engine, wide, ...a)
  let ok = false
  try {
    if (part !== 'b') {
    await p.waitForTimeout(700); await shot('0a'); await drag(0, 195, 480, '0b'); await p.waitForTimeout(700); await shot('0c'); await until(s => s.idx === 1 && !s.busy); say('title clear')
    await shot('1a'); await drag(0, 285, 300, '1b'); await p.waitForTimeout(500); await shot('1c'); await until(s => s.done); await shot('1d'); say('donut clear'); await next(2)
    await p.waitForTimeout(500); await shot('2a'); await drag(0, 200, 640); await p.waitForTimeout(1600); await shot('2sea'); await drag(0, 195, 190, '2b'); await p.waitForTimeout(700); await shot('2c'); await until(s => s.done); say('boat clear'); await next(3)
    }
    if (part === 'b') { await p.waitForTimeout(500); await p.evaluate(() => window.__holes.go(3)); await until(s => s.idx === 3 && !s.busy) }
    if (part !== 'a') {
    await p.waitForTimeout(300); await shot('3a'); await drag(0, 273, 270, '3b'); await p.waitForTimeout(700); await shot('3c'); await until(s => s.st.pool > .95); await drag(0, 90, 423); await p.waitForTimeout(700); await shot('3cat'); await drag(0, 300, 423); await p.waitForTimeout(900); await shot('3d')
    if (!(await until(s => s.done || s.st.pool < .01)).done) { await drag(0, 273, 270); await until(s => s.st.tub <= .01 && s.st.pool > .3); await drag(0, 300, 423) }
    await until(s => s.done); await shot('3e'); say('pot clear'); await next(4)
    await p.waitForTimeout(300); await shot('4a'); await drag(0, 156, 408); await drag(1, 250, 408, '4b'); await p.waitForTimeout(200); await drag(2, 340, 408); await p.waitForTimeout(2500); await shot('4c'); await until(s => s.done); say('flute clear'); await next(5)
    await p.waitForTimeout(400); await shot('5a'); await drag(0, 300, 580); await p.waitForTimeout(400); await shot('5b'); await drag(0, 106, 500); await p.waitForTimeout(900); await shot('5c'); await p.waitForTimeout(1500); await shot('5d'); await until(s => s.done); await p.waitForTimeout(900); await shot('5e'); say('moon clear'); await next(0)
    }
    ok = true
  } catch (e) { say('ERR', e.message.slice(0, 500)); await shot('err') }
  say(ok && !bad.length ? 'PASS' : 'FAIL', bad); await b.close(); process.exit(ok && !bad.length ? 0 : 1)
})()
