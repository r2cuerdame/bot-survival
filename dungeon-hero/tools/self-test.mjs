import { parseLevel, replay, stepEx, attackPower } from '../js/core.js';
import { solveBFS, solveIDDFS } from '../js/solver.js';
import { LEVELS } from '../js/levels.js';
import { generate, acceptLevel } from '../js/gen.js';

let fails = 0;
const check = (cond, msg) => {
  if (!cond) { fails++; console.log(`FAIL ${msg}`); }
};

check(attackPower('W', 1, 'F') === 2, 'advantage +1');
check(attackPower('F', 1, 'W') === 0, 'disadvantage -1');
check(attackPower(null, 0, 'F') === 0, 'empty hero');

const unit = parseLevel({ map: ['## ## ## ## ## ##', '## @. f1 f1 .. ##', '## w1 ## ## W2 ##', '## >. %. .. .. ##', '## ## ## ## ## ##'] });
let s = unit.start;
let r = stepEx(unit, s, 'R');
check(r.ok && r.events[0].t === 'merge' && r.state.runes.some((x) => x.e === 'F' && x.lv === 2), 'merge f1+f1 -> f2');
r = stepEx(unit, s, 'D');
check(r.ok && r.events[0].t === 'absorb' && r.state.he === 'W' && r.state.hl === 1, 'absorb when push blocked');
r = stepEx(unit, r.state, 'U');
r = stepEx(unit, r.state, 'R');
check(r.ok && r.state.he === 'W', 'carry power');
const weak = stepEx(unit, { ...unit.start, hp: 10, he: 'F', hl: 2 }, 'D');
check(!weak.ok && weak.reason === 'weak', 'weak attack refused, no turn');
const kill = stepEx(unit, { ...unit.start, hp: 10, he: 'W', hl: 2 }, 'D');
check(kill.ok && kill.state.he === null && kill.state.hl === 0 && kill.state.hp === 10, 'defeat drains power, hero stays');
const prismWalk = stepEx(unit, { ...unit.start, hp: 21, he: 'F', hl: 1, runes: [] }, 'L');
check(prismWalk.ok && prismWalk.state.he === 'W', 'prism cycles hero F->W');

console.log('level  par  bfs  iddfs  paths  strategies  states');
for (const def of LEVELS) {
  const lv = parseLevel(def);
  const b = solveBFS(lv);
  const deep = def.par <= 24;
  const i = deep ? solveIDDFS(lv, def.par + 1) : { solvable: true, min: b.min };
  check(b.solvable, `${def.id} solvable`);
  check(b.min === def.par, `${def.id} par ${def.par} == bfs ${b.min}`);
  check(i.solvable && i.min === b.min, `${def.id} iddfs ${i.min} == bfs ${b.min}`);
  check(b.eventUnique, `${def.id} unique strategy (${b.sigs && b.sigs.length})`);
  const rp = replay(lv, b.path.split(''));
  check(rp.ok && rp.win, `${def.id} replay wins`);
  const short = deep ? solveIDDFS(lv, def.par - 1) : { solvable: false };
  check(!short.solvable, `${def.id} no solution under par`);
  console.log(`${def.id.padEnd(6)} ${String(def.par).padStart(3)} ${String(b.min).padStart(4)} ${(deep ? String(i.min) : '-').padStart(6)} ${String(b.paths).padStart(6)} ${String(b.sigs.length).padStart(11)} ${String(b.explored).padStart(7)}  ${b.sigs[0]}`);
}

const g = generate(20261222, 3, { minPar: 8, maxPar: 26 });
check(g.levels.length === 3, `generator produced ${g.levels.length}/3 in ${g.tried} drafts`);
for (const d of g.levels) {
  const again = acceptLevel({ id: d.id, map: d.map });
  check(again && again.par === d.par, `${d.id} regenerated level re-verifies`);
  console.log(`${d.id} par ${d.par} ${d.sig}`);
}

console.log(fails ? `SELF_TEST_FAIL ${fails}` : 'SELF_TEST_PASS');
process.exit(fails ? 1 : 0);
