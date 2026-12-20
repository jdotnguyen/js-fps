import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from '../core/validate.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { FOREST_Y, ringPoint, toWorld, type P3 } from './kit/conservatoryLayout.ts';
import { KitRegistry } from './registry.ts';

// Test the built level, including the tree trunks and furniture, with the gates as they load.
test('the public garden connects the café, shed and perimeter to the north exit', async () => {
  const g = globalThis as { document?: unknown; Path2D?: unknown };
  const prevDoc = g.document;
  const prevPath = g.Path2D;
  const noop = (): undefined => undefined;
  const grad = (): { addColorStop: () => undefined } => ({ addColorStop: noop });
  const ctx = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad }, { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) });
  g.document ??= { createElement: () => ({ width: 64, height: 64, getContext: () => ctx, style: {} }) };
  g.Path2D ??= function Path2D(): unknown {
    return new Proxy({}, { get: () => noop });
  };
  const THREE = await import('three');
  const { EventBus } = await import('../core/events.ts');
  const { createMaterials } = await import('../render/materials.ts');
  const { loadLevel } = await import('./level.ts');
  const { initNavmesh } = await import('../ai/navmesh.ts');
  await initNavmesh();
  const registry = new KitRegistry({ glb: {} });
  const level = validate(levelValidator(registry.ids()), readLevel('stairwell'), 'episodes/ep03/levels/stairwell');
  const built = await loadLevel(level, { materials: createMaterials(8, 4), registry, events: new EventBus(), scene: new THREE.Scene() });
  const instanced: InstanceType<typeof THREE.InstancedMesh>[] = [];
  try {
    const nav = built.navGraph();
    const p = (id: string): { x: number; y: number; z: number } => {
      const a = built.anchor(id);
      assert.ok(a, `anchor ${id}`);
      return { x: a.pos.x, y: a.pos.y, z: a.pos.z };
    };
    const at = (piece: P3): { x: number; y: number; z: number } => {
      const [x, y, z] = toWorld(piece);
      return { x, y, z };
    };
    const from = p('cons_entry');
    for (const to of ['cons_clearing', 'cons_bench', 'cons_bench_player', 'cons_exit', 'lift_lobby_ramp_foot', 'lift_lobby_exit']) {
      const path = nav.findPath(from, p(to), { radius: 0.4 });
      assert.ok(path && path.length >= 1, `south entry -> ${to} walkable for a 0.4 m agent`);
    }
    const ring = (deg: number): P3 => {
      const [x, z] = ringPoint(deg, 28);
      return [x, 0, z];
    };
    const walks: Array<[string, P3]> = [
      ['the café order point', [-12.05, FOREST_Y + 0.08, 9]],
      ['behind the café counter', [-14.4, FOREST_Y + 0.08, 9]],
      ['the potting shed', [12.5, FOREST_Y + 0.048, 6]],
      ['the workbench', [11.76, FOREST_Y + 0.048, 6.1]],
      ['the seed trays', [11.76, FOREST_Y + 0.048, 4.34]],
      ['the north forest', [0, FOREST_Y, -12]],
      ['the east walkway', ring(50)],
      ['the west walkway', ring(290)],
    ];
    for (const [name, to] of walks) {
      assert.ok(nav.findPath(from, at(to), { radius: 0.4 }), `south entry -> ${name}`);
    }
    assert.ok(nav.findPath(p('cons_clearing'), p('cons_exit'), { radius: 0.4 }), 'north path reaches the airlock');
    // A nav target may snap around a stool. Check the straight walk through the
    // open doors to the bar against the actual player collision boxes as well.
    const bar = at([-12.05, FOREST_Y + 0.08, 9]);
    const aisle = built.collision.find(bar.x - 0.4, bar.z - 0.4, bar.x + 5.4, bar.z + 0.4, [], true);
    assert.ok(!aisle.some(c => c.maxY > bar.y + 0.05 && c.minY < bar.y + 1.8), 'clear café order lane');

    const cafeMesh = (name: string) => {
      const mesh = built.group.getObjectByName('conservatory_dome:cafe_' + name);
      assert.ok(mesh instanceof THREE.Mesh && mesh.castShadow && mesh.receiveShadow, name + ' participates in café shadows');
      return mesh;
    };
    const floor = cafeMesh('terrazzo').geometry;
    floor.computeBoundingBox();
    const centre = floor.boundingBox.getCenter(new THREE.Vector3());
    const radius = floor.boundingBox.max.x - centre.x;
    // Check actual chair backs, feet and table edges after the groups turn.
    for (const name of ['oak', 'brass', 'cane', 'marble', 'reading_table']) {
      const positions = cafeMesh(name).geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const height = positions.getY(i) - floor.boundingBox.max.y;
        if (height < -0.01 || height > 1) continue; // Exclude the brass step trim and the roof.
        const r = Math.hypot(positions.getX(i) - centre.x, positions.getZ(i) - centre.z);
        assert.ok(r <= radius, name + ' must stay on the terrace');
      }
    }
    // Local +Z is the usable side. A path to the clearing alone misses a
    // reversed seat against a planter or an approach cut off by the bench AABB.
    const garden = level.rooms.find((room) => room.id === 'C01_conservatory')!;
    for (const seat of garden.props ?? []) {
      if (seat.kit !== 'sanctuary_bench' && seat.kit !== 'park_bench') continue;
      const yaw = THREE.MathUtils.degToRad(seat.rot ?? 0);
      const [x, y, z] = seat.pos;
      const front = { x: x + 1.2 * Math.sin(yaw), y, z: z + 1.2 * Math.cos(yaw) };
      const { x: fx, z: fz } = front;
      const nearby = built.collision.find(fx - 0.4, fz - 0.4, fx + 0.4, fz + 0.4, [], true);
      assert.ok(!nearby.some((c) => c.maxY > y + 0.05 && c.minY < y + 1.8), `space in front of bench at ${x}, ${z}`);
      assert.ok(nav.findPath(p('cons_clearing'), front, { radius: 0.4 }), `reach bench front at ${x}, ${z}`);
    }
    // Static merging rebuilds the meshes and decides which ones cast shadows.
    const slats = built.group.getObjectByName('room:C01_conservatory:park_varnish');
    assert.ok(slats?.castShadow && slats.receiveShadow, 'bench slats participate in the room shadow pass');
    const contact = built.group.getObjectByName('room:C01_conservatory:bench_contact');
    assert.ok(contact && !contact.castShadow, 'the contact shade cannot cast a rectangular shadow');
    built.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) instanced.push(o);
    });
    assert.ok(instanced.length >= 3, 'the forest draws instanced');
  } finally {
    let freed = 0;
    for (const im of instanced) im.addEventListener('dispose', () => freed++);
    built.dispose();
    assert.equal(freed, instanced.length, 'every instanced mesh freed its buffers');
    g.document = prevDoc;
    g.Path2D = prevPath;
  }
});
