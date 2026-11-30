import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../core/validate.ts';
import creditsJson from '../data/episodes/ep01/credits.json' with { type: 'json' };
import { validateCredits, type CreditEntry, type ModelCredit } from '../data/types/credits.ts';

// Episode 1's credits (data/episodes/ep01/credits.json, episode-content-folders D4).
const credits = validate(validateCredits, creditsJson, 'data/episodes/ep01/credits.json');
const HEADLINE = credits.headline;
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

test('only the opening headline cards credit Justin Nguyen', () => {
  assert.ok(HEADLINE.length >= 2);
  const nonTitleHeadlines = HEADLINE.slice(1);
  for (const card of nonTitleHeadlines) {
    assert.equal(card.title, 'JUSTIN NGUYEN');
  }
});

test('music credits list all original tracks and scores', () => {
  const names = entries('Original Music').map((c) => c.name);
  assert.deepEqual(names, ['"Pressure"', '"Lab B"', '"Medical Bay"', '"TAG FM"', '"TAG FM 02"']);
  const musicCard = HEADLINE.find((c) => c.eyebrow === 'MUSIC & SOUND DESIGN');
  assert.ok(musicCard?.subtitle);
  for (const title of ['PRESSURE', 'LAB B', 'MEDICAL BAY', '"TAG FM"', 'TAG FM 02']) {
    assert.ok(musicCard.subtitle.includes(title), `expected ${title} in ${musicCard.subtitle}`);
  }
});

test('likeness credits include Katie Heins and August Giles', () => {
  const names = entries('Likeness').map((c) => c.name);
  assert.deepEqual(names, ['Katie Heins', 'August Giles']);
});

test('model, texture, and audio credits cover third-party assets from CREDITS.md', () => {
  // 28: the Zombie Walk mesh was removed and its credit moved to the animations (CREDITS.md "Animations").
  assert.equal(models().length, 28);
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
