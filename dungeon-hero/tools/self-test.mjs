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


const sk = parseLevel({ map: ['## ## ## ## ## ## ##', '## @. .. K1 .. .. ##', '## .. .. .. [] >. ##', '## ## ## ## ## ## ##'] });
let ks = { ...sk.start, hp: 9, he: 'F', hl: 1 };
let kr = stepEx(sk, ks, 'R');
check(kr.ok && kr.events[0].t === 'defeat' && kr.state.alive === 0 && kr.state.bones.length === 1, 'skeleton falls to bones');
let kt = kr.state;
for (const d of ['L', 'R']) kt = stepEx(sk, kt, d).state;
check(kt.alive === 0 && kt.bones[0].t === 2, 'bones rattle 2 turns');
const rev = stepEx(sk, kt, 'D');
check(rev.ok && rev.state.alive === 1 && rev.events.some((e) => e.t === 'revive'), 'skeleton revives on 3rd turn');
const crushLive = stepEx(sk, { ...sk.start, hp: 8, crates: [9] }, 'R');
check(crushLive.ok && crushLive.state.alive === 0 && crushLive.state.crates[0] === 10 && crushLive.events.some((e) => e.t === 'crush'), 'crate crushes living skeleton');
const pinned = stepEx(sk, { ...kt, hp: 10 }, 'R');
check(pinned.ok && pinned.state.alive === 1, 'revive when hero steps off');
const held = stepEx(sk, { ...kt, hp: 9 }, 'R');
check(held.ok && held.state.alive === 0 && held.state.bones[0].t === 3, 'hero standing on bones holds revive');
const crateExit = stepEx(sk, { ...sk.start, hp: 17 }, 'R');
check(!crateExit.ok && crateExit.reason === 'crate', 'crate never blocks the exit');
const crateSlide = stepEx(sk, { ...sk.start, hp: 25 - 7, crates: [11] }, 'U');
check(crateSlide.ok === false, 'crate into wall refused');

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
