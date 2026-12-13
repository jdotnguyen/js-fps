import { test } from 'node:test';
import assert from 'node:assert/strict';
import kitTest from '../levels/kit_test.json' with { type: 'json' };
import { validate } from '../../core/validate.ts';
import { levelValidator, roomContains, type KitIds, type LevelData } from './level.ts';

const level = kitTest as unknown as LevelData;
const kits: KitIds = {
  structure: new Set(level.rooms.flatMap((r) => r.pieces.map((p) => p.kit))),
  prop: new Set(level.rooms.flatMap((r) => (r.props ?? []).map((p) => p.kit))),
};
const check = (raw: unknown): LevelData => validate(levelValidator(kits, { items: new Set(['card_l2', 'vent_driver', 'ops_release']) }), raw, 'kit_test');

/** kit_test with R01's capture point set to `p`. R01 holds cell [0, 0, 3]: x -2..2, z 10..14. */
const withCapture = (p: [number, number, number]): Record<string, any> => {
  const c = structuredClone(kitTest) as Record<string, any>;
  const r01 = c['rooms'].find((r: { id: string }) => r.id === 'R01');
  r01.atmosphere = { ...(r01.atmosphere ?? {}), capture: p };
  return c;
};

test('atmosphere.capture: a point inside the room validates (environment-lighting spec)', () => {
  const lv = check(withCapture([0.5, 1.6, 12]));
  assert.deepEqual(lv.rooms.find((r) => r.id === 'R01')!.atmosphere?.capture, [0.5, 1.6, 12]);
});

test('atmosphere.capture: a point outside the room is rejected', () => {
  assert.throws(() => check(withCapture([30, 1.6, 12])), /capture.*outside the room/);
  assert.throws(() => check(withCapture([0.5, 9, 12])), /outside the room/); // above the ceiling
  assert.throws(() => check(withCapture([0.5, 1.6] as unknown as [number, number, number])), /capture/);
});

test('roomContains follows the cell boxes, the room height and a sunken floor', () => {
  const room = { pieces: [{ cell: [1, 0, 2] }], height: 4 } as unknown as Parameters<typeof roomContains>[0];
  assert.ok(roomContains(room, [4, 1.6, 8]));
  assert.ok(roomContains(room, [5.9, 3.9, 9.9]));
  assert.ok(!roomContains(room, [6.1, 1.6, 8]));
  assert.ok(!roomContains(room, [4, 4.1, 8]));
  const sunken = { pieces: [{ cell: [1, 0, 2] }], floorY: -2 } as unknown as Parameters<typeof roomContains>[0];
  assert.ok(roomContains(sunken, [4, -1.5, 8]));
});

test('areas: every room area needs a display name once a level has `areas`; a prop id is unique per level', () => {
  const good = structuredClone(kitTest) as Record<string, any>;
  const used = [...new Set(good['rooms'].map((r: { area?: string }) => r.area).filter(Boolean))] as string[];
  good['areas'] = Object.fromEntries(used.map((a) => [a, a.toUpperCase()]));
  assert.deepEqual(check(good).areas, good['areas']);
  if (used.length > 0) {
    const bad = structuredClone(good);
    delete bad['areas'][used[0]!];
    assert.throws(() => check(bad), /has no display name/);
  }
  const dup = structuredClone(kitTest) as Record<string, any>;
  const room = dup['rooms'].find((r: { props?: unknown[] }) => (r.props?.length ?? 0) >= 2);
  assert.ok(room, 'kit_test has a room with two props');
  room.props[0].id = 'same';
  room.props[1].id = 'same';
  assert.throws(() => check(dup), /duplicate prop id "same"/);
  room.props[1].id = 'other';
  assert.doesNotThrow(() => check(dup));
});

// level-kit "A glass door can carry blood" (openspec ep02-w4-story-archives D1): only a glass_slide door takes `blood`.
test('a door `blood` param needs a glass_slide door and a flag name', () => {
  const withBlood = (kit: string, blood: unknown): Record<string, any> => {
    const c = structuredClone(kitTest) as Record<string, any>;
    c['doors'][0].kit = kit;
    c['doors'][0].params = { blood, bloodSeed: 11, swapUnseen: true };
    return c;
  };
  assert.deepEqual(check(withBlood('glass_slide', 'wing_office_dead')).doors[0]!.params?.['blood'], 'wing_office_dead');
  assert.throws(() => check(withBlood('pressure_slide', 'wing_office_dead')), /doors\[0\] > params > blood.*glass_slide/);
  assert.throws(() => check(withBlood('glass_slide', '')), /params > blood/);
  assert.throws(() => check(withBlood('glass_slide', true)), /params > blood/);
});

test('an act’s own loadout: known weapons only (ep03-left-outside D7)', () => {
  const withLoadout = (weapon: string): unknown => ({ ...structuredClone(kitTest), acts: [{ id: 'armed', loadout: { weapons: [weapon], ammo: { pistol: { mag: 12, reserve: 0 } } } }] });
  assert.deepEqual(check(withLoadout('pistol')).acts?.[0]?.loadout?.weapons, ['pistol']);
  assert.throws(() => check(withLoadout('railgun')), /loadout.*weapons/);
});
