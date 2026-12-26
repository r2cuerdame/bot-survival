const pw = require(process.env.PLAYWRIGHT || 'playwright'), fs = require('fs'), [, , url, wide = '390', engine = 'chromium', dir = 'out', until = '30', from = '0', enc = ''] = process.argv
;(async () => {
  const { pilot } = await import('./pilot.mjs'); fs.mkdirSync(dir, { recursive: true }); const h = +wide === 390 ? 844 : 568
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] : [] }), c = await b.newContext({ viewport: { width: +wide, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) }); p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + r.url()) })
  if (engine === 'webkit') await c.addInitScript({ path: process.env.FAKEAUDIO })
  await c.addInitScript(a => { if (a > 0) localStorage.setItem('firefly.act', a) }, +from)
  await p.goto(url); await p.waitForFunction(() => window.__ff); await p.waitForTimeout(1800); const tag = `${dir}/${engine[0]}${wide}`; await p.screenshot({ path: `${tag}-title.png` })
  await p.tap('#go'); await p.waitForTimeout(500); await p.screenshot({ path: `${tag}-card.png` })
  const got = await pilot(p, { secs: +until, shot: n => p.screenshot({ path: `${tag}-${n}.png` }) }); console.log(engine, wide, JSON.stringify(got), bad); await p.waitForTimeout(900); await p.screenshot({ path: `${tag}-end.png` }); await b.close()
})()
