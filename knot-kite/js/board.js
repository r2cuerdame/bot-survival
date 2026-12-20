import { kstDate, mixSeed } from './rng.js';
import { edgesCross, incidentEdges, dist, projectToDisks } from './geometry.js';
import { generate, STAGES, FREE_CROSS, stageParams, dailyParams, gimmickCaps, CANVAS, PLAY_RECT } from './graph_gen.js';
import {
  loadSave,
  writeSave,
  formatYmd,
  formatDuration,
  formatShareText,
  calcStars,
  recordStageClear,
  recordDailyClear,
} from './save.js';
import { SoundEngine } from './audio.js';
import { SkyRenderer, themeForStage } from './sky.js';

const HIT_RADIUS = 64;
const TOUCH_OFFSET_Y = -136;
const KITE_RADIUS = 31;
const HOLD_RESTART_MS = 550;

const KITE_PALETTE = [
  { band: '#E0533C', trim: '#B83723' },
  { band: '#2E6FBE', trim: '#1D4D8C' },
  { band: '#2D9A78', trim: '#1D6E54' },
  { band: '#E49B2E', trim: '#B37215' },
  { band: '#8D4C80', trim: '#632F58' },
  { band: '#D4627A', trim: '#9F3D52' },
];

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const ui = {
  btnStageMenu: document.getElementById('btn-stage-menu'),
  stageLabel: document.getElementById('stage-label'),
  knotPill: document.getElementById('knot-pill'),
  knotCount: document.getElementById('knot-count'),
  moveCount: document.getElementById('move-count'),
  parCount: document.getElementById('par-count'),
  btnSettings: document.getElementById('btn-settings'),
  btnZoomReset: document.getElementById('btn-zoom-reset'),
  toast: document.getElementById('toast-banner'),
  btnUndo: document.getElementById('btn-undo'),
  undoHoldFill: document.getElementById('undo-hold-fill'),
  btnDaily: document.getElementById('btn-daily'),
  dailyDoneBadge: document.getElementById('daily-done-badge'),
  btnStages: document.getElementById('btn-stages'),
  modalStages: document.getElementById('modal-stages'),
  modalSettings: document.getElementById('modal-settings'),
  modalVictory: document.getElementById('modal-victory'),
  stageGrid: document.getElementById('stage-grid'),
  dailyPanelTitle: document.getElementById('daily-panel-title'),
  dailyPanelSub: document.getElementById('daily-panel-sub'),
  btnStartDaily: document.getElementById('btn-start-daily'),
  freeNodesDesc: document.getElementById('free-nodes-desc'),
  freeLVal: document.getElementById('free-l-val'),
  freePinVal: document.getElementById('free-pin-val'),
  freeTautVal: document.getElementById('free-taut-val'),
  freeLDec: document.getElementById('free-l-dec'),
  freeLInc: document.getElementById('free-l-inc'),
  freePinDec: document.getElementById('free-pin-dec'),
  freePinInc: document.getElementById('free-pin-inc'),
  freeTautDec: document.getElementById('free-taut-dec'),
  freeTautInc: document.getElementById('free-taut-inc'),
  btnStartFree: document.getElementById('btn-start-free'),
  toggleSound: document.getElementById('toggle-sound'),
  toggleHaptic: document.getElementById('toggle-haptic'),
  toggleColorblind: document.getElementById('toggle-colorblind'),
  btnSettingsRestart: document.getElementById('btn-settings-restart'),
  victoryTag: document.getElementById('victory-tag'),
  victoryHeadline: document.getElementById('victory-headline'),
  victoryStars: document.getElementById('victory-stars'),
  victoryRuleHint: document.getElementById('victory-rule-hint'),
  vStatMoves: document.getElementById('v-stat-moves'),
  vStatTime: document.getElementById('v-stat-time'),
  vStatUndos: document.getElementById('v-stat-undos'),
  victoryShareBox: document.getElementById('victory-share-box'),
  vStreakLabel: document.getElementById('v-streak-label'),
  vSharePreview: document.getElementById('v-share-preview'),
  btnCopyShare: document.getElementById('btn-copy-share'),
  btnVictoryReplay: document.getElementById('btn-victory-replay'),
  btnVictoryNext: document.getElementById('btn-victory-next'),
};

const save = loadSave();
const sound = new SoundEngine(save.settings);
window.KnotKiteAudio = sound;
const sky = new SkyRenderer();

const view = {
  vw: window.innerWidth,
  vh: window.innerHeight,
  dpr: Math.min(window.devicePixelRatio || 1, 3),
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

const cam = {
  zoom: 1,
  panX: 0,
  panY: 0,
};

const board = {
  mode: 'stage',
  stageNum: 1,
  ymd: '',
  graph: null,
  pos: [],
  inc: [],
  isPin: new Uint8Array(0),
  armed: new Uint8Array(0),
  strained: new Uint8Array(0),
  edgeCrossed: new Uint8Array(0),
  nodeCrossed: new Uint8Array(0),
  crossPoints: new Map(),
  crossings: 0,
  moves: 0,
  undos: 0,
  undoStack: [],
  startedAtMs: 0,
  elapsedSec: 0,
  won: false,
  soarAnim: 0,
  soaring: false,
  shockwave: 0,
  starsEarned: 0,
  shareString: '',
  zeroShimmerPlayed: false,
  pegShake: new Float32Array(0),
  armFlash: new Float32Array(0),
};

let grab = null;
const activePointers = new Map();
let pinchState = null;
let toastTimer = 0;
let undoHoldState = null;
let lastFrameMs = performance.now();

function showToast(text, durationMs = 1500) {
  ui.toast.textContent = text;
  ui.toast.classList.add('visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast.classList.remove('visible');
  }, durationMs);
}

function resizeCanvas() {
  view.vw = Math.max(1, window.innerWidth);
  view.vh = Math.max(1, window.innerHeight);
  view.dpr = Math.min(window.devicePixelRatio || 1, 3);

  canvas.width = Math.round(view.vw * view.dpr);
  canvas.height = Math.round(view.vh * view.dpr);

  if (view.vh / view.vw >= CANVAS.h / CANVAS.w) {
    view.scale = view.vw / CANVAS.w;
  } else {
    view.scale = Math.min(view.vw / CANVAS.w, view.vh / CANVAS.h);
  }
  view.offsetX = (view.vw - CANVAS.w * view.scale) * 0.5;
  view.offsetY = (view.vh - CANVAS.h * view.scale) * 0.5;

  const colW = Math.min(view.vw, Math.max(320, Math.round(CANVAS.w * view.scale)));
  document.documentElement.style.setProperty('--hud-max-w', `${colW}px`);
}

function clientToLogical(clientX, clientY) {
  const bx = (clientX - view.offsetX) / view.scale;
  const by = (clientY - view.offsetY) / view.scale;
  const cx = PLAY_RECT.x + PLAY_RECT.w * 0.5;
  const cy = PLAY_RECT.y + PLAY_RECT.h * 0.5;
  return {
    x: (bx - cx - cam.panX) / cam.zoom + cx,
    y: (by - cy - cam.panY) / cam.zoom + cy,
  };
}

function logicalToClient(lx, ly) {
  const cx = PLAY_RECT.x + PLAY_RECT.w * 0.5;
  const cy = PLAY_RECT.y + PLAY_RECT.h * 0.5;
  const bx = (lx - cx) * cam.zoom + cx + cam.panX;
  const by = (ly - cy) * cam.zoom + cy + cam.panY;
  return {
    x: bx * view.scale + view.offsetX,
    y: by * view.scale + view.offsetY,
  };
}

function resetCamera() {
  cam.zoom = 1;
  cam.panX = 0;
  cam.panY = 0;
  ui.btnZoomReset.classList.remove('visible');
}

function clampCamera() {
  cam.zoom = Math.max(1, Math.min(2.1, cam.zoom));
  if (cam.zoom <= 1.03) {
    cam.zoom = 1;
    cam.panX = 0;
    cam.panY = 0;
    ui.btnZoomReset.classList.remove('visible');
    return;
  }
  const maxPanX = (PLAY_RECT.w * (cam.zoom - 1)) * 0.55;
  const maxPanY = (PLAY_RECT.h * (cam.zoom - 1)) * 0.55;
  cam.panX = Math.max(-maxPanX, Math.min(maxPanX, cam.panX));
  cam.panY = Math.max(-maxPanY, Math.min(maxPanY, cam.panY));
  ui.btnZoomReset.classList.add('visible');
}

function intersectionPoint(a, b, c, d) {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) > 1e-7) {
    const t = ((c.x - a.x) * sY - (c.y - a.y) * sX) / denom;
    const clampedT = Math.max(0, Math.min(1, t));
    return { x: a.x + rX * clampedT, y: a.y + rY * clampedT };
  }
  return {
    x: (a.x + b.x + c.x + d.x) * 0.25,
    y: (a.y + b.y + c.y + d.y) * 0.25,
  };
}

function recomputeCrossings(emitSparks = false) {
  const g = board.graph;
  if (!g) return;
  const edges = g.edges;
  const pos = board.pos;
  board.edgeCrossed.fill(0);
  board.nodeCrossed.fill(0);
  const nextPoints = new Map();
  let count = 0;

  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      if (edgesCross(pos, edges[i], edges[j])) {
        board.edgeCrossed[i] = 1;
        board.edgeCrossed[j] = 1;
        const key = (i << 8) | j;
        const pt = intersectionPoint(
          pos[edges[i][0]],
          pos[edges[i][1]],
          pos[edges[j][0]],
          pos[edges[j][1]]
        );
        nextPoints.set(key, pt);
        count++;
      }
    }
  }

  for (let ei = 0; ei < edges.length; ei++) {
    if (board.edgeCrossed[ei]) {
      board.nodeCrossed[edges[ei][0]] = 1;
      board.nodeCrossed[edges[ei][1]] = 1;
    }
  }

  if (emitSparks && board.crossPoints.size > 0) {
    let popped = 0;
    for (const [key, oldPt] of board.crossPoints.entries()) {
      if (!nextPoints.has(key)) {
        sky.spawnSparks(oldPt.x, oldPt.y, '#FFE394', 7);
        popped++;
        if (popped >= 5) break;
      }
    }
  }

  const prevCount = board.crossings;
  board.crossPoints = nextPoints;
  board.crossings = count;

  if (emitSparks && count < prevCount) {
    const progress = 1 - count / Math.max(1, g.startCrossings);
    sound.playUntangle(progress, prevCount - count);
    ui.knotPill.classList.remove('pulse');
    void ui.knotPill.offsetWidth;
    ui.knotPill.classList.add('pulse');
    setTimeout(() => ui.knotPill.classList.remove('pulse'), 180);
  }

  if (emitSparks && count === 0 && prevCount > 0 && !board.zeroShimmerPlayed) {
    board.zeroShimmerPlayed = true;
    sound.playZeroReady();
  } else if (count > 0) {
    board.zeroShimmerPlayed = false;
  }

  updateHudNumbers();
}

function updateHudNumbers() {
  if (!board.graph) return;
  ui.knotCount.textContent = String(board.crossings);
  ui.moveCount.textContent = String(board.moves);
  ui.parCount.textContent = String(board.graph.par);
  ui.knotPill.classList.toggle('clean', board.crossings === 0);
  ui.btnUndo.classList.toggle('is-empty', board.undoStack.length === 0 && board.moves === 0);

  const kst = kstDate();
  const todayYmd = formatYmd(kst.year, kst.month, kst.day);
  ui.dailyDoneBadge.classList.toggle('done', Boolean(save.daily.records[todayYmd]));
}

function eraNameForStage(stageNum) {
  if (stageNum <= 5) return '새벽';
  if (stageNum <= 12) return '아침';
  if (stageNum <= 20) return '한낮';
  return '노을';
}

function applyGraph(g, mode, stageNum = 1, ymd = '') {
  resetCamera();
  grab = null;
  activePointers.clear();
  pinchState = null;

  board.mode = mode;
  board.stageNum = stageNum;
  board.ymd = ymd;
  board.graph = g;
  board.pos = g.start.map((p) => ({ x: p.x, y: p.y }));
  board.inc = incidentEdges(g.nodes, g.edges);
  board.isPin = new Uint8Array(g.nodes);
  for (const p of g.pins) board.isPin[p] = 1;
  board.armed = new Uint8Array(g.edges.length);
  board.strained = new Uint8Array(g.edges.length);
  board.edgeCrossed = new Uint8Array(g.edges.length);
  board.nodeCrossed = new Uint8Array(g.nodes);
  board.crossPoints = new Map();
  board.moves = 0;
  board.undos = 0;
  board.undoStack = [];
  board.startedAtMs = performance.now();
  board.elapsedSec = 0;
  board.won = false;
  board.soaring = false;
  board.soarAnim = 0;
  board.shockwave = 0;
  board.starsEarned = 0;
  board.shareString = '';
  board.zeroShimmerPlayed = false;
  board.pegShake = new Float32Array(g.nodes);
  board.armFlash = new Float32Array(g.edges.length);

  if (mode === 'stage') {
    ui.stageLabel.textContent = `${eraNameForStage(stageNum)} ${stageNum}`;
  } else if (mode === 'daily') {
    ui.stageLabel.textContent = '오늘의 바람';
  } else {
    ui.stageLabel.textContent = `밤 · 연 ${g.nodes}`;
  }

  recomputeCrossings(false);
}

function loadStage(stageNum) {
  const clamped = Math.max(1, Math.min(STAGES.length, stageNum | 0));
  const firstVisit = !save.stages[String(clamped)];
  const st = stageParams(clamped);
  const opts = {
    ...(st.opts || {}),
    pins: st.opts?.pins ?? st.pins ?? 0,
    taut: st.opts?.taut ?? st.taut ?? 0,
  };
  const g = generate(st.seed, st.L, opts);
  save.currentStage = clamped;
  writeSave(save);
  closeAllModals();
  applyGraph(g, 'stage', clamped, '');
  if (firstVisit && clamped === 8) {
    showToast('말뚝 연(자물쇠)은 자리에 고정됩니다', 2300);
  } else if (firstVisit && clamped === 11) {
    showToast('점선 줄은 짧게 놓는 순간 최대 길이가 잠깁니다', 2500);
  }
}

function loadDaily() {
  const kst = kstDate();
  const ymd = formatYmd(kst.year, kst.month, kst.day);
  const dp = dailyParams(kst.year, kst.month, kst.day);
  const g = generate(dp.seed, dp.L, dp.opts);
  closeAllModals();
  applyGraph(g, 'daily', 0, ymd);
}

function loadFreeWind(L = save.freeWind.L, pins = save.freeWind.pins, taut = save.freeWind.taut, explicitSeed = null, cross = undefined) {
  const safeL = Math.max(4, Math.min(8, L | 0));
  const caps = gimmickCaps(safeL);
  const safePins = Math.max(0, Math.min(caps.pins, pins | 0));
  const safeTaut = Math.max(0, Math.min(caps.taut, taut | 0));
  save.freeWind.L = safeL;
  save.freeWind.pins = safePins;
  save.freeWind.taut = safeTaut;
  const seed = explicitSeed !== null
    ? (explicitSeed >>> 0)
    : mixSeed(save.freeWind.seedCounter++, `free-${Date.now() & 0xffff}`);
  writeSave(save);
  const crossTarget = cross === undefined ? FREE_CROSS[safeL] : cross;
  const opts = { pins: safePins, taut: safeTaut };
  if (crossTarget > 0) opts.cross = crossTarget;
  const g = generate(seed, safeL, opts);
  closeAllModals();
  applyGraph(g, 'free', 0, '');
}

function restartCurrentBoard() {
  if (!board.graph) return;
  sound.playRestart();
  closeAllModals();
  applyGraph(board.graph, board.mode, board.stageNum, board.ymd);
  showToast('처음 배치로 되돌렸습니다');
}

function undoMove() {
  if (!board.graph || board.won || board.soaring) return false;
  if (board.undoStack.length === 0) return false;
  const snap = board.undoStack.pop();
  board.pos = snap.pos.map((p) => ({ x: p.x, y: p.y }));
  board.armed = new Uint8Array(snap.armed);
  board.strained.fill(0);
  board.undos += 1;
  sound.playUndo();
  recomputeCrossings(false);
  return true;
}

function constrainPosition(nodeIdx, targetX, targetY, silent = false) {
  const g = board.graph;
  const rect = g.playRect;
  const xMin = rect.x;
  const xMax = rect.x + rect.w;
  const yMin = rect.y;
  const yMax = rect.y + rect.h;

  const disks = [];
  board.strained.fill(0);
  for (const ei of board.inc[nodeIdx]) {
    if (g.maxLen[ei] > 0 && board.armed[ei] === 1) {
      const e = g.edges[ei];
      const other = e[0] === nodeIdx ? e[1] : e[0];
      disks.push({
        ei,
        x: board.pos[other].x,
        y: board.pos[other].y,
        r: Math.max(0, g.maxLen[ei] - 1e-5),
        maxR: g.maxLen[ei],
      });
    }
  }

  let px = Math.max(xMin, Math.min(xMax, targetX));
  let py = Math.max(yMin, Math.min(yMax, targetY));

  if (disks.length > 0) {
    for (const d of disks) {
      const curD = Math.hypot(px - d.x, py - d.y);
      if (curD > d.maxR * 0.992) {
        board.strained[d.ei] = 1;
      }
    }
    for (let pass = 0; pass < 5; pass++) {
      const projected = projectToDisks({ x: px, y: py }, disks, 12);
      px = Math.max(xMin, Math.min(xMax, projected.x));
      py = Math.max(yMin, Math.min(yMax, projected.y));
    }
    const finalProj = projectToDisks({ x: px, y: py }, disks, 8);
    px = Math.max(xMin, Math.min(xMax, finalProj.x));
    py = Math.max(yMin, Math.min(yMax, finalProj.y));
    if (!silent && board.strained.some((v) => v === 1)) {
      sound.playTautStrain();
    }
  }

  return { x: px, y: py };
}

function armEligibleTautLines() {
  const g = board.graph;
  let newlyArmed = 0;
  for (const ei of g.taut) {
    if (board.armed[ei]) continue;
    const [a, b] = g.edges[ei];
    if (dist(board.pos[a], board.pos[b]) <= g.maxLen[ei] + 1e-4) {
      board.armed[ei] = 1;
      board.armFlash[ei] = 1.0;
      newlyArmed++;
    }
  }
  if (newlyArmed > 0) {
    sound.playTautLatch();
    showToast('팽팽한 줄이 잠겼습니다', 1200);
  }
}

function triggerVictory() {
  const g = board.graph;
  board.won = true;
  board.soaring = true;
  board.soarAnim = 0;
  board.shockwave = 0.01;
  board.elapsedSec = Math.max(1, Math.round((performance.now() - board.startedAtMs) / 1000));
  const stars = calcStars(board.moves, g.par, board.undos);
  board.starsEarned = stars;

  for (let i = 0; i < g.nodes; i++) {
    sky.spawnSparks(board.pos[i].x, board.pos[i].y, '#FFE599', 8);
  }
  sound.playVictory(stars);

  const kst = kstDate();
  const dateLabel = board.mode === 'daily' ? board.ymd : formatYmd(kst.year, kst.month, kst.day);

  if (board.mode === 'stage') {
    recordStageClear(save, board.stageNum, stars, board.moves, board.elapsedSec);
    board.shareString = formatShareText(`${dateLabel} S${board.stageNum}`, board.moves, board.elapsedSec, stars);
  } else if (board.mode === 'daily') {
    recordDailyClear(save, board.ymd, stars, board.moves, g.par, board.elapsedSec, board.undos);
    board.shareString = formatShareText(board.ymd, board.moves, board.elapsedSec, stars);
  } else {
    save.freeWind.clearedCount += 1;
    writeSave(save);
    board.shareString = formatShareText(`${dateLabel} L${g.L}`, board.moves, board.elapsedSec, stars);
  }

  updateHudNumbers();
  setTimeout(() => {
    if (board.won) openVictoryModal();
  }, 1150);
}

function openVictoryModal() {
  const g = board.graph;
  if (!g) return;
  if (board.mode === 'stage') {
    ui.victoryTag.textContent = `${eraNameForStage(board.stageNum)} ${board.stageNum} 해결`;
    ui.btnVictoryNext.textContent = board.stageNum < STAGES.length ? '다음 바람 →' : '오늘의 바람 →';
  } else if (board.mode === 'daily') {
    ui.victoryTag.textContent = `오늘의 바람 · ${board.ymd}`;
    ui.btnVictoryNext.textContent = '밤 · 자유 바람 →';
  } else {
    ui.victoryTag.textContent = `밤 · 자유 바람 (L=${g.L})`;
    ui.btnVictoryNext.textContent = '새 밤바람 →';
  }

  const starEls = ui.victoryStars.querySelectorAll('.v-star');
  starEls.forEach((el, idx) => {
    el.classList.toggle('earned', idx < board.starsEarned);
  });

  if (board.starsEarned === 3) {
    ui.victoryRuleHint.textContent = '완벽한 바람 · 기준수 이하 & 되돌리기 0회';
  } else if (board.starsEarned === 2) {
    ui.victoryRuleHint.textContent = '기준수 이하 달성 (되돌리기 없이 풀면 ★3)';
  } else {
    ui.victoryRuleHint.textContent = `기준 ${g.par}수 이하로 풀면 ★2~3`;
  }

  ui.vStatMoves.textContent = `${board.moves} / ${g.par}`;
  ui.vStatTime.textContent = formatDuration(board.elapsedSec);
  ui.vStatUndos.textContent = `${board.undos}회`;

  if (board.mode === 'daily') {
    ui.vStreakLabel.textContent = `연속 ${save.daily.streak}일 해결`;
  } else {
    ui.vStreakLabel.textContent = '기록 문구';
  }
  ui.vSharePreview.textContent = board.shareString;

  ui.modalVictory.classList.add('open');
}

function findHitNode(lx, ly) {
  const g = board.graph;
  if (!g) return { freeNode: -1, pinNode: -1 };
  const hitR = HIT_RADIUS / cam.zoom;
  let bestFree = -1;
  let bestFreeD = hitR;
  let bestPin = -1;
  let bestPinD = hitR;

  for (let i = 0; i < g.nodes; i++) {
    const d = Math.hypot(board.pos[i].x - lx, board.pos[i].y - ly);
    if (board.isPin[i]) {
      if (d <= bestPinD) {
        bestPinD = d;
        bestPin = i;
      }
    } else if (d <= bestFreeD) {
      bestFreeD = d;
      bestFree = i;
    }
  }
  return { freeNode: bestFree, pinNode: bestPin };
}

function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  if (!board.graph || board.won || board.soaring) return;

  sound.unlock();
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}

  if (activePointers.size === 2 && board.graph.L >= 6) {
    if (grab) {
      board.pos[grab.node] = { x: grab.startPos.x, y: grab.startPos.y };
      board.strained.fill(0);
      recomputeCrossings(false);
      grab = null;
    }
    const pts = Array.from(activePointers.values());
    pinchState = {
      startDist: Math.max(20, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
      startMidX: (pts[0].x + pts[1].x) * 0.5,
      startMidY: (pts[0].y + pts[1].y) * 0.5,
      startZoom: cam.zoom,
      startPanX: cam.panX,
      startPanY: cam.panY,
    };
    return;
  }

  if (activePointers.size > 1) return;

  const pt = clientToLogical(e.clientX, e.clientY);
  const { freeNode, pinNode } = findHitNode(pt.x, pt.y);

  if (freeNode < 0) {
    if (pinNode >= 0) {
      board.pegShake[pinNode] = 1.0;
      sound.playPegLock();
      showToast('말뚝에 고정된 연입니다', 1100);
    }
    return;
  }

  const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
  grab = {
    pointerId: e.pointerId,
    node: freeNode,
    isTouch,
    startPtr: { x: pt.x, y: pt.y },
    ptrLogical: { x: pt.x, y: pt.y },
    startPos: { x: board.pos[freeNode].x, y: board.pos[freeNode].y },
    prevPosSnap: board.pos.map((p) => ({ x: p.x, y: p.y })),
    prevArmedSnap: new Uint8Array(board.armed),
    maxTravel: 0,
  };
  sound.playGrab();
}

function onPointerMove(e) {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (pinchState && activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    const curDist = Math.max(20, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
    const curMidX = (pts[0].x + pts[1].x) * 0.5;
    const curMidY = (pts[0].y + pts[1].y) * 0.5;
    cam.zoom = pinchState.startZoom * (curDist / pinchState.startDist);
    cam.panX = pinchState.startPanX + (curMidX - pinchState.startMidX) / view.scale;
    cam.panY = pinchState.startPanY + (curMidY - pinchState.startMidY) / view.scale;
    clampCamera();
    return;
  }

  if (!grab || grab.pointerId !== e.pointerId || !board.graph || board.won) return;

  const pt = clientToLogical(e.clientX, e.clientY);
  grab.ptrLogical = pt;
  const travel = Math.hypot(pt.x - grab.startPtr.x, pt.y - grab.startPtr.y) * cam.zoom;
  grab.maxTravel = Math.max(grab.maxTravel, travel);

  if (grab.maxTravel < 7) return;

  let rawX;
  let rawY;
  if (grab.isTouch) {
    const t = Math.min(1, (grab.maxTravel - 7) / 32);
    const smooth = t * t * (3 - 2 * t);
    const relX = grab.startPos.x + (pt.x - grab.startPtr.x);
    const relY = grab.startPos.y + (pt.y - grab.startPtr.y);
    const liftY = pt.y + TOUCH_OFFSET_Y / cam.zoom;
    rawX = relX * (1 - smooth) + pt.x * smooth;
    rawY = relY * (1 - smooth) + liftY * smooth;
  } else {
    rawX = grab.startPos.x + (pt.x - grab.startPtr.x);
    rawY = grab.startPos.y + (pt.y - grab.startPtr.y);
  }

  const constrained = constrainPosition(grab.node, rawX, rawY);
  board.pos[grab.node].x = constrained.x;
  board.pos[grab.node].y = constrained.y;
  recomputeCrossings(true);
}

function finishPointer(e, cancelled = false) {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) {
    pinchState = null;
  }

  if (!grab || grab.pointerId !== e.pointerId) return;
  const currentGrab = grab;
  grab = null;
  board.strained.fill(0);

  if (cancelled) {
    board.pos[currentGrab.node] = { x: currentGrab.startPos.x, y: currentGrab.startPos.y };
    recomputeCrossings(false);
    return;
  }

  const finalPos = board.pos[currentGrab.node];
  const movedDist = Math.hypot(finalPos.x - currentGrab.startPos.x, finalPos.y - currentGrab.startPos.y);
  if (movedDist < 2.5) {
    board.pos[currentGrab.node] = { x: currentGrab.startPos.x, y: currentGrab.startPos.y };
    recomputeCrossings(false);
    return;
  }

  const settled = constrainPosition(currentGrab.node, finalPos.x, finalPos.y, true);
  board.strained.fill(0);
  board.pos[currentGrab.node] = {
    x: settled.x,
    y: settled.y,
  };
  board.undoStack.push({
    pos: currentGrab.prevPosSnap,
    armed: currentGrab.prevArmedSnap,
  });
  board.moves += 1;
  armEligibleTautLines();
  recomputeCrossings(false);

  if (board.crossings === 0) {
    triggerVictory();
  }
}

canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointermove', onPointerMove);
canvas.addEventListener('pointerup', (e) => finishPointer(e, false));
canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));

function drawStrings(timeSec) {
  const g = board.graph;
  if (!g) return;
  const edges = g.edges;
  const pos = board.pos;
  const cb = save.settings.colorblind;
  const grabNode = grab ? grab.node : -1;

  if (grabNode >= 0) {
    for (const ei of board.inc[grabNode]) {
      if (g.maxLen[ei] <= 0) continue;
      const e = edges[ei];
      const anchor = e[0] === grabNode ? e[1] : e[0];
      if (board.armed[ei] === 1 && board.strained[ei]) {
        ctx.save();
        ctx.strokeStyle = 'rgba(247, 201, 95, 0.38)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(pos[anchor].x, pos[anchor].y, g.maxLen[ei], 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (board.armed[ei] === 0) {
        const within = dist(pos[grabNode], pos[anchor]) <= g.maxLen[ei];
        ctx.save();
        ctx.strokeStyle = within ? 'rgba(128, 237, 153, 0.30)' : 'rgba(246, 201, 94, 0.17)';
        ctx.lineWidth = within ? 2.4 : 2.0;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(pos[anchor].x, pos[anchor].y, g.maxLen[ei], 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let ei = 0; ei < edges.length; ei++) {
      const crossed = board.edgeCrossed[ei] === 1;
      if ((pass === 0 && crossed) || (pass === 1 && !crossed)) continue;

      const [a, b] = edges[ei];
      const pa = pos[a];
      const pb = pos[b];
      const isIncident = grabNode >= 0 && (a === grabNode || b === grabNode);
      const isTaut = g.maxLen[ei] > 0;
      const isArmed = board.armed[ei] === 1;
      const curLen = dist(pa, pb);
      const ratio = isTaut ? curLen / g.maxLen[ei] : 0;

      let vibAmp = 0;
      if (isTaut && isArmed && ratio > 0.86 && !board.soaring) {
        vibAmp = Math.min(1, (ratio - 0.86) / 0.14) * 5.5 * Math.sin(timeSec * 52 + ei);
      }

      const mx = (pa.x + pb.x) * 0.5;
      const my = (pa.y + pb.y) * 0.5;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const invL = curLen > 1e-4 ? 1 / curLen : 0;
      const nx = -dy * invL;
      const ny = dx * invL;
      const sag = (!isArmed && !crossed && !board.soaring) ? Math.min(10, curLen * 0.015) : 0;
      const cx = mx + nx * vibAmp;
      const cy = my + ny * vibAmp + sag;

      ctx.save();
      ctx.lineCap = 'round';

      const baseW = crossed ? (cb ? 6.4 : 4.6) : (isTaut ? 3.8 : 3.2);
      const width = baseW + (isIncident ? 2.2 : 0) + (board.armFlash[ei] > 0 ? board.armFlash[ei] * 3 : 0);

      ctx.strokeStyle = crossed ? 'rgba(30, 6, 12, 0.34)' : 'rgba(12, 22, 42, 0.32)';
      ctx.lineWidth = width + 2.6;
      if (crossed && cb) ctx.setLineDash([20, 13]);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo(cx, cy, pb.x, pb.y);
      ctx.stroke();

      if (board.soaring) {
        ctx.strokeStyle = 'rgba(255, 236, 179, 0.82)';
      } else if (crossed) {
        ctx.strokeStyle = cb ? '#FF9F1C' : (isIncident ? '#FF7A70' : '#FF4D52');
      } else if (isTaut) {
        if (isArmed) {
          ctx.strokeStyle = ratio > 0.9 ? '#FFB703' : '#F6C95E';
        } else {
          const readyLatch = isIncident && curLen <= g.maxLen[ei];
          ctx.strokeStyle = readyLatch ? '#80ED99' : '#E8D59E';
          ctx.setLineDash([10, 8]);
        }
      } else {
        ctx.strokeStyle = isIncident ? '#FFFFFF' : '#FAF5E8';
      }

      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo(cx, cy, pb.x, pb.y);
      ctx.stroke();
      ctx.restore();

      if (isTaut && !board.soaring) {
        const readyLatch = !isArmed && isIncident && curLen <= g.maxLen[ei];
        ctx.save();
        ctx.fillStyle = isArmed ? '#F7B829' : (readyLatch ? '#80ED99' : 'rgba(246, 201, 94, 0.68)');
        ctx.strokeStyle = '#2B1D0E';
        ctx.lineWidth = 1.6;
        for (const t of [0.22, 0.78]) {
          const bx = pa.x + dx * t;
          const by = pa.y + dy * t;
          ctx.beginPath();
          ctx.arc(bx, by, isArmed || readyLatch ? 5.4 : 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  if (!board.soaring && board.crossPoints.size > 0 && board.crossPoints.size <= 40) {
    ctx.save();
    const pulse = 0.84 + 0.16 * Math.sin(timeSec * 5.2);
    for (const pt of board.crossPoints.values()) {
      if (cb) {
        const r = 7.5 * pulse;
        ctx.fillStyle = '#1B1426';
        ctx.strokeStyle = '#FFB703';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - r);
        ctx.lineTo(pt.x + r, pt.y);
        ctx.lineTo(pt.x, pt.y + r);
        ctx.lineTo(pt.x - r, pt.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 82, 82, 0.34)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 9.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFE0B2';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawTouchAnchor() {
  if (!grab || !grab.isTouch || grab.maxTravel < 10 || board.soaring) return;
  const kp = board.pos[grab.node];
  const fp = grab.ptrLogical;
  const d = Math.hypot(kp.x - fp.x, kp.y - fp.y);
  if (d < 24) return;

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.42)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(fp.x, fp.y);
  ctx.lineTo(kp.x, kp.y);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(fp.x, fp.y, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSingleKite(idx, x, y, timeSec) {
  const pal = KITE_PALETTE[idx % KITE_PALETTE.length];
  const isGrabbed = grab && grab.node === idx;
  const isPinned = board.isPin[idx] === 1;
  const isTangled = board.nodeCrossed[idx] === 1;

  let shakeX = 0;
  let shakeY = 0;
  if (board.pegShake[idx] > 0) {
    shakeX = Math.sin(board.pegShake[idx] * 36) * 9 * board.pegShake[idx];
  } else if (isTangled && !isGrabbed && !board.soaring) {
    shakeX = Math.sin(timeSec * 15 + idx * 2.1) * 1.6;
    shakeY = Math.cos(timeSec * 13 + idx * 1.7) * 1.2;
  }

  let soarDx = 0;
  let soarDy = 0;
  let scale = isGrabbed ? 1.2 : 1.0;
  if (board.soaring) {
    const ease = board.soarAnim * board.soarAnim;
    const drift = ((idx % 5) - 2) * 55 + 110;
    soarDx = ease * drift;
    soarDy = -ease * (1450 + (idx % 4) * 160);
    scale = 1.0 + Math.min(0.25, board.soarAnim * 0.22);
  }

  const px = x + shakeX + soarDx;
  const py = y + shakeY + soarDy;
  const tilt = board.soaring
    ? 0.14 + Math.sin(timeSec * 4 + idx) * 0.06
    : (isPinned ? 0 : Math.sin(timeSec * 2.2 + idx * 1.1) * 0.085);

  const r = KITE_RADIUS * scale;

  ctx.save();
  ctx.translate(px, py);

  if (isPinned && !board.soaring) {
    ctx.fillStyle = 'rgba(20, 14, 8, 0.36)';
    ctx.beginPath();
    ctx.arc(0, r * 0.85 + 6, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(tilt);

  const tailLen = board.soaring ? r * 2.3 : r * 1.32;
  const tailWave = Math.sin(timeSec * (board.soaring ? 9 : 4.2) + idx * 0.9) * (board.soaring ? 14 : 7);
  ctx.strokeStyle = isTangled && !board.soaring ? 'rgba(255, 118, 108, 0.82)' : 'rgba(255, 246, 232, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, r * 0.76);
  ctx.quadraticCurveTo(-r * 0.32 + tailWave * 0.5, r * 0.76 + tailLen * 0.55, -r * 0.15 + tailWave, r * 0.76 + tailLen);
  ctx.moveTo(r * 0.18, r * 0.76);
  ctx.quadraticCurveTo(r * 0.32 + tailWave * 0.5, r * 0.76 + tailLen * 0.55, r * 0.15 + tailWave, r * 0.76 + tailLen);
  ctx.stroke();

  const shOff = isGrabbed ? 14 : 7;
  ctx.fillStyle = isGrabbed ? 'rgba(9, 16, 32, 0.32)' : 'rgba(9, 16, 32, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, -r + shOff);
  ctx.quadraticCurveTo(r * 0.96, -r * 0.2 + shOff, r * 0.76, r * 0.84 + shOff);
  ctx.quadraticCurveTo(0, r * 0.64 + shOff, -r * 0.76, r * 0.84 + shOff);
  ctx.quadraticCurveTo(-r * 0.96, -r * 0.2 + shOff, 0, -r + shOff);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.96, -r * 0.2, r * 0.76, r * 0.84);
  ctx.quadraticCurveTo(0, r * 0.64, -r * 0.76, r * 0.84);
  ctx.quadraticCurveTo(-r * 0.96, -r * 0.2, 0, -r);
  ctx.closePath();
  ctx.fillStyle = isPinned ? '#F2E5C6' : '#FFFDF7';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = isPinned ? '#8C6239' : pal.band;
  ctx.beginPath();
  ctx.moveTo(-r * 1.1, -r * 1.05);
  ctx.lineTo(r * 1.1, -r * 1.05);
  ctx.lineTo(r * 1.1, -r * 0.22);
  ctx.quadraticCurveTo(0, r * 0.04, -r * 1.1, -r * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(110, 84, 54, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r * 0.85);
  ctx.moveTo(-r * 0.85, -r * 0.15);
  ctx.quadraticCurveTo(0, -r * 0.34, r * 0.85, -r * 0.15);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.96, -r * 0.2, r * 0.76, r * 0.84);
  ctx.quadraticCurveTo(0, r * 0.64, -r * 0.76, r * 0.84);
  ctx.quadraticCurveTo(-r * 0.96, -r * 0.2, 0, -r);
  ctx.closePath();
  if (isGrabbed) {
    ctx.strokeStyle = '#FFE082';
    ctx.lineWidth = 3.4;
  } else if (isPinned) {
    ctx.strokeStyle = '#D4A359';
    ctx.lineWidth = 3.2;
  } else if (isTangled && !board.soaring) {
    ctx.strokeStyle = save.settings.colorblind ? '#FFB703' : '#FF5A5F';
    ctx.lineWidth = 2.6;
  } else {
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 2.2;
  }
  ctx.stroke();

  ctx.fillStyle = isPinned ? '#5C3D1E' : pal.band;
  ctx.beginPath();
  ctx.arc(0, r * 0.08, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFDF7';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (isPinned && !board.soaring) {
    ctx.fillStyle = '#3D2712';
    ctx.strokeStyle = '#F5C76B';
    ctx.lineWidth = 2;
    const bw = 15;
    const bh = 12;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, r * 0.42, bw, bh, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r * 0.42, 4.5, Math.PI, 0);
    ctx.stroke();
  }

  ctx.restore();
}

function drawShockwave() {
  if (board.shockwave <= 0 || board.shockwave >= 1) return;
  const cx = PLAY_RECT.x + PLAY_RECT.w * 0.5;
  const cy = PLAY_RECT.y + PLAY_RECT.h * 0.5;
  const r = board.shockwave * 820;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 234, 168, ${(1 - board.shockwave) * 0.65})`;
  ctx.lineWidth = 8 * (1 - board.shockwave) + 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function renderFrame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  const timeSec = nowMs * 0.001;

  if (board.soaring) {
    board.soarAnim = Math.min(1.25, board.soarAnim + dt * 0.88);
  }
  if (board.shockwave > 0 && board.shockwave < 1) {
    board.shockwave = Math.min(1, board.shockwave + dt * 1.9);
  }
  for (let i = 0; i < board.pegShake.length; i++) {
    if (board.pegShake[i] > 0) board.pegShake[i] = Math.max(0, board.pegShake[i] - dt * 2.6);
  }
  for (let i = 0; i < board.armFlash.length; i++) {
    if (board.armFlash[i] > 0) board.armFlash[i] = Math.max(0, board.armFlash[i] - dt * 2.2);
  }

  const gust = board.soaring ? Math.min(1, board.soarAnim * 1.4) : 0;
  sky.update(dt, gust);

  ctx.save();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const theme = themeForStage(board.mode, board.stageNum);
  sky.drawBackdrop(ctx, view.vw, view.vh, theme, timeSec, gust);

  ctx.translate(view.offsetX, view.offsetY);
  ctx.scale(view.scale, view.scale);

  const cx = PLAY_RECT.x + PLAY_RECT.w * 0.5;
  const cy = PLAY_RECT.y + PLAY_RECT.h * 0.5;
  ctx.translate(cx + cam.panX, cy + cam.panY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cx, -cy);

  drawShockwave();
  drawStrings(timeSec);
  drawTouchAnchor();

  if (board.graph) {
    const grabNode = grab ? grab.node : -1;
    for (let i = 0; i < board.graph.nodes; i++) {
      if (i === grabNode) continue;
      drawSingleKite(i, board.pos[i].x, board.pos[i].y, timeSec);
    }
    if (grabNode >= 0) {
      drawSingleKite(grabNode, board.pos[grabNode].x, board.pos[grabNode].y, timeSec);
    }
  }

  sky.drawSparks(ctx);
  ctx.restore();

  requestAnimationFrame(renderFrame);
}

function closeAllModals() {
  ui.modalStages.classList.remove('open');
  ui.modalSettings.classList.remove('open');
  ui.modalVictory.classList.remove('open');
}

function renderStagesModal() {
  const kst = kstDate();
  const ymd = formatYmd(kst.year, kst.month, kst.day);
  const dp = dailyParams(kst.year, kst.month, kst.day);
  const dailyRec = save.daily.records[ymd];
  ui.dailyPanelTitle.textContent = `오늘의 바람 · ${ymd}`;
  if (dailyRec) {
    ui.dailyPanelSub.textContent = `해결 완료 (${dailyRec.moves}수 · ★${dailyRec.stars}) · 연속 ${save.daily.streak}일`;
    ui.btnStartDaily.textContent = '다시 비행';
  } else {
    const nodes = dp.L * (dp.L - 1) / 2;
    ui.dailyPanelSub.textContent = `연 ${nodes}개 · 말뚝 ${dp.opts.pins} · 팽팽한 줄 ${dp.opts.taut}`;
    ui.btnStartDaily.textContent = '도전';
  }

  ui.stageGrid.innerHTML = '';
  for (let i = 1; i <= STAGES.length; i++) {
    const locked = i > save.unlockedStage;
    const rec = save.stages[String(i)];
    const stars = rec?.stars || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stage-tile'
      + (board.mode === 'stage' && board.stageNum === i ? ' current' : '')
      + (locked ? ' locked' : '');
    btn.innerHTML = `
      <span class="tile-era">${eraNameForStage(i)}</span>
      <span class="tile-num">${locked ? '🔒' : i}</span>
      <span class="tile-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
    `;
    btn.addEventListener('click', () => {
      if (locked) {
        showToast('이전 스테이지를 먼저 풀어 주세요', 1200);
        return;
      }
      loadStage(i);
    });
    ui.stageGrid.appendChild(btn);
  }

  refreshFreeWindControls();
}

function refreshFreeWindControls() {
  const L = save.freeWind.L;
  const caps = gimmickCaps(L);
  save.freeWind.pins = Math.min(save.freeWind.pins, caps.pins);
  save.freeWind.taut = Math.min(save.freeWind.taut, caps.taut);
  const nodes = L * (L - 1) / 2;
  const edges = L * (L - 2);
  ui.freeNodesDesc.textContent = `연 ${nodes}개 · 줄 ${edges}가닥 · 매듭 ~${FREE_CROSS[L]}`;
  ui.freeLVal.textContent = `L = ${L}`;
  ui.freePinVal.textContent = `${save.freeWind.pins} / ${caps.pins}`;
  ui.freeTautVal.textContent = `${save.freeWind.taut} / ${caps.taut}`;
}

function refreshSettingsModal() {
  const setToggle = (btn, on) => {
    btn.classList.toggle('on', on);
    btn.textContent = on ? '켜짐' : '꺼짐';
  };
  setToggle(ui.toggleSound, save.settings.sound);
  setToggle(ui.toggleHaptic, save.settings.haptic);
  setToggle(ui.toggleColorblind, save.settings.colorblind);
}

async function copyShareToClipboard() {
  const text = board.shareString;
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      showToast('기록을 클립보드에 복사했습니다');
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('기록을 클립보드에 복사했습니다');
    return true;
  } catch {
    showToast('복사를 지원하지 않는 환경입니다');
    return false;
  }
}

function bindUiEvents() {
  const openStages = () => {
    closeAllModals();
    renderStagesModal();
    ui.modalStages.classList.add('open');
  };
  ui.btnStageMenu.addEventListener('click', openStages);
  ui.btnStages.addEventListener('click', openStages);

  ui.btnDaily.addEventListener('click', () => {
    loadDaily();
  });

  ui.btnStartDaily.addEventListener('click', () => {
    loadDaily();
  });

  ui.btnSettings.addEventListener('click', () => {
    closeAllModals();
    refreshSettingsModal();
    ui.modalSettings.classList.add('open');
  });

  ui.btnZoomReset.addEventListener('click', () => {
    resetCamera();
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close)?.classList.remove('open');
    });
  });

  [ui.modalStages, ui.modalSettings, ui.modalVictory].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  });

  ui.freeLDec.addEventListener('click', () => {
    save.freeWind.L = Math.max(4, save.freeWind.L - 1);
    refreshFreeWindControls();
  });
  ui.freeLInc.addEventListener('click', () => {
    save.freeWind.L = Math.min(8, save.freeWind.L + 1);
    refreshFreeWindControls();
  });
  ui.freePinDec.addEventListener('click', () => {
    save.freeWind.pins = Math.max(0, save.freeWind.pins - 1);
    refreshFreeWindControls();
  });
  ui.freePinInc.addEventListener('click', () => {
    const caps = gimmickCaps(save.freeWind.L);
    save.freeWind.pins = Math.min(caps.pins, save.freeWind.pins + 1);
    refreshFreeWindControls();
  });
  ui.freeTautDec.addEventListener('click', () => {
    save.freeWind.taut = Math.max(0, save.freeWind.taut - 1);
    refreshFreeWindControls();
  });
  ui.freeTautInc.addEventListener('click', () => {
    const caps = gimmickCaps(save.freeWind.L);
    save.freeWind.taut = Math.min(caps.taut, save.freeWind.taut + 1);
    refreshFreeWindControls();
  });
  ui.btnStartFree.addEventListener('click', () => {
    loadFreeWind(save.freeWind.L, save.freeWind.pins, save.freeWind.taut);
  });

  ui.toggleSound.addEventListener('click', () => {
    save.settings.sound = !save.settings.sound;
    writeSave(save);
    if (save.settings.sound) sound.unlock();
    else sound.suspend();
    refreshSettingsModal();
  });

  ui.toggleHaptic.addEventListener('click', () => {
    save.settings.haptic = !save.settings.haptic;
    writeSave(save);
    if (save.settings.haptic) sound.haptic(14);
    refreshSettingsModal();
  });

  ui.toggleColorblind.addEventListener('click', () => {
    save.settings.colorblind = !save.settings.colorblind;
    writeSave(save);
    refreshSettingsModal();
  });

  ui.btnSettingsRestart.addEventListener('click', () => {
    restartCurrentBoard();
  });

  ui.btnCopyShare.addEventListener('click', () => {
    copyShareToClipboard();
  });

  ui.btnVictoryReplay.addEventListener('click', () => {
    restartCurrentBoard();
  });

  ui.btnVictoryNext.addEventListener('click', () => {
    if (board.mode === 'stage') {
      if (board.stageNum < STAGES.length) {
        loadStage(board.stageNum + 1);
      } else {
        loadDaily();
      }
    } else {
      loadFreeWind(save.freeWind.L, save.freeWind.pins, save.freeWind.taut);
    }
  });

  const clearUndoHold = () => {
    if (!undoHoldState) return;
    cancelAnimationFrame(undoHoldState.raf);
    undoHoldState = null;
    ui.undoHoldFill.style.width = '0%';
  };

  ui.btnUndo.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (!board.graph || board.won || board.soaring) return;
    sound.unlock();
    clearUndoHold();
    const startMs = performance.now();
    const state = {
      pointerId: e.pointerId,
      triggeredRestart: false,
      raf: 0,
    };
    const tick = (now) => {
      const elapsed = now - startMs;
      const pct = Math.min(1, elapsed / HOLD_RESTART_MS);
      ui.undoHoldFill.style.width = `${(pct * 100).toFixed(1)}%`;
      if (pct >= 1 && !state.triggeredRestart) {
        state.triggeredRestart = true;
        ui.undoHoldFill.style.width = '0%';
        restartCurrentBoard();
        return;
      }
      state.raf = requestAnimationFrame(tick);
    };
    state.raf = requestAnimationFrame(tick);
    undoHoldState = state;
  });

  const finishUndoPress = (cancelled = false) => {
    if (!undoHoldState) return;
    const wasRestart = undoHoldState.triggeredRestart;
    clearUndoHold();
    if (!cancelled && !wasRestart) {
      if (!undoMove() && board.moves === 0) {
        showToast('되돌릴 이동이 없습니다', 900);
      }
    }
  };

  ui.btnUndo.addEventListener('pointerup', () => finishUndoPress(false));
  ui.btnUndo.addEventListener('pointercancel', () => finishUndoPress(true));
  ui.btnUndo.addEventListener('pointerleave', () => finishUndoPress(true));

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllModals();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undoMove();
    }
  });
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
bindUiEvents();

const initialStage = Math.max(1, Math.min(STAGES.length, save.currentStage || 1));
loadStage(initialStage);
requestAnimationFrame(renderFrame);

window.__knotKite = {
  HIT_RADIUS,
  TOUCH_OFFSET_Y,
  getState() {
    const g = board.graph;
    return {
      mode: board.mode,
      stage: board.stageNum,
      totalStages: STAGES.length,
      unlockedStage: save.unlockedStage,
      ymd: board.ymd,
      seed: g ? g.seed : 0,
      hash: g ? g.hash : 0,
      L: g ? g.L : 0,
      nodes: g ? g.nodes : 0,
      edges: g ? g.edges.length : 0,
      crossings: board.crossings,
      startCrossings: g ? g.startCrossings : 0,
      moves: board.moves,
      par: g ? g.par : 0,
      undos: board.undos,
      pins: g ? g.pins.slice() : [],
      taut: g ? g.taut.slice() : [],
      armed: Array.from(board.armed),
      won: board.won,
      stars: board.starsEarned,
      streak: save.daily.streak,
      shareString: board.shareString,
      settings: { ...save.settings },
      playRect: g ? { ...g.playRect } : { ...PLAY_RECT },
      camera: { ...cam },
      viewport: { ...view },
    };
  },
  getBoard() {
    return {
      graph: board.graph,
      pos: board.pos.map((p) => ({ x: p.x, y: p.y })),
      armed: Array.from(board.armed),
    };
  },
  logicalToClient,
  clientToLogical,
  loadStage,
  loadDaily,
  loadFreeWind,
  undoMove,
  restartCurrentBoard,
  moveNodeTo(nodeIdx, lx, ly) {
    if (!board.graph || board.won || board.isPin[nodeIdx]) return false;
    const prevPosSnap = board.pos.map((p) => ({ x: p.x, y: p.y }));
    const prevArmedSnap = new Uint8Array(board.armed);
    const c = constrainPosition(nodeIdx, lx, ly, true);
    board.strained.fill(0);
    board.pos[nodeIdx] = { x: c.x, y: c.y };
    board.undoStack.push({ pos: prevPosSnap, armed: prevArmedSnap });
    board.moves += 1;
    armEligibleTautLines();
    recomputeCrossings(true);
    if (board.crossings === 0) triggerVictory();
    return true;
  },
  onBackPress() {
    const anyOpen = [ui.modalStages, ui.modalSettings, ui.modalVictory].some((m) => m.classList.contains('open'));
    if (anyOpen) {
      closeAllModals();
      return true;
    }
    return false;
  },
};
