import assert from 'node:assert';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import './items.mjs';
import { BOX, LOOT, STAGES, Sim, TUNE } from '../js/core.js';
import { makeBot } from './bot.mjs';

const RUNS = Number(process.env.RUNS) || 20;
const STYLES = (process.env.STYLES || 'careful,late,deaf,rush,offbeat').split(',');
const DELAY = Number(process.env.DELAY) || 0.35;
const SHORT = { candlestick: '촛대', glasses: '유리', clock: '시계', musicbox: '오르골' };
const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const ORDERS = perms(LOOT);
if (process.env.WIND) BOX.wind = Number(process.env.WIND);
if (process.env.LOAD) STAGES[1].load = Number(process.env.LOAD);

function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function match(a, b) {
  const mid = (v) => v.reduce((x, y) => x + y, 0) / v.length;
  const [p, q] = [mid(a), mid(b)];
  const sum = (f) => a.reduce((t, _, i) => t + f(a[i] - p, b[i] - q), 0);
  return sum((x, y) => x * y) / (Math.sqrt(sum((x) => x * x) * sum((_, y) => y * y)) || 1);
}

function reached(sim) {
  const p = sim.player;
  const r = sim.radiusFor(p.gait, true);
  return sim.guards.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < r * (sim.level.sees(g.x, g.z, p.x, p.z) ? 1 : TUNE.noiseWall));
}

function play({ stage, order, style, seed }) {
  const sim = new Sim(stage);
  const bot = makeBot(order, style, randomFrom(seed * 77 + 5), DELAY);
  for (let k = 0; k < (seed * 19) % 330; k += 1) sim.step(1 / 30, { x: 0, y: 0 });
  const from = sim.time;
  const warned = [];
  let open = null;
  let box = 'rest';
  while (sim.state === 'play' && sim.time - from < 150) {
    sim.step(1 / 30, bot(sim));
    if (sim.box === 'wind' && box === 'rest') {
      open = { danger: reached(sim), moving: sim.player.moving, heard: sim.heardCount, stopped: false, hidden: false, ring: false, struck: false };
      warned.push(open);
    }
    if (open && sim.box === 'wind') {
      open.stopped = !sim.player.moving;
      open.hidden = !reached(sim);
      open.before = sim.heardCount;
    }
    if (open && sim.box === 'ring') {
      open.ring = true;
      if (sim.heardCount > open.before || sim.state === 'caught') open.struck = true;
    }
    box = sim.box;
  }
  return { ok: sim.state === 'escaped', warned: warned.filter((w) => w.ring) };
}

if (!isMainThread) {
  parentPort.on('message', (i) => parentPort.postMessage({ i, ...play(workerData[i]) }));
  parentPort.postMessage({ i: -1 });
} else {
  const jobs = STAGES.flatMap((s, stage) => (process.env.STAGE && Number(process.env.STAGE) !== stage + 1 ? [] : STYLES.filter((style) => s.music || style !== 'offbeat').flatMap((style) => ORDERS.flatMap((order) => Array.from({ length: RUNS }, (_, seed) => ({ stage, order, style, seed }))))));
  const runs = [];
  let at = 0;
  const crew = Number(process.env.CREW) || Math.min(12, os.cpus().length - 2);
  await Promise.all(Array.from({ length: crew }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: jobs });
    w.on('error', fail);
    w.on('message', (m) => {
      if (m.i >= 0) runs[m.i] = { ...jobs[m.i], ...m };
      if (at < jobs.length) {
        w.postMessage(at);
        at += 1;
      } else w.terminate().then(done);
    });
  })));
  const rate = (list, ok) => Math.round((1000 * list.filter(ok).length) / (list.length || 1)) / 10;
  const mean = {};
  STAGES.forEach((s, stage) => {
    for (const style of STYLES) {
      const mine = runs.filter((r) => r.stage === stage && r.style === style);
      if (!mine.length) continue;
      const per = ORDERS.map((o) => [o.map((k) => SHORT[k]).join('>'), rate(mine.filter((r) => r.order === o), (r) => r.ok)]).sort((a, b) => b[1] - a[1]);
      mean[`${stage}${style}`] = { all: rate(mine, (r) => r.ok), top: per[0][1], low: per[23][1] };
      console.log(`\n${stage + 1}. ${s.name} ${style}: ${rate(mine, (r) => r.ok)}% of ${mine.length}, best ${per[0][1]}%, worst ${per[23][1]}%`);
      if (style === 'careful' || style === 'late') {
        console.log(per.map((p) => p.join(' ')).join('\n'));
        for (const k of LOOT) console.log(`  ${SHORT[k]} taken 1st/2nd/3rd/4th`, [0, 1, 2, 3].map((i) => `${rate(mine.filter((r) => r.order[i] === k), (r) => r.ok)}%`).join(' '));
      }
      const halves = [0, 1].map((h) => ORDERS.map((o) => rate(mine.filter((r) => r.order === o && r.seed % 2 === h), (r) => r.ok)));
      console.log(`  same orders easy in both halves of the start times: r = ${match(...halves).toFixed(2)}`);
      const seen = mine.flatMap((r) => r.warned);
      const line = (name, list) => list.length && console.log(`  warning ${BOX.wind}s ${name} ${list.length}: stopped ${rate(list, (w) => w.stopped)}%, out of hearing ${rate(list, (w) => w.hidden)}%, either ${rate(list, (w) => w.stopped || w.hidden)}%, struck while ringing ${rate(list, (w) => w.struck)}%`);
      line('all', seen);
      line('guard in reach', seen.filter((w) => w.danger));
      line('guard in reach, moving', seen.filter((w) => w.danger && w.moving));
    }
    const m = (style) => mean[`${stage}${style}`];
    if (!m('careful')) return;
    assert(m('careful').top - m('careful').low >= 20, `${s.name}: the order must matter`);
    for (const style of ['deaf', 'rush', 'offbeat']) if (m(style)) assert(m(style).all <= m('careful').all - 20, `${s.name}: ${style} must lose clearly`);
  });
  console.log('ORDERS_PASS');
}
