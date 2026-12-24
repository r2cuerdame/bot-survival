const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }, KEY = 'nightShiftSlow.save', OPT = 'nightShift.options';
const TAIL = '  requestAnimationFrame(frame);\n});', EYE = '  requestAnimationFrame(frame);\n  window.__p = { sound, layout: () => L, state: () => ({ mode, night, shift, since, impact, call, zoomK }) };\n});';
let browser;
const ok = {}, info = { nights: [] }, errs = [];
const stop = setTimeout(async () => { console.log('FAIL timeout', W, JSON.stringify(ok), JSON.stringify(info)); await browser?.close(); process.exit(1); }, 1150000);
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = url || `http://127.0.0.1:${srv.address().port}/night-shift/`;
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const watch = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url())); p.on('crash', () => errs.push('crash')); };
  const plain = await c.newPage(); watch(plain);
  await plain.addInitScript(() => { window.__nightShiftProbe = () => { window.__leak = 1; }; });
  await plain.goto(base + '?qa=1&stage=all&seed=7&v=4&rule=cans'); await plain.locator('#go').waitFor({ state: 'visible', timeout: 30000 }); await plain.waitForTimeout(800);
  const face = () => plain.evaluate(() => ({ qa: !!document.querySelector('#qa'), leak: !!window.__leak || !!window.__p, days: [...document.querySelectorAll('#days button')].map((b) => b.disabled).join(), text: document.getElementById('ui').innerText.replace(/\s+/g, ' ') }));
  const f = await face(); info.title = f.text; ok.noDebug = !f.qa && !f.leak && f.days === 'false,true,true';
  await plain.locator('#go').tap(); await plain.waitForTimeout(3500); ok.plainStarts = !(await plain.locator('#title').isVisible()) && (await plain.evaluate((k) => JSON.parse(localStorage.getItem(k)).tries, KEY)) === 1;
  if (out) await plain.screenshot({ path: path.join(out, `plain-call-${W}.png`) });
  await plain.evaluate(() => localStorage.clear()); await plain.close();

  const p = await c.newPage(); watch(p); const cdp = await c.newCDPSession(p);
  await p.route('**/js/main.js', async (r) => { const a = await r.fetch(), b = (await a.text()).replaceAll('\r\n', '\n'); if (b.split(TAIL).length !== 2) errs.push('eye'); await r.fulfill({ response: a, body: b.replace(TAIL, EYE) }); });
  const down = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }), at = async (x, y) => { await down(x, y); await up(); };
  const spot = (kind, i) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), b = document.getElementById('frame').getBoundingClientRect(), k = b.width / l.W; const r = kind === 'mon' ? l.mon[i] : kind === 'place' ? l.mon[window.__p.state().shift.eyes[i][0]] : kind === 'big' ? l.big : kind === 'phone' ? l.phone : { x: 170, y: l.H - 50, w: 50, h: 20 }; return [b.left + (r.x + r.w / 2) * k, b.top + (r.y + (kind === 'mon' || kind === 'place' ? 14 : r.h / 2)) * k]; }, [kind, i]);
  const tap = async (kind, i = 0) => at(...await spot(kind, i));
  const press = async (sel) => { const b = await p.locator(sel).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const read = () => p.evaluate(() => { const { mode, night, shift: s, call, since, impact } = window.__p.state(); return { mode, night, since, view: s.view, place: s.view === null ? null : s.screens[s.view].place, want: s.want, zoom: s.zoomLeft, lock: s.lock, chance: s.chance?.step, tried: s.chance?.tried, time: s.time, kicks: s.kicks, wrong: s.wrong, u: impact?.u ?? -1, call: call?.step, job: s.job && { ...s.job }, cams: s.cams.map((x) => x.dark), screens: s.screens.length, crew: s.crew.map((a) => [a.who, a.state, a.at, a.p, a.stage, a.last, s.inFrame(a)]) }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(25); } return null; };
  const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY), days = () => p.evaluate(() => [...document.querySelectorAll('#days button')].map((b) => (b.disabled ? 'x' : b.classList.contains('done') ? 'v' : 'o') + (b.classList.contains('on') ? '*' : '')).join(' '));
  const ready = async () => { await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(700); };
  const answer = async () => { await until((s) => s.mode === 'call', 6000); await p.waitForTimeout(250); for (let i = 0; i < 40; i++) { if ((await read()).mode !== 'call') break; await tap('low'); await p.waitForTimeout(220); } };
  const meter = () => p.evaluate(() => { const L = (window.__log = { gaps: [], slow: [], peak: 0, off: false }), { audio } = window.__p.sound, an = audio.context.createAnalyser(); an.fftSize = 2048; audio.bus('master').connect(an); const buf = new Float32Array(2048); let last = 0; const go = (t) => { if (L.off) return; if (last) { L.gaps.push(t - last); if (t - last > 50) { const s = window.__p.state(); L.slow.push(`${s.mode}@${s.since.toFixed(1)}=${Math.round(t - last)}`); } } last = t; an.getFloatTimeDomainData(buf); for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v)); requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const frames = () => p.evaluate(() => { const L = window.__log; L.off = true; return { sound: window.__p.sound.audio.state, peak: +L.peak.toFixed(2), max: +Math.max(...L.gaps).toFixed(1), slow: L.slow.join(' ') }; });
  const works = {
    async screen() { const s = await read(); if (s.job?.kind !== 'screen') return; await tap('mon', s.job.screen); await until((q) => q.want === null && q.view === s.job.screen && q.zoom <= 0, 6000); for (let i = 0; i < 4 && (await read()).job; i++) { await tap('big'); await p.waitForTimeout(110); await until((q) => q.lock <= 0, 1500); } if (await until((x) => !x.job, 1500)) { await tap('low'); await until((x) => x.view === null && x.lock <= 0, 3000); return true; } },
    async power() { await tap('low'); if (!await until((q) => q.job?.step === 'at', 3000)) return; await p.waitForTimeout(250); const [x, y] = await spot('big'); await down(x, y); await until((q) => q.job?.step !== 'at', 5000); await up(); return !!await until((x) => !x.job, 6000); },
    async phone() { if ((await read()).view !== null) { await tap('low'); await until((q) => q.view === null && q.lock <= 0, 3000); } await tap('phone'); await until((q) => q.job?.step === 'talk', 3000); return !!await until((x) => !x.job, 9000); }
  };
  const work = async () => {
    const seen = {}, skip = new Map(), t0 = Date.now(); let tries = 1; const lost = [];
    while (Date.now() - t0 < 420000 && !errs.length) {
      const s = await read();
      if (s.mode === 'out') { tries++; await p.waitForTimeout(1500); lost.push((await p.locator('#card').innerText()).replace(/\n+/g, ' / ')); await tap('big'); await p.waitForTimeout(300); continue; }
      if (s.mode !== 'play') break;
      if (s.chance) { if (s.chance === 'pass' && !s.tried) { await p.evaluate(() => new Promise((done) => { const go = () => { const k = window.__p.state().shift.chance; if (!k || k.t >= 0.5) done(); else requestAnimationFrame(go); }; go(); })); await tap('big'); if ((await read()).chance === 'scene') { seen.chance = (seen.chance || 0) + 1; await p.waitForTimeout(300); } } continue; }
      if (s.job && !(s.job.kind === 'phone' && s.crew.some((a) => a[1] === 'cross' && a[5]))) { const k = s.job.kind; if (k === 'screen' && s.view !== null) { await tap('low'); await until((q) => q.view === null && q.lock <= 0, 3000); continue; } if (s.lock <= 0 && await works[k]()) seen[k] = (seen[k] || 0) + 1; continue; }
      if (s.view === null && s.want === null && s.lock <= 0) { const hot = s.crew.filter((a) => ['cross', 'mop'].includes(a[1]) && a[6] && !s.cams[a[2]] && (skip.get(a[2]) || 0) < Date.now()).sort((a, b) => (b[1] === 'cross') - (a[1] === 'cross') || b[3] - a[3])[0]; if (hot) await tap('place', hot[2]); }
      else if (s.view !== null && s.zoom <= 0 && s.lock <= 0) { if (s.crew.some((a) => a[2] === s.place && a[1] === 'cross' && a[6])) { await tap('big'); await until((q) => q.u > 0.05, 700); } else { skip.set(s.place, Date.now() + 8000); await tap('low'); } }
      await p.waitForTimeout(60);
    }
    return { tries, lost, seen };
  };
  await p.goto(base); await ready(); ok.fresh = await days() === 'o* x x'; await shot('title');
  await press('#open'); await p.waitForTimeout(300); await press('[data-set="sound:low"]'); await p.waitForTimeout(300); await shot('options'); await press('#sheet .shut'); await p.waitForTimeout(300);
  for (const n of [1, 2, 3]) {
    await press('#go'); await answer(); let s = await until((q) => q.mode === 'play', 5000); if (!s || s.night !== n) throw new Error('night ' + n + JSON.stringify(s)); await meter();
    const row = { n, screens: s.screens, crew: s.crew.map((a) => a[0]).join() };
    if (n === 1) {
      const t0 = Date.now(), k = await until((q) => q.mode === 'out', 95000); row.failAfter = Math.round((Date.now() - t0) / 1000); await p.waitForTimeout(1300); await shot('fail'); ok.fail = !!k && await p.locator('#card').isVisible();
      const before = await saved(); await tap('big'); const again = await until((q) => q.mode === 'play' && q.time < 1.5, 2500); ok.retry = !!again && again.night === 1 && (await saved()).tries === before.tries + 1;
    }
    await p.waitForTimeout(900); await shot(`night${n}`);
    Object.assign(row, await work()); await until((q) => q.mode === 'call' || q.mode === 'clear', 12000); const s1 = await read(); row.kicks = s1.kicks; row.wrong = s1.wrong; await answer(); s = await until((q) => q.mode === 'clear' && q.since > 0.9, 6000);
    row.end = s?.mode; row.again = await p.locator('#again').innerText().catch(() => ''); await shot(`clear${n}`); Object.assign(row, await frames()); info.nights.push(row); ok[`clear${n}`] = s?.mode === 'clear';
    const v = await saved(); await p.reload(); await ready(); const w = await saved(); row.days = await days();
    ok[`reload${n}`] = JSON.stringify(v) === JSON.stringify(w) && w.best === n && row.days === ['v o* x', 'v v o*', 'v v v*'][n - 1] && (await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).sound, OPT)) === 'low';
  }
  await shot('all-done'); await press('#days [data-day="1"]'); await p.waitForTimeout(300); await press('#go'); await answer(); const r = await until((q) => q.mode === 'play', 5000); ok.replay = r?.night === 1 && (await saved()).best === 3;
  info.save = await saved();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(stop); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, String(e).slice(0, 500), JSON.stringify(ok), JSON.stringify(info), errs.join('|')); await browser?.close(); process.exit(1); });
