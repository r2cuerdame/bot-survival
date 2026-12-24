import { open } from './tape.js';
import { cleanWords, titleOf } from './cover/cover.js';

const KEY = 'oneLapKeep.records';
const named = (words) => Object.values(words).filter(Boolean).length >= 2;

function read(raw) {
  const rec = open(raw);
  return rec && { ...rec, cover: cleanWords(raw.cover) };
}

export function createShelf() {
  let keep = { shelf: null, desk: null };
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || '{}');
    const shelf = read(x.shelf);
    keep = { shelf: shelf && named(shelf.cover) ? shelf : null, desk: read(x.desk) };
  } catch (e) {}
  const slim = (r) => r && { rules: r.rules, title: titleOf(cleanWords(r.cover)) || null, cover: r.cover, taps: r.taps };
  const store = (next) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ shelf: slim(next.shelf), desk: slim(next.desk) }));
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
    add(rec) {
      keep = { ...keep, desk: { ...rec, cover: cleanWords() } };
      store(keep);
    },
    draft(cover) {
      if (!keep.desk) return;
      keep.desk.cover = cover;
      store(keep);
    },
    register(cover) {
      if (!keep.desk || !named(cover)) return false;
      const next = { shelf: { ...keep.desk, cover }, desk: null };
      if (!store(next)) return false;
      keep = next;
      return true;
    },
  };
}
