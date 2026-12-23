const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W, H, story = 'fail', out = '', url = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser, bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const home = url || `http://127.0.0.1:${srv.address().port}/one-lap-record/`;
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__oneLapRecordProbe = (x) => { window.__p = x; }; });
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}x${H}.png`) });
  const st = () => p.evaluate(() => { const x = window.__p, t = x.take(); return { mode: x.mode(), phase: x.game.state.phase, bars: x.game.state.bars, rounds: x.game.state.rounds?.length, take: t && { phase: t.state.phase, k: t.whole(x.heard()), ring: t.state.ring, bars: t.state.bars, scratches: t.state.scratches, cleared: t.state.cleared, total: t.total, end: t.state.map.end }, shelf: !!x.keep().shelf, desk: x.keep().desk && { proven: x.keep().desk.proven, fail: x.keep().desk.fail } }; });
  const until = async (f, cap = 100000) => { const t0 = Date.now(); while (Date.now() - t0 < cap) { const s = await st(); if (f(s)) return s; if (errs.length) throw new Error(errs[0]); await p.waitForTimeout(40); } throw new Error('timeout ' + JSON.stringify(await st())); };
  const open = async () => { await p.goto(home); await p.waitForFunction(() => window.__p, null, { timeout: 25000 }); await arm(); };
  const arm = () => p.evaluate(() => {
    const x = window.__p, L = (window.__log = { gaps: [], late: 0, words: {} });
    x.stage.v.marks = [];
    window.__how = { skip: -1, extra: 0 };
    let last = 0, seen = new Set(), t0 = 0, plan = new Set(), a = 99, cur = null;
    const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    const loop = (now) => {
      if (last) L.gaps.push([now - last, x.mode()]);
      last = now;
      for (const m of x.stage.v.marks) { const o = Math.max(-(m.x - m.w / 2), m.x + m.w / 2 - x.stage.v.W, m.y + m.h / 2 - x.stage.v.H); if (o > (L.words[m.text] ?? 1)) L.words[m.text] = Math.round(o); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const press = () => document.getElementById('stage').dispatchEvent(new PointerEvent('pointerdown', { clientX: x.stage.v.W / 2, clientY: x.stage.v.H * 0.32, bubbles: true, cancelable: true }));
    const pump = () => {
      const m = x.mode(), t = x.heard();
      if (m === 'play') {
        const g = x.game, s = g.state;
        if (s.phase !== 'run') return;
        if (s.t0 !== t0) { t0 = s.t0; seen = new Set(); plan = new Set(); const n = g.slots(); while (plan.size < Math.min(window.__each || 6, n - s.bars)) plan.add(Math.floor(r() * n)); }
        const k = Math.round(g.phaseAt(t));
        if (k < 0 || seen.has(k) || t < g.slotTime(k)) return;
        seen.add(k);
        if (g.duty(k) || (k < g.slots() && plan.has(g.slotOf(k)) && !s.plan)) press();
      } else if (m === 'rec') {
        const q = x.take();
        if (q !== cur) { cur = q; seen = new Set(); }
        if (q.state.phase !== 'run') return;
        const k = Math.round(q.whole(t));
        if (k < 0 || seen.has(k) || t < q.slotTime(k)) return;
        seen.add(k);
        const n = q.state.map.thorns.findIndex((y) => y.k === k);
        if (n >= 0 && n !== window.__how.skip) { L.late = Math.max(L.late, (t - q.slotTime(k)) * 1000); press(); }
        if (n < 0 && q.state.map.parts.some((m) => !m.rest && k >= m.k && k < m.k + m.len) && window.__how.extra > 0) { window.__how.extra--; press(); }
      }
    };
    const ch = new MessageChannel(); let n = 0;
    ch.port1.onmessage = () => { pump(); setTimeout(() => ch.port2.postMessage(n++), 2); };
    ch.port2.postMessage(0);
  });
  const tapZone = async (i) => { const z = await p.evaluate((i) => { const q = window.__p.zones(); const z = q.at(i); return z && { x: z.x + z.w / 2, y: z.y + z.h / 2 }; }, i); await p.touchscreen.tap(z.x, z.y); await p.waitForTimeout(250); };
  const peak = () => p.evaluate(async () => { const x = window.__p, an = x.audio.context.createAnalyser(); an.fftSize = 2048; x.audio.bus('music').connect(an); const b = new Float32Array(2048); let m = 0; for (let i = 0; i < 40; i++) { an.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); await new Promise((r) => setTimeout(r, 40)); } return +m.toFixed(2); });
  await open();
  await p.waitForTimeout(2500);
  await shot('01-title');
  if (story === 'build') {
    await p.touchscreen.tap(W / 2, H * 0.5);
    let took = new Set();
    await until((s) => { if (s.phase === 'drop' && !took.has(s.rounds)) { took.add(s.rounds); setTimeout(() => shot('02-build-drop' + s.rounds), 1100); } if (s.phase === 'run' && s.bars === 2 && !took.has('b')) { took.add('b'); setTimeout(() => shot('02-build-2bar'), 700); } return s.mode === 'desk'; }, 240000);
    await p.waitForTimeout(700);
    await shot('03-desk');
    let s = await st();
    ok(s.desk && !s.desk.proven && !s.shelf, 'a course built by play lands on the desk, unproven');
    const c = await p.evaluate(() => { const d = window.__p.keep().desk; return { rings: d.rings.map((q) => `${q.bars}:${q.notes.length}`).join(' '), took: window.__log.gaps.filter((q) => q[1] === 'play').reduce((a, q) => a + q[0], 0) / 1000 }; });
    console.log('     ', JSON.stringify(c));
    await p.reload(); await p.waitForFunction(() => window.__p); await arm();
    s = await st();
    ok(s.desk && !s.desk.proven, 'and survives a reload');
    await tapZone(-1);
    await tapZone(1);
    s = await until((q) => q.mode === 'rec' && (q.take.ring >= 2 || q.take.phase === 'dead'));
    ok(s.take.phase !== 'dead', 'recording runs on that course');
  } else {
    const rec = JSON.parse(fs.readFileSync(path.join(__dirname, 'course.json'), 'utf8'));
    await p.evaluate((r) => localStorage.setItem('oneLapRecord.v1', JSON.stringify({ shelf: r.shelf, desk: r.desk })), { shelf: process.env.SHELF ? { ...rec.course, take: rec.take } : null, desk: rec.course });
    await open();
    let s = await st();
    ok(s.desk && !s.desk.proven && s.shelf === !!process.env.SHELF, 'an unrecorded course comes back as a test disc');
    await p.waitForTimeout(800);
    await shot('01-title-test-disc');
    await tapZone(-1);
    ok((await st()).mode === 'desk', 'tapping the test disc opens it');
    await p.waitForTimeout(600);
    await shot('03-desk');
  }
  let s, thin = 0;
  if (story === 'fail') {
  await tapZone(0);
  ok((await st()).mode === 'listen', 'tapping the disc plays it');
  thin = await peak();
  await p.waitForTimeout(1500);
  await shot('04-listen-test');
  await p.touchscreen.tap(W / 2, H * 0.9);
  await p.waitForTimeout(300);
  ok((await st()).mode === 'desk' && thin > 0.03, `test disc sounds (peak ${thin}) and a tap returns`);
  await p.evaluate(() => { window.__how.skip = 9; });
  await tapZone(1);
  s = await until((q) => q.mode === 'rec' && q.take.phase === 'dead');
  ok(s.take.cleared === 9, 'missing the tenth thorn stops the take there');
  await p.waitForTimeout(900);
  await shot('05-fail');
  s = await st();
  ok(!s.shelf && s.desk && !s.desk.proven && s.desk.fail > 0, 'failed course stays unproven and off the shelf');
  await p.evaluate(() => { window.__how = { skip: -1, extra: 4 }; });
  await p.touchscreen.tap(W / 2, H * 0.6);
  await p.waitForTimeout(200);
  s = await until((q) => q.take.phase === 'run' && q.take.k > -4);
  ok(s.mode === 'rec', 'one tap retries at once');
  s = await until((q) => q.take.phase === 'dead' || q.take.scratches === 2);
  await shot('06-scratch');
  s = await until((q) => q.take.phase === 'dead', 30000);
  ok(s.take.scratches === 4, 'the fourth scratch ends the take');
  await p.waitForTimeout(900);
  await shot('05-fail-scratch');
  await p.reload(); await p.waitForFunction(() => window.__p); await arm();
  s = await st();
  ok(s.desk && !s.desk.proven && !s.shelf, 'after a reload it is still a test disc');
  await p.waitForTimeout(600);
  await tapZone(-1);
  await p.waitForTimeout(500);
  await shot('03-desk-failed');
  }
  if (story === 'pass') {
  await p.evaluate(() => { window.__how = { skip: -1, extra: 2 }; window.__log.gaps = []; });
  await tapZone(1);
  const seen = new Set();
  s = await until((q) => {
    const t = q.take;
    if (q.mode === 'rec') {
      const id = t.phase === 'drop' ? `08-rest-${t.bars}` : `07-rec-${t.bars}bar-ring${t.ring}`;
      if (!seen.has(id)) { seen.add(id); setTimeout(() => shot(id), t.phase === 'drop' ? 2900 : 900); }
    }
    return q.mode === 'pass' || t.phase === 'dead';
  });
  const g = await p.evaluate(() => { const x = window.__log.gaps.filter((q) => q[1] === 'rec').map((q) => q[0]).sort((a, b) => a - b); return { p50: +x[x.length >> 1].toFixed(1), p95: +x[(x.length * 0.95) | 0].toFixed(1), max: +x.at(-1).toFixed(1), over50: x.filter((q) => q > 50).length, late: +window.__log.late.toFixed(1) }; });
  ok(s.mode === 'pass' && s.shelf, `two scratches still pass and the record is on the shelf ${JSON.stringify(g)}`);
  await p.waitForTimeout(1200);
  await shot('09-pass');
  if (process.env.SHELF) ok(await p.evaluate(() => window.__p.zones().length) === 3, 'a full shelf asks which record to keep');
  await tapZone(0);
  const rich = await peak();
  await p.waitForTimeout(3000);
  await shot('10-listen-record');
  ok((await st()).mode === 'listen' && rich > 0.1, `finished record plays (peak ${rich})`);
  await p.touchscreen.tap(W / 2, H * 0.9);
  await p.waitForTimeout(400);
  await tapZone(process.env.SHELF ? 1 : -1);
  s = await st();
  ok(s.mode === 'title' && s.shelf && !s.desk, 'back to the title with one record on the shelf');
  await p.waitForTimeout(700);
  await shot('11-title-shelf');
  await p.reload(); await p.waitForFunction(() => window.__p); await arm();
  s = await st();
  ok(s.shelf && !s.desk, 'the record survives a reload');
  await p.waitForTimeout(500);
  await tapZone(-1);
  ok((await st()).mode === 'listen', 'and one tap plays it');
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('oneLapRecord.v1')); x.shelf.take[7] += 200; localStorage.setItem('oneLapRecord.v1', JSON.stringify(x)); });
  const words = await p.evaluate(() => window.__log.words);
  await p.reload(); await p.waitForFunction(() => window.__p);
  ok(!(await st()).shelf, 'an edited save loses its place on the shelf');
  ok(!Object.keys(words).length, `no text runs off the screen ${JSON.stringify(words)}`);
  } else {
  const words = await p.evaluate(() => window.__log.words);
  ok(!Object.keys(words).length, `no text runs off the screen ${JSON.stringify(words)}`);
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | '));
  console.log(bad ? `FLOW_FAIL ${bad}` : 'FLOW_PASS', `${W}x${H} ${story}`);
  await browser.close(); srv.close();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => { await browser?.close(); console.log('FLOW_FAIL', String(e).slice(0, 500)); process.exit(1); });
