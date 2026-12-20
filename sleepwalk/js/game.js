import { CAST, STAGES, REACTIONS } from './stages.js';
import { NightAudio } from './audio.js';

const DIRS = {
  up: { dx: 0, dy: -1, angle: -Math.PI / 2 },
  down: { dx: 0, dy: 1, angle: Math.PI / 2 },
  left: { dx: -1, dy: 0, angle: Math.PI },
  right: { dx: 1, dy: 0, angle: 0 }
};

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

const PORTRAITS = {
  vesper_sleep: './assets/vesper_sleep.webp',
  vesper_jolt: './assets/vesper_jolt.webp',
  vesper_snug: './assets/vesper_snug.webp',
  morr_smirk: './assets/morr_smirk.webp'
};

const canvas = document.getElementById('boardCanvas');
const ctx = canvas.getContext('2d');
const audio = new NightAudio();

const ui = {
  clockChip: document.getElementById('clockChip'),
  snackPill: document.getElementById('snackPill'),
  alarmPill: document.getElementById('alarmPill'),
  soundBtn: document.getElementById('soundBtn'),
  resetBtn: document.getElementById('resetBtn'),
  cutinCard: document.getElementById('cutinCard'),
  mainPortrait: document.getElementById('mainPortrait'),
  subPortrait: document.getElementById('subPortrait'),
  speakerName: document.getElementById('speakerName'),
  moodTag: document.getElementById('moodTag'),
  mainLine: document.getElementById('mainLine'),
  subLine: document.getElementById('subLine'),
  roomTitle: document.getElementById('roomTitle'),
  movesChip: document.getElementById('movesChip'),
  speedBtn: document.getElementById('speedBtn'),
  roomTabs: Array.from(document.querySelectorAll('.room-tab')),
  resultModal: document.getElementById('resultModal'),
  resultBadge: document.getElementById('resultBadge'),
  resultPortrait: document.getElementById('resultPortrait'),
  resultHeading: document.getElementById('resultHeading'),
  resultQuote: document.getElementById('resultQuote'),
  resultSub: document.getElementById('resultSub'),
  statMoves: document.getElementById('statMoves'),
  statSnack: document.getElementById('statSnack'),
  statRank: document.getElementById('statRank'),
  retryModalBtn: document.getElementById('retryModalBtn'),
  nextRoomBtn: document.getElementById('nextRoomBtn')
};

const metrics = {
  pad: 4,
  slab: 10,
  tileSize: 72,
  dpr: Math.min(window.devicePixelRatio || 1, 3)
};

const state = {
  roomIdx: 0,
  mode: 'playing',
  time: 0,
  alarmLeft: 45,
  moves: 0,
  carriedMoves: 0,
  snackCollected: false,
  fastForward: false,
  fastForwardHold: false,
  trailTimer: 0,
  trailDots: [],
  grid: [],
  slideAnims: [],
  shockwaves: [],
  particles: [],
  floatTexts: [],
  flashRed: 0,
  flashGold: 0,
  dialogue: {
    speaker: 'morr',
    portrait: 'morr_smirk',
    mood: 'ALERT',
    text: '',
    sub: ''
  },
  walker: {
    col: 1,
    row: 1,
    dir: 'down',
    progress: 0.16,
    speed: 0.27,
    turnedOnTile: false,
    teeterTimer: 0,
    joltTimer: 0,
    tiltX: 0,
    tiltY: 0,
    carryFrom: null
  }
};

const stars = Array.from({ length: 34 }, (_, i) => ({
  u: ((i * 73 + 19) % 100) / 100,
  v: ((i * 41 + 11) % 100) / 100,
  r: 0.8 + (i % 3) * 0.55,
  phase: i * 0.7
}));

function cloneTile(t) {
  return { ...t, eaten: false };
}

function getStage() {
  return STAGES[state.roomIdx];
}

function idxOf(col, row) {
  return row * 4 + col;
}

function getVoidCell() {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (state.grid[idxOf(c, r)].kind === 'void') {
        return { col: c, row: r };
      }
    }
  }
  return { col: 0, row: 0 };
}

function canSlideTile(col, row) {
  if (state.mode !== 'playing') return null;
  if (col < 0 || col > 3 || row < 0 || row > 3) return null;
  const tile = state.grid[idxOf(col, row)];
  if (!tile || tile.kind === 'void' || tile.locked) return null;
  const v = getVoidCell();
  const dist = Math.abs(v.col - col) + Math.abs(v.row - row);
  if (dist !== 1) return null;
  if (v.col > col) return 'right';
  if (v.col < col) return 'left';
  if (v.row > row) return 'down';
  return 'up';
}

function setDialogue(speaker, portrait, mood, text, sub) {
  state.dialogue = { speaker, portrait, mood, text, sub };
  ui.cutinCard.dataset.speaker = speaker;
  ui.mainPortrait.src = PORTRAITS[portrait] || PORTRAITS.morr_smirk;
  ui.subPortrait.src = speaker === 'morr' ? PORTRAITS.vesper_sleep : PORTRAITS.morr_smirk;
  ui.speakerName.textContent = CAST[speaker].name;
  ui.moodTag.textContent = mood;
  ui.mainLine.textContent = text;
  ui.subLine.textContent = sub || '';
  ui.cutinCard.classList.remove('pulse');
  void ui.cutinCard.offsetWidth;
  ui.cutinCard.classList.add('pulse');
}

function isFastForward() {
  return Boolean(state.fastForward || state.fastForwardHold);
}

function isBlockedCell(col, row) {
  if (col < 0 || col > 3 || row < 0 || row > 3) return true;
  const t = state.grid[idxOf(col, row)];
  if (!t) return true;
  if (t.kind === 'pillar') return true;
  if (t.kind === 'decor' && t.locked) return true;
  return false;
}

function isBedPullActive() {
  if (state.mode !== 'playing') return false;
  const w = state.walker;
  if (w.teeterTimer > 0) return false;
  const curTile = state.grid[idxOf(w.col, w.row)];
  if (!curTile || curTile.kind === 'void') return false;
  if (curTile.kind === 'bed') return true;
  if (curTile.kind === 'turn' && !w.turnedOnTile) return false;
  const nextC = w.col + DIRS[w.dir].dx;
  const nextR = w.row + DIRS[w.dir].dy;
  if (isBlockedCell(nextC, nextR)) return false;
  const nextTile = state.grid[idxOf(nextC, nextR)];
  return Boolean(nextTile && nextTile.kind === 'bed');
}

function getWalkerSpeedMultiplier() {
  return (isFastForward() ? 2.5 : 1) * (isBedPullActive() ? 2.0 : 1);
}

function syncSpeedBtn() {
  if (!ui.speedBtn) return;
  const active = isFastForward();
  ui.speedBtn.classList.toggle('active', active);
  ui.speedBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
}

function setFastForward(flag, playSfx = false) {
  const next = Boolean(flag);
  state.fastForward = next;
  if (!next) {
    state.fastForwardHold = false;
  }
  syncSpeedBtn();
  if (playSfx) {
    audio.unlock();
    if (next) {
      audio.tone(540, 0.08, 0.06, 'triangle', 860);
    } else {
      audio.tone(620, 0.08, 0.05, 'sine', 420);
    }
  }
}

function syncHud() {
  const st = getStage();
  ui.clockChip.textContent = st.clock;
  ui.roomTitle.textContent = `${st.code} · ${st.title}`;
  ui.movesChip.textContent = `${state.moves} SWIPE`;
  ui.snackPill.textContent = state.snackCollected ? '푸딩 ★1/1' : '푸딩 0/1';
  ui.snackPill.classList.toggle('collected', state.snackCollected);
  ui.alarmPill.textContent = `기상 ${Math.max(0, state.alarmLeft).toFixed(1)}s`;
  ui.alarmPill.classList.toggle('urgent', state.alarmLeft <= 12);
  ui.roomTabs.forEach((btn, idx) => {
    btn.classList.toggle('active', idx === state.roomIdx);
  });
  syncSpeedBtn();
}

function loadRoom(index) {
  state.roomIdx = ((index % STAGES.length) + STAGES.length) % STAGES.length;
  const st = getStage();
  state.mode = 'playing';
  state.alarmLeft = st.alarmSec;
  state.moves = 0;
  state.carriedMoves = 0;
  state.snackCollected = false;
  state.fastForward = false;
  state.fastForwardHold = false;
  state.trailTimer = 0;
  state.trailDots = [];
  state.grid = st.grid.map(cloneTile);
  state.slideAnims = [];
  state.shockwaves = [];
  state.particles = [];
  state.floatTexts = [];
  state.flashRed = 0;
  state.flashGold = 0;
  state.walker = {
    col: st.walkerStart.col,
    row: st.walkerStart.row,
    dir: st.walkerStart.dir,
    progress: st.walkerStart.progress,
    speed: st.walkerSpeed,
    turnedOnTile: false,
    teeterTimer: 0,
    joltTimer: 0,
    tiltX: 0,
    tiltY: 0,
    carryFrom: null
  };
  ui.resultModal.classList.add('hidden');
  setDialogue(
    st.openingLine.speaker,
    st.openingLine.portrait,
    st.openingLine.mood,
    st.openingLine.text,
    st.subLine
  );
  syncHud();
}

function resizeBoard() {
  const stageEl = canvas.parentElement.parentElement;
  const rect = stageEl.getBoundingClientRect();
  const vw = window.innerWidth;
  let tile = 72;
  if (vw > 340) {
    const maxByW = Math.floor((Math.min(vw - 24, 404) - metrics.pad * 2) / 4);
    const maxByH = Math.floor((Math.max(296, rect.height - 8) - metrics.pad * 2 - metrics.slab) / 4);
    tile = Math.max(72, Math.min(88, Math.min(maxByW, maxByH)));
  }
  metrics.tileSize = tile;
  metrics.dpr = Math.min(window.devicePixelRatio || 1, 3);
  const cssW = tile * 4 + metrics.pad * 2;
  const cssH = tile * 4 + metrics.pad * 2 + metrics.slab;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * metrics.dpr);
  canvas.height = Math.round(cssH * metrics.dpr);
}

function tileScreenPos(col, row) {
  return {
    x: metrics.pad + col * metrics.tileSize,
    y: metrics.pad + row * metrics.tileSize
  };
}

function spawnBurst(cx, cy, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (i % 2) * 0.2;
    const spd = 42 + (i % 4) * 26;
    state.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 16,
      life: 0.52,
      maxLife: 0.52,
      r: 2.2 + (i % 3) * 1.1,
      color
    });
  }
}

function spawnFloatText(cx, cy, text, color) {
  state.floatTexts.push({
    x: cx,
    y: cy,
    text,
    color,
    life: 0.95,
    maxLife: 0.95
  });
}

function executeSlide(col, row) {
  const dir = canSlideTile(col, row);
  if (!dir) return false;
  const v = getVoidCell();
  const fromIdx = idxOf(col, row);
  const toIdx = idxOf(v.col, v.row);
  const movingTile = state.grid[fromIdx];
  state.grid[toIdx] = movingTile;
  state.grid[fromIdx] = { id: `void_${state.moves}`, kind: 'void' };

  const carried = state.walker.col === col && state.walker.row === row;
  state.moves += 1;
  state.slideAnims = state.slideAnims.filter(a => a.tileId !== movingTile.id);
  state.slideAnims.push({
    tileId: movingTile.id,
    fromCol: col,
    fromRow: row,
    toCol: v.col,
    toRow: v.row,
    t: 0,
    dur: 0.16
  });

  const destCenter = tileScreenPos(v.col, v.row);
  const cx = destCenter.x + metrics.tileSize * 0.5;
  const cy = destCenter.y + metrics.tileSize * 0.5;

  if (carried) {
    state.carriedMoves += 1;
    state.walker.carryFrom = { col, row, t: 0, dur: 0.16 };
    state.walker.col = v.col;
    state.walker.row = v.row;
    state.walker.teeterTimer = 0;
    state.walker.joltTimer = 0.75;
    state.walker.tiltX = (col - v.col) * 13;
    state.walker.tiltY = (row - v.row) * 9;
    state.shockwaves.push({ x: cx, y: cy, r: 10, maxR: metrics.tileSize * 0.95, life: 0.36, maxLife: 0.36, color: '#ffc45c' });
    spawnBurst(cx, cy - 10, '#39ecff', 16);
    spawnFloatText(cx, cy - 26, 'Zzz?! 차선 변경!', '#ffe28a');
    const st = getStage();
    setDialogue(
      st.firstCarryLine.speaker,
      st.firstCarryLine.portrait,
      st.firstCarryLine.mood,
      st.firstCarryLine.text,
      st.firstCarryReply
    );
  } else {
    state.shockwaves.push({ x: cx, y: cy, r: 8, maxR: metrics.tileSize * 0.68, life: 0.24, maxLife: 0.24, color: '#39ecff' });
    const w = state.walker;
    const aheadCol = w.col + DIRS[w.dir].dx;
    const aheadRow = w.row + DIRS[w.dir].dy;
    if (w.teeterTimer > 0 && aheadCol === v.col && aheadRow === v.row) {
      w.teeterTimer = 0;
      spawnFloatText(cx, cy - 18, '바닥 연결!', '#2dffb9');
    }
    if (movingTile.kind === 'bed') {
      spawnFloatText(cx, cy - 22, '침대 배달!', '#ffd978');
    }
  }

  audio.playSlide(carried);
  syncHud();
  return true;
}

function triggerWin() {
  if (state.mode !== 'playing') return;
  state.mode = 'won';
  state.flashGold = 0.45;
  const pos = tileScreenPos(state.walker.col, state.walker.row);
  const cx = pos.x + metrics.tileSize * 0.5;
  const cy = pos.y + metrics.tileSize * 0.5;
  spawnBurst(cx, cy, '#ffc45c', 24);
  state.shockwaves.push({ x: cx, y: cy, r: 12, maxR: metrics.tileSize * 1.6, life: 0.55, maxLife: 0.55, color: '#ffd978' });
  audio.playWin();

  const wLine = REACTIONS.win;
  setDialogue(wLine.speaker, wLine.portrait, wLine.mood, wLine.text, wLine.sub);

  const st = getStage();
  const rank = state.moves <= st.par + 1 && state.snackCollected ? 'S' : (state.moves <= st.par + 3 ? 'A' : 'B');
  ui.resultModal.dataset.outcome = 'won';
  ui.resultBadge.textContent = `${st.code} CLEAR · 강제 퇴근 승인`;
  ui.resultPortrait.src = PORTRAITS.vesper_snug;
  ui.resultHeading.textContent = '황금 침대 착륙 성공!';
  ui.resultQuote.textContent = `"${wLine.text}"`;
  ui.resultSub.textContent = wLine.sub;
  ui.statMoves.textContent = `${state.moves}`;
  ui.statSnack.textContent = state.snackCollected ? '★ 푸딩 확보' : '미확보';
  ui.statRank.textContent = rank;
  ui.retryModalBtn.textContent = '다시 하기';
  ui.nextRoomBtn.classList.remove('hidden');
  ui.nextRoomBtn.textContent = state.roomIdx < STAGES.length - 1 ? '다음 밤 ▶' : 'ROOM 01 ▶';

  const revealDelay = isFastForward() ? 180 : 460;
  setTimeout(() => {
    if (state.mode === 'won') {
      ui.resultModal.classList.remove('hidden');
    }
  }, revealDelay);
}

function triggerFail(reason = 'hazard') {
  if (state.mode !== 'playing') return;
  state.mode = 'failed';
  state.fastForwardHold = false;
  syncSpeedBtn();
  state.flashRed = 0.58;
  audio.playHazard();
  const hLine = REACTIONS.hazard;
  setDialogue(hLine.speaker, hLine.portrait, hLine.mood, hLine.text, hLine.sub);
  ui.subPortrait.src = PORTRAITS.vesper_jolt;
  const w = state.walker;
  w.joltTimer = 0.95;
  const pos = tileScreenPos(w.col, w.row);
  spawnBurst(pos.x + metrics.tileSize * 0.5, pos.y + metrics.tileSize * 0.5, '#ff3e7f', 22);
  spawnFloatText(
    pos.x + metrics.tileSize * 0.5,
    pos.y + 12,
    reason === 'alarm' ? '기상 알람 폭주!' : '강제 출근 판정!',
    '#ff6b9d'
  );

  const st = getStage();
  ui.resultModal.dataset.outcome = 'failed';
  ui.resultBadge.textContent = `${st.code} OVERTIME · 강제 출근 판정`;
  ui.resultPortrait.src = PORTRAITS.vesper_jolt;
  ui.resultHeading.textContent = reason === 'alarm' ? '기상 알람이 울렸습니다!' : '토요일 출근문 진입!';
  ui.resultQuote.textContent = `"${hLine.text}"`;
  ui.resultSub.textContent = hLine.sub;
  ui.statMoves.textContent = `${state.moves}`;
  ui.statSnack.textContent = state.snackCollected ? '★ 푸딩 확보' : '미확보';
  ui.statRank.textContent = 'OT';
  ui.retryModalBtn.textContent = '시간 되감기 ↻';
  ui.nextRoomBtn.classList.add('hidden');

  setTimeout(() => {
    if (state.mode === 'failed') {
      ui.resultModal.classList.remove('hidden');
    }
  }, 180);
}

function updateWalker(dt) {
  const w = state.walker;
  if (w.carryFrom) {
    w.carryFrom.t += dt;
    if (w.carryFrom.t >= w.carryFrom.dur) {
      w.carryFrom = null;
    }
  }
  w.joltTimer = Math.max(0, w.joltTimer - dt);
  w.tiltX *= Math.pow(0.001, dt);
  w.tiltY *= Math.pow(0.001, dt);

  if (state.mode !== 'playing') return;

  const curTile = state.grid[idxOf(w.col, w.row)];
  if (!curTile || curTile.kind === 'void') {
    w.teeterTimer = Math.max(w.teeterTimer, 0.4);
    return;
  }

  if (curTile.kind === 'hazard') {
    w.progress = Math.max(0.12, w.progress);
    triggerFail('hazard');
    return;
  }

  if (w.progress >= 0.46 && !w.turnedOnTile) {
    w.turnedOnTile = true;
    if (curTile.kind === 'turn' && curTile.turnDir) {
      w.dir = curTile.turnDir;
      audio.playTurn();
      const pos = tileScreenPos(w.col, w.row);
      spawnFloatText(pos.x + metrics.tileSize * 0.5, pos.y + 16, '방향 전환!', '#39ecff');
    } else if (curTile.kind === 'fridge' && !curTile.eaten) {
      curTile.eaten = true;
      state.snackCollected = true;
      audio.playSnack();
      const pos = tileScreenPos(w.col, w.row);
      spawnBurst(pos.x + metrics.tileSize * 0.5, pos.y + metrics.tileSize * 0.4, '#ffd978', 16);
      spawnFloatText(pos.x + metrics.tileSize * 0.5, pos.y + 10, 'SNACK ★ 푸딩!', '#ffe28a');
      const fLine = REACTIONS.fridge;
      setDialogue(fLine.speaker, fLine.portrait, fLine.mood, fLine.text, fLine.sub);
      syncHud();
    } else if (curTile.kind === 'bed') {
      w.progress = 0.5;
      triggerWin();
      return;
    }
  }

  if (w.teeterTimer > 0) {
    const nextC = w.col + DIRS[w.dir].dx;
    const nextR = w.row + DIRS[w.dir].dy;
    if (nextC >= 0 && nextC <= 3 && nextR >= 0 && nextR <= 3 && state.grid[idxOf(nextC, nextR)].kind !== 'void') {
      w.teeterTimer = 0;
    } else {
      w.teeterTimer -= dt * (isFastForward() ? 2.5 : 1);
      if (w.teeterTimer <= 0) {
        w.teeterTimer = 0;
        w.dir = OPPOSITE[w.dir];
        w.progress = 0.22;
        w.turnedOnTile = true;
      }
      return;
    }
  }

  const speedMul = getWalkerSpeedMultiplier();
  if (speedMul > 1.05) {
    state.trailTimer -= dt;
    if (state.trailTimer <= 0) {
      state.trailTimer = isFastForward() ? 0.045 : 0.075;
      const xy = getWalkerScreenXY();
      state.trailDots.push({
        x: xy.x,
        y: xy.y,
        dir: w.dir,
        life: 0.26,
        maxLife: 0.26,
        fast: isFastForward()
      });
    }
  }

  w.progress += w.speed * speedMul * dt;
  if (w.progress >= 0.94) {
    const nextC = w.col + DIRS[w.dir].dx;
    const nextR = w.row + DIRS[w.dir].dy;
    if (isBlockedCell(nextC, nextR)) {
      w.dir = OPPOSITE[w.dir];
      w.progress = 0.18;
      w.turnedOnTile = true;
      return;
    }
    const nextTile = state.grid[idxOf(nextC, nextR)];
    if (nextTile.kind === 'void') {
      w.progress = 0.92;
      w.teeterTimer = 0.92;
      audio.playTeeter();
      const tLine = REACTIONS.teeter;
      setDialogue(tLine.speaker, tLine.portrait, tLine.mood, tLine.text, tLine.sub);
      const pos = tileScreenPos(w.col, w.row);
      spawnFloatText(pos.x + metrics.tileSize * 0.5, pos.y + 8, 'Zzz!! 허공!', '#ff9f43');
      return;
    }
    if (w.progress >= 1.0) {
      w.col = nextC;
      w.row = nextR;
      w.progress -= 1.0;
      w.turnedOnTile = false;
      if (nextTile.kind === 'hazard') {
        w.progress = Math.max(0.12, w.progress);
        triggerFail('hazard');
        return;
      }
    }
  }
}

function stepSimulation(dt) {
  state.time += dt;
  if (state.mode === 'playing') {
    state.alarmLeft = Math.max(0, state.alarmLeft - dt);
    if (Math.floor((state.alarmLeft + dt) * 10) !== Math.floor(state.alarmLeft * 10)) {
      syncHud();
    }
    if (state.alarmLeft <= 0) {
      triggerFail('alarm');
      return;
    }
  }

  state.flashRed = Math.max(0, state.flashRed - dt * 1.4);
  state.flashGold = Math.max(0, state.flashGold - dt * 1.2);

  state.slideAnims = state.slideAnims.filter(a => {
    a.t += dt;
    return a.t < a.dur;
  });

  state.shockwaves = state.shockwaves.filter(s => {
    s.life -= dt;
    return s.life > 0;
  });

  state.particles = state.particles.filter(p => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 90 * dt;
    return p.life > 0;
  });

  state.floatTexts = state.floatTexts.filter(ft => {
    ft.life -= dt;
    ft.y -= 22 * dt;
    return ft.life > 0;
  });

  state.trailDots = state.trailDots.filter(td => {
    td.life -= dt;
    return td.life > 0;
  });

  updateWalker(dt);
}

function chamferRect(c, x, y, w, h, cut) {
  c.beginPath();
  c.moveTo(x + cut, y);
  c.lineTo(x + w - cut, y);
  c.lineTo(x + w, y + cut);
  c.lineTo(x + w, y + h - cut);
  c.lineTo(x + w - cut, y + h);
  c.lineTo(x + cut, y + h);
  c.lineTo(x, y + h - cut);
  c.lineTo(x, y + cut);
  c.closePath();
}

function drawTileProp(c, tile, x, y, s) {
  const cx = x + s * 0.5;
  const cy = y + s * 0.5;

  if (tile.kind === 'bed') {
    const glow = c.createRadialGradient(cx, cy, 4, cx, cy, s * 0.56);
    glow.addColorStop(0, 'rgba(255, 206, 108, 0.52)');
    glow.addColorStop(1, 'rgba(255, 168, 52, 0)');
    c.fillStyle = glow;
    c.fillRect(x, y, s, s);

    c.fillStyle = '#5c3422';
    c.fillRect(x + s * 0.15, y + s * 0.14, s * 0.7, s * 0.13);
    c.fillStyle = '#fff5dc';
    c.fillRect(x + s * 0.17, y + s * 0.24, s * 0.66, s * 0.56);
    c.fillStyle = '#f2b749';
    c.fillRect(x + s * 0.17, y + s * 0.44, s * 0.66, s * 0.36);
    c.fillStyle = '#ffffff';
    c.fillRect(x + s * 0.25, y + s * 0.26, s * 0.22, s * 0.13);
    c.fillRect(x + s * 0.53, y + s * 0.26, s * 0.22, s * 0.13);

    c.fillStyle = 'rgba(20, 14, 6, 0.84)';
    c.fillRect(x + s * 0.16, y + s * 0.76, s * 0.68, 13);
    c.fillStyle = '#ffd978';
    c.font = '900 9px sans-serif';
    c.textAlign = 'center';
    c.fillText('BED · GOAL', cx, y + s * 0.76 + 9.5);
    return;
  }

  if (tile.kind === 'fridge') {
    const aura = c.createRadialGradient(cx, cy, 3, cx, cy, s * 0.48);
    aura.addColorStop(0, tile.eaten ? 'rgba(45, 255, 185, 0.16)' : 'rgba(255, 217, 120, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = aura;
    c.fillRect(x, y, s, s);

    c.fillStyle = '#89d4e8';
    c.fillRect(x + s * 0.18, y + s * 0.14, s * 0.34, s * 0.54);
    c.fillStyle = '#dff8ff';
    c.fillRect(x + s * 0.2, y + s * 0.16, s * 0.3, s * 0.22);
    c.fillStyle = '#2d5773';
    c.fillRect(x + s * 0.46, y + s * 0.24, 3, 12);

    if (!tile.eaten) {
      const bob = Math.sin(state.time * 5.2) * 2.2;
      c.fillStyle = '#fff1cf';
      c.beginPath();
      c.ellipse(x + s * 0.68, y + s * 0.48 + bob, 11, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffd15c';
      c.beginPath();
      c.moveTo(x + s * 0.59, y + s * 0.47 + bob);
      c.lineTo(x + s * 0.62, y + s * 0.34 + bob);
      c.lineTo(x + s * 0.74, y + s * 0.34 + bob);
      c.lineTo(x + s * 0.77, y + s * 0.47 + bob);
      c.closePath();
      c.fill();
      c.fillStyle = '#6e2c14';
      c.fillRect(x + s * 0.62, y + s * 0.33 + bob, s * 0.12, 4);
    }

    c.fillStyle = 'rgba(8, 16, 36, 0.82)';
    c.fillRect(x + s * 0.14, y + s * 0.76, s * 0.72, 13);
    c.fillStyle = tile.eaten ? '#2dffb9' : '#ffe28a';
    c.font = '900 9px sans-serif';
    c.textAlign = 'center';
    c.fillText(tile.eaten ? '푸딩 완료 ✓' : '야식 푸딩 ★', cx, y + s * 0.76 + 9.5);
    return;
  }

  if (tile.kind === 'hazard') {
    const pulse = 0.55 + Math.sin(state.time * 6.5) * 0.25;
    const rg = c.createRadialGradient(cx, cy, 3, cx, cy, s * 0.48);
    rg.addColorStop(0, `rgba(255, 46, 118, ${0.52 * pulse})`);
    rg.addColorStop(1, 'rgba(255, 46, 118, 0)');
    c.fillStyle = rg;
    c.fillRect(x, y, s, s);

    c.strokeStyle = '#ff3e7f';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy - 3, s * 0.24, 0, Math.PI * 2);
    c.stroke();

    c.fillStyle = '#ff4d88';
    c.font = '900 13px sans-serif';
    c.textAlign = 'center';
    c.fillText('印', cx, cy + 2);

    c.fillStyle = 'rgba(38, 6, 20, 0.88)';
    c.fillRect(x + s * 0.14, y + s * 0.76, s * 0.72, 13);
    c.fillStyle = '#ff7aa8';
    c.font = '900 9px sans-serif';
    c.fillText('출근문 위험', cx, y + s * 0.76 + 9.5);
    return;
  }

  if (tile.kind === 'turn') {
    c.fillStyle = 'rgba(57, 236, 255, 0.14)';
    chamferRect(c, x + 9, y + 9, s - 18, s - 18, 5);
    c.fill();
    c.strokeStyle = 'rgba(57, 236, 255, 0.7)';
    c.lineWidth = 1.6;
    c.stroke();

    const glyph = tile.turnDir === 'down' ? '↴' : tile.turnDir === 'right' ? '↳' : tile.turnDir === 'left' ? '↰' : '↱';
    c.fillStyle = '#63f2ff';
    c.font = `900 ${Math.round(s * 0.36)}px sans-serif`;
    c.textAlign = 'center';
    c.fillText(glyph, cx, cy + 7);

    c.fillStyle = '#b9f8ff';
    c.font = '800 9px sans-serif';
    c.fillText(tile.label || '회전', cx, y + s * 0.85);
    return;
  }

  if (tile.kind === 'pillar') {
    c.fillStyle = '#3b2c59';
    chamferRect(c, x + 10, y + 10, s - 20, s - 20, 6);
    c.fill();
    c.strokeStyle = '#c59bff';
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = '#ffd17a';
    c.beginPath();
    c.arc(cx, cy - 4, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#181326';
    c.font = '900 10px sans-serif';
    c.textAlign = 'center';
    c.fillText('CAT', cx, cy - 1);
    c.fillStyle = '#d8c2ff';
    c.font = '800 8.5px sans-serif';
    c.fillText('고정 캣타워', cx, y + s * 0.84);
    return;
  }

  if (tile.prop === 'hero_rug' || tile.prop === 'rug') {
    c.fillStyle = tile.prop === 'hero_rug' ? 'rgba(46, 95, 168, 0.52)' : 'rgba(58, 52, 114, 0.45)';
    chamferRect(c, x + 9, y + 9, s - 18, s - 18, 4);
    c.fill();
    c.strokeStyle = tile.prop === 'hero_rug' ? 'rgba(110, 224, 255, 0.5)' : 'rgba(182, 162, 255, 0.32)';
    c.lineWidth = 1.2;
    c.stroke();
    return;
  }

  if (tile.prop === 'bookshelf') {
    c.fillStyle = '#3d2822';
    c.fillRect(x + 10, y + 10, s - 20, 18);
    c.fillStyle = '#e06d53';
    c.fillRect(x + 14, y + 13, 6, 12);
    c.fillStyle = '#5bc0eb';
    c.fillRect(x + 22, y + 13, 7, 12);
    c.fillStyle = '#fde74c';
    c.fillRect(x + 31, y + 13, 5, 12);
    c.fillStyle = '#9bc53d';
    c.fillRect(x + 39, y + 13, 8, 12);
  } else if (tile.prop === 'lamp') {
    const lg = c.createRadialGradient(cx, cy - 6, 2, cx, cy - 6, s * 0.38);
    lg.addColorStop(0, 'rgba(255, 214, 122, 0.45)');
    lg.addColorStop(1, 'rgba(255, 214, 122, 0)');
    c.fillStyle = lg;
    c.fillRect(x, y, s, s);
    c.fillStyle = '#ffd67a';
    c.beginPath();
    c.arc(cx, cy - 6, 8, 0, Math.PI * 2);
    c.fill();
  } else if (tile.prop === 'plant') {
    c.fillStyle = '#6b4226';
    c.beginPath();
    c.arc(cx, cy + 4, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2ec4b6';
    c.beginPath();
    c.ellipse(cx - 5, cy - 2, 7, 4, -0.5, 0, Math.PI * 2);
    c.ellipse(cx + 5, cy - 2, 7, 4, 0.5, 0, Math.PI * 2);
    c.ellipse(cx, cy - 6, 5, 8, 0, 0, Math.PI * 2);
    c.fill();
  } else if (tile.prop === 'clock') {
    c.fillStyle = '#4a3228';
    c.fillRect(cx - 10, y + 12, 20, s - 26);
    c.fillStyle = '#fff3d1';
    c.beginPath();
    c.arc(cx, y + 24, 7, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#241914';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(cx, y + 24);
    c.lineTo(cx + 4, y + 22);
    c.moveTo(cx, y + 24);
    c.lineTo(cx, y + 19);
    c.stroke();
  } else if (tile.prop === 'armchair') {
    c.fillStyle = '#4a3b78';
    chamferRect(c, x + 15, y + 16, s - 30, s - 30, 6);
    c.fill();
    c.fillStyle = '#6753a3';
    c.fillRect(x + 20, y + 22, s - 40, s - 40);
  }
}

function drawSlideChevron(c, dir, x, y, s, emphasize) {
  const pulse = 0.65 + Math.sin(state.time * 7) * 0.35;
  c.save();
  c.fillStyle = emphasize ? `rgba(255, 206, 102, ${0.78 + pulse * 0.22})` : `rgba(57, 236, 255, ${0.62 + pulse * 0.3})`;
  c.font = '900 13px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const shift = Math.sin(state.time * 8) * 2.5;
  if (dir === 'right') c.fillText('▶', x + s - 9 + shift, y + s * 0.5);
  else if (dir === 'left') c.fillText('◀', x + 9 - shift, y + s * 0.5);
  else if (dir === 'down') c.fillText('▼', x + s * 0.5, y + s - 9 + shift);
  else c.fillText('▲', x + s * 0.5, y + 9 - shift);
  c.restore();
}

function getWalkerScreenXY() {
  const w = state.walker;
  const s = metrics.tileSize;
  let baseCol = w.col;
  let baseRow = w.row;
  if (w.carryFrom) {
    const k = Math.min(1, w.carryFrom.t / w.carryFrom.dur);
    const ease = 1 - Math.pow(1 - k, 3);
    baseCol = w.carryFrom.col + (w.col - w.carryFrom.col) * ease;
    baseRow = w.carryFrom.row + (w.row - w.carryFrom.row) * ease;
  }
  const tilePos = tileScreenPos(baseCol, baseRow);
  const d = DIRS[w.dir];
  const offset = (w.progress - 0.5) * s * 0.76;
  const walkerOnMovable = canSlideTile(w.col, w.row) !== null;
  const bob = walkerOnMovable && !w.carryFrom ? Math.sin(state.time * 5.2 + w.col + w.row) * 2.4 : 0;
  return {
    x: tilePos.x + s * 0.5 + d.dx * offset,
    y: tilePos.y + s * 0.48 + d.dy * offset + bob
  };
}

function drawWalkerPathPreview(c, wx, wy) {
  const w = state.walker;
  const d = DIRS[w.dir];
  const s = metrics.tileSize;
  const nextC = w.col + d.dx;
  const nextR = w.row + d.dy;
  let color = 'rgba(57, 236, 255, 0.72)';
  if (nextC >= 0 && nextC <= 3 && nextR >= 0 && nextR <= 3) {
    const nt = state.grid[idxOf(nextC, nextR)];
    if (nt.kind === 'hazard' || nt.kind === 'void') color = 'rgba(255, 62, 127, 0.88)';
    else if (nt.kind === 'bed' || nt.kind === 'fridge') color = 'rgba(255, 206, 102, 0.9)';
  }

  c.save();
  c.strokeStyle = color;
  c.lineWidth = 2.4;
  c.setLineDash([4, 4]);
  c.lineDashOffset = -state.time * 26;
  c.beginPath();
  c.moveTo(wx, wy + 8);
  c.lineTo(wx + d.dx * s * 0.62, wy + 8 + d.dy * s * 0.62);
  c.stroke();
  c.restore();
}

function drawSprintTrail(c, pos) {
  const fast = isFastForward();
  const bedPull = isBedPullActive();
  if (state.trailDots.length > 0) {
    c.save();
    state.trailDots.forEach(td => {
      const k = Math.max(0, td.life / td.maxLife);
      c.fillStyle = td.fast ? `rgba(255, 212, 112, ${k * 0.34})` : `rgba(255, 232, 158, ${k * 0.24})`;
      c.beginPath();
      c.arc(td.x, td.y - 6, 8 * k + 3, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  }
  if (!fast && !bedPull) return;
  const d = DIRS[state.walker.dir];
  const px = -d.dy;
  const py = d.dx;
  c.save();
  c.strokeStyle = fast ? 'rgba(255, 214, 108, 0.82)' : 'rgba(255, 224, 146, 0.58)';
  c.lineWidth = fast ? 2 : 1.5;
  c.lineCap = 'round';
  [-9, 0, 9].forEach((lat, idx) => {
    const wave = ((state.time * 24 + idx * 0.37) % 1) * 8;
    const sx = pos.x - d.dx * (10 + wave) + px * lat;
    const sy = pos.y - 5 - d.dy * (10 + wave) + py * lat;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx - d.dx * (fast ? 15 : 9), sy - d.dy * (fast ? 15 : 9));
    c.stroke();
  });
  c.restore();
}

function drawVesper(c) {
  const w = state.walker;
  const pos = getWalkerScreenXY();
  drawSprintTrail(c, pos);
  drawWalkerPathPreview(c, pos.x, pos.y);

  const fast = isFastForward();
  const stepPhase = state.time * (fast ? 16 : 7.5);
  const walkBob = Math.abs(Math.sin(stepPhase)) * (fast ? 3.2 : 2.6);
  const teeterShake = w.teeterTimer > 0 ? Math.sin(state.time * 34) * 3.2 : 0;

  c.save();
  c.translate(pos.x + teeterShake, pos.y);

  const aura = c.createRadialGradient(0, -4, 4, 0, -4, 28);
  aura.addColorStop(0, w.joltTimer > 0 ? 'rgba(255, 196, 92, 0.45)' : 'rgba(57, 236, 255, 0.34)');
  aura.addColorStop(1, 'rgba(57, 236, 255, 0)');
  c.fillStyle = aura;
  c.beginPath();
  c.arc(0, -4, 28, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = 'rgba(3, 6, 16, 0.62)';
  c.beginPath();
  c.ellipse(0, 14, 12, 5.5, 0, 0, Math.PI * 2);
  c.fill();

  c.rotate((w.tiltX * Math.PI) / 180);

  const legSwing = w.teeterTimer > 0 ? Math.sin(state.time * 26) * 5 : Math.sin(stepPhase) * 3.5;
  c.fillStyle = '#ffd9c8';
  c.fillRect(-5, 7 + (legSwing > 0 ? -1 : 1), 3.6, 7);
  c.fillRect(1.5, 7 + (legSwing > 0 ? 1 : -1), 3.6, 7);

  c.translate(0, -walkBob);

  c.fillStyle = '#1b2b52';
  c.beginPath();
  c.moveTo(-10, -4);
  c.lineTo(10, -4);
  c.lineTo(12, 9);
  c.lineTo(-12, 9);
  c.closePath();
  c.fill();

  c.strokeStyle = 'rgba(138, 196, 255, 0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-5, -3);
  c.lineTo(-6, 8);
  c.moveTo(0, -3);
  c.lineTo(0, 8);
  c.moveTo(5, -3);
  c.lineTo(6, 8);
  c.stroke();

  const d = DIRS[w.dir];
  c.fillStyle = '#253a6b';
  c.fillRect(4 + d.dx * 3, -3, 8, 4);
  c.fillStyle = '#ff3e7f';
  c.beginPath();
  c.arc(11 + d.dx * 3, -1, 3.2, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#d7d5f2';
  c.beginPath();
  c.arc(0, -12, 11.5, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#ffe5d8';
  c.beginPath();
  c.arc(0, -10.5, 8.5, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#c4c0e8';
  c.beginPath();
  c.arc(-5, -15, 6, 0, Math.PI * 2);
  c.arc(4, -15, 6.5, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#19162b';
  c.beginPath();
  c.moveTo(-8, -19);
  c.lineTo(-11, -27);
  c.lineTo(-4, -21);
  c.closePath();
  c.moveTo(8, -19);
  c.lineTo(11, -27);
  c.lineTo(4, -21);
  c.closePath();
  c.fill();

  c.strokeStyle = '#2e2344';
  c.lineWidth = 1.6;
  if (w.joltTimer > 0 || w.teeterTimer > 0) {
    c.fillStyle = '#ff7aa8';
    c.beginPath();
    c.arc(-3.5, -10, 1.7, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(1.5, -10);
    c.lineTo(5.5, -10);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(-5.5, -10);
    c.lineTo(-1.5, -10);
    c.moveTo(1.5, -10);
    c.lineTo(5.5, -10);
    c.stroke();

    const bubR = 2.6 + Math.sin(state.time * 3.8) * 0.9;
    c.fillStyle = 'rgba(179, 240, 255, 0.78)';
    c.beginPath();
    c.arc(5.5, -7.2, bubR, 0, Math.PI * 2);
    c.fill();
  }

  const zShake = w.teeterTimer > 0 ? Math.sin(state.time * 40) * 4 : Math.sin(state.time * (fast ? 8 : 3.2)) * 2;
  c.fillStyle = w.teeterTimer > 0 ? '#ff9f43' : (fast ? '#ffe082' : '#8ef4ff');
  c.font = '900 10px sans-serif';
  c.textAlign = 'center';
  c.fillText(w.teeterTimer > 0 ? 'Zzz!!' : (fast ? 'zzz »' : 'zzz'), 13 + zShake, -24 - (state.time * (fast ? 16 : 8)) % 6);

  c.restore();
}

function drawFirstSwipeGuide(c) {
  if (state.roomIdx !== 0 || state.moves > 0 || state.mode !== 'playing') return;
  const s = metrics.tileSize;
  const from = tileScreenPos(1, 1);
  const to = tileScreenPos(2, 1);
  const t = (state.time * 1.15) % 1;
  const gx = from.x + s * 0.5 + (to.x - from.x) * t;
  const gy = from.y + s * 0.62;

  c.save();
  c.strokeStyle = 'rgba(255, 214, 112, 0.85)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(from.x + s * 0.45, gy);
  c.lineTo(to.x + s * 0.48, gy);
  c.stroke();

  c.fillStyle = `rgba(255, 224, 138, ${1 - t * 0.6})`;
  c.beginPath();
  c.arc(gx, gy, 7, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function render() {
  const dpr = metrics.dpr;
  const s = metrics.tileSize;
  const cssW = s * 4 + metrics.pad * 2;
  const cssH = s * 4 + metrics.pad * 2 + metrics.slab;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  chamferRect(ctx, 0, 0, cssW, cssH - 2, 10);
  ctx.fillStyle = '#050816';
  ctx.fill();
  ctx.strokeStyle = 'rgba(57, 236, 255, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  stars.forEach(st => {
    const alpha = 0.35 + Math.sin(state.time * 2.6 + st.phase) * 0.3;
    ctx.fillStyle = `rgba(170, 228, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(metrics.pad + st.u * s * 4, metrics.pad + st.v * s * 4, st.r, 0, Math.PI * 2);
    ctx.fill();
  });

  const animMap = new Map();
  state.slideAnims.forEach(a => animMap.set(a.tileId, a));

  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const tile = state.grid[idxOf(col, r)];
      if (!tile || tile.kind === 'void') {
        const vp = tileScreenPos(col, r);
        ctx.strokeStyle = 'rgba(57, 236, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(vp.x + 3, vp.y + 3, s - 6, s - 6);
        continue;
      }

      let drawCol = col;
      let drawRow = r;
      const anim = animMap.get(tile.id);
      if (anim) {
        const k = Math.min(1, anim.t / anim.dur);
        const ease = 1 - Math.pow(1 - k, 3);
        drawCol = anim.fromCol + (anim.toCol - anim.fromCol) * ease;
        drawRow = anim.fromRow + (anim.toRow - anim.fromRow) * ease;
      }

      const slideDir = canSlideTile(col, r);
      const walkerHere = state.walker.col === col && state.walker.row === r;
      const bob = slideDir && !anim ? Math.sin(state.time * 5.2 + col + r) * 2.4 : 0;
      const pos = tileScreenPos(drawCol, drawRow);
      const tx = pos.x + 2;
      const ty = pos.y + 2 + bob;
      const ts = s - 4;

      chamferRect(ctx, tx, ty + 7, ts, ts, 6);
      ctx.fillStyle = tile.kind === 'hazard' ? '#2a0c1d' : (tile.kind === 'bed' ? '#3d2814' : '#0b132b');
      ctx.fill();

      chamferRect(ctx, tx, ty, ts, ts, 6);
      const grad = ctx.createLinearGradient(tx, ty, tx, ty + ts);
      if (tile.kind === 'bed') {
        grad.addColorStop(0, '#443228');
        grad.addColorStop(1, '#291d1b');
      } else if (tile.kind === 'hazard') {
        grad.addColorStop(0, '#3a132b');
        grad.addColorStop(1, '#1e0918');
      } else if (tile.locked) {
        grad.addColorStop(0, '#1c2547');
        grad.addColorStop(1, '#111830');
      } else {
        grad.addColorStop(0, '#24366b');
        grad.addColorStop(1, '#152046');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx + 6, ty + ts * 0.33);
      ctx.lineTo(tx + ts - 6, ty + ts * 0.33);
      ctx.moveTo(tx + 6, ty + ts * 0.66);
      ctx.lineTo(tx + ts - 6, ty + ts * 0.66);
      ctx.stroke();

      chamferRect(ctx, tx, ty, ts, ts, 6);

      if (slideDir) {
        ctx.strokeStyle = walkerHere ? '#ffc45c' : '#39ecff';
        ctx.lineWidth = walkerHere ? 2.4 : 1.8;
        ctx.stroke();
      } else {
        ctx.strokeStyle = tile.locked ? 'rgba(155, 176, 217, 0.2)' : 'rgba(120, 162, 230, 0.32)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      drawTileProp(ctx, tile, tx, ty, ts);

      if (tile.locked) {
        ctx.fillStyle = 'rgba(205, 190, 240, 0.55)';
        ctx.beginPath();
        ctx.arc(tx + 6, ty + 6, 1.8, 0, Math.PI * 2);
        ctx.arc(tx + ts - 6, ty + 6, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (slideDir) {
        drawSlideChevron(ctx, slideDir, tx, ty, ts, walkerHere);
      }
    }
  }

  drawFirstSwipeGuide(ctx);
  drawVesper(ctx);

  const beam = ctx.createLinearGradient(cssW * 0.85, 0, cssW * 0.15, cssH);
  beam.addColorStop(0, 'rgba(130, 226, 255, 0.12)');
  beam.addColorStop(0.5, 'rgba(80, 185, 255, 0.04)');
  beam.addColorStop(1, 'rgba(255, 196, 92, 0.05)');
  ctx.fillStyle = beam;
  ctx.fillRect(4, 4, cssW - 8, cssH - 14);

  state.shockwaves.forEach(sw => {
    const k = 1 - sw.life / sw.maxLife;
    const r = sw.r + (sw.maxR - sw.r) * k;
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

  state.particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  state.floatTexts.forEach(ft => {
    ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.3));
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#060a18';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.globalAlpha = 1;
  });

  if (state.flashRed > 0) {
    ctx.fillStyle = `rgba(255, 46, 118, ${state.flashRed * 0.36})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }
  if (state.flashGold > 0) {
    ctx.fillStyle = `rgba(255, 210, 110, ${state.flashGold * 0.34})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  ctx.restore();
}

let pointerDown = null;

function eventToCell(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const lx = clientX - rect.left - metrics.pad;
  const ly = clientY - rect.top - metrics.pad;
  const col = Math.floor(lx / metrics.tileSize);
  const row = Math.floor(ly / metrics.tileSize);
  if (col < 0 || col > 3 || row < 0 || row > 3) return null;
  return { col, row, lx, ly };
}

canvas.addEventListener('pointerdown', e => {
  audio.unlock();
  const cell = eventToCell(e.clientX, e.clientY);
  if (!cell) return;
  pointerDown = {
    id: e.pointerId,
    col: cell.col,
    row: cell.row,
    startX: e.clientX,
    startY: e.clientY,
    dragged: false,
    slid: false
  };
  canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener('pointermove', e => {
  if (!pointerDown || pointerDown.id !== e.pointerId || pointerDown.slid) return;
  const dx = e.clientX - pointerDown.startX;
  const dy = e.clientY - pointerDown.startY;
  if (Math.hypot(dx, dy) < 12) return;
  pointerDown.dragged = true;
  const dir = canSlideTile(pointerDown.col, pointerDown.row);
  if (!dir) return;
  const want = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  if (want === dir) {
    pointerDown.slid = true;
    executeSlide(pointerDown.col, pointerDown.row);
  }
});

canvas.addEventListener('pointerup', e => {
  if (!pointerDown || pointerDown.id !== e.pointerId) return;
  if (canvas.hasPointerCapture?.(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
  if (!pointerDown.slid && !pointerDown.dragged) {
    executeSlide(pointerDown.col, pointerDown.row);
  }
  pointerDown = null;
});

canvas.addEventListener('pointercancel', e => {
  if (pointerDown && canvas.hasPointerCapture?.(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
  pointerDown = null;
});

function bindAction(el, handler) {
  let lastTriggerAt = -1000;
  const invoke = () => {
    const now = performance.now();
    if (now - lastTriggerAt < 320) return;
    lastTriggerAt = now;
    handler();
  };
  el.addEventListener('touchend', e => {
    if (e.cancelable) e.preventDefault();
    invoke();
  }, { passive: false });
  el.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch') {
      invoke();
    }
  });
  el.addEventListener('click', () => {
    invoke();
  });
}

function bindSpeedButton(el) {
  if (!el) return;
  let pressAt = 0;
  let activeTouch = false;
  let lastReleaseAt = -1000;

  const startHold = () => {
    if (state.mode !== 'playing') return;
    audio.unlock();
    pressAt = performance.now();
    if (!state.fastForward) {
      state.fastForwardHold = true;
      syncSpeedBtn();
    }
  };

  const finishPress = () => {
    const now = performance.now();
    if (now - lastReleaseAt < 300) return;
    lastReleaseAt = now;
    const heldMs = pressAt > 0 ? now - pressAt : 0;
    pressAt = 0;
    const wasHoldingOnly = !state.fastForward && state.fastForwardHold;
    state.fastForwardHold = false;
    if (heldMs >= 360 && wasHoldingOnly) {
      syncSpeedBtn();
      return;
    }
    setFastForward(!state.fastForward, true);
  };

  el.addEventListener('touchstart', () => {
    activeTouch = true;
    startHold();
  }, { passive: true });

  el.addEventListener('touchend', e => {
    if (e.cancelable) e.preventDefault();
    activeTouch = false;
    finishPress();
  }, { passive: false });

  el.addEventListener('touchcancel', () => {
    activeTouch = false;
    pressAt = 0;
    state.fastForwardHold = false;
    syncSpeedBtn();
  });

  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || activeTouch) return;
    startHold();
  });

  el.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch') {
      finishPress();
    }
  });

  el.addEventListener('click', () => {
    finishPress();
  });
}

bindSpeedButton(ui.speedBtn);

bindAction(ui.resetBtn, () => {
  audio.unlock();
  loadRoom(state.roomIdx);
});

bindAction(ui.soundBtn, () => {
  const on = audio.toggle();
  ui.soundBtn.style.opacity = on ? '1' : '0.45';
});

ui.roomTabs.forEach(btn => {
  bindAction(btn, () => {
    audio.unlock();
    loadRoom(Number(btn.dataset.room) || 0);
  });
});

bindAction(ui.retryModalBtn, () => {
  audio.unlock();
  loadRoom(state.roomIdx);
});

bindAction(ui.nextRoomBtn, () => {
  audio.unlock();
  loadRoom((state.roomIdx + 1) % STAGES.length);
});

window.addEventListener('resize', () => {
  resizeBoard();
  render();
});

window.__sleepwalk = {
  getState() {
    const v = getVoidCell();
    const slideDir = canSlideTile(state.walker.col, state.walker.row);
    const speedMul = getWalkerSpeedMultiplier();
    return {
      roomIdx: state.roomIdx,
      roomCode: getStage().code,
      mode: state.mode,
      fastForward: isFastForward(),
      bedPull: isBedPullActive(),
      speedMultiplier: speedMul,
      moves: state.moves,
      carriedMoves: state.carriedMoves,
      snackCollected: state.snackCollected,
      alarmLeft: Number(state.alarmLeft.toFixed(2)),
      tileSize: metrics.tileSize,
      boardWidthPx: metrics.tileSize * 4,
      voidCell: v,
      walker: {
        col: state.walker.col,
        row: state.walker.row,
        dir: state.walker.dir,
        progress: Number(state.walker.progress.toFixed(3)),
        speedMultiplier: speedMul,
        teetering: state.walker.teeterTimer > 0
      },
      walkerOnMovable: slideDir !== null,
      walkerSlideDir: slideDir,
      dialogue: { ...state.dialogue }
    };
  },
  setFastForward(flag) {
    setFastForward(Boolean(flag), false);
    render();
    return this.getState();
  },
  toggleFastForward() {
    setFastForward(!state.fastForward, false);
    render();
    return this.getState();
  },
  loadRoom(idx) {
    loadRoom(idx);
    render();
    return this.getState();
  },
  slideTile(col, row) {
    executeSlide(col, row);
    render();
    return this.getState();
  },
  stepTime(sec) {
    const steps = Math.max(1, Math.ceil(sec / 0.02));
    const dt = sec / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(dt);
    }
    render();
    return this.getState();
  }
};

window.__sleepwalkState = () => window.__sleepwalk.getState();

resizeBoard();
loadRoom(0);
render();

let lastTs = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
  lastTs = now;
  stepSimulation(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
