const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'fresh,dawn,replay,options,reset,old,qa,english,overlap,hidden', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, KEY = 'nightShiftLight.save', OPT = 'nightShift.options';
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 230000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const at = async (x, y) => { await touch('touchStart', [{ x, y }]); await touch('touchEnd', []); };
  const mid = async (sel) => { const b = await p.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const tap = async (sel) => { await at(...await mid(sel)); await p.waitForTimeout(280); };
  const read = () => p.evaluate(() => { const { mode, night, dawn, shift: s, save, trial, call } = window.__p.state(); return { mode, night, dawn, trial, time: s.time, over: s.over, step: call?.step, screens: s.screens.length, save: JSON.parse(JSON.stringify(save)) }; });
  const until = async (fn, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(16); } throw new Error('until ' + fn); };
  const saved = (k = KEY) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const open = async (save, query = '?seed=7', opt = null) => {
    await c?.close(); c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }); p = await c.newPage(); cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript((list) => { window.__nightShiftProbe = (x) => { window.__p = x; }; list.forEach(([k, v]) => { if (v && !localStorage.getItem(k)) localStorage.setItem(k, v); }); }, [[KEY, save && JSON.stringify(save)], [OPT, opt && JSON.stringify(opt)]]);
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + query); await ready();
  };
  const ready = async () => { await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(500); };
  const meter = () => p.evaluate(() => { window.__gaps = []; let last = 0; const go = (t) => { if (last) window.__gaps.push(t - last); last = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const frames = () => p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__gaps.filter((x) => x > 50).length }));
  const begin = async () => { await tap('#go'); await until((s) => s.mode === 'call'); for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } return until((s) => s.mode === 'play'); };
  const finish = () => p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.time = s.R.length - 0.4; });
  const clear = async () => { await finish(); await until((s) => s.mode === 'dawn'); await until((s) => s.mode === 'call'); for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } await until((s) => s.mode === 'clear'); await p.waitForTimeout(900); };
  const days = () => p.evaluate(() => [...document.querySelectorAll('#days button')].map((b) => (b.disabled ? 'x' : b.classList.contains('done') ? 'd' : 'o') + (b.classList.contains('on') ? '*' : '')).join(' '));
  const sizes = () => p.evaluate(() => [...document.querySelectorAll('button, #go')].filter((b) => b.offsetParent && b.getBoundingClientRect().width).map((b) => { const r = b.getBoundingClientRect(); return [b.id || b.textContent.slice(0, 6), Math.round(r.width), Math.round(r.height), r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight]; }));
  const big = async (n) => { const s = await sizes(); info[n] = Math.min(...s.map((x) => Math.min(x[1], x[2]))); ok[n] = s.length > 0 && s.every((x) => x[1] >= 44 && x[2] >= 44 && x[3]); };
  const run = {
    async fresh() {
      await open(null); await snap('menu-new'); ok.freshDays = await days() === 'o* x x'; await big('freshSize'); ok.noQa = !(await p.locator('#qa').isVisible());
      await tap('#days button:nth-child(3)'); ok.lockedStays = (await read()).night === 1; await at(+W / 2, +H * 0.4); await p.waitForTimeout(400); ok.outsideStays = (await read()).mode === 'title';
      await tap('#go'); await p.waitForTimeout(500); await snap('shift-card'); await until((s) => s.mode === 'call'); ok.fresh = (await read()).night === 1;
    },
    async dawn() {
      await open(null); await begin(); await p.waitForTimeout(700); await meter(); await finish(); await until((s) => s.mode === 'dawn');
      await p.evaluate(() => { const { office } = window.__p, tell = office.tell, L = window.__told = []; office.tell = (a, b = a, k = 0) => { const d = window.__p.state().dawn; if (d >= 0 && L.at(-1)?.[0] !== a + b) L.push([a + b, +d.toFixed(2)]); tell(a, b, k); }; });
      for (const t of [0.4, 1.4, 2.3, 2.5, 3.1, 3.9, 4.55, 4.85, 5.3, 6.2]) { await until((s) => s.dawn >= t || s.mode !== 'dawn'); await snap(`dawn-${t.toFixed(2)}`); if (t === 1.4) { await at(+W / 2, +H / 2); ok.firstNoSkip = (await read()).mode === 'dawn'; } }
      await until((s) => s.mode === 'call'); info.dawn = await frames(); info.told = await p.evaluate(() => window.__told); ok.held = info.told.map((x) => x[0]).join() === '05:0005:00,05:0006:00,06:0006:00' && info.told[2][1] - info.told[0][1] > 2; ok.leaf = await p.evaluate(() => window.__p.office.pad.hinge.rotation.x < -5); await p.waitForTimeout(500); await snap('dawn-call'); for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); }
      await until((s) => s.mode === 'clear'); await p.waitForTimeout(900); await snap('clear'); await big('clearSize'); ok.unlocked = (await saved()).day === 2 && (await saved()).best === 1;
      await tap('#leave'); const s = await until((q) => q.mode === 'title'); ok.leave = s.night === 2; await p.waitForTimeout(300); await snap('menu-2'); ok.days2 = await days() === 'd o* x'; await p.reload(); await ready(); ok.reload = await days() === 'd o* x';
      await begin(); await clear(); await at(...await mid('#again')); const n = await until((q) => q.mode === 'call'); ok.next = n.night === 3;
    },
    async sound() {
      await open(null, '?seed=7&qa=1'); await tap('#qa span[data-n="six"]'); await p.evaluate(() => { const { audio } = window.__p.sound, an = audio.context.createAnalyser(), buf = new Float32Array(an.fftSize = 2048); audio.bus('master').connect(an); window.__peak = {}; const go = () => { an.getFloatTimeDomainData(buf); const { mode, dawn } = window.__p.state(), k = mode === 'dawn' ? (dawn < 0.6 ? 'hush' : dawn < 2.35 ? 'ticks' : dawn < 3 ? 'roll' : dawn < 4.6 ? 'chime' : 'leaf') : mode; window.__peak[k] = Math.max(window.__peak[k] || 0, ...buf.map(Math.abs)); requestAnimationFrame(go); }; go(); });
      await until((s) => s.mode === 'dawn'); await until((s) => s.mode === 'call'); await p.waitForTimeout(500); info.peak = await p.evaluate(() => Object.fromEntries(Object.entries(window.__peak).map(([k, v]) => [k, +v.toFixed(3)]))); ok.sound = info.peak.chime > 0.05 && info.peak.chime < 0.9 && info.peak.ticks > 0.01;
    },
    async last() {
      await open({ day: 3 }); await begin(); await clear(); ok.lastLabel = await p.locator('#again').innerText() === '한 번 더'; const v = await saved(); ok.lastDone = v.done && v.best === 3; await tap('#leave'); ok.lastDays = await days() === 'd d d*';
      await open(null, '?seed=7&qa=1'); await tap('#qa span[data-n="six"]'); await until((s) => s.mode === 'dawn', 5000); ok.six = !(await saved())?.best;
    },
    async power() {
      await open(null, '?seed=7&qa=1'); await tap('#qa span[data-n="power"]'); await p.evaluate(() => { window.__p.state().shift.plan = []; }); await p.waitForTimeout(2900); await at(+W / 2, +H * 0.4); await p.waitForTimeout(1300); await p.evaluate(() => { const s = window.__p.state().shift; s.time = s.R.length - 0.2; }); await until((s) => s.mode === 'dawn');
      for (const t of [0.5, 1.5, 3.4, 5.3]) { await until((s) => s.dawn >= t); await snap(`power-${t}`); } await until((s) => s.mode === 'call'); await p.waitForTimeout(600); await snap('power-call'); ok.power = true;
    },
    async overlap() {
      const left = (n) => p.evaluate((n) => { const s = window.__p.state().shift; s.time = s.R.length - n; }, n), calm = () => p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; });
      const home = async (k) => { await until((s) => s.mode === 'dawn'); await until((s) => s.dawn >= 1.4); await snap(`${k}-near`); await until((s) => s.mode === 'call'); for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } await until((s) => s.mode === 'clear'); await p.waitForTimeout(900); await snap(`${k}-clear`); return await p.locator('#again').isVisible() && !(await p.locator('#say').isVisible()); };
      await open(null, '?seed=7&qa=1'); await tap('#qa span[data-n="phone"]'); await until((s) => s.mode === 'play'); const ring = await p.waitForFunction(() => window.__p.state().shift.job?.kind === 'phone', null, { timeout: 8000 }); await p.evaluate(() => { window.__p.state().shift.plan = []; }); await p.waitForTimeout(500);
      const r = await p.evaluate(() => { const l = window.__p.layout(), b = document.getElementById('frame').getBoundingClientRect(), k = b.width / l.W; return [b.left + (l.phone.x + l.phone.w / 2) * k, b.top + (l.phone.y + l.phone.h / 2) * k]; }); await at(...r); await p.waitForFunction(() => window.__p.state().shift.job?.step === 'talk', null, { timeout: 5000 }); await p.waitForTimeout(500); await left(0.2); ok.onPhone = !!ring && await home('phone');
      for (const win of [true, false]) {
        await open({ day: 2 }); await begin(); await calm(); await left(0.4); await p.evaluate(() => window.__p.state().shift.flee('rabbit')); await p.waitForFunction(() => window.__p.state().shift.chance?.step === 'pass', null, { timeout: 6000 });
        if (win) { await p.waitForFunction(() => { const c = window.__p.state().shift.chance; return !c || c.t >= 0.5; }); await at(+W / 2, +H * 0.4); const s = await until((q) => q.mode === 'dawn' || q.mode === 'out', 9000); ok.chanceWon = s.mode === 'dawn' && await home('chance') && (await saved()).best === 2; } else { const s = await until((q) => q.mode === 'dawn' || q.mode === 'out', 9000); ok.chanceLost = s.mode === 'out' && (await saved()).best === 1; }
      }
    },
    async hidden() {
      await open(null); await begin(); await p.evaluate(() => { const real = window.requestAnimationFrame.bind(window); let off = false, held = []; window.requestAnimationFrame = (f) => (off ? held.push(f) : real(f)); window.__tab = (hide) => { off = hide; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hide }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hide ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); if (!hide) held.splice(0).forEach((f) => real(f)); }; });
      await finish(); await until((s) => s.dawn > 1); await p.evaluate(() => window.__tab(true)); await p.waitForTimeout(3000); const a = await read(); await p.evaluate(() => window.__tab(false)); await p.waitForTimeout(150); const b = await read(); ok.tabHolds = a.mode === 'dawn' && b.dawn - a.dawn < 0.4; await until((s) => s.mode === 'call'); await p.waitForTimeout(300); ok.tabEnds = (await read()).step === 'ring' && (await saved()).best === 1;
    },
    async zoomed() {
      await open(null, '?seed=7'); await begin(); await p.evaluate(() => { const s = window.__p.state().shift; s.look(2); }); await p.waitForTimeout(900); await finish(); await until((s) => s.mode === 'dawn'); for (const t of [0.15, 0.5, 1.0, 1.6]) { await until((s) => s.dawn >= t); await snap(`zoomed-${t}`); } ok.zoomed = true;
    },
    async replay() {
      await open({ day: 3, done: true, kicks: 40, tries: 9, clears: 3 }); ok.allDone = await days() === 'd d d*'; await tap('#days button:nth-child(1)'); ok.picked = (await read()).night === 1 && await days() === 'd* d d'; await snap('menu-done');
      await begin(); await finish(); await until((s) => s.mode === 'dawn' && s.dawn > 0.3); const t = Date.now(); await at(+W / 2, +H / 2); await until((s) => s.dawn > 3.6); await at(+W / 2, +H / 2); await until((s) => s.mode === 'call'); info.skip = Date.now() - t; ok.skip = info.skip < 3600;
      const v = await saved(); ok.replayKeeps = v.day === 3 && v.done === true && v.best === 3 && v.kicks === 40;
    },
    async options() {
      await open({ day: 2, kicks: 12, tries: 4, clears: 1 }); const before = JSON.stringify(await saved()); await tap('#open'); await snap('options'); await big('optionSize');
      await tap('[data-set="sound:off"]'); await p.waitForTimeout(100); await p.evaluate(() => window.__p.sound.audio.unlock()); await p.waitForTimeout(400); const gain = () => p.evaluate(() => window.__p.sound.audio.bus('master').gain.value); ok.mute = await gain() === 0; await tap('[data-set="sound:low"]'); await p.waitForTimeout(150); info.low = +(await gain()).toFixed(2); ok.low = info.low > 0.15 && info.low < 0.25; await tap('[data-set="sound:on"]'); await p.waitForTimeout(150); ok.loud = await gain() === 1; await tap('[data-set="sound:off"]'); await p.waitForTimeout(150); ok.mute = ok.mute && await gain() === 0; ok.pressed = await p.locator('[data-set="sound:off"]').getAttribute('aria-pressed') === 'true';
      if (await p.locator('[data-set="buzz:off"]').count()) await tap('[data-set="buzz:off"]');
      await tap('[data-set="lang:en"]'); await snap('options-en'); await tap('#sheet .shut'); ok.closed = !(await p.locator('#sheet').isVisible()); ok.kept = JSON.stringify(await saved()) === before;
      await p.reload(); await ready(); ok.optSaved = JSON.stringify(await saved(OPT)) === '{"lang":"en","sound":"off"}' && await p.locator('#name').innerText() === 'Night Shift'; ok.buzzSaved = await p.evaluate(() => localStorage.getItem('nightShift.haptics')) === '0';
    },
    async reset() {
      const save = { caught: 2, day: 3, kicks: 12, tries: 4, clears: 2, told: { sit: 1 } }; await open(save, '?seed=7', { lang: 'ko', sound: 'low' }); const same = async () => { const v = await saved(); return v.day === 3 && v.kicks === 12 && v.clears === 2; };
      await tap('#open'); await tap('#sheet .line'); await snap('erase'); await big('eraseSize'); await tap('#wipe'); await p.waitForTimeout(1600); ok.tapKeeps = await same();
      const [x, y] = await mid('#wipe'); await touch('touchStart', [{ x, y }]); await p.waitForTimeout(800); await snap('erase-hold'); await touch('touchEnd', []); await p.waitForTimeout(900); ok.shortKeeps = await same();
      await tap('#sheet .shut'); ok.back = await same() && await p.locator('#sheet .line').isVisible(); await tap('#sheet .line');
      const [a, b] = await mid('#wipe'); await touch('touchStart', [{ x: a, y: b }]); await p.waitForTimeout(1700); await touch('touchEnd', []); await p.waitForTimeout(300); await snap('erased'); await tap('#sheet .shut'); const v = await saved(); ok.erased = v.day === 1 && v.best === 0 && v.kicks === 0 && !v.told.sit && await days() === 'o* x x';
      const o = await saved(OPT); ok.optKept = o.sound === 'low' && o.lang === 'ko'; await p.reload(); await ready(); ok.eraseStays = await days() === 'o* x x';
    },
    async old() {
      for (const [save, want] of [[{ day: 1 }, 'o* x x'], [{ day: 2, kicks: 5 }, 'd o* x'], [{ day: 3 }, 'd d o*'], [{ day: 3, done: true }, 'd d d*'], [{ day: 2, done: true }, 'd d d*'], [{ caught: 4, stage: 5, night: 3 }, 'o* x x'], [{ day: 99 }, 'd d d*'], [{ day: 'x' }, 'o* x x']]) { await open(save); const got = await days(); if (got !== want) { ok[`old ${JSON.stringify(save)}`] = false; info[JSON.stringify(save)] = got; } } ok.old = true;
      await c.close(); c = null; await open(null); await p.evaluate((k) => localStorage.setItem(k, '{broken'), KEY); await p.reload(); await ready(); ok.broken = await days() === 'o* x x';
    },
    async qa() {
      await open({ day: 1, kicks: 3 }, '?seed=7&qa=1'); await snap('qa'); const b = JSON.stringify(await saved()); await tap('#qa span[data-n="n3"]'); await until((s) => s.mode === 'play'); ok.trial = (await read()).trial; await clear(); ok.qaKeeps = JSON.stringify(await saved()) === b;
      await tap('#leave'); await until((s) => s.mode === 'title'); const s = await read(); ok.qaBack = s.save.kicks === 3 && s.save.day === 1 && !s.trial && await days() === 'o* x x';
    },
    async trial5() {
      await open(null); await snap('t5-menu'); ok.noDays = await days() === '' && (await read()).night === 5; await big('t5MenuSize'); await at(+W / 2, +H * 0.4); await p.waitForTimeout(400); ok.outsideStays = (await read()).mode === 'title';
      await begin(); await p.waitForTimeout(500); await meter(); await finish(); await until((s) => s.mode === 'dawn'); for (const t of [0.4, 1.4, 2.5, 3.1, 3.9, 4.8]) { await until((s) => s.dawn >= t || s.mode !== 'dawn'); if (out) await snap(`t5-dawn-${t}`); }
      await until((s) => s.mode === 'call'); info.dawn5 = await frames(); await until((s) => s.step === 'ring'); for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } await until((s) => s.mode === 'clear'); await p.waitForTimeout(900); await snap('t5-clear'); await big('t5ClearSize'); ok.clears = (await saved()).clears === 1;
      await tap('#leave'); await until((s) => s.mode === 'title'); await p.reload(); await ready(); ok.reload5 = (await saved()).clears === 1 && (await read()).night === 5; await begin(); await clear(); await at(...await mid('#again')); ok.again5 = (await until((q) => q.mode !== 'clear')).night === 5; ok.clears2 = (await saved()).clears === 2;
    },
    async wipe5() {
      await open({ kicks: 12, tries: 4, clears: 2 }, '?seed=7', { lang: 'ko', sound: 'low' }); const same = async () => { const v = await saved(); return v.kicks === 12 && v.clears === 2; };
      await tap('#open'); await tap('#sheet .line'); await tap('#wipe'); await p.waitForTimeout(1600); ok.tapKeeps = await same(); const [x, y] = await mid('#wipe'); await touch('touchStart', [{ x, y }]); await p.waitForTimeout(800); await touch('touchEnd', []); await p.waitForTimeout(900); ok.shortKeeps = await same();
      await touch('touchStart', [{ x, y }]); await p.waitForTimeout(1700); await touch('touchEnd', []); await p.waitForTimeout(300); await tap('#sheet .shut'); const v = await saved(), o = await saved(OPT); ok.erased = v.kicks === 0 && v.clears === 0; ok.optKept = o.sound === 'low' && o.lang === 'ko'; await p.reload(); await ready(); ok.eraseStays = (await saved()).kicks === 0;
    },
    async qa5() {
      await open({ kicks: 3, clears: 1 }, '?seed=7&qa=1'); await snap('t5-qa'); const b = JSON.stringify(await saved()); await tap('#qa span[data-n="n5"]'); await until((s) => s.mode === 'play'); await clear(); ok.qaKeeps = JSON.stringify(await saved()) === b; await tap('#leave'); ok.qaBack = (await until((s) => s.mode === 'title')).save.kicks === 3;
      await open(null, '?seed=7&qa=1'); await tap('#qa span[data-n="six"]'); await until((s) => s.mode === 'dawn', 5000); ok.six = !(await saved())?.clears;
    },
    async dark5() {
      const left = (n) => p.evaluate((n) => { const s = window.__p.state().shift; s.time = s.R.length - n; }, n), calm = () => p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; });
      const spot = (k, i) => p.evaluate(([k, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), z = f.width / l.W, r = k === 'mon' ? l.mon[i] : l[k]; return [f.left + (r.x + r.w / 2) * z, f.top + (k === 'mon' ? r.y * z + 12 : (r.y + r.h / 2) * z)]; }, [k, i]);
      const home = async (k) => { await until((s) => s.mode === 'dawn'); for (const t of [0.5, 1.5, 3.4, 4.8]) { await until((s) => s.dawn >= t || s.mode !== 'dawn'); await snap(`${k}-${t}`); } await until((s) => s.mode === 'call'); for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } await until((s) => s.mode === 'clear'); const gone = !(await p.locator('#lamp').isVisible()); await p.waitForTimeout(900); await at(...await mid('#again')); await until((s) => s.mode === 'call'); return gone && await p.evaluate(() => { const s = window.__p.state().shift; return !s.lamp && s.power === 100; }); };
      for (const trip of [false, true]) {
        await open(null); await begin(); await calm(); await p.waitForFunction(() => window.__p.state().shift.still(), null, { timeout: 5000 }); await at(...await spot('mon', 1)); await p.waitForFunction(() => window.__p.state().shift.view === 1 && window.__p.state().shift.zoomLeft <= 0, null, { timeout: 5000 }); await p.waitForTimeout(150); if (trip) await p.evaluate(() => { window.__p.state().shift.power = 5; });
        const [x, y] = await spot('lamp'); await touch('touchStart', [{ x, y }]); if (trip) await p.waitForFunction(() => window.__p.state().shift.job?.kind === 'power', null, { timeout: 5000 }); else await p.waitForFunction(() => window.__p.state().shift.lamp, null, { timeout: 3000 }); await p.waitForTimeout(300); await left(0.3); await until((s) => s.mode === 'dawn'); await p.waitForTimeout(200); await touch('touchEnd', []); ok[trip ? 'tripped' : 'lampOn'] = await home(trip ? 't5-trip' : 't5-lamp');
      }
    },
    async english() {
      await open({ day: 3 }, '?seed=7', { lang: 'en', sound: 'on' }); const hangul = () => p.evaluate(() => { const w = document.createTreeWalker(document.getElementById('ui'), 4), out = []; while (w.nextNode()) { const e = w.currentNode.parentElement; if (/[가-힣]/.test(w.currentNode.data) && e.checkVisibility() && !e.closest('#qa')) out.push(w.currentNode.data); } return out; });
      const left = new Set(await hangul()); await snap('menu-en'); await p.evaluate(() => { window.__left = new Set(); window.__over = new Set(); const go = () => { document.querySelectorAll('#ui button, #ui .go, #say, #tip, #card, #card h2, #card p, #here, #wide, #lead, #name, #sheet>div').forEach((e) => { if (!e.checkVisibility() || !e.textContent) return; const r = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) window.__over.add(`${e.id || e.tagName} ${e.textContent.slice(0, 40)}`); }); const w = document.createTreeWalker(document.getElementById('ui'), 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (/[가-힣]/.test(w.currentNode.data) && e.checkVisibility()) window.__left.add(w.currentNode.data); } requestAnimationFrame(go); }; go(); });
      await begin(); await p.waitForTimeout(500); await snap('play-en'); await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.flee('raccoon'); }); await until((s) => s.mode === 'out', 12000); await p.waitForTimeout(1100); await snap('out-en'); await big('outSize'); await at(...await mid('#again')); await until((s) => s.mode === 'play');
      await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.flee('rabbit'); }); await until((s) => s.mode === 'out', 12000); await p.waitForTimeout(1100); await snap('out2-en'); await at(...await mid('#again')); await until((s) => s.mode === 'play'); await clear(); await snap('clear-en');
      (await p.evaluate(() => [...window.__left])).forEach((x) => left.add(x)); info.hangul = [...left]; info.over = await p.evaluate(() => [...window.__over]); ok.english = !left.size && !info.over.length;
    }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });
