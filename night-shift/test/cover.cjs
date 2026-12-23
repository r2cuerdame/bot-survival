const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [out = '', only = 'hall,vent,door,kitchen,laundry'] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('TIMEOUT'); await browser.close(); process.exit(1); }, 80000);
  const p = await browser.newPage({ viewport: { width: 700, height: 525 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/night-shift/test/cover.html`);
  await p.waitForFunction(() => window.cover, null, { timeout: 20000 });
  let ok = true;
  const table = {};
  for (const id of only.split(',')) {
    const [set, eye = 'A'] = id.split(':');
    const r = await p.evaluate(([set, eye]) => window.cover(set, eye), [set, eye]);
    table[id] = r.sum; if (eye === 'A' && set !== 'room') ok &&= r.sum.hidden >= 35 && r.sum.hidden <= 55 && (['hall', 'kitchen'].includes(id) || r.sum.lastClear >= 1.5) && r.sum.touch === 0;
    console.log(id, r.lines.join('\n   '));
    if (out) for (const [n, url] of Object.entries(r.shots)) fs.writeFileSync(path.join(out, `${id.replace(':', '-')}-${n}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.table(table); console.log(ok && !errs.length ? 'COVER_PASS' : 'COVER_FAIL', errs.slice(0, 3));
  clearTimeout(kill); await browser.close(); srv.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
