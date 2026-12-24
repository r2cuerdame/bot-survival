import { tap as tick, hit, clear } from '../../../shared-audio/js/index.js';
import { createGame, SLOT } from '../core.js';
import { titleOf } from './cover/cover.js';
import { createStage, PAPER, SUN, SOIL, OFF } from './stage.js';
import { feed, timing } from './tape.js';

const LEAD = 8;
const HOP = 4;
const TAIL = 4.4;
const skyFor = (bars) => ({ 1: 0, 2: 1, 4: 2 })[bars];

export function createListen(canvas, audio, music, heard) {
  let stage = null;
  let rec = null;
  let game = null;
  let left = [];
  let t0 = 0;
  let last = 0;
  let view = null;

  function sky(i) {
    if (view.sky === i) return;
    Object.assign(view, { prev: view.sky, sky: i, mix: 0 });
  }

  function onEvent(e, now) {
    if (e.type === 'clear') {
      stage.sink(e.slot, now);
      stage.burst(e.slot + OFF, 4, 14, SOIL, 0.7, 3);
    }
    if (e.type === 'drop') {
      stage.bloomAll(e.heaps, now, e.next - e.t - 0.4);
      for (const s of e.heaps) stage.burst(s + OFF, 14, 14, undefined, 1.3);
      view.party = 1;
      view.flash = e.bars !== e.from || e.final ? 1 : 0.2 + 0.06 * Math.min(8, e.n);
      sky(e.final ? 3 : skyFor(e.bars));
    }
    if (e.type === 'done') clear(audio, { stars: 3, at: audio.now() + 0.25 });
  }

  function jumped(r, now) {
    if (!r) return;
    const s = game.state;
    stage.burst(s.s0 + game.phaseAt(r.t), 0, 5, [PAPER, '#58bd7e'], 0.45, 2.4);
    if (r.kind === 'free') {
      if (s.phase === 'drop') music.lead(r.slot, audio.now());
      else tick(audio, { strong: true });
    } else if (r.kind === 'plant') {
      tick(audio, { strong: true });
      music.sing(r.slot, audio.now(), 0.85);
    } else if (r.kind === 'clear') {
      hit(audio, { grade: r.grade, step: Math.min(12, s.cleared) });
      music.heap(r.slot, audio.now(), game.layer(r.slot) + 1);
      view.smile = now + 0.35;
    } else tick(audio);
  }

  return {
    get on() {
      return !!rec;
    },
    probe: () => ({ stage, game, view, left: left.length, t0 }),
    resize() {
      stage?.resize();
    },
    start(record, now) {
      if (!stage) {
        stage = createStage(canvas);
        stage.resize();
      }
      rec = record;
      game = createGame();
      left = [...rec.taps];
      t0 = audio.now() + 0.12 + LEAD * SLOT;
      last = now;
      view = { game, t: 0, now, dt: 0, sky: 0, prev: 0, mix: 1, turn: 0, party: 0, kick: 0, shake: 0, flash: 0, hurt: -1, smile: 0, auto: undefined };
      stage.clearParts();
      game.start(t0);
      music.start(game, t0, LEAD);
    },
    stop() {
      music.stop(0.3);
      stage?.clearParts();
      rec = null;
    },
    frame(now) {
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = heard();
      music.tick();
      while (left.length && t0 + timing(left[0]).seen <= t) {
        const r = feed(game, left.shift(), t0);
        for (const e of r.before) onEvent(e, now);
        jumped(r.jump, now);
      }
      for (const e of game.advance(t)) onEvent(e, now);
      const s = game.state;
      const k = game.phaseAt(t);
      const ended = s.phase === 'dead' || (s.phase === 'done' && t > s.plan.next + TAIL);
      const beat = (((k / 2) % 1) + 1) % 1;
      Object.assign(view, {
        t,
        now,
        dt,
        auto: s.phase === 'drop' || s.phase === 'done' ? game.slotTime(Math.floor(k / HOP) * HOP) : undefined,
        kick: Math.pow(1 - beat, 3),
        mix: Math.min(1, view.mix + dt * 1.7),
        flash: Math.max(0, view.flash - dt * 3.2),
      });
      view.party += ((s.phase === 'drop' ? 1 : 0) - view.party) * Math.min(1, dt * 7);
      view.turn += dt * (0.05 + view.party * 0.9);
      stage.look('play', true);
      stage.render(view);
      const { W, H } = stage.v;
      stage.word(titleOf(rec.cover) || '내 레코드', W / 2, Math.max(H * 0.1, 64), Math.min(W * 0.1, 40), SUN);
      stage.word('탭해서 그만 듣기', W / 2, H * 0.93, Math.min(W * 0.052, 21), PAPER);
      return !ended;
    },
  };
}
