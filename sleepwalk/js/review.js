import { createSleepwalkApp } from './app.js';

const INITIAL_PLANS = {
  '0:0': [
    { t: 26, col: 0, row: 2 },
    { t: 27, col: 0, row: 1 },
    { t: 31, col: 1, row: 1 }
  ],
  '0:1': [
    { t: 3, col: 0, row: 2 },
    { t: 6, col: 0, row: 1 },
    { t: 7, col: 1, row: 1 }
  ],
  '1:0': [
    { t: 0, col: 3, row: 2 },
    { t: 1, col: 2, row: 2 },
    { t: 2, col: 1, row: 2 },
    { t: 3, col: 1, row: 1 }
  ],
  '1:1': [
    { t: 0, col: 3, row: 2 },
    { t: 1, col: 2, row: 2 },
    { t: 2, col: 1, row: 2 },
    { t: 3, col: 1, row: 1 }
  ],
  '2:0': [
    { t: 0, col: 3, row: 3 },
    { t: 1, col: 2, row: 3 },
    { t: 7, col: 2, row: 2 },
    { t: 8, col: 2, row: 1 },
    { t: 18, col: 2, row: 2 }
  ],
  '2:1': [
    { t: 0, col: 3, row: 3 },
    { t: 1, col: 2, row: 3 },
    { t: 3, col: 2, row: 2 },
    { t: 11, col: 2, row: 1 },
    { t: 15, col: 2, row: 2 }
  ],
  '3:0': [
    { t: 0, col: 1, row: 3 },
    { t: 1, col: 1, row: 2 },
    { t: 7, col: 1, row: 1 },
    { t: 8, col: 1, row: 0 },
    { t: 62, col: 1, row: 1 },
    { t: 72, col: 1, row: 2 },
    { t: 73, col: 0, row: 2 }
  ],
  '3:1': [
    { t: 0, col: 1, row: 3 },
    { t: 1, col: 1, row: 2 },
    { t: 2, col: 1, row: 1 },
    { t: 3, col: 1, row: 0 },
    { t: 25, col: 1, row: 1 },
    { t: 30, col: 1, row: 2 },
    { t: 31, col: 0, row: 2 }
  ],
  '4:0': [
    { t: 0, col: 0, row: 2 },
    { t: 1, col: 1, row: 2 },
    { t: 2, col: 1, row: 1 },
    { t: 3, col: 1, row: 0 },
    { t: 4, col: 2, row: 0 },
    { t: 5, col: 2, row: 1 },
    { t: 18, col: 1, row: 1 },
    { t: 35, col: 0, row: 1 }
  ],
  '4:1': [
    { t: 0, col: 0, row: 2 },
    { t: 1, col: 1, row: 2 },
    { t: 2, col: 1, row: 1 },
    { t: 3, col: 1, row: 0 },
    { t: 4, col: 2, row: 0 },
    { t: 5, col: 2, row: 1 },
    { t: 7, col: 1, row: 1 },
    { t: 15, col: 0, row: 1 }
  ],
  '5:0': [
    { t: 0, col: 3, row: 1 },
    { t: 1, col: 3, row: 2 },
    { t: 2, col: 3, row: 3 },
    { t: 3, col: 2, row: 3 },
    { t: 4, col: 1, row: 3 },
    { t: 5, col: 0, row: 3 },
    { t: 7, col: 0, row: 2 },
    { t: 14, col: 1, row: 2 },
    { t: 15, col: 2, row: 2 },
    { t: 91, col: 2, row: 3 }
  ],
  '5:1': [
    { t: 0, col: 3, row: 1 },
    { t: 1, col: 3, row: 2 },
    { t: 2, col: 3, row: 3 },
    { t: 3, col: 2, row: 3 },
    { t: 4, col: 1, row: 3 },
    { t: 5, col: 0, row: 3 },
    { t: 9, col: 0, row: 2 },
    { t: 13, col: 1, row: 2 },
    { t: 14, col: 2, row: 2 },
    { t: 43, col: 2, row: 3 }
  ]
};

let autoPlayOn = false;
let autoPlan = null;
let autoPlanRunId = -1;
let autoPlanFast = false;
let autoPlanCursor = 0;
let solveReqSeq = 0;
let pendingReqId = 0;
let drawerOpen = false;

const qaUi = {
  openBtn: document.getElementById('qaOpenBtn'),
  drawer: document.getElementById('qaDrawer'),
  closeBtn: document.getElementById('qaCloseBtn'),
  unlockBtn: document.getElementById('qaUnlockBtn'),
  autoBtn: document.getElementById('qaAutoBtn')
};

let app = null;
let solverWorker = null;

function initSolverWorker() {
  if (solverWorker || typeof Worker === 'undefined') return;
  solverWorker = new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' });
  solverWorker.addEventListener('message', ev => {
    const msg = ev.data || {};
    if (msg.type === 'precomputed' && msg.table) {
      Object.assign(INITIAL_PLANS, msg.table);
      return;
    }
    if (msg.type === 'solved') {
      if (msg.reqId !== pendingReqId) return;
      pendingReqId = 0;
      if (!app || !autoPlayOn) return;
      if (msg.runId !== app.state.runId || msg.fast !== app.isFastForward()) {
        requestPlan();
        return;
      }
      if (!msg.solved) {
        const keepFast = app.isFastForward();
        app.loadRoom(app.state.roomIdx);
        if (keepFast) {
          app.setFastForward(true, false);
        }
        assignInitialPlan();
        runAutoPlayStep();
        app.render();
        return;
      }
      autoPlan = msg.slides;
      autoPlanRunId = msg.runId;
      autoPlanFast = msg.fast;
      autoPlanCursor = 0;
      runAutoPlayStep();
      app.render();
    }
  });
}

function assignInitialPlan() {
  if (!app) return false;
  const st = app.state;
  const c = st.core;
  const fast = app.isFastForward();
  const key = `${st.roomIdx}:${fast ? 1 : 0}`;
  if (c && c.tick === 0 && c.moves === 0 && st.slidesThisTick === 0 && INITIAL_PLANS[key]) {
    pendingReqId = 0;
    autoPlan = INITIAL_PLANS[key].slice();
    autoPlanRunId = st.runId;
    autoPlanFast = fast;
    autoPlanCursor = 0;
    return true;
  }
  return false;
}

function requestPlan() {
  if (!app || !autoPlayOn) return;
  const st = app.state;
  const c = st.core;
  if (!c || c.mode !== 'playing') return;
  if (assignInitialPlan()) return;
  initSolverWorker();
  if (!solverWorker) return;
  solveReqSeq += 1;
  pendingReqId = solveReqSeq;
  autoPlan = null;
  solverWorker.postMessage({
    type: 'solve',
    reqId: pendingReqId,
    runId: st.runId,
    fast: app.isFastForward(),
    slidesThisTick: st.slidesThisTick,
    core: c,
    maxStates: 160000
  });
}

function ensureAutoPlan() {
  if (!app || !autoPlayOn) return;
  const st = app.state;
  const c = st.core;
  if (!c || c.mode !== 'playing') return;
  const curFast = app.isFastForward();
  if (autoPlan && autoPlanRunId === st.runId && autoPlanFast === curFast) return;
  if (pendingReqId !== 0 && autoPlanRunId === st.runId && autoPlanFast === curFast) return;
  autoPlanRunId = st.runId;
  autoPlanFast = curFast;
  requestPlan();
}

function runAutoPlayStep() {
  if (!app || !autoPlayOn) return;
  const st = app.state;
  if (st.screen !== 'playing' || drawerOpen) return;
  const c = st.core;
  if (!c || c.mode !== 'playing') return;
  ensureAutoPlan();
  if (pendingReqId !== 0 || !autoPlan || autoPlanCursor >= autoPlan.length) return;
  if (st.slidesThisTick > 0) return;
  const next = autoPlan[autoPlanCursor];
  if (c.tick > next.t) {
    autoPlan = null;
    requestPlan();
    return;
  }
  if (c.tick === next.t) {
    autoPlanCursor += 1;
    app.executeSlide(next.col, next.row);
  }
}

app = createSleepwalkApp({
  onBeforeTick: runAutoPlayStep,
  isSimulationPaused: () => Boolean(drawerOpen || (autoPlayOn && pendingReqId !== 0))
});

initSolverWorker();

function syncQaUi() {
  const unlockAll = app.state.qaUnlockAll;
  if (qaUi.unlockBtn) {
    qaUi.unlockBtn.textContent = unlockAll ? '전체 해금 · ON (복원 대기)' : '전체 해금 · OFF';
    qaUi.unlockBtn.setAttribute('aria-pressed', unlockAll ? 'true' : 'false');
    qaUi.unlockBtn.classList.toggle('primary-btn', unlockAll);
    qaUi.unlockBtn.classList.toggle('ghost-btn', !unlockAll);
  }
  if (qaUi.autoBtn) {
    qaUi.autoBtn.textContent = autoPlayOn ? '원탭 오토플레이 · ON' : '원탭 오토플레이 · OFF';
    qaUi.autoBtn.setAttribute('aria-pressed', autoPlayOn ? 'true' : 'false');
  }
  if (qaUi.openBtn) {
    qaUi.openBtn.classList.toggle('active', unlockAll || autoPlayOn);
    qaUi.openBtn.textContent = autoPlayOn ? '검수·AUTO' : '검수';
  }
}

function setDrawerOpen(open) {
  drawerOpen = Boolean(open);
  if (!qaUi.drawer) return;
  qaUi.drawer.classList.toggle('hidden', !drawerOpen);
}

function toggleUnlockAll(forceFlag) {
  const next = typeof forceFlag === 'boolean' ? forceFlag : !app.state.qaUnlockAll;
  app.setQaFlags({
    unlockAll: next,
    suppressSave: Boolean(next || autoPlayOn)
  });
  syncQaUi();
  return app.getSnapshot();
}

function toggleAutoPlay(forceFlag) {
  const next = typeof forceFlag === 'boolean' ? forceFlag : !autoPlayOn;
  autoPlayOn = next;
  pendingReqId = 0;
  autoPlan = null;
  autoPlanRunId = -1;
  autoPlanCursor = 0;
  app.setQaFlags({
    suppressSave: Boolean(app.state.qaUnlockAll || autoPlayOn)
  });
  if (autoPlayOn) {
    setDrawerOpen(false);
    app.enterGameplay(true);
    const c = app.state.core;
    if (c && c.moves === 0 && (c.tick > 0 || app.state.tickAccum > 0 || c.mode !== 'playing')) {
      const keepFast = app.isFastForward();
      app.loadRoom(app.state.roomIdx);
      if (keepFast) {
        app.setFastForward(true, false);
      }
    }
    ensureAutoPlan();
    runAutoPlayStep();
    app.render();
  }
  syncQaUi();
  return app.getSnapshot();
}

app.bindAction(qaUi.openBtn, () => {
  if (autoPlayOn) {
    toggleAutoPlay(false);
    return;
  }
  const isHidden = qaUi.drawer.classList.contains('hidden');
  setDrawerOpen(isHidden);
});

app.bindAction(qaUi.closeBtn, () => {
  setDrawerOpen(false);
});

app.bindAction(qaUi.unlockBtn, () => {
  toggleUnlockAll();
});

app.bindAction(qaUi.autoBtn, () => {
  toggleAutoPlay();
});

syncQaUi();

window.__sleepwalk = {
  isReviewBuild: true,
  getState() {
    return {
      ...app.getSnapshot(),
      qaAutoPlay: autoPlayOn
    };
  },
  getSprites() {
    return Object.entries(app.sprites).map(([key, img]) => ({
      key,
      src: img.getAttribute('src'),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight
    }));
  },
  getSfxState() {
    return app.sfx.getState();
  },
  startFromTitle() {
    app.enterGameplay(true);
    return this.getState();
  },
  toggleUnlockAll(flag) {
    toggleUnlockAll(flag);
    return this.getState();
  },
  toggleAutoPlay(flag) {
    toggleAutoPlay(flag);
    return this.getState();
  },
  setFastForward(flag) {
    app.setFastForward(Boolean(flag), false);
    app.render();
    return this.getState();
  },
  toggleFastForward() {
    app.setFastForward(!app.state.fastForward, false);
    app.render();
    return this.getState();
  },
  loadRoom(idx) {
    app.enterGameplay(false);
    pendingReqId = 0;
    autoPlan = null;
    app.loadRoom(idx);
    app.render();
    return this.getState();
  },
  slideTile(col, row) {
    app.enterGameplay(false);
    app.executeSlide(col, row);
    app.render();
    return this.getState();
  },
  stepTicks(count = 1) {
    app.enterGameplay(false);
    const n = Math.max(0, Math.floor(count));
    app.state.tickAccum = 0;
    for (let i = 0; i < n; i++) {
      app.advanceVisuals(app.state.tickSec);
      app.advanceOneTick();
    }
    app.syncHud();
    app.render();
    return this.getState();
  },
  stepTime(sec) {
    app.enterGameplay(false);
    const steps = Math.max(1, Math.ceil(sec / 0.02));
    const dt = sec / steps;
    for (let i = 0; i < steps; i++) {
      app.stepSimulation(dt);
    }
    app.render();
    return this.getState();
  }
};

window.__sleepwalkState = () => window.__sleepwalk.getState();
