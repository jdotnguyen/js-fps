import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { validate } from '../core/validate.ts';
import { EventBus } from '../core/events.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { EXAMINE_OBJECTS } from '../data/examine/index.ts';
import { initNavmesh } from '../ai/navmesh.ts';
import { clearWalk } from '../ai/nav.ts';
import { KitRegistry } from './registry.ts';
import { CELL, DECK_H, DOOR_H, DOOR_W, ROOM_H } from './kit/types.ts';
import { residentialFixtures } from './kit/upperResidentialParts.ts';
import { searchMarks } from '../app/episodes/ep04/upperDeck.ts';
import { visits } from '../game/upperDeck.ts';

test('Upper Deck visits have independent entrances, connected walk marks and isolated service and Commons rooms', async () => {
  const g = globalThis as { document?: unknown; Path2D?: unknown };
  const noop = () => undefined;
  const grad = () => ({ addColorStop: noop, setTransform: noop });
  const ctx = new Proxy(
    {
      measureText: () => ({ width: 10 }),
      createLinearGradient: grad,
      createRadialGradient: grad,
      createPattern: grad,
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) }),
    },
    { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) },
  );
  g.document ??= { createElement: () => ({ width: 64, height: 64, getContext: () => ctx, style: {} }) };
  g.Path2D ??= function Path2D() {
    return new Proxy({}, { get: () => noop });
  };
  const { createMaterials } = await import('../render/materials.ts');
  const { loadLevel } = await import('./level.ts');
  const registry = new KitRegistry({ glb: {} });
  const level = validate(levelValidator(registry.ids()), readLevel('upper_deck'), 'upper_deck');
  // ud_start boards Car B. cp_ud_start is the later checkpoint inside Access.
  for (const [visit, room] of Object.entries(visits)) {
    const id = visit === 'ud_start' ? 'cp_ud_departure' : 'cp_' + visit;
    const checkpoint = level.checkpoints?.find((c) => c.id === id);
    if (checkpoint) assert.equal(checkpoint.room, room, id);
  }
  const ids = new Set<string>();
  for (const room of level.rooms)
    for (const item of room.examinables ?? []) {
      assert.ok(EXAMINE_OBJECTS[item.object], item.object);
      assert.ok(!ids.has(item.id), item.id);
      ids.add(item.id);
    }
  // Hangers are visual only. A collision sweep misses rods drawn down through a doorway.
  for (const room of level.rooms) {
    for (const prop of room.props ?? []) {
      if (prop.kit !== 'pipe_run' || !prop.params?.hung) continue;
      const ceiling = prop.params.ceiling ?? (room.height ?? ROOM_H) - prop.pos[1];
      assert.ok(Number(ceiling) >= Number(prop.params.height) && Number(ceiling) > DOOR_H,
        room.id + ': pipe hangers must extend up to the ceiling');
    }
  }
  assert.ok(level.doors.every((d) => !d.between.includes('U10C')));
  for (const d of level.doors) {
    if (d.between.includes('U13') && !d.between.includes('U14')) assert.equal(d.state, 'locked', d.id);
  }
  await initNavmesh();
  const built = await loadLevel(level, { materials: createMaterials(8, 4), registry, events: new EventBus(), scene: new THREE.Scene() });
  try {
    const nav = built.navGraph();
    const at = (id: string) => {
      const a = built.anchor(id);
      assert.ok(a, id);
      return a.pos;
    };
    for (const id of ['ud_window_priya', 'ud_operations_priya', 'ud_laundry_priya', 'u07_infected_rise']) at(id);
    const fixtures = new Map<string, THREE.Object3D>();
    for (const r of level.rooms) {
      const group = built.roomGroup(r.id)!;
      for (const f of residentialFixtures(group)) {
        assert.ok(!fixtures.has(f.id), f.id);
        fixtures.set(f.id, group);
      }
    }
    for (const id of ['jay_curtain', 'jay_lamp', 'hall_locker', 'infected_curtain', 'supply_drawer']) assert.ok(fixtures.has(id), id);
    for (const id of ['maintenance_locker', 'bunk_a_locker', 'security_locker', 'lounge_drawer']) {
      const expected = id === 'maintenance_locker' ? 'ud_maintenance_key' : 'supplies:' + id;
      assert.ok(fixtures.get(id)?.getObjectByName(expected), expected);
    }
    for (const id of [
      'D_UR15a_U01',
      'D_U02_U03',
      'D_U03_U04',
      'D_U04_U05',
      'D_U04_U06',
      'D_U06_U07',
      'D_U06_U08',
      'D_U06_U09',
      'D_U06_U19',
      'D_U06_U20',
      'D_U06_U24',
      'D_U24_U25',
      'D_U25_U26',
      'D_U06_U26',
      'D_U06_U10',
      'D_U06_U11',
      'D_U11_U12',
      'D_U12_U13',
      'D_U13_U14_W',
      'D_U13_U14_N',
      'D_U13_U21',
      'D_U21_U22',
      'D_U21_U23',
      'D_U23_U15',
      'D_U15_U16',
      'D_U16_U03',
      'D_U16_U17',
      'D_U17_U18',
    ]) {
      assert.ok(built.setDoor(id, 'open'), id);
      built.pryDoor(id, 1, 0);
    }
    const origin = at('ud_bunks_view');
    // A centreline path alone can miss a berth clipping one side of the open doorway.
    const entry = level.doors.find((d) => d.id === 'D_U06_U07')!;
    const x = entry.cell[0] * CELL;
    const y = entry.cell[1] * DECK_H;
    const z = entry.cell[2] * CELL - CELL / 2;
    const half = DOOR_W / 2 - 0.1;
    const approach = built.collision.find(x - half, z - 1.2, x + half, z + 0.4, [], true);
    assert.deepEqual(approach.filter((c) => c.maxY > y + 0.1 && c.minY < y + 1.85), [], 'bunk entrance clearance');
    const routes = [...searchMarks.values(), 'ud_security_depart', 'ud_laundry_view', 'ud_window_view', 'ud_priya_wait'];
    for (const id of routes) assert.ok(nav.findPath(origin, at(id), { radius: 0.36 })?.length, 'unreachable ' + id);
    const panel = level.rooms.find(r => r.id === 'U06')!.props!.find(p => p.kit === 'ud_laundry_keyway')!;
    assert.ok(nav.findPath(origin, { x: panel.pos[0], y, z: panel.pos[2] + 0.8 }, { radius: 0.36 })?.length, 'Laundry keyway');
    // The court can mask a broken lateral passage. Check the shortcut itself in both lock states.
    const west = { x: 36.4, y, z: -8 };
    const east = { x: 43.6, y, z: -8 };
    assert.ok(clearWalk(built.collision, west, east, 0.36), 'bunk cut-through');
    assert.ok(!clearWalk(built.collision, { x: 24, y, z: 0 }, { x: 24, y, z: 4 }, 0.36),
      'workshop observation glass cannot bypass the interlock');
    const washroom = { x: 40, y, z: -8 };
    const service = { x: 40, y, z: -12 };
    assert.ok(!clearWalk(built.collision, washroom, service, 0.36), 'no early bypass');
    assert.ok(built.setDoor('D_U09_U13', 'open'));
    built.pryDoor('D_U09_U13', 1, 0);
    assert.ok(clearWalk(built.collision, service, washroom, 0.36), 'service shortcut');
    built.setDoor('D_U09_U13', 'locked');
    built.pryDoor('D_U09_U13', 0, 0);
    assert.ok(nav.findPath({ x: 56, y: 4, z: -12 }, at('ud_operations_view'), { radius: 0.36 })?.length, 'operations');
    // A nav path to the exits can go around the upper terrace. Also check
    // the uninterrupted, level route between the chairs and the first riser.
    const radius = 0.36;
    for (let degree = -90; degree <= 90; degree++) {
      const angle = degree * Math.PI / 180;
      const px = 74 - Math.cos(angle) * 6.84;
      const pz = -4 + Math.sin(angle) * 6.84;
      const near = built.collision.find(px - radius, pz - radius, px + radius, pz + radius, [], true);
      for (const c of near) {
        if (c.maxY <= 4.1 || c.minY >= 5.85) continue;
        const dx = Math.max(c.minX - px, 0, px - c.maxX);
        const dz = Math.max(c.minZ - pz, 0, pz - c.maxZ);
        assert.ok(Math.hypot(dx, dz) >= radius, `Operations aisle blocked at ${degree} degrees by ${c.tag}`);
      }
    }
    for (const [x, z] of [[68, 4.7], [76.6, 4]] as const) {
      assert.ok(nav.findPath(at('ud_operations_view'), { x, y: 4, z }, { radius: 0.36 })?.length, 'operations exit ' + x);
    }
    assert.ok(nav.findPath(at('ud_laundry_view'), { x: 28.7, y: 4, z: -20 }, { radius: 0.36 })?.length, 'laundry exit');
    // Verify the actual route with the shortcut through Muster Hall sealed until the reunion.
    built.setDoor('D_U16_U03', 'locked');
    built.pryDoor('D_U16_U03', 0, 0);
    let from = new THREE.Vector3(...level.playerStart.pos);
    for (const id of [
      'start', 'security', 'crew', 'services', 'workshop', 'return', 'release', 'passage', 'laundry',
      'plant', 'ring', 'annex', 'sump', 'motor', 'lock', 'north', 'south', 'rail', 'lift',
    ]) {
      const cp = built.checkpointSpot('cp_ud_' + id);
      assert.ok(cp, id);
      const to = cp.position.clone();
      to.y -= 1.7;
      assert.ok(nav.findPath(from, to, { radius })?.length, 'checkpoint route to ' + id);
      if (id === 'north' || id === 'south') {
        for (const control of id === 'north' ? ['ud_reserve', 'ud_sump'] : ['ud_transfer', 'ud_lights']) {
          assert.ok(cp.position.distanceTo(at(control)) < 2, control + ' out of reach from gallery');
        }
        assert.ok(nav.findPath(to, at('ud_duty_reader'), { radius })?.length, id + ' stairs to reader');
      }
      from = to;
    }
    assert.ok(nav.findPath(from, at('ud_lift_katie'), { radius })?.length, 'lift approach');
  } finally {
    built.dispose();
  }
});
