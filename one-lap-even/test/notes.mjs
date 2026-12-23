import { createGame, SLOT, BAR } from '../js/core.js';
import { createMusic } from '../js/music.js';
import { createGame as before } from '../../one-lap-cue/js/core.js';
import { run, BOTS } from './bots.mjs';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};
const mean = (x) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);

function listen(make, seed) {
  let now = 0;
  const heard = [];
  const gain = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect: (x) => x });
  const source = () => {
    const s = { playbackRate: { value: 1 }, connect: (x) => x, stop() {}, start(t) { heard.push([s.buffer, t]); } };
    return s;
  };
  const music = createMusic({ context: { get currentTime() { return now; }, createGain: gain, createBufferSource: source }, bus: gain }, new Proxy({}, { get: (_, k) => k }));
  let t0 = 0;
  const grown = [];
  let last = null;
  const watch = (g, t) => {
    now = t;
    const s = g.state;
    if (!t0) music.start(g, s.t0, 0);
    if (last && last.phase === 'run' && s.phase === 'drop' && last.bars !== s.bars) grown.push({ from: last.bars, to: s.bars, at: s.t0, next: s.plan.next, land: s.land.slice(0, last.bars * BAR), s0: s.s0 });
    last = { phase: s.phase, bars: s.bars };
    t0 = s.t0;
    music.tick();
  };
  run(BOTS['5개씩'], { seed, watch, make });
  return grown.map((g) => {
    const lap = (from, bars) => [...new Set(heard.filter(([n, t]) => /^soil\d_/.test(n) && t > from - 0.01 && t < from + bars * BAR * SLOT - 0.01).map(([, t]) => Math.round((t - from) / SLOT)))].sort((a, b) => a - b);
    const want = (bars) => Array.from({ length: bars * BAR }, (_, i) => i).filter((i) => g.land[(g.s0 + i) % g.land.length]);
    return { ...g, drop: lap(g.at, 2), wantDrop: want(2) };
  });
}

let fit = 0;
let all = 0;
const count = { old: [], now: [] };
for (let seed = 1; seed <= 20; seed++) {
  const a = listen(before, seed);
  const b = listen(createGame, seed);
  b.forEach((g, i) => {
    all++;
    if (g.drop.join() === g.wantDrop.join()) fit++;
    count.old.push(a[i].drop.length);
    count.now.push(g.drop.length);
  });
}
ok(fit === all, `right after growing, terrain notes sit on the same beats as the lap before: ${fit}/${all}`);
console.log(`자란 직후 2마디의 굴곡 음 수 평균: 원본 ${mean(count.old).toFixed(1)}, 균등 ${mean(count.now).toFixed(1)}`);
console.log(bad ? 'NOTES_FAIL' : 'NOTES_PASS');
process.exitCode = bad ? 1 : 0;
