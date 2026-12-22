import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { STAGES } from '../js/stages.js';
import { PLANS } from './bots.mjs';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || 'shots');
const live = process.argv[3];
const quiet = !!process.env.NOSHOT;
const part = +process.env.PART || 0;
const width = +process.env.WIDTH || 0;
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const f = path.join(root, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  return fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = live || `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const now = () => performance.now();

async function session(w, h) {
  const tag = `${w}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`${m.type()}: ${m.text()}`));
  page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(base);
  await page.waitForSelector('body.ready');
  const cdp = await ctx.newCDPSession(page);
  const touch = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const press = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    assert(b.width >= 44 && b.height >= 44, `${sel} is ${b.width}x${b.height}`);
    assert(b.x >= 0 && b.x + b.width <= w && b.y + b.height <= h, `${sel} outside`);
    await touch(b.x + b.width / 2, b.y + b.height / 2);
  };
  const shot = (n) => (quiet ? null : page.screenshot({ path: `${out}/${tag}_${n}.png` }));
  const fits = async (where) => {
    const bad = await page.evaluate(() => {
      const els = [...document.querySelectorAll('h1,h2,p,button,#label')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter((e) => e.textContent.trim() && getComputedStyle(e.closest('section') || e).opacity > 0.5);
      const box = els.map((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        const q = e.tagName === 'BUTTON' ? e.getBoundingClientRect() : r.getBoundingClientRect();
        const trim = /^H/.test(e.tagName) ? q.height * 0.14 : 0;
        return [e.id || e.tagName, { left: q.left, right: q.right, width: q.width, top: q.top + trim, bottom: q.bottom - trim }];
      }).filter(([, r]) => r.width);
      const res = box.filter(([, r]) => r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight).map(([n, r]) => `${n} outside ${JSON.stringify(r)}`);
      box.forEach(([a, p], i) => box.slice(i + 1).forEach(([b, q]) => {
        if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) res.push(`${a} over ${b}`);
      }));
      return res;
    });
    if (bad.length) console.log(tag, where, 'LAYOUT', bad);
    return bad.length;
  };
  let layout = 0;
  await page.waitForTimeout(1200);
  await shot('0title');
  layout += await fits('title');

  const sync = async () => {
    let best = [1e9, 0];
    for (let i = 0; i < 7; i += 1) {
      const a = now();
      const p = await page.evaluate(() => performance.now());
      const b = now();
      if (b - a < best[0]) best = [b - a, (a + b) / 2 - p];
    }
    return best[1];
  };
  const run = async (stage, plan, name, shots = {}) => {
    const shift = await sync();
    await page.waitForFunction(() => window.roundSong.mode === 'play' && window.roundSong.clock.offset !== null);
    await page.evaluate(() => { window.roundSong.frames.length = 0; });
    await page.waitForTimeout(400);
    const taps = plan.slice();
    const queue = [...taps.map((b) => ({ b })), ...Object.entries(shots).map(([n, b]) => ({ b, n }))].sort((a, b) => a.b - b.b);
    let state;
    const read = () => page.evaluate(() => {
      const g = window.roundSong;
      return { mode: g.mode, zero: g.zero, off: g.clock.offset, t: g.t, ctx: g.sound.ctx.state };
    });
    for (const q of queue) {
      state = await read();
      if (state.mode !== 'play') break;
      const at = (state.zero + (q.b * 60) / stage.bpm - state.off) * 1000 + shift;
      while (at - now() > 60) {
        await new Promise((r) => setTimeout(r, Math.min(100, at - now() - 40)));
        state = await read();
        if (state.mode !== 'play') break;
      }
      if (state.mode !== 'play') break;
      while (at - now() > 1.5) await new Promise((r) => setImmediate(r));
      if (q.n) await shot(`${name}_${q.n}`);
      else await touch(w * 0.5, h * 0.6);
    }
    await page.waitForFunction(() => window.roundSong.mode !== 'play', null, { timeout: 60000 });
    const res = await page.evaluate((goal) => {
      const g = window.roundSong;
      const f = g.frames.slice().sort((a, b) => a - b);
      const log = g.sound.log;
      const me = log.filter((x) => x.who === 'me');
      const echo = log.filter((x) => x.who === 'echo');
      const bar = 240 / g.stage.bpm;
      const err = goal.map((c) => Math.min(...g.run.jumps.map((j) => Math.abs(j - c)))).slice(0, g.run.jumps.length);
      return {
        mode: g.mode,
        fail: g.run.fail && `${g.run.fail.item.lane}/${g.run.fail.item.kind}@${g.run.fail.t.toFixed(2)}`,
        taps: g.run.jumps.length,
        tapErrMs: +((Math.max(...err) * 60000) / g.stage.bpm).toFixed(1),
        echoSame: g.stage.echo ? echo.length === me.length && echo.every((e, i) => e.midi === me[i].midi) : echo.length === 0,
        echoDelayMs: echo.length ? +(1000 * Math.max(...echo.map((e, i) => Math.abs(e.at - g.zero - (g.run.jumps[i] * 60) / g.stage.bpm - bar)))).toFixed(3) : null,
        lateSoundMs: +(1000 * Math.max(...me.map((e, i) => e.at - g.zero - (g.run.jumps[i] * 60) / g.stage.bpm))).toFixed(1),
        frames: f.length,
        p50: +f[f.length >> 1].toFixed(1),
        p99: +f[Math.floor(f.length * 0.99)].toFixed(1),
        max: +f.at(-1).toFixed(1),
        over34: f.filter((x) => x > 34).length,
        over50: f.filter((x) => x > 50).length,
      };
    }, plan);
    await page.waitForTimeout(500);
    await shot(`${name}_end`);
    layout += await fits(name);
    console.log(tag, name, JSON.stringify(res));
    return res;
  };
  const retry = async () => {
    const a = now();
    await touch(w * 0.5, h * 0.5);
    await page.waitForFunction(() => window.roundSong.mode === 'play');
    return Math.round(now() - a);
  };

  let r;
  if (part < 2) {
    await press('#picks button:nth-child(1)');
    r = await run(STAGES[0], [], 's1_none', { count: -2.8 });
    assert.equal(r.fail.split('@')[0], 'me/log');
    console.log(tag, 'retry accepted in', await retry(), 'ms');
    r = await run(STAGES[0], PLANS.both(STAGES[0]), 's1_both', { jump: 4.4, mid: 13.6 });
    assert.equal(r.mode, 'clear');
  }
  for (const i of [1, 2]) {
    const s = STAGES[i];
    if (part && part !== s.id) continue;
    await press(part ? `#picks button:nth-child(${s.id})` : '#next');
    r = await run(s, PLANS.ignoresShadow(s), `s${s.id}_ignore`, i === 1 ? { rule: -1.7, echo: 4.4, doom: 9.8 } : { rule: -1.7, spike: 5.1 });
    assert.equal(r.mode, 'fail');
    assert.equal(r.fail.split('/')[0], 'echo');
    await retry();
    r = await run(s, PLANS.both(s), `s${s.id}_both`, i === 1 ? { a: 8.45, b: 29.7, c: 33.6 } : { a: 9.2, b: 17.4, c: 35.3 });
    assert.equal(r.mode, 'clear');
    assert(r.echoSame && r.echoDelayMs < 0.01);
  }
  await press('#again');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await page.evaluate(() => window.roundSong.mode), 'paused');
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);
  await retry();
  const moved = await page.evaluate(async () => {
    const a = window.roundSong.t;
    await new Promise((r) => setTimeout(r, 700));
    return window.roundSong.t - a;
  });
  assert(moved > 0.8, `clock stopped after coming back: ${moved}`);
  await press('#home');
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#picks .done').length), part ? 1 : 3);
  await page.waitForTimeout(2500);
  assert.equal(await page.evaluate(() => window.roundSong.run.fail), null);
  await shot('9title');
  assert.equal(layout, 0, 'layout problems');
  assert.deepEqual(errors, []);
  console.log(tag, 'PASS, console errors 0');
  await ctx.close();
}

let bad = 0;
for (const [w, h] of [[390, 844], [320, 568]].filter(([x]) => !width || x === width)) {
  await session(w, h).catch((e) => {
    bad += 1;
    console.log(w, 'FAIL', e.stack.split('\n').slice(0, 4).join(' | '));
  });
}
await browser.close();
server.close();
console.log(bad ? 'FLOW_FAIL' : 'FLOW_PASS', base);
process.exit(bad ? 1 : 0);
