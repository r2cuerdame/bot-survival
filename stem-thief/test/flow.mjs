import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || 'shots');
const live = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = live || `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const ORDER = { 1: ['clock', 'musicbox', 'glasses', 'candlestick'], 2: ['musicbox', 'clock', 'candlestick', 'glasses'] };

async function session(w, h, stage) {
  const tag = `${w}_s${stage}`;
  const LOOT = ORDER[stage];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`${m.type()}: ${m.text()}`));
  page.on('requestfailed', (r) => errors.push(`failed ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(base);
  await page.waitForSelector('body.ready').catch((e) => {
    console.log(tag, 'not ready', errors);
    throw e;
  });
  await page.waitForTimeout(1500);
  const shot = (n) => process.env.NOSHOT ? null : page.screenshot({ path: `${out}/${tag}_${n}.png` });
  await shot('1title');
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tapOn = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    await touch('touchStart', b.x + b.width / 2, b.y + b.height / 2);
    await touch('touchEnd');
  };
  const botSource = fs.readFileSync(path.join(root, 'test/bot.mjs'), 'utf8').replace("'../js/core.js'", `'${new URL('js/core.js', base).href}'`);
  await page.evaluate(async (src) => {
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    window.botModule = await import(url);
    window.gaps = [];
    let prev = 0;
    const loop = (t) => {
      if (prev && window.stemThief.mode === 'play') window.gaps.push(t - prev);
      prev = t;
      if (window.bot && window.stemThief.mode === 'play') window.dir = window.bot(window.stemThief.sim);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, botSource);
  const [ox, oy] = [w / 2, h * 0.75];
  const read = () => page.evaluate(() => {
    const s = window.stemThief;
    const m = s.sim;
    return { mode: s.mode, dir: window.dir || { x: 0, y: 0 }, n: m.stolen.length, t: m.time, pull: m.pull.t, noise: m.player.noise, gait: m.player.gait, value: m.value, hall: m.level.music, loud: m.music.loud, box: m.box, ctx: s.sound.ctx?.state, src: Object.values(s.sound.stems).filter((x) => x.source).length, takes: Object.keys(s.sound.takes).length, hears: m.guards.some((g) => g.hears), search: m.guards.some((g) => g.mode === 'search'), heard: m.heardCount, how: m.caughtHow };
  });
  const run = async (order, style, name, limit = 80) => {
    await page.evaluate(([o, s]) => {
      window.bot = window.botModule.makeBot(o, s);
      window.dir = { x: 0, y: 0 };
      window.gaps = [];
    }, [order, style]);
    await touch('touchStart', ox, oy);
    const seen = {};
    const once = async (k, ok) => {
      if (!ok || seen[k] || !name) return;
      seen[k] = 1;
      await shot(`${name}_${k}`);
    };
    let s = await read();
    const t0 = Date.now();
    while (s.mode === 'play' && Date.now() - t0 < limit * 1000) {
      await touch('touchMove', ox + s.dir.x * (s.dir.fast ? 50 : 22), oy + s.dir.y * (s.dir.fast ? 50 : 22));
      await once('a_soft', s.gait === 'walk' && s.t > 1);
      await once('b_fast', s.gait === 'run' && s.noise > 2);
      await once('c_pull', s.pull > 0.6);
      await once('d_one', s.n === 1);
      await once('e_hall', s.hall && s.loud);
      await once('f_hush', s.hall && !s.loud);
      await once('g_two', s.n === 2);
      await once('h_wind', s.box === 'wind');
      await once('i_ring', s.box === 'ring');
      await once('j_heard', s.hears);
      await once('k_search', s.search);
      await once('m_all', s.n === 4 && s.gait === 'run');
      await page.waitForTimeout(12);
      s = await read();
    }
    await touch('touchEnd');
    const gaps = await page.evaluate(() => window.gaps);
    gaps.sort((a, b) => a - b);
    console.log(tag, style, order.join('>'), JSON.stringify({ mode: s.mode, stolen: s.n, value: s.value, t: +s.t.toFixed(1), heard: s.heard, how: s.how, takes: s.takes, ctx: s.ctx, sources: s.src, frames: gaps.length, p50: +gaps[gaps.length >> 1]?.toFixed(1), over50: gaps.filter((g) => g > 50).length, max: +gaps.at(-1)?.toFixed(1) }));
    return s;
  };
  await tapOn(`#stage${stage}`);
  await page.waitForTimeout(300);
  const first = await run(LOOT, 'rush', 'rush', 60);
  await page.waitForTimeout(1500);
  await shot('3caught');
  if (first.mode !== 'caught') {
    console.log('rush was not caught');
    failed += 1;
  }
  let end = first;
  for (let i = 0; i < 4 && end.mode !== 'home'; i += 1) {
    const sel = '#retry';
    const t = Date.now();
    await tapOn(sel);
    await page.waitForFunction(() => window.stemThief.mode === 'play', null, { timeout: 3000 });
    if (!i) console.log(tag, 'retry ms', Date.now() - t);
    end = await run(LOOT.slice(0, i < 3 ? 4 : 1), 'careful', i ? '' : 'play');
    await page.waitForTimeout(1500);
  }
  await shot('4home');
  const sum = await page.evaluate(() => [document.getElementById('count').textContent, String(window.stemThief.sim.value)]);
  if (sum[0] !== sum[1]) failed += 1;
  const picked = await page.evaluate(() => window.stemThief.sim.level.index + 1);
  if (picked !== stage) failed += 1;
  if (end.mode !== 'home') failed += 1;
  await tapOn('#again');
  await page.waitForTimeout(900);
  await tapOn('#menu');
  await page.waitForTimeout(400);
  await shot('5pause');
  await tapOn('#resume');
  await page.waitForTimeout(400);
  const back = await read();
  if (back.mode !== 'play' || back.src !== 3 || back.takes !== 13) failed += 1;
  const over = await page.evaluate(() => {
    const bad = [];
    for (const e of document.querySelectorAll('.sheet *')) {
      const r = e.getBoundingClientRect();
      if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) bad.push(e.id || e.tagName);
    }
    return bad;
  });
  if (over.length) failed += 1;
  if (errors.length) failed += 1;
  console.log(tag, 'errors', errors.length, [...new Set(errors)].slice(0, 6), 'overflow', over);
  await ctx.close();
}

const only = process.argv[4];
for (const [w, h] of [[390, 844], [320, 568]]) if (!only || only === String(w)) for (const stage of [1, 2]) if (!process.argv[5] || process.argv[5] === String(stage)) await session(w, h, stage);
await browser.close();
server.close();
console.log(failed ? `FLOW_FAIL ${failed}` : 'FLOW_PASS');
process.exit(failed ? 1 : 0);
