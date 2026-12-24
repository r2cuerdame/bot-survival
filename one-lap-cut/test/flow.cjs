const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [w = 390, h = 844, out = '', live = '', part = 'all'] = process.argv.slice(2);
const on = (x) => part === 'all' || part === x || (part === 'back' && x === 'grow');
const seed = fs.readFileSync(path.join(__dirname, 'course.json'), 'utf8');
const W = +w, H = +h, root = path.resolve(__dirname, '../..');
const EACH = +(process.env.EACH || 7);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser, page;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = live || `http://127.0.0.1:${srv.address().port}/one-lap-cut/`;
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = page = await c.newPage(), errs = [];
  const cdp = await c.newCDPSession(p);
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => {
    window.__oneLapCutProbe = (x) => { window.__p = x; };
    window.__touch = 0;
    addEventListener('pointerdown', (e) => { if (e.isTrusted && e.pointerType === 'touch') window.__touch++; }, true);
  });
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const mode = (m, ms = 20000) => p.waitForFunction((x) => window.__p?.mode() === x, m, { timeout: ms, polling: 50 });
  const tap = async (x = W / 2, y = H * 0.6) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const zone = async (i) => {
    await p.waitForFunction((n) => window.__p.zones().length > n, i, { timeout: 8000 });
    const z = await p.evaluate((n) => { const q = window.__p.zones()[n]; return [q.x + q.w / 2, q.y + q.h / 2, q.w, q.h]; }, i);
    assert.ok(z[2] >= 44 && z[3] >= 44, 'finger size ' + z);
    await tap(z[0], z[1]);
  };
  const button = async (sel) => { const b = await p.locator(sel).boundingBox(); await tap(b.x + b.width / 2, b.y + b.height / 2); };
  const saved = () => p.evaluate(() => localStorage.getItem('oneLapCut.records'));
  const lens = () => p.evaluate(() => {
    const v = window.__p.slant.v;
    return { flat: v.flat, wide: v.low.wide };
  });

  const drive = async (find, until, ms) => {
    const end = Date.now() + ms;
    let hits = 0;
    const done = new Set();
    while (Date.now() < end) {
      const x = await p.evaluate(find);
      if (await p.evaluate(until)) return hits;
      if (x && !done.has(x.id)) {
        done.add(x.id);
        const wait = x.in * 1000 - 9;
        if (wait > 1) await new Promise((r) => setTimeout(r, wait));
        await tap();
        hits++;
      } else await new Promise((r) => setTimeout(r, 6));
    }
    throw new Error('drive timeout');
  };
  let grew = null, usesTrack = false, cut = null, store = null, planted = 0, jumped = 0, diff = 0;
  const helpers = () => p.evaluate(() => {
    window.__log = window.__p.music.record();
    window.__cutNext = () => {
      const { take, map } = window.__p.cutter.probe(), t = window.__p.heard(), k = (t - take.state.origin) / (30 / 108);
      const x = map.thorns.find((q) => q.k > k - 0.12);
      return x && x.k < k + 0.7 && x.k !== window.__skip ? { id: take.state.origin + '/' + x.k, in: (x.k - k) * (30 / 108) } : null;
    };
  });
  await p.goto(url);
  await mode('title');
  if (!['all', 'grow', 'back'].includes(part)) {
    await p.evaluate(([s, kind]) => { const x = JSON.parse(s); localStorage.setItem('oneLapCut.records', JSON.stringify(kind === 'listen' ? { shelf: { ...x, title: null, cover: { border: null, center: 'strawberry', background: 'moonlight' } }, desk: null, draft: null } : { shelf: null, desk: null, draft: { rules: x.rules, rounds: x.rounds } })); }, [seed, part]);
    await p.reload();
    await mode('title');
  }
  await helpers();
  await p.evaluate(() => {
    const { slant, cutter } = window.__p;
    const word = slant.word;
    window.__preFinish = new Set();
    slant.word = (text, ...args) => {
      if (window.__p.mode() === 'cut' && cutter.phase !== 'done') window.__preFinish.add(text);
      return word(text, ...args);
    };
  });
  await p.waitForTimeout(500);
  if (on('grow')) {
  assert.equal(await p.evaluate(() => window.__p.zones().length), 0, 'first screen as the original');
  await shot('01-title');
  await p.evaluate((each) => {
    let a = 4321, t0 = null, plan = new Set();
    const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    window.__low = 0;
    const look = () => { if (window.__p.mode() === 'play' && window.__p.stage.v.low) window.__low++; requestAnimationFrame(look); };
    look();
    window.__next = () => {
      const { game, heard } = window.__p, s = game.state;
      if (s.phase !== 'run' || s.plan) return null;
      if (s.t0 !== t0) {
        t0 = s.t0; plan = new Set();
        while (plan.size < Math.min(each, game.slots() - s.bars)) { const x = Math.floor(r() * game.slots()); if ([...plan].filter((y) => y >> 3 === x >> 3).length < 7) plan.add(x); }
      }
      const t = heard();
      for (let q = Math.max(0, Math.ceil(game.phaseAt(t) - 0.12)); q < game.phaseAt(t) + 0.7; q++) if (game.duty(q) || (q < game.slots() && plan.has(game.slotOf(q)) && !s.spikes.has(game.slotOf(q)) && !s.pile[game.slotOf(q)])) return { id: t0 + '/' + q, in: game.slotTime(q) - t };
      return null;
    };
  }, EACH);
  await tap();
  await mode('play');
  const shots = [['02-play-1', (s) => s.bars === 1 && s.spikes.size >= 4], ['03-play-2', (s) => s.bars === 2 && s.spikes.size >= 4], ['04-play-4', (s) => s.bars === 4 && s.spikes.size >= 4]];
  const snaps = (async () => { for (const [n, f] of shots) { await p.waitForFunction(`(${f})(window.__p.game.state)`, null, { timeout: 90000 }); await shot(n); } })();
  const transition = p.waitForFunction(() => {
    const { cutter, mode } = window.__p;
    if (mode() !== 'cut') return false;
    const { view, scene } = cutter.probe();
    return view.landing?.blend > 0.25 && scene.phaseAt(view.t) < 0;
  }, null, { timeout: 150000 }).then(async () => {
    await shot('05-landing');
  });
  planted = await drive('window.__next()', "window.__p.mode() === 'cut'", 150000);
  await Promise.all([snaps, transition]);
  assert.equal(await p.evaluate(() => window.__low), 0, 'growth keeps the original camera');
  grew = await p.evaluate(() => ({ land: window.__p.game.state.land, falls: window.__p.game.state.stats.falls }));
  store = JSON.parse(await saved());
  assert.ok(store.draft && !store.shelf && !store.desk, 'the stage alone is not a record');
  }
  if (part !== 'listen') {
  if (!on('grow')) await zone(0);
  await mode('cut');
  await p.waitForFunction(() => window.__p.slant.v.flat);
  usesTrack = await p.evaluate(() => Boolean(window.__p.cutter.probe().map.point));
  assert.ok((await lens()).flat, 'the course is on one plane');
  }
  if (part === 'back') {
  await p.waitForTimeout(900);
  await zone(0);
  await mode('title');
  await shot('30-back-from-run');
  assert.ok(JSON.parse(await saved()).draft, 'leaving a run keeps the course');
  await zone(0);
  await mode('cut');
  await drive('window.__cutNext()', "window.__p.cutter.phase !== 'run'", 250000);
  assert.equal(await p.evaluate(() => window.__p.cutter.phase), 'done');
  await p.waitForTimeout(900);
  const made = await saved();
  await zone(0);
  await mode('title');
  await p.waitForTimeout(400);
  await shot('31-back-made');
  await zone(0);
  await mode('record');
  assert.equal(await p.locator('h1').textContent(), '이름과 표지', 'a made record is not made again');
  await button('.close-record');
  await mode('title');
  assert.equal(await saved(), made, 'nothing lost on the way');
  }
  if (on('fail')) {
  await p.waitForTimeout(700);
  await shot('07-cut-lead');
  await p.waitForFunction(() => window.__p.cutter.phase === 'dead', null, { timeout: 30000 });
  await p.waitForTimeout(750);
  await shot('08-fail-still');
  const stopped = await lens();
  await p.waitForTimeout(250);
  const settled = await lens();
  assert.ok(stopped.flat);
  assert.ok(Math.abs(settled.wide - stopped.wide) < 0.5, 'the camera settles after a miss');
  store = JSON.parse(await saved());
  assert.ok(store.draft && !store.shelf && !store.desk, 'a failed run earns no record');
  assert.deepEqual(store.draft.misses, [await p.evaluate(() => window.__p.cutter.share)]);
  assert.ok((await p.evaluate(() => [...window.__preFinish])).every((text) => !/레코드|숨 고르기|^\d+$/.test(text)), 'no record label or countdown before a clean finish');
  await tap();
  await p.waitForFunction(() => window.__p.cutter.phase === 'run');
  const empty = await p.evaluate(() => {
    const { map } = window.__p.cutter.probe();
    const land = [...Array(map.end).keys()].filter((k) => k > map.thorns[0].k && !map.at.has(k) && map.parts.some((m) => !m.rest && k >= m.k && k < m.k + m.len));
    return land.find((k) => !map.at.has(k + 1) && !map.at.has(k - 1)) ?? land[0];
  });
  await p.evaluate((k) => { const old = window.__cutNext; window.__old = old; window.__cutNext = () => { const { take } = window.__p.cutter.probe(), now = (window.__p.heard() - take.state.origin) / (30 / 108); if (k > now - 0.12 && k < now + 0.7 && !(old() && old().in < (k - now) * (30 / 108))) return { id: 'x', in: (k - now) * (30 / 108) }; return old(); }; }, empty);
  await drive('window.__cutNext()', "window.__p.cutter.phase === 'dead'", 60000);
  const why = await p.evaluate(() => window.__p.cutter.probe().take.state.why);
  await p.waitForTimeout(700);
  await shot('09-fail-empty');
  assert.equal(why, 'empty');
  store = JSON.parse(await saved());
  assert.ok(store.draft && !store.shelf && !store.desk);
  await p.evaluate(() => { window.__cutNext = window.__old; const { map } = window.__p.cutter.probe(); window.__skip = map.thorns.at(-1).k; });
  await tap();
  await p.waitForFunction(() => window.__p.cutter.phase === 'run');
  await drive('window.__cutNext()', "window.__p.cutter.phase === 'dead'", 200000);
  await p.waitForTimeout(700);
  await shot('10-fail-last');
  store = JSON.parse(await saved());
  assert.ok(store.draft && !store.shelf && !store.desk, 'missing only the last thorn is still a failure');
  assert.equal(store.draft.misses.length, 3, 'mark the three different failure positions');
  await p.reload();
  await mode('title');
  assert.deepEqual(JSON.parse(await saved()).draft.misses, store.draft.misses, 'keep the marks after reload');
  await p.waitForTimeout(400);
  await shot('11-title-course');
  await helpers();
  await zone(0);
  await mode('cut');
  }
  if (on('make')) {
  await p.evaluate(() => {
    window.__lens = new Set(); window.__gaps = []; let l = 0;
    const f = (t) => { if (['cut', 'listen'].includes(window.__p.mode())) { const v = window.__p.slant.v; if (v.low) window.__lens.add(v.low.wide); if (l) window.__gaps.push(t - l); l = t; } else l = 0; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await mode('cut');
  const mids = (async () => { for (const [n, q] of [['12-cut-early', 0.12], ['13-cut-mid', 0.5], ['14-cut-late', 0.85]]) { await p.waitForFunction((x) => window.__p.cutter.share > x, q, { timeout: 200000 }); await shot(n); } })();
  jumped = await drive('window.__cutNext()', "window.__p.cutter.phase !== 'run'", 250000);
  await mids;
  assert.equal(await p.evaluate(() => window.__p.cutter.phase), 'done');
  await p.waitForTimeout(1200);
  await shot('15-made');
  cut = await p.evaluate(() => ({ thorns: window.__p.cutter.probe().map.thorns.length, end: window.__p.cutter.probe().map.end, land: window.__p.cutter.probe().map.land, log: window.__log.filter((m) => m.part !== 'end' && m.t - window.__p.cutter.probe().take.state.origin >= -1e-6).map((m) => [m.s16, m.part, m.bars, m.key, m.bass, m.voice, m.chord, m.heat].join()) }));
  if (grew) assert.deepEqual(cut.land, grew.land, 'same planet as the finished stage');
  store = JSON.parse(await saved());
  assert.ok(store.desk && !store.draft && !store.shelf, 'made, waiting for a name');
  await zone(1);
  await mode('record');
  await p.waitForTimeout(500);
  await button('[data-word=strawberry]'); await button('[data-slot=center] .place');
  await button('[data-word=moonlight]'); await button('[data-slot=background] .place');
  await button('.done');
  await p.waitForTimeout(1200);
  await shot('16-cover');
  await button('.register');
  await p.waitForTimeout(300);
  await shot('17-shelf');
  const gaps = (await p.evaluate(() => window.__gaps)).sort((x, y) => x - y);
  const range = await p.evaluate(() => Math.max(...window.__lens) - Math.min(...window.__lens));
  if (usesTrack) assert.ok(range > 20, 'the camera pulls back as the rabbit moves outward');
  else assert.equal(range, 0, 'the legacy camera remains fixed');
  console.log(`${W} run frames p95 ${gaps[(gaps.length * 0.95) | 0].toFixed(1)} max ${gaps.at(-1).toFixed(1)}`);
  }
  if (on('listen')) {
  await p.reload();
  await mode('title');
  await p.waitForTimeout(400);
  await shot('18-title-shelf');
  await zone(0);
  await mode('record');
  const before = await saved();
  assert.ok(JSON.parse(before).shelf);
  await p.evaluate(() => {
    window.__lens2 = new Set(); window.__jumps = new Set(); window.__log = window.__p.music.record();
    const f = () => {
      if (window.__p.mode() === 'listen') {
        const { scene, t0 } = window.__p.listener.probe();
        const v = window.__p.slant.v;
        if (v.flat && v.low) window.__lens2.add(Math.round(v.low.wide));
        for (const at of scene.state.taps) window.__jumps.add(Math.round((at - t0) * 1000));
      }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await button('.listen-record');
  await mode('listen');
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(330); await tap(W * (0.3 + (i % 4) * 0.12), H * 0.6); }
  assert.equal(await p.evaluate(() => window.__p.mode()), 'listen', 'taps do nothing while listening');
  await shot('19-listen');
  await p.waitForFunction(() => { const q = window.__p.listener.probe(); return q.scene.phaseAt(window.__p.heard()) > q.map.end * 0.6; }, null, { timeout: 200000 });
  await shot('20-listen-late');
  await p.waitForFunction(() => window.__p.listener.probe().scene.state.phase === 'done', null, { timeout: 200000 });
  await p.waitForTimeout(800);
  await shot('21-listen-end');
  const heard = await p.evaluate(() => ({ lens: [...window.__lens2], log: window.__log.filter((m) => m.part !== 'end' && m.t - window.__p.listener.probe().t0 >= -1e-6).map((m) => [m.s16, m.part, m.bars, m.key, m.bass, m.voice, m.chord, m.heat].join()), jumps: [...window.__jumps] }));
  await mode('record', 15000);
  assert.equal(await saved(), before, 'listening changes nothing in the record');
  assert.ok(heard.lens.length > 0, 'the saved run uses the flat camera');
  assert.deepEqual(heard.jumps, JSON.parse(before).shelf.taps, 'replay only the recorded jumps');

  if (cut) {
    diff = cut.log.filter((x, i) => x !== heard.log[i]).length;
    assert.equal(cut.log.length, heard.log.length, 'same number of music steps');
  }
  await button('.listen-record');
  await mode('listen');
  await p.waitForTimeout(600);
  await zone(1);
  await mode('record');
  await button('.close-record');
  await mode('title');
  await tap();
  await mode('play');
  }
  const touch = await p.evaluate(() => window.__touch);
  console.log(`${W}x${H} ${part}`, JSON.stringify({ planted, falls: grew?.falls, thorns: cut?.thorns, seconds: cut && Math.round(cut.end * 30 / 108), jumped, musicSteps: cut?.log.length, musicDiff: diff, touches: touch }), 'errors', errs.length, errs.join('|'));
  assert.equal(diff, 0, 'same music as the run');
  assert.equal(errs.length, 0);
})().then(() => 0, async (e) => { console.log('FAIL', W, String(e.stack).slice(0, 900)); if (out && page) await page.screenshot({ path: path.join(out, `fail-${W}.png`) }).catch(() => {}); return 1; }).then(async (x) => { await browser?.close(); process.exit(x); });
