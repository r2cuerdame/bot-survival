import { hit, miss, clear, tap as tick } from '../../../shared-audio/js/index.js';
import { REACH, SLOT, WAIT } from '../core.js';
import { createSong, createTake, layout } from './course.js';
import { createScene, freshView, pace } from './ride.js';
import { CORAL, PAPER, SOIL } from './stage.js';

const WHY = { still: '여긴 뛰어야 해', early: '조금 빨랐어', late: '조금 늦었어', empty: '빈 땅에서 뛰었어' };

export const LAND_TIME = 0.48;

export function createCut({ stage, audio, music, heard, buzz, onMiss }) {
  let map = null, take = null, song = null, scene = null, view = null, course = null;
  let last = 0, shownAt = 0, share = 0, done = null;

  function begin(now, lead = 0.12) {
    const t0 = audio.now() + lead;
    take = createTake(map);
    song = createSong(map);
    scene = createScene(map);
    view = freshView(scene, now, 4);
    take.start(t0);
    song.begin(t0);
    scene.start(t0);
    stage.clearParts();
    music.start(song, t0, 0);
    last = now;
    shownAt = 0;
    share = 0;
    done = null;
  }

  function onEvent(e, now) {
    if (e.type === 'clear') {
      scene.resolve(e.k);
      stage.burst(e.k + 0.41, 4, 12, SOIL, 0.7, 3);
      return;
    }
    if (e.type === 'dead') {
      scene.state.phase = 'dead';
      scene.state.deadAt = e.t;
      view.hurt = e.k;
      view.shake = 1;
      share = take.share(e.t);
      onMiss(share);
      stage.burst(e.k + 0.41, 12, 12, [CORAL, PAPER], 1.1);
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
      const { why, next, failK, origin } = take.state;
      const hopped = why === 'still' && next === 0 && view.previewHopAt > origin + (failK - 2) * SLOT;
      return WHY[hopped ? 'early' : why] ?? '';
    },
    since: (now) => (shownAt ? now - shownAt : 0),
    probe: () => ({ map, take, scene, song, view }),
    load(next) {
      course = next;
      map = layout(course.rounds, course.rules);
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
      const first = map.thorns[0].k;
      const opensAt = take.state.origin + Math.max(-REACH, (first - 1) * SLOT);
      if (at < opensAt) {
        view.previewHopAt = at;
        return;
      }
      const r = take.tap(at);
      if (!r) return;
      view.previewHopAt = undefined;
      scene.state.taps.push(r.t);
      if (scene.state.taps.length > 8) scene.state.taps.shift();
      const k = (r.t - take.state.origin) / SLOT;
      stage.burst(k, 0, 5, [PAPER, '#58bd7e'], 0.45, 2.4);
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
    frame(now, landing, blendPlanet) {
      const dt = Math.max(0, Math.min(0.05, now - last));
      last = now;
      const t = heard();
      music.tick();
      for (const e of take.advance(t, WAIT)) onEvent(e, now);
      const s = take.state;
      if (s.phase === 'run') share = take.share(t);
      pace(view, s.waiting ?? t - s.delay, now, dt);
      const blend = Math.max(0, Math.min(1, 1 + (t - s.origin) / LAND_TIME));
      view.landing = landing && blend < 1 ? { ...landing, blend: blend * blend * (3 - 2 * blend) } : null;
      stage.look('play', true);
      stage.render(view, view.landing ? blendPlanet : null);
      return { blend: view.landing?.blend ?? 1 };
    },
  };
}
