import { openDraft, openRecord } from './course.js';
import { cleanWords, titleOf } from './cover/cover.js';

const KEY = 'oneLapCut.records';
const named = (words) => Object.values(words).filter(Boolean).length >= 2;
const dress = (rec, cover) => rec && Object.freeze({ ...rec, cover: Object.freeze(cleanWords(cover)) });
const read = (raw) => dress(openRecord(raw), raw?.cover);
const misses = (values) => Array.isArray(values)
  ? values.filter((x) => Number.isFinite(x) && x >= 0 && x <= 1).slice(-160)
  : [];

export function createShelf() {
  let keep = { shelf: null, desk: null, draft: null, misses: [] };
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || '{}');
    const shelf = read(x.shelf);
    const draft = openDraft(x.draft);
    keep = { shelf: shelf && named(shelf.cover) ? shelf : null, desk: read(x.desk), draft, misses: draft ? misses(x.draft.misses) : [] };
  } catch (e) {}
  const slim = (r) => r && { rules: r.rules, title: titleOf(r.cover) || null, cover: r.cover, rounds: r.rounds, taps: r.taps };
  const store = (next) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        shelf: slim(next.shelf),
        desk: slim(next.desk),
        draft: next.draft && { rules: next.draft.rules, rounds: next.draft.rounds, misses: next.misses },
      }));
      return true;
    } catch (e) {
      return false;
    }
  };
  return {
    get shelf() {
      return keep.shelf;
    },
    get desk() {
      return keep.desk;
    },
    get draft() {
      return keep.draft;
    },
    get misses() {
      return keep.misses;
    },
    miss(share) {
      if (!keep.draft || keep.misses.some((q) => Math.abs(q - share) < 0.003)) return;
      keep = { ...keep, misses: misses([...keep.misses, share]) };
      store(keep);
    },
    sketch(raw) {
      const draft = openDraft(raw);
      if (!draft) return null;
      keep = { ...keep, draft, misses: [] };
      store(keep);
      return draft;
    },
    certify(raw) {
      const rec = dress(openRecord(raw));
      if (!rec) return null;
      keep = { ...keep, desk: rec, draft: null, misses: [] };
      store(keep);
      return rec;
    },
    words(cover) {
      if (!keep.desk) return;
      keep = { ...keep, desk: dress(keep.desk, cover) };
      store(keep);
    },
    register(cover) {
      if (!keep.desk || !named(cover)) return false;
      const next = { ...keep, shelf: dress(keep.desk, cover), desk: null };
      if (!store(next)) return false;
      keep = next;
      return true;
    },
  };
}
