import { emit, targetContact } from './physics.js';

const GUIDE = { x: 66, y: 590, w: 162, h: 112, lean: 18, parts: 10 };
const guideRail = Array.from({ length: GUIDE.parts + 1 }, (_, i) => {
  const a = (i / GUIDE.parts) * (Math.PI / 2), u = Math.cos(a);
  return [GUIDE.x + GUIDE.w * u, GUIDE.y - GUIDE.h * Math.sin(a) - GUIDE.lean * (1 - u)];
});

export const TOWER = {
  guide: guideRail,
  roof: [[22, 190], [110, 84], [270, 36], [430, 84], [518, 190]],
  shaft: { x0: 22, x1: 66, doorTop: 460, doorBottom: 590, base: 605, pad: [[22, 420], [25, 440], [25, 612]] },
  floor: { L: [74, 297], R: [422, 336], thick: 8, hang: Math.PI / 2, bevel: 1 },
  stairs: {
    x0: 430, wallEnd: 522,
    steps: [[[518, 376], [466, 392]], [[430, 430], [482, 446]], [[518, 484], [466, 500]]],
  },
  mouth: {
    laneTop: 650,
    gateTop: [486, 594],
    top: [[518, 548], [424, 580]],
    under: [[518, 644], [513, 620], [499, 602], [476, 592], [430, 590], [424, 580]],
    line: { x: 440, y0: 588, y1: 660 },
  },
  wheel: { x: 320, y: 500, hub: 25, tip: 46, teeth: 6, tick: 0.55, turn: 0.09 },
};

const CAR = { up: TOWER.floor.L[1] - 3, down: TOWER.shaft.doorBottom, tilt: 6, speed: 230, slow: 160, wait: 0.12, stay: 0.8, throws: [[430, -383], [1000, -400], [300, -550], [400, -400], [430, -383]] };
const FOLD = { speed: 0.8, wedge: 0.6, patience: 0.5, back: 0.35, pinch: 0.5, yield: 6 };

function buildCar() {
  const S = TOWER.shaft;
  const car = { y: CAR.down, v: 0, mode: 'down', since: 0, inside: false, aim: 0, shot: null, hold: false };
  car.target = { id: 'EL1', poly: [], e: 0.05, f: 0.02, solid: true, svy: 0 };
  car.place = () => {
    const lean = CAR.tilt * Math.max(-1, Math.min(1, (S.doorTop - 30 - car.y) / 30));
    car.target.poly = [[S.x0 - 6, car.y - lean], [S.x1 - 1.5, car.y], [S.x1 - 1.5, S.base + 6], [S.x0 - 6, S.base + 20]];
    car.target.svy = car.v;
  };
  car.place();
  return car;
}

function inDoorway(b) {
  const S = TOWER.shaft;
  return b.x + b.r > S.x1 - 0.5 && b.x - b.r < S.x1 + 2 && b.y > S.doorTop - 14 && b.y < S.base + b.r;
}

function overSill(b) {
  const S = TOWER.shaft, F = TOWER.floor;
  return b.x + b.r > S.x1 - 0.5 && b.x - b.r < S.x1 + 2 && b.y > F.L[1] - 30 && b.y < F.L[1] + 14;
}

function tickCar(sim, car, dt) {
  const S = TOWER.shaft, b = sim.ball;
  const live = b.mode === 'field';
  car.inside = live && b.x + b.r < S.x1 && b.y > TOWER.floor.L[1] - 10 && b.y < car.y + CAR.tilt;
  let v = 0;
  if (car.mode === 'down') {
    if (car.inside && b.y > S.doorTop) {
      car.mode = 'board';
      car.since = sim.t;
      emit(sim, 'lift.board', 'EL1');
    }
  } else if (car.mode === 'board') {
    if (!car.inside) car.mode = 'down';
    else if (!car.hold && sim.t - car.since >= CAR.wait) {
      car.mode = 'up';
      emit(sim, 'lift.up', 'EL1');
    }
  } else if (car.mode === 'up') {
    if (!(live && inDoorway(b))) v = -CAR.speed;
    if (car.y <= CAR.up) {
      car.y = CAR.up;
      v = 0;
      car.mode = 'top';
      car.since = sim.t;
      const aboard = live && b.x < S.x1 && b.y > car.y - 40 && b.y < car.y + CAR.tilt;
      emit(sim, 'lift.arrive', 'EL1', { ball: aboard });
      if (aboard) {
        const [vx, vy] = car.shot || CAR.throws[car.aim];
        Object.assign(b, { vx, vy });
        sim.thrownAt = sim.t;
        emit(sim, 'lift.throw', 'EL1');
      }
    }
  } else if (car.mode === 'top') {
    const waiting = live && b.x - b.r < S.x1 + 4 && b.y < TOWER.floor.L[1] + 4;
    if (waiting) car.since = sim.t;
    if (sim.t - car.since >= CAR.stay) {
      car.mode = 'return';
      emit(sim, 'lift.down', 'EL1');
    }
  } else if (car.mode === 'return') {
    if (!(live && overSill(b))) v = CAR.slow;
    if (car.y >= CAR.down) {
      car.y = CAR.down;
      v = 0;
      car.mode = 'down';
      emit(sim, 'lift.home', 'EL1');
    }
  }
  car.v = v;
  car.y += v * dt;
  car.place();
}

function buildWheel() {
  const K = TOWER.wheel;
  const wh = { z: 1, want: 1, a: 0, w: 0, from: 0, tickAt: 0, hitAt: -9, count: 0, spin: { x: K.x, y: K.y, w: 0 } };
  const onHit = (s, jn) => {
    if (s.t - wh.hitAt < 0.1) return;
    wh.hitAt = s.t;
    emit(s, 'wheel.hit', 'EW1', { jn: +jn.toFixed(1) });
  };
  wh.hub = { id: 'EW1.hub', x: K.x, y: K.y, cr: K.hub, e: 0.45, solid: true, spin: wh.spin, onHit };
  wh.teeth = Array.from({ length: K.teeth }, (_, i) => ({ id: `EW1.t${i + 1}`, poly: [], e: 0.45, solid: true, spin: wh.spin, onHit }));
  wh.place = () => {
    wh.teeth.forEach((t, i) => {
      const a = wh.a + (i * 2 * Math.PI) / K.teeth;
      const at = (r, d) => [K.x + r * Math.cos(a + d), K.y + r * Math.sin(a + d)];
      t.poly = [at(K.hub - 4, -0.34), at(K.tip, -0.02), at(K.tip, 0.12), at(K.hub - 4, 0.34)];
    });
    wh.spin.w = wh.w;
  };
  wh.place();
  return wh;
}

function tickWheel(sim, wh, dt, floorShut) {
  const b = sim.ball, parts = [wh.hub, ...wh.teeth];
  if (wh.want < wh.z) wh.z = Math.max(0, wh.z - dt / 0.4);
  else if (wh.want > wh.z && floorShut && (wh.z > 0 || Math.hypot(b.x - TOWER.wheel.x, b.y - TOWER.wheel.y) > TOWER.wheel.tip + b.r + 4)) wh.z = Math.min(1, wh.z + dt / 0.4);
  for (const t of parts) t.solid = wh.z > 0;
  const K = TOWER.wheel, span = Math.PI / K.teeth;
  if (sim.t - wh.tickAt >= K.tick) {
    wh.tickAt = sim.t;
    wh.from = wh.count * span;
    wh.count += 1;
    emit(sim, 'wheel.tick', 'EW1');
  }
  const goal = wh.count * span;
  wh.w = wh.a < goal ? Math.min(span / K.turn, (goal - wh.a) / dt) : 0;
  wh.a += wh.w * dt;
  wh.place();
}

function buildFloor() {
  const F = TOWER.floor;
  const dx = F.R[0] - F.L[0], dy = F.R[1] - F.L[1];
  const rest = Math.atan2(dy, dx), len = Math.hypot(dx, dy) / 2 - 1;
  const fl = { rest, len, open: 0, want: 0, w: 0, held: false, heldAt: 0, backUntil: -9, leaves: [] };
  for (const [id, p, s] of [['FL1', F.L, 1], ['FL2', F.R, -1]]) {
    fl.leaves.push({ id, p, s, spin: { x: p[0], y: p[1], w: 0 }, target: { id, poly: [], e: 0.25, f: 0.01, solid: true } });
  }
  for (const lf of fl.leaves) lf.target.spin = lf.spin;
  fl.place = () => {
    for (const lf of fl.leaves) {
      const full = Math.PI / 2 - lf.s * rest;
      const a = rest + lf.s * full * fl.open * (F.hang / (Math.PI / 2));
      const ux = lf.s * Math.cos(a), uy = lf.s * Math.sin(a);
      const nx = -lf.s * uy * F.thick, ny = lf.s * ux * F.thick;
      const q = [lf.p[0] + ux * len, lf.p[1] + uy * len];
      const poly = [lf.p, q, [q[0] + nx, q[1] + ny], [lf.p[0] + nx + ux * F.bevel, lf.p[1] + ny + uy * F.bevel]];
      lf.target.poly = lf.s > 0 ? poly : poly.reverse();
      lf.spin.w = lf.s * full * fl.w * (F.hang / (Math.PI / 2));
    }
  };
  fl.place();
  return fl;
}

function inWedge(fl, b) {
  const F = TOWER.floor;
  if (fl.open < FOLD.wedge && fl.want) return false;
  const low = Math.max(F.L[1], F.R[1]) + fl.len + b.r;
  if (b.y < F.L[1] - 4 || b.y > low) return false;
  const near = (lf) => Math.abs(b.x - lf.p[0]) < 70 && (b.x - lf.target.poly[0][0]) * lf.s > -30;
  return fl.leaves.some(near);
}

function pinched(fl, b) {
  const walls = [TOWER.shaft.x1, TOWER.stairs.x0];
  return fl.leaves.some((l, i) => {
    const gap = Math.abs(b.x - walls[i]) - b.r;
    return gap < FOLD.pinch && targetContact(l.target, b).depth > -FOLD.pinch;
  });
}

function inGap(fl, b) {
  const [a, c] = fl.leaves.map((l) => l.target.poly);
  const tipL = a[1], tipR = c[2];
  if (Math.hypot(tipL[0] - tipR[0], tipL[1] - tipR[1]) < 3) return false;
  return fl.leaves.every((l) => targetContact(l.target, b).depth > -1.5);
}

function tickFloor(sim, fl, dt, clear) {
  const b = sim.ball;
  if (fl.want && !clear) {
    fl.w = 0;
    return fl.place();
  }
  const moving = b.mode === 'field' && fl.want !== fl.open;
  fl.held = moving && inWedge(fl, b);
  if (!fl.held) fl.heldAt = sim.t;
  else if (fl.want && sim.t - fl.heldAt > FOLD.patience) fl.backUntil = sim.t + FOLD.back;
  const pinch = fl.held && fl.want && pinched(fl, b);
  if (pinch) fl.backUntil = sim.t + FOLD.back;
  const back = fl.want && sim.t < fl.backUntil && fl.open > 0;
  const dir = back ? -1 : moving && !fl.want && inGap(fl, b) ? 1 : Math.sign(fl.want - fl.open);
  fl.w = !dir || (fl.held && !back) ? 0 : dir * FOLD.speed * (pinch ? FOLD.yield : 1);
  if (dir) {
    const was = fl.open;
    fl.open = Math.max(0, Math.min(1, fl.open + fl.w * dt));
    if (fl.open === fl.want && was !== fl.open) {
      fl.w = 0;
      emit(sim, fl.want ? 'floor.open' : 'floor.shut', 'FL');
    }
  }
  fl.place();
}

export function foldFloor(sim, open) {
  const { floor: fl, wheel } = sim.movers;
  wheel.want = open ? 0 : 1;
  fl.want = open ? 1 : 0;
  emit(sim, open ? 'floor.fold' : 'floor.unfold', 'FL');
}

export function buildTower(sim) {
  const car = buildCar(), wheel = buildWheel(), floor = buildFloor();
  wheel.tickAt = sim.t;
  return {
    car, wheel, floor,
    targets: [car.target, wheel.hub, ...wheel.teeth, ...floor.leaves.map((l) => l.target)],
    tick(s, dt) {
      tickCar(s, car, dt);
      tickWheel(s, wheel, dt, floor.open === 0);
      tickFloor(s, floor, dt, wheel.z === 0);
    },
  };
}
