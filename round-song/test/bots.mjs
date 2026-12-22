import { BAR, JUMP, answer, createRun, obstacles } from '../js/core.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const logs = (stage, lane) => obstacles(stage).filter((o) => o.kind === 'log' && o.lane === lane).map((o) => o.col);
const every = (stage, gap, from = 0) => Array.from({ length: Math.ceil((stage.bars.length * BAR) / gap) }, (_, i) => from + i * gap);

export const PLANS = {
  both: (stage) => answer(stage),
  ignoresShadow: (stage) => logs(stage, 'me'),
  onlyShadow: (stage) => logs(stage, 'echo'),
  helpsShadowTooLate: (stage) => [...new Set([...logs(stage, 'me'), ...logs(stage, 'echo').map((c) => c + BAR)])].sort((a, b) => a - b),
  ignoresSpikes: (stage) => [...new Set(obstacles(stage).map((o) => o.col))].sort((a, b) => a - b),
  everyBeat: (stage) => every(stage, 1),
  everyHalfBeat: (stage) => every(stage, 0.5),
  nonstop: (stage) => every(stage, JUMP + 0.001),
  neverTaps: () => [],
};

export function play(stage, taps, { sigma = 0, bias = 0, seed = 1 } = {}) {
  const r = rng(seed);
  const beat = 60000 / stage.bpm;
  const times = taps.map((t) => t + (bias + gauss(r) * sigma) / beat).sort((a, b) => a - b);
  const run = createRun(stage);
  for (const t of times) {
    run.advance(t);
    run.tap(t);
  }
  run.advance(run.end + 1);
  return run;
}
