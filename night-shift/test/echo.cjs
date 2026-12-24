const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, VENT = 2;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }), kill = setTimeout(async () => { console.log('FAIL timeout'); await browser.close(); process.exit(1); }, 60000);
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1&stage=all'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  const cdp = await c.newCDPSession(p), at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const b = await p.locator('#qa span[data-n="go"]').boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(500);
  const rect = (n) => p.evaluate((n) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = n === 'big' ? l.big : l.mon[0]; return { x: f.left + r.x * k, y: f.top + r.y * k, width: r.w * k, height: r.h * k }; }, n);
  const mid = (r) => [r.x + r.width / 2, r.y + r.height / 2];
  const put = (who, p0) => p.evaluate(([who, cam, p0]) => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, p: 0, route: null, rest: 0, kind: null, move: null, guise: false, flip: null })); Object.assign(s.crew.find((a) => a.who === who), { state: 'cross', at: cam, stage: 0, stops: [{ p: p0, hold: 1e9 }], p: p0, t: 0, route: [cam], leg: 0, last: false, kind: 'real', leaving: false, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, trail: [], lid: 0 }); s.time = 5; }, [who, VENT, p0]);
  await put('rabbit', 0.16); await at(...mid(await rect('mon'))); await p.waitForFunction(() => { const s = window.__p.state().shift; return s.view === 0 && s.zoomLeft <= 0; }, null, { timeout: 5000 });
  const big = await rect('big'), rows = [];
  for (const who of ['rabbit', 'raccoon', 'giraffe']) for (const p0 of [0.16, 0.4]) {
    await put(who, p0); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const s = window.__p.state().shift, shades = window.__p.sets[0].glass.shades; return { view: s.view, rule: s.echo(0)?.who || null, drawn: Object.entries(shades).filter(([, m]) => m.visible && m.material.opacity > 0.05).map(([k, m]) => `${k} ${m.material.opacity.toFixed(2)}`) }; });
    if (out) await p.screenshot({ clip: big, path: path.join(out, `echo-${who}-${p0}-${W}.png`) });
    rows.push([who, p0, r.view, r.rule, r.drawn.join('+')]);
  }
  const ok = !errs.length && rows.every(([who, p0, view, rule, drawn]) => view === 0 && (p0 === 0.16 ? rule === who && drawn.startsWith(who) : rule === null && drawn === ''));
  console.log(ok ? 'PASS' : 'FAIL', W, rows.map((r) => r.join(' ')).join(' | '), 'errors', errs.length, errs[0] || ''); clearTimeout(kill); await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
})();
