import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import './items.mjs';
import { LOOT, STAGES, Sim } from '../js/core.js';
import { makeBot } from './bot.mjs';

const DT = 1 / 30;
const START = 11;
const FIRST = { runs: 400, seed: 0 };
const SECOND = { runs: 1000, seed: 100000 };
const SHORT = { candlestick: '촛대', glasses: '유리', clock: '시계', musicbox: '오르골' };
const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const ORDERS = perms(LOOT);
const name = (o) => ORDERS[o].map((k) => SHORT[k]).join(' → ');

function randomFrom(seed) {
  let a = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(stage, order, seed) {
  const random = randomFrom(seed);
  const sim = new Sim(stage);
  const bot = makeBot(ORDERS[order], 'careful', random, 0.35, true);
  const start = random() * START;
  while (sim.time + DT <= start) sim.step(DT, { x: 0, y: 0 });
  sim.step(start - sim.time, { x: 0, y: 0 });
  const from = sim.time;
  while (sim.state === 'play' && sim.time - from < 150) sim.step(DT, bot(sim));
  return sim.state === 'escaped' ? 1 : 0;
}

if (!isMainThread) {
  parentPort.on('message', (job) => {
    const from = performance.now();
    const ok = Array.from({ length: job.runs }, (_, i) => play(job.stage, job.order, job.seed + i));
    parentPort.postMessage({ ...job, ok, ms: Math.round(performance.now() - from) });
  });
} else {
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
    STAGES.forEach((s, stage) => {
      const all = table(stage);
      console.log(`\n${stage + 1} ${s.name}, first round, ${FIRST.runs} runs per order, average ${pct(mean(all.flatMap((r) => r.ok)))}`);
      all.forEach((r, i) => console.log(`| ${i + 1} | ${name(r.order)} | ${pct(mean(r.ok))} |`));
      const parts = load('second');
      if (!parts.length) return;
      const { top, low } = ends(stage);
      const again = (list) => list.map((r) => ({ ...r, ok2: wins(parts, stage, r.order, SECOND.runs) }));
      const [t, l] = [again(top), again(low)];
      console.log(`second round, ${SECOND.runs} new starts per order`);
      for (const r of [...t, ...l]) console.log(`| ${name(r.order)} | ${pct(mean(r.ok))} | ${pct(mean(r.ok2))} ± ${pct(half(r.ok2))} |`);
      const group = (list, i) => mean(list.map((r) => r.ok2[i]));
      const at = Array.from({ length: SECOND.runs }, (_, i) => i);
      const gap = at.map((i) => group(t, i) - group(l, i));
      console.log(`top three ${pct(mean(at.map((i) => group(t, i))))}, bottom three ${pct(mean(at.map((i) => group(l, i))))}, difference ${pct(mean(gap))} ± ${pct(half(gap))} (95%, paired by start)`);
    });
  }
}
