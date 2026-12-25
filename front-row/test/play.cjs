const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', engine = 'chromium', dir = 'test/out', film = ''] = process.argv, fs = require('fs')
;(async () => {
  const { best } = await import('./plan.mjs'); fs.mkdirSync(dir, { recursive: true })
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] }), size = { width: +wide, height: +wide === 390 ? 844 : 568 }
  const c = await b.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ...(film ? { recordVideo: { dir: film, size } } : {}) })
  if (engine === 'webkit') await c.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined })
  const p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) }); p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
  const say = (...a) => console.log(engine, wide, ...a), wait = ms => p.waitForTimeout(ms), st = () => p.evaluate(() => window.__row.state), shot = n => p.screenshot({ path: `${dir}/${engine[0]}${wide}-${n}.png` })
  const cdp = engine === 'chromium' ? await c.newCDPSession(p) : null
  const touch = (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }) : type === 'touchStart' ? p.mouse.move(x, y).then(() => p.mouse.down()) : type === 'touchMove' ? p.mouse.move(x, y) : p.mouse.up()
  const until = async (f, ms = 15000) => { const e = Date.now() + ms; let s; while (Date.now() < e) { s = await st(); if (f(s)) return s; await wait(25) } throw Error('timeout ' + JSON.stringify(s)) }
  const drag = async ([ax, ay], name) => {
    const s = await st(), X = s.ox + 195 * s.k, Y = s.oy + 150 * s.k
    await touch('touchStart', X, Y); for (let i = 1; i <= 10; i++) { await touch('touchMove', X + ax * s.k * i / 10, Y + ay * s.k * i / 10); await wait(14) }
    if (name) await shot(name); else await wait(120); await touch('touchEnd')
  }
  let ok = true
  try {
    await p.goto(url); await p.waitForFunction(() => window.__row); await p.evaluate(() => document.fonts.ready); await wait(700); await shot('1-open')
    await drag([0, 5]); let s = await st(); if (s.state !== 'aim' || s.birds.length) throw Error('tiny drag must cancel')
    await drag([6, 172], '2-pull'); await wait(1050); await shot('3-slide'); const t0 = (await until(s => s.why === 'wet')).t; await wait(330); await shot('4-tip')
    s = await until(s => s.over); say('fail:', s.why, 'end card after', (s.t - t0).toFixed(2), 's'); await wait(300); await shot('5-fail')
    let runs = s.runs; const r0 = Date.now(); await touch('touchStart', 150, 300); await touch('touchEnd'); s = await until(s => s.runs === runs + 1); if (s.state !== 'aim' || s.birds.length) throw Error('restart'); say('restart ms', Date.now() - r0)
    for (let i = 0; i < 9; i++) { await drag([(i % 3 - 1) * 34, 60 + (i % 2) * 14]); s = await until(s => s.state !== 'slide'); if (s.state !== 'aim') break }
    say('short pushes:', s.state, s.why, 'left', s.left); if (s.why !== 'few') throw Error('expected few'); await wait(300); await shot('6-few')
    for (let n = 1; n <= 8; n++) {
      await wait(400); await touch('touchStart', 150, 300); await touch('touchEnd'); await until(s => !s.over)
      for (let q = 0; q < 9; q++) { const g = await p.evaluate(() => window.__row.game); await drag(best(g, n * 10 + q), n === 1 && q === 3 ? '7-aim' : ''); s = await until(s => s.state !== 'slide'); if (s.state !== 'aim') break; if (q === 2 || q === 4) { await wait(220); await shot(`8-row${q + 1}`) } }
      s = await until(s => s.over); say('run', n, s.state, s.why, 'score', s.score, 'seats', s.seats); if (s.state === 'won') break; await shot('9-lost')
    }
    if (s.state !== 'won') throw Error('no win'); await wait(650); await shot('10-win'); if (s.best !== s.score) throw Error('best')
    await wait(900); const t = await touch('touchStart', 200, 300); await touch('touchEnd'); s = await until(s => !s.over); if (s.best <= 0) throw Error('best lost')
    await p.click('#mute'); if (await p.textContent('#mute') !== '소리 끔') throw Error('mute'); await p.reload(); await p.waitForFunction(() => window.__row); if ((await st()).best !== s.best) throw Error('best not kept')
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth + Math.max(0, document.documentElement.scrollHeight - innerHeight)); if (o > 0) throw Error('overflow ' + o)
  } catch (e) { ok = false; say('ERR', e.message.slice(0, 300)); await shot('err').catch(() => {}) }
  say(ok && !bad.length ? 'PASS' : 'FAIL', bad); await c.close(); await b.close(); process.exit(ok && !bad.length ? 0 : 1)
})()
