import { createShift, random, senseFor, CANS, ALARM, CAMS, WATCH } from '../js/core.js';
import { arrange } from '../js/layout.js';
// 깡통 줄: 걸어 둔 방을 동물이 지나갈 때만, 한 번만 울린다. 양은 안 울린다. 울린 뒤 가장 빨리 나갈 때까지의 시간도 잰다
const N = Number(process.argv[2] || 400), DT = 1 / 60, T = { shifts: 0, hung: 0, rung: 0, falseRing: 0, missed: 0, twice: 0, moved: 0, refused: 0, leastLeft: 99 }, by = {};
for (let seed = 1; seed <= N; seed++) {
  const S = createShift({ seed: seed * 7919 + 5, cover: arrange(WATCH[4].length).cover, ...senseFor(4), rules: CANS }), r = random(seed + 31);
  let t = 0, next = 0, last = null;
  while (!S.over && t < 300) {
    if (!S.chance) { if (S.view === null) { if (t > next && S.still()) S.look(S.eyes[[2, 2, 3, 5, 1, 4][Math.floor(r() * 6)]][0]); } else if (S.zoomLeft <= 0 && S.lock <= 0) { const cam = S.screens[S.view].place, had = S.bell?.cam, k = r(); if (k < 0.02) { const ok = S.hang(); if (ok) { T.hung++; if (had) T.moved++; if (had === cam || !ALARM.rooms.includes(cam)) T.falseRing++; } else if (!ALARM.rooms.includes(cam) || had === cam) T.refused++; } else if (k > 0.985) { S.back(); next = t + r() * 5; } else if (k > 0.98 && S.on(cam).some((a) => a.state === 'cross')) S.kick(); } }
    const was = S.crew.map((a) => [a.at, a.p]), bell = S.bell, rung = S.rung;
    S.update(DT); t += DT;
    const past = S.crew.filter((a, i) => a.who !== 'sheep' && bell && a.at === bell.cam && a.state === 'cross' && was[i][1] < ALARM.at && a.p >= ALARM.at);
    if (S.rung !== rung) { T.rung++; by[CAMS[S.rung.cam]] = (by[CAMS[S.rung.cam]] || 0) + 1; if (!past.length) T.falseRing++; if (S.bell) T.twice++; last = { cam: S.rung.cam, t: S.wall, who: past[0]?.who }; } else if (past.length) T.missed++;
    for (const e of S.take()) if ((e.type === 'loose' || e.type === 'gone') && last && e.cam === last.cam && e.who === last.who && S.wall - last.t < 20) T.leastLeft = Math.min(T.leastLeft, S.wall - last.t);
  }
  T.shifts++;
}
T.leastLeft = +T.leastLeft.toFixed(2); const ok = T.rung > N / 4 && !T.falseRing && !T.missed && !T.twice && T.moved && T.refused && T.leastLeft > 3.4;
console.log(JSON.stringify(T), JSON.stringify(by), ok ? 'CANS_PASS' : 'CANS_FAIL'); process.exit(ok ? 0 : 1);
