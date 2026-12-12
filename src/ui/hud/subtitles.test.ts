/** Clue words in subtitles: the `*word*` parse (examine-objects D11). */
import { test } from 'node:test';
import assert from 'node:assert/strict';

// subtitles.ts builds nodes only when asked, so the pure parser needs no DOM.
const { parseClues } = await import('./subtitles.ts');

test('a pair becomes a clue run between plain runs', () => {
  assert.deepEqual(parseClues('Turn the *cap* slowly'), [
    { text: 'Turn the ', clue: false },
    { text: 'cap', clue: true },
    { text: ' slowly', clue: false },
  ]);
});

test('text without asterisks is one plain run, and empty text has none', () => {
  assert.deepEqual(parseClues('Nothing here'), [{ text: 'Nothing here', clue: false }]);
  assert.deepEqual(parseClues(''), []);
});

test('an unpaired asterisk stays as written', () => {
  assert.deepEqual(parseClues('Level *3 only'), [{ text: 'Level *3 only', clue: false }]);
  assert.deepEqual(parseClues('a * b * c'), [{ text: 'a * b * c', clue: false }]);
});

test('an unpaired asterisk before a real pair does not swallow the text between', () => {
  assert.deepEqual(parseClues('Level *3 and *cap* only'), [
    { text: 'Level *3 and ', clue: false },
    { text: 'cap', clue: true },
    { text: ' only', clue: false },
  ]);
});

test('several pairs each become a clue run', () => {
  assert.deepEqual(
    parseClues('*worn* digits and a *polished* catch').filter((r) => r.clue).map((r) => r.text),
    ['worn', 'polished'],
  );
});

test('adjacent pairs have no plain run between them', () => {
  assert.deepEqual(parseClues('*a**b*'), [
    { text: 'a', clue: true },
    { text: 'b', clue: true },
  ]);
});
