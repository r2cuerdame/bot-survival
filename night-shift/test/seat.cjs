const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'map', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..'), MOUSE = +W > 700;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, KEY = 'nightShiftSlow.save';
const CASES = [[4, 'n1', ''], [5, 'n2', ''], [6, 'n3', ''], [9, 'go', '&stage=all']];
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 85000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const at = async (x, y) => { if (MOUSE) { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); } else { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); } };
  const open = async (chip, query = '', told = { sit: 1, wide: 1, phone: 1, power: 1, screen: 1 }) => {
    await c?.close(); c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: MOUSE ? 1 : 2, hasTouch: !MOUSE, isMobile: !MOUSE, locale: 'ko-KR' }); p = await c.newPage(); cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript(([k, v]) => { window.__nightShiftProbe = (x) => { window.__p = x; }; if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify({ told })]);
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?seed=7&qa=1${query}`); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(300);
    const b = await p.locator(`#qa span[data-n="${chip}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await p.waitForFunction(() => window.__p.state().mode === 'play');
    await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; window.__did = []; for (const k of ['look', 'sit', 'act', 'kick', 'back', 'grab', 'grip']) { const f = s[k]; s[k] = (...a) => { const r = f(...a); if (k === 'grip' ? a[0] : r) window.__did.push(k === 'look' ? `look${a[0]}` : k); return r; }; } const t = window.__p.office.touch; window.__p.office.touch = (w, x) => { window.__did.push(w); return t(w, x); }; });
  };
  const did = () => p.evaluate(() => window.__did.splice(0).join());
  const seat = async (side) => { await p.evaluate((side) => { const s = window.__p.state().shift; s.side = s.chair = side; }, side); await p.waitForTimeout(250); };
  const spots = () => p.evaluate(() => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, b = window.__p.office.sitter(), px = (x, y) => [f.left + x * k, f.top + y * k]; return { k, b, base: l.base, head: px(b.x, b.y - 0.25 * b.u), body: px(b.x - 0.3 * b.u * Math.sign(b.x - l.W / 2), b.y + 1.3 * b.u), seat: px(l.W - b.x, b.y + 1.5 * b.u), low: px(b.x, Math.min(l.H - 6, b.y + 2.6 * b.u)), phone: px(l.phone.x + l.phone.w / 2, l.phone.y + l.phone.h / 2), big: px(l.big.x + l.big.w / 2, l.big.y + l.big.h / 2), wide: px(l.wide.x + l.wide.w / 2, l.wide.y + l.wide.h / 2), mon: l.mon.map((m) => px(m.x + m.w / 2, m.y + 12)) }; });
  const idle = () => p.waitForFunction(() => window.__p.state().shift.still(), null, { timeout: 5000 });
  const home = async () => { await p.evaluate(() => { const s = window.__p.state().shift; s.lock = 0; s.leaving = false; if (s.view !== null) { s.zoomLeft = 0; s.back(); } }); await idle(); await p.waitForTimeout(60); await did(); };
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const sweep = (step) => p.evaluate((step) => {
    const { office, renderer, state, layout } = window.__p, s = state().shift, box = document.getElementById('frame'), f = box.getBoundingClientRect(), keep = {}, l = layout();
    for (const k of ['look', 'sit', 'act', 'kick', 'back', 'grab', 'grip']) { keep[k] = s[k]; s[k] = (i) => { window.__did.push(k === 'look' ? `look${i}` : k); return false; }; }
    const flip = office.map.toggle; office.map.toggle = () => { window.__did.push('map'); };
    const hidden = []; office.scene.traverse((o) => { if (o.isMesh || o.isSprite) { let q = o; while (q && q !== office.guard.root) q = q.parent; if (!q) { hidden.push([o, o.visible]); o.layers.disableAll(); } } });
    const lit = [], back = office.scene.background; office.scene.background = null; const Basic = Object.getPrototypeOf(renderer).constructor; void Basic;
    renderer.setClearColor(0x00ff00, 1); renderer.render(office.scene, office.camera); const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    office.scene.background = back; renderer.setClearColor(0, 1); hidden.forEach(([o]) => o.layers.enable(0)); void lit;
    const cols = Math.floor(f.width / step), rows = Math.floor(f.height / step), map = [], man = []; let multi = 0; window.__did.length = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const cx = (x + 0.5) * step, cy = (y + 0.5) * step;
      box.dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true, bubbles: true, cancelable: true, clientX: f.left + cx, clientY: f.top + cy, pointerType: 'touch' }));
      const got = window.__did.splice(0); if (got.length > 1) multi++; map.push(got[0] || '');
      const i = ((h - 1 - Math.floor(cy / f.height * h)) * w + Math.floor(cx / f.width * w)) * 4; man.push(!(buf[i] < 12 && buf[i + 1] > 243 && buf[i + 2] < 12));
    }
    office.map.toggle = flip; Object.assign(s, keep); return { cols, rows, map, man, multi, base: l.base * f.width / l.W };
  }, step);
  const square = (g, name) => { const { cols, rows, map } = g, d = new Int32Array(cols * rows); let best = 0; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * cols + x; if (map[i] !== name) continue; d[i] = x && y ? 1 + Math.min(d[i - 1], d[i - cols], d[i - cols - 1]) : 1; best = Math.max(best, d[i]); } return best * 4; };
  const paint = async (g, n) => { if (!out) return; const shot = (await p.screenshot()).toString('base64'); const png = await p.evaluate(async ([g, shot]) => { const im = new Image(); im.src = 'data:image/png;base64,' + shot; await im.decode(); const f = document.getElementById('frame').getBoundingClientRect(), k = im.width / innerWidth, c = document.createElement('canvas'); c.width = f.width; c.height = f.height; const x = c.getContext('2d'); x.drawImage(im, f.left * k, f.top * k, f.width * k, f.height * k, 0, 0, f.width, f.height); const tint = { sit: '255,190,60', act: '255,60,60', mug: '255,255,255', donut: '255,120,200', phone: '200,60,255' }; g.map.forEach((v, i) => { if (!v) return; x.fillStyle = `rgba(${tint[v] || (+v.slice(4) % 2 ? '70,160,255' : '60,220,160')},.42)`; x.fillRect((i % g.cols) * 4, Math.floor(i / g.cols) * 4, 4, 4); }); return c.toDataURL('image/png').split(',')[1]; }, [g, shot]); fs.writeFileSync(path.join(out, `map-${n}-${W}.png`), Buffer.from(png, 'base64')); };
  const run = {
    async map() {
      info.map = {}; info.narrow = [];
      for (const [count, chip, query] of CASES) {
        await open(chip, query);
        const seen = {};
        for (const side of [-1, 1]) for (const ring of [false, true]) {
          await seat(side); await p.evaluate((ring) => { const s = window.__p.state().shift; s.job = ring ? { kind: 'phone', step: 'ring', t: 0 } : null; }, ring); await p.waitForTimeout(120);
          const g = await sweep(4), tag = `${count}${side < 0 ? 'L' : 'R'}${ring ? 'ring' : ''}`, bodyAt = g.man.map((m, i) => (m ? g.map[i] : null)).filter((v) => v !== null);
          const above = g.map.filter((v, i) => v === 'sit' && !g.man[i] && Math.floor(i / g.cols) * 4 < g.base - 4).length, wrong = g.man.filter((m, i) => m && g.map[i].startsWith('look')).length;
          const phoneTop = !ring || !bodyAt.length || square(g, 'act') >= 44; const mons = Array.from({ length: count }, (_, i) => square(g, `look${i}`)); if (!ring) { seen[side] = mons; mons.forEach((v, i) => v < 44 && info.narrow.push(`${tag}:${i + 1}=${v}`)); }
          info.map[tag] = [`body ${Math.round(100 * bodyAt.filter((v) => v === 'sit' || v === 'act').length / bodyAt.length)}%`, `man>mon ${wrong}`, `air ${above}`, `mon>= ${Math.min(...mons)}`, `sit ${square(g, 'sit')}`]; ok[tag] = !g.multi && phoneTop && square(g, 'sit') >= 44 && wrong <= bodyAt.length * 0.02 && g.map.includes('sit');
          await paint(g, tag);
        }
        ok[`reach${count}`] = seen[-1].every((v, i) => Math.max(v, seen[1][i]) >= 44);
      }
    },
    async tap() {
      const log = (info.tap = {}); 
      for (const [count, chip, query] of CASES) {
        await open(chip, query); await p.waitForTimeout(200); const bad = [];
        for (const side of [-1, 1]) {
          for (const kind of ['head', 'body', 'low', 'seat']) { await seat(side); await home(); await at(...(await spots())[kind]); await p.waitForTimeout(40); const d = await did(), s = await p.evaluate(() => window.__p.state().shift.side); if (d !== 'sit' || s !== -side) bad.push(`${side}${kind}:${d}`); await p.evaluate(() => { const s = window.__p.state().shift; s.chair = s.side; }); }
          await seat(side); const q = await spots();
          for (let i = 0; i < count; i++) { await home(); await at(...q.mon[i]); await p.waitForTimeout(40); const d = await did(), s = await p.evaluate(() => window.__p.state().shift.side); if (d !== `look${i}` || s !== side) bad.push(`${side}mon${i + 1}:${d}`); await p.evaluate(() => { const s = window.__p.state().shift; s.want = null; s.wait = 0; }); }
        }
        log[count] = bad.join(' ') || 'all'; ok[`tap${count}`] = !bad.length;
      }
    },
    async edge() {
      await open('n1'); const bad = [];
      for (const side of [-1, 1]) {
        await seat(side); const lines = await p.evaluate(() => { const { office, layout } = window.__p, l = layout(), b = office.sitter(), k = document.getElementById('frame').getBoundingClientRect().width / l.W, left = document.getElementById('frame').getBoundingClientRect().left, m = l.mon[b.x < l.W / 2 ? 2 : 3], y = b.y - 0.3 * b.u; return [[b.x - 0.37 * b.u, y, -1], [b.x + 0.37 * b.u, y, 1]].filter(([x]) => x > m.x + 4 && x < m.x + m.w - 4).map(([x, y, s]) => [left + x * k, y * k, s, l.mon.indexOf(m)]); });
        for (const [x, y, s, i] of lines) for (const d of [-2, 2]) { await seat(side); await home(); await at(x + d, y); await p.waitForTimeout(40); const got = await did(), want = d * s > 0 ? `look${i}` : 'sit'; if (got !== want) bad.push(`${side}:${d * s}:${got}`); await p.evaluate(() => { const s = window.__p.state().shift; s.want = null; s.chair = s.side; }); }
        info[`edges${side}`] = lines.length;
      }
      info.edge = bad.join(' ') || 'all'; ok.edge = !bad.length;
    },
    async busy() {
      await open('n1'); const moves = () => p.evaluate(() => { const { shift: s } = window.__p.state(); return [s.moves, s.view, s.want, s.side]; });
      await seat(-1); await home(); let q = await spots(); await at(...q.head); for (let i = 0; i < 8; i++) { await at(...q.mon[i % 4]); await at(...q.seat); await p.waitForTimeout(25); } let d = await did(); ok.mashMoving = d === 'sit'; await idle(); await p.waitForTimeout(200); ok.noQueue = (await did()) === '' && (await moves())[2] === null;
      await seat(-1); await home(); q = await spots(); await at(...q.mon[1]); await at(...q.mon[0]); await at(...q.head); await at(...q.seat); d = await did(); ok.mashOpening = d === 'look1'; await p.waitForFunction(() => { const s = window.__p.state().shift; return s.view === 1 && s.zoomLeft <= 0; }); ok.openStays = (await moves())[3] === -1;
      await p.waitForTimeout(100); await snap('zoom'); await did(); for (const k of ['head', 'seat']) await at(...q[k]); d = await did(); ok.zoomNoSit = !d.includes('sit') && !d.includes('look'); info.zoomed = d; await home();
      await seat(-1); await home(); q = await spots(); await at(...q.head); await at(...q.head); ok.double = (await did()) === 'sit'; await idle(); await did(); await at(...(await spots()).head); ok.again = (await did()) === 'sit'; await idle();
      if (!MOUSE) { await seat(-1); await home(); q = await spots(); await touch('touchStart', [q.head, q.mon[1]]); await touch('touchEnd', []); d = await did(); ok.twoFingers = d === 'sit'; await idle(); await seat(-1); await home(); await touch('touchStart', [q.mon[1]]); await touch('touchStart', [q.mon[1], q.head]); await touch('touchEnd', []); d = await did(); ok.twoFingersLate = d === 'look1'; info.two = d; await p.evaluate(() => { window.__p.state().shift.want = null; }); }
      if (MOUSE) { await seat(-1); await home(); q = await spots(); await p.mouse.move(...q.head); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' }); ok.rightButton = (await did()) === ''; }
    },
    async events() {
      await open('n3'); let q;
      for (const side of [-1, 1]) {
        await seat(side); await home(); await p.evaluate(() => { window.__p.state().shift.start('phone'); }); await p.waitForTimeout(2300); ok[`noAuto${side}`] = (await p.evaluate(() => window.__p.state().shift.side)) === side; await snap(`ring${side < 0 ? 'L' : 'R'}`);
        q = await spots(); await did(); await at(...q.head); ok[`ringSit${side}`] = (await did()) === 'sit'; await idle(); await seat(side); await home(); await at(...q.phone); ok[`ringAnswer${side}`] = (await did()) === 'act'; await p.waitForTimeout(500); await at(...q.head); await at(...q.seat); ok[`talkNoSit${side}`] = (await did()) === ''; await p.waitForFunction(() => !window.__p.state().shift.job, null, { timeout: 12000 }); await idle(); ok[`cameBack${side}`] = (await p.evaluate(() => window.__p.state().shift.side)) === side;
      }
      await home(); await p.evaluate(() => { window.__p.state().shift.start('power'); }); await p.waitForTimeout(300); q = await spots(); await did(); await at(...q.head); ok.powerAway = (await did()) === 'act'; await p.waitForFunction(() => window.__p.state().shift.job?.step === 'at'); await at(...q.head); d = await did(); ok.powerLever = d === 'grip';
      await p.evaluate(() => { const s = window.__p.state().shift; s.job = null; s.lit = 99; }); await p.waitForTimeout(1800); await home();
      for (const side of [-1, 1]) { await seat(side); await home(); await p.evaluate(() => { const s = window.__p.state().shift, i = s.side < 0 ? 4 : 5; s.job = { kind: 'screen', screen: i, cam: s.screens[i].place, knocks: 0, t: 0 }; }); q = await spots(); await at(...q.head); ok[`brokenSit${side}`] = (await did()) === 'sit'; await idle(); await seat(side); await home(); await at(...q.mon[side < 0 ? 4 : 5]); ok[`brokenLook${side}`] = (await did()) === `look${side < 0 ? 4 : 5}`; await p.evaluate(() => { const s = window.__p.state().shift; s.want = null; s.job = null; }); }
      await home(); await p.evaluate(() => { const s = window.__p.state().shift; s.flee('rabbit'); }); await p.waitForTimeout(250); q = await spots(); await did(); await at(...q.head); await at(...q.seat); d = await did(); ok.chance = !d.includes('sit') && !d.includes('look'); info.chance = d;
    },
    async covered() {
      await open('n1'); await p.evaluate(() => { window.__g = []; let l = 0; const go = (t) => { if (l) window.__g.push(t - l); l = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
      for (const [side, i] of [[-1, 2], [1, 3]]) { await seat(side); await home(); await at(...(await spots()).mon[i]); await did(); for (const [n, t] of [['a', 500], ['b', 450], ['c', 250], ['d', 250], ['e', 500]]) { await p.waitForTimeout(t); await snap(`cover${side < 0 ? 'L' : 'R'}-${n}`); } await home(); await p.waitForTimeout(900); }
      ok.covered = true; if (!out) { info.frames = await p.evaluate(() => ({ max: +Math.max(...window.__g).toFixed(1), over50: window.__g.filter((x) => x > 50).length })); ok.covered = !info.frames.over50; }
    },
    async tip() {
      await open('n1', '', {}); await p.waitForTimeout(1500); const text = async () => ((await p.locator('#tip').isVisible()) ? p.locator('#tip').innerText() : ''); ok.tip = (await text()) === '의자를 톡 하면 자리를 옮겨요'; info.tip = await p.locator('#tip').boundingBox(); await snap('tip'); await home(); await at(...(await spots()).head); await p.waitForTimeout(150); ok.tipGone = (await text()) === ''; await idle(); await p.waitForTimeout(500); ok.tipOnce = (await text()) === '' && (await p.evaluate(() => window.__p.state().save.told.sit)) === 1;
    },
    async hover() {
      if (!MOUSE) { await open('n1'); await home(); await at(...(await spots()).mon[0]); ok.noHover = await p.locator('#aim').isHidden(); return; }
      await open('n3'); await seat(1); await home(); const q = await spots(), look = async () => [await p.evaluate(() => document.getElementById('frame').style.cursor), await p.locator('#aim').isVisible()].join();
      for (const [k, xy] of [['body', q.head], ['seat', q.seat], ['mon', q.mon[0]], ['cover', q.mon[5]]]) { await p.mouse.move(...xy); await p.waitForTimeout(120); info[k] = await look(); ok[`hover${k}`] = info[k] === 'pointer,true'; await snap(`hover-${k}`); }
      await p.mouse.move(q.mon[0][0], 6); await p.waitForTimeout(120); ok.hoverNone = (await look()) === ',false'; await p.mouse.move(...q.head); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150); ok.hoverMoving = (await look()) === ',false'; await idle(); await p.waitForTimeout(100); info.after = await look();
      await did(); await at(...(await spots()).mon[0]); await p.waitForFunction(() => window.__p.state().shift.view === 0 && window.__p.state().shift.zoomLeft <= 0); await p.mouse.move(...q.wide); await p.waitForTimeout(100); ok.hoverWide = (await look()) === 'pointer,false';
    }
  };
  let d;
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, Object.entries(ok).filter((x) => !x[1]).map((x) => x[0]).join() || `${Object.keys(ok).length} ok`, JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });
