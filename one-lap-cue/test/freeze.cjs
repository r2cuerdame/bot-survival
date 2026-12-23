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
  const jobs = SIZES.flatMap(([W, H]) => VERS.flatMap((ver) => [1, 2, 4].map((bars) => ({ W, H, ver, bars })))).filter((j) => !only || `${j.W}-${j.bars}`.includes(only));
  const work = async ({ W, H, ver, bars }) => {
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
        for (const e of g.advance(t)) if (e.type === 'clear') stage.sink(e.slot, t);
        if (draw) {
          const beat = (((g.phaseAt(t) / 2) % 1) + 1) % 1;
          Object.assign(view, { t, now: t, dt: 1 / 60, kick: Math.pow(1 - beat, 3) });
          stage.render(view);
        }
      };
      while (!(target && g.state.phase === 'run')) step(false);
      window.__f = { to(k) { let n = 0; while (g.phaseAt(t) < k) step(++n % 4 === 0); step(true); return { k: g.phaseAt(t), live: g.state.spikes.size }; }, stage, g, view, OFF,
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
      const px = !['near', 'later'].includes(name) ? null : await p.evaluate((name) => {
        const { g, view, stage, OFF } = window.__f, G = g.state, n = g.slots(), k = g.phaseAt(view.t);
        const all = [...G.spikes.values()], c = document.getElementById('c'), x = c.getContext('2d');
        const pos = (sp) => (((sp.slot - G.s0 - k) % n) + n) % n;
        const sp = name === 'near' ? all.sort((a, b) => pos(a) - pos(b))[0] : all.sort((a, b) => pos(b) - pos(a))[0];
        view.dt = 0;
        const grab = () => { stage.render(view); return x.getImageData(0, 0, c.width, c.height).data; };
        const a = grab();
        G.spikes.delete(sp.slot);
        const b = grab();
        G.spikes.set(sp.slot, sp);
        const [mx, my] = stage.spot(sp.slot + OFF, 14 * stage.v.u), R = 46 * stage.v.u;
        const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        const lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
        let area = 0, la = 0, lb = 0, x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
        const core = [], back = [];
        for (let j = Math.max(0, (my - R) * 2 | 0); j < Math.min(c.height, (my + R) * 2); j++) for (let q = Math.max(0, (mx - R) * 2 | 0); q < Math.min(c.width, (mx + R) * 2); q++) {
          const i = (j * c.width + q) * 4;
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 45) continue;
          area++; core.push(lum(a, i)); back.push(lum(b, i));
          x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, j); y1 = Math.max(y1, j);
        }
        const med = (v) => v.sort((p, q) => p - q)[v.length >> 1];
        return { slot: sp.slot, born: sp.born, wait: +pos(sp).toFixed(2), area: Math.round(area / 4), w: (x1 - x0 + 1) / 2, h: (y1 - y0 + 1) / 2, lum: +med(core).toFixed(3), back: +med(back).toFixed(3) };
      }, name);
      rows.push({ W, H, ver, bars, name, px, ...s, mark: await p.evaluate(() => window.__f.mark(0)) });
    }
    await c.close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await work(jobs.shift()); }));
  fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(rows));
  const cr = (a, b) => ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(1);
  for (const near of rows.filter((r) => r.name === 'near').sort((a, b) => b.W - a.W || a.bars - b.bars || (a.ver < b.ver ? 1 : -1))) {
    const calm = rows.find((r) => r.name === 'later' && r.W === near.W && r.bars === near.bars && r.ver === near.ver).px;
    console.log(`${near.W} ${near.bars}bar ${near.ver} coming ${near.px.w}x${near.px.h}px area ${near.px.area} lum ${near.px.lum} | planted ${calm.w}x${calm.h}px area ${calm.area} lum ${calm.lum} | coming:planted ${cr(near.px.lum, calm.lum)} coming:behind ${cr(near.px.lum, near.px.back)} area x${(near.px.area / calm.area).toFixed(2)}`);
  }
  await b.close(); srv.close();
  console.log('FREEZE_DONE', rows.length);
})().catch((e) => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
