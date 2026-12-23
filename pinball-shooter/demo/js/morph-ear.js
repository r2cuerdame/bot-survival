const AS = {
  'foe.hit': (e) => [{ ev: 'doll.hit', part: 'CH', jn: e.jn, x: e.x }],
  'foe.sweep': (e) => [{ ev: 'doll.hit', part: 'CH', jn: 1200, x: e.x }, { ev: 'wheel.hit', part: 'EW1', jn: 1200, x: e.x }],
  'foe.fire': (e) => [{ ev: 'boss.fire', part: 'LED', x: e.x }],
  'foe.back': () => [{ ev: 'chain.slip', part: 'CH' }],
  'shell.ball': (e) => [{ ev: 'shot.graze', part: 'LED', x: e.x }],
  'shell.parry': (e) => [{ ev: 'boss.block', part: 'LED', x: e.x }],
  'shell.leak': () => [{ ev: 'hand.load', part: 'LED' }],
  'latch.show': () => [{ ev: 'chain.start', part: 'CH' }],
  'latch.open': (e) => [{ ev: 'turntable.lock', part: 'T2', x: e.x }, { ev: 'wheel.hit', part: 'EW1', jn: 900, x: e.x }],
  'morph.warn': () => [{ ev: 'floor.fold', part: 'CH' }],
  'morph.move': () => [{ ev: 'lift.up', part: 'T2' }],
  'morph.lock': () => [{ ev: 'floor.open', part: 'CH' }],
  'morph.rescue': () => [],
  'game.clear': () => [{ ev: 'boss.phase.2', part: 'LED' }],
};

export function createEar(game) {
  const { sim } = game;
  const ear = {
    listeners: [],
    stage: { set: 0, state: 'S1', gaugeShown: 0, boss: { mode: 'off', phase: 1 }, trans: { wall: 0 } },
    get t() { return sim.t; },
    get ball() { return sim.ball; },
    get contactAt() { return sim.contactAt; },
    sync() {
      this.stage.state = `S${Math.min(3, game.wave + 1)}`;
      this.stage.gaugeShown = Math.min(1, 0.2 + game.wave * 0.2);
      this.stage.boss.mode = game.state === 'clear' ? 'down' : 'off';
    },
  };
  sim.listeners.push((e) => { for (const q of AS[e.ev] ? AS[e.ev](e) : [e]) for (const fn of ear.listeners) fn(q, ear); });
  return ear;
}
