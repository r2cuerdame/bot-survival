const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', url = '', only = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser, failed = 0;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const jobs = [];
  const run = (name, handler, check) => { if (!only || only.split(',').includes(name)) jobs.push(() => one(name, handler, check)); };
  const one = async (name, handler, check) => {
    const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
    const p = await c.newPage(), errs = [], beats = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.text().startsWith('beat ') ? beats.push(m.text()) : ['error', 'warning'].includes(m.type()) && !(name === 'missing' && /404/.test(m.text())) && errs.push(m.text()));
    await p.addInitScript(() => { window.__matchSkyProbe = (x) => { window.__p = x; setInterval(() => console.log(`beat ${x.mode} ${x.audio.state} ${x.audio.context ? x.audio.context.currentTime : 0}`), 250); }; });
    if (handler) await p.route('**/assets/items/*.png', handler);
    const t0 = Date.now();
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/match-sky/`) + '?seed=7', { waitUntil: 'commit' });
    const api = {
      p, beats,
      start: async (ms = 20000) => { await p.waitForFunction(() => window.__p, null, { timeout: ms }); return Date.now() - t0; },
      art: () => p.evaluate(() => Object.keys(window.__p.ART).length),
      mode: () => p.evaluate(() => window.__p.mode),
      tap: () => p.touchscreen.tap(+W / 2, +H / 2),
      shot: (n) => out && p.screenshot({ path: path.join(out, `art-${n}-${W}x${H}.png`) })
    };
    let note = '';
    try { note = await check(api); } catch (e) { errs.push(String(e).slice(0, 300)); }
    if (errs.length) failed++;
    console.log(errs.length ? 'FAIL' : 'PASS', name, note || '', errs.join(' | '));
    await c.close();
  };
  const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${a} != ${b}`); };
  run('normal', null, async (a) => { const ms = await a.start(); eq(await a.art(), 5, 'art'); await sleep(2500); await a.shot('normal'); return `${ms}ms`; });
  run('missing', (r) => r.request().url().includes('clock_edge') ? r.fulfill({ status: 404, body: '' }) : r.continue(), async (a) => {
    const ms = await a.start(); eq(await a.art(), 0, 'art'); await a.tap(); await sleep(1500); eq(await a.mode(), 'play', 'mode'); await a.shot('missing'); return `${ms}ms`;
  });
  run('stalled', (r) => r.request().url().includes('kettle.png') ? undefined : r.continue(), async (a) => {
    await sleep(900);
    await a.p.setViewportSize({ width: +H, height: +W }); await sleep(200);
    await a.p.setViewportSize({ width: +W, height: +H });
    await a.tap();
    const ms = await a.start(6000); eq(await a.mode(), 'title', 'tap while waiting'); eq(await a.art(), 0, 'art');
    await sleep(300); await a.tap(); await sleep(1500); eq(await a.mode(), 'play', 'mode'); await a.shot('stalled'); return `${ms}ms`;
  });
  const heard = (a) => { const last = a.beats.at(-1) || ''; if (!/^beat play running/.test(last) || +last.split(' ')[3] < 0.5) throw new Error(`sound: ${last}`); return last; };
  run('sound', null, async (a) => { await sleep(1500); await a.tap(); await sleep(1500); return heard(a); });
  run('sound-early-tap', (r) => r.request().url().includes('kettle.png') ? undefined : r.continue(), async (a) => {
    await sleep(1000); await a.tap(); await sleep(2800); await a.tap(); await sleep(1500); return heard(a);
  });
  let open; const gate = new Promise((r) => { open = r; });
  run('late', async (r) => { if (r.request().url().includes('kettle.png')) await gate; await r.continue(); }, async (a) => {
    const ms = await a.start(6000); await a.tap(); await sleep(500);
    open(); await sleep(1000); eq(await a.art(), 0, 'art during round');
    await a.p.setViewportSize({ width: +W, height: +H - 40 }); await sleep(200);
    await a.p.setViewportSize({ width: +W, height: +H }); await sleep(200);
    eq(await a.art(), 0, 'art after resize'); await a.shot('late-same-round');
    await a.p.waitForFunction(() => window.__p.mode === 'over', null, { timeout: 90000 }); await sleep(1200);
    await a.tap(); await sleep(800); eq(await a.mode(), 'play', 'mode'); eq(await a.art(), 5, 'art next round'); await a.shot('late-next-round'); return `${ms}ms`;
  });
  const lane = async () => { while (jobs.length) await jobs.shift()(); };
  await Promise.all([lane(), lane()]);
  await browser.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
