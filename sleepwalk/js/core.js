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

export function createState(stage) {
  const tickSec = tickSeconds(stage.walkerSpeed);
  const ws = stage.walkerStart;
  return {
    grid: stage.grid.map(cloneTile),
    walker: {
      col: ws.col,
      row: ws.row,
      dir: ws.dir,
      progress: Math.round(ws.progress * UNITS),
      turned: false,
      teeter: 0
    },
    teeterUnits: 2 * Math.max(1, Math.round(TEETER_SEC / tickSec)),
    alarmTicks: Math.floor(stage.alarmSec / tickSec),
    tick: 0,
    moves: 0,
    carries: 0,
    snack: false,
    mode: 'playing',
    reason: null
  };
}

export function cloneState(s) {
  return {
    ...s,
    grid: s.grid.map(cloneTile),
    walker: { ...s.walker }
  };
}

export function tileAt(s, col, row) {
  return inBounds(col, row) ? s.grid[idx(col, row)] : null;
}

export function voidCell(s) {
  const i = s.grid.findIndex(t => t.kind === 'void');
  return { col: i % SIZE, row: Math.floor(i / SIZE) };
}

export function isBlocked(s, col, row) {
  const t = tileAt(s, col, row);
  if (!t) return true;
  return t.kind === 'pillar' || (t.kind === 'decor' && Boolean(t.locked));
}

export function slideDir(s, col, row) {
  if (s.mode !== 'playing') return null;
  const t = tileAt(s, col, row);
  if (!t || t.kind === 'void' || t.locked) return null;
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

export function slide(s, col, row) {
  const dir = slideDir(s, col, row);
  if (!dir) return null;
  const v = voidCell(s);
  const from = idx(col, row);
  const to = idx(v.col, v.row);
  s.grid[to] = s.grid[from];
  s.grid[from] = { id: `void_${s.moves}`, kind: 'void' };
  s.moves += 1;
  const w = s.walker;
  const carried = w.col === col && w.row === row;
  if (carried) {
    s.carries += 1;
    w.col = v.col;
    w.row = v.row;
    w.teeter = 0;
  } else if (w.teeter > 0) {
    const d = DIRS[w.dir];
    if (w.col + d.dx === v.col && w.row + d.dy === v.row) w.teeter = 0;
  }
  return { dir, carried, tile: s.grid[to], to: v };
}

function fail(s, reason) {
  s.mode = 'failed';
  s.reason = reason;
}

export function bedPull(s) {
  if (s.mode !== 'playing') return false;
  const w = s.walker;
  if (w.teeter > 0) return false;
  const cur = tileAt(s, w.col, w.row);
  if (!cur || cur.kind === 'void') return false;
  if (cur.kind === 'bed') return true;
  if ((cur.kind === 'turn' || cur.kind === 'flip') && !w.turned) return false;
  const nc = w.col + DIRS[w.dir].dx;
  const nr = w.row + DIRS[w.dir].dy;
  if (isBlocked(s, nc, nr)) return false;
  return tileAt(s, nc, nr).kind === 'bed';
}

export function speedMultiplier(s, fast = false) {
  return (fast ? FAST_MUL : 1) * (bedPull(s) ? BED_MUL : 1);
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
  const w = s.walker;
  const cur = tileAt(s, w.col, w.row);
  if (cur.kind === 'hazard') {
    fail(s, 'hazard');
    events.push('hazard');
    return events;
  }
  if (w.progress >= CENTER && !w.turned) {
    w.turned = true;
    if ((cur.kind === 'turn' || cur.kind === 'flip') && cur.turnDir) {
      w.dir = cur.turnDir;
      events.push(cur.kind);
    } else if (cur.kind === 'fridge' && !cur.eaten) {
      cur.eaten = true;
      s.snack = true;
      events.push('snack');
    } else if (cur.kind === 'bed') {
      s.mode = 'won';
      events.push('win');
      return events;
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
      return events;
    }
  }
  w.progress += BASE_STEP * speedMultiplier(s, fast);
  if (w.progress >= EDGE) {
    const nc = w.col + DIRS[w.dir].dx;
    const nr = w.row + DIRS[w.dir].dy;
    if (isBlocked(s, nc, nr)) {
      w.dir = OPPOSITE[w.dir];
      w.progress = BOUNCE_PROGRESS;
      w.turned = true;
      events.push('bounce');
      return events;
    }
    const next = tileAt(s, nc, nr);
    if (next.kind === 'void') {
      w.progress = TEETER_PROGRESS;
      w.teeter = s.teeterUnits;
      events.push('teeter');
      return events;
    }
    if (w.progress >= UNITS) {
      if (cur.kind === 'flip' && cur.turnDir) {
        cur.turnDir = OPPOSITE[cur.turnDir];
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
  return events;
}

export function stateKey(s) {
  const w = s.walker;
  let k = `${w.col}${w.row}${w.dir[0]}${w.progress}${w.turned ? 1 : 0}${w.teeter}|`;
  for (const t of s.grid) {
    k += t.kind === 'void' ? '_' : t.id;
    if (t.eaten) k += '*';
    if (t.kind === 'flip') k += t.turnDir[0];
    k += ',';
  }
  return k + (s.snack ? 'S' : '');
}

export function solve(stage, opts = {}) {
  const allowCarry = opts.allowCarry !== false;
  const fast = Boolean(opts.fast);
  const maxPerTick = opts.maxSlidesPerTick ?? 1;
  const maxStates = opts.maxStates ?? 400000;
  const start = createState(stage);
  const best = new Map();
  let head = [{ s: start, st: 0, path: [] }];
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
    if (waited.mode === 'won') return finish(waitNode, explored);
    if (waited.mode === 'playing') head.push(waitNode);
    if (node.st >= maxPerTick) continue;
    for (const c of slidable(s)) {
      const n = cloneState(s);
      const res = slide(n, c.col, c.row);
      if (res.carried && !allowCarry) continue;
      tail.push({
        s: n,
        st: node.st + 1,
        path: node.path.concat([{ t: s.tick, col: c.col, row: c.row, carried: res.carried }])
      });
    }
  }
  return { solved: false, exhausted: true, explored };
}

function finish(node, explored) {
  const s = node.s;
  const slides = node.path;
  return {
    solved: true,
    par: s.moves,
    carries: s.carries,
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
    idle: idle.reason || idle.mode,
    explored: free.explored + noCarry.explored,
    ok: issues.length === 0,
    issues
  };
}
