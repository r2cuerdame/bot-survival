import { createShift, random, senseFor, ROAM, CAMS, WATCH } from '../js/core.js';
import { arrange } from '../js/layout.js';
import { pathToFileURL } from 'node:url';
const DT = 1 / 60, N = Number(process.argv[2] || 400), OLD = process.env.OLD;
// 종이 지도에서 손으로 옮긴 문. 코드의 표(links.js)와 따로 둔다: [방, 방, 이쪽 문 자리, 저쪽 문 자리, 문 사이 최소 거리 m]
const MAP = [['room', 'hall', 0, 0.764, 5.7], ['room', 'vent', 0, 0, 3.4], ['room', 'kitchen', 0, 0, 4], ['hall', 'door', 1, 0, 1], ['hall', 'laundry', 0, 0, 1], ['kitchen', 'door', 1, 0, 1.9]];
const LEN = { hall: 6.61, vent: 6.05, door: 6.12, kitchen: 6.66, laundry: 6.51 }, FAST = { rabbit: 2.4, raccoon: 1.6, sheep: 1 };
const gate = (a, b) => { for (const [x, y, p, q, m] of MAP) { if (x === a && y === b) return { p, q, m }; if (x === b && y === a) return { p: q, q: p, m }; } return null; };
const viewer = (r) => { let next = 0; return (S, t, night) => { if (S.chance) return; if (S.view === null) { if (t > next && S.still()) S.look(S.eyes[WATCH[night][1 + Math.floor(r() * (WATCH[night].length - 1))]][0]); } else if (S.zoomLeft <= 0 && S.lock <= 0) { const cam = S.screens[S.view].place, a = S.on(cam).find((x) => x.state === 'cross'), k = r(); if (a && k < 0.012) S.kick(); else if (k > 0.997) { S.prod('boxes'); } else if (k > 0.99) { S.back(); next = t + r() * 2; } } }; };
const line = (S) => S.crew.map((a) => `${a.at}${a.state}${a.p.toFixed(4)}${a.guise}`).join() + S.power.toFixed(2) + S.over;
const start = (make, night, seed, rules) => { const L = arrange(WATCH[night].length); return make({ seed: seed * 7919 + 5, cover: L.cover, ...senseFor(night), rules }); };
const T = { shifts: 0, moves: 0, wrongDoor: 0, wrongPlace: 0, tooFast: 0, jump: 0, noise: 0, marks: 0, falseMark: 0, markOk: 0, markOpen: 0, stuck: 0, same: 0, diff: 0, lost: 0, leastSeen: 99 }, pairs = {}, trips = { sheep: 0, landed: 0, home: 0, lift: 0 }, bad = [];
for (const night of [1, 2, 3, 4]) for (let seed = 1; seed <= N; seed++) {
  const rules = process.env.BREAK === 'off' ? {} : ROAM, logs = [0, 1].map((turn) => {
    const S = start(createShift, night, seed, rules), act = viewer(random(seed + 77)), was = S.crew.map((a) => ({ at: a.at, p: a.p, left: null })); let t = 0, log = [], lift = false, owed = [], went = [];
    while (!S.over && t < 400) {
      const chance = !!S.chance; act(S, t, night); S.update(DT); t += DT; log.push(line(S));
      const events = S.take();
      if (!turn) {
        if (S.lift && !lift) trips.lift++; lift = !!S.lift;
        for (const e of events) { if (e.type === 'noise') T.noise++; if (e.type === 'landed') trips.landed++; if (e.type === 'mark') { T.marks++; owed.push(e); } }
        S.crew.forEach((a, i) => {
          const w = was[i], free = chance || S.chance || a.state === 'gone';
          if (free) { w.at = a.at; w.p = a.p; w.left = null; if (a.state !== 'gone') return; return; }
          if (a.at === w.at && a.at > 0) { const v = Math.abs(a.p - w.p) * LEN[CAMS[a.at]] / DT; if (v > FAST[a.who] * 1.35 * 1.3 + 0.01) { T.jump++; bad.push(`jump ${night}/${seed} ${a.who} ${CAMS[a.at]} ${w.p.toFixed(3)}>${a.p.toFixed(3)} ${a.state}`); } }
          else if (a.at !== w.at) {
            if (w.at >= 0) w.left = { room: CAMS[w.at], p: w.p, t: t - DT, shift: S.time };
            if (a.at >= 0) {
              const from = w.left, to = CAMS[a.at], g = from && gate(from.room, to); T.moves++;
              if (!g) { T.wrongDoor++; bad.push(`door ${night}/${seed} ${a.who} ${from?.room}>${to} ${a.state}`); }
              else {
                pairs[`${from.room}>${to}`] = (pairs[`${from.room}>${to}`] || 0) + 1; if (a.who === 'sheep') trips.sheep++; if (to === 'room') trips.home++;
                const step = 2 * DT * 2.7 / 6;
                if ((from.room !== 'room' && Math.abs(from.p - g.p) > step) || (to !== 'room' && Math.abs(a.p - g.q) > step)) { T.wrongPlace++; bad.push(`place ${night}/${seed} ${a.who} ${from.room}@${from.p.toFixed(3)}>${to}@${a.p.toFixed(3)} ${a.state}`); }
                if (t - from.t < g.m / (FAST[a.who] * 1.35) - 2 * DT) { T.tooFast++; bad.push(`fast ${night}/${seed} ${a.who} ${from.room}>${to} ${(t - from.t).toFixed(2)}s`); }
              }
              if (from?.room === 'hall') went.push({ who: a.who, to, at: from.shift });
              w.left = null;
            }
          }
          if (a.at > 0 && a.last && a.state === 'cross' && a.leg !== w.leg) a.came2 = S.wall;
          w.leg = a.state === 'cross' ? a.leg : -1; w.at = a.at; w.p = a.p;
        });
      }
    }
    if (!turn) for (const m of owed) { const real = went.filter((x) => x.who === m.who && Math.abs(x.at - m.t) < 0.05); if (real.length > 1 || (real.length && real[0].to !== CAMS[m.to])) { T.falseMark++; bad.push(`mark ${night}/${seed} ${m.who} ${CAMS[m.to]} real ${real.map((x) => x.to)}`); } else if (real.length) T.markOk++; else T.markOpen++; }
    if (!turn) { const o = S.over === 'out' && S.out; if (o) { T.lost++; T.leastSeen = Math.min(T.leastSeen, S.wall - o.came2); } T.shifts++; if (!S.over) T.stuck++; }
    return log.join('|');
  });
  if (logs[0] === logs[1]) T.same++; else T.diff++;
}
if (OLD) {
  const old = await import(pathToFileURL(OLD).href); let off = 0;
  for (const night of [1, 2, 3, 4]) for (let seed = 1; seed <= 60; seed++) { const run = (make) => { const S = start(make, night, seed, {}), act = viewer(random(seed + 77)), log = []; let t = 0; while (!S.over && t < 400) { act(S, t, night); S.update(DT); t += DT; log.push(line(S), JSON.stringify(S.take())); } return log.join(); }; if (run(createShift) !== run(old.createShift)) off++; }
  T.offDiffers = off;
}
T.leastSeen = +T.leastSeen.toFixed(2); console.log(JSON.stringify(T)); console.log(JSON.stringify(pairs), JSON.stringify(trips)); [...new Set(bad.map((x) => x.replace(/\d+\/\d+ /, '')))].slice(0, 12).forEach((x) => console.log(x));
const ok = T.leastSeen >= 1.5 && !T.falseMark && T.marks && !T.wrongDoor && !T.wrongPlace && !T.tooFast && !T.jump && !T.noise && !T.stuck && !T.diff && !T.offDiffers && trips.sheep && trips.landed && trips.lift && Object.keys(pairs).length === 12;
console.log(ok ? 'LINKS_PASS' : 'LINKS_FAIL'); process.exit(ok ? 0 : 1);
