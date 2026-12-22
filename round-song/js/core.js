export const BAR = 4;
export const JUMP = 0.9;
export const APEX = JUMP / 2;
export const HALF = 0.09;
export const CLEAR = 0.36;
export const BONK = 0.25;
export const BUFFER = 0.3;
export const STEPS = 240;

export function arc(start, t) {
  const u = (t - start) / JUMP;
  return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u);
}

export function obstacles(stage) {
  const list = [];
  stage.bars.forEach((bar, b) => {
    for (const lane of ['me', 'echo']) {
      [...bar[lane]].forEach((c, i) => {
        if (c === '.') return;
        const col = b * BAR + i / 2;
        list.push({ lane, kind: c === 'o' ? 'log' : 'spike', col, at: col + APEX, due: col + APEX + (lane === 'echo' ? BAR : 0), doomed: false, passed: false });
      });
    }
  });
  return list.sort((a, b) => a.at - b.at);
}

export function answer(stage) {
  return [...new Set(obstacles(stage).filter((o) => o.kind === 'log').map((o) => o.col))].sort((a, b) => a - b);
}

export function touches(kind, height) {
  return kind === 'log' ? height < CLEAR : height > BONK;
}

export function createRun(stage, from = -BAR) {
  const items = obstacles(stage);
  const jumps = [];
  const end = stage.bars.length * BAR + (stage.echo ? BAR : 0) + 0.25;
  let step = Math.floor(from * STEPS);
  const run = { stage, items, jumps, end, fail: null, done: false };

  run.height = (t) => {
    for (let i = jumps.length - 1; i >= 0; i -= 1) {
      if (jumps[i] <= t) return arc(jumps[i], t);
    }
    return 0;
  };
  run.echoHeight = (t) => (stage.echo ? run.height(t - BAR) : 0);
  run.judged = () => step / STEPS;

  run.tap = (t) => {
    if (run.fail || run.done) return null;
    let start = Math.max(t, step / STEPS);
    const free = jumps.length ? jumps[jumps.length - 1] + JUMP : -Infinity;
    if (start < free) {
      if (start < free - BUFFER) return null;
      start = free;
    }
    jumps.push(start);
    return start;
  };

  run.advance = (to, emit = () => {}) => {
    const last = Math.floor(to * STEPS);
    while (step < last && !run.fail && !run.done) {
      step += 1;
      const s = step / STEPS;
      const mine = run.height(s);
      const theirs = run.echoHeight(s);
      for (const o of items) {
        if (o.lane === 'echo' && !o.doomed && Math.abs(s - o.at) <= HALF && touches(o.kind, mine)) {
          o.doomed = true;
          emit('doom', o);
        }
        if (o.passed) continue;
        if (Math.abs(s - o.due) <= HALF && touches(o.kind, o.lane === 'me' ? mine : theirs)) {
          run.fail = { item: o, t: s };
          emit('fail', o);
          break;
        }
        if (s > o.due + HALF) {
          o.passed = true;
          emit('pass', o);
        }
      }
      if (!run.fail && s >= end) {
        run.done = true;
        emit('clear');
      }
    }
  };
  return run;
}
