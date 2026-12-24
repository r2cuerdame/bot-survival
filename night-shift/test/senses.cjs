const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'title,overview,close,prop,overlap,lamp,hint', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts, JSON.stringify(ok), JSON.stringify(await read().catch(() => null))); await browser.close(); process.exit(1); }, Number(process.env.LIMIT || 90000));
  const ok = {}, info = {}, errs = [];
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), cdp = await c.newCDPSession(p);
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?v=4&qa=1&seed=77' + (process.env.RULE ? `&rule=${process.env.RULE}` : '')); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(500);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), at = async (x, y, ms = 0) => { await send('touchStart', [{ x, y }]); if (ms) await p.waitForTimeout(ms); await send('touchEnd', []); };
  const rect = (k, i = 0) => p.evaluate(([k, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), z = f.width / l.W, r = k === 'mon' ? l.mon[i] : l[k]; return { x: f.left + r.x * z, y: f.top + r.y * z, w: r.w * z, h: r.h * z }; }, [k, i]);
  const tap = async (k, i, ms) => { const r = await rect(k, i); await at(r.x + r.w / 2, r.y + (k === 'mon' ? 14 : r.h / 2), ms); };
  const zone = async (id, prop) => { const z = await p.evaluate(async ([id, prop]) => (await import(new URL('js/senses.js', location.href))).SENSES.props[id][prop].zone, [id, prop]), r = await rect('big'); return [r.x + r.w * (z[0] + z[2]) / 2, r.y + r.h * (z[1] + z[3]) / 2]; };
  const read = () => p.evaluate(() => { const { shift: s, mode, save } = window.__p.state(); return { mode, view: s.view, want: s.want, zoom: s.zoomLeft, lock: s.lock, time: s.time, kicks: s.kicks, wrong: s.wrong, power: s.power, lamp: s.lamp, scan: s.scan && { t: s.scan.t, done: s.scan.done, cam: s.scan.cam, hear: s.scan.hear }, nudge: s.nudge && { ...s.nudge }, rests: Object.keys(s.rests), used: { ...s.used }, tried: { ...save.tried }, gloom: s.cams.map((_, i) => s.gloomy(i)), crew: s.crew.map((a) => ({ who: a.who, at: a.at, state: a.state, p: a.p, stun: a.stun })) }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(12); } throw new Error('until ' + fn + ' ' + JSON.stringify(await read()).slice(0, 420)); };
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const quiet = () => p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.noise = s.chore = 1e9; s.night.splice(0, 99, { cam: 1, from: 0, to: 1e9, told: 2 }, { cam: 5, from: 0, to: 1e9, told: 2 }); s.fold = s.night; if (s.props) { s.props.boxes = 'up'; s.lift = s.mend = null; } s.crew.forEach((a) => { a.task = null; }); s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, rest: 0, stun: 0, space: 'room', road: null, exit: '', aim: null, guise: false, ice: null, move: null })); s.power = 100; });
  const put = (cam, who, state = 'cross', stage = 1, stun = 0) => p.evaluate(async ([cam, who, state, stage, stun]) => { const { PLAN } = await import(new URL('js/plan.js', location.href)), s = window.__p.state().shift, id = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'][cam], stops = PLAN[id].stops.map(([q]) => ({ p: q, hold: 1e9 })); Object.assign(s.crew.find((a) => a.who === who), { state, at: cam, space: id, road: null, exit: '', came: 'room', aim: null, stage, stops, p: stops[stage].p, t: 0, stare: 0, last: false, leaving: false, halt: 0, move: null, guise: false, iced: false, ice: null, stun, turn: -1, kind: 'real', route: [cam], trail: [{ cam, time: 0 }], seen: 0, held: 0, wait: 0, mercy: 2.5, big: 0, mask: 0, here: 0, chore: {} }); }, [cam, who, state, stage, stun]);
  const zoom = async (i) => { await p.waitForFunction(() => window.__p.state().shift.still()); await tap('mon', i); await until((s) => s.view === i && s.zoom <= 0); await p.waitForTimeout(80); };
  const spot = async (who) => { const u = await p.evaluate((who) => { const { shift: s } = window.__p.state(), a = s.crew.find((x) => x.who === who), set = window.__p.sets[a.at], v = set.camera.position.clone(); set.place(a.p, v); v.y += 0.7; v.project(set.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, who), r = await rect('big'); return [r.x + r.w * u[0], r.y + r.h * u[1]]; };
  const away = async () => { await until((s) => s.lock <= 0); await tap('third'); await until((s) => s.view === null && s.lock <= 0); };
  const lines = [];
  if (parts.includes('title')) await snap('title');
  const go = await p.locator('#go').boundingBox(); await at(go.x + go.width / 2, go.y + go.height / 2);
  await until((s) => s.mode === 'call', 14000); await p.waitForTimeout(250);
  for (let i = 0; i < 40 && (await read()).mode === 'call'; i++) { const t = (await p.locator('#say').innerText().catch(() => '')).split('\n')[0].replace('톡 하면 넘기기', '').trim(); if (t && !/전화가 온다/.test(t) && !lines.includes(t)) lines.push(t); await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); }
  info.call = lines; ok.call = lines.length === 2; await until((s) => s.mode === 'play');
  await p.evaluate(() => { window.__gaps = []; let last = 0; const f = (t) => { if (last) window.__gaps.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }); await quiet();
  const run = {
    async title() {},
    async overview() {
      await quiet(); await put(1, 'rabbit'); await put(5, 'sheep', 'mop'); await until((s) => s.lock <= 0 && s.view === null); await p.waitForTimeout(300);
      await tap('ear'); let s = await until((q) => q.scan); ok.scan = s.scan.cam === null; await tap('mon', 2); await p.waitForTimeout(900); s = await read(); ok.held = s.want === null && s.view === null && !s.scan.done; await snap('listen-all');
      s = await until((q) => q.scan?.done); ok.rooms = s.scan.hear.map((v) => v.cam).sort().join() === '1,5' && s.scan.hear.every((v) => v.way === 0); ok.cost = Math.abs(s.power - 70) < 1.5; ok.tried = s.tried.ear === 1;
    },
    async close() {
      for (const [who, state] of [['rabbit', 'cross'], ['raccoon', 'back'], ['sheep', 'mop']]) { await quiet(); await put(1, who, state); await zoom(1); await tap('ear'); let s = await until((q) => q.scan); await tap('big'); await tap('lamp', 0, 60); await p.waitForTimeout(100); s = await read(); ok[`shut_${who}`] = s.wrong === 0 && s.kicks === 0 && !s.lamp && !!s.scan; s = await until((q) => q.scan?.done); ok[`who_${who}`] = s.scan.hear.length === 1 && s.scan.hear[0].who === who; ok[`panel_${who}`] = await p.locator('#scope').isVisible(); await snap(`listen-${who}`); await away(); }
      await quiet(); await zoom(1); const was = (await read()).used.scan; await tap('ear'); await until((q) => q.scan); await p.waitForTimeout(500); await tap('ear'); await p.waitForTimeout(80); let s = await read(); ok.cancel = !s.scan && s.power < 98; await p.evaluate(() => { window.__p.state().shift.power = 12; }); await tap('ear'); await p.waitForTimeout(80); s = await read(); ok.poor = !s.scan && s.used.scan === was + 1 && await p.evaluate(() => document.getElementById('listen').classList.contains('lack')); await snap('lack'); await away();
    },
    async prop() {
      const seen = [];
      for (const [cam, id, prop, who, state, want] of [[1, 'hall', 'boxes', 'rabbit', 'cross', 'out'], [1, 'hall', 'bucket', 'sheep', 'mop', 'sneeze'], [5, 'laundry', 'basket', 'raccoon', 'back', 'duck'], [5, 'laundry', 'washer', '', '', undefined]]) {
        await quiet(); if (who) await put(cam, who, state); await zoom(cam); const b = await read(), z = await zone(id, prop); await at(...z); let s = await until((q) => q.nudge); ok[`act_${prop}`] = s.nudge.prop === prop && s.nudge.acts[who] === want; await p.waitForTimeout(prop === 'boxes' ? 350 : 700); if (prop !== 'boxes') await snap(`prop-${prop}`);
        const t0 = Date.now(); await at(...z); await p.waitForTimeout(60); s = await read(); if (prop === 'boxes') { info.again = [+s.nudge.t.toFixed(2), s.kicks - b.kicks, s.wrong - b.wrong]; await snap('prop-boxes'); } ok[`rest_${prop}`] = s.used.prod === b.used.prod + 1 && s.wrong === b.wrong && s.kicks === b.kicks; if (prop !== 'boxes') { await until((q) => !q.rests.length); seen.push(Date.now() - t0); } await until((q) => !q.nudge); await away();
      }
      info.rest = seen; ok.even = Math.max(...seen) - Math.min(...seen) < 220;
    },
    async fallen() {
      const low = async () => { const z = await p.evaluate(async () => (await import(new URL('js/boxes.js', location.href))).BOXES.zone), r = await rect('big'); return [r.x + r.w * (z[0] + z[2]) / 2, r.y + r.h * (z[1] + z[3]) / 2]; }, state = () => p.evaluate(() => window.__p.state().shift.props.boxes), stand = () => p.evaluate(() => { const s = window.__p.state().shift; s.props.boxes = 'up'; s.nudge = null; });
      await quiet(); await stand(); await zoom(1); ok.up = await state() === 'up'; const b = await read(); await at(...await zone('hall', 'boxes')); let s = await until((q) => q.nudge); ok.falls = s.nudge.fell === true && await state() === 'down'; await p.evaluate(() => { window.__p.state().shift.mend = null; }); await p.waitForTimeout(1400); await snap('fallen'); await until((q) => !q.nudge);
      await at(...await low()); s = await until((q) => q.nudge); ok.rattles = !s.nudge.fell && s.used.prod === b.used.prod + 1 && s.wrong === b.wrong; await until((q) => !q.nudge); await away();
      for (let i = 0; i < 10; i++) { await zoom(i % 2 ? 1 : 5); await away(); } ok.stays = await state() === 'down'; await zoom(1); await snap('fallen-later'); const w = await read(); await at(...await zone('hall', 'boxes')); s = await until((q) => q.wrong > w.wrong); ok.oldSpotKicks = true; await until((q) => q.lock <= 0, 9000); await away();
      await p.waitForTimeout(5000); await stand();
    },
    async restack() {
      const S = (f) => p.evaluate(f), box = () => S(() => { const s = window.__p.state().shift, a = s.crew.find((x) => x.who === 'sheep'); return { boxes: s.props.boxes, lift: s.lift && { ...s.lift }, mend: s.mend, sheep: [a.at, a.state], wrong: s.wrong, kicks: s.kicks, prod: s.used.prod, nudge: s.nudge && { fell: !!s.nudge.fell, t: s.nudge.t } }; }), wait = async (fn, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await box(); if (fn(s)) return s; await p.waitForTimeout(12); } throw new Error('box ' + fn + JSON.stringify(await box())); };
      const low = async () => { const z = await p.evaluate(async () => (await import(new URL('js/boxes.js', location.href))).BOXES.zone), r = await rect('big'); return [r.x + r.w * (z[0] + (z[2] - z[0]) * 0.75), r.y + r.h * (z[3] - 0.04)]; }, body = async () => { const u = await p.evaluate(async () => { const { BOXES } = await import(new URL('js/boxes.js', location.href)), set = window.__p.sets[1], v = set.camera.position.clone().set(...BOXES.lift.stand); v.y = 1; v.project(set.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }), r = await rect('big'); return [r.x + r.w * u[0], r.y + r.h * u[1]]; };
      await S(() => { const f = window.__p.sound.stack; window.__k = 0; window.__p.sound.stack = () => { window.__k++; f(); }; });
      for (const lit of [true, false]) {
        const n = lit ? 'lit' : 'dark'; await quiet(); await S(() => { const s = window.__p.state().shift; s.props.boxes = 'up'; s.nudge = s.lift = null; window.__k = 0; }); if (lit) await S(() => { const s = window.__p.state().shift; s.night.splice(0, 99); s.fold = s.night; });
        await zoom(1); await at(...await zone('hall', 'boxes')); await wait((s) => s.nudge?.fell); await p.waitForTimeout(1300); await S(() => { window.__p.state().shift.mend = 0.05; });
        let s = await wait((q) => q.lift); ok[`${n}_after`] = !s.nudge && s.boxes === 'lifting' && s.sheep.join() === '1,mop'; await wait((q) => q.lift?.t > 2.6); await snap(`restack-${n}`);
        const b = await box(); await at(...await low()); s = await wait((q) => q.nudge); ok[`${n}_rattle`] = !s.nudge.fell && s.prod === b.prod && s.wrong === b.wrong && !!s.lift;
        await away(); await zoom(5); await away(); s = await box(); ok[`${n}_away`] = s.boxes === 'lifting' ? s.sheep.join() === '1,mop' : s.boxes === 'up'; await wait((q) => q.boxes === 'up' && !q.lift); await zoom(1); await p.waitForTimeout(700); await snap(`restack-${n}-up`);
        await at(...await zone('hall', 'boxes')); await wait((q) => q.nudge?.fell && q.boxes === 'down'); ok[`${n}_again`] = true; await S(() => { window.__p.state().shift.mend = 0.05; }); s = await wait((q) => q.lift?.t > 2.2, 16000); const w = await box(); await at(...await body()); s = await wait((q) => q.wrong > w.wrong || q.kicks > w.kicks || q.nudge); ok[`${n}_kick`] = s.wrong === w.wrong + 1 && s.boxes === 'down' && !s.lift && !s.nudge; await p.waitForTimeout(500); await snap(`restack-${n}-kicked`); await p.waitForTimeout(5200); if ((await read()).view !== null) await away(); await wait((q) => q.sheep[0] === 0, 9000);
      }
      ok.stackSound = await S(() => window.__k) > 0;
    },
    async aim() {
      const S = (f, a) => p.evaluate(f, a), point = (who) => S(async (who) => { const { BOXES } = await import(new URL('js/boxes.js', location.href)), set = window.__p.sets[1], v = set.camera.position.clone(); if (who === 'sheep') { v.set(...BOXES.lift.stand); v.addScaledVector(v.clone().setFromMatrixColumn(set.camera.matrixWorld, 0), -0.12); } else set.place(window.__p.state().shift.crew.find((a) => a.who === (who === 'edge' ? 'rabbit' : who)).p, v); if (who === 'edge') { v.addScaledVector(v.clone().setFromMatrixColumn(set.camera.matrixWorld, 0), -0.22); v.y -= 0.25; } v.y += 1; v.project(set.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, who), got = {};
      for (const [name, state, target, want] of [['cross', 'cross', 'sheep', 'wrong down'], ['back', 'back', 'sheep', 'wrong down'], ['other', 'cross', 'rabbit', 'kick lifting'], ['edge', 'cross', 'edge', 'kick lifting'], ['edgeUp', 'cross', 'edge', 'kick up'], ['sheepUp', 'cross', 'sheep', 'wrong up']]) {
        await quiet(); await S(() => { const s = window.__p.state().shift; s.props.boxes = 'up'; s.nudge = s.lift = null; s.night.splice(0, 99); s.fold = s.night; s.cams.forEach((c) => { c.dark = 0; }); });
        await zoom(1); await at(...await zone('hall', 'boxes')); await until((q) => q.nudge); await p.waitForTimeout(1300); await S(() => { window.__p.state().shift.mend = 0.05; }); await p.waitForFunction(() => window.__p.state().shift.lift?.t > 1.4, null, { timeout: 9000 });
        await put(1, 'rabbit', state, 3); await S(() => { const s = window.__p.state().shift; s.crew.find((a) => a.who === 'rabbit').dur = 1e9; s.lift.dur = 8; }); if (name.endsWith('Up')) { await S(() => { const s = window.__p.state().shift; s.lift.t = s.lift.dur - 0.02; }); await p.waitForFunction(() => { const s = window.__p.state().shift; return s.props.boxes === 'up' && s.crew.find((a) => a.who === 'sheep').task?.t > 0.65; }, null, { timeout: 5000 }); } await p.waitForTimeout(80); const b = await read(), u = await point(target), r = await rect('big'); await at(r.x + r.w * u[0], r.y + r.h * u[1]);
        const q = await until((q) => q.kicks > b.kicks || q.wrong > b.wrong || q.used.prod > b.used.prod); got[name] = `${q.kicks > b.kicks ? 'kick' : q.wrong > b.wrong ? 'wrong' : 'box'} ${await S(() => window.__p.state().shift.props.boxes)}`; ok[`aim_${name}`] = got[name] === want; await snap(`aim-${name}`); await p.waitForTimeout(3400); if ((await read()).view !== null) await away();
      }
      info.aim = got;
    },
    async guise() {
      const S = (f, a) => p.evaluate(f, a), got = {};
      await quiet(); await S(() => { const s = window.__p.state().shift; s.night.splice(0, 99); s.fold = s.night; });
      await zoom(1); await at(...await zone('hall', 'boxes')); await until((q) => q.nudge); await p.waitForTimeout(1300); await S(() => { window.__p.state().shift.mend = 0.05; }); await p.waitForFunction(() => window.__p.state().shift.lift?.t > 1.4, null, { timeout: 9000 });
      await put(1, 'raccoon', 'cross', 3); await S(() => { const s = window.__p.state().shift; s.lift.dur = 1e6; window.__aim = []; window.__kick = s.kick; s.prod = () => false; s.kick = (a) => { window.__aim.push(`${a ?? 'none'}${[[0, 0], [0.006, 0], [-0.006, 0], [0, 0.008], [0, -0.008]].every(([u, v]) => window.__front(window.__pt[0] + u, window.__pt[1] + v)) ? '' : '-edge'}`); return null; }; });
      await S(async () => {
        const T = await import('three'), set = window.__p.sets[1], ray = new T.Raycaster(), seen = (o) => !o || (o.visible && seen(o.parent)), top = (o) => { while (o.parent && o.parent !== set.scene) o = o.parent; return o; };
        window.__front = (x, y) => { const near = set.scene.children.filter((o) => o.visible && !o.isLight && !window.__was.has(o)); ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), set.camera); if (!ray.intersectObjects(near, true).some((h) => seen(h.object))) return false; const h = ray.intersectObject(set.scene, true).find((h) => seen(h.object)); return !!h && near.includes(top(h.object)); };
      });
      const r0 = await rect('big'); let last = null;
      for (const q of [0.42, 0.58, 0.7, 0.86]) {
        const pin = (guise) => S(([q, guise]) => { clearInterval(window.__pin); const a = window.__p.state().shift.crew.find((x) => x.who === 'raccoon'), f = () => Object.assign(a, { p: q, stage: 0, stops: [{ p: q, hold: 1e9 }], guise, flip: null, dur: 1e9, seen: 0, mask: 0, big: 0, stare: 0, t: 0 }); f(); window.__pin = setInterval(f, 4); }, [q, guise]);
        await pin(false); await p.waitForTimeout(150); await S(() => { window.__was = new Set(window.__p.sets[1].scene.children.filter((o) => o.visible)); }); await pin(true); await p.waitForTimeout(150);
        const pts = await S(() => { const out = []; for (let y = 0.02; y < 1; y += 0.025) for (let x = 0.02; x < 1; x += 0.025) if (window.__front(x, y)) out.push([x, y]); return out;
        }), r = await rect('big');
        await S(() => { window.__aim.length = 0; }); let foul = null; for (const [x, y] of pts) { const k = await S((pt) => { window.__pt = pt; return window.__aim.length; }, [x, y]); await at(r.x + r.w * x, r.y + r.h * y); await p.waitForTimeout(16); if ((await S((k) => window.__aim[k], k)) === 'raccoon') foul = [x, y]; }
        if (foul) last = foul; const n = await S(() => window.__aim.reduce((m, a) => ({ ...m, [a]: (m[a] || 0) + 1 }), {})); got[q] = { pts: pts.length, ...n }; ok[`guise_${q}`] = !n.sheep && n.raccoon > 10; await snap(`guise-${q}`);
      }
      if (last) { const b = await read(); await S(() => { window.__p.state().shift.kick = window.__kick; }); await at(r0.x + r0.w * last[0], r0.y + r0.h * last[1]); const q = await until((q) => q.kicks > b.kicks || q.wrong > b.wrong); got.real = q.kicks > b.kicks ? 'kick' : 'wrong'; } ok.guiseReal = got.real === 'kick';
      info.guise = got;
    },
    async snack() {
      await quiet(); await p.evaluate(() => { const s = window.__p.sound; window.__s = []; for (const k of ['sip', 'bite', 'crumb']) { const f = s[k]; s[k] = (...a) => { window.__s.push([k, performance.now()]); return f(...a); }; } const x = window.__p.state().shift; x.side = x.chair = 1; }); await until((s) => s.view === null && s.lock <= 0); await p.waitForTimeout(500);
      const heard = () => p.evaluate(() => window.__s.splice(0)), desk = async (k) => { const r = await rect(k); await at(r.x + r.w * (k === 'mug' ? 0.15 : 0.5), r.y + r.h / 2); return p.evaluate(() => performance.now()); }, got = {};
      for (const [k, n] of [['mug', 'sip'], ['donut', 'bite']]) { const t = await desk(k); await p.waitForTimeout(1500); const h = await heard(); got[k] = h.map(([x, at]) => [x, Math.round(at - t)]); ok[`${k}_late`] = h.length === 1 && h[0][0] === n && h[0][1] - t > 330 && h[0][1] - t < 620; }
      await desk('donut'); await p.waitForTimeout(140); await tap('mon', 1); await until((s) => s.view === 1 && s.zoom <= 0); ok.cutSilent = (await heard()).length === 0; await away(); await p.waitForTimeout(400);
      for (let i = 0; i < 2; i++) { await desk('donut'); await p.waitForTimeout(1400); } const n = await heard(); ok.bites = n.length === 2 && n.every((x) => x[0] === 'bite'); await desk('donut'); await p.waitForTimeout(700); ok.empty = (await heard()).map((x) => x[0]).join() === 'crumb'; info.snack = got;
    },
    async overlap() {
      await quiet(); await put(1, 'rabbit', 'cross', 0); await zoom(1); const b = await read(); await at(...await zone('hall', 'boxes')); await until((q) => q.nudge?.t > 0.9); await snap('out'); const r = await rect('big'); await at(r.x + r.w * 0.5, r.y + r.h * 0.3); const s = await until((q) => q.kicks > b.kicks || q.wrong > b.wrong); ok.kicked = s.kicks === b.kicks + 1; await p.waitForTimeout(1200); await away();
      const over = await p.evaluate(async () => { const { shift: s } = window.__p.state(); return s.wrong; }); ok.clean = over === b.wrong;
    },
    async sheepbox() {
      const lit = () => p.evaluate(() => { const s = window.__p.state().shift; s.night.splice(0, 99); s.fold = s.night; }), press = async (x, y) => { const b = await read(); await at(x, y); await p.waitForTimeout(500); const q = await read(); return q.used.prod > b.used.prod ? 'box' : q.kicks > b.kicks ? 'kick' : q.wrong > b.wrong ? 'wrong' : ''; };
      const seat = async (who, q, dark, also) => { await quiet(); if (!dark) await lit(); await p.evaluate(() => { const s = window.__p.state().shift; s.rests = {}; s.nudge = null; s.cams.forEach((c) => { c.dark = 0; }); }); await put(1, who, who === 'sheep' ? 'mop' : 'cross', 1, who === 'sheep' ? 99 : 0); await p.evaluate(([who, q]) => { const s = window.__p.state().shift, a = s.crew.find((x) => x.who === who); a.p = q; a.stops = [{ p: q, hold: 1e9 }]; a.stage = 0; }, [who, q]); if (also) { await put(1, also, 'cross', 1, 0); await p.evaluate(([who, q]) => { const s = window.__p.state().shift, a = s.crew.find((x) => x.who === who); a.p = q; a.stops = [{ p: q, hold: 1e9 }]; a.stage = 0; }, [also, q]); } await zoom(1); }, got = {};
      const rest = async () => { await p.waitForTimeout(3400); await away(); };
      for (const who of ['sheep', 'rabbit']) { await seat(who, 0.58); info.lit = !(await read()).gloom[1]; await snap(`box-${who}`); got[who] = await press(...await zone('hall', 'boxes')); await rest(); }
      await seat('sheep', 0.86); got.plain = await press(...await spot('sheep')); await rest();
      await seat('sheep', 0.58, false, 'rabbit'); await snap('box-both'); got.both = await press(...await zone('hall', 'boxes')); await rest();
      await seat('sheep', 0.58, true); info.dark = (await read()).gloom[1]; await snap('box-dark'); got.dark = await press(...await zone('hall', 'boxes')); await rest();
      info.sheepbox = got; ok.boxboth = got.both === 'kick'; ok.boxdark = !!info.dark && got.dark === 'box'; ok.sheepbox = info.lit && got.sheep === 'box' && got.rabbit === 'kick' && got.plain === 'wrong';
    },
    async lamp() {
      await quiet(); await put(1, 'raccoon'); await zoom(1); const r = await rect('lamp'); await send('touchStart', [{ x: r.x + r.w / 2, y: r.y + r.h / 2 }]); let s = await until((q) => q.lamp); ok.lampOnly = !s.scan; await p.waitForTimeout(700); await snap('lamp'); await send('touchEnd', []); s = await until((q) => !q.lamp); ok.lampTried = s.tried.lamp === 1; await at(...await spot('raccoon')); s = await until((q) => q.crew.some((a) => a.state === 'kicked')); ok.lampKick = true; await p.waitForTimeout(1200); await away();
    },
    async hint() {
      const got = []; await p.evaluate(() => { const v = window.__p.state().save; v.tried = {}; v.hinted = {}; });
      for (let i = 0; i < 5; i++) {
        if (i === 3) await p.evaluate(() => { window.__p.state().save.tried = { ear: 1, prop: 1 }; });
        await quiet(); await p.evaluate(() => { window.__p.state().shift.chanced = true; }); await put(2, 'rabbit', 'cross', 1); await p.evaluate(() => { const a = window.__p.state().shift.crew.find((x) => x.who === 'rabbit'); Object.assign(a, { last: true, leaving: true, p: 0.99, seen: 9, mercy: 0, held: 9 }); });
        await until((s) => s.mode === 'out', 9000); await p.waitForTimeout(1100); const el = p.locator('#card .hint'); got.push(await el.count() ? await el.innerText() : ''); const card = await p.locator('#card').boundingBox(), again = await p.locator('#again').boundingBox(); ok[`fit${i}`] = card.x >= 0 && card.x + card.width <= +W && again.y + again.height <= +H; if (!i) await snap('hint'); await at(again.x + again.width / 2, again.y + again.height / 2); await until((s) => s.mode === 'play');
      }
      info.hints = got; ok.allThree = new Set(got.slice(0, 3)).size === 3; ok.oneEach = got.slice(0, 3).every(Boolean) && got.every((x, i) => !i || !x || x !== got[i - 1]); ok.rests = got[3] === '' || got[4] === '' || got[3] !== got[4];
    }
  };
  for (const n of parts.split(',')) await run[n]();
  const f = await p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__gaps.filter((x) => x > 50).length })), bad = Object.keys(ok).filter((k) => !ok[k]), pass = !bad.length && !errs.length;
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, bad.length ? 'BAD ' + bad.join() : `${Object.keys(ok).length} ok`, JSON.stringify(info), JSON.stringify(f), errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, String(e).slice(0, 700)); await browser?.close(); process.exit(1); });
