export const BPM = 100;
export const BEAT = 60 / BPM;
export const COUNT_IN = 4;
export const TURN = 4;
export const GOOD = 0.06;
export const OKAY = 0.13;
export const WIN = 0.75;
export const JOIN = 3.5;

const tap = (at, hand) => ({ at, hand, len: 0 });
const hold = (at, hand, len) => ({ at, hand, len });

export const PHRASES = [
  { name: 'right', notes: [tap(0, 'R'), tap(1, 'R'), tap(2, 'R')] },
  { name: 'left', notes: [tap(0, 'L'), tap(1, 'L'), tap(2, 'L'), tap(2.5, 'L')] },
  { name: 'swap', notes: [tap(0, 'R'), tap(1, 'L'), tap(2, 'R'), tap(2.5, 'L'), tap(3, 'R')] },
  { name: 'shake', notes: [hold(0, 'R', 1.5), hold(2, 'L', 1)] },
  { name: 'clackshake', notes: [tap(0, 'R'), tap(1, 'R'), hold(2, 'L', 1)] },
  { name: 'both', notes: [tap(0, 'L'), tap(0, 'R'), tap(1, 'L'), tap(1, 'R'), tap(2, 'R'), tap(2.5, 'L'), tap(3, 'L'), tap(3, 'R')] },
  { name: 'split', notes: [hold(0, 'L', 3), tap(1, 'R'), tap(2, 'R')] },
  { name: 'mirror', notes: [hold(0, 'R', 3), tap(1, 'L'), tap(2, 'L')] },
  { name: 'finale', notes: [hold(0, 'L', 3), tap(1, 'R'), tap(1.5, 'R'), hold(2, 'R', 1)] },
  { name: 'together', notes: [tap(0, 'L'), tap(0, 'R'), hold(1, 'L', 1), tap(1.5, 'R'), tap(2, 'R'), tap(3, 'L'), tap(3, 'R')] },
];

export const END_BEAT = COUNT_IN + PHRASES.length * TURN * 2;
export const LENGTH = END_BEAT * BEAT;

export function turnAt(beat) {
  if (beat < COUNT_IN) return { who: 'count', phrase: 0, beat: beat - COUNT_IN };
  if (beat >= END_BEAT) return { who: 'end', phrase: PHRASES.length - 1, beat: beat - END_BEAT };
  const b = beat - COUNT_IN, phrase = Math.floor(b / (TURN * 2)), local = b - phrase * TURN * 2;
  return local < TURN ? { who: 'teacher', phrase, beat: local } : { who: 'player', phrase, beat: local - TURN };
}

export function score(who) {
  const shift = who === 'player' ? TURN : 0;
  return PHRASES.flatMap((p, phrase) => p.notes.map((n) => {
    const beat = COUNT_IN + phrase * TURN * 2 + shift + n.at;
    return { phrase, hand: n.hand, beat, len: n.len, t: beat * BEAT, end: (beat + n.len) * BEAT };
  })).sort((a, b) => a.t - b.t || a.hand.localeCompare(b.hand));
}

export function along() {
  const k = PHRASES.length - 1;
  return score('player').filter((n) => n.phrase === k);
}

export const joinBeat = (k) => COUNT_IN + k * TURN * 2 + TURN + JOIN;

const grade = (d) => (Math.abs(d) <= GOOD ? 'good' : 'okay');

export function createJudge(notes = score('player')) {
  const list = notes.map((n) => ({ ...n, press: null, release: n.len ? null : 'none' }));
  const held = { L: null, R: null };
  const log = [];
  const put = (kind, n, res, d) => {
    n[kind] = res;
    const e = { kind, hand: n.hand, phrase: n.phrase, res, d };
    log.push(e);
    return e;
  };
  const judge = { list, held, log, stray: 0, strays: PHRASES.map(() => 0) };

  judge.tick = (t) => {
    const out = [];
    for (const n of list) {
      if (n.t > t) break;
      if (n.press === null && t > n.t + OKAY) {
        out.push(put('press', n, 'miss', null));
        if (n.len) out.push(put('release', n, 'miss', null));
      }
      if (n.release === null && t > n.end + OKAY) {
        out.push(put('release', n, 'miss', null));
        if (held[n.hand] === n) held[n.hand] = null;
      }
    }
    return out;
  };

  judge.press = (hand, t) => {
    judge.tick(t);
    let best = null;
    for (const n of list) {
      if (n.hand !== hand || n.press !== null || Math.abs(t - n.t) > OKAY) continue;
      if (!best || Math.abs(t - n.t) < Math.abs(t - best.t)) best = n;
    }
    if (!best) {
      const turn = turnAt(t / BEAT);
      if (turn.who === 'player') { judge.stray += 1; judge.strays[turn.phrase] += 1; }
      return null;
    }
    if (best.len) held[hand] = best;
    return put('press', best, grade(t - best.t), t - best.t);
  };

  judge.release = (hand, t) => {
    judge.tick(t);
    const n = held[hand];
    held[hand] = null;
    if (!n || n.release !== null) return null;
    const d = t - n.end;
    return Math.abs(d) <= OKAY ? put('release', n, grade(d), d) : put('release', n, 'miss', d);
  };

  judge.phrase = (k) => {
    const rs = list.filter((n) => n.phrase === k).flatMap((n) => [n.press, n.release]).filter((r) => r !== 'none');
    return { total: rs.length, good: rs.filter((r) => r === 'good').length, okay: rs.filter((r) => r === 'okay').length, miss: rs.filter((r) => r === 'miss').length, open: rs.filter((r) => r === null).length };
  };
  judge.rate = (k) => { const p = judge.phrase(k); return (p.good + p.okay) / (p.total + judge.strays[k]); };
  judge.pass = (k) => {
    const holds = list.filter((n) => n.phrase === k && n.len);
    return judge.rate(k) >= WIN && (!holds.length || holds.some((n) => n.press !== 'miss' && n.release !== 'miss'));
  };
  judge.total = () => PHRASES.map((_, k) => judge.phrase(k)).reduce((a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]])));
  return judge;
}
