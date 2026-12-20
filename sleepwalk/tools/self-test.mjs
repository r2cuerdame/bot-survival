import { STAGES } from '../js/stages.js';
import { auditStage, createState, slide, tick, walkOnly } from '../js/core.js';

let failed = 0;

function check(name, cond, detail = '') {
  if (!cond) failed += 1;
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function room(rows, walkerStart, extra = {}) {
  const grid = [];
  rows.forEach((line, r) => {
    line.split(' ').forEach((code, c) => {
      const id = `t${c}${r}`;
      const map = {
        '.': { kind: 'floor' },
        '_': { kind: 'void' },
        'X': { kind: 'hazard' },
        'B': { kind: 'bed' },
        'F': { kind: 'fridge' },
        '#': { kind: 'pillar', locked: true },
        'L': { kind: 'decor', locked: true },
        '>': { kind: 'turn', turnDir: 'right' },
        'v': { kind: 'turn', turnDir: 'down' },
        '<': { kind: 'turn', turnDir: 'left' },
        '^': { kind: 'turn', turnDir: 'up' },
        'R': { kind: 'flip', turnDir: 'right' },
        'D': { kind: 'flip', turnDir: 'down' }
      };
      grid.push({ id, ...map[code] });
    });
  });
  return { id: extra.id || 'unit', walkerSpeed: 0.3, alarmSec: 60, walkerStart, grid, ...extra };
}

const bounce = room(['. . L L', 'L L L L', 'L L L L', 'L L L _'], { col: 0, row: 0, dir: 'left', progress: 0.5 });
const b = createState(bounce);
const bEvents = [];
for (let i = 0; i < 8; i++) bEvents.push(...tick(b));
check('blocked edge reverses walker', bEvents.includes('bounce') && b.walker.dir === 'right');

const teeter = room(['. _ L L', 'L L L L', 'L L L L', 'L L L L'], { col: 0, row: 0, dir: 'right', progress: 0.5 });
const t = createState(teeter);
const tEvents = [];
for (let i = 0; i < 30; i++) tEvents.push(...tick(t));
check('void ahead teeters then turns back', tEvents.includes('teeter') && tEvents.includes('teeter-turn') && t.walker.dir === 'left');

const hz = room(['. X L L', 'L L L L', 'L L L L', 'L L L _'], { col: 0, row: 0, dir: 'right', progress: 0.5 });
check('hazard entry fails on first entry tick', walkOnly(hz).reason === 'hazard');

const carry = room(['. _ L L', 'L L L L', 'L L L L', 'L L L L'], { col: 0, row: 0, dir: 'down', progress: 0.2 });
const cs = createState(carry);
const res = slide(cs, 0, 0);
check('slide carries walker with tile', res.carried && cs.walker.col === 1 && cs.walker.progress === 4 && cs.carries === 1);

const flip = room(['. R . .', '. . . .', '. . . .', '. . . _'], { col: 0, row: 0, dir: 'right', progress: 0.5 });
const fs = createState(flip);
const fEvents = [];
for (let i = 0; i < 40 && fs.walker.col <= 1; i++) fEvents.push(...tick(fs));
check('flip rug turns then reverses on exit', fEvents.includes('flip') && fEvents.includes('flip-reverse') && fs.grid[1].turnDir === 'left' && fs.walker.dir === 'right');

const staticMaze = room(['. . . v', 'L L L .', 'L L L B', 'L L L _'], { col: 0, row: 0, dir: 'right', progress: 0.2, }, { id: 'static-maze' });
const staticAudit = auditStage(staticMaze);
check('self-test rejects zero-input win', staticAudit.issues.includes('wins with zero input'));

const detour = room(['. . . _', 'L L L v', 'L L L B', 'L L L L'], { col: 0, row: 0, dir: 'right', progress: 0.2 }, { id: 'no-carry-maze' });
const detourAudit = auditStage(detour);
check('self-test rejects maze solvable without carry', detourAudit.issues.some(s => s.startsWith('static-maze')), detourAudit.issues.join('; '));

const unitFailed = failed;
if (process.argv.includes('--units')) {
  console.log(unitFailed ? `\n${unitFailed} UNIT FAILED` : '\nUNITS PASS');
  process.exit(unitFailed ? 1 : 0);
}
console.log('\n-- STAGE GATE (carry required / par / idle) --');
for (const stage of STAGES) {
  const a = auditStage(stage);
  console.log(JSON.stringify(a));
  check(`${stage.code} solvable`, a.solved);
  check(`${stage.code} carry required (no static maze)`, a.carryRequired, a.issues.join('; '));
  check(`${stage.code} declared par matches solver`, !a.issues.some(s => s.startsWith('par mismatch')), a.issues.find(s => s.startsWith('par')) || '');
  check(`${stage.code} idle play does not win`, a.idle !== 'won', `idle → ${a.idle}`);
}

console.log(failed ? `\nunits ${unitFailed ? 'FAIL' : 'PASS'} / stage gate ${failed - unitFailed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
