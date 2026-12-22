import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shot = process.argv[2] || '';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const p = path.join(root, rel);
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
let pass = false;
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/test/selftest.html`);
  await page.waitForFunction(() => window.__SELFTEST, null, { timeout: 120000 });
  const r = await page.evaluate(() => window.__SELFTEST);
  console.log(r.lines.join('\n'));
  console.log('\ntheme/sound peak_dB mid_1-4k_% tail_s call_ms');
  r.stats.forEach((s) => console.log(`${s.theme}/${s.name} ${s.peakDb} ${s.midPct} ${s.tail} ${s.callMs}`));

  const demo = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const demoErrors = [];
  demo.on('pageerror', (e) => demoErrors.push(String(e)));
  demo.on('console', (m) => m.type() === 'error' && demoErrors.push(m.text()));
  await demo.addInitScript(() => {
    window.__vib = [];
    Object.defineProperty(navigator, 'vibrate', { value: (p) => (window.__vib.push(p), true), configurable: true });
  });
  await demo.goto(`${base}/index.html`);
  await demo.tap('#start');
  await demo.waitForFunction(() => window.__demo && window.__demo.state() === 'running', null, { timeout: 5000 });
  const buttons = await demo.$$('[data-sound]');
  for (const b of buttons) {
    await b.tap();
    await demo.waitForTimeout(60);
  }
  for (const t of await demo.$$('[data-theme]')) {
    await t.tap();
    await demo.waitForTimeout(30);
  }
  const counts = await demo.evaluate(() => ({ played: window.__demo.played, vib: window.__vib.length, overflow: document.documentElement.scrollWidth > window.innerWidth }));
  if (shot) await demo.screenshot({ path: shot, fullPage: true });
  console.log(`\ndemo 390x844: buttons ${buttons.length}, played ${counts.played}, vibrate calls ${counts.vib}, horizontal overflow ${counts.overflow}, errors ${demoErrors.length}`);
  demoErrors.forEach((e) => console.log('  demo error: ' + e));
  errors.forEach((e) => console.log('  selftest error: ' + e));
  const demoOk = demoErrors.length === 0 && counts.played === buttons.length && counts.vib > 0 && !counts.overflow;
  pass = r.pass && errors.length === 0 && demoOk;
} finally {
  await browser.close();
  server.close();
}
console.log(pass ? 'SELFTEST_PASS' : 'SELFTEST_FAIL');
process.exitCode = pass ? 0 : 1;
