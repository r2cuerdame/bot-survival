export const SIZE = 6;
export const CELLS = Array.from({ length: SIZE ** 2 }, (_, cell) => cell);
export const MODES = ['plus', 'zero', 'diagonal'];

const col = (cell) => cell % SIZE;
const row = (cell) => Math.floor(cell / SIZE);
export const coordinate = (cell) => `${'ABCDEF'[col(cell)]}${row(cell) + 1}`;
export const neighbors = CELLS.map((cell) => CELLS.filter((other) =>
  cell !== other && Math.abs(row(cell) - row(other)) <= 1 && Math.abs(col(cell) - col(other)) <= 1));
const diagonals = neighbors.map((adjacent, cell) => adjacent.filter((other) =>
  row(cell) !== row(other) && col(cell) !== col(other)));
const orthogonal = neighbors.map((adjacent, cell) => adjacent.filter((other) => !diagonals[cell].includes(other)));

function count(cells, mines) {
  return cells.filter((cell) => mines.has(cell)).length;
}

export function testimony(cell, mines, lies, mode) {
  const actual = count(neighbors[cell], mines);
  if (!lies) return actual;
  if (mode === 'plus') return actual + 1;
  if (mode === 'zero') return 0;
  return count(diagonals[cell], mines);
}

function rule(cells, minimum, maximum = minimum) {
  return { cells, minimum, maximum };
}

function liarRules({ cell, number }, mode) {
  if (mode === 'plus') return [rule(neighbors[cell], number - 1)];
  if (mode === 'zero') return number === 0 ? [rule(neighbors[cell], 1, neighbors[cell].length)] : null;
  return [rule(diagonals[cell], number), rule(orthogonal[cell], 1, orthogonal[cell].length)];
}

export function solve({ clues, total, mode, safe = [], danger = [], honest = [] }) {
  if (!MODES.includes(mode) || !Number.isInteger(total) || total < 0 || total >= CELLS.length ||
    clues.some(({ cell, number }) => !CELLS.includes(cell) || !Number.isInteger(number) || number < 0) ||
    new Set(clues.map(({ cell }) => cell)).size !== clues.length ||
    [...safe, ...danger, ...honest].some((cell) => !CELLS.includes(cell))) {
    throw new RangeError('Invalid case evidence');
  }

  const fixed = new Map([...safe, ...honest, ...clues.map(({ cell }) => cell)].map((cell) => [cell, 0]));
  const solutions = [];
  if (danger.some((cell) => fixed.has(cell))) return { kind: 'none', solutions };
  for (const cell of danger) fixed.set(cell, 1);

  for (const liar of CELLS) {
    if (fixed.get(liar) === 1 || honest.includes(liar)) continue;
    const liarClue = clues.find(({ cell }) => cell === liar);
    const special = liarClue ? liarRules(liarClue, mode) : [];
    if (!special) continue;

    const known = new Map(fixed).set(liar, 0);
    const rules = [
      rule(CELLS, total),
      ...clues.filter(({ cell }) => cell !== liar).map(({ cell, number }) => rule(neighbors[cell], number)),
      ...special,
    ].map(({ cells, minimum, maximum }) => {
      const preset = cells.reduce((sum, cell) => sum + (known.get(cell) ?? 0), 0);
      const unknown = cells.filter((cell) => !known.has(cell));
      return { unknown, minimum: minimum - preset, maximum: maximum - preset, used: 0, remaining: unknown.length };
    });
    if (rules.some(({ minimum, maximum, remaining }) => maximum < 0 || minimum > remaining)) continue;

    const byCell = CELLS.map((cell) => rules.filter(({ unknown }) => unknown.includes(cell)));
    const variables = CELLS.filter((cell) => !known.has(cell))
      .sort((a, b) => byCell[b].length - byCell[a].length);
    const mines = danger.slice();

    function visit(index) {
      if (solutions.length === 2) return;
      if (index === variables.length) {
        if (!liarClue && testimony(liar, new Set(mines), true, mode) ===
          testimony(liar, new Set(mines), false, mode)) return;
        solutions.push({ liar, mines: [...new Set(mines)].sort((a, b) => a - b) });
        return;
      }
      const cell = variables[index];
      const affected = byCell[cell];
      for (const value of [0, 1]) {
        for (const constraint of affected) {
          constraint.remaining--;
          constraint.used += value;
        }
        if (affected.every(({ used, remaining, minimum, maximum }) => used <= maximum && used + remaining >= minimum)) {
          if (value) mines.push(cell);
          visit(index + 1);
          if (value) mines.pop();
        }
        for (const constraint of affected) {
          constraint.remaining++;
          constraint.used -= value;
        }
      }
    }

    visit(0);
    if (solutions.length === 2) return { kind: 'multiple', solutions };
  }
  return { kind: solutions.length ? 'unique' : 'none', solutions };
}

export function contradictions(clues, total, danger = []) {
  const opened = new Set(clues.map(({ cell }) => cell));
  const knownMines = new Set(danger);
  const available = CELLS.filter((cell) => !opened.has(cell) && !knownMines.has(cell));
  const pairs = [];
  for (const [index, a] of clues.entries()) {
    for (const b of clues.slice(index + 1)) {
      const first = neighbors[a.cell].filter((cell) => available.includes(cell));
      const second = neighbors[b.cell].filter((cell) => available.includes(cell));
      const overlap = first.filter((cell) => second.includes(cell)).length;
      if (!neighbors[a.cell].some((cell) => neighbors[b.cell].includes(cell))) continue;
      const outside = available.length - first.length - second.length + overlap;
      const needA = a.number - count(neighbors[a.cell], knownMines);
      const needB = b.number - count(neighbors[b.cell], knownMines);
      const onlyA = first.length - overlap;
      const onlyB = second.length - overlap;
      const left = total - knownMines.size;
      const minBoth = Math.max(0, needA - onlyA, needB - onlyB, needA + needB - left);
      const maxBoth = Math.min(overlap, needA, needB, needA + needB + outside - left);
      if (minBoth > maxBoth) pairs.push([a.cell, b.cell]);
    }
  }
  return pairs;
}

function seededRandom(seed, episode) {
  let state = 2166136261;
  for (const character of `v1|${seed}|${episode}`) {
    state = Math.imul(state ^ character.codePointAt(0), 16777619) >>> 0;
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function generate(seed, episode = 1) {
  if (!Number.isSafeInteger(episode) || episode < 1) throw new RangeError('Invalid episode');
  const random = seededRandom(String(seed), episode);
  const mode = MODES[Math.floor((episode - 1) / 5) % MODES.length];
  const total = episode <= 5 ? 6 : 7;

  for (let attempt = 0; attempt < 512; attempt++) {
    const layout = shuffle(CELLS, random);
    const mines = new Set(layout.slice(0, total));
    const witnesses = layout.slice(total);
    const trueCount = (cell) => testimony(cell, mines, false, mode);
    const falseCount = (cell) => testimony(cell, mines, true, mode);
    const liar = witnesses.find((cell) => {
      const actual = trueCount(cell);
      return actual !== falseCount(cell) && actual > 0 && actual < neighbors[cell].length &&
        falseCount(cell) < neighbors[cell].length && neighbors[cell].length === 8;
    });
    if (liar === undefined) continue;
    const clues = witnesses.map((cell) => ({ cell, number: cell === liar ? falseCount(cell) : trueCount(cell) }));
    for (const size of [17, 19, 21, 23]) {
      const initial = clues.filter(({ cell }) => cell !== liar).slice(0, size - 1);
      initial.push(clues.find(({ cell }) => cell === liar));
      initial.sort((a, b) => a.cell - b.cell);
      const pairs = contradictions(initial, total);
      if (!pairs.length || pairs.length > 7 || new Set(pairs.flat()).size < 3) continue;
      const result = solve({ clues: initial, total, mode });
      if (result.kind !== 'unique' || result.solutions[0].liar !== liar ||
        result.solutions[0].mines.some((cell) => !mines.has(cell))) continue;

      const open = new Set(initial.map(({ cell }) => cell));
      const lead = witnesses.find((cell) => !open.has(cell) && neighbors[cell].includes(liar));
      if (lead === undefined) continue;
      return {
        seed: String(seed), episode, mode, total, liar, lead,
        mines: result.solutions[0].mines,
        initial: initial.map(({ cell }) => cell),
        numbers: CELLS.map((cell) => mines.has(cell) ? null : cell === liar ? falseCount(cell) : trueCount(cell)),
        corrected: trueCount(liar),
      };
    }
  }
  throw new Error('No verified layout found for this seed and episode');
}
