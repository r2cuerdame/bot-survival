import { CELLS, SIZE, contradictions, coordinate, generate, neighbors } from './puzzle.mjs';
import { artwork } from './handoff.mjs';
import { ambience, playCue, setSound, setVibration } from './sound.mjs';

const byId = (id) => document.getElementById(id);
const witness = byId('witness');
const portrait = byId('portrait');
const board = byId('board');
const mark = byId('mark');
const accuse = byId('accuse');
const title = byId('titleScreen');
const notes = byId('notes');
const pause = byId('pause');
const nextPair = byId('nextPair');
const paths = [...byId('thread').querySelectorAll('path')];
const params = new URLSearchParams(location.search);
const seed = params.get('seed')?.slice(0, 64) || 'district-1';
const requestedEpisode = Number(params.get('case') || 1);
let episode = Number.isSafeInteger(requestedEpisode) && requestedEpisode >= 1 && requestedEpisode < 10000
  ? requestedEpisode : 1;
const modeName = { plus: '과장', zero: '은폐', diagonal: '대각선' };
const modeRule = {
  plus: '위증자는 실제보다 하나 더 많다고 말합니다.',
  zero: '위증자는 위험물이 있어도 하나도 없다고 말합니다.',
  diagonal: '위증자는 대각선의 위험물만 셉니다. 상하좌우 중 최소 하나를 숨깁니다.',
};
const captions = ['그 근처엔 없었어요.', '인접 구역에서 하나 봤어요.', '인접 구역에 둘 있었어요.', '인접 구역에 셋이요.'];
const names = ['윤서', '세라', '민재', '해인'];
let puzzle;
let opened;
let flags;
let found;
let suspects;
let honest;
let selected;
let trust;
let status;
let markMode;
let pairs;
let pairIndex;

function asset(path) {
  return 'url("' + new URL(path, import.meta.url).href + '")';
}

if (artwork.room) witness.style.setProperty('--room', asset(artwork.room));
for (const [property, path] of Object.entries({
  '--sealed-envelope': artwork.props.sealedEnvelope,
  '--sealed-polaroid': artwork.props.sealedPolaroidBack,
  '--hazard-evidence': artwork.props.hazardEvidence,
  '--brass-pin': artwork.props.brassPin,
})) {
  board.style.setProperty(property, asset(path));
}

function face(cell) {
  return (cell % SIZE + Math.floor(cell / SIZE) * 3) % names.length;
}
function colCount() { return SIZE; }

function showPortrait(element, faceIndex, confession = false) {
  const portraits = confession ? artwork.confessionPortraits : artwork.portraits;
  const sheet = confession ? artwork.confessionSheet : artwork.sheet;
  element.style.setProperty('--sheet', asset(sheet));
  element.style.setProperty('--px', faceIndex % 2 ? '100%' : '0%');
  element.style.setProperty('--py', faceIndex >= 2 ? '100%' : '0%');
  const photo = portraits[faceIndex];
  if (photo) {
    element.style.setProperty('--photo', asset(photo));
    element.style.setProperty('--photo-size', 'cover');
    element.style.setProperty('--px', '50%');
    element.style.setProperty('--py', '50%');
  } else {
    element.style.removeProperty('--photo');
    element.style.removeProperty('--photo-size');
  }
}

showPortrait(title.querySelector('.portrait'), 1);
const buttons = CELLS.map((cell) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.addEventListener('click', () => tapCell(cell));
  board.append(button);
  return button;
});

function say(text) {
  byId('message').textContent = text;
}

function pan(cell) {
  return ((cell % SIZE) / (SIZE - 1) - .5) * 1.2;
}

function clues() {
  return [...opened].sort((a, b) => a - b).map((cell) => ({ cell, number: puzzle.numbers[cell] }));
}

function updatePairs(preferred = null) {
  const previous = pairs[pairIndex];
  pairs = contradictions(clues(), puzzle.total, [...found]);
  const prior = pairs.findIndex((pair) => previous && pair.every((cell, i) => cell === previous[i]));
  const related = preferred === null ? -1 : pairs.findIndex((pair) => pair.includes(preferred));
  pairIndex = related >= 0 ? related : Math.max(0, prior);
}

function drawThread() {
  const pair = status === 'playing' ? pairs[pairIndex] : null;
  if (!pair) {
    paths.forEach((path) => path.removeAttribute('d'));
    return;
  }
  const point = (cell) => {
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = buttons[cell];
    return [(offsetLeft + offsetWidth * .24) / board.clientWidth * 600,
      (offsetTop + offsetHeight * .25) / board.clientHeight * 600];
  };
  const [[x1, y1], [x2, y2]] = pair.map(point);
  const path = 'M ' + x1 + ' ' + y1 + ' Q ' + (x1 + x2) / 2 + ' ' + ((y1 + y2) / 2 + 7) + ' ' + x2 + ' ' + y2;
  paths.forEach((element) => element.setAttribute('d', path));
}

function render(fresh = [], reaction = '') {
  const playing = status === 'playing';
  const pair = playing ? pairs[pairIndex] : null;
  const liveFace = selected ?? (pair?.[0] ?? puzzle.lead);
  const faceIndex = face(liveFace);
  const claim = puzzle.numbers[liveFace];
  const settled = (cell) => {
    const nearby = neighbors[cell];
    const marked = nearby.filter((other) => flags.has(other) || found.has(other)).length;
    return nearby.every((other) => opened.has(other) || flags.has(other) || found.has(other)) &&
      marked === puzzle.numbers[cell] && !pairs.some((edge) => edge.includes(cell));
  };
  byId('episode').textContent = String(episode).padStart(2, '0');
  byId('hazards').textContent = String(status === 'won' ? 0 :
    Math.max(0, puzzle.total - flags.size - found.size)).padStart(2, '0');
  byId('liars').textContent = status === 'won' ? '0' : '1';
  byId('trust').textContent = '♥'.repeat(trust) + '♡'.repeat(3 - trust);
  byId('trust').setAttribute('aria-label', '신뢰 ' + trust + '개');
  byId('witnessLabel').textContent = status === 'won' ? '사건 종결 / 자백 확보' :
    status === 'lost' ? '수사 중단 / 신뢰 소진' : selected !== null
      ? coordinate(liveFace) + ' / ' + names[faceIndex] + (honest.has(liveFace) ? ' · 진실 확인' : '')
      : '증거 기록 / ' + modeName[puzzle.mode] + ' 사건';
  byId('pairLabel').textContent = pair
    ? '모순 ' + (pairIndex + 1) + '/' + pairs.length + ' · ' +
      pair.map((cell) => coordinate(cell) + ' [' + puzzle.numbers[cell] + ']').join(' ↔ ')
    : playing ? modeRule[puzzle.mode] : '';
  byId('modeRule').textContent = modeRule[puzzle.mode];
  showPortrait(portrait, faceIndex, status === 'won');
  witness.classList.toggle('confession', status === 'won');
  witness.classList.toggle('reprimand', reaction === 'miss' || status === 'lost');
  witness.classList.remove('reaction');
  if (reaction) {
    void witness.offsetWidth;
    witness.classList.add('reaction');
  }
  nextPair.hidden = !playing || pairs.length < 2;

  buttons.forEach((button, cell) => {
    const open = opened.has(cell);
    const isMine = found.has(cell);
    const flag = flags.has(cell);
    const endpoint = pair?.indexOf(cell) ?? -1;
    const lead = playing && cell === puzzle.lead && !open && !flag;
    const number = status === 'won' && cell === puzzle.liar ? puzzle.corrected : puzzle.numbers[cell];
    const checked = honest.has(cell) || (status === 'won' && cell === puzzle.liar);
    const pinned = playing && suspects.has(cell);
    const recent = fresh.indexOf(cell);
    button.className = 'cell';
    button.classList.toggle('open', open);
    button.classList.toggle('flagged', flag);
    button.classList.toggle('mine', isMine);
    button.classList.toggle('lead', lead);
    button.classList.toggle('selected', selected === cell);
    button.classList.toggle('paired-a', endpoint === 0);
    button.classList.toggle('paired-b', endpoint === 1);
    button.classList.toggle('settled', playing && open && settled(cell) && selected !== cell);
    button.classList.toggle('confirmed', checked);
    button.classList.toggle('suspect', pinned);
    button.classList.toggle('fresh', recent >= 0);
    button.style.setProperty('--delay', Math.max(0, recent) * 24 + 'ms');
    button.disabled = !playing;
    button.setAttribute('aria-label', coordinate(cell) + ', ' +
      (open ? '증언 ' + number + (checked ? ', 진실 확인' : '') :
        isMine ? '위험물 확인' : flag ? '위험 표식' : lead ? '개봉 허가' : '봉인') +
      (endpoint >= 0 ? ', 모순 쌍 ' + (pairIndex + 1) : '') + (pinned ? ', 용의자 핀' : ''));
    button.setAttribute('aria-pressed', String(selected === cell));
    if (open) {
      const photo = document.createElement('span');
      photo.className = 'portrait';
      photo.setAttribute('aria-hidden', 'true');
      showPortrait(photo, face(cell), status === 'won' && cell === puzzle.liar);
      const badge = document.createElement('span');
      badge.className = 'number';
      badge.textContent = number;
      button.replaceChildren(photo, badge);
      if (endpoint >= 0) {
        const tag = document.createElement('span');
        tag.className = 'pair-tag';
        tag.textContent = pairIndex + 1;
        button.append(tag);
      }
    } else {
      const label = document.createElement('span');
      label.className = 'seal-label';
      label.textContent = isMine ? '×' : flag ? '▲' : lead ? '↧' : coordinate(cell);
      button.replaceChildren(label);
    }
  });

  mark.textContent = playing ? '위험 표식' : '같은 사건 다시';
  if (playing) mark.setAttribute('aria-pressed', String(markMode));
  else mark.removeAttribute('aria-pressed');
  accuse.textContent = playing ? '거짓말쟁이 지목' : status === 'won' ? '다음 사건 →' : '다시 심문 →';
  accuse.disabled = playing && (selected === null || honest.has(selected));
  drawThread();
}

function reset() {
  puzzle = generate(seed, episode);
  opened = new Set(puzzle.initial);
  flags = new Set();
  found = new Set();
  suspects = new Set();
  honest = new Set();
  trust = 3;
  selected = null;
  status = 'playing';
  markMode = false;
  pairs = [];
  pairIndex = 0;
  updatePairs();
  say(coordinate(puzzle.lead) + ' 봉인을 열거나 실로 묶인 증언을 대조하세요.');
  render();
}

function mistake(message) {
  trust--;
  if (trust <= 0) {
    status = 'lost';
    say('모든 신뢰를 잃었습니다. 사건을 다시 열어 증언을 대조하세요.');
    ambience(false);
  } else say(message + ' 신뢰 −1.');
  render([], 'miss');
  if (status === 'lost') accuse.focus();
}

function tapCell(cell) {
  if (status !== 'playing') return;
  if (markMode) {
    if (opened.has(cell) && !honest.has(cell)) {
      if (suspects.has(cell)) suspects.delete(cell);
      else suspects.add(cell);
      playCue('pin', pan(cell));
      say(coordinate(cell) + (suspects.has(cell) ? ' 의심 핀을 남겼습니다.' : ' 의심 핀을 지웠습니다.'));
    } else if (found.has(cell) || honest.has(cell)) {
      say('이미 확인한 증거입니다.');
    } else {
      if (flags.has(cell)) flags.delete(cell);
      else flags.add(cell);
      playCue('pin', pan(cell));
      say(coordinate(cell) + (flags.has(cell) ? ' 위험 표식을 남겼습니다.' : ' 위험 표식을 지웠습니다.'));
    }
    render();
    return;
  }
  if (flags.has(cell) || found.has(cell)) {
    say(flags.has(cell) ? '표식 모드에서 표식을 지우면 열 수 있어요.' : '이미 확인한 위험물입니다.');
    return;
  }
  if (puzzle.mines.includes(cell)) {
    playCue('miss', pan(cell));
    found.add(cell);
    updatePairs();
    mistake(coordinate(cell) + '에서 위험물이 드러났습니다.');
    return;
  }
  const existing = opened.has(cell);
  const pairCount = pairs.length;
  opened.add(cell);
  selected = cell;
  if (!existing || !pairs[pairIndex]?.includes(cell)) updatePairs(cell);
  const number = puzzle.numbers[cell];
  playCue(!existing && pairs.length > pairCount ? 'thread' : existing ? 'select' : 'reveal', pan(cell));
  say('“' + (captions[number] ?? '인접 구역에 ' + number + '개 있었어요.') + '”');
  render(existing ? [] : [cell]);
}

function accuseWitness() {
  if (selected === null || honest.has(selected)) return;
  if (selected !== puzzle.liar) {
    honest.add(selected);
    suspects.delete(selected);
    playCue('miss', pan(selected));
    mistake(coordinate(selected) + ' 증인은 사실대로 말했습니다.');
    return;
  }

  playCue('clear', pan(selected));
  status = 'won';
  const [x, y] = [selected % SIZE, Math.floor(selected / SIZE)];
  const fresh = CELLS.filter((cell) => !opened.has(cell) && !puzzle.mines.includes(cell))
    .sort((a, b) => Math.hypot(a % SIZE - x, Math.floor(a / SIZE) - y) -
      Math.hypot(b % SIZE - x, Math.floor(b / SIZE) - y));
  fresh.forEach((cell) => opened.add(cell));
  flags.clear();
  found = new Set(puzzle.mines);
  say('“사실은 ' + puzzle.corrected + '개였어요.” ' + coordinate(selected) + '의 위증이 밝혀졌습니다.');
  render(fresh, 'clear');
  accuse.focus();
}

byId('start').addEventListener('click', () => {
  playCue('start');
  ambience(true);
  title.close();
  buttons[puzzle.lead].focus({ preventScroll: true });
});
title.addEventListener('cancel', (event) => event.preventDefault());
nextPair.addEventListener('click', () => {
  pairIndex = (pairIndex + 1) % pairs.length;
  selected = pairs[pairIndex][0];
  playCue('thread', pan(selected));
  const number = puzzle.numbers[selected];
  say('“' + (captions[number] ?? '인접 구역에 ' + number + '개 있었어요.') + '”');
  render();
});
mark.addEventListener('click', () => {
  if (status !== 'playing') {
    playCue('start');
    ambience(true);
    reset();
    return;
  }
  playCue('pin');
  markMode = !markMode;
  say(markMode ? '봉인에는 위험 표식, 사진에는 의심 핀을 붙입니다.' : '증언을 봅니다. 폴라로이드를 선택하세요.');
  render();
});
accuse.addEventListener('click', () => {
  if (status === 'playing') accuseWitness();
  else {
    if (status === 'won') episode = episode >= 9999 ? 1 : episode + 1;
    playCue('start');
    ambience(true);
    reset();
  }
});
pause.addEventListener('click', () => {
  playCue('select');
  ambience(false);
  notes.showModal();
});
notes.addEventListener('close', () => ambience(status !== 'lost'));
byId('resume').addEventListener('click', () => notes.close());
byId('soundToggle').addEventListener('change', (event) => {
  setSound(event.target.checked);
  if (event.target.checked) playCue('select');
});
byId('vibrationToggle').addEventListener('change', (event) => setVibration(event.target.checked));
new ResizeObserver(drawThread).observe(board);
reset();
title.showModal();
