const STORAGE_KEY = 'knot_kite_save_v1';

let memoryFallback = null;

function defaultState() {
  return {
    version: 1,
    currentStage: 1,
    unlockedStage: 1,
    stages: {},
    daily: {
      lastSolvedYmd: '',
      streak: 0,
      records: {},
    },
    freeWind: {
      L: 6,
      pins: 1,
      taut: 2,
      clearedCount: 0,
      seedCounter: 1,
    },
    settings: {
      sound: true,
      haptic: true,
      colorblind: false,
    },
  };
}

export function formatYmd(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function prevYmd(ymd) {
  const parts = String(ymd).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1));
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function formatShareText(ymd, moves, timeSec, stars) {
  const count = Math.max(1, Math.min(3, stars | 0));
  const kites = '🪁'.repeat(count);
  return `KNOT KITE ${ymd} · ${moves}수 · ${formatDuration(timeSec)} · ${kites}`;
}

export function loadSave() {
  const base = defaultState();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      version: 1,
      currentStage: Math.max(1, Number(parsed.currentStage) || 1),
      unlockedStage: Math.max(1, Number(parsed.unlockedStage) || 1),
      stages: parsed.stages && typeof parsed.stages === 'object' ? { ...parsed.stages } : {},
      daily: {
        lastSolvedYmd: String(parsed.daily?.lastSolvedYmd || ''),
        streak: Math.max(0, Number(parsed.daily?.streak) || 0),
        records: parsed.daily?.records && typeof parsed.daily.records === 'object' ? { ...parsed.daily.records } : {},
      },
      freeWind: {
        L: Math.max(4, Math.min(8, Number(parsed.freeWind?.L) || 6)),
        pins: Math.max(0, Math.min(4, Number(parsed.freeWind?.pins ?? 1))),
        taut: Math.max(0, Math.min(7, Number(parsed.freeWind?.taut ?? 2))),
        clearedCount: Math.max(0, Number(parsed.freeWind?.clearedCount) || 0),
        seedCounter: Math.max(1, Number(parsed.freeWind?.seedCounter) || 1),
      },
      settings: {
        sound: parsed.settings?.sound !== false,
        haptic: parsed.settings?.haptic !== false,
        colorblind: Boolean(parsed.settings?.colorblind),
      },
    };
  } catch {
    return base;
  }
}

export function writeSave(state) {
  const raw = JSON.stringify(state);
  memoryFallback = raw;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, raw);
    }
  } catch {
    return false;
  }
  return true;
}

export function calcStars(moves, par, undos) {
  if (moves <= par && undos === 0) return 3;
  if (moves <= par) return 2;
  return 1;
}

export function recordStageClear(state, stageNum, stars, moves, timeSec) {
  const key = String(stageNum);
  const prev = state.stages[key];
  state.stages[key] = {
    stars: Math.max(prev?.stars || 0, stars),
    bestMoves: prev?.bestMoves ? Math.min(prev.bestMoves, moves) : moves,
    bestTimeSec: prev?.bestTimeSec !== undefined ? Math.min(prev.bestTimeSec, timeSec) : timeSec,
  };
  if (stageNum >= state.unlockedStage) {
    state.unlockedStage = stageNum + 1;
  }
  writeSave(state);
  return state.stages[key];
}

export function recordDailyClear(state, ymd, stars, moves, par, timeSec, undos) {
  const alreadySolved = Boolean(state.daily.records[ymd]);
  if (!alreadySolved) {
    if (state.daily.lastSolvedYmd === prevYmd(ymd)) {
      state.daily.streak += 1;
    } else if (state.daily.lastSolvedYmd !== ymd) {
      state.daily.streak = 1;
    }
    state.daily.lastSolvedYmd = ymd;
  }
  const prev = state.daily.records[ymd];
  state.daily.records[ymd] = {
    stars: Math.max(prev?.stars || 0, stars),
    moves: prev?.moves ? Math.min(prev.moves, moves) : moves,
    par,
    timeSec: prev?.timeSec !== undefined ? Math.min(prev.timeSec, timeSec) : timeSec,
    undos: prev?.undos !== undefined ? Math.min(prev.undos, undos) : undos,
  };
  writeSave(state);
  return state.daily.records[ymd];
}
