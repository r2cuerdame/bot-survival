const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'title,freeze,edge,hear,swap,misfire,sheep,tell', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 100000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const down = (x, y) => send('touchStart', [{ x, y }]), up = () => send('touchEnd', []), at = async (x, y) => { await down(x, y); await up(); };
  const rect = (kind, i = 0) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = kind === 'mon' ? l.mon[i] : l[kind]; return { x: f.left + r.x * k, y: f.top + r.y * k, w: r.w * k, h: r.h * k }; }, [kind, i]);
  const mid = async (kind, i) => { const r = await rect(kind, i); return [r.x + r.w / 2, r.y + (kind === 'mon' ? 12 : r.h / 2)]; };
  const tap = async (kind, i) => at(...await mid(kind, i));
  const read = () => p.evaluate(() => { const { shift: s, mode } = window.__p.state(); return { mode, view: s.view, want: s.want, zoom: s.zoomLeft, lock: s.lock, time: s.time, wrong: s.wrong, kicks: s.kicks, lamp: s.lamp, hear: s.hear, heard: s.heard, power: s.power, trips: s.trips, job: s.job?.kind, step: s.job?.step, chance: s.chance?.step, used: { ...s.used }, side: s.side, crew: s.crew.map((a) => ({ who: a.who, state: a.state, at: a.at, ice: a.ice?.step || '', iced: a.iced, rest: a.rest, p: a.p })), dark: s.cams.map((_, i) => s.gloomy(i)), loud: s.cams.map((_, i) => s.audible(i)) }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(10); } throw new Error('until ' + fn); };
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const open = async (v, q = '&qa=1') => {
    await c?.close(); c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }); p = await c.newPage(); cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?v=${v}${q}`); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const go = async (n = 'dark') => { await chip(n); await until((s) => s.mode === 'play'); await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.noise = s.chore = 1e9; }); if (n === 'dark') await until((s) => s.dark[1] && s.dark[5], 5000); };
  const put = (cam, who, stage, o = {}) => p.evaluate(async ([cam, who, stage, o]) => { const { PLAN } = await import(new URL('js/plan.js', location.href)); const s = window.__p.state().shift, id = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'][cam], stops = PLAN[id].stops.map(([p]) => ({ p, hold: 1e9 })); Object.assign(s.crew.find((a) => a.who === who), { state: 'cross', at: cam, stage, stops, p: stops[stage].p, t: 5, route: [cam], leg: 0, last: false, kind: 'real', leaving: false, move: null, guise: false, flip: null, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, wait: 0, pauses: 0, blinded: false, trail: [], ice: null, iced: false, ...o }); }, [cam, who, stage, o]);
  const clear = () => p.evaluate(() => { window.__p.state().shift.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, guise: false, kind: null, route: null, rest: 0, ice: null, move: null })); });
  const zoom = async (i) => { await tap('mon', i); await until((s) => s.view === i && s.zoom <= 0); };
  const away = async () => { await tap('half'); await until((s) => s.view === null && s.lock <= 0); };
  const meter = () => p.evaluate(() => { window.__gaps = []; let last = 0; const f = (t) => { if (last) window.__gaps.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const frames = () => p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__gaps.filter((x) => x > 50).length }));
  const cat = (s, who) => s.crew.find((a) => a.who === who);
  const run = {
    async title() {
      await open('a', ''); await snap('title'); const box = await p.locator('#days .mode').evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, x.scrollWidth <= x.clientWidth + 1]; })); ok.cards = box.length === 3 && box.every((r) => r[0] >= 0 && r[2] <= +W && r[3] <= +H && r[4] && r[3] - r[1] >= 44);
      const lead = await p.locator('#lead').boundingBox(); ok.titleFree = lead.y + lead.height <= box[0][1];
      for (const v of ['b', 'c', 'a', 'c']) { await p.locator(`#days [data-mode="${v}"]`).tap(); await p.waitForTimeout(260); ok[`pick${v}`] = await p.evaluate((v) => { const s = window.__p.state().shift; return document.querySelector('#days .on').dataset.mode === v && !!s.R.gloom === (v !== 'a') && !!s.R.hear === (v === 'c') && !!s.R.ice === (v !== 'a'); }, v); }
      await p.goto(p.url().split('?')[0]); await p.waitForFunction(() => window.__p); ok.kept = await p.evaluate(() => document.querySelector('#days .on').dataset.mode) === 'c';
      const plans = []; for (const v of ['a', 'b', 'c']) { await open(v, ''); await p.locator('#go').tap(); await until((s) => s.mode === 'call', 5000); plans.push(await p.evaluate(() => JSON.stringify(window.__p.state().shift.script.map((e) => [e.who, e.kind, e.at.toFixed(3), e.route])))); } ok.sameNight = plans[0] === plans[1] && plans[1] === plans[2];
    },
    async freeze() {
      await open('b'); await go(); await meter();
      for (const [cam, who, stage] of [[1, 'rabbit', 1], [5, 'giraffe', 1]]) {
        await clear(); await put(cam, who, stage); await zoom(cam); await p.waitForTimeout(300); await snap(`dark-${cam}-${who}`); const [x, y] = await mid('lamp');
        await down(x, y); const a = await until((s) => cat(s, who).ice === 'hold', 1500); await p.waitForTimeout(450); await snap(`lit-${cam}-${who}`); const early = await read(); await up(); await until((s) => cat(s, who).ice === 'still', 500); const t0 = Date.now(); await until((s) => cat(s, who).ice === 'rush', 1500); info[`still${cam}`] = Date.now() - t0;
        ok[`frozen${cam}`] = a.lamp && early.lamp && cat(early, who).p === cat(a, who).p; await tap('big'); const k = await until((s) => s.kicks > a.kicks, 1500); ok[`kick${cam}`] = k.wrong === 0; await p.waitForTimeout(420); await snap(`kick-${cam}-${who}`); const back = await until((s) => cat(s, who).state === 'idle', 4000); info[`rest${cam}`] = +cat(back, who).rest.toFixed(1); ok[`dizzy${cam}`] = cat(back, who).rest > 12; await until((s) => s.lock <= 0); await away();
      }
      await clear(); await put(1, 'raccoon', 1, { guise: true }); await zoom(1); await p.waitForTimeout(300); await snap('dark-1-guise'); const [x, y] = await mid('lamp'); await down(x, y); await until((s) => cat(s, 'raccoon').ice === 'hold', 1500); await p.waitForTimeout(400); await snap('lit-1-guise'); const t0 = Date.now(); await until((s) => cat(s, 'raccoon').ice === 'still', 4000); await until((s) => cat(s, 'raccoon').ice === '', 4000); info.longest = Date.now() - t0; const e = await read(); ok.max = e.lamp && cat(e, 'raccoon').iced; await up(); await down(x, y); await p.waitForTimeout(200); ok.once = cat(await read(), 'raccoon').ice === ''; await up();
      info.freeze = await frames(); ok.freezeFrames = out ? true : !info.freeze.over50;
    },
    async edge() {
      const thaw = async (n) => { const s = await until((q) => q.crew.every((a) => !a.ice), 12000).catch(() => null); ok[n] = !!s; };
      const begin = async (o) => { await open('b'); await go(); await put(1, 'rabbit', 1, o); await zoom(1); const [x, y] = await mid('lamp'); await down(x, y); await until((s) => cat(s, 'rabbit').ice === 'hold', 1500); return [x, y]; };
      const [x, y] = await begin(); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(80); ok.hidden = !(await read()).lamp; await up(); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await thaw('hiddenThaw');
      await clear(); await put(1, 'rabbit', 1); await down(x, y); await until((s) => cat(s, 'rabbit').ice === 'hold', 1500); await up(); await tap('half'); await until((s) => s.view === null); await thaw('leaveThaw');
      await until((s) => s.lock <= 0); await clear(); await put(1, 'rabbit', 1); await zoom(1); await p.evaluate(() => { window.__p.state().shift.power = 8; }); await down(x, y); await until((s) => s.job === 'power', 3000); await up(); ok.trip = !(await read()).lamp; await thaw('tripThaw');
      await begin(); await p.evaluate(() => { const s = window.__p.state().shift; s.crew.find((a) => a.who === 'giraffe').state = 'idle'; s.flee('giraffe'); window.__saved = 0; const go = () => { const c = s.chance; if (c?.step === 'pass' && c.t >= 0.5) { s.grab(); window.__saved++; } else requestAnimationFrame(go); }; go(); }); const held = await read(); await up(); await until((s) => s.chance === undefined && s.mode === 'play', 12000); const after = await read(); ok.chance = held.chance !== undefined && !held.lamp && after.mode === 'play' && await p.evaluate(() => window.__saved > 0 && window.__p.state().shift.saved > 0); info.chance = [cat(held, 'rabbit').ice, cat(after, 'rabbit').ice]; await thaw('chanceThaw');
      await begin(); await up(); await put(1, 'giraffe', 2, { state: 'back' }); await p.evaluate(() => { const s = window.__p.state().shift; s.crew.find((a) => a.who === 'rabbit').state = 'back'; }); await tap('big'); await until((s) => s.wrong === 1, 1500); await thaw('snowThaw');
    },
    async hear() {
      await open('c'); await go(); await meter(); await p.waitForTimeout(900); await snap('full'); await put(1, 'rabbit', 1); await put(4, 'giraffe', 1, { iced: false }); const [x, y] = await mid('lamp');
      await down(x, y); await until((s) => s.hear, 1500); await p.waitForTimeout(500); await snap('hear-quiet'); await until((s) => s.heard > 1.05); ok.silent = !(await read()).loud.some(Boolean);
      await p.evaluate(() => { const s = window.__p.state().shift; s.crew.forEach((a) => { if (a.at === 1) a.t = 0; }); }); await p.waitForTimeout(130); const l = await read(); await snap('hear-loud'); ok.tipFree = await p.evaluate(() => { const a = document.getElementById('tip'), x = a.getBoundingClientRect(), y = document.getElementById('lamp').getBoundingClientRect(); return !a.hidden && (x.bottom <= y.top || x.right <= y.left); }); ok.loud = l.loud[1] && !l.loud[4];
      await send('touchStart', [{ x, y, id: 1 }, { x: 40, y: 300, id: 2 }]); await p.waitForTimeout(60); const s = await p.evaluate(() => { const s = window.__p.state().shift; return [s.look(2), s.sit(), s.view, s.want]; }); ok.locked = !s[0] && !s[1] && s[3] === null; await up(); await p.waitForTimeout(60); const e = await read(); ok.deaf = !e.hear && e.used.hear === 1 && e.wrong === 0 && e.view === null && e.want === null; info.heardPower = +(100 - e.power).toFixed(1);
      await down(x, y); await until((q) => q.hear); const b = await rect('mon', 1); await send('touchMove', [{ x: b.x + 20, y: b.y + 20 }]); await p.waitForTimeout(60); ok.slide = !(await read()).hear; await up(); await p.waitForTimeout(100); ok.noLook = (await read()).want === null;
      await tap('body').catch(() => 0); await p.evaluate(() => { window.__p.state().shift.power = 9; }); await until((q) => q.lock <= 0); await down(x, y); await until((q) => q.job === 'power', 4000); await up(); ok.trip2 = !(await read()).hear; info.hear = await frames(); ok.hearFrames = out ? true : !info.hear.over50;
    },
    async sheep() {
      await open('b'); await go(); await meter();
      const wool = (cam) => p.evaluate(async (cam) => { const { PLAN } = await import(new URL('js/plan.js', location.href)); const s = window.__p.state().shift, id = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'][cam], stops = PLAN[id].stops.slice(...s.R.wool.at[cam]).map(([p]) => ({ p, hold: 1e9 })); Object.assign(s.crew.find((a) => a.who === 'sheep'), { state: 'mop', at: cam, stage: 0, stops, p: stops[0].p, t: 3, bare: false, move: null, leaving: false, halt: 0, ice: null, iced: false }); }, cam);
      for (const cam of [1, 5]) {
        await clear(); await wool(cam); await zoom(cam); await p.waitForTimeout(400); await snap(`sheep-dark-${cam}`); const [x, y] = await mid('lamp'); await down(x, y); await until((s) => cat(s, 'sheep').ice === 'hold', 1500); await p.waitForTimeout(450); await snap(`sheep-lit-${cam}`);
        if (cam === 1) ok.sheepTip = (await p.locator('#tip').innerText()) === '양은 그냥 넘기기'; await up(); await away(); const s = await read(); ok[`spared${cam}`] = s.used.spared === (cam === 1 ? 1 : 2) && s.used.pass === 0 && s.wrong === 0; await until((q) => !cat(q, 'sheep').ice, 4000);
      }
      await clear(); await wool(1); await zoom(1); await tap('big'); const w = await until((s) => s.wrong === 1, 1500); ok.sheepKick = w.used.sheep === 1 && w.kicks === 0; info.sheep = await frames(); ok.sheepFrames = out ? true : !info.sheep.over50;
    },
    async tell() {
      const wool = (cam, o) => p.evaluate(async ([cam, o]) => { const { PLAN } = await import(new URL('js/plan.js', location.href)); const s = window.__p.state().shift, id = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'][cam], stops = PLAN[id].stops.slice(...s.R.wool.at[cam]).map(([p]) => ({ p, hold: 1e9 })); Object.assign(s.crew.find((a) => a.who === 'sheep'), { state: 'mop', at: cam, stage: 0, stops, p: stops[0].p, t: 3, bare: false, move: null, leaving: false, halt: 0, ice: null, iced: false, ...o }); }, [cam, o]);
      for (const v of ['b', 'a']) {
        await open(v); await go(v === 'b' ? 'dark' : 'n5'); await p.evaluate(() => { const s = window.__p.state().shift, { sound } = window.__p, real = sound.foley; s.night.concat(s.fold).forEach((n) => { n.from = Math.min(n.from, s.time); n.to = 1e9; }); window.__steps = []; sound.foley = (...a) => { window.__steps.push(a[0]); real(...a); }; });
        const heard = async (n, set) => { await clear(); await set(); await p.evaluate(() => { window.__steps = []; }); await p.waitForTimeout(1900); info[n] = [...new Set(await p.evaluate(() => window.__steps))].join(); };
        const pace = { move: { from: 0.4, to: 0.6, t: 0, dur: 8, jump: false } };
        for (const who of ['rabbit', 'raccoon', 'giraffe']) await heard(v + who, () => put(1, who, 1, pace));
        await heard(v + 'sheep', () => wool(1, pace)); await heard(v + 'lit', () => put(4, 'rabbit', 1, pace));
        ok[v + 'cloth'] = ['rabbit', 'raccoon', 'giraffe', 'sheep'].every((w) => info[v + w] === 'cloth'); ok[v + 'own'] = info[v + 'lit'] === 'rabbit';
      }
    },
    async swap() {
      await open('c'); await go(); await put(1, 'rabbit', 1); await zoom(1); await tap('half'); const [x, y] = await mid('lamp'); await down(x, y); const s = await until((q) => q.hear, 2500); ok.early = s.view === null; await up(); await p.waitForTimeout(80); ok.earlyOff = !(await read()).hear;
      await tap('mon', 1); await p.waitForTimeout(80); await down(x, y); const q = await until((z) => z.lamp, 3000); ok.earlyLamp = q.view === 1 && !q.hear; await up(); await p.waitForTimeout(60); ok.lampOff = !(await read()).lamp;
    },
    async misfire() {
      await open('c'); await go(); await put(1, 'rabbit', 1); await zoom(1); const b = await rect('lamp'); let bad = 0, n = 0;
      for (const [px, py] of [[2, 2], [b.w - 2, 2], [2, b.h - 2], [b.w - 2, b.h - 2], [b.w / 2, 2], [b.w / 2, b.h - 2], [2, b.h / 2], [b.w - 2, b.h / 2]]) for (let k = 0; k < 5; k++) { await down(b.x + px, b.y + py); await p.waitForTimeout(30); await up(); await p.waitForTimeout(20); const s = await read(); n++; if (s.kicks || s.wrong || s.view !== 1) bad++; } await away();
      const side = (await read()).side; for (const [px, py] of [[2, 2], [b.w - 2, 2], [2, b.h - 2], [b.w - 2, b.h - 2], [b.w / 2, b.h / 2]]) for (let k = 0; k < 5; k++) { await down(b.x + px, b.y + py); await p.waitForTimeout(30); await up(); await p.waitForTimeout(20); const s = await read(); n++; if (s.want !== null || s.view !== null || s.side !== side) bad++; } info.presses = n; info.bad = bad; ok.misfire = !bad;
    }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, pass ? '' : 'BAD ' + Object.keys(ok).filter((k) => !ok[k]).join(), JSON.stringify(info), 'checks', Object.keys(ok).length, 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 400)); await browser?.close(); process.exit(1); });
