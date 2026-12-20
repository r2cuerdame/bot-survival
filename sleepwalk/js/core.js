export const SIZE = 4;
export const UNITS = 20;
export const BASE_STEP = 2;
export const CENTER = 9;
export const EDGE = 19;
export const BOUNCE_PROGRESS = 4;
export const TEETER_PROGRESS = 18;
export const TEETER_SEC = 0.92;
export const FAST_MUL = 2.5;
export const BED_MUL = 2;

export const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 }
};

export const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

// Opt-in twist gimmicks (all off unless the stage declares them):
//   ear   — stage.ear = { cap, decaySec? }: a slide whose source cell is within 1 step of an awake
//           walker (incl. carrying it) adds 1 noise; noise >= cap wakes the room (fail 'woke').
//           With decaySec, 1 noise drains after each quiet decaySec.
//   dream — tiles of kind 'moon' (walk like floor) toggle s.phase when a walker reaches their centre.
//           Any tile may carry `dream: { kind, turnDir?, locked? }` = its role while phase is 1.
//           Dream roles are limited to floor/pillar/decor/hazard/turn/bed (no flip/fridge mutation).
//   twin  — stage.walkerStarts = [ws0, ws1]: two walkers tick in order. A walker reaching a bed
//           centre falls asleep and stops; the room is won when every walker sleeps. A cell holding
//           another walker (or a sleeper's bed) blocks like a pillar. A slide carries every walker on it.
export const GIMMICKS = ['ear', 'dream', 'twin'];

export function tickSeconds(walkerSpeed) {
  return BASE_STEP / UNITS / walkerSpeed;
}

function idx(col, row) {
  return row * SIZE + col;
}

function inBounds(col, row) {
  return col >= 0 && col < SIZE && row >= 0 && row < SIZE;
}

function cloneTile(t) {
  return { ...t };
}

function makeWalker(ws) {
  return {
    col: ws.col,
    row: ws.row,
    dir: ws.dir,
    progress: Math.round(ws.progress * UNITS),
    turned: false,
    teeter: 0,
    asleep: false
  };
}

export function createState(stage) {
  const tickSec = tickSeconds(stage.walkerSpeed);
  const starts = stage.walkerStarts || [stage.walkerStart];
  const walkers = starts.map(makeWalker);
  return {
    grid: stage.grid.map(cloneTile),
    walkers,
    walker: walkers[0],
    teeterUnits: 2 * Math.max(1, Math.round(TEETER_SEC / tickSec)),
    alarmTicks: Math.floor(stage.alarmSec / tickSec),
    freezeTicks: Math.max(0, Math.ceil((stage.slideFreezeSec || 0) / tickSec - 1e-9)),
    freeze: 0,
    earCap: stage.ear ? stage.ear.cap : 0,
    earDecayTicks: stage.ear && stage.ear.decaySec ? Math.max(1, Math.round(stage.ear.decaySec / tickSec)) : 0,
    noise: 0,
    quiet: 0,
    phase: 0,
    tick: 0,
    moves: 0,
    carries: 0,
    snack: false,
    mode: 'playing',
    reason: null
  };
}

export function cloneState(s) {
  const walkers = s.walkers.map(w => ({ ...w }));
  return {
    ...s,
    grid: s.grid.map(cloneTile),
    walkers,
    walker: walkers[0]
  };
}

// Tile as it behaves right now (dream role while phase 1). Mutations go to the raw tile.
export function effTile(s, t) {
  if (!t) return t;
  if (s.phase && t.dream) return { ...t, locked: false, ...t.dream };
  return t;
}

export function tileAt(s, col, row) {
  return inBounds(col, row) ? s.grid[idx(col, row)] : null;
}

export function effAt(s, col, row) {
  return effTile(s, tileAt(s, col, row));
}

export function voidCell(s) {
  const i = s.grid.findIndex(t => t.kind === 'void');
  return { col: i % SIZE, row: Math.floor(i / SIZE) };
}

export function isBlocked(s, col, row) {
  const t = effAt(s, col, row);
  if (!t) return true;
  return t.kind === 'pillar' || (t.kind === 'decor' && Boolean(t.locked));
}

function occupiedByOther(s, w, col, row) {
  return s.walkers.some(o => o !== w && o.col === col && o.row === row);
}

export function slideDir(s, col, row) {
  if (s.mode !== 'playing') return null;
  const t = effAt(s, col, row);
  if (!t || t.kind === 'void' || t.locked || t.kind === 'pillar') return null;
  const v = voidCell(s);
  if (Math.abs(v.col - col) + Math.abs(v.row - row) !== 1) return null;
  if (v.col > col) return 'right';
  if (v.col < col) return 'left';
  if (v.row > row) return 'down';
  return 'up';
}

export function slidable(s) {
  const v = voidCell(s);
  const out = [];
  for (const d of Object.values(DIRS)) {
    const c = v.col + d.dx;
    const r = v.row + d.dy;
    if (slideDir(s, c, r)) out.push({ col: c, row: r });
  }
  return out;
}

function fail(s, reason) {
  s.mode = 'failed';
  s.reason = reason;
}

export function slide(s, col, row) {
  const dir = slideDir(s, col, row);
  if (!dir) return null;
  const v = voidCell(s);
  const from = idx(col, row);
  const to = idx(v.col, v.row);
  s.grid[to] = s.grid[from];
  s.grid[from] = { id: `void_${s.moves}`, kind: 'void' };
  s.moves += 1;
  s.freeze = s.freezeTicks;
  let carried = false;
  let loud = false;
  for (const w of s.walkers) {
    if (!w.asleep && Math.abs(w.col - col) + Math.abs(w.row - row) <= 1) loud = true;
    if (w.col === col && w.row === row) {
      carried = true;
      w.col = v.col;
      w.row = v.row;
      w.teeter = 0;
    } else if (w.teeter > 0) {
      const d = DIRS[w.dir];
      if (w.col + d.dx === v.col && w.row + d.dy === v.row) w.teeter = 0;
    }
  }
  if (carried) s.carries += 1;
  let woke = false;
  if (s.earCap && loud) {
    s.noise += 1;
    s.quiet = 0;
    if (s.noise >= s.earCap) {
      fail(s, 'woke');
      woke = true;
    }
  }
  return { dir, carried, tile: s.grid[to], to: v, loud: s.earCap ? loud : false, woke };
}

export function bedPull(s, w = s.walker) {
  if (s.mode !== 'playing' || w.asleep) return false;
  if (w.teeter > 0) return false;
  const cur = effAt(s, w.col, w.row);
  if (!cur || cur.kind === 'void') return false;
  if (cur.kind === 'bed') return true;
  if ((cur.kind === 'turn' || cur.kind === 'flip') && !w.turned) return false;
  const nc = w.col + DIRS[w.dir].dx;
  const nr = w.row + DIRS[w.dir].dy;
  if (isBlocked(s, nc, nr) || occupiedByOther(s, w, nc, nr)) return false;
  return effAt(s, nc, nr).kind === 'bed';
}

export function speedMultiplier(s, fast = false, w = s.walker) {
  return (fast ? FAST_MUL : 1) * (bedPull(s, w) ? BED_MUL : 1);
}

function stepWalker(s, w, fast, events) {
  const raw = tileAt(s, w.col, w.row);
  const cur = effTile(s, raw);
  if (cur.kind === 'hazard') {
    fail(s, 'hazard');
    events.push('hazard');
    return;
  }
  if (w.progress >= CENTER && !w.turned) {
    w.turned = true;
    if ((cur.kind === 'turn' || cur.kind === 'flip') && cur.turnDir) {
      w.dir = cur.turnDir;
      events.push(cur.kind);
    } else if (cur.kind === 'fridge' && !raw.eaten) {
      raw.eaten = true;
      s.snack = true;
      events.push('snack');
    } else if (cur.kind === 'moon') {
      s.phase ^= 1;
      events.push('phase');
    } else if (cur.kind === 'bed') {
      w.asleep = true;
      events.push('sleep');
      return;
    }
  }
  if (w.teeter > 0) {
    const nc = w.col + DIRS[w.dir].dx;
    const nr = w.row + DIRS[w.dir].dy;
    if (inBounds(nc, nr) && tileAt(s, nc, nr).kind !== 'void') {
      w.teeter = 0;
    } else {
      w.teeter -= fast ? 5 : 2;
      if (w.teeter <= 0) {
        w.teeter = 0;
        w.dir = OPPOSITE[w.dir];
        w.progress = BOUNCE_PROGRESS;
        w.turned = true;
        events.push('teeter-turn');
      }
      return;
    }
  }
  w.progress += BASE_STEP * speedMultiplier(s, fast, w);
  if (w.progress >= EDGE) {
    const nc = w.col + DIRS[w.dir].dx;
    const nr = w.row + DIRS[w.dir].dy;
    if (isBlocked(s, nc, nr) || occupiedByOther(s, w, nc, nr)) {
      w.dir = OPPOSITE[w.dir];
      w.progress = BOUNCE_PROGRESS;
      w.turned = true;
      events.push('bounce');
      return;
    }
    const next = effAt(s, nc, nr);
    if (next.kind === 'void') {
      w.progress = TEETER_PROGRESS;
      w.teeter = s.teeterUnits;
      events.push('teeter');
      return;
    }
    if (w.progress >= UNITS) {
      if (raw.kind === 'flip' && raw.turnDir) {
        raw.turnDir = OPPOSITE[raw.turnDir];
        events.push('flip-reverse');
      }
      w.col = nc;
      w.row = nr;
      w.progress -= UNITS;
      w.turned = false;
      events.push('step');
      if (next.kind === 'hazard') {
        fail(s, 'hazard');
        events.push('hazard');
      }
    }
  }
}

export function tick(s, fast = false) {
  const events = [];
  if (s.mode !== 'playing') return events;
  s.tick += 1;
  if (s.tick >= s.alarmTicks) {
    fail(s, 'alarm');
    events.push('alarm');
    return events;
  }
  if (s.earDecayTicks && s.noise > 0) {
    s.quiet += fast ? 2.5 : 1;
    if (s.quiet >= s.earDecayTicks) {
      s.noise -= 1;
      s.quiet = 0;
      events.push('ear-calm');
    }
  }
  if (s.freeze > 0) {
    s.freeze -= 1;
    events.push('freeze');
    return events;
  }
  for (const w of s.walkers) {
    if (w.asleep) continue;
    stepWalker(s, w, fast, events);
    if (s.mode !== 'playing') return events;
  }
  if (s.walkers.every(w => w.asleep)) {
    s.mode = 'won';
    events.push('win');
  }
  return events;
}

export function stateKey(s) {
  let k = '';
  for (const w of s.walkers) k += `${w.col}${w.row}${w.dir[0]}${w.progress}${w.turned ? 1 : 0}${w.teeter}${w.asleep ? 'z' : ''}/`;
  k += '|';
  for (const t of s.grid) {
    k += t.kind === 'void' ? '_' : t.id;
    if (t.eaten) k += '*';
    if (t.kind === 'flip') k += t.turnDir[0];
    k += ',';
  }
  return k + (s.snack ? 'S' : '') + (s.freeze ? `f${s.freeze}` : '') + (s.phase ? 'P' : '') + (s.noise ? `n${s.noise}q${s.quiet}` : '');
}

export function solve(stage, opts = {}) {
  return solveFrom(createState(stage), opts);
}

export function solveFrom(start, opts = {}) {
  const allowCarry = opts.allowCarry !== false;
  const fast = Boolean(opts.fast);
  const maxPerTick = opts.maxSlidesPerTick ?? 1;
  const maxStates = opts.maxStates ?? 400000;
  // slidesThisTick: slides already spent on start's current tick (e.g. re-solving right after a branch slide),
  // so the per-tick limit also holds across the branch boundary.
  const best = new Map();
  let head = [{ s: start, st: opts.slidesThisTick ?? 0, path: [] }];
  let tail = [];
  let explored = 0;
  while (head.length || tail.length) {
    if (!head.length) {
      head = tail;
      tail = [];
    }
    const node = head.pop();
    const s = node.s;
    const key = `${node.st}#${stateKey(s)}`;
    const seen = best.get(key);
    if (seen !== undefined && seen <= s.tick) continue;
    best.set(key, s.tick);
    if (++explored > maxStates) return { solved: false, exhausted: false, explored };
    const waited = cloneState(s);
    tick(waited, fast);
    const waitNode = { s: waited, st: 0, path: node.path };
    if (waited.mode === 'won') return finish(waitNode, explored, start.moves, start.carries);
    if (waited.mode === 'playing') head.push(waitNode);
    if (node.st >= maxPerTick) continue;
    for (const c of slidable(s)) {
      const n = cloneState(s);
      const res = slide(n, c.col, c.row);
      if (res.carried && !allowCarry) continue;
      if (n.mode !== 'playing') continue;
      tail.push({
        s: n,
        st: node.st + 1,
        path: node.path.concat([{ t: s.tick, col: c.col, row: c.row, carried: res.carried }])
      });
    }
  }
  return { solved: false, exhausted: true, explored };
}

function finish(node, explored, baseMoves, baseCarries) {
  const s = node.s;
  const slides = node.path;
  return {
    solved: true,
    par: s.moves - baseMoves,
    carries: s.carries - baseCarries,
    snack: s.snack,
    ticks: s.tick,
    slides,
    explored
  };
}

export function walkOnly(stage, fast = false) {
  const s = createState(stage);
  while (s.mode === 'playing') tick(s, fast);
  return { mode: s.mode, reason: s.reason, ticks: s.tick, walker: { ...s.walker } };
}

// Same room with one gimmick switched off (for "does the twist change the choice?" comparisons).
export function withoutGimmick(stage, g) {
  if (g === 'ear') {
    const { ear, ...rest } = stage;
    return rest;
  }
  if (g === 'dream') {
    return {
      ...stage,
      grid: stage.grid.map(t => {
        const { dream, ...base } = t;
        return base.kind === 'moon' ? { ...base, kind: 'floor' } : base;
      })
    };
  }
  if (g === 'twin') {
    const { walkerStarts, ...rest } = stage;
    return { ...rest, walkerStart: (walkerStarts || [stage.walkerStart])[0] };
  }
  if (g === 'flip') {
    return { ...stage, grid: stage.grid.map(t => (t.kind === 'flip' ? { ...t, kind: 'turn' } : t)) };
  }
  return stage;
}

export function stageGimmicks(stage) {
  const out = [];
  if (stage.ear) out.push('ear');
  if (stage.grid.some(t => t.kind === 'moon' || t.dream)) out.push('dream');
  if (stage.walkerStarts && stage.walkerStarts.length > 1) out.push('twin');
  if (stage.grid.some(t => t.kind === 'flip')) out.push('flip');
  return out;
}

export function branchAudit(stage, solution, opts = {}) {
  const cap = { ...opts, maxStates: opts.branchMaxStates ?? 120000 };
  const s = createState(stage);
  const points = [];
  let traps = 0;
  let detours = 0;
  let unknown = 0;
  for (let i = 0; i < solution.length; i++) {
    const step = solution[i];
    while (s.tick < step.t && s.mode === 'playing') tick(s, opts.fast);
    const rest = solution.length - i;
    const alts = [];
    const waitState = cloneState(s);
    tick(waitState, opts.fast);
    const options = [{ label: 'wait', s: waitState }];
    for (const c of slidable(s)) {
      if (c.col === step.col && c.row === step.row) continue;
      const n = cloneState(s);
      slide(n, c.col, c.row);
      options.push({ label: `(${c.col},${c.row})`, s: n, slid: 1 });
    }
    for (const o of options) {
      if (o.s.mode === 'failed') {
        traps += 1;
        alts.push(`${o.label}:dead`);
        continue;
      }
      const r = solveFrom(o.s, { ...cap, slidesThisTick: o.slid || 0 });
      if (!r.solved && !r.exhausted) {
        unknown += 1;
        alts.push(`${o.label}:?`);
      } else if (!r.solved) {
        traps += 1;
        alts.push(`${o.label}:dead`);
      } else {
        const total = r.par + (o.slid || 0);
        if (total > rest) detours += 1;
        alts.push(`${o.label}:+${total - rest}`);
      }
    }
    points.push({ t: s.tick, pick: `(${step.col},${step.row})`, alts });
    slide(s, step.col, step.row);
  }
  return { points, traps, detours, unknown };
}

export function auditStage(stage, opts = {}) {
  const tickSec = tickSeconds(stage.walkerSpeed);
  const free = solve(stage, opts);
  const noCarry = solve(stage, { ...opts, allowCarry: false });
  const idle = walkOnly(stage);
  const issues = [];
  if (!free.solved) issues.push('unsolvable');
  if (noCarry.solved) issues.push(`static-maze: solvable without carry in ${noCarry.par} slides`);
  if (!noCarry.solved && !noCarry.exhausted) issues.push('no-carry search hit state cap');
  if (idle.mode === 'won') issues.push('wins with zero input');
  if (free.solved && stage.par !== undefined && free.par !== stage.par) issues.push(`par mismatch: declared ${stage.par}, solver ${free.par}`);
  let flipMatters = null;
  if (stage.grid.some(t => t.kind === 'flip')) {
    const f = solve(withoutGimmick(stage, 'flip'), opts);
    flipMatters = free.solved && (!f.solved || f.par !== free.par);
  }
  const branch = opts.branches && free.solved ? branchAudit(stage, free.slides, opts) : null;
  return {
    id: stage.id,
    tickSec: Number(tickSec.toFixed(3)),
    solved: free.solved,
    par: free.solved ? free.par : null,
    carries: free.solved ? free.carries : null,
    snack: free.solved ? free.snack : null,
    clearSec: free.solved ? Number((free.ticks * tickSec).toFixed(2)) : null,
    solution: free.solved ? free.slides.map(p => `t${p.t}:(${p.col},${p.row})${p.carried ? '*' : ''}`) : [],
    carryRequired: free.solved && !noCarry.solved && noCarry.exhausted,
    flipMatters,
    traps: branch ? branch.traps : null,
    detours: branch ? branch.detours : null,
    branches: branch ? branch.points.map(p => `t${p.t}${p.pick}[${p.alts.join(' ')}]`) : [],
    idle: idle.reason || idle.mode,
    explored: free.explored + noCarry.explored,
    ok: issues.length === 0,
    issues
  };
}
