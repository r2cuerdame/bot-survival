const pw = require(process.env.PLAYWRIGHT), [, , url] = process.argv
;(async () => {
  const b = await pw.webkit.launch({ headless: true }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await c.addInitScript({ path: process.env.FAKEAUDIO })
  const q = await c.newPage(); await q.goto(url + 'test/out/min.html'); await q.waitForTimeout(400); const px = async n => { const s = await q.screenshot({ clip: { x: 50, y: 50, width: 20, height: 20 } }); return n + ' ' + s.length + ' ' + s.toString('base64').slice(-60, -30) }; console.log('minimal', await px('before')); await q.evaluate(() => go()); await q.waitForTimeout(500); console.log('minimal', await px('after'))
  const p = await c.newPage(); await p.goto(url); await p.waitForFunction(() => window.__ff); await p.waitForTimeout(400); await p.tap('#go'); await p.waitForTimeout(2500)
  const lum = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const v = document.getElementById('c'), o = document.createElement('canvas'); o.width = 39; o.height = 84; const x = o.getContext('2d'); x.drawImage(v, 0, 0, 39, 84); const d = x.getImageData(0, 0, 39, 84).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; r(s / 3276 / 3) }))))
  console.log('game read back before', await lum()); await p.evaluate(() => __ff.setQuality(1)); await p.waitForTimeout(500); console.log('after', await lum(), 'shot', (await p.screenshot()).length); await b.close()
})()
