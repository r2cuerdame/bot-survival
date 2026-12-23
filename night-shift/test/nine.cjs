const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'hours,pause,call,wake,out', out = '', url = '', seed = '7'] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, FULL = parts === 'full', SAFARI = process.env.WEBKIT === '1';
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = SAFARI ? await PW.webkit.launch() : await PW.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--enable-precise-memory-info'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, FULL ? 1500000 : 100000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const point = (type, x, y) => p.evaluate(([type, x, y]) => document.getElementById('stage').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 5, pointerType: 'touch', clientX: x, clientY: y })), [type, x, y]);
  const down = (x, y) => (cdp ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }) : point('pointerdown', x, y)), up = () => (cdp ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : point('pointerup', 1, 1));
  const at = async (x, y) => { await down(x, y); await up(); };
  const mid = (kind, i = 0) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = kind === 'mon' ? l.mon[i] : kind === 'place' ? l.mon[window.__p.state().shift.eyes[i][0]] : kind === 'low' ? { x: 170, y: l.H - 50, w: 50, h: 20 } : l[kind]; return [f.left + (r.x + r.w / 2) * k, f.top + (r.y + r.h / 2) * k]; }, [kind, i]);
  const tap = async (kind, i) => at(...await mid(kind, i));
  const read = () => p.evaluate(() => { const g = window.__p.state(), s = g.shift; return { mode: g.mode, paused: g.paused, awake: g.awake, clock: g.clock, since: g.since, call: g.call?.step, callT: g.call?.t, audio: window.__p.sound.audio.state, sound: window.__p.sound.audio.now(), time: s.time, wall: s.wall, view: s.view, place: s.view === null ? null : s.screens[s.view].place, want: s.want, zoom: s.zoomLeft, lock: s.lock, lamp: s.lamp, power: s.power, trips: s.trips, kicks: s.kicks, wrong: s.wrong, saved: s.saved, done: s.done, over: s.over, plan: s.plan.length, first: s.plan[0]?.at, jobs: s.jobs.length, job: s.job && { ...s.job }, chance: s.chance?.step, tried: s.chance?.tried, cams: s.cams.map((x) => x.dark), crew: s.crew.map((a) => [a.who, a.state, a.at, a.p, a.stage, a.last, a.guise]) }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(20); } return null; };
  const text = async (id) => (await p.locator(id).isVisible()) ? (await p.locator(id).innerText()).replace(/\n+/g, ' / ') : '';
  const snap = (n) => (out ? p.screenshot({ path: path.join(out, `${n}-${W}.png`) }) : null);
  const hide = (v) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: v ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  const open = async (qa = true) => {
    await c?.close(); c = await browser.newContext({ ...(SAFARI ? PW.devices['iPhone 13'] : {}), viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }); p = await c.newPage(); cdp = SAFARI ? null : await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('crash', () => errs.push('CRASH')); p.on('console', (m) => ['error', ...(SAFARI ? [] : ['warning'])].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; window.__wake = { asked: 0, freed: 0 }; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake.asked++; const t = new EventTarget(); t.release = async () => { window.__wake.freed++; t.dispatchEvent(new Event('release')); }; window.__held = t; return t; } } }); });
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?seed=${seed}${qa ? '&qa=1' : ''}`); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(500);
  };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const run = {
    async hours() {
      info.hours = []; ok.hours = true;
      for (let h = 0; h < 6; h++) {
        await open(); if (!h) { const boxes = await p.locator('#qa span').evaluateAll((l) => l.map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })); ok.chips = boxes.every(([l, , r, b]) => l >= 0 && r <= innerW && b < +H * 0.8); await snap('title'); }
        await p.evaluate(() => { const o = window.__p.office, t = o.tell; o.tell = (x) => { window.__told = x; t(x); }; });
        await chip(`h${h}`); const s = await until((q) => q.mode === 'play', 3000); await p.waitForTimeout(120); const told = await p.evaluate(() => window.__told);
        info.hours.push([h, told, Math.round(s.power), s.plan, s.jobs, Math.round(s.first - s.time)]); if (told !== `0${h}:00` || Math.abs(s.time - h * 90) > 1 || s.first < s.time) ok.hours = false; if (h === 3) await snap('hour3');
      }
    },
    async pause() {
      await open(); await chip('h2'); await until((s) => s.mode === 'play'); await tap('mon', 1); await until((s) => s.view === 1 && s.zoom <= 0); await p.waitForTimeout(150);
      const [x, y] = await mid('lamp'); await down(x, y); await p.waitForTimeout(500); await hide(true); await p.waitForTimeout(300); const a = await read(); await p.waitForTimeout(2500); const b = await read(); await up(); await hide(false); await p.waitForTimeout(700); const d = await read();
      ok.stopped = a.paused && !a.lamp && [b, d].every((q) => q.paused && q.time === a.time && q.wall === a.wall && q.power === a.power && q.clock === a.clock); ok.silent = SAFARI || [a, b, d].every((q) => q.audio === 'suspended') && d.sound === a.sound; info.hold = await text('#hold'); ok.hold = info.hold === '톡 하면 이어서'; await snap('hold');
      await tap('big'); await p.waitForTimeout(400); const e = await read(); info.resumed = [e.paused, e.audio, e.view, e.kicks, e.wrong, +(e.time - d.time).toFixed(2), await text('#hold')]; ok.resumed = !e.paused && (SAFARI || e.audio === 'running') && e.view === 1 && !e.kicks && !e.wrong && e.time > d.time && e.time - d.time < 1.2 && !info.resumed[6]; await snap('resumed');
      for (let i = 0; i < 5; i++) { await hide(true); await hide(false); } await p.waitForTimeout(100); const f = await read(); await tap('big'); await p.waitForTimeout(300); const g = await read(); ok.flap = f.paused && !g.paused && !g.wrong;
      await p.setViewportSize({ width: +W, height: +H - 40 }); await p.waitForTimeout(200); await hide(true); await hide(false); await p.setViewportSize({ width: +W, height: +H }); await p.waitForTimeout(300); await snap('hold-resized'); ok.resized = (await read()).paused;
    },
    async call() { await open(false); await tap('low'); await until((s) => s.mode === 'call'); await p.waitForTimeout(500); await hide(true); const a = await read(); await p.waitForTimeout(1500); await hide(false); await p.waitForTimeout(200); const b = await read(); await tap('low'); await p.waitForTimeout(150); const d = await read(); ok.call = a.paused && b.callT === a.callT && b.call === 'ring' && !d.paused && d.call === 'ring'; },
    async wake() {
      await open(); await chip('h0'); await until((s) => s.mode === 'play'); await p.waitForTimeout(100); const a = await p.evaluate(() => ({ ...window.__wake })), on = (await read()).awake; await p.evaluate(() => window.__held.release()); await hide(true); await hide(false); await tap('low'); await p.waitForTimeout(150); const b = await p.evaluate(() => ({ ...window.__wake })), again = (await read()).awake; info.wake = [a, b]; ok.wake = a.asked === 1 && on && b.asked === 2 && again;
      await p.evaluate(() => { const g = window.__p.state().shift; g.chanced = true; g.time = 300; const a = g.crew[0]; Object.assign(a, { state: 'cross', at: 3, route: [1, 3], leg: 1, last: true, leaving: true, kind: 'real', p: 0.995, stops: [{ p: 0.8, hold: 0 }], stage: 0, move: null, seen: 9, mercy: 0, wait: 9, halt: 0, trail: [{ cam: 1, time: 1 }, { cam: 3, time: 2 }], guise: false }); }); const l = await until((s) => s.mode === 'out', 6000); await p.waitForTimeout(700); info.card = await text('#card'); ok.out = !!l && info.card.includes('03:00까지 버텼다') && !(await read()).awake; await snap('out');
    },
    async out() { await open(); await chip('h0'); await until((s) => s.mode === 'play'); await p.evaluate(() => { window.__p.state().shift.chanced = true; const s = window.__p.state().shift; s.plan = [{ ...s.plan[0], at: 0.5, rest: 0 }]; }); const l = await until((s) => s.mode === 'out', 70000); await p.waitForTimeout(700); info.early = await text('#card'); ok.early = !!l && info.early.includes('한 시간을 못 버텼다'); }
  };
  const innerW = +W;
  if (!FULL) for (const k of parts.split(',')) await run[k]();
  else {
    await open(false); const took = new Set(), shot = async (n) => { if (!took.has(n)) { took.add(n); await snap(n); } };
    await tap('low'); await until((s) => s.mode === 'call', 5000);
    for (let i = 0; i < 60; i++) { const s = await read(); if (s.mode !== 'call') break; await tap('low'); await p.waitForTimeout(220); }
    await p.evaluate(() => { const M = (window.__m = { minutes: [], told: [], over50: 0, slow: [], max: 0 }); let last = 0, min = -1, q = null; const o = window.__p.office, t = o.tell; o.tell = (x) => { if (x && x !== M.told.at(-1)?.[0]) M.told.push([x, +window.__p.state().shift.time.toFixed(1)]); t(x); }; const go = (n) => { const g = window.__p.state(), m = Math.floor(g.shift.time / 60); if (m !== min) { q = { m, n: 0, sum: 0, max: 0, over20: 0 }; M.minutes.push(q); min = m; } if (last) { const d = n - last; q.n++; q.sum += d; q.max = Math.max(q.max, d); if (d > 20) q.over20++; if (d > 50) { M.over50++; M.slow.push([g.mode, +g.shift.time.toFixed(1), Math.round(d)]); } M.max = Math.max(M.max, d); } last = n; requestAnimationFrame(go); }; requestAnimationFrame(go); });
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); const { jsHeapUsedSize: js } = await p.evaluate(() => ({ jsHeapUsedSize: performance.memory.usedJSHeapSize })), g = await p.evaluate(() => { const i = window.__p.renderer.info; return [i.memory.geometries, i.memory.textures, i.programs.length]; }); return [+(js / 1048576).toFixed(1), ...g]; };
    info.heap = [await heap()]; const t0 = Date.now(), skip = new Map(), seen = {}; let tries = 1, minute = 0, hid = 0; const sizes = [];
    const lever = async () => { await until((s) => s.job?.kind !== 'power' || s.job.step === 'at', 3000); const [x, y] = await mid('big'); await down(x, y); await until((s) => s.job?.step !== 'at', 4000); await up(); await until((s) => !s.job, 6000); };
    while (Date.now() - t0 < 1300000 && !errs.length) {
      const s = await read();
      if (s.mode === 'out') { tries++; info.lost = await text('#card'); await shot('lost'); await p.waitForTimeout(1300); await tap('big'); await p.waitForTimeout(300); continue; }
      if (s.mode !== 'play') break;
      if (process.env.HIDE && !hid && s.time > 200) { hid = 1; await hide(true); await p.waitForTimeout(3000); await hide(false); await p.waitForTimeout(300); const q = await read(); info.hidden = [q.paused, +(q.time - s.time).toFixed(2)]; await shot('hold'); await tap('low'); await p.waitForTimeout(200); continue; }
      if (Math.floor(s.time / 60) > minute) { minute = Math.floor(s.time / 60); const n = await p.evaluate(() => performance.memory.usedJSHeapSize); sizes.push(Math.round(n / 1048576)); }
      if (s.chance) { if (s.chance === 'pass' && !s.tried) { await p.evaluate(() => new Promise((r) => { const go = () => { const q = window.__p.state().shift.chance; if (!q || q.t >= 0.5) r(); else requestAnimationFrame(go); }; go(); })); await tap('big'); seen.chance = (seen.chance || 0) + 1; await p.waitForTimeout(300); } continue; }
      if (s.job?.kind === 'power') { seen.power = (seen.power || 0) + 1; await p.waitForTimeout(500); await shot('dark'); await tap('low'); await p.waitForTimeout(200); await lever(); continue; }
      const urgent = s.crew.some((a) => a[1] === 'cross' && a[5]);
      if (s.job?.kind === 'phone' && s.job.step === 'ring' && !urgent && s.lock <= 0 && s.want === null) { if (s.view !== null) { await tap('half'); await until((q) => q.view === null && q.lock <= 0, 3000); } await tap('phone'); await until((q) => !q.job, 15000); seen.phone = (seen.phone || 0) + 1; continue; }
      if (s.job?.kind === 'screen' && !urgent && s.lock <= 0) { if (s.view === null && s.want === null) { await tap('mon', s.job.screen); await until((q) => q.view !== null && q.zoom <= 0, 5000); await shot('broken'); for (let i = 0; i < 4 && (await read()).job; i++) { await tap('big'); await p.waitForTimeout(600); } seen.screen = (seen.screen || 0) + 1; } if ((await read()).view !== null) { await tap('half'); await until((q) => q.view === null && q.lock <= 0, 3000); } continue; }
      if (s.view === null && s.want === null && s.lock <= 0 && !s.job?.step) { const hot = s.crew.filter((a) => a[1] === 'cross' && a[2] > 0 && !s.cams[a[2]] && (skip.get(a[2]) || 0) < Date.now()).sort((a, b) => b[3] - a[3])[0]; if (hot && s.crew.length) { await p.waitForTimeout(900); await tap('place', hot[2]); } }
      else if (s.view !== null && s.zoom <= 0 && s.lock <= 0) {
        const a = s.crew.find((q) => q[2] === s.place && q[1] === 'cross');
        if (a?.[6] || !a) { const [x, y] = await mid('lamp'); await down(x, y); await p.waitForTimeout(700); if ((await read()).lamp) { seen.lamp = (seen.lamp || 0) + 1; await shot('lamp'); } await up(); await p.waitForTimeout(60); if ((await read()).view === null) continue; }
        if (a) { await tap('big'); await p.waitForTimeout(250); await shot('kick'); } else { skip.set(s.place, Date.now() + 5000); await tap('half'); }
      }
      await p.waitForTimeout(80);
    }
    const s1 = await read(), M = await p.evaluate(() => window.__m); info.seconds = Math.round((Date.now() - t0) / 1000); ok.clear = s1.over === 'clear'; const rang = await until((q) => q.mode === 'call', 6000); await shot('six');
    for (let i = 0; i < 40; i++) { const s = await read(); if (s.mode !== 'call') break; await tap('low'); await p.waitForTimeout(220); } await until((q) => q.mode === 'clear' && q.since > 0.9, 5000); await shot('clear'); info.heap.push(await heap());
    const told = M.told.slice(-7); info.told = told; ok.told = told.map((x) => x[0]).join() === '00:00,01:00,02:00,03:00,04:00,05:00,06:00' && told.every((x, h) => Math.abs(x[1] - h * 90) < 0.4 || !h);
    info.minutes = M.minutes.map((q) => [q.m, +(q.sum / q.n).toFixed(2), +q.max.toFixed(1), q.over20].join('/')).join(' '); info.max = +M.max.toFixed(1); info.over50 = M.over50; info.slow = M.slow.slice(0, 6); info.sizes = sizes; Object.assign(info, { tries, seen, kicks: s1.kicks, wrong: s1.wrong, saved: s1.saved, trips: s1.trips, power: Math.round(s1.power) }); ok.smooth = !M.over50; ok.called = !!rang; ok.memory = info.heap[1][0] - info.heap[0][0] < 15; ok.first = tries === 1; ok.asleep = !(await read()).awake;
  }
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 4).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e.stack || e).slice(0, 700)); await browser?.close(); process.exit(1); });
