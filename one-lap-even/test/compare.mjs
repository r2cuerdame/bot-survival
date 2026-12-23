import { createGame as spin, SETS, SLOTS, slotDur } from '../../one-lap/js/core.js';
import { run, BOTS, rng } from './bots.mjs';

const mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
const mean = (x) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);

function old(sd, seed, limit = 1200) {
  const { gauss } = rng(seed);
  const g = spin();
  g.start(0, 1);
  let t = 0.9;
  let back = 0;
  let base = 1;
  let born = 1;
  const seen = new Map();
  const flow = [];
  const lost = [];
  while (t < limit) {
    t += 0.005;
    const s = g.state;
    for (const e of g.advance(t)) if (e.type === 'dead') {
      lost.push(e.t - s.t0);
      back = e.t + 0.55 + 4 * slotDur(s.set);
    }
    if (s.phase === 'done') break;
    if (s.phase === 'dead') {
      if (t >= back - 4 * slotDur(s.set)) g.start(s.set, back);
      continue;
    }
    if (s.t0 !== base) {
      base = s.t0;
      seen.clear();
    }
    if (s.phase !== 'run') continue;
    const k = Math.round(g.phaseAt(t));
    if (k >= 0 && flow[flow.length - 1]?.k !== k) flow.push({ k, n: s.spikes.size });
    for (const q of [k, k + 1]) {
      if (q < 0) continue;
      if (!seen.has(q)) {
        if (t < g.slotTime(q) - 0.13) continue;
        const bar = Math.floor(q / SLOTS);
        const slot = q % SLOTS;
        const go = g.duties(bar).includes(slot) || (bar >= s.offerBar && s.offers[0] === slot);
        seen.set(q, go ? (Math.max(-3, Math.min(3, gauss())) * sd) / 1000 : null);
      }
      const e = seen.get(q);
      if (e !== null && t >= g.slotTime(q) + e) {
        seen.set(q, null);
        g.tap(g.slotTime(q) + e);
      }
    }
  }
  return { t: t - 1, flow, lost, falls: g.state.stats.falls, jumps: g.state.stats.jumps, end: g.state.phase };
}

function grown(bot, sd, seed) {
  const r = run(bot, { sd, seed });
  const lost = [];
  let from = 1;
  for (const e of r.log) {
    if (e.type === 'round') from = e.t;
    if (e.type === 'dead') lost.push(e.t - from);
  }
  return { t: r.t, flow: r.flow, lost, falls: r.g.state.stats.falls, jumps: r.g.state.stats.jumps, end: r.end, soil: r.g.state.stats.lost };
}

const rows = [];
const N = 60;
for (const sd of [0, 25, 45]) {
  const list = [['회전판 (꽃을 따라감)', (i) => old(sd, i)], ...['3개씩', '5개씩', '7개씩', '계속 벌이기'].map((n) => [`성장판 ${n}`, (i) => grown(BOTS[n], sd, i)])];
  for (const [name, go] of list) {
    const all = [...Array(N)].map((_, i) => go(i + 1));
    const flow = all.flatMap((a) => a.flow.map((f) => f.n));
    rows.push({ 판: name, '흔들림 ms': sd, '완주': `${all.filter((a) => a.end === 'done').length}/${N}`, '시간 중앙 s': Math.round(mid(all.map((a) => a.t))), '실패 평균': +mean(all.map((a) => a.falls)).toFixed(1), '실패 한 번에 잃는 시간 s': +mean(all.flatMap((a) => a.lost)).toFixed(1), '활성 가시 평균': +mean(flow).toFixed(1), '활성 가시 최대': Math.max(...flow), '초당 점프': +mean(all.map((a) => a.jumps / a.t)).toFixed(2) });
  }
}
console.table(rows);
const line = (f) => f.map((x) => x.n).join('');
console.log('활성 가시 흐름, 한 글자 = 한 칸');
console.log('회전판', line(old(0, 1).flow));
for (const n of ['3개씩', '5개씩', '계속 벌이기']) console.log(n, line(run(BOTS[n], { seed: 1 }).flow));
