import { auditStage, branchAudit, solve, walkOnly } from '../js/core.js';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const MIN = Number(args.min ?? 2);
const MAX = Number(args.max ?? 3);
const SEED = Number(args.seed ?? 20261222);
const TRIES = Number(args.tries ?? 4000);
const WANT = Number(args.want ?? 3);
const TURNS = Number(args.turns ?? 1);
const SPEED = Number(args.speed ?? 0.3);
const ALARM = Number(args.alarm ?? 60);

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

function makeRoom(r, n) {
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const kinds = ['void', 'bed'];
  const hz = 1 + (r() < 0.6 ? 1 : 0);
  for (let i = 0; i < hz; i++) kinds.push('hazard');
  const turns = Math.floor(r() * (TURNS + 1));
  for (let i = 0; i < turns; i++) kinds.push('turn');
  if (r() < 0.6) kinds.push('fridge');
  const locks = 2 + Math.floor(r() * 4);
  for (let i = 0; i < locks; i++) kinds.push(r() < 0.3 ? 'pillar' : 'decor');
  while (kinds.length < 16) kinds.push('floor');
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const grid = kinds.map((kind, i) => {
    const id = `t${i % 4}${Math.floor(i / 4)}`;
    if (kind === 'turn') return { id, kind, turnDir: pick(DIR) };
    if (kind === 'decor' || kind === 'pillar') return { id, kind, locked: true };
    return { id, kind };
  });
  const starts = grid.map((t, i) => (t.kind === 'floor' ? i : -1)).filter(i => i >= 0);
  if (!starts.length) return null;
  const si = pick(starts);
  return {
    id: `cand-${n}`,
    walkerSpeed: SPEED,
    alarmSec: ALARM,
    walkerStart: { col: si % 4, row: Math.floor(si / 4), dir: pick(DIR), progress: 0.15 },
    grid
  };
}

export function draw(room) {
  const ch = t => ({ void: '_', bed: 'B', hazard: 'X', fridge: 'F', pillar: '#', floor: '.' })[t.kind]
    || (t.kind === 'decor' ? 'L' : '')
    || (t.kind === 'turn' ? { up: '^', down: 'v', left: '<', right: '>' }[t.turnDir] : '?');
  const rows = [];
  for (let y = 0; y < 4; y++) rows.push(room.grid.slice(y * 4, y * 4 + 4).map(ch).join(' '));
  return rows;
}

const r = rng(SEED);
const rej = {};
const no = k => { rej[k] = (rej[k] || 0) + 1; };
const found = [];
for (let tried = 0; tried < TRIES && found.length < WANT; tried++) {
  const room = makeRoom(r, tried);
  if (!room) continue;
  if (walkOnly(room).mode === 'won') { no('idle-win'); continue; }
  const pre = solve(room, { maxStates: 30000 });
  if (!pre.solved) { no('unsolved'); continue; }
  if (pre.par < MIN || pre.par > MAX) { no('par-range'); continue; }
  const a = auditStage(room, { maxStates: 200000 });
  if (!a.carryRequired) { no('static'); continue; }
  if (a.clearSec > room.alarmSec * 0.7) { no('slow'); continue; }
  const full = solve(room, { maxStates: 200000 });
  const br = branchAudit(room, full.slides, { branchMaxStates: 40000 });
  if (br.traps < 1) { no('no-traps'); continue; }
  found.push(room);
  console.log(`#${tried} par ${a.par} carry ${a.carries} snack ${a.snack} traps ${br.traps} detours ${br.detours} clear ${a.clearSec}s`);
  console.log(`   ${draw(room).join(' / ')}  start ${JSON.stringify(room.walkerStart)}`);
  console.log(`   ${a.solution.join(' ')}`);
  console.log(`   ROOM ${JSON.stringify({ rows: draw(room), start: room.walkerStart })}`);
}
console.log(JSON.stringify(rej));
