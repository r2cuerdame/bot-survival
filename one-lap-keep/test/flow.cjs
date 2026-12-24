const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [w = 390, h = 844, out = '', live = '', want = 'whole'] = process.argv.slice(2);
const W = +w, H = +h, root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = live || `http://127.0.0.1:${srv.address().port}/one-lap-keep/`;
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__oneLapGrowProbe = (x) => { window.__p = x; }; });
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const mode = (m, ms = 20000) => p.waitForFunction((x) => window.__p?.mode() === x, m, { timeout: ms });
  const tap = (x = W / 2, y = H * 0.6) => p.touchscreen.tap(x, y);
  const zone = async (i = 0) => {
    await p.waitForFunction((n) => window.__p.zones().length > n, i, { timeout: 8000 });
    const z = await p.evaluate((n) => { const q = window.__p.zones()[n]; return [q.x + q.w / 2, q.y + q.h / 2, q.w, q.h]; }, i);
    assert.ok(z[2] >= 44 && z[3] >= 44, 'finger size');
    await tap(z[0], z[1]);
  };
  const button = async (sel) => { const b = await p.locator(sel).boundingBox(); await tap(b.x + b.width / 2, b.y + b.height / 2); };
  await p.goto(url);
  await mode('title');
  await p.waitForTimeout(700);
  if (want !== 'play') assert.equal(await p.evaluate(() => window.__p.zones().length), 0, 'title starts as the original');
  await shot('1-title');
  await p.evaluate((slip) => {
    const { game, heard, stage, view, music } = window.__p;
    window.__low = 0;
    window.__music = music.record();
    let t0 = -1, seen = new Set(), plan = new Set(), a = 4321, slipped = !slip;
    const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    const press = () => document.getElementById('stage').dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 400, bubbles: true, cancelable: true }));
    const pump = () => {
      if (stage.v.low) window.__low++;
      const s = game.state;
      if (window.__p.mode() !== 'play' || s.phase !== 'run') return;
      if (s.t0 !== t0) {
        t0 = s.t0; seen = new Set(); plan = new Set();
        const n = game.slots();
        while (plan.size < Math.min(7, n - s.bars)) { const x = Math.floor(r() * n); if ([...plan].filter((y) => y >> 3 === x >> 3).length < 7) plan.add(x); }
      }
      const t = heard(), k = Math.round(game.phaseAt(t));
      for (const q of [k, k + 1]) {
        if (q < 0 || seen.has(q)) continue;
        const duty = game.duty(q);
        if (!duty && !(q < game.slots() && plan.has(game.slotOf(q)) && !s.plan)) continue;
        if (duty && !slipped && s.cleared >= 1) { slipped = true; seen.add(q); continue; }
        if (t >= game.slotTime(q)) { seen.add(q); press(); }
      }
    };
    const ch = new MessageChannel();
    ch.port1.onmessage = () => { pump(); setTimeout(() => ch.port2.postMessage(0), 2); };
    ch.port2.postMessage(0);
  }, want === 'slip');
  await tap();
  await mode('play');
  for (const [n, test] of [['2-plant', (s) => s.spikes.size >= 4 && s.bars === 1], ['3-two', (s) => s.phase === 'run' && s.bars === 2 && s.spikes.size >= 4], ['4-four', (s) => s.phase === 'run' && s.bars === 4 && s.spikes.size >= 4]]) {
    await p.waitForFunction(`(${test})(window.__p.game.state)`, null, { timeout: 90000 });
    await shot(n);
  }
  await mode('result', 120000);
  await p.waitForTimeout(2200);
  await shot('5-result');
  const end = await p.evaluate(() => ({ falls: window.__p.game.state.stats.falls, land: window.__p.game.state.land, low: window.__low, desk: !!window.__p.shelf?.desk, taps: window.__p.shelf?.desk?.taps.length }));
  assert.equal(end.low, 0, 'no low camera while playing');
  if (process.env.MUSIC) fs.writeFileSync(process.env.MUSIC, JSON.stringify({ land: end.land, music: await p.evaluate(() => window.__music.filter((m) => m.part !== 'end').map(({ s16, part, bars, key, bass, voice, chord, heat }) => [s16, part, bars, key, bass, voice, chord, heat].join())) }));
  if (want === 'play') { console.log(`${W}x${H} play only`, 'errors', errs.length); return; }
  if (want === 'slip') {
    assert.ok(end.falls > 0 && !end.desk, 'a run with a fall is not a record');
    assert.equal(await p.evaluate(() => window.__p.zones().length), 0);
    await tap(); await mode('play');
    console.log(`${W}x${H} slip`, JSON.stringify({ falls: end.falls, record: end.desk }), 'errors', errs.length, errs.join('|'));
    assert.equal(errs.length, 0);
    return;
  }
  assert.ok(end.falls === 0 && end.desk, 'flawless run is kept');
  const played = await p.evaluate(() => window.__music.filter((m) => m.part !== 'end').map(({ s16, part, bars, key, bass, voice, chord, heat }) => [s16, part, bars, key, bass, voice, chord, heat].join()));
  await p.reload();
  await mode('title');
  await p.waitForTimeout(400);
  await shot('6-title-draft');
  await zone(0);
  await mode('record');
  await p.waitForTimeout(500);
  assert.ok(await p.locator('.done').isDisabled());
  await shot('7-cover-empty');
  await button('[data-word=strawberry]'); await button('[data-slot=center] .place');
  assert.ok(await p.locator('.done').isDisabled(), 'one word is not enough');
  await button('[data-word=moonlight]'); await button('[data-slot=background] .place');
  await p.waitForTimeout(400);
  await shot('8-cover-words');
  await button('.done');
  await p.waitForTimeout(1200);
  await shot('9-cover-done');
  await button('.register');
  await p.waitForTimeout(300);
  assert.match(await p.locator('.record-status').textContent(), /등록/);
  await shot('10-shelf');
  await p.reload();
  await mode('title');
  await p.waitForTimeout(400);
  await shot('11-title-shelf');
  await zone(0);
  await mode('record');
  assert.equal(await p.locator('.record-title').textContent(), '딸기 달빛');
  await p.evaluate(() => { window.__music = window.__p.music.record(); window.__gaps = []; let l = 0; const f = (t) => { if (l) window.__gaps.push(t - l); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await button('.listen-record');
  await mode('listen');
  for (const [n, bars] of [['12-listen-one', 1], ['13-listen-two', 2], ['14-listen-four', 4]]) {
    await p.waitForFunction((b) => { const s = window.__p.listener.probe().game.state; return s.phase === 'run' && s.bars === b && s.spikes.size >= 4; }, bars, { timeout: 90000 });
    assert.ok(await p.evaluate(() => !!window.__p.listener.probe().stage.v.low), 'low camera while listening');
    await shot(n);
  }
  await p.waitForFunction(() => window.__p.listener.probe().game.state.phase === 'done', null, { timeout: 90000 });
  await p.waitForTimeout(900);
  await shot('15-listen-end');
  const heard = await p.evaluate(() => ({ land: window.__p.listener.probe().game.state.land, falls: window.__p.listener.probe().game.state.stats.falls, music: window.__music.filter((m) => m.part !== 'end').map(({ s16, part, bars, key, bass, voice, chord, heat }) => [s16, part, bars, key, bass, voice, chord, heat].join()), gaps: window.__gaps }));
  assert.deepEqual(heard.land, end.land, 'same planet');
  assert.equal(heard.falls, 0);
  const off = played.map((x, i) => (x === heard.music[i] ? -1 : i)).filter((i) => i >= 0);
  await mode('record', 12000);
  await button('.close-record');
  await mode('title');
  await tap(); await mode('play');
  const g = heard.gaps.sort((a, b) => a - b);
  console.log(`${W}x${H}`, JSON.stringify({ taps: end.taps, musicSteps: played.length, replaySteps: heard.music.length, musicDiff: off.length, first: off.slice(0, 3).map((i) => [i, played[i], heard.music[i]]), listenP95: +g[(g.length * 0.95) | 0].toFixed(1), listenMax: +g.at(-1).toFixed(1) }), 'errors', errs.length, errs.join('|'));
  assert.equal(errs.length, 0);
})().then(() => 0, (e) => { console.log('FAIL', W, String(e.stack).slice(0, 700)); return 1; }).then(async (x) => { await browser?.close(); process.exit(x); });
