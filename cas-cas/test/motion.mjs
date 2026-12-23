import { score, LENGTH } from '../js/core.js';
import { CONTACT, STRING, TEACHER_LEAD, PLAYER_LEAD, teacherMoves, pose, swing, createHand } from '../js/motion.js';

const errors = [], expect = (c, m) => { if (!c) errors.push(m); };
const gap = (p) => { const s = swing(p); return Math.hypot(s.x - p.x, s.y - p.y); };
let worst = 0, longest = 0, nearest = 9;
const scan = (moves, lead, name) => {
  let prev = null;
  for (let t = 0; t < LENGTH; t += 1 / 240) {
    const p = pose(moves, t, lead), s = swing(p), d = gap(p);
    longest = Math.max(longest, d); nearest = Math.min(nearest, d);
    if (prev) { const step = Math.hypot(s.x - prev.x, s.y - prev.y); worst = Math.max(worst, step); expect(step < 1.2, `${name} jump ${step.toFixed(2)} at ${t.toFixed(3)}`); }
    prev = s;
  }
};
for (const h of ['L', 'R']) {
  const T = score('teacher').filter((n) => n.hand === h), m = teacherMoves(T, h);
  scan(m, TEACHER_LEAD, 'teacher' + h);
  for (const n of T) {
    const at = n.len ? n.end : n.t, p = pose(m, at, TEACHER_LEAD), b = gap(pose(m, at - 0.05, TEACHER_LEAD));
    expect(Math.abs(gap(p) - CONTACT) < 1e-6, `teacher ${h} not touching at ${at}`);
    expect(b > CONTACT + 0.02, `teacher ${h} already touching before ${at}`);
    if (n.len) expect(pose(m, (n.t + n.end) / 2, TEACHER_LEAD).shaking, 'teacher hold does not shake');
  }
  const hand = createHand(h);
  for (const n of score('player').filter((x) => x.hand === h)) {
    hand.press(n.t, !!n.len);
    if (n.len) { expect(pose(hand.moves, n.t + 0.3, PLAYER_LEAD).shaking, 'player hold does not shake'); hand.release(n.end); }
    const at = (n.len ? n.end : n.t) + PLAYER_LEAD;
    expect(Math.abs(gap(pose(hand.moves, at, PLAYER_LEAD)) - CONTACT) < 1e-6, `player ${h} not touching at ${at}`);
  }
  hand.press(40, false); hand.press(40.01, false); hand.release(40.02);
  expect(hand.moves.every((e, i, a) => !i || a[i - 1].t <= e.t), 'moves out of order');
}
expect(PLAYER_LEAD <= 0.04, 'player contact slower than 40 ms');
expect(longest <= STRING + 1e-6 && nearest >= CONTACT - 1e-6, `string ${nearest} ${longest}`);
console.log(JSON.stringify({ worst: +worst.toFixed(2), nearest: +nearest.toFixed(3), longest: +longest.toFixed(3) }));
if (errors.length) { console.log(errors.slice(0, 12).join('\n')); console.log('MOTION_FAIL'); process.exit(1); }
console.log('MOTION_PASS');
