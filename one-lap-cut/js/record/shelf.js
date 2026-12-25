import { DUO_RULES, openDraft, openRecord } from './course.js';
import { cleanWords, titleOf } from './cover/cover.js';

const KEY = 'oneLapCut.records';
const named = (words) => Object.values(words).filter(Boolean).length >= 2;
const dress = (rec, cover) => rec && Object.freeze({ ...rec, cover: Object.freeze(cleanWords(cover)) });
const read = (raw) => dress(openRecord(raw), raw?.cover);
const misses = (values) => Array.isArray(values)
  ? values.filter((x) => Number.isFinite(x) && x >= 0 && x <= 1).slice(-160)
  : [];

const LANES = ['plain', 'duo'];
const laneOf = (raw) => (raw?.rules === DUO_RULES ? 'duo' : 'plain');
const EMPTY = Object.freeze({ desk: null, draft: null, misses: [] });

export function createShelf() {
  let keep = { shelf: null, plain: EMPTY, duo: EMPTY };
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || '{}');
    const shelf = read(x.shelf);
    keep.shelf = shelf && named(shelf.cover) ? shelf : null;
    for (const raw of [x.duo, x]) {
      const desk = read(raw?.desk);
      const draft = openDraft(raw?.draft);
      if (desk) keep = { ...keep, [laneOf(desk)]: { ...keep[laneOf(desk)], desk } };
      if (draft) keep = { ...keep, [laneOf(draft)]: { ...keep[laneOf(draft)], draft, misses: misses(raw.draft.misses) } };
    }
  } catch (e) {}
  const slim = (r) => r && { rules: r.rules, title: titleOf(r.cover) || null, cover: r.cover, rounds: r.rounds, taps: r.taps };
  const pack = (lane) => ({ desk: slim(lane.desk), draft: lane.draft && { rules: lane.draft.rules, rounds: lane.draft.rounds, misses: lane.misses } });
  const store = (next) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ shelf: slim(next.shelf), ...pack(next.plain), duo: pack(next.duo) }));
      return true;
    } catch (e) {
      return false;
    }
  };
  const put = (lane, change) => {
    keep = { ...keep, [lane]: { ...keep[lane], ...change } };
    store(keep);
  };
  let opened = null;
  const waiting = (part) => LANES.find((lane) => keep[lane][part]);
  const deskLane = () => (opened && keep[opened].desk ? opened : waiting('desk'));
  return {
    get shelf() {
      return keep.shelf;
    },
    get desk() {
      return keep[deskLane()]?.desk ?? null;
    },
    get draft() {
      return keep[waiting('draft')]?.draft ?? null;
    },
    misses: (course) => keep[laneOf(course)].misses,
    miss(course, share) {
      const lane = laneOf(course);
      if (!keep[lane].draft || keep[lane].misses.some((q) => Math.abs(q - share) < 0.003)) return;
      put(lane, { misses: misses([...keep[lane].misses, share]) });
    },
    sketch(raw) {
      const draft = openDraft(raw);
      if (!draft) return null;
      put(laneOf(draft), { draft, misses: [] });
      return draft;
    },
    certify(raw) {
      const rec = dress(openRecord(raw));
      if (!rec) return null;
      opened = laneOf(rec);
      put(opened, { desk: rec, draft: null, misses: [] });
      return rec;
    },
    words(cover) {
      const lane = deskLane();
      if (lane) put(lane, { desk: dress(keep[lane].desk, cover) });
    },
    register(cover) {
      const lane = deskLane();
      if (!lane || !named(cover)) return false;
      const next = { ...keep, shelf: dress(keep[lane].desk, cover), [lane]: { ...keep[lane], desk: null } };
      if (!store(next)) return false;
      keep = next;
      opened = null;
      return true;
    },
  };
}
