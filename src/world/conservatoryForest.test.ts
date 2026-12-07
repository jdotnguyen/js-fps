import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from '../core/validate.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { KitRegistry } from './registry.ts';

// ep03-conservatory-overhaul task 4.3, spec conservatory "Walking room between the trees": with every trunk, bench and
// machine collider in place, a 0.4 m agent can walk from the south entry to the clearing, the bench, the console, the
// O2 tank and the north exit. The level also frees the forest's instanced meshes when it is disposed (runtime-memory).
test('the forest leaves a walkable route from the south entry to every stop in the dome', async () => {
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
    const doors = (built as unknown as { doors: Array<{ collider: { enabled: boolean } }> }).doors;
    for (const d of doors) d.collider.enabled = false;
    const nav = built.navGraph();
    const p = (id: string): { x: number; y: number; z: number } => {
      const a = built.anchor(id);
      assert.ok(a, `anchor ${id}`);
      return { x: a.pos.x, y: a.pos.y, z: a.pos.z };
    };
    const from = p('cons_entry');
    for (const to of ['cons_clearing', 'cons_bench', 'cons_console', 'cons_tank', 'cons_exit']) {
      const path = nav.findPath(from, p(to), { radius: 0.4 });
      assert.ok(path && path.length >= 1, `south entry -> ${to} walkable for a 0.4 m agent`);
    }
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
