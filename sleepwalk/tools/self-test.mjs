import { STAGES } from '../js/stages.js';
import { auditStage, createState, slide, solveFrom, tick, walkOnly, withoutGimmick } from '../js/core.js';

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
        'd': { kind: 'decor' },
        '>': { kind: 'turn', turnDir: 'right' },
        'v': { kind: 'turn', turnDir: 'down' },
        '<': { kind: 'turn', turnDir: 'left' },
        '^': { kind: 'turn', turnDir: 'up' },
        'R': { kind: 'flip', turnDir: 'right' },
        'D': { kind: 'flip', turnDir: 'down' },
        'M': { kind: 'moon' },
        'P': { kind: 'floor', dream: { kind: 'pillar' } }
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

const earRoom = room(['. . . .', '. . _ .', '. . . .', 'L L L L'], { col: 1, row: 1, dir: 'right', progress: 0.1 }, { ear: { cap: 2 } });
const es = createState(earRoom);
const e1 = slide(es, 1, 1);
const e2 = slide(es, 2, 1);
const e3 = slide(es, 1, 0);
check('ear: slides next to the walker add noise and wake at cap', e1.loud && es.mode === 'failed' && es.reason === 'woke' && !e3, `noise ${es.noise}`);
const quiet = createState(earRoom);
const q1 = slide(quiet, 3, 1);
check('ear: far slide is silent', !q1.loud && quiet.noise === 0);

const dreamRoom = room(['. M P .', 'L L L L', 'L L L L', 'L L L _'], { col: 0, row: 0, dir: 'right', progress: 0.5 });
const ds = createState(dreamRoom);
const dEv = [];
for (let i = 0; i < 40; i++) dEv.push(...tick(ds));
check('dream: moon centre flips phase and dream pillar then blocks', dEv.includes('phase') && ds.phase === 1 && dEv.includes('bounce') && ds.walker.col <= 1);
const dOff = createState(withoutGimmick(dreamRoom, 'dream'));
for (let i = 0; i < 40; i++) tick(dOff);
check('dream off: same room walks through', dOff.phase === 0 && dOff.walker.col >= 2);

const twinRoom = room(['. B L L', '. B L L', 'L L L L', 'L L L _'], null, {
  walkerStarts: [{ col: 0, row: 0, dir: 'right', progress: 0.5 }, { col: 0, row: 1, dir: 'right', progress: 0.1 }]
});
const tw = createState(twinRoom);
const twEv = [];
for (let i = 0; i < 60 && tw.mode === 'playing'; i++) twEv.push(...tick(tw));
check('twin: win only after both walkers sleep', tw.mode === 'won' && twEv.filter(x => x === 'sleep').length === 2);
const clash = room(['. . . .', 'L L L L', 'L L L L', 'L L L _'], null, {
  walkerStarts: [{ col: 0, row: 0, dir: 'right', progress: 0.5 }, { col: 2, row: 0, dir: 'left', progress: 0.5 }]
});
const cl = createState(clash);
const clEv = [];
for (let i = 0; i < 12; i++) clEv.push(...tick(cl));
check('twin: walkers bounce off each other', clEv.includes('bounce') && cl.walkers[0].col !== cl.walkers[1].col);

// Re-solving right after a branch slide must not grant a second slide on the same tick.
const r2 = room(['L v . L', '. _ . X', 'd F . d', 'L X B L'], { col: 0, row: 1, dir: 'right', progress: 0.14 }, { id: 'v1-room-02', alarmSec: 50 });
const freshSol = solveFrom(createState(r2), { maxStates: 60000 });
const spentSol = solveFrom(createState(r2), { maxStates: 60000, slidesThisTick: 1 });
check('solver: slidesThisTick blocks a 2nd slide on the start tick',
  freshSol.solved && freshSol.slides[0].t === 0 && spentSol.solved && spentSol.slides[0].t > 0,
  `first slide t${freshSol.slides?.[0]?.t} → t${spentSol.slides?.[0]?.t}`);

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
