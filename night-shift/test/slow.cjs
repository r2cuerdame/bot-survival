const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', mode = 'clear', out = '', url = '', seed = '7'] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
const stop = setTimeout(async () => { console.log('FAIL timeout', mode, W); await browser?.close(); process.exit(1); }, mode === 'clear' ? 420000 : 110000);
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; window.__buzz = 0; Navigator.prototype.vibrate = () => { window.__buzz++; return true; }; });
  if (process.env.EN) await p.addInitScript(() => { localStorage.setItem('nightShift.options', '{"lang":"en","sound":"on"}'); window.__left = new Set(); window.__over = new Set(); const go = () => { const ui = document.getElementById('ui'); if (ui && window.__p) { const w = document.createTreeWalker(ui, 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (/[가-힣]/.test(w.currentNode.data) && e.checkVisibility() && !e.closest('#qa')) window.__left.add(w.currentNode.data); } ui.querySelectorAll('button, .go, #say, #tip, #card, #card h2, #card p, #here, #wide, #lead, #name').forEach((e) => { if (!e.checkVisibility() || !e.textContent) return; const r = e.getBoundingClientRect(); if (e.clientWidth && e.scrollWidth > e.clientWidth + 1 || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) window.__over.add(`${e.id || e.tagName} ${e.textContent.slice(0, 40)}`); }); } requestAnimationFrame(go); }; requestAnimationFrame(go); });
  if (process.env.DAY) await p.addInitScript((n) => { if (!localStorage.getItem('nightShiftSlow.save')) localStorage.setItem('nightShiftSlow.save', JSON.stringify({ day: n })); }, +process.env.DAY);
  if (process.env.STAGE) await p.addInitScript((n) => { if (!localStorage.getItem('nightShiftSlow.save')) localStorage.setItem('nightShiftSlow.save', JSON.stringify({ tries: 1, clears: n, stage: n })); }, +process.env.STAGE);
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?seed=${seed}${mode === 'clear' ? '' : '&qa=1'}`);
  await p.waitForFunction(() => window.__p, null, { timeout: 30000 });
  const cdp = await c.newCDPSession(p);
  const down = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const at = async (x, y) => { await down(x, y); await up(); };
  const spot = (kind, i) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), b = document.getElementById('frame').getBoundingClientRect(), k = b.width / l.W; const r = kind === 'mon' ? l.mon[i] : kind === 'place' ? l.mon[window.__p.state().shift.eyes[i][0]] : kind === 'big' ? l.big : kind === 'phone' ? l.phone : kind === 'lamp' ? l.lamp : { x: 170, y: l.H - 50, w: 50, h: 20 }; return [b.left + (r.x + r.w / 2) * k, b.top + (r.y + (kind === 'mon' || kind === 'place' ? 14 : r.h / 2)) * k]; }, [kind, i]);
  const tap = async (kind, i = 0) => at(...await spot(kind, i));
  const took = new Set();
  const shot = async (n) => { if (out && !took.has(n)) { took.add(n); await p.screenshot({ path: path.join(out, `${n}-${W}.png`) }); } };
  const read = () => p.evaluate(() => { const { mode, shift: s, ending, call, since, zoomK, impact, side, lift } = window.__p.state(); return { lamp: s.lamp, power: s.power, trips: s.trips, side, lift, mode, view: s.view, place: s.view === null ? null : s.screens[s.view].place, want: s.want, zoom: s.zoomLeft, lock: s.lock, chance: s.chance?.step, tried: s.chance?.tried, time: s.time, kicks: s.kicks, wrong: s.wrong, done: s.done, since, zoomK, u: impact?.u ?? -1, call: call?.step, end: ending?.step, et: ending?.t, job: s.job && { ...s.job }, away: s.away(), cams: s.cams.map((x) => x.dark), crew: s.crew.map((a) => [a.who, a.state, a.at, a.p, a.stage, a.last]) }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(25); } return null; };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const answer = async () => { await until((s) => s.mode === 'call', 4000); await p.waitForTimeout(250); let talked = 0; for (let i = 0; i < 40; i++) { const s = await read(); if (s.mode !== 'call') break; if (s.call === 'talk') talked++; await tap('low'); await p.waitForTimeout(220); } return talked; };
  const meter = () => p.evaluate(() => { const L = (window.__log = { gaps: [], slow: [], peak: 0 }); const { audio } = window.__p.sound; const an = audio.context.createAnalyser(); an.fftSize = 2048; audio.bus('sfx').connect(an); audio.bus('music').connect(an); const buf = new Float32Array(2048); let last = 0; const loop = (t) => { if (last) L.gaps.push(t - last); if (last && t - last > 30) { const s = window.__p.state(); L.slow.push(`${s.mode}${s.shift.job ? '/' + s.shift.job.kind + (s.shift.job.step || '') : ''}@${s.since.toFixed(1)}=${Math.round(t - last)}`); } last = t; an.getFloatTimeDomainData(buf); for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  const frames = () => p.evaluate(() => { const q = window.__log.gaps.slice().sort((a, b) => a - b); return { sound: window.__p.sound.audio.state, peak: +window.__log.peak.toFixed(2), p95: +q[(q.length * 0.95) | 0].toFixed(1), max: +q[q.length - 1].toFixed(1), over50: q.filter((x) => x > 50).length, slow: window.__log.slow.join(' '), frames: q.length, buzz: window.__buzz }; });
  const works = {
    async screen() {
      const s = await until((q) => q.job?.kind === 'screen', 8000); await p.waitForTimeout(900); await shot('screen-1-broken');
      await tap('mon', s.job.screen); await until((q) => q.want === null && q.view === s.job.screen && q.zoom <= 0, 6000); await p.waitForTimeout(250); await shot('screen-2-near');
      for (let i = 0; i < 3; i++) { await tap('big'); await p.waitForTimeout(110); await shot(`screen-3-knock${i}`); await until((q) => q.lock <= 0, 1500); }
      const q = await until((x) => !x.job, 1500); await p.waitForTimeout(500); await shot('screen-4-fixed'); if (q) { await tap('low'); await until((x) => x.view === null && x.lock <= 0, 3000); } return !!q;
    },
    async power() {
      await until((q) => q.job?.kind === 'power', 8000); await p.waitForTimeout(700); await shot('power-1-dark');
      const t0 = (await read()).time; await tap('low'); await p.waitForTimeout(420); await shot('power-2-turning'); await until((q) => q.job?.step === 'at', 3000); await p.waitForTimeout(250); await shot('power-3-box');
      const [x, y] = await spot('big'); await down(x, y); await p.waitForTimeout(700); await up(); await p.waitForTimeout(500); const slip = (await read()).job; const early = slip?.step === 'at' && slip.held < 0.3;
      await down(x, y); await p.waitForTimeout(1300); await shot('power-4-lever'); await until((q) => q.job?.step !== 'at', 3000); await up();
      await until((q) => q.job?.step === 'light', 3000); await p.waitForTimeout(900); await shot('power-5-light'); const t1 = (await read()).time;
      const q = await until((x) => !x.job, 5000); await p.waitForTimeout(500); await shot('power-6-back'); return !!q && early && t1 - t0 > 3;
    },
    async phone() {
      await until((q) => q.job?.kind === 'phone', 8000); await p.waitForTimeout(600); await shot('phone-1-ring');
      let s = await read(); if (s.view !== null) { await tap('low'); await until((q) => q.view === null && q.lock <= 0, 3000); }
      await tap('phone'); await until((q) => q.job?.step === 'talk', 3000); await p.waitForTimeout(900); await shot('phone-2-talk'); const text = await p.locator('#say').innerText(); await tap('mon', 5); await p.waitForTimeout(2300); await shot('phone-3-clue'); const clue = await p.locator('#say').innerText(), held = (await read()).view === null; info.clue = clue;
      const q = await until((x) => !x.job, 6000); await p.waitForTimeout(300); await shot('phone-4-back'); return !!q && held && text.length > 3 && clue.length > 3 && clue !== text;
    }
  };
  await p.waitForTimeout(500);
  let pass = false, info = {};
  if (mode === 'jobs') {
    await shot('title');
    for (const k of ['screen', 'power', 'phone']) {
      await chip(k); await until((s) => s.mode === 'play', 3000); await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.noise = 1e9; s.chore = 1e9; });
      if (k === 'screen') { await meter(); await p.waitForTimeout(600); await shot('play'); }
      info[k] = await works[k]();
      if (k !== 'phone') { await p.reload(); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(500); }
    }
    pass = info.screen && info.power && info.phone && !errs.length;
  } else if (mode === 'look' || mode === 'pair') {
    await chip('go'); await until((s) => s.mode === 'play', 3000);
    const put = (cam, who, stage) => p.evaluate(([cam, who, stage]) => { const s = window.__p.state().shift; s.plan = []; s.noise = s.chore = 1e9; s.jobs = []; s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, p: 0, route: null, rest: 0, kind: null, move: null })); const ids = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'], here = window.__plan[ids[cam]], stops = here.stops.map(([p]) => ({ p, hold: 1e9 })); const last = !!here.open; if (last) stops.push({ p: here.open, hold: 1e9 }); Object.assign(s.crew[who], { state: 'cross', at: cam, stage, stops, p: stops[stage].p, t: 0, route: [cam], leg: 0, last, kind: 'real', leaving: false, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, trail: [] }); }, [cam, who, stage]);
    await p.evaluate(async () => { window.__plan = (await import(new URL('js/plan.js', location.href))).PLAN; });
    for (const [cam, who, hid] of [[1, 0, 0], [2, 1, 0], [3, 2, 1], [4, 1, 1], [5, 0, 1]]) {
      await put(cam, who, hid); await p.waitForTimeout(1500); await shot(`hid-${cam}`);
      if (mode === 'pair') {
        const pair = await p.evaluate((cam) => { const ids = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry']; return ids.indexOf(window.__plan[ids[cam]].pair.cam); }, cam);
        await tap('place', pair); await until((s) => s.place === pair && s.zoom <= 0, 5000); await p.waitForTimeout(1500); await shot(`pair-${cam}`);
        info[cam] = await p.evaluate((i) => +Math.max(...Object.values(window.__p.sets[i].glass.shades).map((m) => m.material.opacity)).toFixed(2), pair);
        await tap('low'); await until((s) => s.view === null && s.lock <= 0, 4000); continue;
      }
      await tap('place', cam); await until((s) => s.place === cam && s.zoom <= 0, 5000); await shot(`near-${cam}-hid`); await put(cam, who, 2); await p.waitForTimeout(500); await shot(`near-${cam}-mid`); await put(cam, who, 3); await p.waitForTimeout(3300); await shot(`near-${cam}-last`);
      await tap('low'); await until((s) => s.view === null && s.lock <= 0, 4000);
    }
    await tap('mon', 0); await until((s) => s.view === 0 && s.zoom <= 0, 5000); await shot('cam-0'); pass = !errs.length && Object.values(info).every((k) => k > 0.8);
  } else if (mode === 'lose') {
    await chip('go'); await until((s) => s.mode === 'play', 3000); await p.evaluate(() => { const s = window.__p.state().shift; s.jobs = []; s.chore = 1e9; s.plan = s.plan.filter((e) => e.kind === 'real'); s.plan[0].at = 0.5; }); await meter();
    const t0 = Date.now(), lost = await until((s) => s.mode === 'out', 80000), after = Math.round((Date.now() - t0) / 1000); await p.waitForTimeout(2600); await shot('out'); const text = (await p.locator('#card').innerText()).replace(/\n+/g, ' / ');
    await tap('big'); const again = await until((s) => s.mode === 'play' && s.time < 1, 2000); info = { lost: !!lost, after, text, again: !!again, ...await frames() }; pass = lost && again && !errs.length;
  } else if (mode === 'ending') {
    await chip('end'); await meter();
    const live = await until((s) => s.end === 'live' && s.et > 1.2, 12000); await shot('end-1-live'); await tap('mon', 4);
    await until((s) => s.end === 'raise' && s.et > 1.3, 3000); await shot('end-2-raise'); await until((s) => s.end === 'turn' && s.et > 2.7, 6000); await shot('end-3-turn');
    await until((s) => s.end === 'stare' && s.et > 1, 8000); await shot('end-4-mask'); await until((s) => s.end === 'stare' && s.et > 3.4, 8000); await shot('end-5-watch');
    await until((s) => s.end === 'black' && s.et > 2.2, 9000); await tap('low'); const home = await until((s) => s.mode === 'title', 2000);
    info = { live: !!live, home: !!home, ...await frames() }; pass = live && home && !errs.length;
  } else {
    await shot('title'); await tap('low'); await meter(); info.talked = await answer(); await until((s) => s.mode === 'play', 5000);
    let tries = 1, lost = '', forced = false; const seen = {}, skip = new Map(), t0 = Date.now();
    while (Date.now() - t0 < 380000 && !errs.length) {
      const s = await read();
      if (s.mode === 'out') { tries++; await p.waitForTimeout(1500); lost ||= (await p.locator('#card').innerText()).replace(/\n+/g, ' / '); await shot('out'); await tap('big'); await p.waitForTimeout(300); continue; }
      if (s.mode !== 'play') break;
      if (s.chance) { seen.chance ||= 0; if (s.chance === 'pass' && !s.tried) { await p.evaluate(() => new Promise((ok) => { const go = () => { const { shift } = window.__p.state(), c = shift.chance; if (!c || c.t >= 0.5) ok(); else requestAnimationFrame(go); }; go(); })); await tap('big'); if ((await read()).chance === 'scene') { seen.chance++; await p.waitForTimeout(300); } } continue; }
      if (s.job && !(s.job.kind === 'phone' && s.crew.some((a) => a[1] === 'cross' && a[5]))) { const k = s.job.kind; if (k === 'screen' && s.view !== null) { await tap('low'); await until((q) => q.view === null && q.lock <= 0, 3000); continue; } const ok = s.lock > 0 ? undefined : await works[k](); if (ok !== undefined) seen[k] = (seen[k] || 0) + (ok ? 1 : 0); continue; }
      if (s.view === null && s.want === null && s.lock <= 0) { const hot = s.crew.filter((a) => ['cross', 'mop'].includes(a[1]) && !s.cams[a[2]] && (skip.get(a[2]) || 0) < Date.now()).sort((a, b) => (b[1] === 'cross') - (a[1] === 'cross') || b[3] - a[3])[0]; if (hot) await tap('place', hot[2]); }
      else if (s.view !== null && s.zoom <= 0 && s.lock <= 0) { const run = s.crew.find((a) => a[2] === s.place && a[1] === 'cross'); if (process.env.LAMP) { const [x, y] = await spot('lamp'); await down(x, y); await p.waitForTimeout(350); const q = await read(); await up(); seen.lamp = (seen.lamp || 0) + (q.lamp ? 1 : 0); if (q.wrong !== s.wrong || q.kicks !== s.kicks) seen.misfire = (seen.misfire || 0) + 1; await p.waitForTimeout(40); }
        if (run) { await shot(`near-${run[0]}`); await tap('big'); if (await until((q) => q.u > 0.05, 700)) await shot('kick'); } else { skip.set(s.place, Date.now() + 8000); await tap('low'); } }
      await p.waitForTimeout(60);
    }
    const s1 = await read(); const rang = await until((q) => q.mode === 'call', 9000); await answer(); await until((q) => q.mode === 'clear' && q.since > 0.9, 4000); await shot('clear');
    const e = await read(); info = { ...info, tries, lost, seen, kicks: s1.kicks, wrong: s1.wrong, power: Math.round(s1.power), trips: s1.trips, seconds: Math.round((Date.now() - t0) / 1000), end: e.mode, ...await frames() }; pass = !!rang && e.mode === 'clear' && !errs.length;
  }
  if (process.env.EN) { Object.assign(info, await p.evaluate(() => ({ hangul: [...window.__left], spill: [...window.__over] }))); pass &&= !info.hangul.length && !info.spill.length; }
  console.log(pass ? 'PASS' : 'FAIL', mode, `${W}x${H}`, JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | '));
  clearTimeout(stop); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { await browser?.close(); console.log('FAIL', mode, W, String(e).slice(0, 500)); process.exit(1); });
