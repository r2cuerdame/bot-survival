import { hit, miss, clear, tap as tick } from '../../../shared-audio/js/index.js';
import { SLOT } from '../core.js';
import { createSong, createTake, layout, LEAD } from './course.js';
import { createScene, freshView, pace } from './ride.js';
import { CORAL, PAPER, SOIL } from './stage.js';

const WHY = { still: '여긴 뛰어야 해', early: '조금 빨랐어', late: '조금 늦었어', empty: '빈 땅에서 뛰었어' };

export function createCut({ stage, audio, music, heard, buzz }) {
  let map = null, take = null, song = null, scene = null, view = null, course = null;
  let last = 0, shownAt = 0, share = 0, done = null;

  function begin(now) {
    const t0 = audio.now() + 0.12 + LEAD * SLOT;
    take = createTake(map);
    song = createSong(map);
    scene = createScene(map);
    view = freshView(scene, now, 4);
    take.start(t0);
    song.begin(t0);
    scene.start(t0);
    stage.clearParts();
    music.start(song, t0, LEAD);
    last = now;
    shownAt = 0;
    share = 0;
    done = null;
  }

  function onEvent(e, now) {
    if (e.type === 'clear') {
      const slot = map.spot(e.k);
      stage.sink(slot, now);
      stage.burst(slot + 0.41, 4, 12, SOIL, 0.7, 3);
      return;
    }
    if (e.type === 'dead') {
      scene.state.phase = 'dead';
      scene.state.deadAt = e.t;
      view.hurt = map.spot(e.k);
      view.shake = 1;
      share = take.share(e.t);
      stage.burst(map.spot(e.k) + 0.41, 12, 12, [CORAL, PAPER], 1.1);
      music.stop(0.08);
      miss(audio);
      buzz.pulse('miss');
      shownAt = now;
      return;
    }
    if (e.type === 'done') {
      scene.state.phase = 'done';
      view.flash = 1;
      share = 1;
      clear(audio, { stars: 3, at: audio.now() + 0.25 });
      buzz.pulse('clear');
      shownAt = now;
      done = { rules: course.rules, rounds: course.rounds, taps: [...take.state.taps] };
    }
  }

  return {
    get phase() {
      return take?.state.phase ?? 'idle';
    },
    get share() {
      return share;
    },
    get why() {
      return WHY[take.state.why] ?? '';
    },
    since: (now) => (shownAt ? now - shownAt : 0),
    probe: () => ({ map, take, scene, song, view }),
    load(next) {
      course = next;
      map = layout(course.rounds, course.rules);
      scene = createScene(map);
      view = freshView(scene, 0, 4);
      stage.clearParts();
    },
    preview(now) {
      scene.show(-4 * SLOT, () => false);
      scene.state.phase = 'run';
      pace(view, -4 * SLOT, now, 0);
      view.kick = 0;
      stage.look('play', true, true);
      stage.render(view);
    },
    begin,
    collect() {
      const out = done;
      done = null;
      return out;
    },
    stop() {
      music.stop(0.2);
      stage.clearParts();
    },
    tap(at, now) {
      const r = take.tap(at);
      if (!r) return;
      scene.state.taps.push(r.t);
      if (scene.state.taps.length > 8) scene.state.taps.shift();
      const k = (r.t - take.state.origin) / SLOT;
      const spot = map.point ? k : map.start + k;
      stage.burst(spot, 0, 5, [PAPER, '#58bd7e'], 0.45, 2.4);
      if (r.kind === 'clear') {
        hit(audio, { grade: r.grade, step: Math.min(12, Math.floor((12 * take.state.next) / map.thorns.length)) });
        music.heap(r.slot, audio.now(), song.layer(r.slot) + 1);
        buzz.pulse(r.grade === 'perfect' ? 'perfect' : 'hit');
        view.smile = now + 0.35;
      } else {
        tick(audio, { strong: r.kind === 'free' });
        buzz.pulse('tap');
      }
    },
    frame(now) {
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = heard();
      music.tick();
      for (const e of take.advance(t)) onEvent(e, now);
      const s = take.state;
      if (s.phase === 'run') share = take.share(t);
      const k = (t - s.origin) / SLOT;
      if (s.phase !== 'dead') scene.show(t, (q) => s.met.has(q) && k > q + 0.41);
      pace(view, t, now, dt);
      stage.look('play', true, true);
      stage.render(view);
      return { k, rest: !map.point && map.parts.some((m) => m.rest && !m.final && k >= m.k && k < m.k + m.len) };
    },
  };
}
