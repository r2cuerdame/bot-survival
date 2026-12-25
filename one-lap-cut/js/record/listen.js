import { hit, clear } from '../../../shared-audio/js/index.js';
import { PERFECT, SLOT } from '../core.js';
import { createSong, layout, LEAD } from './course.js';
import { createScene, freshView, pace } from './ride.js';
import { SOIL } from './stage.js';
import { CHARGE_HEIGHT, flight } from './mixed.js';

const STEP = SLOT * 1000;
const AHEAD = 0.1;
const TAIL = 16;
const FADE = 0.3;

export function createListen({ stage, audio, music, heard }) {
  let map = null, song = null, scene = null, view = null;
  let cues = [], jumps = [], gone = 0, t0 = 0, last = 0, ended = false;
  let quiet = 0, waiting = false;

  const play = () => {
    waiting = audio.now() < quiet;
    if (!waiting) music.start(song, t0, LEAD);
  };

  return {
    probe: () => ({ map, scene, song, view, t0, left: cues.length }),
    start(record, now) {
      map = layout(record.rounds, record.rules);
      song = createSong(map);
      scene = createScene(map);
      view = freshView(scene, now, 1);
      t0 = Math.max(audio.now(), quiet) + 0.12 + LEAD * SLOT;
      jumps = record.taps.map((ms) => ({ at: t0 + ms / 1000, thorn: map.at.get(Math.round(ms / STEP)) }));
      const all = map.thorns.length;
      cues = record.taps.map((ms) => ({ ms, at: t0 + ms / 1000, thorn: map.at.get(Math.round(ms / STEP)) })).filter((x) => x.thorn).map((x, i) => ({ ...x, step: Math.min(12, Math.floor((12 * i) / all)), grade: Math.abs(x.ms - x.thorn.k * STEP) <= PERFECT * 1000 ? 'perfect' : 'good' }));
      gone = 0;
      last = now;
      ended = false;
      song.begin(t0);
      scene.start(t0);
      stage.clearParts();
      play();
    },
    stop() {
      if (!waiting) quiet = audio.now() + FADE;
      waiting = false;
      music.stop(FADE);
      stage.clearParts();
    },
    frame(now) {
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = heard();
      if (waiting) play();
      music.tick();
      while (cues.length && cues[0].at <= audio.now() + AHEAD) {
        const { at, thorn, step, grade } = cues.shift();
        if (at < audio.now() - 0.05) continue;
        hit(audio, { grade, step, at });
        music.heap(thorn.slot, at, song.layer(thorn.slot) + 1);
      }
      while (jumps.length && jumps[0].at <= t) {
        const { at, thorn } = jumps.shift();
        scene.state.taps = [at];
        scene.state.jumpAir = flight(thorn ?? {});
        scene.state.jumpHeight = thorn?.charge ? CHARGE_HEIGHT : 1;
        view.smile = now + 0.35;
      }
      const k = (t - t0) / SLOT;
      while (gone < map.thorns.length && map.thorns[gone].k + flight(map.thorns[gone]) / 2 / SLOT <= k) {
        const slot = map.thorns[gone++].k;
        scene.resolve(slot);
        stage.burst(slot + 0.41, 4, 10, SOIL, 0.7, 3);
      }
      if (!ended && k >= map.end) {
        ended = true;
        scene.state.phase = 'done';
        clear(audio, { stars: 3, at: audio.now() + 0.25 });
      }
      pace(view, t, now, dt);
      stage.look('play', true);
      stage.render(view);
      return { share: Math.max(0, Math.min(1, k / map.end)), over: k > map.end + TAIL };
    },
  };
}
