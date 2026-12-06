import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../core/validate.ts';
import creditsJson from '../data/episodes/ep01/credits.json' with { type: 'json' };
import ep02Json from '../data/episodes/ep02/credits.json' with { type: 'json' };
import { validateCredits, type CreditEntry, type ModelCredit } from '../data/types/credits.ts';

// Episode 1's credits (data/episodes/ep01/credits.json, episode-content-folders D4).
const credits = validate(validateCredits, creditsJson, 'data/episodes/ep01/credits.json');
const entries = (title: string): CreditEntry[] => {
  const s = credits.sections.find((x) => x.title === title);
  assert.ok(s && 'entries' in s, title);
  return s.entries;
};
const models = (): ModelCredit[] => {
  const s = credits.sections.find((x) => x.title === '3D Models');
  assert.ok(s && 'models' in s);
  return s.models;
};

test('model, texture, and audio credits cover third-party assets from CREDITS.md', () => {
  // 33: the Zombie Walk mesh's credit moved to the animations (CREDITS.md "Animations"); the Benelli viewmodel added
  // (ca83b52); the office and security crew bodies and the Juggernaut added and the lab sandbox dropped, as the usage
  // check found (ep02-ending-and-credits 6.3).
  assert.equal(models().length, 33);
  // Accepted by name: a new licence has to be agreed and added here (Sketchfab Standard is the post-credits loft's).
  const licences = new Set(['CC BY 4.0', 'CC0', 'Sketchfab Standard']);
  for (const m of models()) {
    assert.ok(m.asset.length > 0);
    assert.ok(m.author.length > 0);
    assert.ok(licences.has(m.licence), m.licence);
    assert.ok(m.usedAs.length > 0);
  }
  assert.equal(entries('Textures & Surface Materials').length, 3);
  assert.equal(entries('Additional Audio').length, 1);
});

// Episode 2's credits (ep02-ending-and-credits D9).
const ep02 = validate(validateCredits, ep02Json, 'data/episodes/ep02/credits.json');

test('Episode 2: model credits use accepted licences', () => {
  const s = ep02.sections.find((x) => x.title === '3D Models');
  assert.ok(s && 'models' in s);
  // CC BY-NC 4.0 is the Stalker body's (LostBoyz2078), already accepted for the Zombie Walk clips.
  const licences = new Set(['CC BY 4.0', 'CC0', 'Sketchfab Standard', 'CC BY-NC 4.0']);
  for (const m of s.models) assert.ok(licences.has(m.licence), `${m.asset}: ${m.licence}`);
});
