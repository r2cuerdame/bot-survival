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
const WIND = files['musicbox_wind.wav'].seconds;
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function check(stage, vibrate, swap) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
  await page.addInitScript((on) => {
    window.buzzes = [];
    if (on) Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (p) => window.buzzes.push(p) });
    else delete Navigator.prototype.vibrate;
  }, vibrate);
  if (swap) {
    await page.route('**/items.json', (r) => {
      const changed = structuredClone(files);
      changed['musicbox_wind.wav'].seconds = swap;
      r.fulfill({ json: { files: changed } });
    });
  }
  await page.goto(url);
  await page.waitForSelector('body.ready');
  await page.tap(`#stage${stage}`);
  await page.waitForFunction(() => Object.keys(window.stemThief.sound.takes).length === 13 && window.stemThief.sound.anchor);
  const r = await page.evaluate(async () => {
    const { sim, sound } = window.stemThief;
    for (const g of sim.guards) Object.assign(g, { mode: 'asleep', x: 1.5, z: 1.5, ear: -999 });
    window.buzzes.length = 0;
    const log = [];
    const play = sound.item.bind(sound);
    sound.item = (kind, action, ...more) => {
      const t = play(kind, action, ...more);
      const a = sound.anchor;
      log.push({ kind, action, when: t.when, music: a && a.at + t.when - a.when, lead: t.when - sound.ctx.currentTime });
      return t;
    };
    const drawn = [];
    const { arc } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.arc = function draw(...a) {
      if (this.lineWidth === 5 && a[2] > 15) drawn.push(sim.box);
      return arc.apply(this, a);
    };
    sim.stolen = ['musicbox', 'clock'];
    sim.boxFrom = sim.time - 4;
    const box = [];
    let was = 'rest';
    const end = performance.now() + 9000;
    let frames = 0;
    while (performance.now() < end) {
      await new Promise((next) => requestAnimationFrame(next));
      if (sim.box === 'wind') frames += 1;
      if (sim.box !== was) box.push([sim.box, sim.time]);
      was = sim.box;
    }
    const volumes = [];
    for (const g of [0.3, 1, 3, 9]) {
      sim.radiusFor = () => g;
      await new Promise((next) => setTimeout(next, 700));
      volumes.push([sim.player.noise, sound.mine.gain.value]);
    }
    return { log, box, buzzes: window.buzzes.slice(), warned: drawn.filter((d) => d === 'wind').length, frames, volumes };
  });
  await ctx.close();
  const ticks = r.log.filter((e) => e.kind === 'clock');
  const gaps = ticks.slice(1).map((t, i) => t.when - ticks[i].when);
  const every = stage === 2 ? (60 / 134) * files['clock_tick.wav'].beats : files['clock_tick.wav'].intervalSeconds;
  const off = stage === 2 ? ticks.map((t) => Math.abs(t.music / every - Math.round(t.music / every)) * every * 1000) : gaps.map((g) => Math.abs(g - every) * 1000);
  const wind = r.log.find((e) => e.action === 'wind');
  const ring = r.log.find((e) => e.action === 'ring');
  const at = Object.fromEntries(r.box);
  const want = swap || WIND;
  const flat = r.buzzes.filter(Array.isArray);
  const out = {
    stage, vibrate, wind: want, ticks: ticks.length, turns: ticks.every((t, i) => !i || t.action !== ticks[i - 1].action), worstTickMs: +Math.max(...off).toFixed(2),
    rule: +(at.ring - at.wind).toFixed(3), sound: +(ring.when - wind.when).toFixed(3), warnedFrames: `${r.warned}/${r.frames}`, patterns: flat.length, clockBuzz: r.buzzes.length > flat.length + 1, volumes: r.volumes.map((v) => v.map((x) => +x.toFixed(2))), errors,
  };
  const ok = ticks.length >= 7 && out.turns && Math.max(...off) < (stage === 2 ? 1 : 25) && Math.abs(at.ring - at.wind - want) < 0.03 && Math.abs(ring.when - wind.when - want) < 0.03
    && r.warned >= r.frames - 2 && r.frames > 20 && r.volumes.every((v, i) => !i || v[1] > r.volumes[i - 1][1]) && !errors.length
    && (vibrate ? JSON.stringify(flat[0]) === JSON.stringify([...files['musicbox_wind.wav'].vibrate, ...files['musicbox_ring.wav'].vibrate]) && flat.length === 1 : !r.buzzes.length);
  console.log(ok ? 'ok  ' : 'FAIL', JSON.stringify(out));
  return ok;
}

const all = await Promise.all([check(1, true), check(2, true), check(1, false), check(2, false, 2.2)]);
await browser.close();
server.close();
console.log(all.every(Boolean) ? 'SYNC_PASS' : 'SYNC_FAIL');
process.exit(all.every(Boolean) ? 0 : 1);
