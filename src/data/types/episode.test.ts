import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { episodeDir, episodeIds } from '../contentFolders.ts';
import { levelFileIds } from '../levels/readLevel.ts';
import { episodeOfLevel, nextEpisode, validateEpisodes } from './episode.ts';
import { STOCK_AMMO } from '../../game/loadout.ts';
import { MAX_HP } from '../../actors/vitals.ts';

const files = (): Record<string, unknown> =>
  Object.fromEntries(episodeIds().map((id) => [`data/episodes/${id}/episode.json`, JSON.parse(readFileSync(new URL('episode.json', episodeDir(id)), 'utf8'))]));

test('episodes: the shipped manifests validate with both episodes playable in number order', () => {
  const list = validateEpisodes(files(), new Set(levelFileIds()));
  assert.deepEqual(list.map((e) => [e.id, e.number, e.status]), [['ep01', 1, 'playable'], ['ep02', 2, 'playable']]);
  assert.equal(list[0]!.title, 'Thalassa Deep');
  assert.equal(list[0]!.level, 'slice01');
  assert.deepEqual(list[0]!.card, { title: 'EPISODE 1', sub: 'THALASSA DEEP', s: 4 });
  assert.equal(list[1]!.level, 'research_wing');
  assert.equal(list[1]!.coldOpen, true);
  assert.equal(list[1]!.openingCinematic, 'sub_descent');
  assert.deepEqual(list[1]!.startLoadout, { weapons: ['pistol'], ammo: { pistol: STOCK_AMMO.pistol }, health: MAX_HP, items: [] });
  assert.equal(nextEpisode(list, 'ep01')?.id, 'ep02');
  assert.equal(nextEpisode(list, 'ep02'), null);
  // A developer URL names a level: it plays as the episode that starts there, so its ending rolls that episode's credits.
  assert.equal(episodeOfLevel(list, 'research_wing')?.id, 'ep02');
  assert.equal(episodeOfLevel(list, 'slice01')?.id, 'ep01');
  assert.equal(episodeOfLevel(list, 'kit_test'), null);
});

test("episodes: Episode 1's stock loadout is what a new game gives today (D11)", () => {
  const ep01 = validateEpisodes(files())[0]!;
  assert.deepEqual(ep01.startLoadout, { weapons: ['pistol'], ammo: { pistol: STOCK_AMMO.pistol }, health: MAX_HP, items: [] });
});

test('episodes: the D1 checks fail with a readable path', () => {
  const ok = JSON.parse(readFileSync(new URL('episode.json', episodeDir('ep01')), 'utf8')) as Record<string, unknown>;
  const soon = { id: 'ep02', number: 2, title: 'Soon', status: 'comingSoon', art: 'a.webp' };
  const one = (raw: unknown, extra: Record<string, unknown> = {}) => validateEpisodes({ 'data/episodes/ep01/episode.json': raw, ...extra }, new Set(['slice01']));
  assert.throws(() => one({ ...ok, level: 'nope' }), /level: no level "nope"/);
  assert.throws(() => one({ ...ok, card: undefined }), /card: a playable episode needs one/);
  assert.throws(() => one({ ...ok, id: 'ep09' }), /does not match its folder "ep01"/);
  assert.throws(() => one(ok, { 'data/episodes/ep02/episode.json': { ...soon, level: 'slice01' } }), /level: a Coming soon episode has none/);
  assert.throws(() => one(ok, { 'data/episodes/ep03/episode.json': { ...soon, id: 'ep03', number: 3 } }), /without gaps or repeats, expected 2, got 3/);
  assert.throws(() => one({ ...ok, number: 2 }), /expected 1, got 2/);
});

test("episodes: the player's body names a cast look, on playable episodes only (first-person-body spec, player-body-in-game D4)", () => {
  const ok = JSON.parse(readFileSync(new URL('episode.json', episodeDir('ep01')), 'utf8')) as Record<string, unknown>;
  const soon = { id: 'ep02', number: 2, title: 'Soon', status: 'comingSoon', art: 'a.webp' };
  const one = (raw: unknown, extra: Record<string, unknown> = {}) => validateEpisodes({ 'data/episodes/ep01/episode.json': raw, ...extra });
  assert.equal(validateEpisodes(files())[0]!.playerBody, 'jay', 'Episode 1 is played as Jay');
  assert.equal(one({ ...ok, playerBody: 'heins' })[0]!.playerBody, 'heins', 'any named look will do');
  assert.equal(one({ ...ok, playerBody: undefined })[0]!.playerBody, undefined, 'none: no body');
  assert.throws(() => one({ ...ok, playerBody: 'nobody' }), /ep01\/episode\.json > playerBody: no named look "nobody"/);
  assert.throws(() => one({ ...ok, playerBody: 'toString' }), /playerBody: no named look "toString"/);
  assert.throws(() => one({ ...ok, playerBody: 'security' }), /playerBody: no named look "security"/, 'a generic crew look is not a named character');
  assert.throws(() => one(ok, { 'data/episodes/ep02/episode.json': { ...soon, playerBody: 'heins' } }), /ep02\/episode\.json > playerBody: a Coming soon episode has none/);
});

test('episodes: an episode may name an opening cinematic, a Coming soon one too', () => {
  const soon = { id: 'ep02', number: 2, title: 'Soon', status: 'comingSoon', art: 'a.webp' };
  const ok = JSON.parse(readFileSync(new URL('episode.json', episodeDir('ep01')), 'utf8')) as Record<string, unknown>;
  const list = validateEpisodes(
    { 'data/episodes/ep01/episode.json': { ...ok, openingCinematic: 'sub_descent' }, 'data/episodes/ep02/episode.json': { ...soon, coldOpen: true, openingCinematic: 'sub_descent' } },
    new Set(['slice01']),
  );
  assert.deepEqual(list.map((e) => e.openingCinematic), ['sub_descent', 'sub_descent']);
  assert.throws(() => validateEpisodes({ 'data/episodes/ep01/episode.json': { ...ok, openingCinematic: 3 } }, new Set(['slice01'])), /openingCinematic/);
});
