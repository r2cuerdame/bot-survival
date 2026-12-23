export const CONTACT = 2;
export const STRING = 2.75;
export const SIDE = 1.95;
export const TEACHER_LEAD = 0.21;
export const PLAYER_LEAD = 0.035;
const SWING = Math.PI / 0.56;
const RATTLE = 0.15;

export const clack = (t, side, strong = false) => ({ kind: 'clack', t, side, strong });
export const shake = (t, end = Infinity) => ({ kind: 'shake', t, end, side: 1 });

export function teacherMoves(notes, hand) {
  const out = [];
  let side = hand === 'L' ? 1 : -1;
  for (const n of notes.filter((x) => x.hand === hand)) {
    if (n.len) {
      out.push(shake(n.t, n.end));
      side = -side;
      out.push(clack(n.end, side, true));
    } else {
      side = -side;
      out.push(clack(n.t, side));
    }
  }
  return out;
}

function settled(e, t) {
  if (!e) return { a: 0.1 * Math.sin(t * 2.1), r: STRING - 0.05, x: 0, y: 0.04 * Math.sin(t * 2.1) };
  const d = t - e.t;
  if (e.kind === 'clack') {
    const k = Math.exp(-d / 0.05);
    return {
      a: e.side * SIDE * Math.exp(-2.6 * d) * Math.cos(SWING * d),
      r: STRING - 0.05 - (STRING - 0.05 - CONTACT) * Math.exp(-d / 0.06),
      x: -e.side * 0.3 * k,
      y: (e.strong ? 0.42 : 0.26) * k,
    };
  }
  const q = Math.PI * 2 * (d / RATTLE), g = Math.min(1, d / 0.05);
  return {
    a: 0.42 * Math.sin(q),
    r: CONTACT + 0.16 * Math.abs(Math.sin(q)),
    x: 0.13 * g * Math.sin(q),
    y: -0.28 * g * Math.abs(Math.sin(q / 2)),
  };
}

export function pose(moves, t, lead) {
  let last = null, next = null;
  for (const e of moves) {
    if (e.t <= t) last = e;
    else { next = e; break; }
  }
  const p = settled(last, t);
  if (next && next.t - t < lead) {
    const u = 1 - (next.t - t) / lead, w = u * u, q = settled(next, next.t), up = lead > 0.1 ? 0.3 * Math.sin(Math.PI * u) : 0;
    p.a += (q.a - p.a) * w;
    p.r += (q.r - p.r) * w;
    p.x += (q.x - p.x) * w;
    p.y += (q.y - p.y) * w - up;
  }
  const near = next && next.kind === 'clack' && next.t - t < 0.03;
  const hit = last && last.kind === 'clack' ? t - last.t : Infinity;
  return { ...p, hit, wince: near || hit < 0.13, shaking: !!last && last.kind === 'shake' && !near, strong: !!last?.strong };
}

export const swing = (p) => ({ x: p.x + Math.sin(p.a) * p.r, y: p.y + Math.cos(p.a) * p.r });

export function createHand(hand) {
  const moves = [];
  let side = hand === 'L' ? 1 : -1;
  const flip = () => { side = -side; return side; };
  return {
    moves,
    press(t, long) {
      while (moves.length && moves.at(-1).t > t) moves.pop();
      moves.push(long ? shake(t + PLAYER_LEAD) : clack(t + PLAYER_LEAD, flip()));
      if (moves.length > 40) moves.splice(0, 20);
    },
    grip(t) {
      const e = moves.at(-1);
      if (e?.kind !== 'shake') moves.push(shake(t));
    },
    release(t) {
      if (moves.at(-1)?.kind !== 'shake') return false;
      moves.push(clack(t + PLAYER_LEAD, flip(), true));
      return true;
    },
    clear() { moves.length = 0; },
  };
}
