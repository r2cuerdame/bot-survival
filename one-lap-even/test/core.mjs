import { createGame, SLOT, AIR, REACH, BAR, STEPS, GOAL, worth } from '../js/core.js';
import { run, BOTS } from './bots.mjs';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};
const fresh = () => {
  const g = createGame();
  g.start(0);
  return g;
};
const to = (g, k, d = 0) => g.advance(g.slotTime(k) + d);
const hop = (g, k, d = 0) => {
  const r = g.tap(g.slotTime(k) + d);
  return r;
};

{
  const g = fresh();
  ok(hop(g, 2).kind === 'plant' && g.state.spikes.has(2), 'a jump on empty ground grows a thorn');
  to(g, 9.5);
  ok(g.state.phase === 'run' && g.layer(2) === 0, 'the new thorn does not hurt in the lap it was born');
  const r = hop(g, 10);
  const e = to(g, 10, AIR / 2 + 0.001);
  ok(r.kind === 'clear' && !g.state.spikes.has(2) && g.layer(2) === 1, 'jumping it next lap removes it and adds one layer');
  ok(g.state.spikes.size === 0 && e.some((x) => x.type === 'commit'), 'the clearing jump grows nothing, zero thorns commits the drop');
  ok(hop(g, 10, 0.145)?.kind === 'free' && g.state.spikes.size === 0, 'a second tap in the cleared slot grows nothing');
  ok(hop(g, 12).kind === 'free' && g.state.spikes.size === 0, 'jumps between the last clear and the drop are free');
  to(g, 16, 0.001);
  ok(g.state.phase === 'drop' && Math.abs(g.state.t0 - 16 * SLOT) < 1e-9 && g.state.total === 1, 'the drop starts on the next bar line');
}
for (const [ms, live] of [[84, true], [-84, true], [86, false], [-86, false]]) {
  const g = fresh();
  hop(g, 3);
  hop(g, 11, ms / 1000);
  to(g, 11.9);
  ok((g.state.phase === 'run') === live, `${ms} ms ${live ? 'clears' : 'falls'} (reach ${Math.round(REACH * 1000)})`);
}
{
  const g = fresh();
  hop(g, 3);
  hop(g, 4);
  hop(g, 11, 0.08);
  to(g, 12.9);
  ok(g.state.phase === 'dead' && g.state.deadAt > g.slotTime(12), 'one jump never clears two neighbours');
}
{
  let both = 0;
  for (let e = -0.139; e < 0.139; e += 0.001) {
    const near = [-1, 0, 1].filter((q) => Math.abs(e - q * SLOT) <= REACH).length;
    if (near > 1) both++;
  }
  ok(both === 0 && SLOT > AIR, `slot ${Math.round(SLOT * 1000)} ms, jump ${AIR * 1000} ms, windows never overlap`);
}
{
  const g = fresh();
  for (let k = 0; k < 7; k++) hop(g, k);
  ok(g.state.phase === 'run' && g.crowd(0) === 7, 'seven thorns in one bar still run');
  hop(g, 7);
  ok(g.state.phase === 'dead' && g.advance(g.slotTime(7)).some((e) => e.full), 'the eighth fills the bar and falls');
}
{
  const g = fresh();
  hop(g, 1);
  hop(g, 5);
  hop(g, 9);
  to(g, 9.6);
  ok(g.layer(1) === 1, 'soil is on the ground during the round');
  hop(g, 11);
  to(g, 14);
  const s = g.state;
  ok(s.phase === 'dead' && g.layer(1) === 0 && s.total === 0 && s.land.every((n) => n === 0), 'a fall takes back only this round');
  g.retry(100);
  ok(s.phase === 'run' && s.spikes.size === 0 && s.cleared === 0, 'retry starts from the last settled planet');
}
{
  const drops = [];
  const watch = (g) => {
    const s = g.state;
    if (s.phase !== 'drop' || drops.at(-1)?.t === s.t0) return;
    drops.push({ t: s.t0, bars: s.bars, land: [...s.land], slot: s.s0, total: s.total });
  };
  const a = run(BOTS['5개씩'], { seed: 3, watch });
  ok(a.end === 'done' && a.g.state.stats.falls === 0, `exact play finishes in ${a.t.toFixed(0)} s with rings ${drops.map((d) => d.bars).join(' ')}`);
  ok(drops.every((d) => { const x = (d.t - 1) / SLOT / BAR; return Math.abs(x - Math.round(x)) < 1e-6; }), 'every drop sits on the same bar grid from start to end');
  ok(drops.every((d) => d.slot % BAR === 0), 'every drop starts at the first slot of a bar');
  ok(drops.every((d, i) => !i || drops[i - 1].land.every((n, j) => d.land[j] >= n)), 'old ground keeps its slot when the ring grows');
  const grew = drops.filter((d, i) => d.bars > (i ? drops[i - 1].bars : 1));
  ok(grew.map((d) => d.bars).join() === '2,4' && grew.every((d) => d.land.every((n, j) => n === d.land[j % (d.bars * 4)])), 'rings go 1, 2, 4 bars and every new bar repeats the old lap');
  ok(drops.at(-1).total >= GOAL && drops.at(-1).bars === 4, `ends on the 4-bar planet with ${drops.at(-1).total}`);
}
{
  const g = fresh();
  for (const k of [0, 2, 3, 6]) hop(g, k);
  for (const k of [8, 10, 11, 14]) hop(g, k);
  to(g, 24, 0.001);
  const s = g.state;
  ok(s.bars === 2 && s.total === 10 && s.land.join('') === '1011001010110010', `one bar grows to ${s.land.join('')}`);
  ok(s.spikes.size === 0 && s.heaps.length === 4 && s.cleared === 4 && s.pile.every((n) => n === 0), 'no thorns while growing, repeated ground adds no score, heaps or pile');
  to(g, 40);
  hop(g, 9 + 16);
  const before = s.land.join('');
  to(g, 9 + 16 + 17);
  ok(s.phase === 'dead' && s.land.join('') === before && s.bars === 2, 'a fall after growing keeps the settled repeated ground');
}
{
  const mash = run(BOTS['모든 칸 연타'], { retry: false });
  ok(mash.end === 'dead' && mash.g.state.total === 0, 'tapping every slot falls in the first lap');
  for (const bars of [2, 4]) {
    const g = fresh();
    g.state.total = STEPS[bars === 2 ? 0 : 1];
    g.state.bars = bars;
    g.state.land = new Array(bars * 8).fill(0);
    g.state.pile = new Array(bars * 8).fill(0);
    for (let k = 0; k < bars * 8 && g.state.phase === 'run'; k++) hop(g, k);
    ok(g.state.phase === 'dead', `tapping every slot falls on the ${bars}-bar planet`);
  }
  ok(worth(1) === 1 && worth(8) === 36 && worth(20) === 36, 'one round is worth 1 to 36');
}
{
  const g = createGame();
  g.start(0);
  g.state.land = new Array(8).fill(9);
  hop(g, 2);
  hop(g, 10, 0.08);
  to(g, 10.9);
  const h = createGame();
  h.start(0);
  hop(h, 2);
  hop(h, 10, 0.08);
  to(h, 10.9);
  ok(g.state.phase === h.state.phase && g.state.cleared === h.state.cleared, 'judging is the same on tall and flat ground');
}
{
  const g = fresh();
  g.advance(60);
  ok(g.state.phase === 'run', 'doing nothing never falls');
}
console.log(bad ? `CORE_FAIL ${bad}` : 'CORE_PASS');
process.exit(bad ? 1 : 0);
