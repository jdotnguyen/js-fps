import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../core/validate.ts';
import creditsJson from '../data/episodes/ep01/credits.json' with { type: 'json' };
import ep02Json from '../data/episodes/ep02/credits.json' with { type: 'json' };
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
const ep02Entries = (title: string): CreditEntry[] => {
  const s = ep02.sections.find((x) => x.title === title);
  assert.ok(s && 'entries' in s, title);
  return s.entries;
};

test('Episode 2: the blackout cuts straight to the director card, with no episode card', () => {
  // The overlay skips the THALASSA card at the end of an episode (headline.slice(1)).
  assert.equal(ep02.headline[0]!.title, 'THALASSA');
  assert.equal(ep02.headline[1]!.eyebrow, 'DIRECTED & CREATED BY');
  for (const card of ep02.headline.slice(1)) assert.equal(card.title, 'JUSTIN NGUYEN');
  assert.ok(!ep02.headline.some((c) => c.eyebrow?.startsWith('EPISODE')), 'no episode card');
  assert.equal(ep02.postCredits, 'security_room');
});

test("Episode 2: Josh Burrill's likeness is credited, with Katie Heins'", () => {
  assert.deepEqual(ep02Entries('Likeness'), [
    { role: 'Research Scientist Dr. Josh Burrill', name: 'Josh Burrill' },
    { role: 'Security Chief Katie Heins', name: 'Katie Heins' },
  ]);
});

test('Episode 2: the music credits name only its tracks', () => {
  assert.deepEqual(ep02Entries('Original Music').map((c) => c.name), ['"Pressure"', '"TAG FM"']);
  const card = ep02.headline.find((c) => c.eyebrow === 'MUSIC & SOUND DESIGN');
  assert.equal(card?.subtitle, '"PRESSURE" · "TAG FM"');
  for (const other of ['LAB B', 'MEDICAL BAY', 'TAG FM 02']) assert.ok(!card.subtitle.includes(other), other);
});

test('Episode 2: model credits use accepted licences', () => {
  const s = ep02.sections.find((x) => x.title === '3D Models');
  assert.ok(s && 'models' in s);
  // CC BY-NC 4.0 is the Stalker body's (LostBoyz2078), already accepted for the Zombie Walk clips.
  const licences = new Set(['CC BY 4.0', 'CC0', 'Sketchfab Standard', 'CC BY-NC 4.0']);
  for (const m of s.models) assert.ok(licences.has(m.licence), `${m.asset}: ${m.licence}`);
});
