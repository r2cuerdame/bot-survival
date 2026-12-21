import assert from 'node:assert/strict';
import { CELLS, MODES, contradictions, generate, neighbors, solve, testimony } from '../puzzle.mjs';

assert.equal(solve({ clues: [{ cell: 0, number: 2 }], total: 0, mode: 'plus' }).kind, 'none');
assert.deepEqual(solve({ clues: [{ cell: 0, number: 1 }], total: 0, mode: 'plus' }), {
  kind: 'unique', solutions: [{ liar: 0, mines: [] }],
});
const multiple = solve({ clues: [], total: 0, mode: 'plus' });
assert.equal(multiple.kind, 'multiple');
assert.equal(multiple.solutions.length, 2);
assert.notEqual(multiple.solutions[0].liar, multiple.solutions[1].liar);
assert.equal(solve({ clues: [{ cell: 0, number: 0 }], total: 1, mode: 'zero', danger: [0] }).kind, 'none');
assert.equal(solve({ clues: [], total: 0, mode: 'diagonal' }).kind, 'none');
assert.throws(() => solve({ clues: [{ cell: 36, number: 2 }], total: 1, mode: 'plus' }), RangeError);

const truthPair = [{ cell: 0, number: 1 }, { cell: 1, number: 3 }];
assert.deepEqual(contradictions(truthPair, 1), [[0, 1]]);
assert.deepEqual(contradictions([{ cell: 0, number: 1 }, { cell: 1, number: 1 }], 1), []);

function choose(items, amount, prefix = []) {
  if (amount === 0) return [prefix];
  return items.flatMap((item, index) => choose(items.slice(index + 1), amount - 1, [...prefix, item]));
}

for (const mode of MODES) {
  for (const sample of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const unknown = Array.from({ length: 6 }, (_, i) => sample * 3 + i);
    const safe = CELLS.filter((cell) => !unknown.includes(cell));
    const clues = safe.slice(sample, sample + 4).map((cell) => ({ cell, number: (cell + sample) % 3 }));
    const danger = [unknown[0]];
    const total = sample % 2 + 1;
    const honest = safe.slice(-3);
    const expected = [];
    for (const rest of choose(unknown.slice(1), total - danger.length)) {
      const mines = new Set([...danger, ...rest]);
      for (const liar of CELLS.filter((cell) => !mines.has(cell) && !honest.includes(cell))) {
        if (testimony(liar, mines, true, mode) === testimony(liar, mines, false, mode)) continue;
        if (clues.every(({ cell, number }) => number === testimony(cell, mines, liar === cell, mode))) {
          expected.push({ liar, mines: [...mines] });
        }
      }
    }
    const result = solve({ clues, mode, total, safe, danger, honest });
    assert.equal(result.kind, ['none', 'unique', 'multiple'][Math.min(expected.length, 2)]);
    for (const solution of result.solutions) assert.ok(expected.some((item) =>
      item.liar === solution.liar && item.mines.join(',') === solution.mines.join(',')));
  }
}

let generated = 0;
for (const episode of [1, 5, 6, 10, 11, 15, 16]) {
  for (const seed of ['district-1', '밤비', '', '0', ...Array.from({ length: 96 }, (_, i) => 'case-' + i)]) {
    const board = generate(seed, episode);
    const repeat = generate(seed, episode);
    assert.deepEqual(repeat, board);
    const clues = board.initial.map((cell) => ({ cell, number: board.numbers[cell] }));
    const result = solve({ clues, total: board.total, mode: board.mode });
    assert.deepEqual(result, { kind: 'unique', solutions: [{ liar: board.liar, mines: board.mines }] });
    assert.equal(board.mines.length, board.total);
    const mines = new Set(board.mines);
    const falseCells = CELLS.filter((cell) => !mines.has(cell) &&
      neighbors[cell].filter((other) => mines.has(other)).length !== board.numbers[cell]);
    assert.deepEqual(falseCells, [board.liar]);
    assert.ok(!board.initial.includes(board.lead) && !mines.has(board.lead));
    const pairs = contradictions(clues, board.total);
    assert.ok(pairs.length >= 2 && pairs.every((pair) => pair.includes(board.liar)));
    generated++;
  }
}
console.log('PASS 6 solver fixtures, 24 independently enumerated cases, ' + generated + ' reproducible seeds');
