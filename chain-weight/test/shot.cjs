const pw = require(process.env.PW || 'playwright'), fs = require('fs'), [, , W = 390, H = 844, engine = 'chromium', tag = 'a', secs = 40, seed = 1] = process.argv
;(async () => {
  const dir = __dirname + '/../out/' + tag; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] : [] }), c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), bad = []
  if (engine === 'webkit') await c.addInitScript({ path: process.env.FAKE_AUDIO })
  const p = await c.newPage(); p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text().slice(0, 300)) })
  const t0 = Date.now(); await p.goto('http://127.0.0.1:4884/?qa=1'); await p.waitForFunction(() => window.__c, null, { timeout: 15000 }).catch(() => {}); if (bad.length) console.log(bad.slice(0, 6)); console.log('ready ms', Date.now() - t0); await p.waitForTimeout(900); await p.screenshot({ path: dir + '/00-start.png' })
  await p.evaluate(async () => { const { bots } = await import('/test/pilot.mjs'), m = {}; let last = null; window.__log = []; const f = g => { if (g !== last) { last = g; for (const k in m) delete m[k] } return bots.late(g, m) }; __c.auto = f; __c.gaps.length = 0 })
  const seen = {}, end = Date.now() + secs * 1000; let n = 1
  while (Date.now() < end) {
    const k = await p.evaluate(() => { const g = __c.g, m = g.giant, s = g.phase !== 'live' ? g.phase + (g.pt < .5 ? 0 : g.pt < 1.3 ? 1 : 2) : g.freeze > .02 ? 'hit' + (m.wound >= 0 ? 'W' : '') + (g.ball.spin < 1 && g.inv > 1.3 ? 'hurt' : '') : m.mode === 'up' && m.tm > .4 ? 'up' : m.mode === 'stuck' && m.tm < .25 ? 'slam' : m.mode === 'wind' && m.tm > .4 ? 'wind' : m.mode === 'swing' ? 'swing' : m.mode === 'kneel' && m.tm > .4 ? 'kneel' : g.ball.heat > .9 ? 'hot' : ''; return s })
    if (k && (seen[k] || 0) < (k.startsWith('hit') ? 5 : 2)) { seen[k] = (seen[k] || 0) + 1; await p.screenshot({ path: `${dir}/${String(n++).padStart(2, '0')}-${k}.png` }) } else await p.waitForTimeout(12)
  }
  console.log(JSON.stringify({ seen, info: await p.evaluate(() => ({ calls: __c.R.info.render.calls, wave: __c.g.wave, hp: __c.g.hp, gpu: (() => { const g = __c.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL) })() })), bad: [...new Set(bad)].slice(0, 8) })); await b.close()
})()
