const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [root, page, W = '390', H = '844', out = '', name = 'new'] = process.argv.slice(2);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  setTimeout(async () => { console.log('FAIL timeout'); await browser.close(); process.exit(1); }, 70000).unref();
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/${page}?seed=7&qa=1`); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  const b = await p.locator('#qa span[data-n="go"]').boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9;
    window.__lum = async (frames) => {
      const { renderer, office, layout } = window.__p, gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, L = layout(), k = w / L.W;
      const box = { wall: [6, 2, 90, 30], monitor: [L.mon[0].x + 6, L.mon[0].y + 30, L.mon[0].w - 12, L.mon[0].h - 36], monitor3: [L.mon[2].x + 6, L.mon[2].y + 30, L.mon[2].w - 12, L.mon[2].h - 36], seat: [L.W * 0.36, L.base + 22, 40, 14], deskL: [8, L.base + 50, 60, 24], deskR: [L.W - 68, L.base + 50, 60, 24], floor: [L.W - 60, L.H - 40, 50, 30] }, sum = {};
      for (let f = 0; f < frames; f++) { await new Promise((r) => requestAnimationFrame(r)); renderer.setRenderTarget(null); renderer.render(office.scene, office.camera); for (const [n, [x, y, a, d]] of Object.entries(box)) { const pw = Math.round(a * k), ph = Math.round(d * k), q = new Uint8Array(pw * ph * 4); gl.readPixels(Math.round(x * k), h - Math.round((y + d) * k), pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, q); let t = 0; for (let i = 0; i < q.length; i += 4) t += q[i] * 0.3 + q[i + 1] * 0.59 + q[i + 2] * 0.11; sum[n] = (sum[n] || 0) + t / (q.length / 4) / frames; } }
      return Object.fromEntries(Object.entries(sum).map(([n, v]) => [n, +v.toFixed(2)]));
    };
  });
  const lum = (n) => p.evaluate((n) => window.__lum(n), n), snap = (n) => out && p.screenshot({ path: path.join(out, `light-${name}-${n}-${W}.png`) });
  await p.evaluate(() => { const s = window.__p.state().shift; s.side = 0; }); await p.waitForTimeout(1500);
  const calm = await lum(40), calm2 = await lum(40); await snap('calm');
  await p.evaluate(() => { const { shift: s } = window.__p.state(); s.flee('raccoon'); s.chance.from = -1; window.__u = s.update; s.update = () => { s.chance.t = Math.min(1.1, s.chance.t + 1 / 60); }; }); await p.waitForTimeout(1300); const warn = await lum(20); await snap('warn');
  await p.evaluate(() => { const s = window.__p.state().shift; s.chance.step = 'pass'; s.chance.t = 0.4; s.update = () => {}; }); await p.waitForTimeout(900); const pass = await lum(40); await snap('pass');
  await p.evaluate(() => { const s = window.__p.state().shift; s.update = window.__u; s.chance.t = 0.5; s.chance.step = 'pass'; s.grab(); s.take(); }); await p.waitForTimeout(5200); const after = await lum(40); await snap('after');
  const rate = (a) => Object.fromEntries(Object.keys(calm).map((k) => [k, +(a[k] / calm[k]).toFixed(2)]));
  console.log(name, `${W}x${H}`, 'calm', JSON.stringify(calm), 'again', JSON.stringify(rate(calm2)), 'warn', JSON.stringify(rate(warn)), 'pass', JSON.stringify(rate(pass)), 'after', JSON.stringify(rate(after)));
  const flat = [warn, pass, after].every((r) => Object.values(rate(r)).every((v) => v > 0.88 && v < 1.12)); console.log(flat ? 'PASS' : 'FAIL');
  await browser.close(); srv.close(); process.exit(flat ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', String(e).slice(0, 400)); await browser?.close(); process.exit(1); });
