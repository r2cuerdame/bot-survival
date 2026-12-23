import { BOTS, run } from './bots.mjs';

const mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
const rows = [];
const seeds = +(process.argv[2] || 40);
for (const [name, bot] of Object.entries(BOTS)) for (const sd of [0, 25, 45]) {
  const n = bot.mash ? 3 : seeds;
  const all = [...Array(n)].map((_, i) => run(bot, { sd, seed: i + 1, limit: bot.mash ? 180 : 2400 }));
  const win = all.filter((a) => a.end === 'done');
  rows.push({ 봇: name, '흔들림 ms': sd, 완주: `${win.length}/${n}`, '시간 중앙 s': win.length ? Math.round(mid(win.map((a) => a.t))) : '-', '느린 10% s': win.length ? Math.round(win.map((a) => a.t).sort((a, b) => a - b)[Math.floor(win.length * 0.9)]) : '-', '실패 중앙': mid(all.map((a) => a.g.state.stats.falls)), '점수 중앙': mid(all.map((a) => a.g.state.total)), '드롭 수': mid(all.map((a) => a.g.state.rounds.length)), '최대 가시': Math.max(...all.map((a) => Math.max(...a.flow.map((f) => f.n)))) });
}
console.table(rows);
