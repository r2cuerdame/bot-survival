'use strict';

const { groups, records, suspects, explanations, exclusion, matches } = globalThis.caseFile;
const read = new Set();
const ruledOut = new Set();
const drawers = document.querySelector('#drawers');
const cards = document.querySelector('#suspects');
const sheet = document.querySelector('#sheet');
const sheetTitle = document.querySelector('#sheet-title');
const sheetBody = document.querySelector('#sheet-body');
const accuse = document.querySelector('#accuse');
let solved = false;
let returnFocus;

function button(label, action, className = '') {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.className = className;
  element.addEventListener('click', action);
  return element;
}

function paragraph(content, className = '') {
  const element = document.createElement('p');
  element.textContent = content;
  element.className = className;
  return element;
}

function updateCounts() {
  document.querySelector('#read-count').textContent = `${read.size}/${records.length} 열람`;
  document.querySelector('#remaining').textContent = solved ? '사건 해결' : `${suspects.length - ruledOut.size}명 남음`;
  document.querySelector('#action-hint').textContent = solved ? '수사가 끝났습니다.' : ruledOut.size === 3 ? '남은 용의자의 두 진술을 대조하세요.' : read.size ? '두 기록을 맞대어 알리바이를 확인하세요.' : '서랍을 열어 첫 단서를 읽으세요.';
  accuse.disabled = !solved && ruledOut.size !== suspects.length - 1;
  accuse.textContent = solved ? '수사 기록 보기' : '범인 지목';
}

function populateCards() {
  cards.replaceChildren();
  for (const suspect of suspects) {
    const cleared = ruledOut.has(suspect.id);
    const card = document.createElement('article');
    card.className = 'suspect';
    card.dataset.state = cleared ? 'cleared' : solved ? 'culprit' : 'open';
    const image = document.createElement('img');
    image.src = `../assets/${suspect.portrait}`;
    image.alt = '';
    image.width = 52;
    image.height = 52;
    const profile = document.createElement('div');
    const name = document.createElement('h3');
    name.textContent = suspect.name;
    profile.append(name, paragraph(cleared ? '소거 완료' : solved ? '지목 확인' : suspect.job));
    const action = button(cleared ? '근거 보기' : '소거 검토', () => openProof(suspect));
    action.setAttribute('aria-label', `${suspect.name} ${action.textContent}`);
    action.id = `action-${suspect.id}`;
    action.disabled = solved;
    card.append(image, profile, action);
    cards.append(card);
  }
  updateCounts();
}

function openSheet(title, focusTarget = document.activeElement) {
  returnFocus = focusTarget;
  sheetTitle.textContent = title;
  sheetBody.replaceChildren();
  sheet.showModal();
  sheet.scrollTop = 0;
}

function openRecords(group) {
  openSheet(group.title);
  const template = document.querySelector('#record-template');
  for (const record of records.filter(item => item.group === group.id)) {
    const entry = template.content.firstElementChild.cloneNode(true);
    entry.dataset.record = record.id;
    entry.querySelector('.record-title').textContent = record.title;
    entry.querySelector('.record-meta').textContent = `${record.source}${read.has(record.id) ? ' · 열람함' : ''}`;
    entry.querySelector('p').textContent = record.text;
    entry.addEventListener('toggle', () => {
      if (!entry.open) return;
      read.add(record.id);
      entry.querySelector('.record-meta').textContent = `${record.source} · 열람함`;
      updateCounts();
    });
    sheetBody.append(entry);
  }
}

function openProof(suspect, isAccusation = false) {
  openSheet(isAccusation ? `${suspect.name} 지목` : `${suspect.name} 소거 검토`);
  if (ruledOut.has(suspect.id)) {
    sheetBody.append(paragraph(explanations[suspect.id], 'result-copy'));
    sheetBody.append(button('소거 취소', () => {
      ruledOut.delete(suspect.id);
      populateCards();
      returnFocus = document.querySelector(`#action-${suspect.id}`);
      sheet.close();
    }, 'primary wide'));
    return;
  }

  const selected = new Set();
  const choices = document.createElement('div');
  choices.className = 'choices';
  const status = paragraph('0/2 선택', 'proof-status');
  status.setAttribute('aria-live', 'polite');
  const confirm = button(isAccusation ? '지목 확정' : '소거 확정', () => {
    const expected = isAccusation ? suspect.contradiction : exclusion(suspect);
    if (!matches(expected, selected)) {
      status.textContent = isAccusation ? '같은 출입에 관해 서로 다른 말을 한 두 기록을 고르세요.' : '두 기록만으로는 이 사람을 소거할 수 없습니다.';
      return;
    }
    if (isAccusation) {
      solved = true;
      populateCards();
      showResult(suspect);
    } else {
      ruledOut.add(suspect.id);
      populateCards();
      returnFocus = !accuse.disabled ? accuse : document.querySelector(`#action-${suspect.id}`);
      sheetTitle.textContent = `${suspect.name} 소거 완료`;
      sheetBody.replaceChildren(paragraph(explanations[suspect.id], 'result-copy'), button('수사 계속', () => sheet.close(), 'primary wide'));
      sheetBody.lastElementChild.focus();
    }
  }, 'primary wide');
  confirm.disabled = true;

  for (const record of records.filter(item => read.has(item.id))) {
    const choice = button(record.title, () => {
      if (selected.has(record.id)) selected.delete(record.id);
      else if (selected.size < 2) selected.add(record.id);
      for (const item of choices.children) {
        const active = selected.has(item.dataset.record);
        item.setAttribute('aria-pressed', String(active));
        item.disabled = selected.size === 2 && !active;
      }
      status.textContent = `${selected.size}/2 선택`;
      confirm.disabled = selected.size !== 2;
    });
    choice.dataset.record = record.id;
    choice.setAttribute('aria-pressed', 'false');
    choices.append(choice);
  }

  const prompt = isAccusation ? '출입 진술이 서로 어긋나는 기록 두 개를 고르세요.' : '사건 시각에 범행이 불가능했음을 보여 주는 기록 두 개를 고르세요.';
  sheetBody.append(paragraph(prompt, 'sheet-intro'));
  if (choices.childElementCount < 2) {
    sheetBody.append(paragraph('증거 서랍에서 기록을 두 개 이상 읽어 주세요.', 'result-copy'));
    return;
  }
  sheetBody.append(choices, status, confirm);
}

function showResult(suspect) {
  if (!sheet.open) openSheet('사건 해결');
  sheetTitle.textContent = `사건 해결 · ${suspect.name}`;
  returnFocus = accuse;
  const reasoning = document.createElement('ol');
  reasoning.className = 'reasoning';
  for (const item of suspects) {
    if (item === suspect) continue;
    const line = document.createElement('li');
    line.textContent = explanations[item.id];
    reasoning.append(line);
  }
  const reset = button('다시 수사하기', () => {
    read.clear();
    ruledOut.clear();
    solved = false;
    populateCards();
    returnFocus = drawers.firstElementChild;
    sheet.close();
  }, 'primary wide');
  sheetBody.replaceChildren(paragraph(explanations[suspect.id], 'result-copy'), reasoning, reset);
  reset.focus();
}

for (const group of groups) {
  drawers.append(button(group.title, () => openRecords(group)));
}

accuse.addEventListener('click', () => {
  const suspect = suspects.find(item => !ruledOut.has(item.id));
  if (solved) showResult(suspect);
  else openProof(suspect, true);
});
document.querySelector('#close-sheet').addEventListener('click', () => sheet.close());
sheet.addEventListener('close', () => returnFocus?.focus());
populateCards();
