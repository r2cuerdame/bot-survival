import { emit } from './physics.js';

export const SHUTTERS = [
  { id: 'E1a', x: 170, y: 200 },
  { id: 'E1b', x: 270, y: 170 },
  { id: 'E1c', x: 370, y: 200 },
];
const RISE = 0.267;
const DROP = 0.183;
const DRUM_TIME = 1.2;

export function attachStage(sim) {
  const st = {
    state: 'S0', score: 0, gauge: 0, gaugeShown: 0, drum: 0, drumFrom: 0, drumAt: -9,
    shutters: SHUTTERS.map((s) => ({ ...s, z: 0, want: 0, hitAt: -9, dropAt: -9, down: false })),
    waveClears: 0,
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
  sim.listeners.push((e) => {
    if (e.ev === 'rollover.01.pass' && st.state === 'S0') startWave1(sim);
    if (e.ev.endsWith('.hit') && e.jn) st.score += e.ev.startsWith('bumper') ? 100 : e.ev.startsWith('sling') ? 30 : 0;
  });
  sim.tickers.push(tickStage);
  return st;
}

function startWave1(sim) {
  const st = sim.stage;
  st.state = 'S1';
  for (const sh of st.shutters) {
    sh.down = false;
    sh.want = 1;
  }
}

function ballOver(sim, sh, pad) {
  const b = sim.ball;
  if (b.mode === 'drained') return false;
  return Math.abs(b.x - sh.x) < 23 + b.r + pad && Math.abs(b.y - sh.y) < 7 + b.r + pad;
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
  if (st.state === 'S1' && st.shutters.every((s) => s.down)) {
    st.state = 'S1>S2';
    st.gauge = 1 / 3;
    st.waveClears++;
    emit(sim, 'gauge.needle', 'G1', { value: +st.gauge.toFixed(3) });
    st.drumFrom = st.drum;
    st.drumAt = sim.t;
    emit(sim, 'drum.advance', 'D1', { to: st.drum + 1 });
  }
  if (st.state === 'S1>S2' && sim.t - st.drumAt >= DRUM_TIME) {
    st.drum += 1;
    st.state = 'S1';
    startWave1(sim);
  }
  st.gaugeShown += (st.gauge - st.gaugeShown) * Math.min(1, dt * 12);
}
