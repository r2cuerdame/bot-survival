export const PATTERNS = {
  tap: 10,
  hit: 16,
  perfect: 24,
  miss: 30,
  combo: [14, 40, 14],
  clear: [24, 60, 24, 60, 30],
};

const total = (p) => (Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p);

function readFlag(key, fallback) {
  if (!key) return fallback;
  try {
    const v = globalThis.localStorage && globalThis.localStorage.getItem(key);
    return v == null ? fallback : v === '1';
  } catch (e) {
    return fallback;
  }
}

export function createHaptics(options = {}) {
  const o = {
    storageKey: 'sharedAudio.haptics',
    minGap: 28,
    enabled: true,
    navigator: globalThis.navigator,
    now: () => (globalThis.performance ? globalThis.performance.now() : Date.now()),
    ...options,
  };
  const nav = o.navigator;
  const supported = !!(nav && typeof nav.vibrate === 'function');
  let enabled = readFlag(o.storageKey, o.enabled);
  let lastAt = -Infinity;
  let lastLen = 0;

  function pulse(kind) {
    if (!enabled || !supported) return false;
    const p = typeof kind === 'string' ? PATTERNS[kind] : kind;
    if (p == null) return false;
    const now = o.now();
    const len = total(p);
    if (now - lastAt < o.minGap && len <= lastLen) return false;
    let ok = false;
    try {
      ok = nav.vibrate(p) !== false;
    } catch (e) {
      ok = false;
    }
    if (!ok) return false;
    lastAt = now;
    lastLen = len;
    return true;
  }

  function setEnabled(v) {
    enabled = !!v;
    if (o.storageKey) {
      try {
        globalThis.localStorage.setItem(o.storageKey, enabled ? '1' : '0');
      } catch (e) {}
    }
    if (!enabled && supported) {
      try {
        nav.vibrate(0);
      } catch (e) {}
    }
    return enabled;
  }

  return {
    pulse,
    setEnabled,
    toggle: () => setEnabled(!enabled),
    get enabled() {
      return enabled;
    },
    supported,
    patterns: PATTERNS,
  };
}
