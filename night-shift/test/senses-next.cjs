const pw = require(process.env.PLAYWRIGHT || 'playwright'), [url, W = '390', H = '844', kind = 'chromium'] = process.argv.slice(2);
(async () => {
  const b = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] } : {}); setTimeout(() => { console.log('FAIL timeout'); process.exit(1); }, 85000).unref();
  const c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), errs = [], ok = {}, got = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  const load = async () => { await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400); }, st = () => p.evaluate(() => { const { mode, shift: s, save } = window.__p.state(); return { mode, n: s.screens.length, best: save.best, version: save.version }; });
  const until = (m, ms = 15000) => p.waitForFunction((m) => window.__p.state().mode === m, m, { timeout: ms }), call = async () => { await until('call'); for (let i = 0; i < 60 && (await st()).mode === 'call'; i++) { await p.touchscreen.tap(+W / 2, +H * 0.9); await p.waitForTimeout(200); } };
  await p.goto(url); await load(); ok.locked = await p.locator('#days button:disabled').count() === 3; await p.tap('#go');
  for (let n = 1; n <= 4; n++) {
    await call(); await until('play'); got.push((await st()).n); await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.chore = 1e9; s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0 })); s.time = 89.7; });
    for (let i = 0; i < 90 && (await st()).mode !== 'clear'; i++) { await p.touchscreen.tap(+W / 2, +H * 0.9); await p.waitForTimeout(200); } await p.waitForTimeout(900); ok[`label${n}`] = (await p.locator('#again').innerText()) === (n < 4 ? '다음 근무' : '한 번 더'); ok[`best${n}`] = (await st()).best === n;
    if (n === 2) { await p.reload(); await load(); ok.reload = (await st()).best === 2 && await p.locator('#days button:disabled').count() === 1; await p.tap('#days [data-day="3"]'); await p.waitForTimeout(400); ok.pick = (await st()).n === 5; await p.tap('#go'); } else if (n < 4) { const r = await p.locator('#again').boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await until('call', 5000); }
  }
  ok.grid = got.join() === '3,4,5,6'; const bad = Object.keys(ok).filter((k) => !ok[k]);
  console.log(bad.length || errs.length ? 'FAIL' : 'PASS', kind, W, got.join(), bad.join(), errs.slice(0, 2).join(' | ')); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})().catch((e) => { console.log('FAIL', kind, W, String(e).slice(0, 400)); process.exit(1); });
