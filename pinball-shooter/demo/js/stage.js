import { emit, mountSet } from './physics.js';
import { SETS, PLAY_SETS } from './sets.js';
import { createTurntable, startTurntable, tickTurntable } from './turntable.js';
import { createHand, startHand, tickHand, handOff, LOFT_DIAL } from './clock-hand.js';
import { createDolls, startDolls, tickDolls, dollsCleared, dollsOff } from './dolls.js';
import { foldFloor } from './tower.js';
import { createTransition, startTransition, tickTransition } from './transition.js';
import { createBoss, startBoss, tickBoss, bossTargetsOff, KINDS } from './boss.js';

export const PISTON_HW = 25;
const FIRE_EVERY = 2.5;
const LOAD = 0.3;
const SHOT_SPEED = 220;
const RISE = 0.267;
const DROP = 0.183;
const DRUM_TIME = 1.2;

const CENTERS = [
  { start: startTurntable, tick: tickTurntable, cleared: (tt) => !tt.turning && tt.cards.every((c) => c.down) },
  { start: startHand, tick: tickHand, cleared: (hd) => hd.done && hd.z <= 0 },
];
CENTERS.push(CENTERS[1]);
const isTower = (st) => !!SETS[st.set].tower;

export function applySet(sim, n) {
  const st = sim.stage, layout = SETS[n];
  st.set = n;
  if (sim.set !== layout) mountSet(sim, n);
  st.table = st.tables[n];
  st.boss = st.bosses[n];
  for (const [list, spots] of [[st.shutters, layout.shutters], [st.pistons, layout.pistons]]) {
    list.forEach((o, i) => {
      o.x = o.target.x = spots[i].x;
      o.y = o.target.y = spots[i].y;
    });
  }
}

export function attachStage(sim, set = 0) {
  const st = {
    state: 'S0', set: 0, score: 0, gauge: 0, gaugeShown: 0, drum: 0, drumFrom: 0, drumAt: -9,
    shutters: SETS[0].shutters.map((s) => ({ ...s, z: 0, want: 0, hitAt: -9, dropAt: -9, down: false })),
    waveClears: 0,
    bossDowns: 0,
    tableShow: 0,
    pistons: SETS[0].pistons.map((p) => ({ ...p, z: 0, want: 0, hp: 3, hitAt: -9, nextFire: 0, loading: false, firedAt: -9, broken: false })),
    shots: [],
  };
  sim.stage = st;
  for (const sh of st.shutters) {
    const tg = {
      id: sh.id, x: sh.x, y: sh.y, hw: 23, hh: 7, e: 0.45, solid: false,
      onHit(s, jn, v) {
        if (sh.down || sh.z < 0.9) return;
        sh.hitAt = s.t;
        emit(s, `shutter.${sh.id}.hit`, sh.id, { jn: +jn.toFixed(1), v: +v.toFixed(1) });
        sh.down = true;
        sh.want = 0;
        sh.dropAt = s.t;
        st.score += 500;
        emit(s, `shutter.${sh.id}.drop`, sh.id);
      },
    };
    sh.target = tg;
    sim.targets.push(tg);
  }
  for (const pc of st.pistons) {
    const tg = {
      id: pc.id, x: pc.x, y: pc.y, hw: PISTON_HW, hh: PISTON_HW, e: 0.5, solid: false,
      onHit(s, jn, v) {
        if (pc.broken || pc.z < 0.9 || s.t - pc.hitAt < 0.12) return;
        pc.hitAt = s.t;
        pc.hp -= 1;
        st.score += 300;
        emit(s, `piston.0${pc.n}.hit`, pc.id, { jn: +jn.toFixed(1), v: +v.toFixed(1), hp: pc.hp });
        if (pc.hp <= 0) {
          pc.broken = true;
          pc.want = 0;
          st.score += 1500;
          emit(s, `piston.0${pc.n}.break`, pc.id);
        }
      },
    };
    pc.target = tg;
    sim.targets.push(tg);
  }
  st.tables = [createTurntable(sim, st), createHand(sim, st), createHand(sim, st, LOFT_DIAL)];
  st.bosses = KINDS.map((kind) => createBoss(sim, st, kind));
  st.dolls = createDolls(sim, st);
  st.trans = createTransition();
  sim.listeners.push((e) => {
    if (e.ev === 'rollover.01.pass' && st.state === 'S0') startWave1(sim);
    if (e.ev === 'lift.throw' && st.state === 'S2' && isTower(st)) st.loft = true;
    if (e.ev.endsWith('.hit') && e.jn) st.score += e.ev.startsWith('bumper') ? 100 : e.ev.startsWith('sling') ? 30 : 0;
  });
  sim.tickers.push(tickStage);
  applySet(sim, set);
  return st;
}

function startWave1(sim) {
  const st = sim.stage;
  st.state = 'S1';
  if (isTower(st)) return startDolls(sim, st.dolls);
  for (const sh of st.shutters) {
    sh.down = false;
    sh.want = 1;
  }
}

function startWave2(sim) {
  const st = sim.stage;
  st.state = 'S2';
  if (isTower(st)) {
    st.loft = false;
    return CENTERS[st.set].start(sim, st.table);
  }
  for (const pc of st.pistons) {
    pc.hp = 3;
    pc.broken = false;
    pc.want = 1;
    pc.nextFire = sim.t + 1.2 + pc.phase;
  }
}

function startWave3(sim) {
  sim.stage.state = 'S3';
  if (isTower(sim.stage) && sim.stage.table.want) return;
  CENTERS[sim.stage.set].start(sim, sim.stage.table);
}

function startBossWave(sim) {
  const st = sim.stage;
  st.state = 'S4';
  st.gauge = 1;
  if (isTower(st)) foldFloor(sim, true);
  startBoss(sim, st.boss);
}

function startExit(sim) {
  const st = sim.stage;
  st.state = 'S5';
  st.shots = [];
  startTransition(sim, st.trans);
}

export function jumpTo(sim, state, phase = 1) {
  const st = sim.stage;
  for (const o of [...st.shutters, ...st.pistons, ...st.tables[0].cards]) {
    o.want = 0;
    o.z = 0;
    o.target.solid = false;
  }
  handOff(st.tables[1]);
  handOff(st.tables[2]);
  dollsOff(st.dolls);
  for (const bo of st.bosses) {
    bossTargetsOff(bo);
    bo.mode = 'off';
  }
  st.shots = [];
  st.trans.mode = 'off';
  st.trans.wall = 0;
  sim.holdBall = false;
  ({ S1: startWave1, S2: startWave2, S3: startWave3, S4: startBossWave, S5: startExit })[state](sim);
  if (state === 'S4' && phase > 1) st.boss.skipTo = phase;
}

function ballOver(sim, o, pad) {
  const b = sim.ball;
  if (b.mode === 'drained') return false;
  return Math.abs(b.x - o.x) < o.target.hw + b.r + pad && Math.abs(b.y - o.y) < o.target.hh + b.r + pad;
}

function tickPistons(sim, dt) {
  const st = sim.stage;
  for (const pc of st.pistons) {
    if (pc.want > pc.z) {
      if (pc.z === 0 && ballOver(sim, pc, 2)) continue;
      if (pc.z === 0) emit(sim, `piston.0${pc.n}.rise`, pc.id);
      pc.z = Math.min(1, pc.z + dt / 0.4);
    } else if (pc.want < pc.z) pc.z = Math.max(0, pc.z - dt / 0.35);
    pc.target.solid = pc.z > 0 && !pc.broken;
    if (st.state !== 'S2' || pc.broken || pc.z < 1) { pc.loading = false; continue; }
    if (!pc.loading && sim.t >= pc.nextFire - LOAD) {
      pc.loading = true;
      emit(sim, `piston.0${pc.n}.load`, pc.id);
    }
    if (pc.loading && sim.t >= pc.nextFire) {
      pc.loading = false;
      pc.firedAt = sim.t;
      pc.nextFire = sim.t + FIRE_EVERY;
      st.shots.push({ x: pc.x, y: pc.y + PISTON_HW + 6, r: 5, alive: true });
      emit(sim, `piston.0${pc.n}.fire`, pc.id);
      emit(sim, 'shot.spawn', 'SH1');
    }
  }
  const b = sim.ball;
  for (const sh of st.shots) {
    sh.y += SHOT_SPEED * dt;
    if (sh.y > 990) sh.alive = false;
    if (sh.alive && b.mode !== 'drained' && Math.hypot(b.x - sh.x, b.y - sh.y) < b.r + sh.r) {
      sh.alive = false;
      st.score += 250;
      emit(sim, 'shot.graze', 'SH1', { x: +sh.x.toFixed(1), y: +sh.y.toFixed(1) });
    }
  }
  st.shots = st.shots.filter((s) => s.alive);
}

function advanceDrum(sim, state) {
  const st = sim.stage;
  st.state = state;
  st.waveClears++;
  st.drumAt = sim.t;
  emit(sim, 'drum.advance', 'D1', { to: st.drum + 1 });
}

function tickStage(sim, dt) {
  const st = sim.stage;
  for (const sh of st.shutters) {
    const prev = sh.z;
    if (sh.want > sh.z) {
      if (sh.z === 0 && ballOver(sim, sh, 2)) continue;
      if (sh.z === 0) emit(sim, `shutter.${sh.id}.rise`, sh.id);
      sh.z = Math.min(1, sh.z + dt / RISE);
    } else if (sh.want < sh.z) sh.z = Math.max(0, sh.z - dt / DROP);
    sh.target.solid = sh.z > 0 && !sh.down;
    if (prev < 1 && sh.z === 1) sh.lockAt = sim.t;
  }
  tickPistons(sim, dt);
  tickDolls(sim, st.dolls, dt);
  const tower = isTower(st);
  if (tower) {
    sim.movers.car.hold = st.state === 'S5';
    sim.movers.car.aim = st.state === 'S4' ? 0 : st.table.level;
    sim.movers.car.shot = st.state === 'S4' ? st.boss.kind.liftThrow(st.boss) : null;
  }
  if (st.state === 'S1' && (tower ? dollsCleared(st.dolls) : st.shutters.every((s) => s.down))) {
    dollsOff(st.dolls);
    st.state = 'S1>S2';
    st.gauge = 1 / 3;
    st.waveClears++;
    emit(sim, 'gauge.needle', 'G1', { value: +st.gauge.toFixed(3) });
    st.drumFrom = st.drum;
    st.drumAt = sim.t;
    emit(sim, 'drum.advance', 'D1', { to: st.drum + 1 });
  }
  if (st.state === 'S2' && tower && st.loft) {
    st.waveClears++;
    startWave3(sim);
  }
  if (st.state === 'S2' && !tower && st.pistons.every((p) => p.broken)) {
    st.state = 'S2>S3';
    st.gauge = 2 / 3;
    st.waveClears++;
    emit(sim, 'gauge.needle', 'G1', { value: +st.gauge.toFixed(3) });
    st.drumAt = sim.t;
    emit(sim, 'drum.advance', 'D1', { to: st.drum + 1 });
  }
  if (st.state === 'S1>S2' && sim.t - st.drumAt >= DRUM_TIME) {
    st.drum += 1;
    startWave2(sim);
  }
  if (st.state === 'S2>S3' && sim.t - st.drumAt >= DRUM_TIME) {
    st.drum += 1;
    startWave3(sim);
  }
  const tableOn = st.state === 'S3' || st.state === 'S3>S4' || st.state === 'S4';
  st.tableShow = Math.max(0, Math.min(1, st.tableShow + (tableOn ? dt : -dt) / 0.3));
  const center = CENTERS[st.set];
  center.tick(sim, st.table, dt, st.state === 'S3');
  if (st.state === 'S3' && center.cleared(st.table)) advanceDrum(sim, 'S3>S4');
  if (st.state === 'S3>S4' && sim.t - st.drumAt >= DRUM_TIME) {
    st.drum += 1;
    startBossWave(sim);
  }
  if (tickBoss(sim, st, st.boss, dt)) {
    st.bossDowns += 1;
    st.waveClears++;
    startExit(sim);
  }
  const done = tickTransition(sim, st.trans, () => {
    applySet(sim, (st.set + 1) % PLAY_SETS);
    st.drum = 0;
    st.tableShow = 0;
    st.gauge = 0;
  });
  if (done === 'play') startWave1(sim);
  else if (done) st.state = 'S0';
  st.gaugeShown += (st.gauge - st.gaugeShown) * Math.min(1, dt * 12);
}
