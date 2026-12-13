import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import '../../../headlessSlice.ts';
import { catmullRom, clearChain } from '../../../../ai/walkPath.ts';
import { EventBus } from '../../../../core/events.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../../../../render/materials.ts';
import { Level } from '../../../level.ts';
import { KitRegistry } from '../../../registry.ts';
import { disposeMergeCaches } from '../../merge.ts';

// The deck can be continuous and still be pinched off by a bollard and a
// cable drum after Recast shrinks the path for a player capsule.
test('Hale clears the pool on his way to decon and Jay can reach Dock Control and return', () => {
  const source = readLevel('research_wing') as LevelData;
  const rooms = source.rooms.filter(r => r.id === 'W8' || r.id === 'W9')
    .map(r => ({ ...r, props: r.props?.filter(p => p.kit !== 'door_sign') ?? [] }));
  const doors = source.doors.filter(d => d.id === 'D_W9_W8');
  const data = { ...source, rooms, doors, vents: [], glass: [], pickups: [], checkpoints: [], mapStations: [] };
  const materials = createMaterials(8, 1);
  const registry = new KitRegistry({ glb: {} });
  const level = new Level(data, { materials, registry, events: new EventBus(), scene: new Scene() });
  try {
    assert.ok(level.setDoor('D_W9_W8', 'open'));
    level.pryDoor('D_W9_W8', 1, 0); // finish the slide before testing the threshold
    // A clear destination is insufficient for a scripted walk. Every leg
    // must clear the raised coaming and the other solid deck fittings.
    const walk = catmullRom(level.walk('hale_exit')!.points);
    assert.ok(clearChain(level.collision, walk, 0.3), 'Hale clears the rim through the turn');
    level.setFlagSource(() => ({ act_jay: true }));
    const nav = level.navGraph();
    const point = (x: number, z: number) => ({ x, y: 0, z });
    const gate = point(84, 88);
    const counter = point(86, 100);
    const pickup = point(87.2, 100);
    for (const [a, b] of [[gate, counter], [counter, pickup], [pickup, gate]] as const) {
      const path = nav.findPath(a, b, { radius: 0.35 });
      assert.ok(path?.length, `no path from ${a.x},${a.z} to ${b.x},${b.z}`);
      const end = path.at(-1)!;
      assert.ok(Math.hypot(end.x - b.x, end.z - b.z) < 0.35);
    }
  } finally {
    level.dispose();
    registry.dispose();
    disposeMaterials(materials);
    disposeMergeCaches();
  }
});
