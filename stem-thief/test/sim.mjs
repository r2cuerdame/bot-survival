import assert from 'node:assert';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CYCLE, LOOT, Sim, TUNE, coverAt, windowsFor } from '../js/core.js';
import { makeBot } from './bot.mjs';

const STEP = 1 / 30;
const CUTS = ['drums', 'bass'];

class CutSim extends Sim {
  steal(dt) {
    const before = this.stolen.length;
    super.steal(dt);
    if (this.stolen.length > before && CUTS[before]) {
      this.music[CUTS[before]] = false;
      this.cover = coverAt(this.music, this.beat);
    }
  }
}

function run(order, style, wait, Kind) {
  const sim = new Kind();
  const bot = makeBot(order, style);
  for (let i = 0; i < wait; i += 1) sim.step(STEP, { x: 0, y: 0 });
  while (sim.state === 'play' && sim.time < 240) {
    sim.step(STEP, bot(sim));
    sim.take();
  }
  return { won: sim.state === 'escaped' && sim.stolen.length >= order.length, heard: sim.heardCount };
}

const ORDERS = {
  1: LOOT.map((s) => [s]),
  3: [['clock', 'glasses', 'parrot'], ['glasses', 'clock', 'parrot'], ['parrot', 'glasses', 'clock']],
};

function table(style, count, gap, Kind = Sim) {
  const out = { won: 0, n: 0, heard: 0, by: {} };
  for (const order of ORDERS[count]) {
    let won = 0;
    for (let i = 0; i < 40; i += 1) {
      const r = run(order, style, i * gap, Kind);
      won += r.won;
      out.heard += r.heard;
    }
    out.n += 40;
    out.won += won;
    out.by[order.join('>')] = won;
  }
  return out;
}

const text = (r) => `${r.won}/${r.n} heard ${(r.heard / r.n).toFixed(2)} ${JSON.stringify(r.by)}`;

function spread(leak, gap, kind, styles) {
  const jobs = styles.flatMap((style) => [1, 3].map((count) => ({ leak, gap, kind, style, count })));
  return Promise.all(jobs.map((job) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: job });
    w.once('message', (r) => ok({ ...job, r }));
    w.once('error', no);
  })));
}

async function main() {
  const [what, gap = '5'] = process.argv.slice(2);
  if (what) {
    const leak = what === 'cut' ? 0 : Number(what);
    assert(Number.isFinite(leak));
    for (const { style, count, r } of await spread(leak, Number(gap), what === 'cut' ? 'cut' : '', ['careful', 'deaf'])) console.log(`leak ${what}`.padEnd(10), `gap ${gap}`, style.padEnd(8), count, text(r));
    return;
  }

  const loud = (music) => windowsFor(music).reduce((a, [s, e]) => a + e - s, 0);
  const all = new Sim().music;
  console.log('loud beats', loud(all), 'of', CYCLE);
  assert(coverAt(all, 7.5).loud === false && coverAt(all, 0.1).loud === true);

  function probe(stolen, beat, distance) {
    const sim = new Sim();
    sim.stolen = LOOT.slice(0, stolen);
    sim.beat = beat;
    Object.assign(sim.player, { x: 5.5, z: 14.5 });
    sim.guards = [{ ...sim.guards[0], x: 5.5 - distance, z: 14.5, angle: -Math.PI / 2, wait: 9, path: [] }];
    let first = null;
    for (let i = 0; i < 12 && first === null; i += 1) {
      sim.step(STEP, { x: 0, y: -0.3 });
      if (sim.guards[0].ear > 0) first = sim.cover.loud ? 'leak' : 'quiet';
    }
    return first;
  }
  assert.equal(probe(0, 0, 0.8), null);
  for (const n of [1, 2, 3]) {
    assert.equal(probe(n, 0, TUNE.leak * n - 0.2), 'leak');
    assert.equal(probe(n, 0, TUNE.leak * n + 0.4), null);
  }
  {
    const sim = new Sim();
    const before = loud(sim.music);
    sim.player.x = 5.5;
    sim.player.z = 2.6;
    sim.guards = [];
    for (let i = 0; i < 90; i += 1) sim.step(STEP, { x: 0, y: 0 });
    assert.deepEqual(sim.stolen, ['clock']);
    assert.equal(loud(sim.music), before);
    assert.equal(sim.noiseRadius(), TUNE.noiseRadius * 1.25);
  }

  const score = {};
  for (const { style, count, r } of await spread(TUNE.leak, 5, '', ['rush', 'music', 'deaf', 'careful'])) {
    score[style] = { ...score[style], [count]: r.won };
    console.log(style.padEnd(8), count, text(r));
  }
  assert(score.careful[1] >= 108, 'one item must be easy');
  assert(score.careful[3] >= 36 && score.careful[3] <= 84, 'three items must be close');
  for (const style of ['rush', 'music', 'deaf']) for (const count of [1, 3]) assert(score[style][count] < score.careful[count] * 0.75, `${style} ${count}`);
  console.log('SIM_PASS');
}

if (isMainThread) await main();
else {
  const { leak, gap, kind, style, count } = workerData;
  TUNE.leak = leak;
  parentPort.postMessage(table(style, count, gap, kind === 'cut' ? CutSim : Sim));
}
