// SLEEPWALK twist-gimmick candidate metrics.
//   node tools/gimmick-metrics.mjs --search [--seed=N --tries=N --want=N]  → writes tools/gimmick-rooms.json
//   node tools/gimmick-metrics.mjs                                          → re-audits stored rooms, prints table
// Units: "par" = minimum slides (wait is free, ≤1 slide per tick, alarm-bounded 0-1 BFS).
//        "first-decision" = options at the tick of the optimal first slide (wait + every legal slide);
//        each option is re-solved; ok = can still finish, opt = finishes at par.
//        "greedy" = at that tick, the slide minimising walker→nearest-bed Manhattan distance (twin: sum),
//        ties → carry first → grid order; then optimal play. gap = slides − par, or "dead" (never converted).
import { readFileSync, writeFileSync } from 'node:fs';
import { STAGES } from '../js/stages.js';
import {
  createState, cloneState, slide, slidable, solve, solveFrom, tick, walkOnly,
  branchAudit, withoutGimmick, tickSeconds, effAt
} from '../js/core.js';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const ROOMS_FILE = new URL('./gimmick-rooms.json', import.meta.url);
const CAP = Number(args.cap ?? 150000);
const BCAP = Number(args.bcap ?? 60000);
const BCAP2 = Number(args.bcap2 ?? 450000); // first-decision options still unresolved at BCAP are retried once here

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DIR = ['up', 'down', 'left', 'right'];

function baseRoom(r, n, g) {
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const kinds = ['void', 'bed'];
  if (g === 'twin') kinds.push('bed');
  if (g === 'dream') kinds.push('moon');
  const hz = 1 + (r() < 0.5 ? 1 : 0);
  for (let i = 0; i < hz; i++) kinds.push('hazard');
  const turns = Math.floor(r() * 3);
  for (let i = 0; i < turns; i++) kinds.push('turn');
  if (r() < 0.4) kinds.push('fridge');
  const locks = 2 + Math.floor(r() * 3);
  for (let i = 0; i < locks; i++) kinds.push(r() < 0.25 ? 'pillar' : 'decor');
  while (kinds.length < 16) kinds.push('floor');
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const grid = kinds.map((kind, i) => {
    const id = `${g[0]}${n}_${i % 4}${Math.floor(i / 4)}`;
    if (kind === 'turn') return { id, kind, turnDir: pick(DIR) };
    if (kind === 'decor' || kind === 'pillar') return { id, kind, locked: true };
    return { id, kind };
  });
  if (g === 'dream') {
    const cand = grid.map((t, i) => i).filter(i => ['floor', 'decor', 'pillar', 'turn'].includes(grid[i].kind));
    const k = 2 + Math.floor(r() * 2);
    for (let c = 0; c < k && cand.length; c++) {
      const i = cand.splice(Math.floor(r() * cand.length), 1)[0];
      const t = grid[i];
      const roles = t.kind === 'floor'
        ? [{ kind: 'pillar' }, { kind: 'hazard' }, { kind: 'turn', turnDir: pick(DIR) }]
        : [{ kind: 'floor' }, { kind: 'turn', turnDir: pick(DIR) }];
      t.dream = pick(roles);
    }
  }
  const floors = grid.map((t, i) => (t.kind === 'floor' && !t.dream ? i : -1)).filter(i => i >= 0);
  const need = g === 'twin' ? 2 : 1;
  if (floors.length < need) return null;
  const starts = [];
  for (let k = 0; k < need; k++) {
    const si = floors.splice(Math.floor(r() * floors.length), 1)[0];
    starts.push({ col: si % 4, row: Math.floor(si / 4), dir: pick(DIR), progress: 0.15 });
  }
  const room = { id: `${g}-${n}`, gimmick: g, walkerSpeed: 0.3, alarmSec: 60, grid };
  if (g === 'twin') room.walkerStarts = starts;
  else room.walkerStart = starts[0];
  if (g === 'ear') room.ear = r() < 0.5 ? { cap: 2 + Math.floor(r() * 2) } : { cap: 2, decaySec: 4 };
  return room;
}

function nearestBed(s, w) {
  let best = 99;
  s.grid.forEach((t, i) => {
    if (effAt(s, i % 4, Math.floor(i / 4)).kind === 'bed') best = Math.min(best, Math.abs(i % 4 - w.col) + Math.abs(Math.floor(i / 4) - w.row));
  });
  return best;
}

function fmt(r) {
  if (r.solved) return `${r.par}`;
  return r.exhausted ? '불가' : `미판정(${CAP})`;
}

function firstDecision(stage, sol) {
  const s = createState(stage);
  const t0 = sol.slides[0].t;
  while (s.tick < t0 && s.mode === 'playing') tick(s);
  const opts = [];
  const w = cloneState(s);
  tick(w);
  opts.push({ label: 'wait', s: w, slid: 0 });
  for (const c of slidable(s)) {
    const n = cloneState(s);
    const res = slide(n, c.col, c.row);
    opts.push({ label: `(${c.col},${c.row})${res.carried ? '*' : ''}`, s: n, slid: 1, carried: res.carried, c });
  }
  let ok = 0;
  let opt = 0;
  let unk = 0;
  const detail = [];
  for (const o of opts) {
    let total = null;
    if (o.s.mode === 'won') total = o.slid;
    else if (o.s.mode === 'playing') {
      const q = { slidesThisTick: o.slid };
      let r = solveFrom(o.s, { ...q, maxStates: BCAP });
      if (!r.solved && !r.exhausted) r = solveFrom(o.s, { ...q, maxStates: BCAP2 });
      if (r.solved) total = r.par + o.slid;
      else if (!r.exhausted) { unk += 1; o.unknown = true; }
      o.explored = r.explored;
    }
    o.total = total;
    if (total !== null) ok += 1;
    if (total === sol.par) opt += 1;
    const verdict = o.s.mode === 'failed' ? o.s.reason : o.unknown ? '미판정' : 'dead';
    detail.push(`${o.label}:${total === null ? verdict : total}`);
  }
  const slides = opts.filter(o => o.slid);
  let greedy = null;
  if (slides.length) {
    const score = o => o.s.walkers.filter(x => !x.asleep).reduce((a, x) => a + nearestBed(o.s, x), 0);
    slides.sort((a, b) => score(a) - score(b) || (b.carried ? 1 : 0) - (a.carried ? 1 : 0));
    const g = slides[0];
    const gap = g.total !== null ? `+${g.total - sol.par}` : g.unknown ? `미판정(${BCAP2})` : `dead${g.s.mode === 'failed' ? '' : ` (소진 ${g.explored})`}`;
    greedy = { pick: g.label, gap };
  }
  return { t: t0, options: opts.length, ok, opt, unk, detail: detail.join(' '), greedy };
}

function audit(stage) {
  const g = stage.gimmick;
  const tickSec = tickSeconds(stage.walkerSpeed);
  const on = solve(stage, { maxStates: CAP });
  const noCarry = solve(stage, { maxStates: CAP, allowCarry: false });
  const offStage = g ? withoutGimmick(stage, g) : null;
  const off = offStage ? solve(offStage, { maxStates: CAP }) : null;
  const offNoCarry = offStage ? solve(offStage, { maxStates: CAP, allowCarry: false }) : null;
  const idle = walkOnly(stage);
  const row = {
    id: stage.id, code: stage.code || stage.id, gimmick: g || '-',
    solved: on.solved, par: on.solved ? on.par : null, carries: on.solved ? on.carries : null,
    clearSec: on.solved ? Number((on.ticks * tickSec).toFixed(1)) : null,
    solution: on.solved ? on.slides.map(p => `t${p.t}(${p.col},${p.row})${p.carried ? '*' : ''}`).join(' ') : '',
    noCarry: fmt(noCarry), off: off ? fmt(off) : '-', offNoCarry: offNoCarry ? fmt(offNoCarry) : '-',
    offFirst: off && off.solved && !off.slides.length ? '무입력 승리' : off && off.solved ? `t${off.slides[0].t}(${off.slides[0].col},${off.slides[0].row})` : '-',
    idle: idle.reason || idle.mode
  };
  if (on.solved) {
    row.first = firstDecision(stage, on);
    const b = branchAudit(stage, on.slides, { branchMaxStates: BCAP });
    row.traps = b.traps;
    row.detours = b.detours;
    row.unknown = b.unknown;
  }
  return row;
}

function gate(stage) {
  if (!stage) return 'null';
  if (walkOnly(stage).mode === 'won') return 'idle-win';
  const pre = solve(stage, { maxStates: 25000 });
  if (!pre.solved) return 'unsolved';
  if (pre.carries === 0 || pre.par < 3 || pre.par > 10) return 'par-range';
  if (pre.ticks * tickSeconds(stage.walkerSpeed) > stage.alarmSec * 0.75) return 'slow';
  const noCarry = solve(stage, { maxStates: CAP, allowCarry: false });
  if (noCarry.solved || !noCarry.exhausted) return 'static';
  const off = solve(withoutGimmick(stage, stage.gimmick), { maxStates: CAP });
  if (off.solved && off.par === pre.par) {
    const a = off.slides.map(p => `${p.col}${p.row}`).join();
    const b = pre.slides.map(p => `${p.col}${p.row}`).join();
    if (a === b) return 'gimmick-irrelevant';
  }
  return null;
}

if ('search' in args) {
  const seed = Number(args.seed ?? 20261220);
  const tries = Number(args.tries ?? 3000);
  const want = Number(args.want ?? 3);
  const out = [];
  const stats = {};
  for (const g of ['ear', 'dream', 'twin']) {
    const r = rng(seed + g.length * 7919 + g.charCodeAt(0));
    const rej = {};
    const found = [];
    let n = 0;
    for (; n < tries && found.length < want; n++) {
      const room = baseRoom(r, n, g);
      const why = gate(room);
      if (why) { rej[why] = (rej[why] || 0) + 1; continue; }
      found.push(room);
      console.log(`${g} #${n} pass`);
    }
    stats[g] = { tried: n, pass: found.length, rejects: rej };
    console.log(g, JSON.stringify(stats[g]));
    found.forEach((room, i) => out.push({ ...room, id: `${g}-${String(i + 1).padStart(2, '0')}`, code: `${g.toUpperCase()} ${String(i + 1).padStart(2, '0')}`, searchIndex: room.id }));
  }
  writeFileSync(ROOMS_FILE, JSON.stringify({ seed, tries, cap: CAP, stats, rooms: out }, null, 1) + '\n');
  console.log(`wrote ${out.length} rooms`);
  process.exit(0);
}

const data = JSON.parse(readFileSync(ROOMS_FILE, 'utf8'));
const rows = [];
for (const st of STAGES) rows.push(audit({ ...st, gimmick: null }));
for (const room of data.rooms) rows.push(audit(room));
console.log(`state cap ${CAP} (first-decision/branch cap ${BCAP}); search seed ${data.seed}, tries/gimmick ${data.tries}`);
console.log('search stats', JSON.stringify(data.stats));
console.log('| room | gimmick | par | carry | clear s | carry off | gimmick off (par / first slide) | gimmick off + carry off | first decision t: ok/opt/options | greedy first → gap | traps / detours on optimal line | idle |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  const f = r.first;
  console.log(`| ${r.code} | ${r.gimmick} | ${r.par ?? '불가'} | ${r.carries ?? '-'} | ${r.clearSec ?? '-'} | ${r.noCarry} | ${r.off}${r.offFirst !== '-' ? ' / ' + r.offFirst : ''} | ${r.offNoCarry} | ${f ? `t${f.t}: ${f.ok}/${f.opt}/${f.options}${f.unk ? ` (?${f.unk})` : ''}` : '-'} | ${f && f.greedy ? `${f.greedy.pick} → ${f.greedy.gap}` : '-'} | ${r.traps ?? '-'} / ${r.detours ?? '-'}${r.unknown ? ` (?${r.unknown})` : ''} | ${r.idle} |`);
}
if ('verbose' in args) for (const r of rows) console.log(`${r.code}: ${r.solution}\n   first: ${r.first ? r.first.detail : '-'}`);
