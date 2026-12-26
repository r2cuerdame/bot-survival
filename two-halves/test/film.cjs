const pw = require(process.env.PLAYWRIGHT || 'playwright'), fs = require('fs'), [, , url, dir, secs = '62'] = process.argv
;(async () => {
  const { drive } = await import('./pilot.mjs'), size = { width: 390, height: 844 }; fs.mkdirSync(dir, { recursive: true }); const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }), c = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: true, isMobile: true, recordVideo: { dir, size } }), p = await c.newPage(), cdp = await c.newCDPSession(p)
  await p.goto(url + '?qa=1'); await p.waitForFunction(() => window.__two); await p.waitForTimeout(900); const seen = {}, s = await drive(p, { ms: +secs * 1000, rest: 260, touch: async (type, t) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: t }); if (type === 'touchMove') await p.waitForTimeout(9) }, shot: async k => { seen[k] = (seen[k] || 0) + 1 }, stop: s => s.runs > 1 || (s.act === 1 && s.phase === 'wave' && s.gauge > 7) })
  const v = await p.video().path(); await c.close(); await b.close(); console.log(dir, JSON.stringify(s), JSON.stringify(seen), v)
})()
