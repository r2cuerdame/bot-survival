const pw = require(process.env.PW || 'playwright'), [, , W = 390, H = 844, engine = 'chromium', secs = 45, base = 'http://127.0.0.1:4884/', film = ''] = process.argv, fs = require('fs')
;(async () => {
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] : [] }), o = { viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }; if (film) o.recordVideo = { dir: film, size: { width: +W, height: +H } }
  const c = await b.newContext(o), bad = []; if (engine === 'webkit') await c.addInitScript({ path: process.env.FAKE_AUDIO })
  const p = await c.newPage(); p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)) })
  await p.goto(base + '?qa=1'); await p.waitForFunction(() => window.__c); await p.waitForTimeout(1200)
  await p.evaluate(async src => { const { bots } = await import(src); let m = {}, last = null, acc = 0, prev = performance.now(); window.__want = () => { const g = __c.g; if (g !== last) { last = g; m = {} } const n = performance.now(); acc = Math.min(acc + (n - prev) / 1000, .1); prev = n; let q = null; while (acc > 0) { q = bots.late(g, m); acc -= 1 / 120 } const t = __c.tgtNow; return { q: q || t, t, phase: g.phase, hp: g.hp, heat: g.ball.heat, sect: g.giant.sect.map(Math.round).join(), core: g.giant.core, mode: g.giant.mode, wave: g.wave, hits: g.hits, t0: g.t } } }, base + 'test/pilot.mjs')
  const cdp = engine === 'chromium' ? await c.newCDPSession(p) : null, touch = (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }) : type === 'touchStart' ? p.mouse.move(x, y).then(() => p.mouse.down()) : type === 'touchMove' ? p.mouse.move(x, y) : p.mouse.up()
  let x = W / 2, y = H * .72, moves = 0, lifts = 0, wins = 0, falls = 0, was = '', k = Math.max(6.7, 10.2 * W / H) / W * 1.45; await touch('touchStart', x, y); await p.evaluate(() => { __c.gaps.length = 0 }); const end = Date.now() + secs * 1000, hist = [], trace = []; let top = 0, nx = Date.now() + 4000
  while (Date.now() < end) {
    const s = await p.evaluate(() => __want()); top = Math.max(top, s.heat); if (Date.now() > nx) { nx += 4000; trace.push([+s.t0.toFixed(1), s.hp, s.hits, s.sect, s.core, s.mode, +top.toFixed(2)]); top = 0 } if (s.phase !== was) { if (s.phase === 'finale') { wins++; hist.push(['win', +s.t0.toFixed(1), s.hits]) } if (s.phase === 'fall') { falls++; hist.push(['fall', +s.t0.toFixed(1), s.hits]) } was = s.phase }
    x += (s.q.x - s.t.x) / k; y += (s.q.z - s.t.z) / k / 1.3
    if (x < 6 || x > W - 6 || y < 6 || y > H - 6) { await touch('touchEnd'); lifts++; x = W / 2; y = H * .72; await touch('touchStart', x, y) } else { await touch('touchMove', x, y); moves++ }
    await p.waitForTimeout(7)
  }
  await touch('touchEnd'); const g = await p.evaluate(() => { const a = __c.gaps.slice(3).sort((x, y) => x - y); return { n: a.length, p50: a[a.length >> 1], p95: a[a.length * .95 | 0], p99: a[a.length * .99 | 0], max: a[a.length - 1], over50: a.filter(v => v > 50).length } })
  console.log(JSON.stringify({ size: W + 'x' + H, engine, trace, moves, lifts, wins, falls, hist, gaps: g, bad: [...new Set(bad)] })); await c.close(); await b.close(); if (film) console.log(fs.readdirSync(film))
})()
