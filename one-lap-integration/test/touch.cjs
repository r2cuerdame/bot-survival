const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await c.newPage(), cdp = await c.newCDPSession(p);
  await p.addInitScript(() => { window.__oneLapIntegrationProbe = (x) => {
    window.__p = x;
    window.__peak = () => { const a = x.audio.context; if (!window.__an) { window.__an = a.createAnalyser(); x.audio.bus('music').connect(window.__an); window.__top = 0; setInterval(() => { const d = new Float32Array(2048); window.__an.getFloatTimeDomainData(d); for (const v of d) window.__top = Math.max(window.__top, Math.abs(v)); }, 20); } };
    window.__peak();
  }; });
  await p.goto(process.argv[2] || `http://127.0.0.1:${srv.address().port}/one-lap-integration/`);
  await p.waitForTimeout(4000);
  const look = async (name) => {
    const r = await cdp.send('Runtime.evaluate', { userGesture: false, returnByValue: true, expression: 'JSON.stringify({ audio: __p.audio.context.state, clock: +__p.audio.now().toFixed(2), mode: __p.mode(), beat: +__p.game.phaseAt(__p.heard()).toFixed(1), peak: +__top.toFixed(2) })' });
    console.log(name.padEnd(12), r.result.value);
    return JSON.parse(r.result.value);
  };
  await look('before');
  const at = [{ x: 195, y: 500 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at });
  await p.waitForTimeout(80);
  await look('finger down');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(1500);
  const r = await look('1.5 s later');
  const ok = r.audio === 'running' && r.peak > 0.05 && r.beat > -6;
  console.log(ok ? 'TOUCH_PASS' : 'TOUCH_FAIL');
  await b.close(); srv.close();
})();
