import { say, speak, tongue } from './lang.js';

const KEY = 'nightShift.options', DB = { off: -Infinity, low: -14, on: 0 };
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } })();
const options = { lang: saved.lang === 'en' ? 'en' : 'ko', sound: DB[saved.sound] === undefined ? 'on' : saved.sound };
speak(options.lang);

export function makeMenu({ box, sound, state, start, pick, erase, retune }) {
  const $ = (id) => document.getElementById(id), days = $('days'), open = $('open'), sheet = $('sheet'), leave = $('leave');
  let page = '', drawn = '', since = 0, timer = 0;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(options)); } catch { return; } };
  const pair = (kind, list, now) => `<div class="pair">${list.map(([v, t]) => `<button data-set="${kind}:${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;
  function paint() {
    const { count, best, night, modes, mode } = state();
    const cards = Array.from({ length: count }, (_, i) => i + 1).map((n) => { const shut = n > best + 1, done = n <= best; return `<button data-day="${n}" class="${done ? 'done' : ''}${n === night ? ' on' : ''}" ${shut ? 'disabled' : ''} aria-label="${say(`근무 ${n}`)}${shut ? ` ${say('잠김')}` : ''}"><b>${n}</b><i>${shut ? '<svg viewBox="0 0 16 18"><path d="M4 8V5.5a4 4 0 0 1 8 0V8" fill="none" stroke="currentColor" stroke-width="2"/><rect x="2" y="8" width="12" height="9" rx="2" fill="currentColor"/></svg>' : done ? '06:00' : '00:00'}</i></button>`; }).join('') + (modes || []).map((m) => `<button data-mode="${m.id}" class="mode${m.id === mode ? ' on' : ''}" aria-pressed="${m.id === mode}"><b>${say(m.name)}</b><span>${say(m.title)}<small>${say(m.line)}</small></span>${m.done ? '<i>06:00</i>' : ''}</button>`).join('');
    const body = page === 'options'
      ? `<h2>${say('옵션')}</h2><h3>언어 / Language</h3>${pair('lang', [['ko', '한국어'], ['en', 'English']], options.lang)}<h3>${say('소리')}</h3>${pair('sound', [['off', say('끔')], ['low', say('작게')], ['on', say('보통')]], options.sound)}${sound.buzz.supported ? `<h3>${say('진동')}</h3>${pair('buzz', [['off', say('끔')], ['on', say('켬')]], sound.buzz.enabled ? 'on' : 'off')}` : ''}<h3>${say('기록')}</h3><button class="line" data-page="erase">${say('처음부터 다시')}</button><button class="shut" data-page="">${say('닫기')}</button>`
      : page === 'erase'
        ? `<h2>${say('처음부터 다시 할까요?')}</h2><p>${say('깬 근무와 찬 횟수가 모두 지워져요.')}<br>${say('소리와 언어는 그대로 남아요.')}</p><p class="red">${say('되돌릴 수 없어요.')}</p><button class="shut" data-page="options">${say('그만두기')}</button><button class="hold" id="wipe"><u></u><span>${say('꾹 눌러 지우기')}</span></button>`
        : page === 'erased' ? `<h2>${say('처음 상태로 돌아갔어요')}</h2><button class="shut" data-page="">${say('닫기')}</button>` : '';
    const next = `${options.lang}|${cards}|${body}`;
    if (next === drawn) return;
    drawn = next; days.innerHTML = cards; open.textContent = say('옵션'); leave.textContent = say('메뉴'); sheet.innerHTML = body ? `<div>${body}</div>` : ''; sheet.hidden = !body; document.documentElement.lang = options.lang;
  }
  const drop = () => { clearTimeout(timer); timer = 0; $('wipe')?.classList.remove('held'); };
  const turn = (to) => { drop(); page = to; since = performance.now(); paint(); };
  const own = (e) => e.target.closest?.('#menu, #sheet, #leave, #open');
  box.addEventListener('pointerdown', (e) => {
    if (!own(e)) return;
    e.stopImmediatePropagation();
    if (!e.isPrimary || e.button || performance.now() - since < 220) return;
    const wipe = e.target.closest('#wipe');
    if (wipe) { e.preventDefault(); drop(); wipe.classList.add('held'); timer = setTimeout(() => { erase(); turn('erased'); }, 1400); }
  });
  ['pointerup', 'pointercancel', 'blur'].forEach((n) => addEventListener(n, drop));
  box.addEventListener('pointerout', (e) => { if (timer && e.target.closest?.('#wipe') && !e.relatedTarget?.closest?.('#wipe')) drop(); });
  box.addEventListener('click', (e) => {
    const b = own(e) && e.target.closest('button, .go');
    if (!b || b.disabled || b.id === 'wipe' || performance.now() - since < 220) return;
    if (b.id === 'go') { start(); return; }
    sound.touch();
    if (b.id === 'open') turn('options');
    else if (b.id === 'leave') { since = performance.now(); state().home(); }
    else if (b.dataset.mode) state().choose(b.dataset.mode);
    else if (b.dataset.day) pick(+b.dataset.day);
    else if (b.dataset.page !== undefined) turn(b.dataset.page);
    else if (b.dataset.set) {
      const [kind, v] = b.dataset.set.split(':');
      if (kind === 'buzz') sound.buzz.setEnabled(v === 'on'); else { options[kind] = v; keep(); }
      if (kind === 'sound') sound.level(DB[v]);
      if (kind === 'lang') { speak(v); retune(); }
      paint();
    }
  });
  sound.level(DB[options.sound]);
  return { paint, close: () => { if (page) turn(''); }, get page() { return page; }, tongue };
}
