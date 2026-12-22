import assert from 'node:assert';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { STAGES, TREASURE } from '../js/stages.js';
import { CYCLE, Sim, TUNE, coverAt, safeBeats } from '../js/core.js';
import { play } from './bot.mjs';

const ORDERS = [
  { main: ['T'], horn: ['G0', 'T'], all: ['a', 'T'] },
  { main: ['T'], horn: ['G0', 'T'], all: ['b', 'a', 'T'] },
  { main: ['T'], horn: ['G0', 'T'], all: ['a', 'b', 'T'] },
];

if (!isMainThread) {
  parentPort.on('message', (job) => {
    if (!job) process.exit(0);
    parentPort.postMessage({ ...job, r: play(job.stage, job.order, job.style, job.seed) });
  });
} else {
  STAGES.forEach((s, i) => {
    const sim = new Sim(i);
    const weight = Object.values(s.items).reduce((n, k) => n + TREASURE[k].weight, 0);
    const [free, target, all] = [0, sim.main().weight, weight].map((w) => safeBeats(s.windows, w));
    console.log(`stage ${i + 1}`, 'safe beats of', CYCLE, { start: free, target, all }, 'guards', s.guards.length);
    assert(s.map.every((r) => r.length === s.map[0].length));
    assert(free >= 4 && free <= 5 && target < free && all <= target && all > 0);
    const from = sim.grid.near(sim.player.x, sim.player.z);
    for (const o of [...sim.items, ...sim.horns]) assert(sim.grid.path(...from, Math.floor(o.fx), Math.floor(o.fz)).length > 1, `${i} ${o.id}`);
    for (const g of s.guards) for (const [x, z] of g.route) assert(!sim.grid.solid(x, z), `${i} route ${x},${z}`);
    const t = { windows: s.windows, weight: 0, until: -1 };
    assert(coverAt(t, 0.1).loud && !coverAt(t, 7).loud);
    assert(coverAt({ ...t, until: 7.5 }, 7).loud);
  });
  {
    const sim = new Sim(0);
    const h = sim.horns[0];
    sim.player.x = h.fx;
    sim.player.z = h.fz;
    const seen = [];
    for (let i = 0; i < 30 * 20; i += 1) {
      sim.step(1 / 30, { x: 0, y: 0 });
      for (const e of sim.take()) if (['horn', 'lured', 'shut', 'silent', 'caught'].includes(e.type)) seen.push(`${e.type}@${sim.beat.toFixed(1)}`);
      if (sim.until > 0) assert(sim.cover.loud);
      sim.player.x = sim.time > 1 ? 5.5 : sim.player.x;
      sim.player.z = sim.time > 1 ? 14.7 : sim.player.z;
    }
    console.log('gramophone', seen.join(' '));
    assert(h.state === 'dead' && seen.some((s) => s.startsWith('shut')));
  }

  const N = Number(process.argv[2] || 60);
  const only = process.argv[3];
  const styles = ['rush', 'careful', 'deaf', 'human', 'humanDeaf'];
  const jobs = [];
  STAGES.forEach((_, stage) => {
    if (only && Number(only) !== stage + 1) return;
    for (const style of styles) for (const [plan, order] of Object.entries(ORDERS[stage])) for (let seed = 1; seed <= N; seed += 1) jobs.push({ stage, style, plan, order, seed });
  });
  const table = {};
  const total = jobs.length;
  let done = 0;
  await new Promise((ok) => {
    for (let i = 0; i < (only ? 4 : 8); i += 1) {
      const w = new Worker(new URL(import.meta.url));
      const next = () => w.postMessage(jobs.pop() || null);
      w.on('message', (m) => {
        const c = ((table[`${m.stage + 1} ${m.style}`] ||= {})[m.plan] ||= { win: 0, ear: 0, eye: 0, late: 0, t: 0, heard: 0, lured: 0 });
        c.win += m.r.state === 'escaped';
        c.ear += m.r.state === 'caught' && m.r.ear;
        c.eye += m.r.state === 'caught' && !m.r.ear;
        c.late += m.r.state === 'play';
        c.t += m.r.state === 'escaped' ? m.r.t : 0;
        c.heard += m.r.heard;
        c.lured += m.r.lured;
        done += 1;
        if (done === total) ok();
        next();
      });
      next();
    }
  });
  const rate = (stage, style, plan) => {
    const row = table[`${stage} ${style}`];
    const cells = plan ? [row[plan]] : Object.values(row);
    return cells.reduce((n, c) => n + c.win, 0) / (N * cells.length);
  };
  const pct = (v) => `${Math.round(v * 100)}%`;
  for (const key of Object.keys(table).sort()) {
    console.log(key.padEnd(12), Object.entries(table[key]).sort().map(([k, c]) => `${k}: win ${pct(c.win / N)} ear ${c.ear} eye ${c.eye} late ${c.late} t ${(c.t / (c.win || 1)).toFixed(0)}s heard ${(c.heard / N).toFixed(1)}`).join(' | '));
  }
  if (!only) {
    const human = [1, 2, 3].map((s) => rate(s, 'human'));
    const humanDeaf = [1, 2, 3].map((s) => rate(s, 'humanDeaf'));
    const careful = [1, 2, 3].map((s) => rate(s, 'careful'));
    const deaf = [1, 2, 3].map((s) => rate(s, 'deaf'));
    console.log('all plans', { careful: careful.map(pct), deaf: deaf.map(pct), human: human.map(pct), humanDeaf: humanDeaf.map(pct) });
    const bad = [];
    for (const i of [0, 1, 2]) {
      if (deaf[i] > careful[i] * 0.6) bad.push(`stage ${i + 1} deaf`);
      if (humanDeaf[i] > human[i] * 0.6) bad.push(`stage ${i + 1} humanDeaf`);
      if (i && human[i] >= human[i - 1] - 0.05) bad.push(`stage ${i + 1} not harder`);
      if (careful[i] < 0.5) bad.push(`stage ${i + 1} too hard`);
    }
    if (rate(1, 'human', 'horn') < rate(1, 'human', 'main')) bad.push('gramophone does not help');
    console.log(bad.length ? `SIM_FAIL ${bad.join(', ')}` : 'SIM_PASS');
    process.exit(bad.length ? 1 : 0);
  }
  process.exit(0);
}
