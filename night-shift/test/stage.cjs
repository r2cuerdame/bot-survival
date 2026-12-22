const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const TEAMS = ['rabbit raccoon giraffe', 'rabbit raccoon giraffe leopard', 'raccoon giraffe leopard chameleon', 'raccoon giraffe leopard chameleon'], STARS = ['', 'leopard', 'chameleon', 'chameleon'], WORDS = ['너구리는', '표범은', '카멜레온은', ''];
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }), kill = setTimeout(async () => { console.log('FAIL timeout'); await browser.close(); process.exit(1); }, 110000);
  const res = [], errs = [], check = (n, ok, more = '') => res.push([n, !!ok, more]);
  const open = async (save, query = '') => {
    const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
    await p.addInitScript((s) => { window.__nightShiftProbe = (x) => { window.__p = x; }; if (s && !localStorage.getItem('nightShiftSlow.save')) localStorage.setItem('nightShiftSlow.save', JSON.stringify(s)); }, save);
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?seed=7${query}`); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(300);
    const crew = () => p.evaluate(() => window.__p.state().shift.crew.map((a) => a.who).filter((w) => w !== 'sheep').join(' '));
    const mode = (m, ms = 9000) => p.waitForFunction((m) => window.__p.state().mode === m, m, { timeout: ms });
    const low = () => p.touchscreen.tap(+W / 2, +H - 40);
    const call = async (name) => { const said = []; await mode('call'); for (let i = 0; i < 60; i++) { const s = await p.evaluate(() => { const q = window.__p.state(); return { mode: q.mode, step: q.call?.step, line: q.call?.lines?.[q.call.i] }; }); if (s.mode !== 'call') break; if (s.line && !said.includes(s.line)) { said.push(s.line); if (out && /표범은|카멜레온은/.test(s.line)) { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(out, `${name}-${W}.png`) }); } } await low(); await p.waitForTimeout(240); } return said.join(' / '); };
    return { c, p, crew, mode, low, call };
  };
  const g = await open(null);
  for (let n = 0; n < 4; n++) {
    if (n) await g.low(); else { check('title 0', await g.crew() === TEAMS[0], await g.crew()); if (out) await g.p.screenshot({ path: path.join(out, `title0-${W}.png`) }); await g.low(); }
    const said = await g.call(`call${n}`); await g.mode('play');
    const s = await g.p.evaluate(() => { const { shift: s } = window.__p.state(); return { first: s.script[0].who, kind: s.script[0].kind, saved: JSON.parse(localStorage.getItem('nightShiftSlow.save')).stage }; });
    check(`shift ${n + 1} crew`, await g.crew() === TEAMS[n], await g.crew()); check(`shift ${n + 1} first out`, !STARS[n] || (s.first === STARS[n] && s.kind === 'real'), s.first); check(`shift ${n + 1} call`, n === 3 ? !/표범|카멜레온/.test(said) : said.includes(WORDS[n]), said);
    await g.p.evaluate(() => { const { shift: s } = window.__p.state(); s.plan = []; s.jobs = []; s.chore = 1e9; s.time = s.R.length - 0.3; });
    await g.call('done'); await g.mode('clear', 15000); await g.p.waitForTimeout(900);
  }
  await g.c.close();
  const old = await open({ caught: 1, kicks: 9, tries: 5, clears: 3, night: 3 }); check('old save with clears starts at 2', await old.crew() === TEAMS[1], await old.crew()); await old.c.close();
  const lost = await open({ caught: 0, kicks: 9, tries: 5, clears: 0, night: 3 }); check('old save without clears starts at 1', await lost.crew() === TEAMS[0], await lost.crew()); await lost.c.close();
  const again = await open({ tries: 3, clears: 2, stage: 2 }); await again.low(); await again.call('x'); await again.mode('play');
  await again.p.evaluate(() => { const { shift: s } = window.__p.state(); s.jobs = []; s.chore = 1e9; s.flee('chameleon'); }); await again.mode('out', 15000); await again.p.waitForTimeout(1200); await again.low(); await again.mode('play'); check('retry keeps the shift', await again.crew() === TEAMS[2], await again.crew()); await again.c.close();
  const bad = res.filter((r) => !r[1]);
  console.log(bad.length || errs.length ? 'FAIL' : 'PASS', W, `${res.length - bad.length}/${res.length}`, JSON.stringify(bad.length ? bad : res.map((r) => r[2])), 'errors', errs.length, errs.slice(0, 3).join(' | '));
  clearTimeout(kill); await browser.close(); srv.close(); process.exit(bad.length || errs.length ? 1 : 0);
})();
