const coda = (s) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
const toward = (s) => s + (coda(s) && coda(s) !== 8 ? '으로' : '로');
const topic = (s) => s + (coda(s) ? '은' : '는');
const MASK = { raccoon: '아까 없던 물건이 있었어요', leopard: '어두운 자리에 눈빛이 있어요', chameleon: '벽 무늬에 눈이 있어요' };

export function hintsFor(loss, place, animal) {
  const list = [], exit = loss.cam, missed = [exit, ...loss.trail].find((c) => !loss.looked[c]);
  if (loss.dark) list.push('정전이 길어지면 나가 버려요');
  if (loss.chance) list.push('의자 뒤를 지날 때 누르세요');
  if (loss.mask >= 0.5 && MASK[loss.who]) list.push(MASK[loss.who]);
  if (missed !== undefined) list.push(`${place(missed)} 화면을 한 번도 안 봤어요`);
  if (loss.facing !== null && loss.facing !== exit) list.push(`${place(exit)}에서 나갈 때 ${place(loss.facing)} 화면을 보고 있었어요`);
  if (loss.shut) list.push('헛발질하면 그 화면이 잠깐 꺼져요');
  const by = loss.trail.filter((c) => c !== exit).map((c) => `${place(c)} 지나 `).join('');
  list.push(`${topic(animal(loss.who))} ${by}${toward(place(exit))} 나갔어요`);
  return list;
}
export const hintFor = (loss, before, place, animal) => { const list = hintsFor(loss, place, animal); return list.find((x) => x !== before) || list[0]; };
