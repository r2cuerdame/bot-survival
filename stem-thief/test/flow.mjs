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
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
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
const launch = () => chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;

async function session(w, h, stage) {
  const tag = `${w}_s${stage}`;
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`${m.type()}: ${m.text()}`));
  page.on('requestfailed', (r) => errors.push(`failed ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(stage === 1 ? base : `${base}?qa=1`);
  await page.waitForSelector('body.ready').catch((e) => {
    console.log(tag, 'not ready', errors);
    throw e;
  });
  await page.waitForTimeout(1500);
  const shot = (n) => process.env.NOSHOT ? null : page.screenshot({ path: `${out}/${tag}_${n}.png` });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tapOn = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    await touch('touchStart', b.x + b.width / 2, b.y + b.height / 2);
    await touch('touchEnd');
  };
  if (stage === 1) {
    const locked = await page.locator('#stages button:disabled').count();
    if (locked !== 2) {
      failed += 1;
      console.log(tag, 'locked stages', locked);
    }
  }
  await tapOn(`#stages button:nth-child(${stage})`);
  await page.waitForTimeout(900);
  await shot('1title');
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
    const { sim, mode, sound } = window.stemThief;
    return { mode, stage: sim.stage + 1, dir: window.dir || { x: 0, y: 0 }, n: sim.items.filter((i) => i.taken).length, main: sim.open(), t: sim.time, loud: sim.cover.loud, horn: sim.until > 0, shut: sim.horns.some((h) => h.state === 'on' && h.shut), dead: sim.horns.filter((h) => h.state === 'dead').length, tempo: sim.tempo, pull: sim.pull.t, noise: sim.player.noise, ctx: sound.ctx?.state, src: Object.values(sound.stems).filter((x) => x.source).length, search: sim.guards.some((g) => g.mode === 'search'), heard: sim.heardCount, weight: sim.weight };
  });
  const run = async (order, style, name, limit = 90) => {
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
      await touch('touchMove', ox + s.dir.x * 40, oy + s.dir.y * 40);
      await once('a_loud', s.t > 1.6 && s.loud && !s.horn);
      await once('b_quiet', s.t > 3 && s.loud === false);
      await once('c_horn', s.horn && !s.shut);
      await once('d_shut', s.shut);
      await once('e_heavy', s.weight >= 2 && !s.horn);
      await once('f_main', s.main && s.loud);
      await once('g_noise', s.noise > 0.5);
      await page.waitForTimeout(12);
      s = await read();
    }
    await touch('touchEnd');
    const gaps = await page.evaluate(() => window.gaps);
    gaps.sort((a, b) => a - b);
    console.log(tag, style, order.join('>'), JSON.stringify({ mode: s.mode, took: s.n, main: s.main, gramophones: s.dead, tempo: +s.tempo.toFixed(2), t: +s.t.toFixed(1), heard: s.heard, ctx: s.ctx, sources: s.src, frames: gaps.length, p50: +gaps[gaps.length >> 1]?.toFixed(1), over50: gaps.filter((g) => g > 50).length, max: +gaps.at(-1)?.toFixed(1) }));
    return s;
  };
  await tapOn('#start');
  await page.waitForTimeout(300);
  const order = [['G0', 'a', 'T'], ['G0', 'b', 'T'], ['G0', 'T']][stage - 1];
  const first = await run(['T'], 'rush', 'rush', 60);
  await page.waitForTimeout(1500);
  await shot('3caught');
  if (first.mode !== 'caught') {
    failed += 1;
    console.log(tag, 'rush was not caught');
  }
  let end = first;
  for (let i = 0; i < 6 && end.mode === 'caught'; i += 1) {
    const t = Date.now();
    await tapOn('#retry');
    await page.waitForFunction(() => window.stemThief.mode === 'play', null, { timeout: 3000 });
    if (!i) console.log(tag, 'retry ms', Date.now() - t);
    end = await run(order, 'careful', `play${i}`);
    await page.waitForTimeout(1500);
  }
  await shot('4home');
  if (end.mode !== 'home') failed += 1;
  else if (stage < 3) {
    await tapOn('#next');
    await page.waitForTimeout(700);
    const s = await read();
    if (s.stage !== stage + 1 || s.mode !== 'play') {
      failed += 1;
      console.log(tag, 'next stage failed', s.stage, s.mode);
    }
    await tapOn('#menu');
    await page.waitForTimeout(400);
    await tapOn('#leave');
    await page.waitForTimeout(500);
    await tapOn('#start');
    await page.waitForTimeout(500);
  } else if (await page.locator('#next').isVisible()) failed += 1;
  if (stage === 3) await tapOn('#again');
  await page.waitForTimeout(900);
  await tapOn('#menu');
  await page.waitForTimeout(400);
  await shot('5pause');
  await tapOn('#resume');
  await page.waitForTimeout(400);
  const back = await read();
  if (back.mode !== 'play' || back.src !== 3) failed += 1;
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
  await browser.close();
}

const [size, level] = [process.argv[4], process.argv[5]];
const jobs = [];
for (const [w, h] of [[390, 844], [320, 568]]) for (const stage of [1, 2, 3]) if ((!size || size === String(w)) && (!level || level === String(stage))) jobs.push(session(w, h, stage));
await Promise.all(jobs);
server.close();
console.log(failed ? `FLOW_FAIL ${failed}` : 'FLOW_PASS');
process.exit(failed ? 1 : 0);
