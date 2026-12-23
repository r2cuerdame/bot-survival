const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..'), T = { '.html': 'text/html', '.js': 'text/javascript' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const p = await browser.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/night-shift/test/costume.html`); await p.waitForFunction(() => window.scan, null, { timeout: 20000 });
  for (const id of await p.evaluate(() => window.ids)) { console.log(id); for (const r of await p.evaluate((id) => window.scan(id), id)) console.log('  ' + Object.entries(r).map(([k, v]) => `${k} ${v}`).join('  ')); }
  console.log('errors', errs.length, errs[0] || ''); await browser.close(); srv.close();
})();
