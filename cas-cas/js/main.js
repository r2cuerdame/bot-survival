import { BEAT, COUNT_IN, END_BEAT, OKAY, PHRASES, TURN, along, createJudge, joinBeat, score, turnAt } from './core.js';
import { PLAYER_LEAD, TEACHER_LEAD, createHand, pose, teacherMoves } from './motion.js';
import { createDeck } from './sound.js';
import { chosen, sign } from './pick.js';
import { createView } from './view.js';

const canvas = document.getElementById('stage');
const view = createView(canvas), pick = chosen(location.search), deck = createDeck(pick.hit, pick.seed), board = sign(pick);
const teacher = [...score('teacher'), ...along()], moves = { L: teacherMoves(teacher, 'L'), R: teacherMoves(teacher, 'R') };
const hands = { L: createHand('L'), R: createHand('R') }, down = { L: null, R: null };
const GRIP = 0.24;
const SAY = { 0: ['잘 들어 보세요', '이제 내 차례'], 3: ['꾹 누르면 찰찰', '꾹 눌렀다가 놓기'], 6: ['왼손은 찰찰, 오른손은 딱', '두 손을 따로'], 7: ['이번엔 거꾸로', '두 손을 따로'], 9: ['마지막은 다 같이', '다 같이'] };
const BEST = 'cas-cas-crowd-best';
let scene = 'title', resumeTo = 'play', judge = createJudge(), last = 0, clock = 0, ended = 0, busy = false, build = false, result = null;
const flash = new Map(), crowd = new Map(), passed = new Set();
let kick = 0;
const best = () => { try { return +localStorage.getItem(BEST) || 0; } catch { return 0; } };

const songTime = () => (scene === 'play' && deck.ready ? deck.time() : scene === 'pause' ? clock : performance.now() / 1000);

function begin() {
  judge = createJudge(); flash.clear(); crowd.clear(); passed.clear(); view.clear();
  for (const h of ['L', 'R']) { hands[h].clear(); down[h] = null; }
  deck.start();
  scene = 'play'; busy = false; result = null;
}

function finish() {
  judge.tick(1e9);
  const r = judge.total(), k = PHRASES.reduce((a, _, i) => a + judge.rate(i), 0) / PHRASES.length;
  const title = r.good === r.total && !judge.stray ? '한 치도 안 틀림' : k > 0.94 ? '선생님도 깜짝' : k > 0.75 ? '손이 풀렸다' : k > 0.5 ? '반은 왔다' : judge.stray > 40 ? '손이 너무 바쁘다' : '한 번 더';
  const old = best(), fans = PHRASES.filter((_, i) => judge.pass(i)).length;
  if (fans > old) try { localStorage.setItem(BEST, fans); } catch { }
  for (let i = 0; i < PHRASES.length; i++) if (judge.pass(i) && !crowd.has(i)) crowd.set(i, performance.now());
  view.party(fans);
  const pair = [6, 7].map((i) => judge.phrase(i)), split = { total: pair[0].total + pair[1].total }, s = pair.reduce((a, p) => a + p.good + p.okay, 0);
  result = { ...r, title, fans, seats: PHRASES.length, best: Math.max(old, fans), fresh: fans > old && old > 0, stray: judge.stray, line: s === split.total && !judge.strays[6] && !judge.strays[7] ? '두 손 따로 놀기 성공' : '어려운 곳은 두 손 따로' };
  for (const h of ['L', 'R']) { deck.hush(h); hands[h].clear(); down[h] = null; }
  scene = 'end'; ended = performance.now();
}

function show(e) {
  if (!e) return;
  if (e.kind === 'press' || e.res !== 'miss') flash.set(`${e.phrase}${e.hand}`, performance.now());
  if (e.res === 'good') kick = performance.now();
  view.burst(e.hand, e.res, e.d);
}

function press(hand, id, stamp) {
  const back = Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000 || 0));
  if (scene !== 'play' && scene !== 'title' && scene !== 'end') return;
  if (scene === 'play' && down[hand] && judge.held[hand]) { down[hand].more.push(id); return; }
  const live = deck.ctx?.state === 'running', t = songTime(), at = t - back;
  const e = scene === 'play' && deck.ready ? judge.press(hand, at) : null, long = !!judge.held[hand] && scene === 'play';
  if (scene === 'play') navigator.vibrate?.(long ? 18 : 10);
  down[hand] = { id, t, long, grip: long, more: [] };
  hands[hand].press(t, long);
  if (live && deck.ready) { if (long) deck.grip(hand); else deck.tap(hand); }
  show(e);
}

function release(hand, id, stamp) {
  const d = down[hand];
  if (!d) return;
  if (d.id !== id) { d.more = d.more.filter((x) => x !== id); return; }
  const back = Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000 || 0)), t = songTime(), n = judge.held[hand];
  if (scene === 'play' && n && d.more.length && t - back < n.end - OKAY) { d.id = d.more.shift(); return; }
  down[hand] = null;
  if (d.grip) { hands[hand].release(t); if (deck.ready) deck.finish(hand); }
  if (scene === 'play' && deck.ready) show(judge.release(hand, t - back));
}

function go() {
  if (scene === 'pause') { deck.wake(); scene = 'resume'; return; }
  if (scene === 'end' && performance.now() - ended < 700) return;
  if (scene === 'title' || scene === 'end') { deck.wake(); busy = true; if (!build) { build = true; setTimeout(() => deck.build(), 30); } }
}

const spot = new Map();
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  deck.ctx && scene === 'play' && deck.wake();
  if (scene !== 'play' && view.onButton(e.clientX, e.clientY)) { spot.set(e.pointerId, 'button'); go(); return; }
  const hand = e.clientX < innerWidth / 2 ? 'L' : 'R';
  spot.set(e.pointerId, hand);
  press(hand, e.pointerId, e.timeStamp);
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => {
  const h = spot.get(e.pointerId);
  spot.delete(e.pointerId);
  if (h === 'button' || (deck.ctx && deck.ctx.state !== 'running' && scene === 'play')) deck.wake();
  if (h === 'L' || h === 'R') release(h, e.pointerId, e.timeStamp);
});
for (const k of ['touchend', 'click']) addEventListener(k, () => { if (busy || scene === 'resume') deck.wake(); });
const KEYS = { KeyF: 'L', ArrowLeft: 'L', KeyJ: 'R', ArrowRight: 'R' };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if ((e.code === 'Space' || e.code === 'Enter') && scene !== 'play') { e.preventDefault(); go(); }
  else if (KEYS[e.code]) { e.preventDefault(); press(KEYS[e.code], e.code, e.timeStamp); }
});
addEventListener('keyup', (e) => { if (KEYS[e.code]) release(KEYS[e.code], e.code, e.timeStamp); });
addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
addEventListener('resize', () => view.resize());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  for (const h of ['L', 'R']) { down[h] = null; hands[h].clear(); deck.ctx && deck.hush(h); }
  if (scene === 'play') { clock = deck.time(); scene = 'pause'; deck.pause(); }
});

function lanterns(turn) {
  const mine = judge.list.filter((n) => n.phrase === turn.phrase), t0 = (COUNT_IN + turn.phrase * TURN * 2 + TURN) * BEAT;
  return mine.map((n) => {
    const at = (n.t - t0) / BEAT, bad = n.press === 'miss' || n.release === 'miss';
    const state = bad ? 'miss' : n.press === null ? 'wait' : n.press === 'good' && (n.release === 'good' || n.release === 'none' || n.release === null) ? 'good' : 'okay';
    const age = n.press && n.press !== 'miss' ? (performance.now() - (flash.get(`${n.phrase}${n.hand}`) ?? 0)) / 1000 : 9;
    return { hand: n.hand, at: Math.round(at * 1000) / 1000, len: n.len, state, age };
  });
}

function light(beat) {
  if (beat < COUNT_IN) return 0;
  const b = (beat - COUNT_IN) % (TURN * 2), s = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  return b < TURN ? s((b - 3.25) / 0.75) : 1 - s((b - 7.4) / 0.6);
}

function frame(now) {
  requestAnimationFrame(frame);
  board(scene !== 'play' && scene !== 'resume');
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (busy && deck.ready) begin();
  if (scene === 'resume' && deck.ctx.state === 'running') scene = 'play';
  const t = scene === 'resume' ? clock : songTime(), beat = scene === 'play' || scene === 'pause' ? t / BEAT : now / 1000 / BEAT, turn = turnAt(scene === 'play' ? beat : -1);
  if (scene === 'play') {
    for (const e of judge.tick(t)) show(e);
    for (let k = 0; k < PHRASES.length; k++) {
      const at = joinBeat(k);
      if (beat < at - 0.2 || passed.has(k)) continue;
      const p = judge.phrase(k);
      if (p.open) continue;
      passed.add(k);
      if (judge.pass(k)) { deck.cheer(at); crowd.set(k, performance.now() + Math.max(0, (at - beat) * BEAT * 1000)); }
    }
    if (beat > END_BEAT + 2.4) finish();
  }
  for (const h of ['L', 'R']) {
    const d = down[h];
    if (d && !d.grip && t - d.t > GRIP) { d.grip = true; hands[h].grip(t); if (deck.ready) deck.grip(h); }
  }
  const demo = scene === 'play' ? moves : { L: [], R: [] }, say = SAY[turn.phrase];
  const marks = PHRASES.map((_, k) => { const p = judge.phrase(k); return p.open === p.total || (scene === 'play' && p.open) ? null : judge.rate(k); });
  const inTurn = turn.who === 'teacher' || turn.who === 'player';
  view.draw({
    scene: scene === 'resume' ? 'pause' : scene, beat, turn, light: light(beat), busy, down, marks, result, crowd: PHRASES.map((_, k) => (crowd.has(k) ? (now - crowd.get(k)) / 1000 : -1)), kick: (now - kick) / 1000, along: turn.phrase === PHRASES.length - 1 && turn.who === 'player', lanterns: inTurn ? lanterns(turn) : [],
    say: inTurn && say ? say[turn.who === 'player' ? 1 : 0] : '', sayA: Math.min(1, turn.beat * 4, (4 - turn.beat) * 3),
    poses: { tL: pose(demo.L, t, TEACHER_LEAD), tR: pose(demo.R, t, TEACHER_LEAD), pL: pose(hands.L.moves, t, PLAYER_LEAD), pR: pose(hands.R.moves, t, PLAYER_LEAD) },
  }, dt);
}
requestAnimationFrame(frame);
window.__cas = { deck, view, get scene() { return scene; }, get judge() { return judge; }, get result() { return result; }, get crowd() { return crowd.size; }, songTime };
