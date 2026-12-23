import { createSim, step, setInput } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { readFileSync } from 'node:fs';
import { hintFor } from '../js/hint.js';
import { soundsFor } from '../js/sound-map.js';
import { STEP } from '../js/table.js';
import { HOURS } from '../js/clock-hand.js';
import { bossPips } from '../js/boss.js';

const TODO_SOUND = /^(chain|doll|lift|wheel|floor)\./;
const errors = [], hints = new Set();
const expect = (cond, msg) => { if (!cond) errors.push(msg); };
const sim = createSim({ set: 1 });
const st = attachStage(sim, 1);
const run = (sec) => {
  for (let i = 0, n = Math.round(sec / STEP); i < n; i++) {
    step(sim);
    if (i % 96 === 0) for (const lang of ['ko', 'en']) {
      const text = hintFor(sim, lang, true);
      if (typeof text !== 'string') errors.push(`no hint in ${st.state}`);
      hints.add(text);
    }
  }
};
const until = (done, limit) => {
  const from = sim.t;
  while (!done() && sim.t - from < limit) run(0.02);
  return done();
};
const has = (ev) => sim.events.some((e) => e.ev === ev);
const park = () => { sim.ball = { ...sim.ball, mode: 'drained', x: 270, y: 990, vx: 0, vy: 0 }; sim.respawnAt = 1e9; };
const shoot = (x, y, vx, vy) => { sim.ball = { ...sim.ball, mode: 'field', x, y, vx, vy, gatePassed: true, angPrev: null, linePrev: undefined }; };
const ride = () => {
  expect(until(() => sim.movers.car.mode === 'down', 6), 'lift comes back down');
  const n = sim.events.length;
  shoot(48, 560, 0, 0);
  expect(until(() => sim.events.slice(n).some((e) => e.ev === 'lift.throw'), 5), 'lift carries and throws the ball');
};

setInput(sim, 'P', true);
run(0.6);
setInput(sim, 'P', false);
run(1.5);
expect(st.state === 'S1' && st.dolls.on, `dolls start after launch, got ${st.state}`);
expect(st.shutters.every((s) => !s.target.solid), 'stage 1 shutters stay off');
park();
const top = st.dolls.chains[0].y;
run(6);
expect(st.dolls.chains[0].y > top + 40, 'chains come down');
expect(until(() => has('chain.slip'), 40), 'a chain that reaches the line slips back');
for (const d of st.dolls.dolls) d.target.onHit(sim, 400, 600);
run(0.1);
expect(st.state === 'S1>S2' && Math.abs(st.gauge - 1 / 3) < 1e-9, `dolls cleared, got ${st.state} ${st.gauge}`);
run(1.3);
expect(st.state === 'S2' && st.pistons.every((p) => !p.target.solid), `lift stage, got ${st.state}`);
ride();
run(0.05);
expect(st.state === 'S3', `loft reached, got ${st.state}`);
const hd = st.table;
let rides = 1;
while (!hd.done && rides < 25) {
  run(1.2);
  if (hd.done) break;
  park();
  ride();
  rides++;
}
expect(hd.done && hd.level === HOURS, `hand reaches twelve by lift alone, level ${hd.level} after ${rides} rides`);
park();
expect(until(() => st.state === 'S4', 4), `boss wave, got ${st.state}`);
expect(until(() => sim.movers.floor.open === 1, 5) && sim.movers.wheel.z === 0, 'floor folded and wheel out');
const bo = st.boss;
expect(until(() => bo.mode === 'fight', 6) && bo.phase === 1 && bossPips(bo) === 10, `phase 1, got ${bo.mode} ${bo.phase}`);
expect(bo === st.bosses[1] && st.bosses[0].targets.every((t) => !t.solid), 'fork boss stays off');
const strike = (tg, thrown = false) => { sim.thrownAt = thrown ? sim.t : -9; tg.onHit(sim, 400, 600); run(0.2); };
const full = bo.hp;
strike(bo.bells[0]);
expect(bo.hp === full - 1, `flipper hit takes 1, hp ${bo.hp}`);
strike(bo.bells[0], true);
expect(bo.hp === full - 4, `lift hit takes 3, hp ${bo.hp}`);
strike(bo.bob);
strike(bo.face);
expect(bo.hp === full - 4, 'pendulum and face give no damage in phase 1');
while (bo.phase === 1 && bo.mode === 'fight') strike(bo.bells[0], true);
run(0.8);
expect(bo.phase === 2 && bo.hp === full - 9, `one bell ends phase 1, got ${bo.phase} ${bo.hp}`);
strike(bo.face);
expect(bo.hp === full - 9 && sim.events.some((e) => e.ev === 'boss.block' && e.part === 'B2.face'), 'shut door blocks');
strike(bo.bells[1]);
expect(bo.coverOpen && bo.hp === full - 9, 'bell opens the door without damage');
run(1);
expect(Math.abs(bo.swing - 0.6) < 0.01, `pendulum caught away from the lift, ${bo.swing}`);
strike(bo.face, true);
run(0.8);
expect(bo.phase === 3, `phase 3, got ${bo.phase} ${bo.hp}`);
let jump = 0, prev = bo.swing;
for (let i = 0; i < 4 / STEP; i++) {
  step(sim);
  jump = Math.max(jump, Math.abs(bo.swing - prev));
  prev = bo.swing;
}
expect(jump < 0.004, `pendulum moves smoothly, ${jump}`);
while (bo.mode === 'fight') strike(bo.bob);
expect(bo.hp === 0 && bo.mode === 'down', `boss down, got ${bo.hp} ${bo.mode}`);
expect(until(() => st.state === 'S5', 4) && bo.targets.every((t) => !t.solid), `exit, got ${st.state}`);
st.trans.mode = 'off';
until(() => sim.movers.car.mode === 'down', 5);
shoot(48, 560, 0, 0);
jumpTo(sim, 'S5');
expect(until(() => st.trans.caught, 3), 'lift holds the ball for the wall');
expect(until(() => st.set === 0, 4), 'wall swaps to stage 1');
expect(!sim.movers && sim.targets.every((t) => !/^(EL|EW|FL)/.test(t.id)), 'tower machines are gone');
expect(until(() => st.state === 'S1', 6), `stage 1 plays on, got ${st.state}`);
expect(!has('transitionLoss') && !has('boss.fire'), 'no ball lost in the wall, no boss shots');
for (const ev of ['chain.start', 'doll.hit', 'lift.board', 'lift.arrive', 'hand.rise', 'hand.push', 'hand.twelve', 'floor.fold', 'floor.open', 'boss.open', 'boss.block', 'boss.down', 'scoop.catch', 'scoop.eject']) expect(has(ev), `event ${ev}`);
const bank = Object.assign({}, ...['bank', 'clock'].map((n) => JSON.parse(readFileSync(new URL(`../audio/${n}.json`, import.meta.url))).sounds));
const todo = new Set();
for (const e of sim.events) {
  const list = soundsFor(e, { set: 1 });
  if (!list && TODO_SOUND.test(e.ev)) { todo.add(e.ev); continue; }
  expect(list, `no sound rule for ${e.ev}`);
  for (const o of list || []) expect(bank[`${o.name}@${o.mat || 'C'}`], `bank lacks ${o.name} (${e.ev})`);
}
console.log(JSON.stringify({ score: st.score, events: sim.events.length, rides, soundTodo: [...todo], hints: [...hints], errors: [...new Set(errors)] }));
console.log(errors.length ? 'FLOW2_FAIL' : 'FLOW2_PASS');
process.exit(errors.length ? 1 : 0);
