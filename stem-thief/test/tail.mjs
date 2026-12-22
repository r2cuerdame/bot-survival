import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const live = process.argv[2]?.startsWith('http') ? process.argv[2] : null;
const seconds = +(process.argv[3] || 60);
const audio = process.argv[4] || path.join(root, 'js/audio.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
  const f = name === '/js/audio.js' ? audio : path.join(root, name);
  if (!fs.existsSync(f)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = live || `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.rows = []; }
  process(inputs) {
    const row = [currentFrame];
    for (const i of [0, 1]) {
      const d = inputs[i][0];
      let peak = 0; let jump = 0;
      if (d) for (let k = 0; k < d.length; k += 1) {
        peak = Math.max(peak, Math.abs(d[k]));
        jump = Math.max(jump, Math.abs(d[k] - (k ? d[k - 1] : this['p' + i] || 0)));
      }
      this['p' + i] = d ? d[d.length - 1] : 0;
      row.push(peak, jump);
    }
    this.rows.push(row);
    if (this.rows.length === 64) { this.port.postMessage(this.rows); this.rows = []; }
    return true;
  }
});`;

async function walk(bag, kind) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForSelector('body.ready');
  await page.tap('#start');
  await page.waitForFunction(() => Object.keys(window.stemThief.sound.takes).length === 9 && Object.keys(window.stemThief.sound.buffers).length === 3);
  const data = await page.evaluate(async ([src, items, how, sec]) => {
    const { sim, sound } = window.stemThief;
    const core = await import(new URL('js/core.js', location.href).href);
    const ac = sound.ctx;
    await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    const tap = new AudioWorkletNode(ac, 'tap', { numberOfInputs: 2, channelCount: 1, channelCountMode: 'explicit' });
    const carry = ac.createGain();
    const grab = ac.createGain();
    for (const [i, bus] of [carry, grab].entries()) {
      bus.connect(sound.sfx);
      bus.connect(tap, 0, i);
    }
    tap.connect(ac.destination);
    const rows = [];
    tap.port.onmessage = (e) => rows.push(...e.data);
    let grabbing = false;
    const plays = [];
    const { take, grab: grabItem, mix } = sound;
    sound.take = function wrapped(name, level, delay = 0) {
      const sfx = this.sfx;
      this.sfx = grabbing ? grab : carry;
      take.call(this, name, level, delay);
      this.sfx = sfx;
      plays.push([ac.currentTime + delay, grabbing ? 'grab' : 'carry', name, this.takes[name].duration]);
    };
    sound.grab = function wrapped(item) {
      grabbing = true;
      const r = grabItem.call(this, item);
      grabbing = false;
      return r;
    };
    const flips = [];
    let was = null;
    sound.mix = function wrapped(loud, mode) {
      const on = loud && mode !== 'caught';
      if (on !== was) flips.push([ac.currentTime, on, mode]);
      was = on;
      mix.call(this, loud, mode);
    };
    let going = true;
    const spot = core.SPOTS.parrot;
    const place = () => {
      sim.stolen = items.slice();
      sim.pull = { item: null, t: 0 };
      if (how === 'grab') Object.assign(sim.player, { x: spot.fx, z: spot.fz });
    };
    const hold = () => {
      for (const g of sim.guards) Object.assign(g, { mode: 'asleep', x: 1.5, z: 1.5, ear: 0, eye: 0 });
      if (going) requestAnimationFrame(hold);
    };
    place();
    hold();
    const again = how === 'grab' ? setInterval(() => sim.stolen.length > items.length && place(), 2310) : 0;
    if (how !== 'grab') window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
    await new Promise((r) => setTimeout(r, sec * 1000));
    clearInterval(again);
    if (how === 'caught') {
      for (let i = 0; i < 400 && !(plays.length && ac.currentTime - plays.at(-1)[0] < 0.05); i += 1) await new Promise((r) => setTimeout(r, 5));
      sim.state = 'caught';
      sim.emit('caught', { guard: 0 });
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (how === 'pause') {
      for (let i = 0; i < 400 && !(plays.length && ac.currentTime - plays.at(-1)[0] < 0.05); i += 1) await new Promise((r) => setTimeout(r, 5));
      flips.push([ac.currentTime, false, 'pause']);
      document.getElementById('menu').click();
      await new Promise((r) => setTimeout(r, 1500));
    }
    going = false;
    await new Promise((r) => setTimeout(r, 300));
    return { rate: ac.sampleRate, rows, plays, flips, lag: sound.lag(), end: window.stemThief.mode };
  }, [TAP, bag, kind, kind === 'walk' || kind === 'grab' ? seconds : 3]);
  await ctx.close();
  return { bag, kind, ...data };
}

function read(r) {
  const time = r.rows.map((x) => x[0] / r.rate);
  const peak = Math.max(...r.rows.map((x) => x[1])) || 1e-9;
  const jump = Math.max(...r.rows.map((x) => x[2]));
  const floor = 0.01 * peak;
  const tails = [];
  let late = 0;
  let edge = 0;
  r.flips.forEach(([t, on, mode], i) => {
    if (on || !time.length || t < time[0]) return;
    const next = r.flips.slice(i + 1).find((f) => f[1])?.[0] ?? Infinity;
    if (time.at(-1) < Math.min(next, t + 0.6)) return;
    let last = t;
    r.rows.forEach((x, k) => {
      if (time[k] < t || time[k] >= next) return;
      if (x[1] > floor) last = time[k] + 128 / r.rate;
      if (time[k] < t + 0.12) edge = Math.max(edge, x[2]);
    });
    tails.push(+((last - t) * 1000).toFixed(0));
    late += r.plays.filter((p) => p[1] === 'carry' && p[0] > t + 0.001 && p[0] < next).length;
  });
  const cut = r.plays.filter((p) => p[1] === 'grab').map(([t, , , len]) => {
    const own = r.rows.filter((_, k) => time[k] >= t && time[k] < t + len + 0.05);
    const top = Math.max(...own.map((x) => x[3]));
    let last = t;
    r.rows.forEach((x, k) => {
      if (time[k] >= t && time[k] < t + len + 0.05 && x[3] > 0.01 * top) last = time[k];
    });
    return { len, heard: last - t, done: time.at(-1) > t + len + 0.05, hush: r.flips.some((f) => !f[1] && f[0] > t && f[0] < t + len) };
  }).filter((g) => g.done);
  return { tails, late, jump, edge, cut };
}

const jobs = [[['parrot'], 'walk'], [['clock', 'glasses', 'parrot'], 'walk'], [['glasses'], 'walk'], [['clock'], 'walk'], [[], 'grab'], [['parrot'], 'pause'], [['parrot'], 'caught']];
let bad = 0;
for (const r of await Promise.all(jobs.map(([bag, kind]) => walk(bag, kind)))) {
  const { tails, late, jump, edge, cut } = read(r);
  const line = { bag: r.bag.join('+') || '-', kind: r.kind, end: r.end, lagMs: Math.round(r.lag * 1000), plays: r.plays.length };
  if (r.kind === 'grab') {
    const short = Math.min(...cut.map((c) => c.heard / c.len));
    Object.assign(line, { whole: cut.length, acrossHush: cut.filter((c) => c.hush).length, shortest: +short.toFixed(2) });
    if (!cut.length || !(short > 0.5)) bad += 1;
  } else {
    const long = tails.filter((t) => t > 60);
    Object.assign(line, { stops: tails.length, over60ms: long.length, maxMs: Math.max(...tails), startedInHush: late, jump: +jump.toFixed(3), jumpAtStop: +edge.toFixed(3), long });
    if (!tails.length || long.length || late || edge > jump) bad += 1;
  }
  console.log(JSON.stringify(line));
}
await browser.close();
server.close();
console.log(bad ? `TAIL_FAIL ${bad}` : 'TAIL_PASS');
process.exit(bad ? 1 : 0);
