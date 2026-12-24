const pw = require(process.env.PLAYWRIGHT || 'playwright'), [url, W = '390', H = '844', kind = 'chromium', V = '1'] = process.argv.slice(2);
(async () => {
  const b = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] } : {}); setTimeout(() => { console.log('FAIL timeout', W); process.exit(1); }, 88000).unref();
  const errs = [], ok = {}, list = [];
  const open = async (query = '') => {
    const c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
    await p.goto(url + query); await ready(p); return { c, p };
  };
  const ready = async (p) => { await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(300); };
  const mode = (p, m) => p.waitForFunction((m) => window.__p.state().mode === m, m, { timeout: 15000 });
  const start = async (p) => { await p.tap('#go'); await mode(p, 'call'); for (let i = 0; i < 60 && await p.evaluate(() => window.__p.state().mode === 'call'); i++) { await p.touchscreen.tap(+W / 2, +H * 0.9); await p.waitForTimeout(120); } await mode(p, 'play'); };
  const first = (p) => p.evaluate(() => { const s = window.__p.state().shift, e = s.script.find((x) => x.kind === 'real'); return { to: e.route[0], at: +e.at.toFixed(2), n: s.screens.length, all: s.script.map((x) => `${x.kind[0]}${x.route.join('')}@${x.at.toFixed(1)}`).join(' ') }; });
  const lose = async (p) => { await p.evaluate(() => { const s = window.__p.state().shift, a = s.crew[0]; s.chanced = true; Object.assign(a, { at: 3, p: 0.99, route: [1, 3], leg: 1, last: true, kind: 'real', state: 'cross', stage: 0, stops: [{ p: 0.99, hold: 0 }], move: null, flip: null, guise: false, leaving: true, halt: 0, seen: 9, held: 9, wait: 9, trail: [{ cam: 1, time: 1 }, { cam: 3, time: 2 }] }); }); await mode(p, 'out'); await p.waitForTimeout(1000); };
  const again = async (p) => { const r = await p.locator('#again').boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await mode(p, 'play'); };
  const { c, p } = await open(V === '1' ? '' : `?v=${V}`); await start(p); list.push(await first(p)); ok.count = list[0].n === { 1: 4, 2: 5, 3: 6, 4: 6 }[V];
  for (let i = 0; i < 7; i++) { await lose(p); await again(p); list.push(await first(p)); }
  await p.reload(); await ready(p); await start(p); list.push(await first(p));
  ok.fresh = new Set(list.map((x) => x.all)).size === list.length; ok.places = new Set(list.map((x) => x.to)).size >= 2;
  ok.times = list.every((x, i) => !i || Math.abs(x.at - list[i - 1].at) >= 1.4); ok.runs = list.every((x, i) => i < 2 || x.to !== list[i - 1].to || x.to !== list[i - 2].to); await c.close();
  const pair = []; for (let i = 0; i < 2; i++) { const q = await open(`?v=${V}&seed=77`); await start(q.p); pair.push((await first(q.p)).all); await lose(q.p); await again(q.p); pair.push((await first(q.p)).all); await q.c.close(); } ok.seed = new Set(pair).size === 1;
  const bad = Object.keys(ok).filter((k) => !ok[k]);
  console.log(bad.length || errs.length ? 'FAIL' : 'PASS', kind, W, bad.join(), errs.slice(0, 2).join(' | '), `night ${V}`, list.map((x) => `${['', 'hall', 'vent', 'door', 'kitchen'][x.to]} ${x.at}`).join(', ')); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})().catch((e) => { console.log('FAIL', W, String(e).slice(0, 400)); process.exit(1); });
