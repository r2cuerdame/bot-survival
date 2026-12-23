const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', v = '4', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }, CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'], KNOCK = { hall: ['bucket', 'boxes'], laundry: ['basket', 'washer'] };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', v, W); await browser.close(); process.exit(1); }, 230000);
  const errs = [], ok = {}, info = { tries: 1, ear: 0, prop: 0, lamp: 0, stray: 0 };
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), cdp = await c.newCDPSession(p);
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?v=${v}`); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(500);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), at = async (x, y) => { await send('touchStart', [{ x, y }]); await send('touchEnd', []); };
  const rect = (k, i = 0) => p.evaluate(([k, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), z = f.width / l.W, r = k === 'mon' ? l.mon[i] : l[k]; return { x: f.left + r.x * z, y: f.top + r.y * z, w: r.w * z, h: r.h * z }; }, [k, i]);
  const mid = async (k, i) => { const r = await rect(k, i); return [r.x + r.w / 2, r.y + (k === 'mon' ? 14 : r.h / 2)]; }, tap = async (k, i) => at(...await mid(k, i));
  const zones = await p.evaluate(async () => (await import(new URL('js/senses.js', location.href))).SENSES.props);
  const spot = async (who) => { const u = await p.evaluate(([who, come]) => { const { shift: s } = window.__p.state(), a = s.crew.find((x) => x.who === who), set = window.__p.sets[a.at], v = set.camera.position.clone(), far = s.nudge && come[set.id]; set.place(far && a.p < far[0] ? far[1] : a.p, v); v.y += 0.7; v.project(set.camera); return [Math.min(0.94, Math.max(0.06, (v.x + 1) / 2)), Math.min(0.94, Math.max(0.06, (1 - v.y) / 2))]; }, [who, { hall: [0.3, 0.42] }]), r = await rect('big'); return [r.x + r.w * u[0], r.y + r.h * u[1]]; };
  const read = () => p.evaluate(() => { const { shift: s, mode } = window.__p.state(); return { mode, view: s.view, want: s.want, zoom: s.zoomLeft, lock: s.lock, still: s.still(), time: s.time, wrong: s.wrong, kicks: s.kicks, power: s.power, trips: s.trips, lamp: s.lamp, scan: s.scan && { done: s.scan.done, cam: s.scan.cam, hear: s.scan.hear }, nudge: s.nudge && { ...s.nudge }, rests: Object.keys(s.rests), job: s.job && { step: s.job.step, kind: s.job.kind }, chance: s.chance?.step, places: s.screens.map((x) => x.place), dark: s.cams.map((x) => x.dark > 0), gloom: s.cams.map((_, i) => s.gloomy(i)), blip: s.cams.map((x) => x.blip > 0), used: { ...s.used }, senses: s.R.senses, crew: s.crew.map((a) => ({ who: a.who, at: a.at, state: a.state, p: a.p, last: a.last, ice: a.ice?.step })) }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(20); } return null; };
  const phone = async () => { if (!await until((s) => s.mode === 'call', 14000)) return false; await p.waitForTimeout(250); for (let i = 0; i < 60 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } return true; };
  const go = await p.locator('#go').boundingBox(); await at(go.x + go.width / 2, go.y + go.height / 2); ok.call = await phone(); await until((s) => s.mode === 'play', 5000);
  await p.evaluate(() => { window.__gaps = []; window.__slow = []; let last = 0; const f = (t) => { if (last) { window.__gaps.push(t - last); if (t - last > 50) { const s = window.__p.state(); window.__slow.push(`${s.shift.time.toFixed(1)}=${Math.round(t - last)}`); } } last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const kit = await p.evaluate(() => { const R = window.__p.state().shift.R; return { ear: R.senses.ear, prop: R.senses.prop, lamp: !!R.lamp }; }), wide = kit.ear ? 'third' : kit.lamp ? 'half' : 'wide', skip = new Map(), plan = ['prop', 'ear', 'lamp'].filter((k) => kit[k]); let turn = 0, sweep = Date.now() + 6000, idle = 0, rumour = null; const t0 = Date.now();
  while (Date.now() - t0 < 200000 && !errs.length) {
    const s = await read(), now = Date.now();
    if (s.mode === 'out') { info.tries++; info.lostAt = +s.time.toFixed(1); await p.waitForTimeout(1200); const b = await p.locator('#again').boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await until((q) => q.mode === 'play', 3000); continue; }
    if (s.mode !== 'play') break;
    if (s.chance) { if (s.chance === 'pass') { await p.waitForTimeout(400); await at(+W / 2, +H / 2); } await p.waitForTimeout(60); continue; }
    if (s.view === null && s.still) {
      const blip = s.blip.findIndex((x, i) => i && x); if (blip > 0) rumour = [blip, now];
      if (s.scan?.done && s.scan.cam === null && s.scan.hear.length) { const i = s.scan.hear.map((x) => x.cam).find((x) => (skip.get(x) || 0) < now && !s.dark[x]); if (i) rumour = [i, now]; }
      const lit = s.crew.find((a) => a.at > 0 && a.state === 'cross' && !s.gloom[a.at] && !s.dark[a.at]), want = lit ? lit.at : rumour && now - rumour[1] < 3500 && (skip.get(rumour[0]) || 0) < now && !s.dark[rumour[0]] ? rumour[0] : 0;
      if (want) { await p.waitForTimeout(250); await tap('mon', s.places.indexOf(want)); rumour = null; await until((q) => (q.view !== null && q.zoom <= 0) || q.mode !== 'play' || q.chance, 3000); }
      else if (kit.ear && now > sweep && s.power > 60) { sweep = now + 8000; await tap('ear'); if (await until((q) => q.scan && !q.scan.done, 500)) info.ear++; }
    } else if (s.view !== null && s.zoom <= 0 && s.lock <= 0 && !(s.scan && !s.scan.done)) {
      const cam = s.places[s.view], id = CAMS[cam], leave = async (ms) => { skip.set(cam, Date.now() + ms); await tap(wide); await until((q) => q.view === null, 1500); };
      if (!s.gloom[cam]) { const run = s.crew.find((a) => a.at === cam && a.state === 'cross'); if (run) { await p.waitForTimeout(200); await at(...await spot(run.who)); await p.waitForTimeout(150); idle = 0; } else if (++idle > 6) { idle = 0; await leave(1500); } await p.waitForTimeout(60); continue; }
      let kind = plan[turn++ % plan.length], kick = null; const prop = kit.prop && KNOCK[id]?.find((k) => !s.rests.includes(k)), before = s;
      if (kind === 'lamp' && s.power < 40) kind = 'prop'; if (kind === 'ear' && s.power < 32) kind = 'prop'; if (kind === 'prop' && (!prop || s.nudge)) kind = s.power > 40 ? 'lamp' : 'none';
      if (kind === 'prop') { const z = zones[id][prop].zone, r = await rect('big'); await at(r.x + r.w * (z[0] + z[2]) / 2, r.y + r.h * (z[1] + z[3]) / 2); const n = await until((q) => q.nudge || q.wrong > before.wrong || q.kicks > before.kicks, 500); if (n?.nudge && n.nudge.prop === prop) { info.prop++; await p.waitForTimeout(700); kick = Object.keys(n.nudge.acts).find((w) => n.nudge.acts[w] === 'out') || ''; } else info.stray++; }
      else if (kind === 'ear') { await tap('ear'); const q = await until((x) => x.scan?.cam === cam && x.scan.done, 3200); if (q) { info.ear++; kick = q.scan.hear.find((x) => x.who !== 'sheep')?.who || ''; const a = q.crew.find((x) => x.who === kick); if (a && a.state !== 'cross') kick = ''; } }
      else if (kind === 'lamp') { const [x, y] = await mid('lamp'); await send('touchStart', [{ x, y }]); if (await until((q) => q.lamp, 700)) info.lamp++; await p.waitForTimeout(800); const q = await read(); await send('touchEnd', []); await p.waitForTimeout(120); kick = q.crew.find((a) => a.at === cam && a.state === 'cross')?.who || ''; }
      if (kick) { const a = await read(), r = await rect('big'); if (a.crew.find((x) => x.who === kick)?.at === cam && a.view !== null) { if (kind === 'ear') await at(r.x + r.w * 0.5, r.y + r.h * 0.2); else await at(...await spot(kick)); const q = await until((x) => x.kicks > a.kicks || x.wrong > a.wrong || x.used.prod > a.used.prod, 500); if (!q || q.used.prod > a.used.prod) info.stray++; } await p.waitForTimeout(150); }
      else if (kick === '') await leave(7000);
      else await leave(1500);
    }
    await p.waitForTimeout(45);
  }
  const e = await read(); Object.assign(info, { time: +e.time.toFixed(1), kicks: e.kicks, wrong: e.wrong, trips: e.trips, used: e.used }); ok.rang = await phone(); ok.clear = !!await until((q) => q.mode === 'clear', 6000); await p.waitForTimeout(900); if (out) await p.screenshot({ path: path.join(out, `clear-${v}-${W}.png`) });
  const save = await p.evaluate(() => JSON.parse(localStorage.getItem('nightShiftSenses.save') || '{}')); ok.saved = save.cleared?.[v] === 1; ok.used = (!kit.ear || info.ear > 0) && (!kit.prop || info.prop > 0) && (!kit.lamp || info.lamp > 0 || kit.ear); ok.best = save.best === +v; ok.next = (await p.locator('#again').innerText()) === (+v < 4 ? '다음 근무' : '한 번 더'); ok.stray = info.stray === 0;
  const f = await p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__slow.length, slow: window.__slow.slice(0, 8).join(' ') })), bad = Object.keys(ok).filter((k) => !ok[k]), pass = !bad.length && !errs.length;
  console.log(pass ? 'PASS' : 'FAIL', v, `${W}x${H}`, bad.length ? 'BAD ' + bad.join() : '', JSON.stringify(info), JSON.stringify(f), errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', v, W, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });
