const pw = require(process.env.PLAYWRIGHT), fs = require('fs'), [, , url, dir, secs = '50'] = process.argv
;(async () => {
  const { pilot } = await import('./pilot.mjs'); fs.mkdirSync(dir, { recursive: true }); const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }), size = { width: 390, height: 844 }, c = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: true, isMobile: true, recordVideo: { dir, size } }), p = await c.newPage()
  await p.goto(url); await p.waitForFunction(() => window.__ff); await p.waitForTimeout(1500); await p.tap('#go'); const n = {}; let s = await pilot(p, { secs: +secs, shot: k => { n[k] = 1; return p.screenshot({ path: `${dir}/${k}.png` }) } }); const again = s.ended; if (s.ended) { await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/end.png` }); await p.tap('#again'); s = await pilot(p, { secs: 9 }) }
  const v = await p.video().path(); await c.close(); await b.close(); console.log(dir.split('/').pop(), 'ended+retry', again, 'act', s.act, 'score', s.score, 'fps', s.fps, Object.keys(n).join(','), v.split(/[\\/]/).pop())
})()
