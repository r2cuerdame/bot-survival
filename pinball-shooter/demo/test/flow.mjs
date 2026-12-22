import { createSim, step, setInput } from '../js/physics.js';
import { attachStage } from '../js/stage.js';
import { STEP } from '../js/table.js';

const sim = createSim();
const st = attachStage(sim);
const run = (sec) => { for (let i = 0, n = Math.round(sec / STEP); i < n; i++) step(sim); };
const errors = [];
const expect = (cond, msg) => { if (!cond) errors.push(msg); };
const park = () => { sim.ball.mode = 'drained'; sim.respawnAt = 1e9; };

setInput(sim, 'P', true);
run(0.6);
setInput(sim, 'P', false);
run(1.2);
expect(st.state === 'S1', `S1 after launch, got ${st.state}`);
park();
run(0.4);
expect(st.shutters.every((s) => s.z === 1 && s.target.solid), 'shutters up and solid');
for (const sh of st.shutters) sh.target.onHit(sim, 400, 600);
run(0.05);
expect(st.state === 'S1>S2', `drum after wave 1, got ${st.state}`);
expect(Math.abs(st.gauge - 1 / 3) < 1e-9, 'gauge 33%');
expect(st.shutters.every((s) => !s.target.solid), 'dropped shutters not solid');
run(1.25);
expect(st.state === 'S2' && st.drum === 1, `S2 after drum, got ${st.state} drum ${st.drum}`);
run(0.5);
expect(st.pistons.every((p) => p.z === 1 && p.target.solid), 'pistons up');
run(3);
expect(sim.events.some((e) => e.ev === 'piston.01.fire') && sim.events.some((e) => e.ev === 'piston.02.fire'), 'both pistons fire');
expect(sim.events.some((e) => e.ev === 'piston.01.load'), 'load cue before fire');
for (const pc of st.pistons) for (let k = 0; k < 3; k++) { pc.target.onHit(sim, 400, 600); run(0.2); }
expect(st.pistons.every((p) => p.broken), 'pistons broken after 3 hits');
expect(st.state === 'S2>S3', `drum after wave 2, got ${st.state}`);
expect(Math.abs(st.gauge - 2 / 3) < 1e-9, 'gauge 66%');
run(1.3);
expect(st.state === 'S3' && st.drum === 2, `S3 after drum, got ${st.state}`);
run(0.5);
expect(st.table.cards.every((c) => c.z === 1 && c.target.solid), 'turntable cards up');
const front = () => st.table.cards.reduce((a, c) => (c.y > a.y ? c : a)).id;
const f0 = front();
sim.ball = { ...sim.ball, mode: 'field', x: 270, y: 230, vx: 0, vy: 0 };
for (let i = 0; i < 2.5 / STEP; i++) { sim.ball.x = 270; sim.ball.y = 230; sim.ball.vx = sim.ball.vy = 0; step(sim); }
expect(st.table.angle === 0 && st.table.delayed, 'turn waits while ball on table');
park();
run(1.0);
expect(Math.abs(st.table.angle - Math.PI / 2) < 1e-6 && front() !== f0, `quarter turn, angle ${st.table.angle}`);
for (const c of st.table.cards) c.target.onHit(sim, 400, 600);
run(0.02);
expect(st.state === 'S3>S4' && Math.abs(st.gauge - 1) < 1e-9, `drum after wave 3, got ${st.state} gauge ${st.gauge}`);
run(1.25);
expect(st.state === 'S4' && st.boss.mode === 'vent', `boss vent, got ${st.state} ${st.boss.mode}`);
run(3.1);
const bo = st.boss;
expect(bo.mode === 'fight' && bo.phase === 1 && bo.hp === 10, `phase 1, got ${bo.mode} ${bo.phase} ${bo.hp}`);
for (let k = 0; k < 4; k++) { bo.forks[k % 2].target.onHit(sim, 400, 600); run(0.2); }
run(0.6);
expect(bo.phase === 2 && bo.hp === 6 && bo.mode === 'fight', `phase 2, got ${bo.phase} ${bo.hp}`);
while (bo.coverOpen) step(sim);
bo.cover.onHit(sim, 400, 600);
expect(bo.hp === 6 && sim.events.at(-1).ev === 'boss.block', 'closed cover blocks');
while (bo.phase === 2) { if (bo.coverOpen && bo.mode === 'fight') bo.cover.onHit(sim, 400, 600); step(sim); }
expect(bo.hp === 3, `phase 3 hp, got ${bo.hp}`);
sim.ball.x = 270;
sim.ball.y = 270;
bo.core.onHit(sim, 400, 600);
expect(bo.hp === 3, 'vanes closed at phase start block');
while (bo.mode === 'fight') { bo.core.onHit(sim, 400, 600); step(sim); }
expect(bo.hp === 0 && bo.mode === 'down', `boss down, got ${bo.hp} ${bo.mode}`);
run(2.1);
expect(st.bossDowns === 1 && st.state === 'S4>S1' && !bo.body.solid, `after boss, got ${st.state}`);
run(1.3);
expect(st.state === 'S1' && st.drum === 4, `wave 1 again (S5 not built yet), got ${st.state} drum ${st.drum}`);
const evs = sim.events.map((e) => e.ev);
for (const ev of ['shutter.E1a.drop', 'piston.01.break', 'piston.02.break', 'drum.advance', 'gauge.needle', 'turntable.turn', 'turret.E3a.drop', 'steam.vent', 'boss.lift.up', 'boss.hit', 'boss.phase.2', 'boss.phase.3', 'boss.fire', 'led.hp.tick', 'boss.down']) expect(evs.includes(ev), `event ${ev}`);
console.log(JSON.stringify({ score: st.score, events: evs.length, errors }));
console.log(errors.length ? 'FLOW_FAIL' : 'FLOW_PASS');
process.exit(errors.length ? 1 : 0);
