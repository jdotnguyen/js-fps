import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { validate } from '../core/validate.ts';
import { episodeDir, episodeIds } from '../data/contentFolders.ts';
import kitManifestJson from '../data/kit-manifest.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import { mergeDocuments } from '../data/types/documents.ts';
import { levelValidator } from '../data/types/level.ts';
import { KitRegistry, validateKitManifest } from './registry.ts';

const kitManifest = validate(validateKitManifest, kitManifestJson, 'data/kit-manifest.json');
const kitIds = new KitRegistry(kitManifest, undefined).ids();
const level = validate(levelValidator(kitIds), readLevel('stairwell'), 'episodes/ep03/levels/stairwell');

test('stairwell level validates and connects Conservatory -> Skybridge -> Relay Gallery & Hale Booth on Deck 9', () => {
  const roomIds = new Set(level.rooms.map((r) => r.id));
  for (const required of ['S01', 'S02_vestibule', 'C01_conservatory', 'B01_entry', 'B01_skybridge', 'H01_relay_gallery', 'H02_hale_booth']) {
    assert.ok(roomIds.has(required), `missing room ${required}`);
  }
  const byId = new Map(level.rooms.map((r) => [r.id, r]));
  for (const d of level.doors) {
    assert.ok(byId.has(d.between[0]), `door ${d.id} missing room ${d.between[0]}`);
    assert.ok(byId.has(d.between[1]), `door ${d.id} missing room ${d.between[1]}`);
  }
  assert.ok(level.doors.some((d) => d.id === 'D_B01_H01' && d.between[0] === 'B01_skybridge' && d.between[1] === 'H01_relay_gallery'));
  assert.ok(byId.get('H02_hale_booth')?.water, 'H02_hale_booth defines standing water for the breach flood');
  assert.equal(byId.get('H01_relay_gallery')?.water, undefined, 'H01_relay_gallery stays dry');
});

test('every document prop in stairwell resolves to a unique document id across all episodes', () => {
  const sources: Record<string, unknown> = {};
  const shared = new URL('../data/documents.json', import.meta.url);
  if (existsSync(shared)) sources['data/documents.json'] = JSON.parse(readFileSync(shared, 'utf8'));
  for (const ep of episodeIds()) {
    const file = new URL('documents.json', episodeDir(ep));
    if (existsSync(file)) sources[`episodes/${ep}/documents.json`] = JSON.parse(readFileSync(file, 'utf8'));
  }
  const docs = mergeDocuments(sources);
  let docPropCount = 0;
  for (const room of level.rooms) {
    for (const prop of room.props ?? []) {
      if (prop.kit !== 'document') continue;
      docPropCount++;
      const id = String(prop.params?.['doc'] ?? '');
      assert.ok(docs[id], `${room.id} document prop references missing doc "${id}"`);
    }
  }
  assert.ok(docPropCount >= 3, 'Episode 3 places its Skybridge & Relay documents');
});
