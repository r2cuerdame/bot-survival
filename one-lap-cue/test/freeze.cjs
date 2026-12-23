const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [out, only = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SIZES = [[390, 844], [320, 568]];
const VERS = (process.env.VERS || 'one-lap-grow,one-lap-cue').split(',');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/blank') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<!doctype html><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas id=c></canvas>'); }
    fs.readFile(path.join(root, path.normalize(decodeURIComponent(u))), (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(u)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const rows = [];
  for (const [W, H] of SIZES) for (const ver of VERS) for (const bars of [1, 2, 4]) {
    if (only && !`${W}-${bars}`.includes(only)) continue;
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
    const p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/blank`);
    await p.evaluate(async ({ ver, bars }) => {
      const { createGame, SLOT } = await import(`/${ver}/js/core.js`);
      const { createStage, OFF } = await import(`/${ver}/js/draw.js`);
      const g = createGame();
      g.start(0);
      let t = 0, base = -1, want = new Set(), a = 4321;
      const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
      const stage = createStage(document.getElementById('c'));
      stage.resize();
      stage.look('play');
      const view = { game: g, t: 0, now: 0, dt: 1 / 60, sky: { 1: 0, 2: 1, 4: 2 }[bars], prev: 0, mix: 1, turn: 0.4, party: 0, kick: 0, shake: 0, flash: 0, hurt: -1, smile: 0, auto: undefined };
      const plan = { 1: [0, 2, 5], 2: [0, 3, 6, 10, 13], 4: [0, 3, 6, 11, 17, 22, 27] }[bars];
      let done = new Set(), target = false;
      const step = (draw) => {
        t += 1 / 240;
        const s = g.state;
        if (s.phase === 'run' && s.t0 !== base) {
          base = s.t0; done = new Set();
          target = s.bars === bars;
          want = new Set(target ? plan : Array.from({ length: 5 }, () => Math.floor(r() * s.bars * 8)));
        }
        const k = Math.round(g.phaseAt(t));
        if (s.phase === 'run' && k >= 0 && !done.has(k) && t >= g.slotTime(k) && (g.duty(k) || (!s.plan && k < g.slots() && want.has(k)))) { done.add(k); g.tap(g.slotTime(k)); }
        for (const e of g.advance(t)) if (draw && e.type === 'clear') stage.sink(e.slot, t);
        if (draw) {
          const beat = (((g.phaseAt(t) / 2) % 1) + 1) % 1;
          Object.assign(view, { t, now: t, dt: 1 / 240, kick: Math.pow(1 - beat, 3) });
          stage.render(view);
        }
      };
      while (!(target && g.state.phase === 'run')) step(false);
      window.__f = { to(k) { while (g.phaseAt(t) < k) step(true); return { k: g.phaseAt(t), live: g.state.spikes.size }; }, stage, g, view, OFF,
        mark: (slot, h = 0) => { const q = stage.spot(slot + OFF, h * stage.v.u); return { x: q[0], y: q[1], a: q[2], u: stage.v.u }; } };
      window.__f.to(0.01);
    }, { ver, bars });
    const n = bars * 8;
    const shots = { 1: [['plant', 0.9], ['later', 4.2], ['far', n - 2.2], ['near', n - 1.2], ['tap', n + 0.05], ['over', n + 0.42]],
      2: [['plant', 0.9], ['later', 7], ['far', n - 2.2], ['near', n - 1.2], ['tap', n + 0.05], ['over', n + 0.42]],
      4: [['plant', 0.9], ['later', 12], ['far', n - 2.2], ['near', n - 1.2], ['tap', n + 0.05], ['over', n + 0.42]] }[bars];
    for (const [name, k] of shots) {
      const s = await p.evaluate((k) => window.__f.to(k), k);
      const f = path.join(out, `${W}-${bars}bar-${name}-${ver.replace('one-lap-', '')}.png`);
      await p.screenshot({ path: f });
      rows.push({ W, H, ver, bars, name, ...s, mark: await p.evaluate(() => window.__f.mark(0)) });
    }
    await c.close();
  }
  fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(rows));
  await b.close(); srv.close();
  console.log('FREEZE_DONE', rows.length);
})().catch((e) => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
