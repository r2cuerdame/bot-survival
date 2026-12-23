import fs from 'node:fs';
import { SETS, SLOTS, slotDur } from '../js/core.js';

const near = (x, q) => x.sort((a, b) => a - b)[Math.min(x.length - 1, Math.floor(x.length * q))];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const out = [];
for (const file of process.argv.slice(2)) {
  const { rows, gaps } = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let set = 0; set < SETS.length; set++) {
    const list = rows.filter((r) => r.set === set && r.k >= 0);
    const d = slotDur(set);
    const seen = (r, at) => at[0] >= 0 && at[0] <= r.W && at[1] >= 0 && at[1] <= r.H;
    let walk = 0;
    for (let i = 1; i < list.length; i++) walk += dist(list[i].rabbit, list[i - 1].rabbit);
    const xs = list.map((r) => r.rabbit[0]);
    const ys = list.map((r) => r.rabbit[1]);
    const thorns = [];
    const flowers = [];
    const from = new Map();
    const hit = { rabbit: 0, word: 0, flower: 0, any: 0, out: 0 };
    let total = 0;
    for (const r of list) {
      for (const [kind, items] of [['s', r.spikes], ['f', r.offers]]) for (const it of items) {
        const first = kind === 's' ? Math.floor(it.born / SLOTS) + 1 : it.bar;
        const lap = Math.floor((r.k - it.slot) / SLOTS) + 1;
        const q = Math.max(first, lap, 0) * SLOTS + it.slot;
        const id = `${kind}${q}${kind === 'f' ? `/${it.bar}` : ''}`;
        const e = from.get(id) || { at: null, last: 0, due: r.run + q * d, kind };
        if (!seen(r, it.at)) e.at = null;
        else if (e.at === null) e.at = r.t;
        e.last = r.t;
        from.set(id, e);
        const ahead = q - r.k;
        if (kind !== 's' || ahead < 0 || ahead > 3) continue;
        total++;
        const o = {
          out: !seen(r, it.at),
          rabbit: dist(it.at, r.rabbit) < 27 * r.u,
          word: r.marks.some((m) => Math.abs(m[1] - it.at[0]) < m[3] / 2 + 10 * r.u && Math.abs(m[2] - it.at[1]) < m[4] / 2 + 10 * r.u),
          flower: r.offers.some((f) => dist(f.at, it.at) < 23 * r.u),
        };
        for (const n in o) if (o[n]) hit[n]++;
        if (o.rabbit || o.word || o.flower) hit.any++;
      }
    }
    for (const e of from.values()) if (e.at !== null && e.due - e.last < 0.05) (e.kind === 's' ? thorns : flowers).push(e.due - e.at);
    const pc = (n) => +((n / total) * 100).toFixed(1);
    const g = gaps.filter((x) => x[2] === set).map((x) => x[0]);
    const spin = Math.abs(list[0].tilt - Math.PI * 2 * Math.round(list[0].tilt / Math.PI / 2)) < 1e-6 && Math.max(...xs) - Math.min(...xs) < 1;
    out.push({
      file: file.split(/[\\/]/).pop().replace('.json', ''), set: SETS[set].name,
      'rabbit px/s': Math.round(walk / (list.at(-1).t - list[0].t)), 'x range': Math.round(Math.max(...xs) - Math.min(...xs)), 'y range': Math.round(Math.max(...ys) - Math.min(...ys)),
      'tilt max': +Math.max(...list.map((r) => Math.abs(((r.tilt * 180) / Math.PI + 540) % 360 - 180))).toFixed(1),
      'rim px/s': spin ? Math.round((Math.PI / 4 / d) * list[0].R) : 0,
      'thorn lead min': +(Math.min(...thorns)).toFixed(2), 'thorn lead p50': +near(thorns, 0.5).toFixed(2), 'flower lead min': +Math.min(...flowers).toFixed(2),
      'hid rabbit%': pc(hit.rabbit), 'word%': pc(hit.word), 'flower%': pc(hit.flower), 'any%': pc(hit.any), 'off%': pc(hit.out),
      'cam px': +Math.max(...list.map((r) => Math.hypot(...r.jolt) + (r.zoom - 1) * r.R)).toFixed(1),
      p50: +near(g, 0.5).toFixed(1), max: +Math.max(...g).toFixed(1),
    });
  }
}
console.table(out);
