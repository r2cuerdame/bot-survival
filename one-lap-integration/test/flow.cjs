const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const [width = 390, height = 844, live, output] = process.argv.slice(2);
const W = Number(width), H = Number(height);
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const saveKey = 'oneLapIntegration.v1';

async function run() {
  const server = http.createServer(async (req, res) => {
    const route = new URL(req.url, 'http://localhost').pathname;
    const file = path.resolve(root, '.' + (route.endsWith('/') ? route + 'index.html' : route));
    if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  if (!live) await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--disable-background-timer-throttling'] });
  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, locale: 'ko-KR' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => { if (response.status() >= 400) errors.push(response.url() + ' ' + response.status()); });
    await page.addInitScript(() => {
      window.__oneLapIntegrationProbe = (state) => {
        window.gameProbe = state;
        let prev = 0;
        window.gaps = [];
        const loop = (t) => {
          if (prev && ['rec', 'play'].includes(state.mode())) window.gaps.push(t - prev);
          prev = t;
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      };
    });
    const url = live || ('http://127.0.0.1:' + server.address().port + '/one-lap-integration/');
    const wait = (expression, argument) => page.waitForFunction(expression, argument, { timeout: 15000 });
    const tap = (x = W / 2, y = H * 0.6) => page.touchscreen.tap(x, y);
    const zone = async (index) => {
      await wait((i) => Boolean(window.gameProbe?.zones().at(i)), index);
      const at = await page.evaluate((i) => {
        const z = window.gameProbe.zones().at(i);
        return [z.x + z.w / 2, z.y + z.h / 2];
      }, index);
      await tap(...at);
    };
    const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), saveKey);
    const shot = async (name) => {
      if (output) await page.screenshot({ path: path.join(output, name + '-' + W + '.png') });
    };
    const mode = (name) => wait((m) => window.gameProbe?.mode() === m, name);

    await page.goto(url);
    await mode('title');
    await shot('title');
    await tap();
    await mode('play');
    await wait(() => window.gameProbe.audio.context.state === 'running');
    const buildDeadline = Date.now() + 200000;
    let barStart = null, chart = new Set(), last = -1, rng = 99;
    let forcedBuildMiss = false;
    const seenGrowth = new Set();
    const growthBounds = new Map();
    const metrics = { buildTaps: 0, maxBuildLateness: 0, maxTakeLateness: 0 };
    while (Date.now() < buildDeadline) {
      const now = await page.evaluate(() => {
        const p = window.gameProbe, g = p.game, t = p.heard(), k = Math.round(g.phaseAt(t));
        return { mode: p.mode(), phase: g.state.phase, k, t0: g.state.t0, count: g.slots(), bars: g.state.bars,
          due: g.duty(k), until: (g.slotTime(k) - t) * 1000, n: g.state.rounds.length, plan: !!g.state.plan,
          from: g.state.plan?.from, to: g.state.plan?.bars, displaySlots: p.stage.v.N, step: g.phaseAt(p.view.t),
          anchor: p.stage.v.low && [p.stage.v.low.x, p.stage.v.low.y, p.stage.v.u] };
      });
      if (now.mode === 'desk') break;
      if (now.phase === 'drop' && now.to !== now.from) {
        assert.ok(now.anchor, 'low camera stays active during growth');
        assert.ok(Math.abs(now.anchor[0] - W * 0.27) < 0.01 && Math.abs(now.anchor[1] - H * 0.57) < 0.01);
        const progress = (now.displaySlots / 8 - now.from) / (now.to - now.from);
        const moment = now.step >= 1.85 && progress < 0.04 ? 'before' : progress >= 1 && now.step < 10 ? 'after' : progress >= 0.35 && progress <= 0.65 ? 'during' : null;
        const name = 'growth-' + now.from + '-' + now.to + '-' + moment;
        if (moment && !seenGrowth.has(name)) {
          const bounds = await page.evaluate(() => {
            const { v, spot } = window.gameProbe.stage;
            const turns = Array.from({ length: 96 }, (_, i) => i / 96);
            const points = turns.map((turn) => spot(turn * v.N, 0));
            const flat = turns.map((turn) => v.low.at(turn * 2 * Math.PI));
            const edges = (list) => {
              const x = list.map((point) => point[0]), y = list.map((point) => point[1]);
              return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
            };
            return { rim: edges(points), flat: edges(flat) };
          });
          assert.ok(bounds.rim.every((edge, i) => edge >= 8 && edge <= (i % 2 ? H : W) - 8), name + ' whole rim in frame: ' + bounds.rim.join(', '));
          growthBounds.set(name, bounds.flat);
          console.log(name, bounds.rim.map((edge) => edge.toFixed(1)).join(' '));
          seenGrowth.add(name);
          await shot(name);
        }
      }
      if (now.phase !== 'run' || now.k < 0 || now.until > 13) {
        await new Promise((resolve) => setTimeout(resolve, 6));
        continue;
      }
      assert.ok(now.anchor, 'low camera active during chart creation');
      if (now.t0 !== barStart) {
        barStart = now.t0;
        last = -1;
        chart = new Set();
        const perBar = now.bars === 4 ? 2 : now.bars === 2 ? 3 : 7;
        for (let i = 0; i < now.bars; i++) {
          const local = new Set();
          while (local.size < perBar) {
            rng = (rng * 16807) % 2147483647;
            local.add(Math.floor(rng / 2147483647 * 8));
          }
          for (const slot of local) chart.add(i * 8 + slot);
        }
      }
      if (now.k === last) continue;
      last = now.k;
      if (now.due && !forcedBuildMiss) {
        forcedBuildMiss = true;
        await new Promise((resolve) => setTimeout(resolve, 210));
        continue;
      }
      if (now.due || (now.k < now.count && chart.has(now.k) && !now.plan)) {
        metrics.buildTaps++;
        metrics.maxBuildLateness = Math.max(metrics.maxBuildLateness, -now.until);
        await tap();
      }
    }
    await mode('desk');
    assert.equal(seenGrowth.size, 6, 'both growths rendered before, during, and after expansion');
    for (const ring of ['1-2', '2-4']) {
      const stages = ['before', 'during', 'after'].map((moment) => growthBounds.get('growth-' + ring + '-' + moment));
      for (let i = 1; i < stages.length; i++) {
        assert.ok(stages[i].every((edge, side) => side < 2 ? edge < stages[i - 1][side] : edge > stages[i - 1][side]), ring + ' grows toward all four screen edges');
      }
    }
    const initial = (await saved()).desk;
    assert.ok(!initial.take && initial.rings.length >= 3 && metrics.buildTaps > 30);
    assert.deepEqual([...new Set(initial.rings.map((r) => r.bars))], [1, 2, 4]);
    assert.equal((await saved()).shelf, null);
    console.log('created chart via touch', initial.rings.map((r) => r.bars + ':' + r.notes.length).join(' '));
    await shot('draft');
    await zone(1);
    await mode('rec');
    await wait(() => window.gameProbe.take().state.why === 'thorn');
    const missed = await saved();
    assert.equal(missed.shelf, null);
    assert.equal(missed.desk.take, null);
    console.log('miss stayed off shelf');
    await shot('miss');
    await page.waitForTimeout(700);
    await tap();
    await wait(() => window.gameProbe.take().state.phase === 'run');
    const empty = await page.evaluate(() => {
      const t = window.gameProbe.take();
      const first = t.state.map.thorns[0].k;
      return first > 0 ? 0 : t.state.map.thorns.findIndex((sp, i) => sp.k !== i);
    });
    assert.ok(empty >= 0);
    for (let i = 0; i < empty; i++) {
      await wait((k) => window.gameProbe.heard() >= window.gameProbe.take().slotTime(k) - 0.016, i);
      await tap();
    }
    await wait((k) => window.gameProbe.heard() >= window.gameProbe.take().slotTime(k) - 0.016, empty);
    await tap();
    await wait(() => window.gameProbe.take().state.why === 'scratch');
    assert.equal(await page.evaluate(() => window.gameProbe.take().state.scratches), 1);
    assert.equal((await saved()).shelf, null);
    await shot('scratch');
    console.log('first scratch stopped recording');

    await page.waitForTimeout(700);
    await tap();
    await wait(() => window.gameProbe.take().state.phase === 'run');
    const course = await page.evaluate(() => window.gameProbe.take().state.map.thorns.map((s) => s.k));
    await page.evaluate(() => { window.gaps = []; });
    for (const slot of course) {
      const delay = await page.evaluate((k) => new Promise((resolve, reject) => {
        const p = window.gameProbe, t = p.take();
        const check = () => {
          if (t.state.phase === 'dead') return reject(new Error('The take failed at ' + t.state.failK + ' before ' + k));
          const wait = (t.slotTime(k) - p.heard()) * 1000;
          if (wait <= 16) resolve(-wait);
          else setTimeout(check, Math.min(40, Math.max(1, wait - 16)));
        };
        check();
      }), slot);
      metrics.maxTakeLateness = Math.max(metrics.maxTakeLateness, delay);
      await tap();
    }
    await mode('pass');
    const after = await saved();
    assert.equal(after.shelf, null, 'a clean take requires a finished cover and registration');
    assert.equal(await page.evaluate(() => window.gameProbe.take().state.scratches), 0);
    assert.ok(after.desk.take.length >= course.length);
    const gaps = await page.evaluate(() => [...window.gaps].sort((a, b) => a - b));
    console.log('clean take', course.length, 'notes; frame gaps', { p95: gaps[Math.floor(gaps.length * 0.95)], over34: gaps.filter((ms) => ms > 34).length, max: gaps.at(-1) });
    await shot('pass');
    await page.waitForTimeout(650);
    await zone(1);
    const editor = page.locator('#record-panel');
    await editor.waitFor({ state: 'visible' });
    const done = editor.locator('.done');
    assert.equal(await done.isEnabled(), false);
    await editor.locator('[data-word="moonlight"]').tap();
    await editor.locator('[data-slot="border"] .place').tap();
    assert.equal(await done.isEnabled(), false);
    await editor.locator('[data-word="rabbit"]').tap();
    await editor.locator('[data-slot="center"] .place').tap();
    assert.equal(await done.isEnabled(), true);
    if (W === 390) {
      await editor.locator('[data-word="hill"]').tap();
      await editor.locator('[data-slot="background"] .place').tap();
    }
    const title = W === 390 ? '달빛 토끼 동산' : '달빛 토끼';
    await shot('cover-editor');
    await done.tap();
    assert.equal(await editor.locator('.record-title').textContent(), title);
    assert.equal((await saved()).shelf, null);
    await editor.locator('.register').tap();
    assert.equal((await saved()).shelf.title, title);
    assert.equal((await saved()).desk, null);
    await shot('registered');
    console.log('registered', title);

    await page.reload();
    await mode('title');
    await zone(-1);
    await editor.waitFor({ state: 'visible' });
    assert.equal(await editor.locator('.record-title').textContent(), title);
    await shot('reopened');
    await editor.locator('.listen-record').tap();
    await mode('listen');
    await tap();
    await mode('record');
    assert.equal(await editor.locator('.record-title').textContent(), title);
    await editor.locator('.close-record').tap();
    await mode('title');

    await page.evaluate((key) => {
      const stored = JSON.parse(localStorage.getItem(key));
      stored.shelf.take.splice(2, 1);
      localStorage.setItem(key, JSON.stringify(stored));
    }, saveKey);
    await page.reload();
    await mode('title');
    assert.equal(await page.evaluate(() => window.gameProbe.keep().shelf), null);
    assert.deepEqual(errors, []);
    console.log('FLOW_PASS', W, H, metrics);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
