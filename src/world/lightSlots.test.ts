import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { Level } from './level.ts';
import { LightPool, type PooledSlot } from './lightPool.ts';
import { KitRegistry } from './registry.ts';
import { Rng } from '../core/rng.ts';
import { SLICE_PROPS } from './kit/slice.ts';

// render-lighting spec (openspec refresh-observation-gallery): glow-only lights and pool sharing.

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= k === 'glass' ? new THREE.MeshPhysicalMaterial({ transparent: true }) : Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

/** Room A: 8 ceiling cells in a row (x 0..7), all lit; `glowOnly` slots get `pool: false`. Room B (x 9..10) is visible from A with 2 lights. */
function build(glowOnly: number[]): Level {
  const aCells = Array.from({ length: 8 }, (_, x) => [x, 0, 0] as [number, number, number]);
  const data: LevelData = {
    id: 'pool_test',
    seed: 1,
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    rooms: [
      {
        id: 'A',
        name: 'A',
        pieces: [...aCells.map((cell) => ({ kit: 'ceiling', cell })), { kit: 'floor', cells: aCells }],
        lights: aCells.map((_, i) => ({ slot: i, pattern: 'steady' as const, ...(glowOnly.includes(i) ? { pool: false } : {}) })),
      },
      {
        id: 'B',
        name: 'B',
        visibleFrom: ['A'],
        pieces: [{ kit: 'ceiling', cell: [9, 0, 0] }, { kit: 'ceiling', cell: [10, 0, 0] }, { kit: 'floor', cells: [[9, 0, 0], [10, 0, 0]] }],
        lights: [{ slot: 0, pattern: 'steady' }, { slot: 1, pattern: 'steady' }],
      },
    ],
    doors: [],
    checkpoints: [],
  };
  const level = new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene() });
  level.update(0, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  return level;
}
const bound = (level: Level, room: string): number => level.roomLights(room).filter((l) => l.light.light !== null).length;

test('with every light pooled, the current room takes the whole 8-light pool and the room behind the glass gets none', () => {
  const level = build([]);
  assert.equal(bound(level, 'A'), 8);
  assert.equal(bound(level, 'B'), 0);
});

test('glow-only lights keep their glowing fixture and pattern but never take a pooled light, freeing it for the next room', () => {
  const level = build([2, 5]);
  assert.equal(bound(level, 'A'), 6, 'only the pooled lights in A are bound');
  assert.equal(bound(level, 'B'), 2, 'the two freed pool lights go to B');
  const glow = level.roomLights('A').filter((_, i) => i === 2 || i === 5);
  for (const g of glow) {
    assert.equal(g.light.light, null);
    assert.ok(g.light.emissives.length > 0, 'glow-only slot still has a glowing fixture');
  }
  assert.ok(level.setRoomLights('A', 'alarm'));
  assert.ok(glow.every((g) => g.light.pattern === 'alarm'), 'patterns reach glow-only lights');
});

/** One room: floor, no ceiling, a two-bulb `pendant_light` (`slots` as given) with `claim` slots claimed. */
function lampRoom(slots: boolean, claim: number[]): Level {
  const data: LevelData = {
    id: 'lamp_test',
    seed: 1,
    playerStart: { room: 'L', pos: [0, 0, 0], yaw: 0 },
    rooms: [
      {
        id: 'L',
        name: 'L',
        height: 3.6,
        pieces: [{ kit: 'floor', cell: [0, 0, 0] }],
        props: [{ kit: 'pendant_light', pos: [0, 0, 0], params: { count: 2, spacing: 0.9, drop: 1.55, ...(slots ? { slots: true } : {}) } }],
        lights: claim.map((slot) => ({ slot, pattern: 'steady' as const })),
      },
    ],
    doors: [],
    checkpoints: [],
  };
  const level = new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene() });
  level.update(0, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  return level;
}

test('pendant_light with slots offers one pendant slot per bulb; a claimed one is a real lamp light, an unclaimed one a dark bulb', () => {
  const level = lampRoom(true, [0]);
  assert.deepEqual(level.debug.slots.map((s) => [s.kind, s.claimed]), [['pendant', true], ['pendant', false]]);
  const [lamp] = level.roomLights('L');
  assert.ok(lamp, 'claimed lamp is a room light');
  assert.ok(lamp.light.light !== null, 'it takes a real pooled light');
  assert.ok(lamp.light.emissives.length > 0, 'its bulb glows');
  // The light sits just under the bulb: ceiling 3.6 - drop 1.55 + 0.055 bulb centre - 0.15 pendant drop.
  assert.ok(Math.abs(lamp.position.y - (3.6 - 1.55 + 0.055 - 0.15)) < 1e-6, `light height ${lamp.position.y}`);
});

test('pendant_light without slots is unchanged: no light slots, a static bulb glow', () => {
  const gen = (params: Record<string, number | boolean>) => SLICE_PROPS.find((p) => p.id === 'pendant_light')!.generate({ ceiling: 3.6, count: 2, ...params }, new Rng('lamp'), mats);
  const plain = gen({});
  assert.equal(plain.lightSlots.length, 0);
  const bulbs = (o: THREE.Object3D): number => {
    let n = 0;
    o.traverse((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.SphereGeometry && n++);
    return n;
  };
  assert.equal(bulbs(plain.object), 2, 'two static bulbs');
  const slotted = gen({ slots: true });
  assert.deepEqual(slotted.lightSlots.map((s) => s.kind), ['pendant', 'pendant']);
  assert.equal(bulbs(slotted.object), 0, 'bulbs come from the claimed light slots instead');
});

/** One room: a ceiling light and a sweeping siren beacon on the west wall, its emergency slot claimed as a shadowed red light. */
function sirenRoom(shadowLights = 2): { level: Level; events: EventBus } {
  const data: LevelData = {
    id: 'siren_test',
    seed: 1,
    playerStart: { room: 'S', pos: [0, 0, 0], yaw: 0 },
    rooms: [
      {
        id: 'S',
        name: 'S',
        height: 4.5,
        pieces: [{ kit: 'ceiling', cell: [0, 0, 0] }, { kit: 'floor', cell: [0, 0, 0] }],
        props: [{ kit: 'transit_rotating_beacon', pos: [-1.73, 3.3, 0], rot: 270, params: { sweep: true, event: 'test:sirens' } }],
        lights: [
          { slot: 0, pattern: 'steady' },
          { id: 'siren', slot: 'emergency', pattern: 'steady', color: '#ff2a1a', intensity: 40, range: 9, drop: 0, shadow: true },
        ],
      },
    ],
    doors: [],
    checkpoints: [],
  };
  const events = new EventBus();
  const lightBudget = { fillLights: 8, shadowLights, shadowMapSize: 256 };
  const level = new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events, scene: new THREE.Scene(), lightBudget });
  level.update(0, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  return { level, events };
}

test('a sweeping siren switches its own light: dark whatever pattern the room is given, then a narrow red spot that turns', () => {
  const { level, events } = sirenRoom();
  const siren = level.roomLights('S').find((l) => l.kind === 'emergency')!;
  assert.ok(siren.light.gate, 'the beacon owns the switch');
  assert.equal(siren.light.light, null, 'off before the event');
  assert.equal(siren.light.level, 0);
  // A scene's room pattern, or a checkpoint restoring one, does not light it early.
  level.setRoomLights('S', 'alarm');
  level.update(0.5, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  assert.equal(siren.light.light, null, 'a room pattern leaves it dark');

  events.emit('test:sirens' as never, { on: true } as never);
  level.update(1, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  // (Read again after the update: the assertions above narrowed the type to null.)
  const spot = siren.light.light as THREE.Light | null;
  assert.ok(spot instanceof THREE.SpotLight, 'it lights as a shadowed spot');
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(spot.angle) - 24) < 1e-6, `narrow beam (${THREE.MathUtils.radToDeg(spot.angle)}°)`);
  assert.equal(siren.light.level, 1, 'steady while on, not the room\'s alarm pulse');
  const dir = (): THREE.Vector3 => spot.target.position.clone().sub(spot.position).normalize();
  const a = dir();
  assert.ok(a.y < -0.1 && a.y > -0.4, `tilted a little down (${a.y})`);
  level.update(1.4, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  assert.ok(dir().angleTo(a) > 0.5, 'the beam has swept round');

  events.emit('test:sirens' as never, { on: false } as never);
  level.update(2, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  assert.equal(siren.light.light, null, 'off again');
});

test('a siren with no shadow spot free keeps just its glowing lens: a beam never becomes a fill light', () => {
  const { level, events } = sirenRoom(0);
  events.emit('test:sirens' as never, { on: true } as never);
  level.update(1, 1 / 60, new THREE.Vector3(0, 1.62, 0), false);
  const [ceiling, siren] = [level.roomLights('S').find((l) => l.kind === 'ceiling')!, level.roomLights('S').find((l) => l.kind === 'emergency')!];
  assert.ok(ceiling.light.light instanceof THREE.PointLight, 'the ceiling light still takes a fill light');
  assert.equal(siren.light.light, null);
  assert.equal(siren.light.level, 1, 'its lens glows');
});

test('a wide beam without a shadow spot shines as a fill light where and as strongly as it says (ep03-conservatory-blackout D2)', () => {
  const pool = new LightPool(new THREE.Group(), 2);
  const slot = (fill: PooledSlot['fill']): PooledSlot => ({
    item: { name: 's', base: 10, emissives: [], emissiveBase: 0, pattern: 'steady', seed: 0, light: null } as unknown as PooledSlot['item'],
    position: new THREE.Vector3(),
    color: new THREE.Color(1, 1, 1),
    range: 10,
    priority: 0,
    cone: 24,
    aim: new THREE.Vector3(0, 0, -1),
    ...(fill ? { fill } : {}),
    score: 0,
  });
  const whole = slot(true);
  const part = slot({ share: 0.25, ahead: 6 });
  pool.assign([whole, part], new THREE.Vector3());
  assert.equal(whole.item.light!.color.r, 1);
  assert.equal(part.item.light!.color.r, 0.25);
  assert.deepEqual((part.item.light as THREE.PointLight).position.toArray(), [0, 0, -6]);
  assert.equal(part.color.r, 1, 'the slot keeps its own colour');
});
