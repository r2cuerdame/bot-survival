import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fixed, run } from './bots.mjs';

if (isMainThread) {
  const n = Math.min(4, availableParallelism()), all = [];
  for (const a of [10, 40, 70, 100, 130]) for (const b of [230, 260, 290, 320, 350]) for (const e of [0.2, 0.3, 0.4, 0.6, 0.8, 1, 1.4, 2]) all.push([a, b, e]);
  const got = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: all.filter((_, k) => k % n === i) });
    w.once('message', ok);
    w.once('error', no);
  })));
  const best = got.flat().sort((x, y) => y.r.clear - x.r.clear || y.r.crows - x.r.crows).slice(0, 3);
  const sure = best.map(({ v }) => ({ v, r: run(fixed(...v), 1000) }));
  for (const { v, r } of sure) console.log(`고정 두 곳 ${v.join('/')}초`, `완주 ${r.clear.toFixed(1)}%  날림 ${r.crows.toFixed(1)}  뺏김 ${r.stolen.toFixed(2)}  아기새 ${r.oops.toFixed(2)}`);
  const ok = sure.every(({ r }) => r.clear < 15);
  console.log(ok ? 'FIXED_PASS' : 'FIXED_FAIL');
  process.exitCode = ok ? 0 : 1;
} else parentPort.postMessage(workerData.map((v) => ({ v, r: run(fixed(...v), 100) })));
