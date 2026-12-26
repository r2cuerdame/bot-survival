import { solve, solveFrom } from './core.js';
import { STAGES } from './stages.js';

function precomputeInitial() {
  const table = {};
  for (let idx = 0; idx < STAGES.length; idx++) {
    const slow = solve(STAGES[idx], { fast: false, maxStates: 80000 });
    const fast = solve(STAGES[idx], { fast: true, maxStates: 80000 });
    table[`${idx}:0`] = slow && slow.solved ? slow.slides : [];
    table[`${idx}:1`] = fast && fast.solved ? fast.slides : [];
  }
  return table;
}

self.addEventListener('message', ev => {
  const msg = ev.data || {};
  if (msg.type === 'precompute') {
    self.postMessage({ type: 'precomputed', table: precomputeInitial() });
    return;
  }
  if (msg.type === 'solve') {
    const sol = solveFrom(msg.core, {
      fast: Boolean(msg.fast),
      slidesThisTick: msg.slidesThisTick || 0,
      maxStates: msg.maxStates || 80000
    });
    self.postMessage({
      type: 'solved',
      reqId: msg.reqId,
      runId: msg.runId,
      fast: Boolean(msg.fast),
      solved: Boolean(sol && sol.solved),
      slides: sol && sol.solved ? sol.slides : []
    });
  }
});
