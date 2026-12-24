import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(process.argv[2] || new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const load = (f) => import(pathToFileURL(path.join(root, 'one-lap-cut/js', f)).href);
const { createListen } = await load('record/listen.js');
const { createMusic } = await load('music.js');
const { SLOT } = await load('core.js');
const { LEAD } = await load('record/course.js');
const seed = JSON.parse(fs.readFileSync(path.join(root, 'one-lap-cut/test/course.json'), 'utf8'));

function rig() {
  let now = 10;
  const sources = [], levels = [];
  const param = (owner) => ({ value: 1, cancelScheduledValues() {}, setValueAtTime(v, t) { this.value = v; owner.shared && levels.push(t); }, linearRampToValueAtTime(v, t) { if (v === 0) owner.zero = t; } });
  const context = {
    get currentTime() { return now; },
    createGain() { const g = { shared: gains++ < 2, connect: (d) => d }; g.gain = param(g); return g; },
    createBufferSource() { const s = { playbackRate: {}, connect: (g) => ((s.g = g), g), start: (t) => { s.from = t; }, stop: (t) => { s.to = t; } }; sources.push(s); return s; },
  };
  let gains = 0;
  const audio = { context, now: () => now, latency: () => 0, bus: () => ({}) };
  const music = createMusic(audio, new Proxy({}, { get: () => ({}) }));
  const seen = [];
  const stage = { clearParts() {}, sink() {}, burst() {}, look() {}, render: (v) => seen.push({ k: v.game.phaseAt(v.t), t: v.t }) };
  const listener = createListen({ stage, audio, music, heard: () => now });
  const run = (sec) => { for (const end = now + sec; now < end - 1e-9; ) { now += 0.01; listener.frame(now); } };
  return { listener, music, sources, levels, seen, run, wait: (s) => (now += s), get now() { return now; } };
}

const first = (list) => Math.min(...list.map((s) => s.from));
const last = (list) => Math.max(...list.map((s) => s.to ?? Infinity));
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text}: ${a} vs ${b}`);

{
  const g = rig(), at = g.now;
  g.listener.start(seed, at);
  near(g.listener.probe().t0, at + 0.12 + LEAD * SLOT, 'first listen t0');
  g.run(1.5);
  near(first(g.sources), at + 0.12, 'first listen first sound');
  g.listener.stop();
  g.wait(0.5);
  const n = g.sources.length, again = g.now;
  g.listener.start(seed, again);
  near(g.listener.probe().t0, again + 0.12 + LEAD * SLOT, 'unhurried listen t0');
  g.run(0.5);
  near(first(g.sources.slice(n)), again + 0.12, 'unhurried listen first sound');
}

const gaps = [];
for (const pause of [0, 0.012, 0.05, 0.1, 0.17, 0.25, 0.299]) {
  const g = rig();
  g.listener.start(seed, g.now);
  g.run(1.5);
  g.listener.stop();
  const silent = g.now + 0.3, n = g.sources.length;
  g.wait(pause);
  g.levels.length = 0;
  g.listener.start(seed, g.now);
  g.seen.length = 0;
  g.run(1.5);
  const old = g.sources.slice(0, n).filter((s) => s.to !== undefined), fresh = g.sources.slice(n);
  const t0 = g.listener.probe().t0, begin = first(fresh);
  gaps.push([pause, +((last(old) - begin) * 1000).toFixed(1)]);
  assert.ok(old.length && begin >= last(old) - 1e-9, `restart after ${pause * 1000} ms overlaps ${((last(old) - begin) * 1000).toFixed(1)} ms`);
  assert.ok(Math.min(...g.levels) >= silent - 1e-9, `restart after ${pause * 1000} ms moves the shared level during the fade`);
  near(t0 - begin, LEAD * SLOT, 'music lead');
  const p = g.listener.probe();
  near(p.scene.state.t0, t0, 'picture t0');
  near(p.song.state.t0 ?? p.song.plan?.at ?? t0, t0, 'song t0');
  for (const x of g.seen) near(x.k, (x.t - t0) / SLOT, 'picture phase');
  assert.equal(p.left, seed.taps.length);
}

{
  const g = rig();
  g.listener.start(seed, g.now);
  g.run(1.5);
  g.listener.stop();
  const silent = g.now + 0.3;
  for (let i = 0; i < 4; i++) { g.wait(0.012); g.listener.start(seed, g.now); g.run(0.02); g.listener.stop(); }
  const n = g.sources.length;
  g.listener.start(seed, g.now);
  near(g.listener.probe().t0, silent + 0.12 + LEAD * SLOT, 'many quick restarts wait for one fade only');
  g.run(0.5);
  assert.ok(first(g.sources.slice(n)) >= silent - 1e-9);
}

{
  const g = rig();
  g.listener.start(seed, g.now);
  g.run(1.5);
  g.listener.stop();
  g.wait(0.012);
  g.listener.start(seed, g.now);
  g.listener.stop();
  const n = g.sources.length;
  g.wait(1);
  g.music.tick();
  assert.equal(g.sources.length, n, 'a stopped restart stays silent');
}
console.log('RELISTEN_PASS', JSON.stringify(gaps));
