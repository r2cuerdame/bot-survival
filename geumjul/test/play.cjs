const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', engine = 'chromium', part = 'fail', dir = 'test/out/shots', seed = '1', film = ''] = process.argv, fs = require('fs')
;(async () => {
  const { planner } = await import('./plan.mjs'); fs.mkdirSync(dir, { recursive: true })
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] }), size = { width: +wide, height: +wide === 390 ? 844 : 568 }
  const c = await b.newContext({ viewport: size, deviceScaleFactor: film ? 1 : 2, hasTouch: true, isMobile: true, ...(film ? { recordVideo: { dir: film, size } } : {}) })
  if (engine === 'webkit') await c.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined })
  const p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) }); p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
  const tag = `${engine[0]}${wide}-${part}`, say = (...a) => console.log(tag, seed, ...a), wait = ms => p.waitForTimeout(ms), st = () => p.evaluate(() => window.__geum.state), shot = n => p.screenshot({ path: `${dir}/${tag}-${n}.png` })
  const cdp = engine === 'chromium' ? await c.newCDPSession(p) : null, need = (ok, m) => { if (!ok) throw Error(m) }
  const touch = (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }) : type === 'touchStart' ? p.mouse.move(x, y).then(() => p.mouse.down()) : type === 'touchMove' ? p.mouse.move(x, y) : p.mouse.up()
  const until = async (f, ms = 20000) => { const e = Date.now() + ms; let s; while (Date.now() < e) { s = await st(); if (f(s)) return s; await wait(20) } throw Error('timeout ' + JSON.stringify(s)) }
  const X = +wide / 2, Y = size.height * .8
  const run = async min => {
    const bot = planner({ min }); let big = 0, taken = 0, sx = X, sy = Y, plan = null, t0 = 0; await touch('touchStart', X, Y)
    for (;;) {
      const g = await p.evaluate(() => window.__geum.game); if (g.state !== 'play') break
      if (g.best > big) { big = g.best; if (big >= 3 && taken < 5 && !film) { taken++; await shot(`ring${big}`) } }
      if (!plan || g.t - t0 > .2) { plan = bot(g); t0 = g.t }
      for (let k = 0; k < 4; k++) { const a = plan.a + plan.w * (g.t - t0 + k * .016), nx = X + Math.cos(a) * 30, ny = Y + Math.sin(a) * 30; sx = nx; sy = ny; await touch('touchMove', sx, sy); if (k < 3) await wait(12) }
    }
    await touch('touchEnd'); return until(s => s.card)
  }
  let ok = true
  try {
    await p.goto(url + (part === 'win' ? `?seed=${seed}` : '')); await p.waitForFunction(() => window.__geum); await p.evaluate(() => document.fonts.ready); await wait(500); await shot('open')
    let s = await st(); need(s.t === 0, 'must wait for the first drag')
    if (part === 'fail') {
      await touch('touchStart', X, Y); await touch('touchEnd'); await wait(300); s = await st(); need(s.t === 0 && !s.finger, 'tap must not start')
      await touch('touchStart', X, Y); for (let i = 1; i <= 12; i++) { await touch('touchMove', X + i * 6, Y); await wait(16) } await wait(400); s = await st(); need(s.t > .3 && s.x > +195 + 40, 'moves right ' + s.x); await shot('move')
      await touch('touchEnd'); const x = (await st()).x; await wait(200); need(Math.abs((await st()).x - x) < 4, 'stops on release')
      s = await until(s => s.state === 'lost', 40000); await wait(150); await shot('hit'); s = await until(s => s.card); say('fail at', s.t.toFixed(1), 'card after', s.sinceEnd.toFixed(2)); await wait(300); await shot('card')
      const runs = s.runs, r0 = Date.now(); await touch('touchStart', X, Y); s = await until(s => s.runs === runs + 1 && s.state === 'play' && s.t === 0); say('restart ms', Date.now() - r0)
      for (let i = 1; i <= 6; i++) { await touch('touchMove', X - i * 7, Y); await wait(16) } await wait(300); need((await st()).t > .1, 'same finger plays on'); await touch('touchEnd')
      await p.click('#mute'); need(await p.textContent('#mute') === '소리 끔', 'mute')
      const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth + Math.max(0, document.documentElement.scrollHeight - innerHeight)); need(o <= 0, 'overflow ' + o)
    } else {
      const end = Date.now() + 45000; let n = 0
      do { s = await run(1); n++; say('run', n, s.state, s.t.toFixed(1), 'score', s.score, 'rings', s.rings, 'biggest', s.big); await wait(700); await shot(s.state); if (s.state === 'won') break; await wait(200) } while (Date.now() < end)
      if (film) await wait(1500)
      const best = s.best; need(best > 0, 'best'); await p.reload(); await p.waitForFunction(() => window.__geum); need((await st()).best === best, 'best kept')
      if (s.state !== 'won') say('NOWIN')
    }
  } catch (e) { ok = false; say('ERR', e.message.slice(0, 300)); await shot('err').catch(() => {}) }
  say(ok && !bad.length ? 'PASS' : 'FAIL', bad); await c.close(); await b.close(); process.exit(ok && !bad.length ? 0 : 1)
})()
