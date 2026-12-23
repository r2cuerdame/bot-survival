import { W, H, WALL_L, WALL_R, FLIPPER, LANE, PLUNGER } from './table.js';
import { flipperPose } from './physics.js';
import { PARTS, SHAPES, poseOf, place, BLOCK } from './morph-parts.js';
import { foeWay, foeAt } from './morph-sim.js';
import { WAVES, RULE, left, lateLatch, lateFoe } from './morph-game.js';

export const TONE = { wingL: '#6F8FA8', wingR: '#A98A6C', deck: '#7FA08A', topDoor: '#9A9FA8', spine: '#8E7FA8' };
const INK = '#0F1216', LINE = '#C9D0D8', FOE = '#E2483D', GOLD = '#FFC23C', BACK = '#1C2128';
const goal = Object.fromEntries(['A', 'B'].map((k) => {
  const v = k === 'B' ? 1 : 0;
  return [k, PARTS.map((p) => p.bodies.map((q) => place(q, poseOf(p.id, p.side, { L: v, R: v, spine: v, top: v }))))];
}));

function path(g, poly) {
  g.beginPath();
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function disc(g, x, y, r, fill, stroke, w = 2) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); }
}

function frameLines(g, sim) {
  g.strokeStyle = LINE;
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  for (const s of sim.set.segments) { g.moveTo(s.ax, s.ay); g.lineTo(s.bx, s.by); }
  const { a, b } = sim.set.gate;
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}

function rails(g) {
  g.strokeStyle = '#3A434E';
  g.lineWidth = 2;
  g.setLineDash([3, 6]);
  g.beginPath();
  for (const x of [30, 510]) { g.moveTo(x, BLOCK.gateY - BLOCK.thick); g.lineTo(x, BLOCK.gateY + BLOCK.drop); }
  g.moveTo(270, 60);
  g.lineTo(270, 555);
  g.stroke();
  g.setLineDash([]);
}

function ghost(g, sim, shape) {
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  g.setLineDash([8, 7]);
  g.lineDashOffset = -sim.t * 40;
  for (const bodies of goal[shape]) for (const q of bodies) { path(g, q); g.stroke(); }
  g.setLineDash([]);
}

function pieces(g, game) {
  const { sim } = game, mo = sim.morph, warn = mo.state === 'warn';
  for (const t of mo.skirts) if (t.solid) { path(g, t.poly); g.fillStyle = TONE.topDoor; g.fill(); }
  for (const p of mo.parts) {
    const late = game.state === 'latch' ? lateLatch(game) : lateFoe(game);
    const lit = late && Object.values(game.foes).some((t) => !t.off && t.part.piece === p.piece);
    const dy = warn ? -3 * Math.abs(Math.sin((sim.t - mo.at) * 14 + p.side)) : 0;
    g.save();
    g.translate(0, dy);
    g.fillStyle = TONE[p.piece];
    g.strokeStyle = TONE[p.piece];
    g.lineWidth = 1;
    for (const t of p.bodyT) { path(g, t.poly); g.fill(); g.stroke(); }
    if (p.bodyT.length === 1) {
      path(g, p.bodyT[0].poly);
      g.strokeStyle = lit ? GOLD : warn || p.moving ? '#FFFFFF' : INK;
      g.lineWidth = lit ? 3 + 2 * Math.sin(sim.t * 8) : 3;
      g.stroke();
    }
    g.restore();
  }
  for (const p of mo.parts) {
    if (p.piece === 'topDoor') continue;
    disc(g, p.pose.x, p.pose.y, 6, INK, LINE);
  }
}

function foesOn(g, game) {
  const { sim } = game;
  for (const t of Object.values(game.foes)) {
    const [x, y] = foeAt(t), [nx, ny] = foeWay(t), gone = sim.t - t.downAt;
    if (t.off) {
      if (gone < 0.35 && t.downAt > 0) disc(g, x, y, 14 + gone * 70, null, t.sweep ? GOLD : '#FFFFFF', 4 * (1 - gone / 0.35));
      continue;
    }
    const grow = Math.min(1, (sim.t - t.outAt) / 0.2), latch = t.role === 'latch';
    g.save();
    g.translate(x - nx * 13, y - ny * 13);
    g.scale(grow, grow);
    g.translate(-(x - nx * 13), -(y - ny * 13));
    path(g, t.poly);
    g.fillStyle = latch ? GOLD : FOE;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.stroke();
    if (latch) {
      disc(g, x, y, 6, INK);
      disc(g, x, y, 23 + 4 * Math.sin(sim.t * 7), null, GOLD, 3);
    } else {
      const tell = t.tellAt > 0 ? Math.min(1, (sim.t - t.tellAt) / RULE.tell) : 0;
      disc(g, x, y, 5 + 4 * tell, tell ? '#FFE9A8' : INK);
      if (tell) {
        g.strokeStyle = `rgba(255,233,168,${0.25 + 0.5 * tell})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + nx * 16, y + ny * 16);
        g.lineTo(x + nx * (16 + 40 * tell), y + ny * (16 + 40 * tell));
        g.stroke();
      }
    }
    g.restore();
  }
}

function hands(g, sim) {
  for (const f of Object.values(sim.flippers)) {
    const p = flipperPose(f), l = Math.hypot(p.tx - p.px, p.ty - p.py), nx = -(p.ty - p.py) / l, ny = (p.tx - p.px) / l;
    path(g, [[p.px + nx * FLIPPER.rp, p.py + ny * FLIPPER.rp], [p.tx + nx * FLIPPER.rt, p.ty + ny * FLIPPER.rt], [p.tx - nx * FLIPPER.rt, p.ty - ny * FLIPPER.rt], [p.px - nx * FLIPPER.rp, p.py - ny * FLIPPER.rp]]);
    g.fillStyle = '#F2F4F6';
    g.fill();
    disc(g, p.px, p.py, FLIPPER.rp, '#F2F4F6');
    disc(g, p.tx, p.ty, FLIPPER.rt, '#F2F4F6');
    disc(g, p.px, p.py, 4, INK);
  }
  const y = PLUNGER.rest + 10 + sim.plunger.pull * 22;
  g.fillStyle = '#F2F4F6';
  g.fillRect(LANE.inner + 4, y, 16, 6);
}

export function drawBoard(g, game, view) {
  const { sim } = game, mo = sim.morph, b = sim.ball;
  g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  g.fillStyle = BACK;
  g.fillRect(0, 0, W, H);
  rails(g);
  g.save();
  g.beginPath();
  g.rect(WALL_L, 0, WALL_R - WALL_L, H);
  g.clip();
  if (mo.state === 'warn') ghost(g, sim, mo.next);
  pieces(g, game);
  foesOn(g, game);
  g.restore();
  frameLines(g, sim);
  for (const q of game.shells) { disc(g, q.x, q.y, RULE.r, '#FFE9A8', FOE, 3); }
  hands(g, sim);
  if (b.mode !== 'drained' && b.mode !== 'held') disc(g, b.x, b.y, b.r, '#FFFFFF', INK, 2);
  if (sim.t - game.slipAt < 1.2) disc(g, 270, 852, 60 + (sim.t - game.slipAt) * 60, null, FOE, 4);
}

const TEXT = {
  ko: {
    tag: '회색 상자 시험판', launch: '▼ 꾹 눌렀다 떼면 발사', A: '판에 붙은 빨간 포를 맞히기', B: '좌우 통로로 올려 벽의 포를 맞히기', late: '노랗게 빛나는 조각은 아무 데나 맞혀도 됨', latch: '노란 빗장 3개를 풀면 판이 변한다', morph: '판이 변한다! 지금 맞히면 두 배', back: '포탄을 너무 많이 놓쳐 포가 하나 살아남', clear: '다시 하나로 합체!', again: '▼ 눌러 다시 하기', time: '걸린 시간', best: '최고', balls: '쓴 공', gate: '성문', canyon: '협곡',
  },
  en: {
    tag: 'GREY BOX TEST', launch: 'Hold ▼, release to launch', A: 'Hit the red guns on the board', B: 'Shoot up either lane, hit the wall guns', late: 'Glowing pieces count anywhere', latch: 'Open 3 gold latches to transform', morph: 'Transforming! Hits score double', back: 'Too many shells got by: one gun is back', clear: 'Locked back together!', again: 'Press ▼ to play again', time: 'Time', best: 'Best', balls: 'Balls', gate: 'GATE', canyon: 'CANYON',
  },
};

export function hintFor(game, lang) {
  const T = TEXT[lang], { sim } = game;
  if (game.state === 'clear') return T.again;
  if (game.state === 'morph') return T.morph;
  if (sim.ball.mode === 'lane') return T.launch;
  if (sim.t - game.slipAt < 2.5) return T.back;
  if (game.state === 'latch') return lateLatch(game) ? T.late : T.latch;
  return lateFoe(game) ? T.late : T[sim.morph.shape];
}

export function drawTop(g, game, view, lang, font) {
  const T = TEXT[lang], { sim } = game;
  g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  const px = (n) => Math.max(n, n * 0.62 / view.css);
  g.textBaseline = 'middle';
  g.textAlign = 'right';
  g.fillStyle = '#98A2AE';
  g.font = `600 ${px(15)}px ${font}`;
  g.fillText(T.tag, W - 12, 22);
  g.textAlign = 'center';
  g.fillStyle = '#FFFFFF';
  g.font = `700 ${px(17)}px ${font}`;
  g.fillText(T[SHAPES[sim.morph.shape]], 82, 884, 120);
  WAVES.forEach((w, i) => {
    const x = 82 + (i - 1.5) * 26, done = i < game.wave || game.state === 'clear';
    g.fillStyle = done ? GOLD : i === game.wave ? FOE : '#3A434E';
    if (w.shape === 'A') g.fillRect(x - 9, 909, 18, 8);
    else { g.fillRect(x - 9, 906, 6, 14); g.fillRect(x + 3, 906, 6, 14); }
  });
  if (game.state === 'wave') {
    g.fillStyle = '#FFFFFF';
    g.font = `700 ${px(15)}px ${font}`;
    g.fillText(`× ${left(game)}`, 82, 940);
  }
  if (game.state !== 'clear') return;
  g.fillStyle = 'rgba(15,18,22,0.92)';
  g.fillRect(70, 520, 400, 190);
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  g.strokeRect(70, 520, 400, 190);
  g.textAlign = 'center';
  g.fillStyle = GOLD;
  g.font = `700 ${px(26)}px ${font}`;
  g.fillText(T.clear, 270, 560, 380);
  g.fillStyle = '#FFFFFF';
  g.font = `600 ${px(18)}px ${font}`;
  const s = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  g.fillText(`${T.time} ${s(game.endAt - game.startAt)}   ${T.best} ${s(game.best)}`, 270, 605, 380);
  g.fillText(`${T.balls} ${sim.stats.launches - (game.launched || 0)}   ${String(game.score).padStart(6, '0')}`, 270, 638, 380);
  g.fillStyle = GOLD;
  g.fillText(T.again, 270, 680, 380);
}
