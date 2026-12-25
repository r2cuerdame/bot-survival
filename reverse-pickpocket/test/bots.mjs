import { pathToFileURL } from 'node:url';
import { Game, ITEMS, RULE } from '../js/core.js';

const DT = 1 / 120;
const N = +(process.argv[2] || 1000);
const base = +(process.argv[3] || 5000);

const hold = () => () => true;
const beat = (on, off, phase = 0) => () => (g) => (g.time + phase) % (on + off) < on;
const still = () => () => false;

export function watcher({ delay, spread = 0.05, trust = 'lift', gamble = false }) {
  return (rnd) => {
    let queue = [], last = null, mode = 'front';
    return (g) => {
      if (g.mode !== last) {
        last = g.mode;
        queue.push([g.time + delay + (rnd() * 2 - 1) * spread, g.mode]);
      }
      while (queue.length && queue[0][0] <= g.time) mode = queue.shift()[1];
      if (g.empty) return false;
      const bold = trust === 'nose' || (trust === 'grow' && g.index < 3);
      const danger = !bold ? ['lift', 'nose', 'look', 'feint'] : ['nose', 'look'];
      if (!danger.includes(mode)) return true;
      if (gamble && g.hand === 1 && mode !== 'look' && (1 - g.fill) * g.item.need < 0.16) return true;
      return false;
    };
  };
}

function noise(seed) {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

export function run(make, rule = RULE, n = N) {
  const t = { clear: 0, caught: 0, late: 0, items: 0, time: 0, close: 0, slips: 0 };
  for (let i = 0; i < n; i++) {
    const g = new Game(base + i, rule), act = make(noise(base * 7 + i * 13 + 1));
    while (g.state === 'play') g.step(DT, act(g));
    t[g.state]++;
    t.items += g.index;
    t.close += g.close;
    t.slips += g.slips;
    if (g.state === 'clear') t.time += g.time;
  }
  return { clear: 100 * t.clear / n, caught: 100 * t.caught / n, late: 100 * t.late / n, items: t.items / n, close: t.close / n, slips: t.slips / n, time: t.clear ? t.time / t.clear : 0 };
}

const show = (name, r) => console.log(name.padEnd(30), `완주 ${r.clear.toFixed(1).padStart(5)}%  들킴 ${r.caught.toFixed(1).padStart(5)}%  시간끝 ${r.late.toFixed(1).padStart(5)}%  물건 ${r.items.toFixed(2)}/${ITEMS.length}  완주시간 ${r.time.toFixed(1)}s  아슬 ${r.close.toFixed(2)} 헛손 ${r.slips.toFixed(1)}`);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  show('안 누름', run(still));
  show('항상 누름', run(hold));
  let best = null;
  for (let on = 0.4; on <= 3.4; on += 0.2) for (let off = 0.2; off <= 2.4; off += 0.2) {
    const r = run(beat(on, off), RULE, 300);
    if (!best || r.clear > best.r.clear || (r.clear === best.r.clear && r.items > best.r.items)) best = { on, off, r };
  }
  const rhythm = run(beat(best.on, best.off));
  show(`일정 간격 최선 ${best.on.toFixed(1)}/${best.off.toFixed(1)}`, rhythm);
  const out = {};
  for (const [k, d] of [['빠름 0.25', 0.25], ['보통 0.32', 0.32], ['느림 0.40', 0.4], ['아주 느림 0.50', 0.5]]) {
    out[k] = run(watcher({ delay: d }));
    show(`들썩이면 뗌 ${k}`, out[k]);
    show(`코 보고 뗌 ${k}`, run(watcher({ delay: d, trust: 'nose' })));
  }
  show('들썩이면 뗌 + 끝물 버팀 0.32', run(watcher({ delay: 0.32, gamble: true })));
  show('초반만 코, 끝물 버팀 0.32', run(watcher({ delay: 0.32, trust: 'grow', gamble: true })));
  show('초반만 코, 끝물 버팀 0.40', run(watcher({ delay: 0.4, trust: 'grow', gamble: true })));
  const ok = out['보통 0.32'].clear > rhythm.clear + 40 && out['느림 0.40'].clear > rhythm.clear + 30;
  console.log(ok ? 'BOTS_PASS' : 'BOTS_FAIL');
  process.exitCode = ok ? 0 : 1;
}
