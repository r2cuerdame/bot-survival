import { DIR_KEYS, step, stateKey, isWin, signature } from './core.js';

export function solveBFS(lv, opts = {}) {
  const maxStates = opts.maxStates || 400000;
  const sigCap = opts.sigCap || 64;
  const keys = new Map();
  const states = [];
  const dist = [];
  const preds = [];
  const add = (s) => {
    const k = stateKey(s);
    let i = keys.get(k);
    if (i === undefined) {
      i = states.length;
      keys.set(k, i);
      states.push(s);
      dist.push(-1);
      preds.push([]);
    }
    return i;
  };
  const s0 = add(lv.start);
  dist[s0] = 0;
  let frontier = [s0];
  let depth = 0;
  const goals = [];
  if (isWin(lv, lv.start)) goals.push(s0);
  let truncated = false;
  while (frontier.length && !goals.length) {
    const next = [];
    for (const i of frontier) {
      for (const d of DIR_KEYS) {
        const r = step(lv, states[i], d);
        if (!r) continue;
        const j = add(r.state);
        if (dist[j] === -1) {
          dist[j] = depth + 1;
          next.push(j);
          if (isWin(lv, r.state)) goals.push(j);
        }
        if (dist[j] === depth + 1) preds[j].push({ from: i, d, events: r.events });
      }
    }
    depth++;
    frontier = next;
    if (states.length > maxStates) { truncated = true; break; }
  }
  if (!goals.length) return { solvable: false, truncated, explored: states.length };
  const useful = new Uint8Array(states.length);
  const stack = goals.slice();
  for (const g of goals) useful[g] = 1;
  while (stack.length) {
    const j = stack.pop();
    for (const e of preds[j]) if (!useful[e.from]) { useful[e.from] = 1; stack.push(e.from); }
  }
  const succ = new Map();
  for (let j = 0; j < states.length; j++) {
    if (!useful[j]) continue;
    for (const e of preds[j]) {
      if (!useful[e.from]) continue;
      if (!succ.has(e.from)) succ.set(e.from, []);
      succ.get(e.from).push({ to: j, d: e.d, events: e.events });
    }
  }
  const goalSet = new Set(goals);
  const ways = new Map();
  const countWays = (i) => {
    if (ways.has(i)) return ways.get(i);
    let n = goalSet.has(i) ? 1 : 0;
    for (const e of succ.get(i) || []) n = Math.min(1e12, n + countWays(e.to));
    ways.set(i, n);
    return n;
  };
  const sigMemo = new Map();
  const sigsFrom = (i) => {
    if (sigMemo.has(i)) return sigMemo.get(i);
    const out = new Set();
    if (goalSet.has(i)) out.add('');
    for (const e of succ.get(i) || []) {
      const head = signature(e.events, !!opts.positional);
      for (const tail of sigsFrom(e.to)) {
        out.add(head && tail ? `${head} ${tail}` : head || tail);
        if (out.size > sigCap) break;
      }
      if (out.size > sigCap) break;
    }
    sigMemo.set(i, out);
    return out;
  };
  const path = [];
  let cur = s0;
  while (!goalSet.has(cur)) {
    const e = succ.get(cur)[0];
    path.push(e.d);
    cur = e.to;
  }
  const sigs = [...sigsFrom(s0)];
  return {
    solvable: true,
    min: depth,
    path: path.join(''),
    paths: countWays(s0),
    sigs,
    eventUnique: sigs.length === 1,
    explored: states.length,
    truncated,
  };
}

export function solveIDDFS(lv, maxDepth = 40, opts = {}) {
  const maxNodes = opts.maxNodes || 3e6;
  let nodes = 0;
  for (let limit = 0; limit <= maxDepth; limit++) {
    const seen = new Map();
    const path = [];
    const dfs = (s, g) => {
      if (isWin(lv, s)) return true;
      if (g === limit) return false;
      if (++nodes > maxNodes) throw new Error('iddfs node cap');
      const k = stateKey(s);
      const prev = seen.get(k);
      if (prev !== undefined && prev <= g) return false;
      seen.set(k, g);
      for (const d of DIR_KEYS) {
        const r = step(lv, s, d);
        if (!r) continue;
        path.push(d);
        if (dfs(r.state, g + 1)) return true;
        path.pop();
      }
      return false;
    };
    if (dfs(lv.start, 0)) return { solvable: true, min: limit, path: path.join(''), nodes };
  }
  return { solvable: false, nodes };
}
