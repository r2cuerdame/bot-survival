const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W, H, mode = 'tour', ver = 'one-lap-even', out = '', url = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const size = { width: +W, height: +H };
  const c = await b.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR', ...(out ? { recordVideo: { dir: out, size } } : {}) });
  const p = await c.newPage(), errs = [], born = Date.now(), cdp = await c.newCDPSession(p);
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  const at = [{ x: W / 2, y: H * 0.6 }];
  const touch = async () => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await p.exposeFunction('__touch', touch);
  await p.addInitScript(() => { window.__oneLapEvenProbe = window.__oneLapCueProbe = window.__oneLapGrowProbe = (x) => { window.__p = x; }; });
  await p.goto(url || `http://127.0.0.1:${srv.address().port}/${ver}/`);
  await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  await touch();
  await p.waitForFunction(() => window.__p.mode() === 'play', null, { timeout: 5000 });
  await p.evaluate(({ mode, wall }) => {
    const { game, heard, stage } = window.__p, s = game.state, v = stage.v;
    const L = (window.__log = { ev: [], err: [], sprout: [], touches: 0, trusted: 0, over: false, gaps: [] });
    const say = (type, x = {}) => L.ev.push({ type, at: +((performance.timeOrigin + performance.now() - wall) / 1000).toFixed(2), bars: s.bars, ...x });
    addEventListener('pointerdown', (e) => { L.touches++; if (e.isTrusted && e.pointerType === 'touch') L.trusted++; }, true);
    let base = -1, seen = new Set(), want = new Map(), failed = new Set(), was = '', known = new Set(), last = 0;
    const plans = { 1: [0, 2, 4, 5], 2: [0, 2, 3, 6, 9, 11, 14], 4: [0, 3, 7, 13, 18, 24] };
    const send = (due) => { L.err.push(due); window.__touch(); };
    const tick = () => {
      const now = performance.now();
      const t = heard();
      if (s.phase !== was) {
        if (s.phase === 'dead') say('fail', { slot: s.spikes.size, tapOff: s.taps.length ? Math.round((s.taps.at(-1) - s.deadAt + 0.115) * 1000) : null });
        if (s.phase === 'drop') say('drop', { n: s.plan.n });
        if (was === 'drop' && s.phase === 'run' && s.rounds.at(-1).bars === 4) L.over = true;
        was = s.phase;
      }
      for (const sp of s.spikes.values()) {
        const id = `${s.t0}/${sp.slot}/${sp.born}`;
        if (known.has(id)) continue;
        known.add(id);
        const a = stage.spot(sp.slot + 0.414, 0), me = stage.spot(v.pos, 0);
        L.sprout.push({ slot: sp.slot, tapAt: +((sp.at - game.slotTime(sp.born)) * 1000).toFixed(0), aheadMs: Math.round((game.slotTime(sp.born) + 0.115 - sp.at) * 1000), px: Math.round(a[0] - me[0]) });
        say('plant', { slot: sp.slot, live: s.spikes.size });
      }
      if (s.phase === 'run') {
        if (s.t0 !== base) {
          base = s.t0; seen = new Set(); want = new Map();
          if (mode === 'sudden') want = new Map([[1, 0.15], [5, 0], [5.72, 0]]);
          else for (const q of plans[s.bars]) want.set(q, 0);
          say('round');
        }
        const k = Math.round(game.phaseAt(t));
        for (const [q, late] of want) if (!seen.has(`w${q}`) && t >= game.slotTime(q) + late - 0.004) {
          seen.add(`w${q}`);
          if (!s.plan) { seen.add(Math.round(q)); send(q); }
        }
        for (const q of [k, k + 1]) if (q >= 0 && !seen.has(q) && game.duty(q) && t >= game.slotTime(q) - 0.004) {
          seen.add(q);
          if (mode === 'tour' && !failed.has(s.bars) && s.cleared >= 1) { failed.add(s.bars); say('skip', { k: q }); continue; }
          say('hop', { k: q });
          send(q);
        }
        if (mode === 'sudden' && s.plan) L.over = true;
      }
    };
    const ch = new MessageChannel();
    ch.port1.onmessage = () => { tick(); setTimeout(() => ch.port2.postMessage(0), 2); };
    ch.port2.postMessage(0);
    const raf = (n) => { if (last) L.gaps.push(n - last); last = n; requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }, { mode, wall: born });
  await p.waitForFunction(() => window.__log.over, null, { timeout: 150000 }).catch(() => errs.push('did not finish'));
  await p.waitForTimeout(500);
  const L = await p.evaluate(() => ({ ...window.__log, falls: window.__p.game.state.stats.falls }));
  const plants = L.sprout.map((x) => x.tapAt);
  const count = (t) => [1, 2, 4].map((n) => L.ev.filter((e) => e.type === t && e.bars === n).length).join('/');
  const g = L.gaps.sort((a, b) => a - b);
  console.log(`${W}x${H} ${ver}${url ? ' LIVE' : ''} ${mode} touches ${L.touches} trusted ${L.trusted} | plant ${count('plant')} hop ${count('hop')} skip ${count('skip')} fail ${count('fail')} drop ${count('drop')} | falls ${L.falls} | plant error ms ${Math.min(...plants)}..${Math.max(...plants)} | fail taps off beat ms ${L.ev.filter((e) => e.type === 'fail').map((e) => e.tapOff).join(',')} | frame p95 ${g[(g.length * 0.95) | 0].toFixed(1)} max ${g.at(-1).toFixed(1)} | errors ${errs.length} ${errs.slice(0, 2).join(' ')}`);
  if (mode === 'sudden') console.log(JSON.stringify(L.sprout.slice(0, 4)));
  const video = out && p.video();
  await c.close();
  if (out) {
    const name = path.join(out, `${W}-${mode}-${ver.replace('one-lap-', '')}${url ? '-live' : ''}`);
    fs.renameSync(await video.path(), name + '.webm');
    fs.writeFileSync(name + '.json', JSON.stringify(L.ev));
  }
  await b.close(); srv.close();
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
