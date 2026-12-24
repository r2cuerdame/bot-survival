import { createShift, random, senseFor, BLIND, ROAM, CAMS, WATCH } from '../js/core.js';
import { arrange } from '../js/layout.js';
import { pathToFileURL } from 'node:url';
const DT = 1 / 60, N = Number(process.argv[2] || 400), OLD = process.env.OLD, NIGHT = 4, CAP = 15;
const RULE = { ...BLIND, ...JSON.parse(process.env.RULE || '{}') };
// 작업서 04:21 표에서 손으로 옮긴 문. 코드의 표(links.js)와 따로 둔다: [공간, 공간, 이쪽 문 자리, 저쪽 문 자리, 문 사이 최소 거리 m]
const MAP = [['room', 'aisle', 0, 0, 3], ['room', 'vent', 0, 0, 3.4], ['aisle', 'kitchen', 0.5, 0, 1.5], ['aisle', 'hall', 1, 0.764, 2.5], ['store', 'kitchen', 0, 1, 1], ['store', 'hall', 0.4, 1, 1.5], ['store', 'door', 1, 0, 1.9], ['rear', 'hall', 0, 0, 1], ['rear', 'door', 0.6, 0, 1.5], ['rear', 'laundry', 1, 0, 1]];
const LEN = { hall: 6.61, vent: 6.05, door: 6.12, kitchen: 6.66, laundry: 6.51, aisle: 6, store: 5, rear: 6 }, FAST = { rabbit: 2.4, raccoon: 1.6, sheep: 1 }, DARK = ['aisle', 'store', 'rear'];
const gate = (a, b) => { for (const [x, y, p, q, m] of MAP) { if (x === a && y === b) return { p, q, m }; if (x === b && y === a) return { p: q, q: p, m }; } return null; };
const viewer = (r) => { let next = 0; return (S, t) => { if (S.chance) return; if (S.view === null) { if (t > next && S.still()) S.look(S.eyes[WATCH[NIGHT][1 + Math.floor(r() * 5)]][0]); } else if (S.zoomLeft <= 0 && S.lock <= 0) { const cam = S.screens[S.view].place, a = S.on(cam).find((x) => x.state === 'cross'), k = r(); if (a && k < 0.012) S.kick(); else if (k > 0.997) S.prod('boxes'); else if (k > 0.99) { S.back(); next = t + r() * 2; } } }; };
const line = (S) => S.crew.map((a) => `${a.at}${a.state}${a.space}${a.p.toFixed(4)}${a.guise}`).join() + S.power.toFixed(2) + S.over;
const start = (make, seed, rules, night = NIGHT) => make({ seed: seed * 7919 + 5, cover: arrange(WATCH[night].length).cover, ...senseFor(night), rules });
const T = { shifts: 0, moves: 0, wrongDoor: 0, wrongPlace: 0, tooFast: 0, jump: 0, noise: 0, noClue: 0, hides: 0, marks: 0, falseMark: 0, longest: 0, overCap: 0, stuck: 0, same: 0, diff: 0, lost: 0, leastSeen: 99 }, pairs = {}, trips = { sheep: 0, landed: 0, home: 0, lift: 0 }, after = {}, bad = [];
const note = (k, s) => { T[k]++; bad.push(`${k} ${s}`); };
for (let seed = 1; seed <= N; seed++) {
  const logs = [0, 1].map((turn) => {
    const S = start(createShift, seed, RULE), act = viewer(random(seed + 77)), log = []; let t = 0, lift = false;
    const was = S.crew.map((a) => ({ space: a.space, p: a.p, t: 0, since: 0, from: '', mark: null }));
    while (!S.over && t < 400) {
      const chance = !!S.chance; act(S, t); S.update(DT); t += DT; log.push(line(S)); const events = S.take(); if (turn) continue;
      if (S.lift && !lift) trips.lift++; lift = !!S.lift;
      const marks = events.filter((e) => e.type === 'mark');
      for (const e of events) { if (e.type === 'noise') T.noise++; if (e.type === 'landed') trips.landed++; }
      S.crew.forEach((a, i) => {
        const w = was[i];
        if (chance || S.chance || a.state === 'gone') { Object.assign(w, { space: a.space, p: a.p, t, since: t, from: '', mark: null }); return; }
        if (a.space === w.space) {
          const v = a.space === 'room' ? 0 : Math.abs(a.p - w.p) * LEN[a.space] / DT;
          if (v > FAST[a.who] * 1.35 * 1.3 + 0.01) note('jump', `${seed} ${a.who} ${a.space} ${w.p.toFixed(3)}>${a.p.toFixed(3)} ${a.state}`);
          if (v > 0 || a.at >= 0) w.t = t;
          if (a.at === -1 && w.at !== -1 && a.who !== 'sheep' && !DARK.includes(a.space) && !(a.at === -1 && a.space === 'room') && !(S.cams[CAMS.indexOf(a.space)].blip > 0) && a.state === 'gap') note('noClue', `${seed} ${a.who} ${a.space}`);
        } else {
          const g = gate(w.space, a.space); T.moves++; pairs[`${w.space}>${a.space}`] = (pairs[`${w.space}>${a.space}`] || 0) + 1;
          if (!g) note('wrongDoor', `${seed} ${a.who} ${w.space}>${a.space} ${a.state}`);
          else {
            const step = 2 * DT * 2.4 * 1.35 / 5;
            if ((w.space !== 'room' && Math.abs(w.p - g.p) > step) || (a.space !== 'room' && Math.abs(a.p - g.q) > step)) note('wrongPlace', `${seed} ${a.who} ${w.space}@${w.p.toFixed(3)}>${a.space}@${a.p.toFixed(3)} ${a.state}`);
            if (t - w.t < g.m / (FAST[a.who] * 1.35) - 3 * DT) note('tooFast', `${seed} ${a.who} ${w.space}>${a.space} ${(t - w.t).toFixed(2)}`);
          }
          if (a.who === 'sheep') trips.sheep++; if (a.space === 'room') trips.home++;
          if (DARK.includes(w.space)) { const d = t - w.since; if (a.who !== 'sheep') { T.longest = Math.max(T.longest, d); if (d > CAP) note('overCap', `${seed} ${a.who} ${w.space} ${d.toFixed(1)}`); if (a.state !== 'walk' && w.state !== 'walk') { const k = `${w.from}>${w.space}`; (after[k] ||= {})[a.space] = (after[k][a.space] || 0) + 1; } } }
          if (DARK.includes(a.space)) T.hides++;
          if (w.space === 'hall' && a.state === 'gap') w.mark = a.space;
          Object.assign(w, { from: w.space, space: a.space, since: t, t });
        }
        w.p = a.p; w.at = a.at; w.state = a.state;
        if (a.last && a.state === 'cross' && w.leg !== a.leg) w.came = S.wall; w.leg = a.state === 'cross' ? a.leg : -1;
      });
      for (const m of marks) { T.marks++; if (!['store', 'rear', 'aisle'].includes(m.to)) note('falseMark', `${seed} ${m.who} ${m.to}`); }
      S.crew.forEach((a, i) => { const m = S.marks[1]?.[a.who]; if (m && was[i].mark && was[i].mark !== m.to && S.trace.length === 0) { note('falseMark', `${seed} ${a.who} ${m.to} real ${was[i].mark}`); } if (a.state === 'cross' && a.space === 'hall') was[i].mark = null; });
    }
    if (!turn) { T.shifts++; if (!S.over) T.stuck++; if (S.over === 'out') { T.lost++; T.leastSeen = Math.min(T.leastSeen, S.wall - was[S.crew.indexOf(S.out)].came); } }
    return log.join('|');
  });
  if (logs[0] === logs[1]) T.same++; else T.diff++;
}
if (OLD) {
  const old = await import(pathToFileURL(OLD).href);
  for (const [key, mine, theirs] of [['offDiffers', {}, {}], ['roamDiffers', ROAM, old.ROAM]]) { T[key] = 0; for (const night of [1, 2, 3, 4]) for (let seed = 1; seed <= 60; seed++) { const run = (make, rules) => { const S = start(make, seed, rules, night), act = viewer(random(seed + 77)), log = []; let t = 0; while (!S.over && t < 400) { if (night === 4) act(S, t); S.update(DT); t += DT; log.push(line(S), JSON.stringify(S.take())); } return log.join(); }; if (run(createShift, mine) !== run(old.createShift, theirs)) T[key]++; } }
}
T.longest = +T.longest.toFixed(1); T.leastSeen = +T.leastSeen.toFixed(2);
console.log(JSON.stringify(T)); console.log(JSON.stringify(pairs), JSON.stringify(trips)); console.log('사각지대에 들어온 뒤 나간 곳', JSON.stringify(after)); [...new Set(bad.map((x) => x.replace(/ \d+ /, ' ')))].slice(0, 12).forEach((x) => console.log(x));
const open = Object.values(after).every((x) => Object.keys(x).length >= 2);
const ok = T.leastSeen >= 1.5 && open && T.marks && !['wrongDoor', 'wrongPlace', 'tooFast', 'jump', 'noise', 'noClue', 'falseMark', 'overCap', 'stuck', 'diff'].some((k) => T[k]) && !T.offDiffers && !T.roamDiffers && trips.sheep && trips.landed && trips.lift;
console.log(JSON.stringify({ open }), ok ? 'BLIND_PASS' : 'BLIND_FAIL'); process.exit(ok ? 0 : 1);
