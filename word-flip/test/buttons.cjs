const pw = require(process.env.PLAYWRIGHT || 'playwright')
;(async () => {
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] }), c = await b.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }), p = await c.newPage(), out = []
  await p.addInitScript(() => { if (!localStorage.getItem('wordFlip.cleared')) localStorage.setItem('wordFlip.cleared', '[0]') })
  await p.goto(process.argv[2]); await p.waitForFunction(() => window.__wordFlip); await p.locator('#go').click()
  const st = () => p.evaluate(() => window.__wordFlip.state), tip = () => p.locator('#tip').textContent(), tap = async i => { const [x, y] = await p.evaluate(k => window.__wordFlip.spot(k), i); await p.touchscreen.tap(x, y); await p.waitForTimeout(700) }
  out.push(['resume at 2', (await st()).stage === 1])
  await tap(0); out.push(['no-turn message', (await tip()).includes('불은 뒤집어도') && (await st()).words === '불벽'])
  await p.locator('#hint').click(); out.push(['hint', (await tip()).includes('받침을 바꿔')])
  await p.locator('#dots button').nth(2).click(); await tap(0); out.push(['turned', (await st()).words === '문강'])
  await tap(0); await p.locator('#again').click(); out.push(['restart', (await st()).words === '곰강' && (await st()).count === 0])
  await p.locator('#mute').click(); out.push(['mute', (await p.locator('#mute').textContent()) === '소리 끔'])
  const over = await p.evaluate(() => [...document.querySelectorAll('footer button,#tip')].some(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight })); out.push(['fits 320', !over])
  const ok = out.every(x => x[1]); console.log(ok ? 'PASS' : 'FAIL', 'buttons', JSON.stringify(out)); await b.close(); process.exit(ok ? 0 : 1)
})()
