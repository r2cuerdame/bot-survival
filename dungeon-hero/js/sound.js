export const SOUND_IDS = {
  S1: 'move',
  S2: 'push',
  S3: 'merge',
  S4: 'absorb',
  S5: 'convert',
  S6: 'defeat',
  S7: 'clear',
  S8: 'shove',
  S9: 'crush',
  S10: 'rattle',
  S11: 'revive',
};

const listeners = [];

export function onSound(fn) {
  listeners.push(fn);
}

export function fireSound(id, detail = {}) {
  for (const fn of listeners) {
    try { fn(id, detail); } catch (e) { console.warn(e); }
  }
  if (typeof window !== 'undefined' && window.DungeonHeroAudio && typeof window.DungeonHeroAudio.play === 'function') {
    try { window.DungeonHeroAudio.play(id, detail); } catch (e) { console.warn(e); }
  }
}

export function haptic(kind) {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return;
  const pattern = { bump: 18, defeat: [10, 30, 25], clear: [20, 40, 20, 40, 60] }[kind];
  if (pattern) navigator.vibrate(pattern);
}

export const EVENT_SOUND = { move: 'S1', push: 'S2', merge: 'S3', absorb: 'S4', convert: 'S5', defeat: 'S6', shove: 'S8', crush: 'S9', rattle: 'S10', revive: 'S11' };
