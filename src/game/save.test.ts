import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { memoryStore } from '../core/storage.ts';
import { recoverStationEye } from './commonsRecovery.ts';
import { validate } from '../core/validate.ts';
import { validateDifficultyTable } from '../data/types/difficulty.ts';
import { formatPlayTime, parseSave, SAVE_VERSION, SaveStore, type SaveData } from './save.ts';

function sample(over: Partial<SaveData> = {}): SaveData {
  return {
    version: SAVE_VERSION,
    kind: 'auto',
    slot: 0,
    savedAt: '2026-11-16T03:00:00.000Z',
    playTime: 75,
    difficulty: 'standard',
    episode: 'ep01', loadout: { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 36 } } }, next: null,
    level: 'demo-room',
    checkpoint: 'cp_start',
    location: 'Lab B',
    player: { position: [0, 1.62, 8.6], yaw: 0, pitch: 0, health: 100, flashlightOn: true },
    flags: { 'cp:cp_start': true },
    items: [],
    map: {},
    ...over,
  };
}

test('a mid-evening save restores each one-time action and the pending conversation independently', () => {
  const saves = new SaveStore(memoryStore());
  const flags = {
    road_stage: 'pack', road_feed: true, road_champagne: true, road_silent: true,
    road_drink: 'wine', road_plates: true, road_food: true, road_toast: 'silent',
    heard_box: true, road_case: true, road_talk: 'favour', line_favour: 6,
  };
  const evening = sample({ episode: 'ep04', level: 'josh_evening', flags });
  saves.write(evening);
  saves.write({ ...evening, kind: 'manual', flags: { ...flags, road_champagne: false } });
  assert.deepEqual(saves.read(0, 'auto').data?.flags, flags);
  assert.equal(saves.read(0, 'manual').data?.flags.road_champagne, false);
});

test('evening results belong to the saved branch and malformed pictures are disposable', () => {
  const store = memoryStore();
  const saves = new SaveStore(store);
  const evening = { version: 1, josh: 39, nick: 38, opened: true, portrait: 'solo', offset: .1 } as const;
  saves.write(sample({ episode: 'ep04', evening }));
  saves.write(sample({ episode: 'ep04', kind: 'manual', evening: { ...evening, josh: 40 } }));
  assert.deepEqual(saves.read(0, 'auto').data?.evening, evening);
  assert.equal(saves.read(0, 'manual').data?.evening?.josh, 40);
  assert.equal(saves.read(1, 'auto').data, null);
  for (const still of ['bad', 'data:image/jpeg;base64,/9j/' + 'a'.repeat(70000)]) {
    assert.deepEqual(parseSave(JSON.stringify(sample({ evening: { ...evening, still } })), 'picture').evening, evening);
  }
  const limited = new SaveStore({ ...store, set(key, data) {
    if (data.includes('base64')) throw new Error('full');
    store.set(key, data);
  } });
  limited.write(sample({ evening: { ...evening, still: 'data:image/jpeg;base64,/9j/AA==' } }));
  assert.deepEqual(limited.read(0, 'auto').data?.evening, evening);
  assert.equal(parseSave(JSON.stringify(sample()), 'old').evening, undefined);
});

test('old Dispatch saves land inside the smaller office and retain progression on reload', () => {
  const original = sample({ level: 'slice01', version: 4, items: ['station_radio'] });
  const load = (x: number) => parseSave(JSON.stringify({
    ...original, player: { ...original.player, position: [x, 1.62, 48] },
  }), 'old');
  const shifted = load(72);
  assert.equal(shifted.stationAnchor, 'r16_dispatch');
  assert.deepEqual(shifted.player.position, [68, 1.62, 48]);
  assert.deepEqual(shifted.items, original.items);
  assert.deepEqual(shifted.flags, original.flags);
  assert.deepEqual(parseSave(JSON.stringify(shifted), 'again'), shifted);
  assert.equal(load(76).stationAnchor, undefined);
  const recovered = recoverStationEye(shifted, {
    roomAt: () => 'R16c', eyeHeight: 1.62, anchor: () => ({ pos: { x: 67, y: 0, z: 48 }, yaw: 1 }),
    solids: { query: () => [{ min: [67.5, 0, 47], max: [68.5, 2, 49] }] },
  });
  assert.deepEqual(recovered?.position, [67, 1.62, 48]);
});

test('station migration translates once and preserves story state across the shared threshold', () => {
  const original = sample({ level: 'south_line', version: 4, items: ['station_radio'] });
  const load = (z: number, jay = false) => parseSave(JSON.stringify({
    ...original, flags: { sl_jay: jay }, player: { ...original.player, position: [0, 1.62, z] },
  }), 'old');
  assert.equal(load(-18).stationAnchor, 'sl_view_SL03');
  assert.equal(load(-18, true).stationAnchor, 'sl_view_SL04');
  const shifted = load(-8);
  assert.deepEqual(shifted.player.position, [0, 1.62, -4]);
  assert.deepEqual(shifted.items, original.items);
  assert.deepEqual(shifted.loadout, original.loadout);
  assert.deepEqual(parseSave(JSON.stringify(shifted), 'again'), shifted);
  assert.deepEqual(load(-80).player.position, [0, 1.62, -80]);
  const recovered = recoverStationEye(shifted, {
    roomAt: () => 'SL02', eyeHeight: 1.62, anchor: () => ({ pos: { x: 1, y: 0, z: -4 }, yaw: 1 }),
    solids: { query: () => [{ min: [-1, 0, -5], max: [0.5, 2, -3] }] },
  });
  assert.deepEqual(recovered?.position, [1, 1.62, -4]);
});

test('write then read round-trips', () => {
  const s = new SaveStore(memoryStore());
  s.write(sample());
  assert.deepEqual(s.read(0, 'auto').data, sample());
});

test('slot summary picks the newer of auto and manual; latest() spans slots', () => {
  const s = new SaveStore(memoryStore());
  s.write(sample({ kind: 'auto', savedAt: '2026-11-16T03:00:00.000Z' }));
  s.write(sample({ kind: 'manual', savedAt: '2026-11-16T04:00:00.000Z' }));
  s.write(sample({ slot: 2, savedAt: '2026-11-16T05:00:00.000Z' }));
  assert.equal(s.summary(0).latest?.kind, 'manual');
  assert.equal(s.latest()?.slot, 2);
  assert.equal(s.firstEmptySlot(), 1);
});

test('damaged saves are reported, not thrown', () => {
  const store = memoryStore();
  const s = new SaveStore(store);
  store.set(s.key(1, 'auto'), '{"version":1,"kind":"auto"');
  store.set(s.key(1, 'manual'), JSON.stringify({ ...sample({ slot: 1 }), difficulty: 'nightmare' }));
  const sum = s.summary(1);
  assert.match(sum.auto.error ?? '', /not valid JSON/);
  assert.match(sum.manual.error ?? '', /difficulty: unknown value "nightmare"/);
  assert.equal(sum.latest, null);
  assert.equal(sum.empty, false);
});

test('saves from a newer game version are refused', () => {
  assert.throws(() => parseSave(JSON.stringify({ ...sample(), version: 99 }), 'x'), /newer version/);
});

test('migrations run in order', () => {
  const v0 = { ...sample(), version: 0, location: undefined, place: 'Old name' };
  const migrations = {
    0: (old: Record<string, unknown>) => {
      const { place, ...rest } = old;
      return { ...rest, location: place };
    },
  };
  const out = parseSave(JSON.stringify(v0), 'x', migrations, 1);
  assert.equal(out.location, 'Old name');
  assert.equal(out.version, 1);
});

test('v1 saves migrate to v2 with no key items (ADR-0024)', () => {
  const { items: _items, map: _map, ...v1 } = { ...sample(), version: 1 };
  const out = parseSave(JSON.stringify(v1), 'x');
  assert.equal(out.version, SAVE_VERSION);
  assert.deepEqual(out.items, []);
});

test('v2 saves migrate to v3 with an empty map (ADR-0024)', () => {
  const { map: _map, ...v2 } = { ...sample({ items: ['card_l2'] }), version: 2 };
  const out = parseSave(JSON.stringify(v2), 'x');
  assert.equal(out.version, SAVE_VERSION);
  assert.deepEqual(out.map, {});
  assert.deepEqual(out.items, ['card_l2']);
});

test('map state round-trips through a save (ADR-0024)', () => {
  const s = new SaveStore(memoryStore());
  const map = { slice01: { seen: ['R12a', 'R12b'], revealed: ['hydroponics'] } };
  s.write(sample({ map }));
  assert.deepEqual(s.read(0, 'auto').data?.map, map);
  const bad = new SaveStore(memoryStore());
  bad.write(sample({ map: { x: { seen: 'R1' } } as unknown as SaveData['map'] }));
  assert.ok(bad.read(0, 'auto').error, 'a broken map field reports the save as damaged');
});

test('key items round-trip through a save', () => {
  const s = new SaveStore(memoryStore());
  s.write(sample({ items: ['card_l2'] }));
  assert.deepEqual(s.read(0, 'auto').data?.items, ['card_l2']);
});

test('clearSlot empties a slot', () => {
  const s = new SaveStore(memoryStore());
  s.write(sample());
  s.clearSlot(0);
  assert.equal(s.summary(0).empty, true);
});

test('play time formatting', () => {
  assert.equal(formatPlayTime(0), '0:00');
  assert.equal(formatPlayTime(75), '1:15');
  assert.equal(formatPlayTime(3723), '1:02:03');
});

test('shipped difficulty.json is valid', () => {
  const raw: unknown = JSON.parse(readFileSync(new URL('../data/difficulty.json', import.meta.url), 'utf8'));
  const t = validate(validateDifficultyTable, raw, 'data/difficulty.json');
  assert.equal(t.story.revivesPerCheckpoint, null);
  assert.ok(t.survival.playerDamageTaken > t.story.playerDamageTaken);
});

test('watched cutscenes are kept per slot beside the saves: writing or loading an earlier save never forgets them', () => {
  const mem = new Map<string, string>();
  const store = new SaveStore({ get: (k: string) => mem.get(k) ?? null, set: (k: string, v: string) => void mem.set(k, v), remove: (k: string) => void mem.delete(k) } as never);
  store.markSeen(0, 'flood_cutscene');
  store.write(sample({ slot: 0 }));
  assert.ok(store.seen(0).has('flood_cutscene'));
  assert.equal(store.seen(1).has('flood_cutscene'), false, 'per slot');
  store.clearSlot(0);
  assert.equal(store.seen(0).size, 0, 'a new game in the slot starts fresh');
});

test('v3 saves migrate to v4 as Episode 1 saves, with the weapons their flags hold and stock ammo (add-episode-select D5)', () => {
  const { episode: _e, loadout: _l, next: _n, ...rest } = sample({ flags: { 'cp:cp_start': true, 'weapon:shotgun': true } });
  const v3 = { ...rest, version: 3, chapter: 'slice01' };
  const out = parseSave(JSON.stringify(v3), 'x');
  assert.equal(out.version, SAVE_VERSION);
  assert.equal(out.episode, 'ep01');
  assert.equal(out.next, null);
  assert.equal('chapter' in out, false);
  assert.deepEqual(out.loadout, { weapons: ['pistol', 'shotgun'], ammo: { pistol: { mag: 12, reserve: 36 }, shotgun: { mag: 6, reserve: 18 } } });
  // Everything else is as it was.
  assert.deepEqual({ ...out, episode: undefined, loadout: undefined, next: undefined, version: 3 }, { ...rest, version: 3, episode: undefined, loadout: undefined, next: undefined });
});

test('a v3 save without the shotgun carries only the pistol', () => {
  const { episode: _e, loadout: _l, next: _n, ...rest } = sample();
  const out = parseSave(JSON.stringify({ ...rest, version: 3, chapter: 'slice01' }), 'x');
  assert.deepEqual(out.loadout, { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 36 } } });
});

test('a save carrying the rifle reads back with it and its rounds (ep04-scar-rifle)', () => {
  const s = sample({ loadout: { weapons: ['pistol', 'shotgun', 'rifle'], ammo: { pistol: { mag: 12, reserve: 36 }, shotgun: { mag: 6, reserve: 18 }, rifle: { mag: 17, reserve: 45 } } } });
  assert.deepEqual(parseSave(JSON.stringify(s), 'test').loadout, s.loadout);
});
