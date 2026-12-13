import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from '../core/validate.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { KitRegistry } from './registry.ts';

// ep03-conservatory-overhaul task 4.3 and ep03-rootworks-to-relay: with every trunk, bench, rack and machine collider in
// place and the gates as they load (the descent, service and escape gates shut; the shutter down), a 0.4 m agent walks
// from the south entry to every stop in the garden, and down the service ramp to every stop in the Rootworks. The north
// vestibule stays sealed from the garden. The level also frees the forest's instanced meshes when it is disposed
// (runtime-memory).
test('the garden and the Rootworks leave a walkable route to every stop, and the vestibule stays sealed', async () => {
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
    const from = p('cons_entry');
    const garden = ['cons_clearing', 'cons_bench', 'cons_console', 'cons_descent', 'cons_shutter_view', 'rootworks_ramp_head'];
    const rootworks = ['rootworks_ramp_foot', 'cons_tank', 'cons_tank_front', 'stalker_burn_end', 'cons_breaker', 'cons_escape', 'cons_filter_listen', 'cons_filter', 'cons_basin'];
    for (const to of [...garden, ...rootworks]) {
      const path = nav.findPath(from, p(to), { radius: 0.4 });
      assert.ok(path && path.length >= 1, `south entry -> ${to} walkable for a 0.4 m agent`);
    }
    // Below, the oxygen room reaches the basin by the standing bypass round the filters (the tunnel is a crouch).
    for (const to of ['cons_filter', 'cons_basin']) assert.ok(nav.findPath(p('cons_tank'), p(to), { radius: 0.4 }), `vessel -> ${to}`);
    // The shut escape gate and the shutter keep the north vestibule out of the garden's reach.
    assert.equal(nav.findPath(p('cons_clearing'), p('rootworks_vestibule'), { radius: 0.4 }), null, 'the vestibule is sealed from the garden');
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
