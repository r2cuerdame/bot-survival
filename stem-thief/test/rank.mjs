import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import './items.mjs';
import { LOOT, STAGES, Sim } from '../js/core.js';
import { makeBot } from './bot.mjs';
import { NOISE, placeGuards, reaction, shakyAim, streams } from './seed.mjs';

const DT = 1 / 30;
const LIMIT = 150;
const FIRST = { runs: 400, seed: 0 };
const SECOND = { runs: 1000, seed: 100000 };
const SHORT = { candlestick: '촛대', glasses: '유리', clock: '시계', musicbox: '오르골' };
const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const ORDERS = perms(LOOT);
const name = (o) => ORDERS[o].map((k) => SHORT[k]).join(' → ');

function play(stage, order, seed, noise = streams(seed)) {
  const sim = new Sim(stage);
  placeGuards(sim, noise.guards);
  const bot = makeBot(ORDERS[order], 'careful', undefined, undefined, reaction(noise.react), NOISE.usual);
  const aim = shakyAim(noise.aim);
  const trace = [];
  for (noise.tick = 0; sim.state === 'play' && sim.time < LIMIT; noise.tick += 1) {
    sim.step(DT, aim(bot(sim)));
    trace.push(sim.player.x, sim.player.z, ...sim.guards.flatMap((g) => [g.x, g.z, g.angle]));
  }
  const all = sim.stolen.length === LOOT.length;
  const end = sim.state === 'escaped' ? (all ? 'out' : 'early') : sim.state === 'caught' ? sim.caughtHow : 'time';
  return { ok: end === 'out' ? 1 : 0, end, time: Math.round(sim.time * 1000) / 1000, trace };
}

function chance(few, n) {
  if (!n) return 1;
  let term = -n * Math.LN2;
  let sum = 0;
  for (let k = 0; k <= few; k += 1) {
    sum += Math.exp(term);
    term += Math.log((n - k) / (k + 1));
  }
  return Math.min(1, 2 * sum);
}

const print = (trace) => crypto.createHash('sha1').update(Float64Array.from(trace)).digest('hex').slice(0, 10);

function check(runs = 20) {
  const EASY = [['glasses', 'candlestick', 'clock', 'musicbox'], ['musicbox', 'clock', 'candlestick', 'glasses']];
  STAGES.forEach((s, stage) => {
    const order = ORDERS.findIndex((o) => o.join() === EASY[stage].join());
    const list = Array.from({ length: runs }, (_, i) => play(stage, order, 500000 + i));
    const times = list.filter((r) => r.ok).map((r) => r.time);
    const paths = new Set(list.map((r) => print(r.trace)));
    console.log(`${stage + 1} ${s.name}, ${name(order)}: ${times.length} of ${runs} escaped, ${new Set(times).size} different escape times, ${paths.size} different games`);
    console.log(`  ${times.slice().sort((a, b) => a - b).map((t) => t.toFixed(2)).join(' ')}`);
    assert.equal(paths.size, runs, 'seeds repeat a game');
    assert(new Set(times).size >= times.length - 1, 'escape times repeat');
    list.forEach((r, i) => assert.equal(print(play(stage, order, 500000 + i).trace), print(r.trace), 'same seed, different game'));

    const width = 2 + 3 * STAGES[stage].guards.length;
    for (const part of ['react', 'aim']) {
      let used = 0;
      for (let i = 0; i < runs; i += 1) {
        const [noise, other] = [streams(500000 + i), streams(700000 + i)];
        const mine = noise[part];
        let left = 3;
        let changed = Infinity;
        noise[part] = () => {
          left -= 1;
          if (left === -1) changed = noise.tick;
          return left < 0 ? other[part]() : mine();
        };
        const swapped = play(stage, order, 0, noise).trace;
        const at = list[i].trace.findIndex((v, k) => v !== swapped[k]);
        const first = at < 0 ? Infinity : Math.floor(at / width);
        assert(first >= changed, `${part}: the bot acted on a value before it was drawn`);
        if (first < Infinity) used += 1;
      }
      assert(used >= runs / 2, `${part}: only ${used} of ${runs} games changed with the new values`);
      console.log(`  ${part}: new values from the 4th draw on changed ${used} of ${runs} games, never before that draw`);
    }
    console.log('  same seed twice gives the same game');
  });
  console.log('CHECK_PASS');
}

if (!isMainThread) {
  parentPort.on('message', (job) => {
    const from = performance.now();
    const list = Array.from({ length: job.runs }, (_, i) => play(job.stage, job.order, job.seed + i));
    parentPort.postMessage({ ...job, noise: NOISE, ok: list.map((r) => r.ok), end: list.map((r) => r.end), time: list.map((r) => r.time), ms: Math.round(performance.now() - from) });
  });
} else if (process.argv[2] === 'check') check(Number(process.argv[3] || 20));
else {
  const [phase, folder, chunk = '100', crew = '10'] = process.argv.slice(2);
  fs.mkdirSync(folder, { recursive: true });
  const file = (j) => path.join(folder, `${j.phase}_s${j.stage + 1}_o${String(j.order).padStart(2, '0')}_${j.seed}_${j.runs}.json`);
  const load = (p) => fs.readdirSync(folder).filter((f) => f.startsWith(`${p}_`)).map((f) => JSON.parse(fs.readFileSync(path.join(folder, f))));
  const wins = (parts, stage, order, runs) => {
    const ok = parts.filter((r) => r.stage === stage && r.order === order).sort((a, b) => a.seed - b.seed).flatMap((r) => r.ok);
    if (ok.length !== runs) throw new Error(`stage ${stage + 1} order ${order}: ${ok.length} of ${runs} runs`);
    return ok;
  };
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const pct = (v) => `${(100 * v).toFixed(1)}%`;
  const half = (v) => {
    const m = mean(v);
    return 1.96 * Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) / v.length);
  };
  const table = (stage) => {
    const parts = load('first');
    return ORDERS.map((_, order) => ({ order, ok: wins(parts, stage, order, FIRST.runs) })).sort((a, b) => mean(b.ok) - mean(a.ok) || a.order - b.order);
  };
  const ends = (stage) => {
    const all = table(stage);
    return { top: all.slice(0, 3), low: all.slice(-3) };
  };

  if (phase !== 'report') {
    const plan = phase === 'first' ? FIRST : phase === 'second' ? SECOND : { runs: Number(chunk), seed: 900000 };
    const jobs = [];
    STAGES.forEach((_, stage) => {
      const picked = phase === 'second' ? Object.values(ends(stage)).flat().map((r) => r.order) : ORDERS.map((_, i) => i);
      for (const order of picked) {
        for (let i = 0; i < plan.runs; i += Number(chunk)) jobs.push({ phase, stage, order, seed: plan.seed + i, runs: Math.min(Number(chunk), plan.runs - i) });
      }
    });
    const left = jobs.filter((j) => !fs.existsSync(file(j)));
    const from = performance.now();
    const times = [];
    await Promise.all(Array.from({ length: Math.min(Number(crew), left.length) }, () => new Promise((done, fail) => {
      const w = new Worker(fileURLToPath(import.meta.url));
      const next = () => {
        const job = left.shift();
        if (job) w.postMessage(job);
        else w.terminate().then(done);
      };
      w.on('error', fail);
      w.on('message', (r) => {
        fs.writeFileSync(file(r), JSON.stringify(r));
        times.push(r.ms / r.runs);
        next();
      });
      next();
    })));
    console.log(`${phase}: ${times.length} batches in ${Math.round((performance.now() - from) / 1000)} s, ${Math.round(mean(times))} ms per run, slowest batch average ${Math.round(Math.max(...times))} ms`);
  } else {
    const lead = (a, b) => {
      let [only, other] = [0, 0];
      a.forEach((v, i) => {
        if (v > b[i]) only += 1;
        else if (v < b[i]) other += 1;
      });
      return { only, other, p: chance(Math.min(only, other), only + other) };
    };
    const split = (a, b) => {
      const { only, other, p } = lead(a, b);
      return `${only} | ${other} | ${p < 0.001 ? '<0.001' : p.toFixed(3)}`;
    };
    STAGES.forEach((s, stage) => {
      const all = table(stage);
      const parts = load('first');
      const ends1 = {};
      parts.filter((r) => r.stage === stage).forEach((r) => r.end.forEach((e) => { ends1[e] = (ends1[e] || 0) + 1; }));
      console.log(`\n${stage + 1} ${s.name}, first round, ${FIRST.runs} seeds per order, average ${pct(mean(all.flatMap((r) => r.ok)))}, ends ${JSON.stringify(ends1)}`);
      console.log('| rank | order | escaped | only this | only the next | p |');
      all.forEach((r, i) => console.log(`| ${i + 1} | ${name(r.order)} | ${pct(mean(r.ok))} | ${all[i + 1] ? split(r.ok, all[i + 1].ok) : ' | | '} |`));
      const again = load('second');
      if (!again.length) return;
      const { top, low } = ends(stage);
      const six = [...top, ...low].map((r, i) => ({ ...r, tag: `${i < 3 ? '상' : '하'}${(i % 3) + 1}`, ok2: wins(again, stage, r.order, SECOND.runs) }));
      console.log(`second round, ${SECOND.runs} new seeds per order`);
      for (const r of six) console.log(`| ${r.tag} | ${name(r.order)} | ${pct(mean(r.ok))} | ${pct(mean(r.ok2))} ± ${pct(half(r.ok2))} |`);
      console.log('| A | B | only A | only B | p |');
      six.forEach((a, i) => six.slice(i + 1).forEach((b) => console.log(`| ${a.tag} | ${b.tag} | ${split(a.ok2, b.ok2)} |`)));
      const group = (list, i) => mean(list.map((r) => r.ok2[i]));
      const gap = six[0].ok2.map((_, i) => group(six.slice(0, 3), i) - group(six.slice(3), i));
      console.log(`top three ${pct(mean(six.slice(0, 3).flatMap((r) => r.ok2)))}, bottom three ${pct(mean(six.slice(3).flatMap((r) => r.ok2)))}, difference ${pct(mean(gap))} ± ${pct(half(gap))} (95%, paired by seed)`);
    });
  }
}
