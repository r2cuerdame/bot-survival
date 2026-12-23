import { SLOT } from '../js/core.js';
import { press, layout, createTake, REST } from '../js/take.js';
import { BOTS, HABITS, run, rng } from './bots.mjs';

const mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
const seeds = +(process.argv[2] || 30);
const tries = 10;
export function attempt(rings, sd, seed, graze) {
  const { gauss } = rng(seed);
  const t = createTake(rings, { graze });
  t.start(0);
  for (const x of t.state.map.thorns) t.tap(x.k * SLOT + (Math.max(-3, Math.min(3, gauss())) * sd) / 1000);
  t.advance((t.state.map.end + REST + 1) * SLOT);
  return t.state;
}
const rows = [];
for (const [name, bot] of [...Object.entries(BOTS).filter((b) => !b[1].mash), ...Object.entries(HABITS)]) {
  const made = [...Array(seeds)].map((_, i) => run(bot, { sd: 25, seed: i + 1, limit: 2400 }).g.state).filter((s) => s.phase === 'done');
  const raw = mid(made.map((s) => s.rings.reduce((a, r) => a + r.bars, 0)));
  const sets = made.map((s) => press(s.rings));
  const row = { 봇: name, 판: mid(made.map((s) => s.rings.length)), 홈: mid(sets.map((r) => r.length)), '합치기 전 마디': raw, 음: mid(sets.map((r) => layout(r).thorns.length)), '녹음 s': Math.round(mid(sets.map((r) => (layout(r).end + REST) * SLOT))), '최장 s': Math.round(Math.max(...sets.map((r) => (layout(r).end + REST) * SLOT))) };
  for (const [label, graze] of [['한 번 걸리면 끝', 0], ['스침 = 흠집', 0.12]]) for (const sd of [0, 25, 45]) {
    let win = 0;
    sets.forEach((r, i) => { for (let q = 0; q < tries; q++) win += attempt(r, sd, i * 100 + q + 1, graze).passed ? 1 : 0; });
    row[`${label} ${sd}`] = `${Math.round((100 * win) / sets.length / tries)}%`;
  }
  rows.push(row);
}
console.table(rows);
