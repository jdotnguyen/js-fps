import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { episodeDir, episodeIds } from '../contentFolders.ts';
import { levelFileIds } from '../levels/readLevel.ts';
import { episodeOfLevel, nextEpisode, validateEpisodes } from './episode.ts';

const files = (): Record<string, unknown> =>
  Object.fromEntries(episodeIds().map((id) => [`data/episodes/${id}/episode.json`, JSON.parse(readFileSync(new URL('episode.json', episodeDir(id)), 'utf8'))]));

test('episodes: the shipped manifests validate, in number order, and the next episode and level lookups follow it', () => {
  const list = validateEpisodes(files(), new Set(levelFileIds()));
  assert.deepEqual(list.map((e) => e.number), list.map((_, i) => i + 1));
  for (let i = 0; i < list.length - 1; i++) assert.equal(nextEpisode(list, list[i]!.id)?.id, list[i + 1]!.id);
  assert.equal(nextEpisode(list, list[list.length - 1]!.id), null);
  for (const e of list) {
    if (e.level) assert.equal(episodeOfLevel(list, e.level)?.id, e.id);
    for (const visit of e.additionalLevels ?? []) assert.equal(episodeOfLevel(list, visit.level)?.id, e.id);
  }
  assert.equal(episodeOfLevel(list, 'kit_test'), null);
});

test('episodes: the D1 checks fail with a readable path', () => {
  const ok = JSON.parse(readFileSync(new URL('episode.json', episodeDir('ep01')), 'utf8')) as Record<string, unknown>;
  const soon = { id: 'ep02', number: 2, title: 'Soon', status: 'comingSoon', art: 'a.webp' };
  const one = (raw: unknown, extra: Record<string, unknown> = {}) => validateEpisodes({ 'data/episodes/ep01/episode.json': raw, ...extra }, new Set(['slice01']));
  assert.throws(() => one({ ...ok, level: 'nope' }), /level: no level "nope"/);
  assert.throws(() => one({ ...ok, additionalLevels: [{ level: 'nope' }] }), /additionalLevels.*no level "nope"/);
  assert.throws(() => one({ ...ok, additionalLevels: [{ level: 'slice01' }] }), /duplicate level "slice01"/);
  assert.throws(() => one(ok, { 'data/episodes/ep02/episode.json': { ...soon, additionalLevels: [] } }), /additionalLevels: a Coming soon episode has none/);
  assert.throws(() => validateEpisodes({
    'ep01/episode.json': { ...ok, additionalLevels: [{ level: 'second' }] },
    'ep02/episode.json': { ...ok, id: 'ep02', number: 2, level: 'second' },
  }), /level "second" already belongs to ep01/);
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
