import {
  SIZE,
  UNITS,
  DIRS as CORE_DIRS,
  createState,
  slide,
  slideDir,
  tick,
  bedPull,
  speedMultiplier,
  effAt,
  tileAt,
  voidCell,
  tickSeconds
} from './core.js';
import { CAST, STAGES, REACTIONS } from './stages.js';
import { NightAudio } from './audio.js';
import { SleepSfx } from './sfx.js';

const PROGRESS_KEY = 'sleepwalk_v2_progress_v1';
const VIBE_KEY = 'sleepwalk_v2_vibe_v1';
const LATENCY_KEY = 'sleepwalk_v2_latency_ms_v1';
const LATENCY_STEPS = [0, 100, 200];

const PORTRAITS = {
  vesper_sleep: './assets/vesper_sleep.webp',
  vesper_jolt: './assets/vesper_jolt.webp',
  vesper_snug: './assets/vesper_snug.webp',
  morr_smirk: './assets/morr_smirk.webp'
};

const SPRITE_PATHS = {
  parquet: './assets/tile_parquet.webp',
  bed: './assets/tile_canopy_bed.webp',
  fridge: './assets/tile_fridge.webp',
  hazard: './assets/tile_overtime_door.webp',
  pillar: './assets/tile_morr_pillar.webp',
  decor: './assets/tile_study_corner.webp',
  turn: './assets/tile_turn_rug.webp',
  flip: './assets/tile_flip_rug.webp',
  moon: './assets/tile_moon_switch.webp',
  dream: './assets/tile_dream_mirror.webp',
  vesper: './assets/vesper_chibi.webp',
  vesperJolt: './assets/vesper_chibi_jolt.webp',
  twinMorr: './assets/twin_morr_chibi.webp',
  earBell: './assets/ui_ear_bell.webp',
  portraitVesperSleep: PORTRAITS.vesper_sleep,
  portraitVesperJolt: PORTRAITS.vesper_jolt,
  portraitVesperSnug: PORTRAITS.vesper_snug,
  portraitMorrSmirk: PORTRAITS.morr_smirk,
  titleKeyart: './assets/title_keyart.webp'
};

export function createSleepwalkApp(opts = {}) {
  const onTickHook = typeof opts.onBeforeTick === 'function' ? opts.onBeforeTick : null;
  const isSimPaused = typeof opts.isSimulationPaused === 'function' ? opts.isSimulationPaused : null;
  const sprites = {};
  let gpuWarmedCount = 0;

  const canvas = document.getElementById('boardCanvas');
  const ctx = canvas.getContext('2d');
  const audio = new NightAudio();
  const sfx = new SleepSfx(audio);

  const ui = {
    titleScreen: document.getElementById('titleScreen'),
    titleSoundBtn: document.getElementById('titleSoundBtn'),
    titleVibeBtn: document.getElementById('titleVibeBtn'),
    startBtn: document.getElementById('startBtn'),
    clockChip: document.getElementById('clockChip'),
    earPill: document.getElementById('earPill'),
    earPillIcon: document.getElementById('earPillIcon'),
    earPillText: document.getElementById('earPillText'),
    snackPill: document.getElementById('snackPill'),
    alarmPill: document.getElementById('alarmPill'),
    soundBtn: document.getElementById('soundBtn'),
    vibeBtn: document.getElementById('vibeBtn'),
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
    pauseBtn: document.getElementById('pauseBtn'),
    speedBtn: document.getElementById('speedBtn'),
    roomTabs: Array.from(document.querySelectorAll('.room-tab')),
    pauseModal: document.getElementById('pauseModal'),
    resumePauseBtn: document.getElementById('resumePauseBtn'),
    latencyPauseBtn: document.getElementById('latencyPauseBtn'),
    restartPauseBtn: document.getElementById('restartPauseBtn'),
    titlePauseBtn: document.getElementById('titlePauseBtn'),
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
    slab: 22,
    tileSize: 72,
    dpr: Math.min(window.devicePixelRatio || 1, 3)
  };

  function readSavedProgress() {
    try {
      const raw = window.localStorage.getItem(PROGRESS_KEY);
      if (!raw) return { unlockedMaxRoom: 0 };
      const parsed = JSON.parse(raw);
      const u = Number(parsed && parsed.unlockedMaxRoom);
      if (Number.isInteger(u) && u >= 0 && u < STAGES.length) {
        return { unlockedMaxRoom: u };
      }
    } catch {}
    return { unlockedMaxRoom: 0 };
  }

  function writeSavedProgress(unlockedMaxRoom) {
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ unlockedMaxRoom }));
    } catch {}
  }

  function readSavedVibe() {
    try {
      const raw = window.localStorage.getItem(VIBE_KEY);
      if (raw === '0') return false;
    } catch {}
    return true;
  }

  function writeSavedVibe(flag) {
    try {
      window.localStorage.setItem(VIBE_KEY, flag ? '1' : '0');
    } catch {}
  }

  function readSavedLatencyMs() {
    try {
      const raw = Number(window.localStorage.getItem(LATENCY_KEY));
      if (LATENCY_STEPS.includes(raw)) return raw;
    } catch {}
    return 0;
  }

  function writeSavedLatencyMs(ms) {
    try {
      window.localStorage.setItem(LATENCY_KEY, String(ms));
    } catch {}
  }

  const initialProgress = readSavedProgress();

  const state = {
    screen: ui.titleScreen ? 'title' : 'playing',
    paused: false,
    latencyMs: readSavedLatencyMs(),
    runId: 0,
    roomIdx: 0,
    savedUnlockedMaxRoom: initialProgress.unlockedMaxRoom,
    qaUnlockAll: false,
    suppressProgressSave: false,
    vibeEnabled: readSavedVibe(),
    lastVibeLog: [],
    time: 0,
    tickSec: 1 / 3,
    tickAccum: 0,
    slidesThisTick: 0,
    alarmLeft: 45,
    fastForward: false,
    fastForwardHold: false,
    outcomeHandled: false,
    modalTimer: -1,
    rollupActive: false,
    rollupElapsed: 0,
    rollupDuration: 0.28,
    rollupTargetMoves: 0,
    earPulse: 0,
    trailTimer: 0,
    trailDots: [],
    core: null,
    prevWalkers: [],
    walkerFx: [],
    flipAnims: [],
    slideAnims: [],
    shockwaves: [],
    particles: [],
    floatTexts: [],
    flashRed: 0,
    flashGold: 0,
    boardKickX: 0,
    boardKickY: 0,
    boardShake: 0,
    pulseTimer: 0,
    dialogue: {
      speaker: 'morr',
      portrait: 'morr_smirk',
      mood: 'STEALTH',
      text: '',
      sub: ''
    }
  };

  const stars = Array.from({ length: 34 }, (_, i) => ({
    u: ((i * 73 + 19) % 100) / 100,
    v: ((i * 41 + 11) % 100) / 100,
    r: 0.8 + (i % 3) * 0.55,
    phase: i * 0.7
  }));

  function effectiveUnlockedMaxRoom() {
    return state.qaUnlockAll ? STAGES.length - 1 : state.savedUnlockedMaxRoom;
  }

  function isRoomUnlocked(idx) {
    return idx >= 0 && idx <= effectiveUnlockedMaxRoom();
  }

  function vibe(pattern) {
    if (!state.vibeEnabled) return false;
    const pat = Array.isArray(pattern) ? pattern : [pattern];
    state.lastVibeLog.push({ t: performance.now(), pattern: pat.slice() });
    if (state.lastVibeLog.length > 32) state.lastVibeLog.shift();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
        return true;
      } catch {}
    }
    return false;
  }

  function syncToggleButtons() {
    const soundOn = audio.enabled;
    const vibeOn = state.vibeEnabled;
    [ui.soundBtn, ui.titleSoundBtn].forEach(btn => {
      if (!btn) return;
      btn.classList.toggle('muted-off', !soundOn);
      btn.setAttribute('aria-pressed', soundOn ? 'false' : 'true');
    });
    [ui.vibeBtn, ui.titleVibeBtn].forEach(btn => {
      if (!btn) return;
      btn.classList.toggle('muted-off', !vibeOn);
      btn.setAttribute('aria-pressed', vibeOn ? 'false' : 'true');
    });
    if (ui.latencyPauseBtn) {
      const suffix = state.latencyMs === 200 ? ' (S23+)' : '';
      ui.latencyPauseBtn.textContent = `출력 지연 보정 · +${state.latencyMs}ms${suffix}`.replace('+0ms', '0ms');
    }
  }

  function warmSingleSpriteOnGpu(img) {
    if (!ctx || !img || !img.complete || img.naturalWidth <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.004;
    ctx.drawImage(img, 0, 0, 2, 2);
    ctx.restore();
    gpuWarmedCount += 1;
  }

  function preloadSprites() {
    const entries = Object.entries(SPRITE_PATHS);
    entries.forEach(([key, src]) => {
      const img = new Image();
      img.decoding = 'async';
      const finish = () => {
        warmSingleSpriteOnGpu(img);
        if (state.core && gpuWarmedCount >= entries.length) {
          render();
        }
      };
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {}).finally(finish);
        } else {
          finish();
        }
      };
      img.src = src;
      sprites[key] = img;
    });
  }

  function spriteReady(key) {
    const img = sprites[key];
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function getStage() {
    return STAGES[state.roomIdx];
  }

  function isFastForward() {
    return Boolean(state.fastForward || state.fastForwardHold);
  }

  function isLoudSlideCell(col, row) {
    if (!state.core || state.core.earCap <= 0) return false;
    return state.core.walkers.some(w => !w.asleep && Math.abs(w.col - col) + Math.abs(w.row - row) <= 1);
  }

  function setDialogue(speaker, portrait, mood, text, sub) {
    state.dialogue = { speaker, portrait, mood, text, sub: sub || '' };
    ui.cutinCard.dataset.speaker = speaker;
    const nextMainSrc = PORTRAITS[portrait] || PORTRAITS.morr_smirk;
    const nextSubSrc = speaker === 'morr' ? PORTRAITS.vesper_sleep : PORTRAITS.morr_smirk;
    if (ui.mainPortrait.getAttribute('src') !== nextMainSrc) {
      ui.mainPortrait.src = nextMainSrc;
    }
    if (ui.subPortrait.getAttribute('src') !== nextSubSrc) {
      ui.subPortrait.src = nextSubSrc;
    }
    ui.speakerName.textContent = CAST[speaker].name;
    ui.moodTag.textContent = mood;
    ui.mainLine.textContent = text;
    ui.subLine.textContent = sub || '';
    ui.cutinCard.classList.add('pulse');
    state.pulseTimer = 0.16;
  }

  function isModalOpen() {
    const resOpen = Boolean(ui.resultModal && !ui.resultModal.classList.contains('hidden'));
    const pauseOpen = Boolean(ui.pauseModal && !ui.pauseModal.classList.contains('hidden'));
    return resOpen || pauseOpen;
  }

  function isPausedNow() {
    return Boolean(state.paused || (isSimPaused && isSimPaused()));
  }

  function setPaused(flag) {
    state.paused = Boolean(flag);
    if (ui.pauseModal) {
      ui.pauseModal.classList.toggle('hidden', !state.paused);
    }
    if (state.paused) {
      state.fastForwardHold = false;
    }
    syncContinuousSfx();
  }

  function isAnyWalkerBedPull(c) {
    if (!c || c.mode !== 'playing' || state.screen !== 'playing') return false;
    return c.walkers.some(w => bedPull(c, w));
  }

  function syncContinuousSfx() {
    const c = state.core;
    const paused = isPausedNow();
    const activePlay = Boolean(!paused && state.screen === 'playing' && c && c.mode === 'playing' && !isModalOpen());
    sfx.setFast(activePlay && isFastForward());
    sfx.setBedPull(activePlay && isAnyWalkerBedPull(c));
  }

  function syncSpeedBtn() {
    if (ui.speedBtn) {
      const active = isFastForward();
      ui.speedBtn.classList.toggle('active', active);
      ui.speedBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    syncContinuousSfx();
  }

  function setFastForward(flag, playSfx = false) {
    const next = Boolean(flag);
    state.fastForward = next;
    if (!next) {
      state.fastForwardHold = false;
    }
    if (playSfx) {
      audio.unlock(() => {
        sfx.prep();
        syncContinuousSfx();
      });
    }
    syncSpeedBtn();
  }

  function computeAlarmLeft() {
    if (!state.core) return 0;
    const st = getStage();
    const fullSec = st && Number.isFinite(st.alarmSec)
      ? st.alarmSec
      : state.core.alarmTicks * state.tickSec;
    if (state.core.tick === 0 && (state.screen !== 'playing' || state.tickAccum <= 0)) {
      return fullSec;
    }
    const frac = state.screen === 'playing' && state.core.mode === 'playing'
      ? Math.min(0.999, state.tickAccum / state.tickSec)
      : 0;
    const totalTicks = Math.max(1, state.core.alarmTicks);
    const remTicks = Math.max(0, totalTicks - state.core.tick - frac);
    return fullSec * (remTicks / totalTicks);
  }

  function syncRoomTabs() {
    ui.roomTabs.forEach((btn, idx) => {
      const unlocked = isRoomUnlocked(idx);
      const num = String(idx + 1).padStart(2, '0');
      btn.classList.toggle('active', idx === state.roomIdx);
      btn.classList.toggle('locked', !unlocked);
      btn.disabled = !unlocked;
      btn.setAttribute('aria-disabled', unlocked ? 'false' : 'true');
      const wantLabel = unlocked ? num : `🔒${num}`;
      if (btn.textContent !== wantLabel) {
        btn.textContent = wantLabel;
      }
    });
  }

  function syncHud() {
    const st = getStage();
    const c = state.core;
    if (!c) return;
    state.alarmLeft = computeAlarmLeft();
    ui.clockChip.textContent = st.clock;
    ui.roomTitle.textContent = `${st.code} · ${st.title}`;
    ui.movesChip.textContent = `${c.moves} SWIPE`;
    ui.snackPill.textContent = c.snack ? '푸딩 ★1/1' : '푸딩 0/1';
    ui.snackPill.classList.toggle('collected', c.snack);
    ui.alarmPill.textContent = `${Math.max(0, state.alarmLeft).toFixed(1)}s`;
    ui.alarmPill.classList.toggle('urgent', state.alarmLeft <= 12);

    const hasDream = st.grid.some(t => t.kind === 'moon' || t.dream);
    const hasTwin = c.walkers.length > 1;
    if (c.earCap > 0) {
      ui.earPill.classList.remove('hidden');
      if (ui.earPillIcon) ui.earPillIcon.classList.remove('hidden');
      ui.earPillText.textContent = `잠귀 ${c.noise}/${c.earCap}`;
      const isDanger = c.noise >= c.earCap - 1;
      const isWarn = c.noise > 0 && !isDanger;
      ui.earPill.classList.toggle('warn', isWarn);
      ui.earPill.classList.toggle('danger', isDanger);
    } else if (hasTwin) {
      const slept = c.walkers.filter(w => w.asleep).length;
      ui.earPill.classList.remove('hidden');
      if (ui.earPillIcon) ui.earPillIcon.classList.add('hidden');
      ui.earPillText.textContent = `2인 ${slept}/${c.walkers.length}`;
      ui.earPill.classList.toggle('warn', slept > 0);
      ui.earPill.classList.remove('danger');
    } else if (hasDream) {
      ui.earPill.classList.remove('hidden');
      if (ui.earPillIcon) ui.earPillIcon.classList.add('hidden');
      ui.earPillText.textContent = c.phase ? '꿈 거울★' : '현실 위상';
      ui.earPill.classList.toggle('warn', c.phase === 1);
      ui.earPill.classList.remove('danger');
    } else {
      ui.earPill.classList.add('hidden');
      ui.earPill.classList.remove('warn', 'danger');
    }

    syncRoomTabs();
    syncSpeedBtn();
    syncToggleButtons();
  }

  function enterGameplay(playAudio = true) {
    if (state.screen === 'playing') return;
    state.screen = 'playing';
    state.tickAccum = 0;
    if (ui.titleScreen) {
      ui.titleScreen.classList.add('hidden');
    }
    if (playAudio) {
      audio.unlock(() => {
        sfx.prep();
        syncContinuousSfx();
      });
    }
    syncHud();
    render();
  }

  function loadRoom(index) {
    sfx.stopAll();
    state.paused = false;
    if (ui.pauseModal) {
      ui.pauseModal.classList.add('hidden');
    }
    state.runId += 1;
    state.roomIdx = ((index % STAGES.length) + STAGES.length) % STAGES.length;
    const st = getStage();
    state.core = createState(st);
    state.tickSec = tickSeconds(st.walkerSpeed);
    state.tickAccum = 0;
    state.slidesThisTick = 0;
    state.alarmLeft = st.alarmSec;
    state.fastForward = false;
    state.fastForwardHold = false;
    state.outcomeHandled = false;
    state.modalTimer = -1;
    state.rollupActive = false;
    state.rollupElapsed = 0;
    state.earPulse = 0;
    state.trailTimer = 0;
    state.trailDots = [];
    state.prevWalkers = state.core.walkers.map(w => ({ ...w }));
    state.walkerFx = state.core.walkers.map(() => ({
      joltTimer: 0,
      tiltX: 0,
      tiltY: 0,
      carryFrom: null
    }));
    state.flipAnims = [];
    state.slideAnims = [];
    state.shockwaves = [];
    state.particles = [];
    state.floatTexts = [];
    state.flashRed = 0;
    state.flashGold = 0;
    state.boardKickX = 0;
    state.boardKickY = 0;
    state.boardShake = 0;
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
      const maxByH = Math.floor((Math.max(296, rect.height - 6) - metrics.pad * 2 - metrics.slab) / 4);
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

  function startMovesRollup(targetMoves) {
    const target = Math.max(0, Math.floor(targetMoves));
    state.rollupTargetMoves = target;
    ui.statMoves.dataset.targetMoves = String(target);
    if (target <= 0) {
      state.rollupActive = false;
      ui.statMoves.textContent = '0';
      return;
    }
    state.rollupActive = true;
    state.rollupElapsed = 0;
    state.rollupDuration = 0.26;
    ui.statMoves.textContent = '0';
  }

  function revealResultModal() {
    sfx.stopAll();
    startMovesRollup(state.core ? state.core.moves : 0);
    ui.resultModal.classList.remove('hidden');
  }

  function scheduleModalReveal(delaySec) {
    state.modalTimer = delaySec;
  }

  function handleWin() {
    if (state.outcomeHandled) return;
    state.outcomeHandled = true;
    state.fastForwardHold = false;
    state.flashGold = 0.45;
    state.boardShake = 0.14;
    vibe([14, 26, 22]);

    if (!state.suppressProgressSave && !state.qaUnlockAll) {
      const nextUnlock = Math.min(STAGES.length - 1, state.roomIdx + 1);
      if (nextUnlock > state.savedUnlockedMaxRoom) {
        state.savedUnlockedMaxRoom = nextUnlock;
        writeSavedProgress(state.savedUnlockedMaxRoom);
      }
    }

    const w = state.core.walker;
    const pos = tileScreenPos(w.col, w.row);
    const cx = pos.x + metrics.tileSize * 0.5;
    const cy = pos.y + metrics.tileSize * 0.5;
    spawnBurst(cx, cy, '#ffc45c', 24);
    state.shockwaves.push({
      x: cx,
      y: cy,
      r: 12,
      maxR: metrics.tileSize * 1.6,
      life: 0.55,
      maxLife: 0.55,
      color: '#ffc45c'
    });

    const wLine = REACTIONS.win;
    setDialogue(wLine.speaker, wLine.portrait, wLine.mood, wLine.text, wLine.sub);

    const st = getStage();
    const c = state.core;
    const rank = c.moves <= st.par + 1 && c.snack ? 'S' : (c.moves <= st.par + 3 ? 'A' : 'B');
    sfx.winChime(rank === 'S');
    ui.resultModal.dataset.outcome = 'won';
    ui.resultBadge.textContent = `${st.code} CLEAR · 강제 퇴근 승인`;
    ui.resultPortrait.src = PORTRAITS.vesper_snug;
    ui.resultHeading.textContent = '황금 침대 착륙 성공!';
    ui.resultQuote.textContent = `"${wLine.text}"`;
    ui.resultSub.textContent = wLine.sub;
    ui.statMoves.textContent = '0';
    ui.statSnack.textContent = c.snack ? '★ 푸딩 확보' : '미확보';
    ui.statRank.textContent = rank;
    ui.retryModalBtn.textContent = '다시 하기';

    const nextIdx = (state.roomIdx + 1) % STAGES.length;
    if (isRoomUnlocked(nextIdx)) {
      ui.nextRoomBtn.classList.remove('hidden');
      ui.nextRoomBtn.textContent = state.roomIdx < STAGES.length - 1 ? '다음 밤 ▶' : 'ROOM 01 ▶';
    } else {
      ui.nextRoomBtn.classList.add('hidden');
    }

    syncHud();
    scheduleModalReveal(isFastForward() ? 0.16 : 0.32);
  }

  function handleFail(reason = 'hazard') {
    if (state.outcomeHandled) return;
    state.outcomeHandled = true;
    state.fastForwardHold = false;
    sfx.stopAll();
    syncSpeedBtn();
    state.flashRed = 0.62;
    state.boardShake = 0.22;
    vibe([22, 24, 22]);

    const st = getStage();
    const c = state.core;
    const w = c.walker;
    const pos = tileScreenPos(w.col, w.row);
    const cx = pos.x + metrics.tileSize * 0.5;
    const cy = pos.y + metrics.tileSize * 0.5;

    state.walkerFx.forEach(fx => {
      fx.joltTimer = 1.1;
    });

    if (reason === 'woke') {
      state.earPulse = 1.0;
      sfx.woke();
      const wk = REACTIONS.woke;
      setDialogue(wk.speaker, wk.portrait, wk.mood, wk.text, wk.sub);
      ui.subPortrait.src = PORTRAITS.morr_smirk;
      [0, 1, 2].forEach(ring => {
        state.shockwaves.push({
          x: cx,
          y: cy,
          r: 10 + ring * 8,
          maxR: metrics.tileSize * (1.25 + ring * 0.42),
          life: 0.45 + ring * 0.1,
          maxLife: 0.45 + ring * 0.1,
          color: ring % 2 === 0 ? '#ff3e7f' : '#ffc45c'
        });
      });
      spawnBurst(cx, cy, '#ff3e7f', 24);
      spawnFloatText(cx, pos.y + 10, '🔔 잠귀 각성!!', '#ff3e7f');

      ui.resultModal.dataset.outcome = 'failed';
      ui.resultBadge.textContent = `${st.code} WOKE UP · 잠귀 각성`;
      ui.resultPortrait.src = PORTRAITS.vesper_jolt;
      ui.resultHeading.textContent = '잠귀가 깨어났습니다!';
      ui.resultQuote.textContent = `"${wk.text}"`;
      ui.resultSub.textContent = wk.sub;
      ui.statMoves.textContent = '0';
      ui.statSnack.textContent = c.snack ? '★ 푸딩 확보' : '미확보';
      ui.statRank.textContent = '🔔';
      ui.retryModalBtn.textContent = '시간 되감기 ↻';
      ui.nextRoomBtn.classList.add('hidden');
    } else {
      sfx.failOvertime(reason);
      const hLine = REACTIONS.hazard;
      setDialogue(hLine.speaker, hLine.portrait, hLine.mood, hLine.text, hLine.sub);
      ui.subPortrait.src = PORTRAITS.vesper_jolt;
      spawnBurst(cx, cy, '#ff3e7f', 22);
      spawnFloatText(
        cx,
        pos.y + 12,
        reason === 'alarm' ? '기상 알람 폭주!' : '강제 출근 판정!',
        '#ff3e7f'
      );

      ui.resultModal.dataset.outcome = 'failed';
      ui.resultBadge.textContent = `${st.code} OVERTIME · 강제 출근 판정`;
      ui.resultPortrait.src = PORTRAITS.vesper_jolt;
      ui.resultHeading.textContent = reason === 'alarm' ? '기상 알람이 울렸습니다!' : '토요일 출근문 진입!';
      ui.resultQuote.textContent = `"${hLine.text}"`;
      ui.resultSub.textContent = hLine.sub;
      ui.statMoves.textContent = '0';
      ui.statSnack.textContent = c.snack ? '★ 푸딩 확보' : '미확보';
      ui.statRank.textContent = 'OT';
      ui.retryModalBtn.textContent = '시간 되감기 ↻';
      ui.nextRoomBtn.classList.add('hidden');
    }

    syncHud();
    scheduleModalReveal(0.16);
  }

  function executeSlide(col, row) {
    if (state.screen !== 'playing') return false;
    const c = state.core;
    if (!c || c.mode !== 'playing') return false;
    const dir = slideDir(c, col, row);
    if (!dir) return false;

    const movingTile = tileAt(c, col, row);
    const beforeWalkers = c.walkers.map(w => ({ col: w.col, row: w.row, teeter: w.teeter }));
    const res = slide(c, col, row);
    if (!res) return false;

    state.slidesThisTick += 1;
    const kickVec = CORE_DIRS[dir] || { dx: 0, dy: 0 };
    const kickAmp = res.loud || res.carried ? 3.2 : 1.8;
    state.boardKickX = kickVec.dx * kickAmp;
    state.boardKickY = kickVec.dy * kickAmp;
    if (res.loud) {
      state.boardShake = Math.max(state.boardShake, 0.12);
    }
    state.slideAnims = state.slideAnims.filter(a => a.tileId !== movingTile.id);
    state.slideAnims.push({
      tileId: movingTile.id,
      fromCol: col,
      fromRow: row,
      toCol: res.to.col,
      toRow: res.to.row,
      t: 0,
      dur: 0.16
    });

    const destPos = tileScreenPos(res.to.col, res.to.row);
    const cx = destPos.x + metrics.tileSize * 0.5;
    const cy = destPos.y + metrics.tileSize * 0.5;

    c.walkers.forEach((w, idx) => {
      const prev = beforeWalkers[idx];
      const fx = state.walkerFx[idx];
      if (prev.col === col && prev.row === row) {
        if (state.prevWalkers[idx]) {
          state.prevWalkers[idx].col = res.to.col;
          state.prevWalkers[idx].row = res.to.row;
        }
        fx.carryFrom = { col, row, t: 0, dur: 0.16 };
        fx.joltTimer = 0.78;
        fx.tiltX = (col - res.to.col) * 13;
        fx.tiltY = (row - res.to.row) * 9;
      } else if (prev.teeter > 0 && w.teeter === 0) {
        spawnFloatText(cx, cy - 18, '바닥 연결!', '#2dffb9');
      }
    });

    if (res.woke) {
      handleFail('woke');
      return true;
    }

    if (res.loud) {
      vibe([16, 22, 18]);
    } else {
      vibe(14);
    }

    const danger = c.earCap > 0 && c.noise >= c.earCap - 1;

    if (res.carried) {
      state.shockwaves.push({
        x: cx,
        y: cy,
        r: 10,
        maxR: metrics.tileSize * 0.98,
        life: 0.36,
        maxLife: 0.36,
        color: res.loud && danger ? '#ff3e7f' : '#ffc45c'
      });
      spawnBurst(cx, cy - 8, res.loud && danger ? '#ff3e7f' : '#39ecff', 16);
      if (res.loud) {
        state.earPulse = 0.75;
        spawnFloatText(cx, cy - 26, `🔔 잠귀 ${c.noise}/${c.earCap}!`, danger ? '#ff3e7f' : '#ffc45c');
      } else {
        spawnFloatText(cx, cy - 26, 'Zzz?! 차선 변경!', '#ffc45c');
      }
      const st = getStage();
      if (c.carries === 1 && st.firstCarryLine) {
        setDialogue(
          st.firstCarryLine.speaker,
          st.firstCarryLine.portrait,
          st.firstCarryLine.mood,
          st.firstCarryLine.text,
          st.firstCarryReply
        );
      } else if (res.loud && danger && REACTIONS.earWarn) {
        const ew = REACTIONS.earWarn;
        setDialogue(ew.speaker, ew.portrait, ew.mood, ew.text, ew.sub);
      }
    } else if (res.loud) {
      state.earPulse = 0.75;
      state.shockwaves.push({
        x: cx,
        y: cy,
        r: 10,
        maxR: metrics.tileSize * 0.9,
        life: 0.34,
        maxLife: 0.34,
        color: danger ? '#ff3e7f' : '#ffc45c'
      });
      spawnFloatText(cx, cy - 20, `🔔 소음 +1 (${c.noise}/${c.earCap})`, danger ? '#ff3e7f' : '#ffc45c');
      if (danger && REACTIONS.earWarn) {
        const ew = REACTIONS.earWarn;
        setDialogue(ew.speaker, ew.portrait, ew.mood, ew.text, ew.sub);
      }
    } else {
      state.shockwaves.push({
        x: cx,
        y: cy,
        r: 8,
        maxR: metrics.tileSize * 0.68,
        life: 0.24,
        maxLife: 0.24,
        color: '#39ecff'
      });
      if (movingTile.kind === 'bed') {
        spawnFloatText(cx, cy - 22, '침대 배달!', '#ffc45c');
      } else if (c.earCap > 0) {
        spawnFloatText(cx, cy - 18, '무음 이동', '#39ecff');
      }
    }

    if (!sfx.onSlide(res, c)) {
      audio.playSlide(res.carried);
    }

    syncHud();
    return true;
  }

  function advanceOneTick() {
    const c = state.core;
    if (!c || c.mode !== 'playing') return;
    if (onTickHook) {
      onTickHook();
      if (!state.core || state.core.mode !== 'playing') return;
    }
    const beforeCells = c.walkers.map(w => ({ col: w.col, row: w.row }));
    state.prevWalkers = c.walkers.map(w => ({ ...w }));
    const events = tick(c, isFastForward());
    state.slidesThisTick = 0;
    sfx.onEvents(events, c);

    const w0 = c.walker;
    const pos0 = tileScreenPos(w0.col, w0.row);
    const cx0 = pos0.x + metrics.tileSize * 0.5;
    const cy0 = pos0.y + metrics.tileSize * 0.5;

    events.forEach(ev => {
      if (ev === 'turn') {
        spawnFloatText(cx0, pos0.y + 16, '방향 전환!', '#39ecff');
      } else if (ev === 'flip') {
        spawnFloatText(cx0, pos0.y + 16, '반전 러그!', '#ff3e7f');
      } else if (ev === 'flip-reverse') {
        const prevCell = beforeCells[0];
        const raw = tileAt(c, prevCell.col, prevCell.row);
        if (raw) {
          state.flipAnims.push({ tileId: raw.id, t: 0, dur: 0.28 });
        }
        if (REACTIONS.flip) {
          const fl = REACTIONS.flip;
          setDialogue(fl.speaker, fl.portrait, fl.mood, fl.text, fl.sub);
        }
      } else if (ev === 'snack') {
        spawnBurst(cx0, pos0.y + metrics.tileSize * 0.4, '#ffc45c', 16);
        spawnFloatText(cx0, pos0.y + 10, 'SNACK ★ 푸딩!', '#ffc45c');
        const fLine = REACTIONS.fridge;
        setDialogue(fLine.speaker, fLine.portrait, fLine.mood, fLine.text, fLine.sub);
        syncHud();
      } else if (ev === 'phase') {
        state.shockwaves.push({
          x: cx0,
          y: cy0,
          r: 12,
          maxR: metrics.tileSize * 1.4,
          life: 0.42,
          maxLife: 0.42,
          color: '#39ecff'
        });
        spawnFloatText(cx0, pos0.y + 12, '꿈 거울 전환!', '#39ecff');
        if (REACTIONS.phase) {
          const ph = REACTIONS.phase;
          setDialogue(ph.speaker, ph.portrait, ph.mood, ph.text, ph.sub);
        }
        syncHud();
      } else if (ev === 'teeter') {
        const tLine = REACTIONS.teeter;
        setDialogue(tLine.speaker, tLine.portrait, tLine.mood, tLine.text, tLine.sub);
        spawnFloatText(cx0, pos0.y + 8, 'Zzz!! 허공!', '#ffc45c');
      } else if (ev === 'ear-calm') {
        spawnFloatText(cx0, pos0.y + 10, '잠귀 진정 -1', '#2dffb9');
        syncHud();
      } else if (ev === 'sleep') {
        spawnBurst(cx0, cy0, '#ffc45c', 14);
      }
    });

    if (c.mode === 'won') {
      handleWin();
    } else if (c.mode === 'failed') {
      handleFail(c.reason || 'hazard');
    } else {
      syncContinuousSfx();
    }
  }

  function advanceVisuals(dt) {
    state.time += dt;
    state.flashRed = Math.max(0, state.flashRed - dt * 1.4);
    state.flashGold = Math.max(0, state.flashGold - dt * 1.2);
    state.earPulse = Math.max(0, state.earPulse - dt * 1.5);
    state.boardShake = Math.max(0, state.boardShake - dt);
    const kickDecay = Math.pow(0.0004, dt);
    state.boardKickX *= kickDecay;
    state.boardKickY *= kickDecay;
    if (Math.abs(state.boardKickX) < 0.02) state.boardKickX = 0;
    if (Math.abs(state.boardKickY) < 0.02) state.boardKickY = 0;

    if (state.pulseTimer > 0) {
      state.pulseTimer -= dt;
      if (state.pulseTimer <= 0) {
        ui.cutinCard.classList.remove('pulse');
      }
    }

    if (state.modalTimer >= 0) {
      state.modalTimer -= dt;
      if (state.modalTimer <= 0) {
        state.modalTimer = -1;
        if (state.core && state.core.mode !== 'playing') {
          revealResultModal();
        }
      }
    }

    if (state.rollupActive) {
      state.rollupElapsed += dt;
      const k = Math.min(1, state.rollupElapsed / state.rollupDuration);
      const val = Math.round(state.rollupTargetMoves * (1 - Math.pow(1 - k, 2)));
      const str = String(val);
      if (ui.statMoves.textContent !== str) {
        ui.statMoves.textContent = str;
      }
      if (k >= 1) {
        state.rollupActive = false;
        ui.statMoves.textContent = String(state.rollupTargetMoves);
      }
    }

    state.walkerFx.forEach(fx => {
      if (fx.carryFrom) {
        fx.carryFrom.t += dt;
        if (fx.carryFrom.t >= fx.carryFrom.dur) {
          fx.carryFrom = null;
        }
      }
      fx.joltTimer = Math.max(0, fx.joltTimer - dt);
      fx.tiltX *= Math.pow(0.001, dt);
      fx.tiltY *= Math.pow(0.001, dt);
    });

    state.flipAnims = state.flipAnims.filter(a => {
      a.t += dt;
      return a.t < a.dur;
    });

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

    if (state.screen === 'playing' && state.core && state.core.mode === 'playing') {
      const mul = speedMultiplier(state.core, isFastForward());
      if (mul > 1.05) {
        state.trailTimer -= dt;
        if (state.trailTimer <= 0) {
          state.trailTimer = isFastForward() ? 0.045 : 0.075;
          const xy = getWalkerScreenXY(0);
          state.trailDots.push({
            x: xy.x,
            y: xy.y,
            life: 0.26,
            maxLife: 0.26,
            fast: isFastForward()
          });
        }
      }
    }
  }

  function stepSimulation(dt) {
    const prevTenths = Math.floor(state.alarmLeft * 10);
    advanceVisuals(dt);
    if (state.screen === 'playing' && state.core && state.core.mode === 'playing') {
      if (onTickHook && state.slidesThisTick === 0 && !isPausedNow()) {
        onTickHook();
      }
      if (!isPausedNow()) {
        state.tickAccum += dt;
        while (state.tickAccum >= state.tickSec && state.core.mode === 'playing' && !isPausedNow()) {
          state.tickAccum -= state.tickSec;
          advanceOneTick();
        }
      }
      state.alarmLeft = computeAlarmLeft();
      if (Math.floor(state.alarmLeft * 10) !== prevTenths) {
        syncHud();
      }
    }
    syncContinuousSfx();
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

  function getWalkerScreenXY(idx = 0) {
    const c = state.core;
    const curr = c.walkers[idx];
    const prev = state.prevWalkers[idx] || curr;
    const fx = state.walkerFx[idx] || { carryFrom: null };
    const s = metrics.tileSize;
    const latSec = state.latencyMs / 1000;
    const alpha = state.screen === 'playing' && c.mode === 'playing'
      ? Math.max(0, Math.min(1, (state.tickAccum + latSec * 0.25) / state.tickSec))
      : 1;

    let drawCol = curr.col;
    let drawRow = curr.row;
    let normP = curr.progress / UNITS;

    if (fx.carryFrom) {
      const k = Math.min(1, fx.carryFrom.t / fx.carryFrom.dur);
      const ease = 1 - Math.pow(1 - k, 3);
      drawCol = fx.carryFrom.col + (curr.col - fx.carryFrom.col) * ease;
      drawRow = fx.carryFrom.row + (curr.row - fx.carryFrom.row) * ease;
    } else if (prev.col === curr.col && prev.row === curr.row && prev.dir === curr.dir) {
      normP = (prev.progress + (curr.progress - prev.progress) * alpha) / UNITS;
    } else if (
      prev.dir === curr.dir &&
      prev.col + CORE_DIRS[curr.dir].dx === curr.col &&
      prev.row + CORE_DIRS[curr.dir].dy === curr.row
    ) {
      const interpU = prev.progress + (curr.progress + UNITS - prev.progress) * alpha;
      if (interpU < UNITS) {
        drawCol = prev.col;
        drawRow = prev.row;
        normP = interpU / UNITS;
      } else {
        drawCol = curr.col;
        drawRow = curr.row;
        normP = (interpU - UNITS) / UNITS;
      }
    }

    const tilePos = tileScreenPos(drawCol, drawRow);
    const d = CORE_DIRS[curr.dir];
    const offset = (normP - 0.5) * s * 0.74;
    const onMovable = slideDir(c, curr.col, curr.row) !== null;
    const bob = onMovable && !fx.carryFrom ? Math.sin(state.time * 5.2 + curr.col + curr.row) * 2.0 : 0;
    return {
      x: tilePos.x + s * 0.5 + d.dx * offset,
      y: tilePos.y + s * 0.48 + d.dy * offset + bob
    };
  }

  function drawVectorTurnArrow(c, cx, cy, dir, isFlip, flipProgress) {
    const angles = {
      right: 0,
      down: Math.PI * 0.5,
      left: Math.PI,
      up: -Math.PI * 0.5
    };
    c.save();
    c.translate(cx, cy);
    c.rotate((angles[dir] || 0) + flipProgress * Math.PI);

    if (isFlip) {
      c.strokeStyle = 'rgba(255, 196, 92, 0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 14, 0.35, Math.PI - 0.35);
      c.arc(0, 0, 14, Math.PI + 0.35, Math.PI * 2 - 0.35);
      c.stroke();
    }

    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = '#060919';
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(-10, 0);
    c.lineTo(8, 0);
    c.moveTo(2, -7);
    c.lineTo(10, 0);
    c.lineTo(2, 7);
    c.stroke();

    c.strokeStyle = isFlip ? '#ff3e7f' : '#39ecff';
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(-10, 0);
    c.lineTo(8, 0);
    c.moveTo(2, -7);
    c.lineTo(10, 0);
    c.lineTo(2, 7);
    c.stroke();

    if (isFlip) {
      c.fillStyle = '#ffc45c';
      c.beginPath();
      c.arc(-10, 0, 2.8, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function selectTileSpriteKey(eff, raw) {
    if (eff.kind === 'bed') return 'bed';
    if (eff.kind === 'fridge') return 'fridge';
    if (eff.kind === 'hazard') return 'hazard';
    if (eff.kind === 'pillar') return 'pillar';
    if (eff.kind === 'decor') return 'decor';
    if (eff.kind === 'turn') return 'turn';
    if (eff.kind === 'flip') return 'flip';
    if (eff.kind === 'moon') return 'moon';
    if (raw && raw.prop === 'bookshelf') return 'decor';
    return 'parquet';
  }

  function drawTileContent(c, raw, eff, tx, ty, ts, flipProgress) {
    const cx = tx + ts * 0.5;
    const cy = ty + ts * 0.5;

    c.save();
    chamferRect(c, tx, ty, ts, ts, 6);
    c.clip();

    if (spriteReady('parquet')) {
      c.drawImage(sprites.parquet, tx, ty, ts, ts);
    } else {
      c.fillStyle = '#0d142e';
      c.fillRect(tx, ty, ts, ts);
    }

    if (raw.prop === 'hero_rug' || raw.prop === 'rug' || raw.prop === 'carpet') {
      c.fillStyle = raw.prop === 'hero_rug'
        ? 'rgba(57, 236, 255, 0.22)'
        : (raw.prop === 'rug' ? 'rgba(255, 62, 127, 0.16)' : 'rgba(13, 20, 46, 0.36)');
      chamferRect(c, tx + 6, ty + 6, ts - 12, ts - 12, 4);
      c.fill();
    }

    const key = selectTileSpriteKey(eff, raw);
    if (key !== 'parquet' && spriteReady(key)) {
      const pad = eff.kind === 'bed' || eff.kind === 'hazard' ? 1 : 2;
      if (eff.kind === 'fridge' && raw.eaten) {
        c.globalAlpha = 0.62;
      }
      if (eff.kind === 'turn' || eff.kind === 'flip') {
        const rugAngles = { right: 0, down: Math.PI * 0.5, left: Math.PI, up: -Math.PI * 0.5 };
        const sz = ts - pad * 2;
        c.save();
        c.translate(cx, cy);
        c.rotate((rugAngles[eff.turnDir] || 0) + flipProgress * Math.PI);
        c.drawImage(sprites[key], -sz * 0.5, -sz * 0.5, sz, sz);
        c.restore();
      } else {
        c.drawImage(sprites[key], tx + pad, ty + pad, ts - pad * 2, ts - pad * 2);
      }
      c.globalAlpha = 1;
    }

    if (raw.dream && spriteReady('dream')) {
      c.globalAlpha = state.core.phase === 1
        ? 0.34 + Math.sin(state.time * 5) * 0.1
        : 0.16 + Math.sin(state.time * 3.2) * 0.06;
      c.drawImage(sprites.dream, tx + 2, ty + 2, ts - 4, ts - 4);
      c.globalAlpha = 1;
    }

    if (eff.kind === 'bed') {
      const glow = c.createRadialGradient(cx, cy, 4, cx, cy, ts * 0.52);
      glow.addColorStop(0, 'rgba(255, 196, 92, 0.28)');
      glow.addColorStop(1, 'rgba(255, 196, 92, 0)');
      c.fillStyle = glow;
      c.fillRect(tx, ty, ts, ts);
    } else if (eff.kind === 'hazard') {
      const pulse = 0.5 + Math.sin(state.time * 6.5) * 0.25;
      const rg = c.createRadialGradient(cx, cy, 3, cx, cy, ts * 0.5);
      rg.addColorStop(0, `rgba(255, 62, 127, ${0.32 * pulse})`);
      rg.addColorStop(1, 'rgba(255, 62, 127, 0)');
      c.fillStyle = rg;
      c.fillRect(tx, ty, ts, ts);
    } else if (eff.kind === 'fridge') {
      const badgeX = tx + 11;
      const badgeY = ty + 11;
      c.fillStyle = '#060919';
      c.beginPath();
      c.arc(badgeX, badgeY, 7.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = raw.eaten ? '#2dffb9' : '#ffc45c';
      c.lineWidth = 1.4;
      c.stroke();
      c.fillStyle = raw.eaten ? '#2dffb9' : '#ffc45c';
      c.font = '900 9px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(raw.eaten ? '✓' : '★', badgeX, badgeY + 0.5);
    } else if (eff.kind === 'turn' || eff.kind === 'flip') {
      drawVectorTurnArrow(c, cx, cy, eff.turnDir, eff.kind === 'flip', flipProgress);
    }

    c.restore();
  }

  function drawLoudTileBadge(c, tx, ty, ts, willWake) {
    const pulse = 0.55 + Math.sin(state.time * (willWake ? 11 : 6.5)) * 0.45;
    const bw = 28;
    const bh = 17;
    const bx = tx + ts - bw - 3;
    const by = ty + 3;

    c.save();
    chamferRect(c, bx, by, bw, bh, 4);
    c.fillStyle = willWake ? 'rgba(255, 62, 127, 0.92)' : 'rgba(13, 20, 46, 0.94)';
    c.fill();
    c.strokeStyle = willWake
      ? `rgba(243, 247, 255, ${0.7 + pulse * 0.3})`
      : `rgba(255, 196, 92, ${0.65 + pulse * 0.35})`;
    c.lineWidth = 1.4;
    c.stroke();

    if (spriteReady('earBell')) {
      c.drawImage(sprites.earBell, bx + 2, by + 1.5, 14, 14);
    } else {
      c.fillStyle = willWake ? '#f3f7ff' : '#ffc45c';
      c.beginPath();
      c.arc(bx + 8, by + 8.5, 4.5, 0, Math.PI * 2);
      c.fill();
    }

    const pipX = bx + 21;
    const pipY = by + 8.5;
    if (willWake) {
      c.fillStyle = '#f3f7ff';
      c.fillRect(pipX - 1.2, pipY - 4.8, 2.4, 6);
      c.beginPath();
      c.arc(pipX, pipY + 3.6, 1.4, 0, Math.PI * 2);
      c.fill();
    } else {
      c.strokeStyle = '#ffc45c';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(pipX - 3.2, pipY);
      c.lineTo(pipX + 3.2, pipY);
      c.moveTo(pipX, pipY - 3.2);
      c.lineTo(pipX, pipY + 3.2);
      c.stroke();
    }
    c.restore();
  }

  function drawSlideChevron(c, dir, x, y, s, toneMode) {
    const pulse = 0.65 + Math.sin(state.time * (toneMode === 'danger' ? 11 : 7)) * 0.35;
    c.save();
    let fill = `rgba(57, 236, 255, ${0.68 + pulse * 0.3})`;
    if (toneMode === 'danger') {
      fill = `rgba(255, 62, 127, ${0.8 + pulse * 0.2})`;
    } else if (toneMode === 'loud') {
      fill = `rgba(255, 196, 92, ${0.8 + pulse * 0.2})`;
    }
    const shift = Math.sin(state.time * 8) * 2.4;
    let ax = x + s * 0.5;
    let ay = y + s * 0.5;
    let rot = 0;
    if (dir === 'right') {
      ax = x + s - 8 + shift;
      rot = 0;
    } else if (dir === 'left') {
      ax = x + 8 - shift;
      rot = Math.PI;
    } else if (dir === 'down') {
      ay = y + s - 8 + shift;
      rot = Math.PI * 0.5;
    } else {
      ay = y + 8 - shift;
      rot = -Math.PI * 0.5;
    }

    c.translate(ax, ay);
    c.rotate(rot);
    c.beginPath();
    c.moveTo(-4.5, -5.5);
    c.lineTo(5, 0);
    c.lineTo(-4.5, 5.5);
    c.closePath();
    c.fillStyle = '#060919';
    c.strokeStyle = '#060919';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }

  function drawEarPerimeterOverlay(c) {
    const core = state.core;
    if (!core || core.earCap <= 0 || core.mode !== 'playing') return;
    const s = metrics.tileSize;
    const danger = core.noise >= core.earCap - 1;
    const baseRgb = danger ? '255, 62, 127' : '255, 196, 92';
    const wave = 0.45 + Math.sin(state.time * (danger ? 9 : 4.8)) * 0.25;

    core.walkers.forEach((w, idx) => {
      if (w.asleep) return;
      const wxy = getWalkerScreenXY(idx);
      c.save();
      c.strokeStyle = `rgba(${baseRgb}, ${0.24 + wave * 0.22})`;
      c.lineWidth = 1.4;
      c.setLineDash([4, 4]);
      c.lineDashOffset = -state.time * 18;
      c.beginPath();
      c.arc(wxy.x, wxy.y, s * 0.88, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      for (let r = 0; r < SIZE; r++) {
        for (let col = 0; col < SIZE; col++) {
          if (Math.abs(w.col - col) + Math.abs(w.row - r) > 1) continue;
          const t = tileAt(core, col, r);
          if (!t || t.kind === 'void') continue;
          const p = tileScreenPos(col, r);
          c.save();
          c.strokeStyle = `rgba(${baseRgb}, ${0.18 + wave * 0.16})`;
          c.lineWidth = 1.2;
          c.strokeRect(p.x + 3.5, p.y + 3.5, s - 7, s - 7);
          c.restore();
        }
      }
    });
  }

  function drawCanvasEarMeter(c, cssW) {
    const core = state.core;
    if (!core || core.earCap <= 0) return;

    const danger = core.noise >= core.earCap - 1;
    const woke = core.reason === 'woke';
    const pulse = danger || woke ? Math.sin(state.time * 10) * 0.5 + 0.5 : 0;
    const slabY = metrics.pad + metrics.tileSize * 4 + 2;
    const pillW = 46 + core.earCap * 18;
    const pillH = 17;
    const pillX = Math.round((cssW - pillW) * 0.5);

    c.save();
    chamferRect(c, pillX, slabY, pillW, pillH, 5);
    if (woke || danger) {
      c.fillStyle = `rgba(255, 62, 127, ${0.42 + pulse * 0.32})`;
      c.strokeStyle = '#ff3e7f';
    } else if (core.noise > 0) {
      c.fillStyle = 'rgba(255, 196, 92, 0.24)';
      c.strokeStyle = '#ffc45c';
    } else {
      c.fillStyle = 'rgba(13, 20, 46, 0.94)';
      c.strokeStyle = 'rgba(57, 236, 255, 0.55)';
    }
    c.lineWidth = 1.4;
    c.fill();
    c.stroke();

    if (spriteReady('earBell')) {
      const shake = (danger || woke) ? Math.sin(state.time * 28) * 1.4 : 0;
      c.drawImage(sprites.earBell, pillX + 6 + shake, slabY + 1, 15, 15);
    }

    for (let i = 0; i < core.earCap; i++) {
      const cx = pillX + 32 + i * 17;
      const cy = slabY + pillH * 0.5;
      const active = i < core.noise;
      const lastPip = i === core.earCap - 1;

      c.beginPath();
      c.arc(cx, cy, active ? 5.2 : 4.6, 0, Math.PI * 2);
      if (active) {
        c.fillStyle = (danger || woke || lastPip) ? '#ff3e7f' : '#ffc45c';
        c.fill();
        c.strokeStyle = '#f3f7ff';
        c.lineWidth = 1.4;
        c.stroke();
      } else {
        c.fillStyle = '#060919';
        c.fill();
        c.strokeStyle = danger ? 'rgba(255, 62, 127, 0.85)' : 'rgba(155, 176, 217, 0.65)';
        c.lineWidth = 1.4;
        c.stroke();
      }
    }
    c.restore();
  }

  function drawWalkerPathPreview(c, w, wx, wy) {
    if (w.asleep) return;
    const d = CORE_DIRS[w.dir];
    const s = metrics.tileSize;
    const nextC = w.col + d.dx;
    const nextR = w.row + d.dy;
    let color = 'rgba(57, 236, 255, 0.72)';
    const nt = effAt(state.core, nextC, nextR);
    if (nt) {
      if (nt.kind === 'hazard' || nt.kind === 'void') color = 'rgba(255, 62, 127, 0.88)';
      else if (nt.kind === 'bed' || nt.kind === 'fridge') color = 'rgba(255, 196, 92, 0.92)';
    }

    c.save();
    c.strokeStyle = color;
    c.lineWidth = 2.4;
    c.setLineDash([4, 4]);
    c.lineDashOffset = -state.time * 26;
    c.beginPath();
    c.moveTo(wx, wy + 10);
    c.lineTo(wx + d.dx * s * 0.58, wy + 10 + d.dy * s * 0.58);
    c.stroke();
    c.restore();
  }

  function drawSprintTrail(c, pos) {
    const fast = isFastForward();
    const pull = bedPull(state.core);
    if (state.trailDots.length > 0) {
      c.save();
      state.trailDots.forEach(td => {
        const k = Math.max(0, td.life / td.maxLife);
        c.fillStyle = td.fast ? `rgba(255, 196, 92, ${k * 0.34})` : `rgba(255, 196, 92, ${k * 0.24})`;
        c.beginPath();
        c.arc(td.x, td.y - 4, 8 * k + 3, 0, Math.PI * 2);
        c.fill();
      });
      c.restore();
    }
    if (!fast && !pull) return;
    const d = CORE_DIRS[state.core.walker.dir];
    const px = -d.dy;
    const py = d.dx;
    c.save();
    c.strokeStyle = fast ? 'rgba(255, 196, 92, 0.82)' : 'rgba(255, 196, 92, 0.58)';
    c.lineWidth = fast ? 2 : 1.5;
    c.lineCap = 'round';
    [-9, 0, 9].forEach((lat, idx) => {
      const wave = ((state.time * 24 + idx * 0.37) % 1) * 8;
      const sx = pos.x - d.dx * (10 + wave) + px * lat;
      const sy = pos.y - 4 - d.dy * (10 + wave) + py * lat;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - d.dx * (fast ? 15 : 9), sy - d.dy * (fast ? 15 : 9));
      c.stroke();
    });
    c.restore();
  }

  function drawWalkers(c) {
    const fast = isFastForward();
    const s = metrics.tileSize;

    state.core.walkers.forEach((w, idx) => {
      const pos = getWalkerScreenXY(idx);
      const fx = state.walkerFx[idx] || { joltTimer: 0, tiltX: 0 };
      if (idx === 0) {
        drawSprintTrail(c, pos);
      }
      drawWalkerPathPreview(c, w, pos.x, pos.y);

      const stepPhase = state.time * (fast ? 16 : 7.5) + idx * 1.7;
      const walkBob = w.asleep ? 0 : Math.abs(Math.sin(stepPhase)) * (fast ? 3.0 : 2.3);
      const teeterShake = w.teeter > 0 ? Math.sin(state.time * 34) * 3.2 : 0;
      const isJolted = fx.joltTimer > 0 || w.teeter > 0 || state.core.mode === 'failed';

      c.save();
      c.translate(pos.x + teeterShake, pos.y);

      const aura = c.createRadialGradient(0, -4, 4, 0, -4, s * 0.42);
      if (state.core.reason === 'woke') {
        aura.addColorStop(0, 'rgba(255, 62, 127, 0.56)');
      } else if (isJolted) {
        aura.addColorStop(0, 'rgba(255, 196, 92, 0.46)');
      } else {
        aura.addColorStop(0, idx === 0 ? 'rgba(57, 236, 255, 0.34)' : 'rgba(255, 196, 92, 0.34)');
      }
      aura.addColorStop(1, 'rgba(57, 236, 255, 0)');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(0, -4, s * 0.42, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = 'rgba(6, 9, 25, 0.72)';
      c.beginPath();
      c.ellipse(0, 15, s * 0.2, s * 0.085, 0, 0, Math.PI * 2);
      c.fill();

      c.rotate((fx.tiltX * Math.PI) / 180);
      c.translate(0, -walkBob);

      const spriteKey = idx > 0 ? 'twinMorr' : (isJolted ? 'vesperJolt' : 'vesper');
      const spSize = Math.round(s * 0.84);
      if (spriteReady(spriteKey)) {
        c.save();
        if (w.dir === 'left') {
          c.scale(-1, 1);
        }
        c.drawImage(sprites[spriteKey], -spSize * 0.5, -spSize * 0.62, spSize, spSize);
        c.restore();
      } else {
        c.fillStyle = idx > 0 ? '#ffc45c' : '#39ecff';
        c.beginPath();
        c.arc(0, -8, 14, 0, Math.PI * 2);
        c.fill();
      }

      if (!isJolted) {
        const bubR = 2.5 + Math.sin(state.time * 3.8 + idx) * 0.9;
        c.fillStyle = 'rgba(243, 247, 255, 0.82)';
        c.beginPath();
        c.arc(10, -14, bubR, 0, Math.PI * 2);
        c.fill();
      } else if (state.core.reason === 'woke') {
        c.fillStyle = '#ff3e7f';
        c.fillRect(-2, -spSize * 0.68, 4, 9);
        c.beginPath();
        c.arc(0, -spSize * 0.68 + 13, 2.2, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();
    });
  }

  function drawFirstSwipeGuide(c) {
    if (state.roomIdx !== 0 || !state.core || state.core.moves > 0 || state.core.mode !== 'playing') return;
    const s = metrics.tileSize;
    const from = tileScreenPos(0, 2);
    const to = tileScreenPos(0, 3);
    const t = (state.time * 1.2) % 1;
    const gx = from.x + s * 0.5;
    const gy = from.y + s * 0.44 + (to.y - from.y) * 0.92 * t;

    c.save();
    c.strokeStyle = 'rgba(6, 9, 25, 0.88)';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(gx, from.y + s * 0.44);
    c.lineTo(gx, to.y + s * 0.52);
    c.stroke();

    c.strokeStyle = 'rgba(255, 196, 92, 0.95)';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(gx, from.y + s * 0.44);
    c.lineTo(gx, to.y + s * 0.52);
    c.stroke();

    const ay = to.y + s * 0.56;
    c.fillStyle = '#ffc45c';
    c.strokeStyle = '#060919';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(gx - 9, ay - 9);
    c.lineTo(gx + 9, ay - 9);
    c.lineTo(gx, ay + 3);
    c.closePath();
    c.stroke();
    c.fill();

    c.fillStyle = `rgba(255, 196, 92, ${1 - t * 0.55})`;
    c.beginPath();
    c.arc(gx, gy, 7.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function render() {
    if (!state.core) return;
    const dpr = metrics.dpr;
    const s = metrics.tileSize;
    const cssW = s * 4 + metrics.pad * 2;
    const cssH = s * 4 + metrics.pad * 2 + metrics.slab;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);
    const shakeAmp = state.boardShake > 0 ? state.boardShake * 11 : 0;
    const jx = state.boardKickX + (shakeAmp > 0 ? Math.sin(state.time * 68) * shakeAmp : 0);
    const jy = state.boardKickY + (shakeAmp > 0 ? Math.cos(state.time * 54) * shakeAmp * 0.7 : 0);
    if (jx !== 0 || jy !== 0) {
      ctx.translate(jx, jy);
    }

    chamferRect(ctx, 0, 0, cssW, cssH - 1, 10);
    ctx.fillStyle = '#060919';
    ctx.fill();
    ctx.strokeStyle = state.core.phase === 1 ? 'rgba(255, 196, 92, 0.62)' : 'rgba(57, 236, 255, 0.44)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    stars.forEach(st => {
      const alpha = 0.35 + Math.sin(state.time * 2.6 + st.phase) * 0.3;
      ctx.fillStyle = `rgba(243, 247, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(metrics.pad + st.u * s * 4, metrics.pad + st.v * s * 4, st.r, 0, Math.PI * 2);
      ctx.fill();
    });

    const animMap = new Map();
    state.slideAnims.forEach(a => animMap.set(a.tileId, a));

    const flipMap = new Map();
    state.flipAnims.forEach(a => flipMap.set(a.tileId, Math.min(1, a.t / a.dur)));

    for (let r = 0; r < SIZE; r++) {
      for (let col = 0; col < SIZE; col++) {
        const raw = tileAt(state.core, col, r);
        const eff = effAt(state.core, col, r);
        if (!raw || raw.kind === 'void') {
          const vp = tileScreenPos(col, r);
          ctx.strokeStyle = 'rgba(57, 236, 255, 0.22)';
          ctx.lineWidth = 1.1;
          ctx.strokeRect(vp.x + 3, vp.y + 3, s - 6, s - 6);
          continue;
        }

        let drawCol = col;
        let drawRow = r;
        const anim = animMap.get(raw.id);
        if (anim) {
          const k = Math.min(1, anim.t / anim.dur);
          const ease = 1 - Math.pow(1 - k, 3);
          drawCol = anim.fromCol + (anim.toCol - anim.fromCol) * ease;
          drawRow = anim.fromRow + (anim.toRow - anim.fromRow) * ease;
        }

        const dir = slideDir(state.core, col, r);
        const loud = dir ? isLoudSlideCell(col, r) : false;
        const willWake = loud && state.core.noise + 1 >= state.core.earCap;
        const bob = dir && !anim ? Math.sin(state.time * 5.2 + col + r) * 1.8 : 0;
        const pos = tileScreenPos(drawCol, drawRow);
        const tx = pos.x + 1.5;
        const ty = pos.y + 1.5 + bob;
        const ts = s - 3;

        chamferRect(ctx, tx, ty + 6, ts, ts, 6);
        ctx.fillStyle = eff.kind === 'hazard'
          ? 'rgba(255, 62, 127, 0.24)'
          : (eff.kind === 'bed' ? 'rgba(255, 196, 92, 0.24)' : '#0d142e');
        ctx.fill();

        const flipProg = flipMap.has(raw.id) ? (1 - flipMap.get(raw.id)) : 0;
        drawTileContent(ctx, raw, eff, tx, ty, ts, flipProg);

        chamferRect(ctx, tx, ty, ts, ts, 6);
        if (dir) {
          if (willWake) {
            ctx.strokeStyle = '#ff3e7f';
            ctx.lineWidth = 2.6;
          } else if (loud) {
            ctx.strokeStyle = '#ffc45c';
            ctx.lineWidth = 2.3;
          } else {
            ctx.strokeStyle = '#39ecff';
            ctx.lineWidth = 2.0;
          }
          ctx.stroke();
        } else {
          ctx.strokeStyle = eff.locked ? 'rgba(155, 176, 217, 0.24)' : 'rgba(155, 176, 217, 0.34)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        if (eff.locked || eff.kind === 'pillar') {
          ctx.fillStyle = 'rgba(243, 247, 255, 0.58)';
          ctx.beginPath();
          ctx.arc(tx + 5.5, ty + 5.5, 1.8, 0, Math.PI * 2);
          ctx.arc(tx + ts - 5.5, ty + 5.5, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        if (dir && loud) {
          drawLoudTileBadge(ctx, tx, ty, ts, willWake);
        }

        if (dir) {
          const toneMode = willWake ? 'danger' : (loud ? 'loud' : 'silent');
          drawSlideChevron(ctx, dir, tx, ty, ts, toneMode);
        }
      }
    }

    drawEarPerimeterOverlay(ctx);
    drawFirstSwipeGuide(ctx);
    drawWalkers(ctx);
    drawCanvasEarMeter(ctx, cssW);

    const beam = ctx.createLinearGradient(cssW * 0.85, 0, cssW * 0.15, cssH);
    beam.addColorStop(0, 'rgba(57, 236, 255, 0.09)');
    beam.addColorStop(0.5, 'rgba(57, 236, 255, 0.02)');
    beam.addColorStop(1, 'rgba(255, 196, 92, 0.04)');
    ctx.fillStyle = beam;
    ctx.fillRect(4, 4, cssW - 8, s * 4);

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
      ctx.fillStyle = '#060919';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.globalAlpha = 1;
    });

    if (state.flashRed > 0) {
      ctx.fillStyle = `rgba(255, 62, 127, ${state.flashRed * 0.36})`;
      ctx.fillRect(0, 0, cssW, cssH);
    }
    if (state.flashGold > 0) {
      ctx.fillStyle = `rgba(255, 196, 92, ${state.flashGold * 0.34})`;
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
    audio.unlock(() => {
      sfx.prep();
      syncContinuousSfx();
    });
    if (state.screen !== 'playing') return;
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
    const dir = slideDir(state.core, pointerDown.col, pointerDown.row);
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
    if (!el) return;
    let lastTriggerAt = -1000;
    const invoke = () => {
      const now = performance.now();
      if (now - lastTriggerAt < 260) return;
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
    let activePointerId = null;
    let lastReleaseAt = -1000;

    const startHold = () => {
      if (state.screen !== 'playing' || !state.core || state.core.mode !== 'playing') return;
      audio.unlock(() => {
        sfx.prep();
        syncContinuousSfx();
      });
      vibe(10);
      pressAt = performance.now();
      if (!state.fastForward) {
        state.fastForwardHold = true;
        syncSpeedBtn();
      }
    };

    const cancelHold = () => {
      activeTouch = false;
      activePointerId = null;
      pressAt = 0;
      if (state.fastForwardHold) {
        state.fastForwardHold = false;
        syncSpeedBtn();
      }
    };

    const finishPress = () => {
      const now = performance.now();
      if (now - lastReleaseAt < 260) return;
      lastReleaseAt = now;
      const heldMs = pressAt > 0 ? now - pressAt : 0;
      pressAt = 0;
      activePointerId = null;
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
      cancelHold();
    });

    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || activeTouch) return;
      activePointerId = e.pointerId;
      startHold();
    });

    el.addEventListener('pointerup', e => {
      if (e.pointerType === 'touch') {
        finishPress();
      }
    });

    el.addEventListener('pointercancel', () => {
      cancelHold();
    });

    window.addEventListener('pointerup', e => {
      if (activePointerId !== null && e.pointerId === activePointerId && e.target !== el) {
        finishPress();
      }
    });

    window.addEventListener('blur', () => {
      cancelHold();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelHold();
        sfx.stopAll();
      }
    });

    el.addEventListener('click', () => {
      finishPress();
    });
  }

  function isSoundToggleTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(target.closest('#soundBtn, #titleSoundBtn'));
  }

  window.addEventListener('pointerdown', e => {
    if (isSoundToggleTarget(e.target)) return;
    audio.unlock(() => {
      sfx.prep();
      syncContinuousSfx();
    });
  }, { passive: true });

  window.addEventListener('touchstart', e => {
    if (isSoundToggleTarget(e.target)) return;
    audio.unlock(() => {
      sfx.prep();
      syncContinuousSfx();
    });
  }, { passive: true });

  function handleSoundToggle() {
    const on = audio.toggle();
    sfx.syncMute();
    if (on) {
      audio.unlock(() => {
        sfx.prep();
        sfx.uiTap();
        syncContinuousSfx();
      });
    }
    vibe(10);
    syncToggleButtons();
  }

  function handleVibeToggle() {
    state.vibeEnabled = !state.vibeEnabled;
    writeSavedVibe(state.vibeEnabled);
    audio.unlock(() => {
      sfx.prep();
      sfx.uiTap();
      syncContinuousSfx();
    });
    if (state.vibeEnabled) {
      vibe(12);
    }
    syncToggleButtons();
  }

  bindAction(ui.startBtn, () => {
    vibe(14);
    enterGameplay(true);
  });

  bindAction(ui.soundBtn, handleSoundToggle);
  bindAction(ui.titleSoundBtn, handleSoundToggle);
  bindAction(ui.vibeBtn, handleVibeToggle);
  bindAction(ui.titleVibeBtn, handleVibeToggle);

  bindSpeedButton(ui.speedBtn);

  bindAction(ui.resetBtn, () => {
    audio.unlock(() => {
      sfx.prep();
      sfx.rewind();
    });
    vibe(12);
    loadRoom(state.roomIdx);
  });

  ui.roomTabs.forEach(btn => {
    bindAction(btn, () => {
      const idx = Number(btn.dataset.room) || 0;
      if (!isRoomUnlocked(idx)) return;
      audio.unlock(() => {
        sfx.prep();
        sfx.uiTap();
      });
      vibe(10);
      loadRoom(idx);
    });
  });

  bindAction(ui.retryModalBtn, () => {
    audio.unlock(() => {
      sfx.prep();
      sfx.rewind();
    });
    vibe(12);
    loadRoom(state.roomIdx);
  });

  bindAction(ui.nextRoomBtn, () => {
    const nextIdx = (state.roomIdx + 1) % STAGES.length;
    if (!isRoomUnlocked(nextIdx)) return;
    audio.unlock(() => {
      sfx.prep();
      sfx.uiTap();
    });
    vibe(12);
    loadRoom(nextIdx);
  });

  bindAction(ui.pauseBtn, () => {
    if (state.screen !== 'playing' || !state.core || state.core.mode !== 'playing') return;
    audio.unlock(() => {
      sfx.prep();
      sfx.uiTap();
    });
    vibe(10);
    setPaused(!state.paused);
  });

  bindAction(ui.resumePauseBtn, () => {
    audio.unlock(() => {
      sfx.prep();
      sfx.uiTap();
    });
    vibe(10);
    setPaused(false);
  });

  bindAction(ui.latencyPauseBtn, () => {
    const curIdx = LATENCY_STEPS.indexOf(state.latencyMs);
    state.latencyMs = LATENCY_STEPS[(curIdx + 1) % LATENCY_STEPS.length];
    writeSavedLatencyMs(state.latencyMs);
    audio.unlock(() => {
      sfx.prep();
      sfx.uiTap();
    });
    vibe(12);
    syncToggleButtons();
    render();
  });

  bindAction(ui.restartPauseBtn, () => {
    audio.unlock(() => {
      sfx.prep();
      sfx.rewind();
    });
    vibe(12);
    setPaused(false);
    loadRoom(state.roomIdx);
  });

  bindAction(ui.titlePauseBtn, () => {
    audio.unlock(() => {
      sfx.prep();
      sfx.uiTap();
    });
    vibe(10);
    setPaused(false);
    sfx.stopAll();
    state.screen = 'title';
    loadRoom(0);
    if (ui.titleScreen) {
      ui.titleScreen.classList.remove('hidden');
    }
    syncHud();
    render();
  });

  window.addEventListener('resize', () => {
    resizeBoard();
    render();
  });

  audio.prewarm(() => {
    sfx.prewarm();
  });
  resizeBoard();
  preloadSprites();
  loadRoom(0);
  render();

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    stepSimulation(dt);
    if (state.screen !== 'title') {
      render();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return {
    ui,
    state,
    metrics,
    sprites,
    audio,
    sfx,
    bindAction,
    isFastForward,
    enterGameplay,
    loadRoom,
    executeSlide,
    stepSimulation,
    advanceVisuals,
    advanceOneTick,
    syncHud,
    render,
    readSavedProgress,
    effectiveUnlockedMaxRoom,
    setQaFlags({ unlockAll, suppressSave }) {
      if (typeof unlockAll === 'boolean') {
        state.qaUnlockAll = unlockAll;
        if (!unlockAll) {
          state.savedUnlockedMaxRoom = readSavedProgress().unlockedMaxRoom;
        }
      }
      if (typeof suppressSave === 'boolean') {
        state.suppressProgressSave = suppressSave;
      }
      syncHud();
      render();
    },
    getSnapshot() {
      const c = state.core;
      const fast = isFastForward();
      const v = voidCell(c);
      const w = c.walker;
      const wSlideDir = slideDir(c, w.col, w.row);
      const speedMul = speedMultiplier(c, fast, w);
      return {
        screen: state.screen,
        paused: state.paused,
        latencyMs: state.latencyMs,
        titleVisible: state.screen === 'title',
        roomIdx: state.roomIdx,
        roomCode: getStage().code,
        unlockedMaxRoom: effectiveUnlockedMaxRoom(),
        savedUnlockedMaxRoom: state.savedUnlockedMaxRoom,
        qaUnlockAll: state.qaUnlockAll,
        vibeEnabled: state.vibeEnabled,
        mode: c.mode,
        reason: c.reason,
        tick: c.tick,
        tickSec: Number(state.tickSec.toFixed(4)),
        slidesThisTick: state.slidesThisTick,
        earCap: c.earCap,
        noise: c.noise,
        phase: c.phase,
        fastForward: fast,
        bedPull: bedPull(c, w),
        speedMultiplier: speedMul,
        moves: c.moves,
        carriedMoves: c.carries,
        snackCollected: c.snack,
        alarmLeft: Number(state.alarmLeft.toFixed(2)),
        tileSize: metrics.tileSize,
        boardWidthPx: metrics.tileSize * 4,
        voidCell: v,
        walker: {
          col: w.col,
          row: w.row,
          dir: w.dir,
          progress: Number((w.progress / UNITS).toFixed(3)),
          progressUnits: w.progress,
          speedMultiplier: speedMul,
          teetering: w.teeter > 0,
          asleep: w.asleep
        },
        walkers: c.walkers.map(wk => ({
          col: wk.col,
          row: wk.row,
          dir: wk.dir,
          progress: Number((wk.progress / UNITS).toFixed(3)),
          progressUnits: wk.progress,
          teetering: wk.teeter > 0,
          asleep: wk.asleep
        })),
        walkerOnMovable: wSlideDir !== null,
        walkerSlideDir: wSlideDir,
        modalVisible: !ui.resultModal.classList.contains('hidden'),
        dialogue: { ...state.dialogue }
      };
    },
    setFastForward
  };
}
