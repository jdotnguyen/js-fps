import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../core/validate.ts';
import ep01Credits from '../episodes/ep01/credits.json' with { type: 'json' };
import { validateCredits } from './credits.ts';

const FILE = 'data/episodes/ep01/credits.json';

test("credits: Episode 1's credits validate, open on the logo and roll in the shipped order", () => {
  const c = validate(validateCredits, ep01Credits, FILE);
  assert.equal(c.headline[0]!.title, 'THALASSA');
  assert.deepEqual(c.sections.map((s) => s.title), ['Original Music', 'Likeness', '3D Models', 'Motion Capture', 'Textures & Surface Materials', 'Additional Audio']);
  assert.equal(c.postCredits, 'topside_call');
});

test('credits: a bad file fails with a readable path', () => {
  const ok = { headline: [{ title: 'T' }], sections: [] };
  assert.throws(() => validate(validateCredits, { ...ok, headline: [] }, FILE), /headline: needs at least the logo card/);
  assert.throws(() => validate(validateCredits, { ...ok, sections: [{ title: 'A', entries: [], models: [] }] }, FILE), /sections\[0\]: a section has either/);
  assert.throws(() => validate(validateCredits, { ...ok, sections: [{ title: 'A', entries: [{ role: 'r' }] }] }, FILE), /entries\[0\] > name/);
  assert.throws(() => validate(validateCredits, { ...ok, sections: [{ title: 'A', entries: [] }, { title: 'A', entries: [] }] }, FILE), /appears twice/);
  assert.throws(() => validate(validateCredits, { ...ok, extra: 1 }, FILE), /extra: unknown field/);
});
