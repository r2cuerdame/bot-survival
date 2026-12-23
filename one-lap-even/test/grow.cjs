const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [out, only = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const VERS = ['one-lap-cue', 'one-lap-even'];
const STOPS = [['a-before', -0.6], ['b-start', 2], ['c-mid', 5], ['d-end', 8.6], ['e-after', 15.4]];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/blank') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<!doctype html><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas id=c></canvas>'); }
    fs.readFile(path.join(root, path.normalize(decodeURIComponent(u))), (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(u)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const jobs = [[390, 844], [320, 568]].flatMap(([W, H]) => VERS.map((ver) => ({ W, H, ver }))).filter((j) => !only || `${j.W}-${j.ver}`.includes(only));
  const rows = [], tracks = {};
  for (const { W, H, ver } of jobs) {
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
    const p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/blank`);
    await p.evaluate(async (ver) => {
      const { createGame } = await import(`/${ver}/js/core.js`);
      const { createStage, OFF } = await import(`/${ver}/js/draw.js`);
      const g = createGame(), stage = createStage(document.getElementById('c'));
      g.start(0);
      let t = 0, base = -1, want = new Set(), a = 4321, done = new Set(), n = 0;
      const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
      stage.resize(); stage.look('play');
      const view = { game: g, t: 0, now: 0, dt: 1 / 60, sky: 0, prev: 0, mix: 1, turn: 0.4, party: 0, kick: 0, shake: 0, flash: 0, hurt: -1, smile: 0, auto: undefined };
      const F = (window.__f = { g, stage, view, track: [], pass: [], mark: false });
      const shape = () => {
        const v = stage.v, pts = [];
        for (let i = 0; i < 360; i++) {
          const f = (i / 360) * 2 * Math.PI, x = v.pos + (((f - (v.slip || 0)) / (2 * Math.PI)) * v.N), q = v.R + stage.ground(x);
          pts.push([v.cx + Math.sin(f) * q, v.cy - Math.cos(f) * q, q]);
        }
        let mx = 0, my = 0; for (const q of pts) { mx += q[0] / 360; my += q[1] / 360; }
        let uu = 0, vv = 0, uv = 0, uz = 0, vz = 0, zz = 0;
        for (const q of pts) { const u = q[0] - mx, w = q[1] - my, z = u * u + w * w; uu += u * u; vv += w * w; uv += u * w; uz += u * z; vz += w * z; zz += z; }
        const det = uu * vv - uv * uv, cu = (uz * vv - vz * uv) / det / 2, cv = (vz * uu - uz * uv) / det / 2;
        return { cx: v.cx, cy: v.cy, R: v.R, N: v.N, u: v.u, fit: [mx + cu, my + cv, Math.sqrt(cu * cu + cv * cv + zz / 360)], dir: [0, 45, 90, 135, 180, 225, 270, 315].map((d) => pts.slice(0).reduce((s, q, i) => (Math.min(Math.abs(i - d), 360 - Math.abs(i - d)) <= 22 ? s + q[2] / 45 : s), 0)), pts };
      };
      F.shape = shape;
      F.step = (draw) => {
        t += 1 / 240;
        const s = g.state;
        if (s.phase === 'run' && s.t0 !== base) { base = s.t0; done = new Set(); want = new Set(); while (want.size < 5) want.add(Math.floor(r() * s.bars * 8)); }
        const k = Math.round(g.phaseAt(t));
        if (s.phase === 'run' && k >= 0 && !done.has(k) && t >= g.slotTime(k) && (g.duty(k) || (!s.plan && k < g.slots() && want.has(k)))) { done.add(k); g.tap(g.slotTime(k)); }
        for (const e of g.advance(t)) {
          if (e.type === 'clear') { stage.sink(e.slot, t); F.pass.push([+(e.t * 1000).toFixed(1), e.slot, s.bars]); }
          if (e.type === 'drop') { stage.bloomAll(e.heaps, t, e.next - e.t - 0.4); view.sky = e.final ? 3 : { 1: 0, 2: 1, 4: 2 }[e.bars]; }
          if (e.type === 'done') { stage.look('result'); view.sky = 4; }
        }
        if (draw) {
          const q = g.phaseAt(t), beat = (((q / 2) % 1) + 1) % 1;
          view.party += ((s.phase === 'drop' ? 1 : 0) - view.party) * Math.min(1, (1 / 60) * 7);
          Object.assign(view, { t, now: t, dt: 1 / 60, kick: Math.pow(1 - beat, 3), auto: s.phase === 'drop' || s.phase === 'done' ? g.slotTime(Math.floor(q / 4) * 4) : undefined });
          stage.render(view);
          if (s.phase === 'drop' && s.plan.from !== s.bars) { const m = shape(); delete m.pts; F.track.push({ k: q, to: s.bars, ...m }); }
          if (s.phase === 'run') for (const sp of s.spikes.values()) {
            const wait = (((sp.slot - s.s0 - q) % g.slots()) + g.slots()) % g.slots();
            if (wait < 4 && sp.born < q - 1) { const [x, y] = stage.spot(sp.slot + OFF, 0); F.pass.push(['see', +(t * 1000).toFixed(1), sp.slot, s.bars, +x.toFixed(2), +y.toFixed(2), +((Math.atan2(x - stage.v.cx, stage.v.cy - y) * 180) / Math.PI).toFixed(3)]); }
          }
        }
      };
      F.until = (f) => { let i = 0; while (!f() && i < 1e5) F.step(++i % 4 === 0); F.step(true); return g.phaseAt(t); };
    }, ver);
    for (const to of [2, 4]) for (const [name, k] of STOPS) {
      const m = await p.evaluate(({ to, k }) => {
        const F = window.__f, { g } = F;
        F.until(() => { const s = g.state; return k < 0 ? s.phase === 'run' && s.plan && s.plan.bars === to && s.plan.from < to && (F.view.t - s.plan.at) / (30 / 108) >= k : s.phase === 'drop' && s.bars === to && s.plan.from < to && g.phaseAt(F.view.t) >= k; });
        const m = F.shape(); delete m.pts;
        return { ...m, land: g.state.land.join('') };
      }, { to, k });
      rows.push({ W, ver, to, name, ...m });
      await p.screenshot({ path: path.join(out, `${W}-${to}-${name}-${ver}.png`) });
      if (name === 'd-end') {
        await p.evaluate(() => {
          const F = window.__f, x = document.getElementById('c').getContext('2d'), m = F.shape();
          x.save(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.setLineDash([5, 5]);
          x.beginPath(); x.arc(m.cx, m.cy, m.R, 0, 7); x.stroke();
          x.setLineDash([]); x.fillStyle = '#fff'; x.beginPath(); x.arc(m.cx, m.cy, 5, 0, 7); x.fill();
          x.fillStyle = '#ff2020'; x.beginPath(); x.arc(m.fit[0], m.fit[1], 3.5, 0, 7); x.fill();
          x.restore();
        });
        await p.screenshot({ path: path.join(out, `${W}-${to}-f-mark-${ver}.png`) });
      }
    }
    const fin = await p.evaluate(() => { const F = window.__f; F.until(() => F.g.state.phase === 'done'); for (let i = 0; i < 400; i++) F.step(i % 4 === 0); const m = F.shape(); delete m.pts; return { ...m, land: F.g.state.land.join('') }; });
    rows.push({ W, ver, to: 4, name: 'g-result', ...fin });
    await p.screenshot({ path: path.join(out, `${W}-4-g-result-${ver}.png`) });
    tracks[`${W} ${ver}`] = await p.evaluate(() => ({ track: window.__f.track, pass: window.__f.pass }));
    await c.close();
  }
  fs.writeFileSync(path.join(out, 'grow.json'), JSON.stringify({ rows, tracks }));
  const f = (x) => x.toFixed(1);
  console.table(rows.map((r) => ({ 폭: r.W, 판: r.ver.replace('one-lap-', ''), 커짐: r.to, 때: r.name, 중심: `${f(r.cx)}, ${f(r.cy)}`, 반지름: f(r.R), '맞춤 원과 중심 차 px': f(Math.hypot(r.fit[0] - r.cx, r.fit[1] - r.cy)), '차/반지름 %': f((100 * Math.hypot(r.fit[0] - r.cx, r.fit[1] - r.cy)) / r.R), '8방향 (위부터 시계)': r.dir.map((d) => Math.round(d)).join(' ') })));
  for (const [id, { track }] of Object.entries(tracks)) for (const to of [2, 4]) {
    const T0 = track.filter((x) => x.to === to), at = (k) => T0.find((x) => x.k >= k), hold = T0.filter((x) => x.k >= 2.05 && x.k <= 9.9);
    const drift = Math.max(...hold.map((x) => Math.hypot(x.cx - hold[0].cx, x.cy - hold[0].cy)));
    const inc = (p, q) => at(q).dir.map((d, i) => Math.round(d - at(p).dir[i])).join(' ');
    console.log(`${id} →${to}마디  중심 이동(2~10칸) ${f(drift)}px | 방향별 증가 2→5칸: ${inc(2.05, 5)} | 5→8.5칸: ${inc(5, 8.5)} | 멀리 볼 때 가장 먼 땅 ${f(Math.max(...hold.map((x) => Math.max(...x.dir))))}px`);
  }
  for (const W of [390, 320]) {
    const [x, y] = VERS.map((v) => tracks[`${W} ${v}`]?.pass);
    if (!x || !y) continue;
    let far = 0, ang = 0, n = 0, diff = x.length !== y.length ? 1 : 0;
    x.forEach((q, i) => { const w = y[i]; if (!w) return; if (q[0] !== 'see') { if (String(q) !== String(w)) diff++; return; } n++; if (q[1] !== w[1] || q[2] !== w[2]) diff++; far = Math.max(far, Math.hypot(q[4] - w[4], q[5] - w[5])); ang = Math.max(ang, Math.abs(q[6] - w[6])); });
    console.log(`${W} 가시: 넘은 시각·자리 다른 곳 ${diff}, 같은 순간 화면 자리 비교 ${n}번, 가장 큰 차이 ${far.toFixed(2)}px, 각도 ${ang.toFixed(3)}도`);
  }
  await b.close(); srv.close();
  console.log('GROW_DONE');
})().catch((e) => { console.log('FAIL', String(e).slice(0, 600)); process.exit(1); });
