const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [parts = 'late,lost,swap', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }, KEY = process.env.KEY || 'nightShiftSlow.save', DAY = process.env.DAY || 'n1';
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await PW.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', parts); await browser.close(); process.exit(1); }, 85000);
  const info = {}, ok = {}, errs = [];
  const open = async (rule) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), asked = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/404/.test(m.text()) && errs.push(m.text()));
    await p.addInitScript(([k, v]) => { window.__nightShiftProbe = (x) => { window.__p = x; window.__at = performance.now(); }; if (!localStorage.getItem(k)) localStorage.setItem(k, v); window.__g = []; window.__slow = []; window.__free = 0; let l = 0; const go = (t) => { if (l && window.__on) { window.__g.push(t - l); if (t - l > 30) window.__slow.push([Math.round(t - window.__free), Math.round(t - l)]); } l = t; requestAnimationFrame(go); }; requestAnimationFrame(go); }, [KEY, JSON.stringify({ told: { sit: 1, wide: 1, phone: 1, power: 1, screen: 1, chance: 1 } })]);
    if (rule) await p.route('**/assets/map-*.webp', (r) => { asked.push(r.request().url()); return rule(r); });
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__p, null, { timeout: 30000 });
    const paper = () => p.evaluate(() => { const s = window.__p.office.map.root.children[0]; return s.material.map.image.src?.split('/').pop() ?? null; });
    const play = async () => { await p.waitForTimeout(400); await p.locator(`#qa span[data-n="${DAY}"]`).tap(); await p.waitForFunction(() => window.__p.state().mode === 'play'); await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.side = s.chair = -1; }); const a = await p.evaluate(() => window.__p.state().shift.time); await p.waitForTimeout(700); return await p.evaluate(() => window.__p.state().shift.time) > a + 0.3; };
    const frames = () => p.evaluate(() => { window.__on = 0; return { n: window.__g.length, max: +Math.max(...window.__g).toFixed(1), over50: window.__g.filter((x) => x > 50).length, slow: window.__slow }; });
    return { c, p, asked, paper, play, frames, at: () => p.evaluate(() => Math.round(window.__at)), snap: (n) => out && p.screenshot({ path: path.join(out, `${n}.png`) }) };
  };
  const run = {
    async late() {
      let free; const gate = new Promise((r) => { free = r; }), g = await open(async (r) => { await gate; await r.continue(); });
      info.late = { start: await g.at() }; ok.lateWaits = info.late.start >= 4000 && info.late.start < 9000; ok.lateBare = (await g.paper()) === null; ok.latePlays = await g.play(); ok.lateStillBare = (await g.paper()) === null; await g.snap('late-before');
      await g.p.evaluate(() => { window.__on = 1; }); await g.p.waitForTimeout(400); await g.p.evaluate(() => { window.__free = performance.now(); }); free(); await g.p.waitForFunction(() => window.__p.office.map.root.children[0].material.map.image.src, null, { timeout: 8000 }); await g.p.waitForTimeout(700);
      info.late.frames = await g.frames(); ok.lateFrames = !info.late.frames.over50; ok.lateShows = (await g.paper()) === 'map-ko.webp'; await g.snap('late-after'); await g.c.close();
    },
    async lost() {
      const g = await open((r) => r.fulfill({ status: 404, body: '' })); info.lost = { start: await g.at() }; ok.lostFast = info.lost.start < 4000; ok.lostBare = (await g.paper()) === null; ok.lostPlays = await g.play(); ok.lostAsked = g.asked.length > 0; await g.snap('lost'); await g.c.close();
    },
    async swap() {
      const g = await open(); info.swap = { start: await g.at() }; ok.swapKo = (await g.paper()) === 'map-ko.webp'; await g.p.waitForTimeout(500); await g.p.locator('#open').tap(); await g.p.waitForTimeout(300); await g.p.evaluate(() => { window.__on = 1; });
      for (const lang of ['en', 'ko', 'en']) { await g.p.locator(`[data-set="lang:${lang}"]`).tap(); await g.p.waitForFunction((l) => window.__p.office.map.root.children[0].material.map.image.src.endsWith(`map-${l}.webp`), lang, { timeout: 5000 }); ok[`swap-${lang}`] = true; await g.p.waitForTimeout(300); }
      info.swap.frames = await g.frames(); ok.swapFrames = !info.swap.frames.over50; await g.c.close();
    }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', parts, Object.entries(ok).filter((x) => !x[1]).map((x) => x[0]).join() || `${Object.keys(ok).length} ok`, JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });
