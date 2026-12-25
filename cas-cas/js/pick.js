import { KINDS } from './timbre.js';

export const NAME = { now: '지금 소리', A: 'A 마른 열매', B: 'B 나무 공', C: 'C 속 빈 박' };

export function chosen(search) {
  const raw = new URLSearchParams(search).get('sound'), [hit, seed = hit] = (raw ?? 'now').split('-');
  const ok = KINDS.includes(hit) && KINDS.includes(seed);
  return { hit: ok ? hit : 'now', seed: ok ? seed : 'now', shown: raw !== null };
}

export const label = ({ hit, seed }) => (hit === seed ? NAME[hit] : `딱 ${NAME[hit]} + 찰찰 ${NAME[seed]}`);

export function sign(pick) {
  if (!pick.shown) return () => {};
  const a = document.createElement('a');
  a.id = 'pick';
  a.href = 'listen.html';
  a.textContent = label(pick);
  document.body.append(a);
  let on = true;
  return (show) => { if (show !== on) { on = show; a.hidden = !show; } };
}
