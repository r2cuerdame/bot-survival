import { SLOT, BAR } from '../js/core.js';
import { chordAt, noteAt } from '../js/music.js';
import { BOTS, HABITS, run } from './bots.mjs';

const OLD = [1, 2, 3, 2, 4, 3, 5, 4];
const seeds = 12;
const names = Object.keys(HABITS);
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const label = (m) => NOTE[m % 12] + (Math.floor(m / 12) - 1);

function melody(rings, how) {
  const out = [];
  let at = 0;
  for (const r of rings) {
    for (const [s, d] of r.notes) {
      const c = chordAt(r.key, r.bars, s >> 3);
      out.push({ k: at + s, slot: s % BAR, bar: s >> 3, bars: r.bars, c, m: noteAt(c, how === 'old' ? OLD[s % BAR] + ((s >> 3) % 2) : d) });
    }
    at += r.bars * BAR;
  }
  return out;
}

function grams(line) {
  const g = new Map();
  for (let i = 2; i < line.length; i++) {
    const id = `${line[i - 1].m - line[i - 2].m},${line[i].m - line[i - 1].m}`;
    g.set(id, (g.get(id) || 0) + 1 / (line.length - 2));
  }
  return g;
}
const share = (a, b) => [...a].reduce((s, [k, v]) => s + Math.min(v, b.get(k) || 0), 0);
function same(a, b) {
  let n = 0;
  let hit = 0;
  for (const x of a) for (const y of b) if (x.slot === y.slot && x.c === y.c && x.bar % 2 === y.bar % 2) {
    n++;
    hit += x.m === y.m ? 1 : 0;
  }
  return n ? hit / n : null;
}

const made = Object.fromEntries(names.map((n) => [n, [...Array(seeds)].map((_, i) => run(HABITS[n], { seed: i + 1 + 50 * names.indexOf(n), limit: 900 })).filter((r) => r.end === 'done').map((r) => r.g.state.rings)]));
for (const how of ['old', 'new']) {
  const lines = Object.fromEntries(names.map((n) => [n, made[n].map((r) => melody(r, how))]));
  const row = (f) => {
    const v = [];
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) for (const a of lines[names[i]]) for (const b of lines[names[j]]) {
      const x = f(a, b);
      if (x !== null) v.push(x);
    }
    return v.length ? `${Math.round((100 * v.reduce((a, b) => a + b, 0)) / v.length)}%` : '-';
  };
  console.log(`\n${how === 'old' ? '전 (칸 자리로 고정)' : '후 (앞 음과의 간격으로)'}  같은 칸·같은 화음에서 같은 음 ${row(same)} · 이어지는 세 음 모양 겹침 ${row((a, b) => share(grams(a), grams(b)))}`);
  for (const n of names) console.log(n.padEnd(7), `${lines[n].length}/${seeds}`, lines[n][0].slice(0, 22).map((x) => label(x.m)).join(' '));
}
