import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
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
const url = process.argv[2] || `http://localhost:${server.address().port}/`;
const { files } = JSON.parse(fs.readFileSync(path.join(root, 'audio/items/items.json'), 'utf8'));
const BOX = [...files['musicbox_wind.wav'].vibrate, ...files['musicbox_ring.wav'].vibrate];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function check(stage, how) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
  await page.addInitScript(() => {
    window.buzzes = [];
    window.sources = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (p) => window.buzzes.push({ at: performance.now(), p }) });
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function begin(when = 0, skip = 0, ...more) {
      const from = Math.max(when, this.context.currentTime);
      if (this.buffer) window.sources.push({ node: this, buffer: this.buffer, from, to: from + this.buffer.duration - skip });
      return start.call(this, when, skip, ...more);
    };
    AudioBufferSourceNode.prototype.stop = function end(when = 0) {
      const s = window.sources.find((x) => x.node === this);
      if (s) s.to = Math.min(s.to, Math.max(when, this.context.currentTime));
      return stop.call(this, when);
    };
    window.live = () => {
      const { takes, ctx: audio } = window.stemThief.sound;
      const names = new Map(Object.entries(takes).map(([k, b]) => [b, k]));
      return window.sources.filter((s) => names.has(s.buffer) && s.to > Math.max(s.from, audio.currentTime + 0.01)).map((s) => names.get(s.buffer));
    };
    window.wait = (ms) => new Promise((r) => setTimeout(r, ms));
    window.phase = async (want) => {
      while (window.stemThief.sim.box !== want) await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => requestAnimationFrame(r));
    };
    window.steps = (gait) => {
      const { sim, sound } = window.stemThief;
      const n = window.buzzes.length;
      for (let i = 0; i < 6; i += 1) sound.step(gait, sim, false);
      return window.buzzes.slice(n).map((b) => b.p);
    };
  });
  await page.goto(url);
  await page.waitForSelector('body.ready');
  await page.tap(`#stage${stage}`);
  await page.waitForFunction(() => Object.keys(window.stemThief.sound.takes).length === 13 && window.stemThief.sound.anchor);
  const before = await page.evaluate(async () => {
    const { sim, sound } = window.stemThief;
    for (const g of sim.guards) Object.assign(g, { mode: 'asleep', x: 1.5, z: 1.5, ear: -999 });
    const an = sound.ctx.createAnalyser();
    an.fftSize = 2048;
    sound.mine.connect(an);
    sound.warning.connect(an);
    window.level = () => {
      const b = new Float32Array(2048);
      an.getFloatTimeDomainData(b);
      return 10 * Math.log10(b.reduce((s, v) => s + v * v, 0) / b.length + 1e-12);
    };
    sim.stolen = ['candlestick', 'glasses', 'clock', 'musicbox'];
    sim.boxFrom = sim.time - 5;
    window.buzzes.length = 0;
    const walk = window.steps('walk');
    const run = window.steps('run');
    window.buzzes.length = 0;
    await window.phase('wind');
    await window.wait(300);
    const during = [...window.steps('run'), ...window.steps('walk')];
    const box = window.buzzes.map((b) => b.p);
    await window.wait(200);
    return { walk, run, during, box, live: window.live(), db: window.level() };
  });
  let after;
  if (how === 'play') {
    after = await page.evaluate(async () => {
      await window.phase('ring');
      await window.wait(500);
      const ring = [...window.steps('run'), ...window.steps('walk')];
      await window.phase('rest');
      await window.wait(100);
      return { ring, buzzes: window.buzzes.map((b) => b.p), live: window.live().filter((n) => n.startsWith('musicbox')) };
    });
  } else {
    if (how === 'pause' || how === 'restart') await page.tap('#menu');
    if (how === 'restart') await page.tap('#restart');
    if (how === 'caught') await page.evaluate(() => window.stemThief.sim.catch(window.stemThief.sim.guards[0], 'sound'));
    if (how === 'escape') await page.evaluate(() => Object.assign(window.stemThief.sim.player, { x: window.stemThief.sim.level.exit.x, z: window.stemThief.sim.level.exit.z }));
    await page.waitForFunction((h) => (h === 'pause' ? document.getElementById('pause').classList.contains('on') : h === 'restart' ? !window.stemThief.sim.stolen.length : window.stemThief.mode === (h === 'caught' ? 'caught' : 'home')), how);
    after = await page.evaluate(async (h) => {
      const n = window.sources.length;
      await window.wait(700);
      const live = window.live();
      const db = window.level();
      await window.wait(2300);
      const fresh = window.sources.slice(n).filter((s) => Object.values(window.stemThief.sound.takes).includes(s.buffer)).length;
      const cancel = window.buzzes.findIndex((b) => b.p === 0);
      return { live, db, fresh, cancel, buzzes: window.buzzes.map((b) => b.p), tail: window.buzzes.slice(cancel).map((b) => b.p), how: h };
    }, how);
    if (how === 'pause') {
      await page.evaluate(() => (window.buzzes.length = 0));
      await page.tap('#resume');
      after.resumed = await page.evaluate(async () => {
        await window.wait(200);
        const { sim } = window.stemThief;
        return { buzzes: window.buzzes.map((b) => b.p), live: window.live().filter((n) => n.startsWith('musicbox')), left: sim.boxLeft() };
      });
    }
  }
  await ctx.close();
  const everything = [...before.walk, ...before.run, ...before.box, ...after.buzzes, ...(after.resumed?.buzzes || [])];
  const bad = [];
  const need = (ok, name) => ok || bad.push(name);
  const glass = files['glasses_run_1.wav'].vibrate;
  need(!before.walk.length, 'walk vibrates');
  need(before.run.length === 12 && before.run.filter((p) => same(p, [12])).length === 6 && before.run.filter((p) => same(p, glass)).length === 6, 'run vibration');
  need(!before.during.length, 'step vibration over the wind');
  need(before.box.length === 1 && same(before.box[0], BOX), 'music box vibration is not one call');
  need(before.live.includes('musicbox_wind') && before.live.includes('musicbox_ring'), 'wind and ring are not booked together');
  need(everything.every((p) => p !== null && p !== undefined && !(Array.isArray(p) && !p.length)), 'null or empty vibration');
  need(!errors.length, 'errors');
  if (how === 'play') {
    need(!after.ring.length, 'step vibration over the ring');
    need(after.buzzes.filter(Array.isArray).length === 1, 'second music box vibration');
    need(!after.live.length, 'music box still sounding');
  } else {
    need(!after.live.length, 'sound left');
    need(!after.fresh, 'new item sound');
    need(after.db < -80, 'item bus not silent');
    need(after.cancel > 0, 'vibration not cancelled');
    need(!after.tail.some((p) => same(p, BOX)), 'music box vibration came back');
  }
  if (after.resumed) {
    const r = after.resumed.buzzes.filter((p) => Array.isArray(p));
    const sum = r[0]?.reduce((a, b) => a + b, 0);
    after.resumed.sum = sum;
    need(r.length === 1 && Math.abs(sum - after.resumed.left * 1000 - 200 - 900) < 120, 'resume vibration');
    need(after.resumed.live.length === 2, 'resume sound');
  }
  const calls = everything.length;
  console.log(bad.length ? 'FAIL' : 'ok  ', JSON.stringify({ stage, how, bad, calls, boxCalls: before.box.length, runBuzz: before.run.length, walkBuzz: before.walk.length, dbDuring: +before.db.toFixed(1), dbAfter: after.db === undefined ? undefined : +after.db.toFixed(1), live: after.live, tail: after.tail, resumed: after.resumed, errors }));
  return !bad.length;
}

const jobs = [1, 2].flatMap((s) => ['play', 'pause', 'restart', 'caught', 'escape'].map((h) => [s, h]));
const all = [];
while (jobs.length) all.push(...await Promise.all(jobs.splice(0, 3).map(([s, h]) => check(s, h))));
await browser.close();
server.close();
console.log(all.every(Boolean) ? 'LEFTOVER_PASS' : 'LEFTOVER_FAIL');
process.exit(all.every(Boolean) ? 0 : 1);
