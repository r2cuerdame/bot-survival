export const LINKS = { on: true, thick: 1, creep: 0.5, speed: { rabbit: 2.4, raccoon: 1.6, giraffe: 1.1, sheep: 1 }, rest: 0 };
export const CHOOSE = { odds: 0.65, late: 1.5 };
export const MARKS = { rooms: [1], who: ['raccoon', 'rabbit'], fresh: 8 };

export const SPACES = {
  room: { cam: true, len: 0, doors: { hall: { p: 0, off: 3.2 }, vent: { p: 0, off: 2.4 }, kitchen: { p: 0, off: 3 } } },
  hall: { cam: true, len: 6.61, doors: { room: { p: 0.764, off: 1.5 }, door: { p: 1, off: 0 }, laundry: { p: 0, off: 0 } }, ways: { 'room>door': [0.58, 0.86], 'room>laundry': [0.58, 0.42, 0.2] } },
  vent: { cam: true, len: 6.05, doors: { room: { p: 0, off: 0 } }, exit: 1 },
  door: { cam: true, len: 6.12, doors: { hall: { p: 0, off: 0 }, kitchen: { p: 0, off: 0.9 } }, exit: 1 },
  kitchen: { cam: true, len: 6.66, doors: { room: { p: 0, off: 0 }, door: { p: 1, off: 0 } } },
  laundry: { cam: true, len: 6.51, doors: { hall: { p: 0, off: 0 } }, exit: 1 }
};

export const joined = (a, b) => !!SPACES[a]?.doors[b] && !!SPACES[b]?.doors[a];
export const doorAt = (space, next) => SPACES[space].doors[next].p;
export const hop = (a, b) => SPACES[a].doors[b].off + LINKS.thick + SPACES[b].doors[a].off;
export const metres = (space, a, b) => Math.abs(a - b) * SPACES[space].len;
export const pathIn = (space, from, next, stops) => {
  const s = SPACES[space], set = s.ways?.[`${from}>${next}`];
  if (set) return set.slice();
  const a = doorAt(space, from), b = next ? doorAt(space, next) : s.exit ?? 1;
  return stops.filter((p) => p >= Math.min(a, b) && p <= Math.max(a, b)).sort((x, y) => (b > a ? x - y : y - x));
};
export function route(from, to) {
  const seen = { [from]: null }, queue = [from];
  while (queue.length && !(to in seen)) { const at = queue.shift(); for (const n of Object.keys(SPACES[at].doors)) if (!(n in seen) && joined(at, n)) { seen[n] = at; queue.push(n); } }
  if (!(to in seen)) return null;
  const out = []; for (let x = to; x !== from; x = seen[x]) out.unshift(x);
  return out;
}
export function legs(space, p, via, goal = null) {
  const out = [];
  let at = space, here = p;
  for (const next of via) {
    const d = doorAt(at, next);
    if (metres(at, here, d) > 0) out.push({ space: at, from: here, to: d, m: metres(at, here, d) });
    here = doorAt(next, at); out.push({ hop: next, by: at, p: here, m: hop(at, next) }); at = next;
  }
  if (goal !== null && metres(at, here, goal) > 0) out.push({ space: at, from: here, to: goal, m: metres(at, here, goal) });
  return out;
}
