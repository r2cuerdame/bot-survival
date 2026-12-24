const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [out, url = '', W = '390', H = '844', NIGHT = '2'] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const TAIL = '  requestAnimationFrame(frame);\n});', EYE = '  requestAnimationFrame(frame);\n  window.__p = { state: () => ({ mode, shift, zoomK }), layout: () => L, go: (n) => begin(n) };\n});';
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }), errs = [];
  const c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR', recordVideo: { dir: out, size: { width: +W, height: +H } } }), p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript((n) => localStorage.setItem('nightShiftSlow.save', JSON.stringify({ best: n - 1, day: n, told: { sit: 1, wide: 1, power: 1, phone: 1, screen: 1, chance: 1 }, kicks: 3 })), +NIGHT);
  await p.route('**/js/main.js', async (r) => { const a = await r.fetch(), s = (await a.text()).replaceAll('\r\n', '\n'); await r.fulfill({ response: a, body: s.replace(TAIL, EYE) }); });
  await p.goto(url || `http://127.0.0.1:${srv.address().port}/night-shift/`); await p.waitForFunction(() => window.__p, null, { timeout: 40000 }); await p.waitForTimeout(500);
  const read = () => p.evaluate(() => { const { mode, shift: s } = window.__p.state(); return { mode, time: s.time, blips: s.cams.map((x) => +x.blip.toFixed(2)), crew: s.crew.map((a) => ({ who: a.who, state: a.state, at: a.at, p: +a.p.toFixed(3), guise: a.guise, came: +a.came.toFixed(1), flip: !!a.flip, from: a.from, t: +a.t.toFixed(2) })) }; });
  await p.locator('#go').tap(); for (let i = 0; i < 60 && (await read()).mode !== 'play'; i++) { await p.touchscreen.tap(195, 700); await p.waitForTimeout(150); }
  const log = [], t0 = Date.now(); let n = 0, last = 0;
  while (Date.now() - t0 < 42000) { const s = await read(); if (s.mode !== 'play') break; log.push(s); if (Date.now() - last > 300 && s.crew.some((a) => ['hint', 'gap', 'cross'].includes(a.state) && a.who !== 'sheep')) { last = Date.now(); const a = s.crew.find((x) => ['hint', 'gap', 'cross'].includes(x.state) && x.who !== 'sheep'); await p.screenshot({ path: path.join(out, `s${String(n++).padStart(3, '0')}_${a.who}_${a.state}_${a.at}_${a.p}${a.guise ? '_g' : ''}${a.flip ? '_f' : ''}.jpg`), type: 'jpeg', quality: 70 }); } await p.waitForTimeout(40); }
  fs.writeFileSync(path.join(out, 'log.json'), JSON.stringify(log)); console.log('frames', n, 'errors', errs.length, errs.slice(0, 3)); await c.close(); await b.close(); srv.close();
})();
