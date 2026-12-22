import { createSim, step } from '../js/physics.js';
import { attachStage, jumpTo } from '../js/stage.js';
import { readFileSync } from 'node:fs';
import { hintFor } from '../js/hint.js';
import { soundsFor } from '../js/sound-map.js';
import { STEP } from '../js/table.js';
import { DIAL, HOURS } from '../js/clock-hand.js';

const errors = [];
const expect = (cond, msg) => { if (!cond) errors.push(msg); };
const sim = createSim({ set: 1 });
const st = attachStage(sim, 1);
const run = (sec) => {
  for (let i = 0, n = Math.round(sec / STEP); i < n; i++) {
    step(sim);
    if (i % 96 === 0) for (const lang of ['ko', 'en']) if (typeof hintFor(sim, lang, true) !== 'string') errors.push(`no hint in ${st.state}`);
  }
};
const park = () => { sim.ball = { ...sim.ball, mode: 'drained', x: 270, y: 990, vx: 0, vy: 0 }; sim.respawnAt = 1e9; };
const shoot = (x, y, vx, vy) => { sim.ball = { ...sim.ball, mode: 'field', x, y, vx, vy, gatePassed: true, angPrev: null }; };

park();
jumpTo(sim, 'S3');
run(0.6);
const hd = st.table;
expect(st.set === 1 && hd.arm && hd.arm.solid && hd.z === 1, 'hand up and solid');
expect(st.tables[0].cards.every((c) => !c.target.solid), 'turntable cards stay off');
shoot(330, 340, -900, 0);
run(0.3);
expect(hd.side === -1 && hd.level > 0, `side hit lifts the hand, side ${hd.side} level ${hd.level}`);
park();
run(1);
const before = hd.level, held = hd.phi;
shoot(DIAL.x + Math.sin(held) * 70, DIAL.y + Math.cos(held) * 70 - 60, 0, 300);
run(0.4);
expect(hd.level === before, 'hit from above keeps the hour');
expect(Math.abs(hd.phi) < Math.abs(held) - 0.05, 'hand yields under the ball');
park();
run(3);
expect(Math.abs(hd.phi - held) < 0.02, 'hand returns after the ball leaves');
let tries = 0;
while (!hd.done && tries++ < 30) {
  const s = Math.sin(hd.phi), c = Math.cos(hd.phi);
  const nx = -hd.side * c, ny = hd.side * s;
  shoot(DIAL.x + s * 95 + nx * 40, DIAL.y + c * 95 + ny * 40, -nx * 1000, -ny * 1000);
  run(0.12);
  park();
  run(0.6);
}
expect(hd.done && hd.level === HOURS, `hand reaches twelve, level ${hd.level}`);
expect(Math.abs(st.gauge - 1) < 1e-9, `gauge full, got ${st.gauge}`);
run(5.2);
const bo = st.boss;
expect(st.state === 'S4' && bo.mode === 'fight' && bo.phase === 1 && bo.hp === 10, `phase 1, got ${st.state} ${bo.mode} ${bo.phase} ${bo.hp}`);
expect(bo === st.bosses[1] && st.bosses[0].targets.every((t) => !t.solid), 'fork boss stays off');
const strike = (tg) => { tg.onHit(sim, 400, 600); run(0.2); };
for (let k = 0; k < 4; k++) strike(bo.bells[0]);
expect(bo.hp === 7, `one bell alone is not enough, hp ${bo.hp}`);
strike(bo.bob);
strike(bo.face);
expect(bo.hp === 7, 'pendulum and face give no damage in phase 1');
strike(bo.bells[1]);
strike(bo.bells[1]);
run(0.8);
expect(bo.phase === 2 && bo.hp === 5, `phase 2, got ${bo.phase} ${bo.hp}`);
strike(bo.face);
expect(bo.hp === 5 && sim.events.some((e) => e.ev === 'boss.block' && e.part === 'B2.face'), 'shut door blocks');
strike(bo.bells[1]);
expect(bo.coverOpen && bo.hp === 5, 'bell opens the door without damage');
run(1);
expect(Math.abs(bo.swing - 0.6) < 0.01, `pendulum caught on the struck side, ${bo.swing}`);
strike(bo.face);
expect(bo.hp === 4, 'open door takes damage');
run(25.2);
expect(!bo.coverOpen, 'door shuts again');
strike(bo.bells[0]);
strike(bo.face);
run(0.8);
expect(bo.phase === 3 && bo.hp === 3, `phase 3, got ${bo.phase} ${bo.hp}`);
strike(bo.bells[0]);
expect(bo.hp === 3, 'bells do nothing in phase 3');
let jump = 0, prev = bo.swing;
for (let i = 0; i < 4 / STEP; i++) {
  step(sim);
  jump = Math.max(jump, Math.abs(bo.swing - prev));
  prev = bo.swing;
}
expect(jump < 0.004, `pendulum moves smoothly, ${jump}`);
for (let k = 0; k < 3; k++) strike(bo.bob);
expect(bo.hp === 0 && bo.mode === 'down', `boss down, got ${bo.hp} ${bo.mode}`);
run(2.1);
expect(st.state === 'S5' && bo.targets.every((t) => !t.solid), `after boss, got ${st.state}`);
run(5);
expect(st.set === 0 && st.boss === st.bosses[0] && st.table === st.tables[0], 'back to stage 1 devices');
expect(st.shots.length === 0 && !sim.events.some((e) => e.ev === 'boss.fire'), 'clock boss fires no shots');
const evs = new Set(sim.events.map((e) => e.ev));
for (const ev of ['hand.rise', 'hand.push', 'hand.load', 'hand.twelve', 'boss.open', 'boss.shut', 'boss.swat', 'boss.block', 'boss.down']) expect(evs.has(ev), `event ${ev}`);
const bank = Object.assign({}, ...['bank', 'clock'].map((n) => JSON.parse(readFileSync(new URL(`../audio/${n}.json`, import.meta.url))).sounds));
for (const e of sim.events) {
  const list = soundsFor(e, { set: 1 });
  expect(list, `no sound rule for ${e.ev}`);
  for (const o of list || []) expect(bank[`${o.name}@${o.mat || 'C'}`], `bank lacks ${o.name} (${e.ev})`);
}
console.log(JSON.stringify({ score: st.score, events: sim.events.length, tries, errors }));
console.log(errors.length ? 'FLOW2_FAIL' : 'FLOW2_PASS');
process.exit(errors.length ? 1 : 0);
