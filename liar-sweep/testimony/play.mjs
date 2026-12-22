import { findSolutions, rooms, suspects, testimonies } from './case.mjs';

const $ = selector => document.querySelector(selector);

const solutions = findSolutions();
if (solutions.length !== 1) throw new Error('The case needs exactly one solution.');
const [solution] = solutions;

function element(tag, content) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  return node;
}

const roomRow = element('tr');
const label = element('th', '용의자');
label.scope = 'col';
roomRow.append(label);
for (const room of rooms) {
  const header = element('th', room.name);
  header.scope = 'col';
  roomRow.append(header);
}
$('#rooms').append(roomRow);

for (const suspect of suspects) {
  const row = element('tr');
  const header = element('th');
  header.scope = 'row';
  const polaroid = element('span');
  polaroid.className = 'polaroid';
  const portrait = element('img');
  portrait.src = '../assets/' + suspect.portrait;
  portrait.alt = '';
  polaroid.append(portrait);
  header.append(polaroid, element('span', suspect.name));
  row.append(header);

  for (const room of rooms) {
    const cell = element('td');
    const button = element('button', '×');
    button.type = 'button';
    button.setAttribute('aria-label', suspect.name + ' · ' + room.name + ' 제외');
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const pressed = button.getAttribute('aria-pressed') === 'true';
      button.setAttribute('aria-pressed', String(!pressed));
    });
    cell.append(button);
    row.append(cell);
  }
  $('#grid').append(row);
}

for (const testimony of testimonies) {
  const item = element('li');
  const speaker = suspects.find(person => person.id === testimony.speaker);
  item.append(element('b', speaker.name), element('q', testimony.quote));
  $('#testimonies').append(item);
}

function addChoices(container, name, options) {
  for (const option of options) {
    const label = element('label');
    const input = element('input');
    input.type = 'radio';
    input.name = name;
    input.value = option.id;
    label.append(input, element('span', option.name));
    container.append(label);
  }
}

addChoices($('#suspect-options'), 'culprit', suspects);
addChoices($('#room-options'), 'room', rooms);

const dialog = $('#accusation');
const form = $('#accusation-form');
const accuse = $('#accuse');
const submit = $('#submit-accusation');
const feedback = $('#feedback');
const verdict = $('#verdict');

accuse.addEventListener('click', () => {
  form.reset();
  feedback.textContent = '';
  submit.disabled = true;
  dialog.showModal();
});

$('#close-accusation').addEventListener('click', () => dialog.close());

form.addEventListener('change', () => {
  const choices = new FormData(form);
  submit.disabled = !choices.has('culprit') || !choices.has('room');
  feedback.textContent = '';
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const choices = new FormData(form);
  if (choices.get('culprit') !== solution.culprit || choices.get('room') !== solution.room) {
    feedback.textContent = '지목이 빗나갔어요. 다시 고르거나 표에서 증언을 비교하세요.';
    return;
  }

  dialog.close();
  accuse.hidden = true;
  const culprit = suspects.find(person => person.id === solution.culprit);
  const place = rooms.find(room => room.id === solution.room);
  $('#explanation').textContent = culprit.name + ' · ' + place.name +
    '. 세라는 보관실, 해인은 음향실에 있었습니다. 세라가 음향실에 있었다는 윤서의 말만 거짓입니다.';
  verdict.hidden = false;
  verdict.querySelector('h2').focus();
});

const nextHint = $('#next-hint');
const showNext = $('#show-next');
showNext.addEventListener('click', () => {
  nextHint.hidden = !nextHint.hidden;
  showNext.setAttribute('aria-expanded', String(!nextHint.hidden));
  showNext.textContent = nextHint.hidden ? '한 번 더 비교' : '추가 힌트 접기';
});

$('#restart').addEventListener('click', () => {
  verdict.hidden = true;
  for (const button of document.querySelectorAll('#grid button[aria-pressed="true"]')) {
    button.setAttribute('aria-pressed', 'false');
  }
  $('#hint').open = false;
  if (!nextHint.hidden) showNext.click();
  accuse.hidden = false;
  $('#board-title').scrollIntoView({ block: 'start' });
  $('#grid button').focus({ preventScroll: true });
});
