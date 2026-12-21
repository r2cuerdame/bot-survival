export const ELEMS = ['F', 'W', 'L'];
export const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
export const DIR_KEYS = ['U', 'D', 'L', 'R'];

const CYCLE = { F: 'W', W: 'L', L: 'F' };

export function beats(a, b) {
  return (a === 'F' && b === 'L') || (a === 'L' && b === 'W') || (a === 'W' && b === 'F');
}

export function cycleElem(e) {
  return e ? CYCLE[e] : e;
}

export function attackPower(he, hl, me) {
  if (!he || hl <= 0) return 0;
  if (beats(he, me)) return hl + 1;
  if (beats(me, he)) return hl - 1;
  return hl;
}

export function parseLevel(def) {
  const rows = def.map.map((r) => r.trim().split(/\s+/));
  const h = rows.length;
  const w = rows[0].length;
  const wall = new Uint8Array(w * h);
  const prism = new Uint8Array(w * h);
  const mons = [];
  const runes = [];
  let hero = -1;
  let exit = -1;
  for (let y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error(`row ${y} width ${rows[y].length} != ${w}`);
    for (let x = 0; x < w; x++) {
      const t = rows[y][x];
      const p = y * w + x;
      const a = t[0];
      const b = t[1];
      if (t === '##') wall[p] = 1;
      else if (t === '..') {}
      else if (t === '@.') hero = p;
      else if (t === '>.') exit = p;
      else if (t === '%.') prism[p] = 1;
      else if ('FWL'.includes(a) && /[1-9]/.test(b)) mons.push({ p, e: a, lv: +b });
      else if ('fwl'.includes(a) && /[1-9]/.test(b)) runes.push({ p, e: a.toUpperCase(), lv: +b });
      else throw new Error(`bad token '${t}' at ${x},${y}`);
    }
  }
  if (hero < 0) throw new Error('no hero');
  if (exit < 0) throw new Error('no exit');
  if (mons.length > 30) throw new Error('too many monsters');
  const monAt = new Int16Array(w * h).fill(-1);
  mons.forEach((m, i) => { monAt[m.p] = i; });
  const he = def.hero && def.hero.e ? def.hero.e : null;
  const hl = def.hero && def.hero.lv ? def.hero.lv : 0;
  return {
    id: def.id || '',
    name: def.name || '',
    par: def.par || 0,
    w, h, wall, prism, exit, mons, monAt,
    start: normState({ hp: hero, he, hl, alive: (1 << mons.length) - 1, runes }),
  };
}

export function normState(s) {
  const runes = s.runes.map((r) => ({ p: r.p, e: r.e, lv: r.lv })).sort((a, b) => a.p - b.p);
  return { hp: s.hp, he: s.he, hl: s.hl, alive: s.alive, runes };
}

export function stateKey(s) {
  let k = `${s.hp}${s.he || '-'}${s.hl}|${s.alive}|`;
  for (const r of s.runes) k += `${r.p}${r.e}${r.lv},`;
  return k;
}

function runeIndex(s, p) {
  for (let i = 0; i < s.runes.length; i++) if (s.runes[i].p === p) return i;
  return -1;
}

function inside(lv, x, y) {
  return x >= 0 && y >= 0 && x < lv.w && y < lv.h;
}

function aliveMonAt(lv, s, p) {
  const i = lv.monAt[p];
  return i >= 0 && (s.alive >> i) & 1 ? i : -1;
}

function solidForRune(lv, s, x, y) {
  if (!inside(lv, x, y)) return true;
  const p = y * lv.w + x;
  return lv.wall[p] === 1 || p === lv.exit || aliveMonAt(lv, s, p) >= 0;
}

export function stepEx(lv, s, dir) {
  const [dx, dy] = DIRS[dir];
  const hx = s.hp % lv.w;
  const hy = (s.hp / lv.w) | 0;
  const tx = hx + dx;
  const ty = hy + dy;
  if (!inside(lv, tx, ty)) return { ok: false, reason: 'wall' };
  const t = ty * lv.w + tx;
  if (lv.wall[t]) return { ok: false, reason: 'wall' };
  const mi = aliveMonAt(lv, s, t);
  if (mi >= 0) {
    const m = lv.mons[mi];
    const pow = attackPower(s.he, s.hl, m.e);
    if (pow <= 0 || pow < m.lv) return { ok: false, reason: 'weak', at: t, need: m.lv, pow };
    const ns = { hp: s.hp, he: null, hl: 0, alive: s.alive & ~(1 << mi), runes: s.runes };
    return { ok: true, state: ns, events: [{ t: 'defeat', at: t, e: m.e, lv: m.lv, pow }] };
  }
  const ri = runeIndex(s, t);
  if (ri >= 0) {
    const r = s.runes[ri];
    const bx = tx + dx;
    const by = ty + dy;
    if (!solidForRune(lv, s, bx, by)) {
      const b = by * lv.w + bx;
      const bi = runeIndex(s, b);
      if (bi < 0) {
        const nr = { p: b, e: r.e, lv: r.lv };
        const events = [{ t: 'push', from: t, to: b }];
        if (lv.prism[b]) { nr.e = cycleElem(nr.e); events.push({ t: 'convert', at: b, e: nr.e }); }
        const runes = s.runes.slice();
        runes[ri] = nr;
        return { ok: true, state: normState({ hp: t, he: s.he, hl: s.hl, alive: s.alive, runes }), events };
      }
      const o = s.runes[bi];
      if (o.e === r.e && o.lv === r.lv) {
        const nr = { p: b, e: r.e, lv: r.lv + 1 };
        const events = [{ t: 'merge', at: b, e: r.e, lv: nr.lv }];
        if (lv.prism[b]) { nr.e = cycleElem(nr.e); events.push({ t: 'convert', at: b, e: nr.e }); }
        const runes = s.runes.filter((_, i) => i !== ri && i !== bi);
        runes.push(nr);
        return { ok: true, state: normState({ hp: t, he: s.he, hl: s.hl, alive: s.alive, runes }), events };
      }
    }
    const runes = s.runes.filter((_, i) => i !== ri);
    const ns = { hp: t, he: r.e, hl: r.lv, alive: s.alive, runes };
    const events = [{ t: 'absorb', at: t, e: r.e, lv: r.lv }];
    if (lv.prism[t]) { ns.he = cycleElem(ns.he); events.push({ t: 'convert', at: t, e: ns.he, hero: true }); }
    return { ok: true, state: ns, events };
  }
  const ns = { hp: t, he: s.he, hl: s.hl, alive: s.alive, runes: s.runes };
  const events = [{ t: 'move', to: t }];
  if (lv.prism[t] && s.he) { ns.he = cycleElem(s.he); events.push({ t: 'convert', at: t, e: ns.he, hero: true }); }
  return { ok: true, state: ns, events };
}

export function step(lv, s, dir) {
  const r = stepEx(lv, s, dir);
  return r.ok ? r : null;
}

export function isWin(lv, s) {
  return s.alive === 0 && s.hp === lv.exit;
}

export function replay(lv, moves) {
  let s = lv.start;
  const log = [];
  for (const d of moves) {
    const r = stepEx(lv, s, d);
    if (!r.ok) return { ok: false, at: log.length, reason: r.reason, state: s, log };
    s = r.state;
    log.push({ d, events: r.events });
  }
  return { ok: true, win: isWin(lv, s), state: s, log };
}

export function signature(events, positional = false) {
  return events
    .filter((e) => e.t !== 'move' && e.t !== 'push')
    .map((e) => `${e.t}${positional ? `@${e.at}` : ''}:${e.e || ''}${e.lv || ''}`)
    .join(' ');
}
