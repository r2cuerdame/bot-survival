const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [out, sizes = '390x844,320x568', views = 'a,b,c', at = '20,29.5,40.9', arm = 'left', url = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const errs = [];
  try {
    await Promise.all(sizes.split(',').map(async (size) => {
      const [width, height] = size.split('x').map(Number);
      const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
      p.on('pageerror', (e) => errs.push(e.message));
      p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
      await p.addInitScript(() => { window.__oneLapNeedleProbe = (x) => { window.__p = x; }; });
      await p.goto((url || `http://127.0.0.1:${srv.address().port}/one-lap-needle/`) + '?arm=' + arm);
      await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
      for (const v of views.split(',')) for (const c of at.split(',')) {
        await p.evaluate(async ({ v, c }) => {
          const { stage, view, show } = window.__p;
          show(v);
          window.__raf ??= window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame = () => 0;
          for (let i = 0; i < 4; i++) await new Promise((r) => window.__raf(r));
          const beat = (((c / 2) % 1) + 1) % 1;
          stage.render({ ...view, view: v, c, now: 50, dt: 0, kick: Math.pow(1 - beat, 3), still: true });
          await new Promise((r) => window.__raf(() => window.__raf(r)));
        }, { v, c: +c });
        await p.screenshot({ path: path.join(out, `${size}-${v}-${arm}-${c}.png`) });
      }
    }));
  } finally {
    await b.close();
    srv.close();
  }
  console.log(errs.length ? 'SHOTS_FAIL ' + errs.join(' | ') : 'SHOTS_OK');
})();
