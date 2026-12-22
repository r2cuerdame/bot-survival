import assert from 'node:assert';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import './items.mjs';
import { BOX, ITEMS, LOOT, Level, STAGES, STEP, Sim, TUNE, musicAt, noiseRadius, windowsFor } from '../js/core.js';
import { makeBot } from './bot.mjs';

const ONE = LOOT.map((k) => [k]);
const ALL = [
  ['candlestick', 'glasses', 'clock', 'musicbox'],
  ['musicbox', 'clock', 'glasses', 'candlestick'],
  ['glasses', 'musicbox', 'clock', 'candlestick'],
  ['clock', 'musicbox', 'glasses', 'candlestick'],
];
const RUNS = Number(process.env.RUNS) || 25;
const STYLES = ['careful', 'clumsy', 'runner', 'deaf', 'offbeat', 'rush'];

function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(stage, order, style, seed) {
  const sim = new Sim(stage);
  const bot = makeBot(order, style, randomFrom(seed * 77 + 5));
  for (let k = 0; k < (seed * 19) % 330; k += 1) sim.step(1 / 30, { x: 0, y: 0 });
  const from = sim.time;
  while (sim.state === 'play' && sim.time - from < 150) sim.step(1 / 30, bot(sim));
  return { ok: sim.state === 'escaped', how: sim.state === 'play' ? 'timeout' : sim.caughtHow, time: sim.time - from, heard: sim.heardCount };
}

function rules() {
  const [house, hall] = [new Level(0), new Level(1)];
  const at = (level, gait, stolen, loud = false, ringing = false) => noiseRadius({ level, gait, stolen, ringing, loud });
  const table = LOOT.map((k) => ({ item: k, value: ITEMS[k].value, still: at(house, 'still', [k]), walk: at(house, 'walk', [k]), run: at(house, 'run', [k]), ringing: at(house, 'still', [k], false, true) }));
  console.table(table);
  const duty = BOX.ring / (BOX.rest + BOX.wind + BOX.ring);
  const average = LOOT.map((k) => (ITEMS[k].still + ITEMS[k].walk + ITEMS[k].run) / 3 + ITEMS[k].ring * duty);
  for (let i = 1; i < LOOT.length; i += 1) {
    assert(ITEMS[LOOT[i]].value > ITEMS[LOOT[i - 1]].value);
    assert(average[i] > average[i - 1], 'a dearer item must be louder');
  }
  assert(STEP.still < STEP.walk && STEP.walk * 2 < STEP.run);
  assert.equal(at(house, 'walk', ['candlestick']), at(house, 'walk', []));
  assert(at(house, 'run', LOOT, true) === at(house, 'run', LOOT, false), 'stage 1 has no music rule');
  const grow = (level) => at(level, 'run', LOOT) - at(level, 'run', []);
  assert(grow(hall) < grow(house) && grow(hall) > 0, 'loot adds less radius in the music stage');
  assert(at(hall, 'run', []) > at(hall, 'walk', []) && at(hall, 'run', [], true) < at(hall, 'walk', []));
  const beats = (stolen) => windowsFor(stolen).reduce((a, [s, e]) => a + e - s, 0);
  console.log('covered beats of 8', { none: beats([]), musicbox: beats(['musicbox']), glasses: beats(['glasses']), clock: beats(['clock']), all: beats(LOOT) });
  for (const k of LOOT) assert(beats([k]) < beats([]) === Boolean(ITEMS[k].voice));
  assert(beats(LOOT) > 0 && beats(LOOT) < beats(['clock']));
  assert(musicAt([], 0.1).loud && !musicAt([], 7.5).loud);
  assert(TUNE.run > TUNE.chase && TUNE.chase > TUNE.walk);
  const sim = new Sim(0);
  const wall = { x: 4.5, z: 13.5 };
  assert(!house.sees(wall.x - 1.5, wall.z, wall.x + 1.5, wall.z));
  const g = sim.guards[0];
  const hears = (gx, gz, px, pz, noise) => {
    Object.assign(sim.player, { x: px, z: pz, noise });
    sim.listen(Object.assign(g, { x: gx, z: gz, ear: 0 }), Math.hypot(gx - px, gz - pz), 0.01);
    return g.hears;
  };
  assert(hears(4.5, 16.5, 2, 16.5, 2.6) && !hears(3, 13.5, 5.4, 13.5, 2.6), 'a wall shortens hearing');
}

if (!isMainThread) {
  const { stage, style, kind } = workerData;
  parentPort.postMessage((kind === 'one' ? ONE : ALL).flatMap((order) => Array.from({ length: RUNS }, (_, seed) => ({ order: order.join('>'), ...play(stage, order, style, seed) }))));
} else {
  rules();
  const jobs = STAGES.flatMap((s, stage) => (process.env.STYLES?.split(',') || STYLES).flatMap((style) => (style === 'offbeat' && !s.music ? [] : ['one', 'all'].map((kind) => ({ stage, style, kind })))));
  const table = {};
  const next = async () => {
    for (let job = jobs.pop(); job; job = jobs.pop()) {
      const runs = await new Promise((done, fail) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: job });
        w.once('message', done);
        w.once('error', fail);
      });
      table[`${job.stage}${job.style}${job.kind}`] = runs;
    }
  };
  await Promise.all(Array.from({ length: Math.min(10, os.cpus().length - 2) }, next));
  const rate = (runs) => Math.round((1000 * runs.filter((r) => r.ok).length) / runs.length) / 10;
  const win = STAGES.map(() => ({}));
  const heard = STAGES.map(() => ({}));
  STAGES.forEach((s, stage) => {
    console.log(`\n${stage + 1}. ${s.name}: ${RUNS * 4} runs per cell`);
    for (const style of STYLES) {
      const pair = ['one', 'all'].map((kind) => table[`${stage}${style}${kind}`]);
      if (!pair[0]) continue;
      win[stage][style] = pair.map(rate);
      heard[stage][style] = pair.flat().reduce((a, r) => a + r.heard, 0) / pair.flat().length;
      const how = pair.map((runs) => runs.filter((r) => !r.ok).reduce((a, r) => ({ ...a, [r.how]: (a[r.how] || 0) + 1 }), {}));
      const time = pair.map((runs) => Math.round(runs.filter((r) => r.ok).reduce((a, r) => a + r.time, 0) / (runs.filter((r) => r.ok).length || 1)));
      console.log(style.padEnd(8), 'one', `${win[stage][style][0]}%`.padEnd(6), 'all', `${win[stage][style][1]}%`.padEnd(6), 'heard', heard[stage][style].toFixed(2), 'sec', time.join('/'), JSON.stringify(how));
      if (style === 'careful') pair.forEach((runs, k) => console.log('   ', (k ? ALL : ONE).map((o) => `${o.map((x) => x.slice(0, 2)).join('>')} ${rate(runs.filter((r) => r.order === o.join('>')))}%`).join('  ')));
    }
  });
  if (!process.env.STYLES) {
    const mean = ([a, b]) => (a + b) / 2;
    win.forEach((w, stage) => {
      const name = STAGES[stage].name;
      for (const style of ['careful', 'clumsy']) assert(w[style][1] > 0 && w[style][1] <= w[style][0] - 15, `${name}: ${style} taking everything must be clearly harder but possible`);
      assert(w.careful[0] >= 85, `${name}: one item must be a fair start`);
      assert(w.runner[1] <= w.careful[1] - 25 && mean(w.runner) < mean(w.careful) - 10, `${name}: running all the time must lose`);
      for (const k of [0, 1]) assert(w.rush[k] <= w.careful[k] - 25, `${name}: running without stopping must lose`);
      assert(mean(w.deaf) < mean(w.careful) - 25, `${name}: ignoring sound must lose`);
    });
    assert(mean(win[1].offbeat) < mean(win[1].careful) - 10, 'ignoring the music must lose');
    console.log('SIM_PASS');
  }
}
