import { SLOT } from '../js/core.js';
import { createMusic, chordAt, noteAt } from '../js/music.js';
import { run, BOTS } from './bots.mjs';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};
const node = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, playbackRate: {}, connect: (x) => x, start() {}, stop() {} });
const TONES = [[9, 0, 4, 7], [5, 9, 0, 4], [0, 7, 4], [7, 11, 2]];
const moods = new Set();
for (const [name, sd] of [['하나씩', 0], ['3개씩', 45], ['5개씩', 45], ['7개씩', 45], ['계속 벌이기', 45]]) {
  let now = 0;
  const asked = new Set();
  const bank = new Proxy({}, { get: (_, k) => (asked.add(k), {}) });
  const music = createMusic({ context: { get currentTime() { return now; }, createGain: node, createBufferSource: node }, bus: node }, bank);
  const log = music.record();
  let phase = '';
  let t0 = 0;
  const watch = (g, t) => {
    now = t;
    const s = g.state;
    if (!t0) music.start(g, s.t0, 0);
    if (s.phase === 'dead' && phase !== 'dead') music.stop();
    if (phase === 'dead' && s.phase === 'run') music.start(g, s.t0, 4);
    t0 = s.t0;
    phase = s.phase;
    music.tick();
  };
  const r = run(BOTS[name], { sd, seed: 2, limit: 700, watch });
  let mid = 0;
  let grid = 0;
  for (let i = 1; i < log.length; i++) {
    const d = log[i].t - log[i - 1].t;
    if (d > 0.3 || r.log.some((e) => e.type === 'dead' && e.t > log[i - 1].t - 0.2 && e.t < log[i].t)) continue;
    if (Math.abs(d - SLOT / 2) > 1e-6) grid++;
    if (log[i].s16 && ['bars', 'key', 'bass', 'voice', 'chord', 'heat'].some((n) => log[i][n] !== log[i - 1][n])) mid++;
  }
  for (const m of log) moods.add(`${m.key} bass${m.bass} voice${m.voice}`);
  ok(!mid && !grid && log.length > 200, `${name}: ${log.length} steps, changes inside a bar ${mid}, off the 108 grid ${grid}, falls ${r.g.state.stats.falls}, drops ${r.g.state.rounds.length}`);
}
ok(moods.size >= 7, `variations heard: ${[...moods].join(', ')}`);
let off = 0;
for (const key of ['minor', 'major']) for (const bars of [1, 2, 4]) for (let s = 0; s < bars * 7; s++) {
  const c = chordAt(key, bars, Math.floor(s / 7));
  if (!TONES[c].includes(noteAt(c, s % 7) % 12)) off++;
}
ok(!off, 'every degree sings a note of its chord');
console.log(bad ? `MUSIC_FAIL ${bad}` : 'MUSIC_PASS');
process.exit(bad ? 1 : 0);
