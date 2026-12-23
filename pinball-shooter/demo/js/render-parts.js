import { FLIPPER, PLUNGER, ARCH, LANE } from './table.js';
import { SLINGS, RO1 } from './sets.js';
import { TABLE } from './turntable.js';
import { BOSS, COVER_HW, CORE_R, bossPips } from './boss.js';
import { sprite, frameOf, SHEETS } from './art.js';
import { lamp, gearSpin, lift } from './render-kit.js';
import { puff } from './render-steam.js';
import { createClock } from './render-clock.js';
import { createTowerParts } from './render-tower.js';
import { TOWER } from './tower.js';
import { LOOK } from './look.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function createParts(g, art) {
  let set = null;
  let F = null;
  const C = SHEETS.common;
  const put = (name, x, y, s) => sprite(g, set.sheet, F, name, x, y, s);
  const com = (name, x, y, s) => sprite(g, art.common.sheet, C, name, x, y, s);
  const tower = createTowerParts(g, put, (name, x, y, rot) => gearSpin(g, set.sheet, F[name], x, y, 1, rot));
  const clock = createClock(g, put, tower);
  const cog = (x, y, r, rot) => gearSpin(g, set.sheet, F.gear, x, y, r / 16, rot);
  const spin = (name, x, y, rot) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    put(name, 0, 0);
    g.restore();
  };

  function rising(kind, o, t, active) {
    if (o.z <= 0.001) {
      if (active && kind === 'target') put('slot', o.x, o.y);
      return;
    }
    if (kind === 'target') put('slot', o.x, o.y);
    const wob = t - o.hitAt < 0.15 ? Math.sin((t - o.hitAt) * 80) * 2 : 0;
    put(`${kind}${o.down ? 0 : 1}${frameOf(o.z, 6)}`, o.x, o.y + wob);
  }

  function piston(pc, t, active) {
    if (pc.z <= 0.001 && !active) return;
    put('pslot', pc.x, pc.y);
    if (pc.z <= 0.001) return;
    const kick = t - pc.hitAt < 0.13 ? Math.sin((t - pc.hitAt) * 60) * 3 : 0;
    const x = pc.x + kick, y = pc.y;
    if (pc.z < 0.95) {
      put(`piston${pc.broken ? 'Dn' : 'Up'}${frameOf(pc.z, 5)}`, x, y);
      return;
    }
    const load = pc.loading ? Math.min(1, 1 - (pc.nextFire - t) / 0.3) : 0;
    const fire = Math.max(0, 1 - (t - pc.firedAt) / 0.2);
    put(`piston${pc.hp}${fire > 0.3 ? 2 : load > 0.35 ? 0 : 1}`, x, y);
    const rot = t * (pc.loading ? 8 : 1.2), gy = y - 9 - lift(26);
    cog(x - 9, gy, 10, rot);
    cog(x + 9.6, gy, 10, -rot + TAU / 24);
    if (pc.loading) lamp(g, x, y + 30, 4, Math.sin(t * 40) > 0 ? 1 : 0.2);
  }

  function table(tt, bo, t) {
    const { x, y } = TABLE;
    spin('table', x, y, tt.angle);
    if (bo.hatch > 0) {
      const pit = g.createRadialGradient(x, y + 10, 6, x, y, 62);
      pit.addColorStop(0, '#5A2A10');
      pit.addColorStop(0.6, '#1C100A');
      pit.addColorStop(1, '#050506');
      g.fillStyle = pit;
      g.beginPath();
      g.arc(x, y + 1, 61, 0, TAU);
      g.fill();
    }
    if (bo.hatch < 1) {
      g.save();
      g.beginPath();
      g.arc(x, y + 1, 61, 0, TAU);
      g.clip();
      put('hatch0', x - bo.hatch * 62, y);
      put('hatch1', x + bo.hatch * 62, y);
      g.restore();
    }
    put('hatchRing', x, y);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      if (tt.turning) lamp(g, x + Math.cos(a) * 109, y + Math.sin(a) * 109, 4, Math.floor(t * 8 + i) % 2 ? 1 : 0.15);
    }
  }

  function face(bo, t, ball) {
    const x = BOSS.x, y = 194 - lift(30);
    const hurt = t - bo.hitAt < 0.16;
    const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy) || 1;
    const angry = bossPips(bo) <= 5;
    for (const s of [-1, 1]) {
      const ex = x + s * 15 + (dx / d) * 5, ey = y + 0.5 + (dy / d) * 2.4;
      g.fillStyle = angry ? '#6A0E06' : '#54290A';
      g.beginPath();
      g.ellipse(x + s * 15, y + 0.5, 11, 6.6, 0, 0, TAU);
      g.fill();
      g.fillStyle = angry ? '#FF3A20' : '#FFA63A';
      g.beginPath();
      g.ellipse(ex, ey, 5, hurt ? 1.4 : 5, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#FFF6DC';
      g.beginPath();
      g.ellipse(ex - 0.8, ey - 0.8, 2, hurt ? 0.7 : 2, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#8E1509';
      g.beginPath();
      g.moveTo(x + s * 31, y - 10);
      g.lineTo(x + s * 3, y - 10);
      g.lineTo(x + s * 3, y - 1.5);
      g.lineTo(x + s * 29, y - 6.5);
      g.fill();
    }
  }

  function boss(bo, t, ball) {
    if (bo.mode === 'off' || bo.mode === 'vent' || bo.z <= 0) return;
    const { x, y } = BOSS;
    const recoil = clamp01(1 - (t - bo.hitAt) / 0.18);
    const idle = Math.sin(t * (40 + (10 - bossPips(bo)) * 6)) * (0.3 + (10 - bossPips(bo)) * 0.05);
    const m = bo.mode === 'morph' ? clamp01((t - bo.since - 0.2) / 0.35) : 0;
    g.save();
    if (bo.z < 1) {
      const s = 0.62 + 0.38 * bo.z;
      g.translate(x, y);
      g.scale(s, s);
      g.translate(-x, -y);
      g.globalAlpha = Math.min(1, bo.z * 5);
    }
    g.translate(idle, -recoil * Math.min(4, 1 + bo.hitJn / 250));
    const spinRate = t * (1 + (10 - bossPips(bo)) * 0.4);
    if (bo.phase === 1) {
      const drop = (fn) => {
        for (const f of bo.forks) {
          g.save();
          if (m > 0) {
            g.globalAlpha = 1 - m;
            g.translate(0, 34 * m);
          }
          fn(f);
          g.restore();
        }
      };
      drop((f) => put('fork', f.target.x, f.target.y));
      if (m > 0) put('boss2shut', x, y);
      g.globalAlpha *= 1 - m;
      put('boss1', x, y);
      for (const s of [-1, 1]) cog(x + s * 48, 222 - lift(29), 12, s * spinRate);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `rgba(255,150,40,${0.22 + 0.22 * Math.sin(t * 7 + i * 1.9)})`;
        g.fillRect(x - 27 + i * 8, 216 - lift(28), 6, 17);
      }
      drop((f) => {
        g.save();
        g.beginPath();
        g.rect(f.target.x - 20, 288, 40, 40);
        g.clip();
        put('fork', f.target.x, f.target.y);
        g.restore();
        if (t - bo.hitAt < 0.083) lamp(g, f.target.x, 299 - lift(17), 6, 1);
      });
    } else if (bo.phase === 2) {
      if (m > 0) put('boss3', x, y);
      g.globalAlpha *= 1 - m;
      put(bo.coverOpen ? 'boss2open' : 'boss2shut', x, y);
      if (bo.coverOpen) {
        g.fillStyle = `rgba(255,190,90,${0.18 + 0.16 * Math.sin(t * 9)})`;
        g.fillRect(x - COVER_HW + 1, 237 - lift(17), COVER_HW * 2 - 2, 23);
      }
    } else core(bo, t);
    if (bo.phase > 1) for (const s of [-1, 1]) cog(x + s * 52, 210 - lift(29), 10, s * spinRate);
    face(bo, t, ball);
    g.restore();
  }

  function core(bo, t) {
    const { x, y } = BOSS;
    put('boss3', x, y);
    const off = bo.mode === 'fight' ? 0 : clamp01((t - bo.since) / 0.45);
    const cy = y - lift(18);
    if (off > 0) {
      g.fillStyle = `rgba(20,8,4,${0.7 * off})`;
      g.beginPath();
      g.arc(x, cy, CORE_R - 7, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = `rgba(255,214,130,${0.16 + 0.16 * Math.sin(t * 9)})`;
      g.beginPath();
      g.arc(x, cy, CORE_R - 14, 0, TAU);
      g.fill();
    }
    for (const a of [bo.vane, -bo.vane]) {
      const k = Math.max(0, Math.min(8, Math.round(a / (Math.PI / 8)) + 4));
      g.save();
      g.translate(x, y);
      g.rotate(-(a - ((k - 4) * Math.PI) / 8));
      put(`vane${k}`, 0, 0);
      g.restore();
    }
  }

  function bumper(bp, age, jn) {
    const hard = clamp01((jn - 400) / 1100);
    const kick = age < 0.083 ? Math.sin((age / 0.083) * Math.PI) : 0;
    put(`bumper${age < 0.1 ? 1 + Math.min(2, Math.round(kick * (1 + hard))) : 0}`, bp.x, bp.y);
    const life = 0.1 + hard * 0.05;
    if (age >= life) return;
    const p = age / life;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6, d = 24 + p * (8 + hard * 12);
      puff(g, bp.x + Math.cos(a) * d, bp.y + Math.sin(a) * d - p * 6, 6 + p * (5 + hard * 7), 0.42 * (1 - p));
    }
  }

  return {
    use(next) {
      set = next;
      F = SHEETS[next.n];
    },
    under: tower.under,
    over: tower.over,
    targets(st, t) {
      for (const sh of st.shutters) rising('target', sh, t, st.state === 'S1');
      for (const pc of st.pistons) piston(pc, t, st.state === 'S2');
    },
    table(...a) {
      (set.n === 1 ? table : clock.table)(...a);
    },
    cards(st, t) {
      if (set.n !== 1) return;
      for (const c of [...st.table.cards].sort((a, b) => a.y - b.y)) rising('card', c, t);
    },
    boss(...a) {
      (set.n === 1 ? boss : clock.boss)(...a);
    },
    slings(sim, t) {
      for (const s of SLINGS) put(`sling${s.side}${t - (sim.slingFlash[s.id] || -9) < 0.12 ? 1 : 0}`, 0, 0);
    },
    bumpers(sim, t) {
      sim.bumpers.forEach((bp, i) => bumper(bp, sim.bumperFlash[i] ? t - sim.bumperFlash[i] : 9, sim.bumperJn[i]));
    },
    gate(sim, t) {
      (set.n === 1 ? com : put)(`gate${frameOf(sim.gateAt ? Math.max(0, 1 - (t - sim.gateAt) / 0.27) : 0, 6)}`, LOOK[set.n].gate[0], LOOK[set.n].gate[1]);
    },
    plunger(pull) {
      com(`plunger${frameOf(pull, 9)}`, LANE.x, LANE.floor);
      lamp(g, LANE.inner - 9, PLUNGER.rest - 30, 4, pull >= 0.15 ? 1 : 0.1);
    },
    flippers(sim) {
      for (const f of [sim.flippers.L, sim.flippers.R]) {
        const k = (FLIPPER.rest - f.a) / (FLIPPER.rest - FLIPPER.up);
        com(`flip${f.side}${frameOf(k, 9)}`, FLIPPER[f.side].x, FLIPPER[f.side].y);
      }
    },
    ball(b) {
      com('ball', b.x, b.y);
    },
    shot(s) {
      com('ball', s.x, s.y, s.r / 9);
      g.fillStyle = 'rgba(14,10,10,0.62)';
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath();
      g.arc(s.x - 1.6, s.y - 1.8, 1.1, 0, TAU);
      g.fill();
    },
    rollover(k) {
      if (set.n === 2) return lamp(g, TOWER.mouth.line.x + 13, 628, 5, k);
      const a = Math.atan2(RO1.y - ARCH.cy, RO1.x - ARCH.cx);
      lamp(g, ARCH.cx + Math.cos(a) * 197, ARCH.cy + Math.sin(a) * 197, 5, k);
    },
    needle(value, t) {
      const { gauge } = LOOK[set.n], x = gauge.x, y = gauge.y + 1.6;
      const a = -Math.PI / 2 + ((-120 + value * 240 + Math.sin(t * 31) * 0.6) / 180) * Math.PI;
      g.lineCap = 'round';
      for (const [dx, dy, col] of [[1.4, 1.8, 'rgba(0,0,0,0.35)'], [0, 0, '#C5200F']]) {
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + dx - Math.cos(a) * 4, y + dy - Math.sin(a) * 4);
        g.lineTo(x + dx + Math.cos(a) * 16, y + dy + Math.sin(a) * 16);
        g.stroke();
      }
      g.fillStyle = '#C89B3C';
      g.beginPath();
      g.arc(x, y, 3, 0, TAU);
      g.fill();
    },
    digits(text, x, y, step) {
      [...text].forEach((d, i) => com(`digit${d}`, x + i * step, y));
    },
  };
}
