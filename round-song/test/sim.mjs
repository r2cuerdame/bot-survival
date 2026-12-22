import assert from 'node:assert/strict';
import { APEX, BAR, HALF, JUMP, answer, arc, createRun, obstacles, touches } from '../js/core.js';
import { STAGES } from '../js/stages.js';
import { PLANS, play } from './bots.mjs';

const RUNS = 400;
const GRID = 24;

function solve(stage) {
  const items = obstacles(stage);
  const last = (stage.bars.length * BAR + 1) * GRID;
  const len = Math.round(JUMP * GRID * 10) / 10;
  let states = new Map([[-1000, null]]);
  for (let g = 0; g <= last; g += 1) {
    const next = new Map();
    const t = g / GRID;
    const near = items.filter((o) => Math.abs(t - o.at) <= HALF);
    const keep = (start, path) => {
      if (near.every((o) => !touches(o.kind, arc(start / GRID, t)))) {
        const k = g - start > len ? -1000 : start;
        if (!next.has(k)) next.set(k, path);
      }
    };
    for (const [start, path] of states) {
      keep(start, path);
      if (g - start >= len) keep(g, [g / GRID, path]);
    }
    states = next;
    if (!states.size) return null;
  }
  const out = [];
  for (let p = [...states.values()][0]; p; p = p[1]) out.unshift(p[0]);
  return out;
}

function margin(stage) {
  const ok = (ms) => play(stage, answer(stage), { bias: ms }).done;
  let early = 0;
  let late = 0;
  while (ok(-early - 1)) early += 1;
  while (ok(late + 1)) late += 1;
  return [early, late];
}

for (const stage of STAGES) {
  assert(stage.bars.every((b) => [b.me, b.echo, b.tune].every((s) => s.length === 8)));
  const found = solve(stage);
  assert(found, `stage ${stage.id} has no solution`);
  assert(play(stage, found).done, `stage ${stage.id} solver path fails in the game rules`);
  const [early, late] = margin(stage);
  assert(early >= 90 && late >= 90, `stage ${stage.id} window ${early}/${late}`);
  const items = obstacles(stage);
  const count = (l, k) => items.filter((o) => o.lane === l && o.kind === k).length;
  const sec = ((createRun(stage).end + BAR) * 60) / stage.bpm;
  console.log(`stage ${stage.id}: solvable, solver taps ${found.length}, chart taps ${answer(stage).length}, window -${early}/+${late} ms, me log/spike ${count('me', 'log')}/${count('me', 'spike')}, shadow ${count('echo', 'log')}/${count('echo', 'spike')}, ${sec.toFixed(1)} s`);
  const row = {};
  for (const [name, plan] of Object.entries(PLANS)) {
    const r = play(stage, plan(stage));
    row[name] = r.done ? 'clear' : `${r.fail.item.lane}/${r.fail.item.kind} at ${((r.fail.t / r.end) * 100).toFixed(0)}%`;
  }
  console.log(' exact:', JSON.stringify(row));
  const rate = (name, opt) => {
    let n = 0;
    for (let s = 1; s <= RUNS; s += 1) n += play(stage, PLANS[name](stage), { ...opt, seed: s * 7919 + stage.id }).done;
    return n / RUNS;
  };
  const both = [20, 40, 60, 80, 100].map((sigma) => `${sigma}ms ${(rate('both', { sigma }) * 100).toFixed(1)}%`);
  console.log(` both lanes, ${RUNS} runs per timing error:`, both.join(', '));
  assert(play(stage, PLANS.both(stage)).done);
  assert(rate('both', { sigma: 40 }) > 0.9);
  for (const name of ['everyBeat', 'everyHalfBeat', 'nonstop', 'neverTaps']) assert(!play(stage, PLANS[name](stage)).done, `${name} clears ${stage.id}`);
  if (stage.echo) {
    for (const name of ['ignoresShadow', 'onlyShadow', 'helpsShadowTooLate']) {
      assert(!play(stage, PLANS[name](stage)).done, `${name} clears ${stage.id}`);
      assert.equal(rate(name, { sigma: 40 }), 0);
    }
    const r = play(stage, PLANS.ignoresShadow(stage));
    assert.equal(r.fail.item.lane, 'echo');
    assert(r.fail.item.doomed);
  } else {
    assert(play(stage, PLANS.ignoresShadow(stage)).done);
  }
  if (items.some((o) => o.kind === 'spike')) assert(!play(stage, PLANS.ignoresSpikes(stage)).done);
}

const s2 = STAGES[1];
const a = createRun(s2);
a.advance(0.1);
const start = a.tap(0.123);
for (let t = 0; t < JUMP; t += 0.01) assert.equal(a.echoHeight(start + BAR + t).toFixed(9), a.height(start + t).toFixed(9));
assert.equal(a.tap(0.5), null);
assert.equal(a.tap(start + JUMP - 0.1), start + JUMP);

for (const fps of [20, 60, 144]) {
  const run = createRun(STAGES[2]);
  const taps = answer(STAGES[2]).slice();
  for (let t = -BAR; !run.done && !run.fail; t += 112 / 60 / fps) {
    while (taps.length && taps[0] <= t) run.tap(taps.shift());
    run.advance(t - 0.06);
  }
  assert(run.done === (fps > 20) || run.done, `fps ${fps}`);
  console.log(`stage 3 at ${fps} fps: ${run.done ? 'clear' : `fail at ${run.fail.t}`}`);
}
console.log('SIM_PASS', `apex ${APEX} beat`);
