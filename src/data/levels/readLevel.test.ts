import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleLevel } from './assembleLevel.ts';
import { catalogue } from './resolveLocation.ts';
import type { LevelData } from '../types/level.ts';
import { levelFileIds, readLevel, readLevelParts } from './readLevel.ts';

test('each lazy level imports exactly the definitions read from disk, in either reader', () => {
  for (const [id, episode] of Object.entries({
    slice01: 'ep01', research_wing: 'ep02', mina_morning: 'ep03', stairwell: 'ep03',
    josh_evening: 'ep04', upper_deck: 'ep04', south_line: 'ep05',
  })) {
    const parts = readLevelParts(id);
    const entry = new URL('../episodes/' + episode + '/levels/' + id + '/' + id + '.level.ts', import.meta.url);
    const files = [...readFileSync(entry, 'utf8').matchAll(/'(\.\.\/\.\.\/\.\.\/\.\.\/((?:locations|prefabs)\/[\w/-]+\.json))'/g)];
    const imports = catalogue(Object.fromEntries(files.map(([, path, file]) => [path!, parts.getDefinition!(file!)])));
    const used = new Set<string>();
    const browser = assembleLevel({ ...parts, getDefinition(file) { used.add(file); return imports(file); } });
    assert.deepEqual(browser, readLevel(id), id);
    assert.deepEqual([...used].sort(), files.map(m => m[2]).sort(), id);
  }
});

test('the morning route shares shells while the other visits retain their own gates and encounters', () => {
  const morning = readLevel('mina_morning') as LevelData;
  const get = (level: LevelData, id: string) => level.rooms.find(room => room.id === id)!;
  const admin = readLevel('slice01') as LevelData;
  const upper = readLevel('upper_deck') as LevelData;
  const later = readLevel('stairwell') as LevelData;
  for (const room of morning.rooms) {
    if (room.id === 'MSTAFF' || room.id === 'MCAR') continue;
    const other = get(room.id.startsWith('R') ? admin : room.id.startsWith('U') ? upper : later, room.id);
    assert.ok(room.location && room.location === other.location, room.id);
    assert.deepEqual(room.layout!.cells, other.layout!.cells);
    assert.ok(!room.spawns?.length && !room.triggers?.length && !room.npcs?.length);
    for (const prop of room.props ?? []) {
      assert.ok(!['blood_decal', 'signals_pistol', 'signals_seated'].includes(prop.kit));
      assert.notEqual(prop.params?.doc, 'ep03_waiting_signin');
    }
  }
  for (const [visit, room] of [[admin, 'R14b'], [upper, 'U06']] as const) {
    const reader = (data: LevelData) => get(data, room).props!.find(p => p.member === 'staff_door')!;
    assert.equal(reader(visit).params?.staff, false);
    assert.equal(reader(morning).params?.staff, true);
    assert.ok(!visit.rooms.some(r => r.id === 'MSTAFF'));
  }
  for (const id of ['D_U16_U03', 'D_U16_U17', 'D_U17_U18']) {
    assert.equal(morning.doors.find(d => d.id === id)?.state, 'open');
    assert.equal(upper.doors.find(d => d.id === id)?.state, 'locked');
  }
  assert.ok(morning.checkpoints.every(c => c.scripted));
  assert.ok(!morning.rooms.some(r => r.id === 'H02_hale_booth'));
  for (const visit of [admin, readLevel('research_wing') as LevelData]) {
    const hall = get(visit, 'R16b');
    assert.ok(hall.anchors!.some(a => a.id === 'r16_lobby_bulkhead'));
    assert.ok(hall.pieces.some(p => p.kit.startsWith('wall_') && !p.rot &&
      (p.cells ?? []).some(([x, , z]) => x === 17 && z === 6)), 'the lobby end has an intact wall');
    assert.ok(!visit.doors.some(d => d.between.includes('R16b') && d.between.includes('S01')));
  }
});

test('recurring rooms keep their identity through changes of episode, name and grid origin', () => {
  const visits = (id: string) => (readLevel(id) as LevelData).rooms.filter(r => r.location);
  const first = visits('slice01');
  const original = (id: string) => first.find(r => r.id === id)!.location!;
  for (const [level, pairs] of Object.entries({
    research_wing: { R16a: 'R16a', R16b: 'R16b', R16c: 'R16c' },
    upper_deck: { UR15a: 'R15a', U01: 'R15c', U10C: 'R02' },
    south_line: { SL03: 'R16a', SL05: 'R16a', SL06: 'R16c' },
  })) {
    const rooms = visits(level);
    for (const [id, source] of Object.entries(pairs)) assert.equal(rooms.find(r => r.id === id)!.location, original(source));
  }
  const [a, b] = visits('south_line');
  assert.deepEqual(a!.npcs!.map(n => n.visualKey), b!.npcs!.filter(n => n.visualKey).map(n => n.visualKey));
  assert.ok(a!.npcs!.every(n => n.visualKey && !b!.npcs!.some(other => other.id === n.id)));
});

test('a level is found whether it is one file or a folder', () => {
  const ids = levelFileIds();
  assert.ok(ids.includes('kit_test') && ids.includes('south_line'));
  for (const id of ids) assert.equal((readLevel(id) as LevelData).id, id);
});

test("slice01 assembles every room file, in the level's order, with its doors and level lists", () => {
  const level = readLevel('slice01') as LevelData;
  const ids = [
    'R01', 'R01w', 'R01a', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R07a', 'R08', 'R08b', 'R09', 'R10', 'R11',
    'R15a', 'R15b', 'R15c', 'R16a', 'R16b', 'R16c', 'R12a', 'R12b', 'R12c', 'R12d', 'R12e', 'R13a', 'R13b', 'R13c', 'R13d',
    'R13e', 'R14a', 'R14b', 'R14c', 'R14d', 'R14e',
  ];
  assert.deepStrictEqual(level.rooms.map((r) => r.id), ids);
  assert.deepStrictEqual(Object.keys(readLevelParts('slice01').rooms).sort(), [...ids].sort());
  assert.deepStrictEqual(
    [level.doors.length, level.vents?.length, level.pickups?.length, level.mapStations?.length, level.checkpoints.length],
    [31, 1, 10, 4, 5],
  );
});
