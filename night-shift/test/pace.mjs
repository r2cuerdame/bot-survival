import { createShift, screensFor, choiceFor, TRIAL, CAMS } from '../js/core.js';
import { arrange } from '../js/layout.js';
import { PLAN } from '../js/plan.js';
const SCREENS = screensFor(TRIAL, false), cover = arrange(SCREENS.length).cover, DT = 1 / 60;
const walk = (mode, who, cam, watch) => {
  const S = createShift({ seed: 7, shift: TRIAL, cover, ...choiceFor(mode) }), a = S.crew.find((x) => x.who === who), [from, to] = S.R.wool.at[cam], stops = [...PLAN[CAMS[cam]].stops.map(([p]) => p), PLAN[CAMS[cam]].open].map((p) => ({ p, hold: 2.9 }));
  S.plan = []; S.noise = S.chore = 1e9; S.jobs = [];
  for (const n of S.fold) if (n.cam === cam) { n.from = 0; n.to = 1e9; }
  Object.assign(a, { at: cam, from: cam, t: 0, move: null, leaving: false, halt: 0, stare: 0, ice: null, iced: false, guise: false, flip: null, turn: -1, last: false, kind: 'real', route: [cam], leg: 0, big: 0, mask: 0, ...(who === 'sheep' ? { state: 'mop', stops: stops.slice(from, to + 1), stage: 0, bare: false } : { state: 'cross', stops, stage: from }) });
  a.p = a.stops[a.stage].p;
  if (watch) { S.look(SCREENS.findIndex((s) => s.place === cam)); while (!S.watched(cam)) { S.update(DT); a.t = 1; a.stare = 0; } }
  let t = 0; while (!a.move && a.at === cam && t < 20) { S.update(DT); t += DT; }
  return a.move ? +t.toFixed(2) : null;
};
let bad = 0;
for (const mode of ['a', 'b', 'c']) for (const cam of [1, 5]) for (const watch of [false, true]) {
  const r = Object.fromEntries(['rabbit', 'raccoon', 'giraffe', 'sheep'].map((w) => [w, walk(mode, w, cam, watch)])), fair = r.rabbit !== null && ['giraffe', 'sheep'].every((w) => r[w] !== null && Math.abs(r[w] - r.rabbit) < 0.05);
  if (!fair) bad++; console.log(fair ? 'same' : 'TELL', mode, CAMS[cam], watch ? 'watched' : 'unseen', JSON.stringify(r));
}
console.log(bad ? 'PACE_FAIL' : 'PACE_PASS'); process.exit(bad ? 1 : 0);
