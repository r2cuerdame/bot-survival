import { createGame, BAR, SLOT } from '../js/core.js';
import { createGame as before } from '../../one-lap-cue/js/core.js';
import * as rulesNow from '../js/core.js';
import * as rulesOld from '../../one-lap-cue/js/core.js';
import { run, BOTS } from './bots.mjs';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};
const mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
const pct = (x) => Math.round(x * 100);
export const lean = (land) => {
  const sum = land.reduce((a, b) => a + b, 0);
  const at = land.map((n, i) => [n * Math.cos((i / land.length) * 2 * Math.PI), n * Math.sin((i / land.length) * 2 * Math.PI)]);
  return sum ? Math.hypot(at.reduce((a, b) => a + b[0], 0), at.reduce((a, b) => a + b[1], 0)) / sum : 0;
};

const names = ['BPM', 'SLOT', 'AIR', 'EDGE', 'REACH', 'PERFECT', 'GOAL', 'CAP', 'DROP', 'LEAD'];
ok(names.every((n) => rulesNow[n] === rulesOld[n]) && String(rulesNow.RINGS) === String(rulesOld.RINGS) && String(rulesNow.STEPS) === String(rulesOld.STEPS), `same constants: ${names.map((n) => `${n} ${+rulesNow[n].toFixed(3)}`).join(', ')}`);

function play(make, bot, sd, seed) {
  const grown = [];
  let last = null;
  const watch = (g) => {
    const s = g.state;
    const id = `${s.phase}/${s.t0}`;
    if (last && last.phase === 'run' && s.phase === 'drop' && last.bars !== s.bars) {
      const was = last.land.map((n, i) => n + last.pile[i]);
      grown.push({ from: last.bars, to: s.bars, was, now: [...s.land], live: s.spikes.size, t: s.t0 });
    }
    last = { id, phase: s.phase, bars: s.bars, land: [...s.land], pile: [...s.pile] };
  };
  const r = run(bot, { sd, seed, watch, make });
  const text = r.log.map((e) => JSON.stringify({ ...e, layer: undefined })).join('\n');
  return { r, grown, text, end: lean(r.g.state.land), land: [...r.g.state.land] };
}

const rows = [];
let same = 0;
let total = 0;
let events = 0;
let shape = true;
let live = 0;
for (const name of ['3개씩', '5개씩', '7개씩', '계속 벌이기']) for (const sd of [0, 45]) {
  const list = [];
  for (let seed = 1; seed <= 40; seed++) {
    const a = play(before, BOTS[name], sd, seed);
    const b = play(createGame, BOTS[name], sd, seed);
    total++;
    events += b.r.log.length;
    if (a.text === b.text && a.r.t === b.r.t && a.r.end === b.r.end) same++;
    for (const g of b.grown) {
      live = Math.max(live, g.live);
      if (!g.now.every((n, i) => n === g.was[i % g.was.length])) shape = false;
    }
    list.push([a, b]);
  }
  const pick = (i, to, key) => pct(mid(list.flatMap((p) => p[i].grown.filter((g) => g.to === to).map((g) => lean(g[key])))));
  const top = (i, to, key) => pct(Math.max(...list.flatMap((p) => p[i].grown.filter((g) => g.to === to).map((g) => lean(g[key])))));
  rows.push({ 봇: name, 흔들림: sd, '1→2 직전': pick(1, 2, 'was'), '2마디 원본': pick(0, 2, 'now'), '2마디 균등': pick(1, 2, 'now'), '4마디 원본': pick(0, 4, 'now'), '4마디 균등': pick(1, 4, 'now'), '4마디 균등 최대': top(1, 4, 'now'), '완주 원본': pct(mid(list.map((p) => p[0].end))), '완주 균등': pct(mid(list.map((p) => p[1].end))), '완주 원본 최대': pct(Math.max(...list.map((p) => p[0].end))), '완주 균등 최대': pct(Math.max(...list.map((p) => p[1].end))), '완주 때 되풀이 몫': pct(mid(list.map((p) => 1 - p[0].land.reduce((x, y) => x + y, 0) / p[1].land.reduce((x, y) => x + y, 0)))), '시간 s': Math.round(mid(list.map((p) => p[1].r.t))), 실패: mid(list.map((p) => p[1].r.g.state.stats.falls)) });
}
ok(same === total, `same input, same game: ${same}/${total} runs give identical taps, clears, falls, drops and times (${events} events)`);
ok(shape && live === 0, `every growth repeats the old lap, live thorns at growth ${live}`);
console.log('치우침 % (0 = 균형, 100 = 한 점에 몰림), 중앙값');
console.table(rows);

const ways = { '끝에 붙이기 (원본)': (o, n) => Array.from({ length: n }, (_, i) => o[i] ?? 0), '되풀이 (이 판)': (o, n) => Array.from({ length: n }, (_, i) => o[i % o.length]), '벌리기 i→2i': (o, n) => Array.from({ length: n }, (_, i) => (i % 2 ? 0 : o[i / 2])), '마디에 번갈아': (o, n) => {
  const out = new Array(n).fill(0);
  let turn = 0;
  o.forEach((v, i) => v && (out[i + (turn++ % 2) * o.length] = v));
  return out;
} };
const beats = (land) => land.flatMap((v, i) => (v ? [i] : []));
const gaps = (land) => {
  const b = beats(land);
  return b.map((x, i) => (b[(i + 1) % b.length] - x + land.length) % land.length || land.length);
};
const table = [];
const worlds = Array.from({ length: 40 }, (_, i) => play(createGame, BOTS['5개씩'], 0, i + 1).grown).flat();
for (const [name, go] of Object.entries(ways)) {
  const out = worlds.map((g) => ({ o: g.was, n: go(g.was, g.was.length * 2) }));
  const keep = (f) => pct(out.filter(f).length / out.length);
  table.push({ 방식: name, '자란 직후 치우침 %': pct(mid(out.map((x) => lean(x.n)))), '최대 %': pct(Math.max(...out.map((x) => lean(x.n)))), '마디 안 박 자리 그대로 %': keep((x) => beats(x.n).every((b) => x.o[b % x.o.length] && x.n[b] === x.o[b % x.o.length])), '이어지는 순서·간격 그대로 %': keep((x) => {
    const a = gaps(x.o).join();
    const b = gaps(x.n).join();
    return b === a || b === `${a},${a}`;
  }), '내가 안 뛴 굴곡': pct(mid(out.map((x) => 1 - x.o.filter(Boolean).length / beats(x.n).length))) + '%' });
}
console.table(table);
console.log(`한 칸 ${(SLOT * 1000).toFixed(0)}ms, 한 마디 ${BAR}칸`);
console.log(bad ? `EVEN_FAIL ${bad}` : 'EVEN_PASS');
process.exitCode = bad ? 1 : 0;
