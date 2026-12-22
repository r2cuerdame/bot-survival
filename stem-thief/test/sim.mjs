import assert from 'node:assert';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { LOOT, NOISE, Sim, TUNE, inHall, musicAt } from '../js/core.js';
import { makeBot } from './bot.mjs';

const SETS = {
  1: [['clock'], ['glasses'], ['cage'], ['musicbox']],
  2: [['clock', 'glasses'], ['clock', 'cage'], ['cage', 'musicbox'], ['glasses', 'musicbox']],
  3: [['clock', 'cage', 'musicbox'], ['glasses', 'clock', 'cage'], ['glasses', 'cage', 'musicbox'], ['clock', 'glasses', 'musicbox']],
  4: [['clock', 'glasses', 'cage', 'musicbox'], ['musicbox', 'cage', 'glasses', 'clock'], ['cage', 'musicbox', 'glasses', 'clock'], ['glasses', 'clock', 'cage', 'musicbox']],
};
const RUNS = 15;

function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(order, style, seed) {
  const sim = new Sim();
  const bot = makeBot(order, style, randomFrom(seed * 77 + 5));
  for (let k = 0; k < (seed * 19) % 330; k += 1) sim.step(1 / 30, { x: 0, y: 0 });
  const from = sim.time;
  while (sim.state === 'play' && sim.time - from < 150) sim.step(1 / 30, bot(sim));
  const lost = sim.state !== 'escaped';
  return { ok: !lost, time: sim.time - from, heard: sim.heardCount, hall: sim.heardInHall, hallLost: lost && inHall(sim.player.x, sim.player.z) };
}

if (!isMainThread) {
  const { style, count } = workerData;
  const runs = SETS[count].flatMap((order) => Array.from({ length: RUNS }, (_, seed) => ({ order: order.join('>'), box: order.includes('musicbox'), ...play(order, style, seed) })));
  parentPort.postMessage(runs);
} else {
  const sim = new Sim();
  const radii = [sim.radiusFor('soft')];
  for (const s of LOOT) {
    sim.stolen.push(s);
    radii.push(sim.radiusFor('soft'));
  }
  console.log('soft walk radius by loot count', radii.map((r) => +r.toFixed(2)));
  radii.reduce((a, b) => {
    assert(b > a);
    return b;
  });
  for (const s of ['self', ...LOOT]) assert(NOISE[s].still <= NOISE[s].soft && NOISE[s].soft <= NOISE[s].fast);
  assert(musicAt(1).loud && !musicAt(6).loud);
  sim.player.x = 5.5;
  sim.player.z = 3.5;
  sim.music = musicAt(1);
  const covered = sim.radiusFor('soft');
  sim.music = musicAt(6);
  assert(covered * 3 < sim.radiusFor('soft'));
  assert(TUNE.fast > TUNE.chase && TUNE.chase > TUNE.soft);

  const styles = ['careful', 'clumsy', 'deaf', 'offbeat', 'rush'];
  const jobs = styles.flatMap((style) => [1, 2, 3, 4].map((count) => ({ style, count })));
  const table = {};
  const next = async () => {
    for (let job = jobs.pop(); job; job = jobs.pop()) {
      const runs = await new Promise((done, fail) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: job });
        w.once('message', done);
        w.once('error', fail);
      });
      (table[job.style] ||= {})[job.count] = runs;
    }
  };
  await Promise.all(Array.from({ length: 8 }, next));

  const rate = (runs) => Math.round((100 * runs.filter((r) => r.ok).length) / runs.length);
  const sum = (runs, key) => runs.reduce((a, r) => a + Number(r[key]), 0);
  const win = {};
  const hall = {};
  for (const style of styles) {
    win[style] = [1, 2, 3, 4].map((n) => rate(table[style][n]));
    const boxed = [1, 2, 3, 4].flatMap((n) => table[style][n]).filter((r) => r.box);
    hall[style] = { runs: boxed.length, heard: sum(boxed, 'hall'), lost: sum(boxed, 'hallLost') };
    console.log(style.padEnd(8), 'escape % for 1~4 items', win[style].join(' / '), ' music room', JSON.stringify(hall[style]));
  }
  for (const order of SETS[4]) console.log('all four', order.join('>'), ['careful', 'clumsy'].map((s) => `${s} ${rate(table[s][4].filter((r) => r.order === order.join('>')))}%`).join(' '));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert(mean(win.deaf) < mean(win.careful) * 0.5, 'ignoring the sound radius must hurt');
  assert(mean(win.deaf) < mean(win.clumsy), 'ignoring the sound radius must be worse than clumsy play');
  for (let n = 1; n < 4; n += 1) assert(win.clumsy[n] < win.clumsy[n - 1], 'more loot must be harder');
  assert(win.careful[3] < win.careful[0] && win.careful[3] >= 30 && win.clumsy[3] > 0, 'taking everything must stay possible');
  assert(hall.offbeat.heard > hall.careful.heard * 3 && hall.offbeat.heard > 20, 'ignoring the beat must be heard');
  console.log('SIM_PASS');
}
