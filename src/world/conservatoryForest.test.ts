import assert from 'node:assert/strict';
import test from 'node:test';
import { validate } from '../core/validate.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { DOME_BREAKER, DOME_CONSOLE, DOME_O2_MANIFOLD } from './kit/conservatory.ts';
import { KitRegistry } from './registry.ts';
import { HIDING_ANCHORS } from './setpieces/conservatory/hiding.ts';
import { LOOP_GAP, STALKER_LOOPS } from './setpieces/conservatory/loops.ts';
import { planStalkerRoute } from './setpieces/conservatory/stalkerPath.ts';
import { STEALTH_STEPS } from './setpieces/conservatory/steps.ts';

// ep03-conservatory-overhaul task 4.3, spec conservatory "Walking room between the trees": with every trunk, bench and
// machine collider in place, a 0.4 m agent can walk from the south entry to the clearing, the bench, the console, the
// O2 tank, the breaker, Giles's hiding places and the north exit. The level also frees the forest's instanced meshes when it is disposed (runtime-memory).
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
    for (const to of ['cons_clearing', 'cons_bench', 'cons_console', 'cons_tank', 'cons_breaker', 'cons_box', 'cons_valve', 'stalker_burn_end', 'cons_exit', ...Object.values(HIDING_ANCHORS).flat()]) {
      const path = nav.findPath(from, p(to), { radius: 0.4 });
      assert.ok(path && path.length >= 1, `south entry -> ${to} walkable for a 0.4 m agent`);
    }
    // ep03-conservatory-blackout D5: each step's loop is walkable for the Stalker, crosses the centre path and leaves the
    // way to the step's machine open. The walk itself is measured, not only its anchors.
    const machine = { lights: DOME_CONSOLE, tank: DOME_O2_MANIFOLD, breaker: DOME_BREAKER } as const;
    for (const step of STEALTH_STEPS) {
      const at = { x: machine[step].pos[0] + 4, z: machine[step].pos[2] - 40 };
      const loop = STALKER_LOOPS[step].map((l) => p(l.anchor));
      let crossings = 0;
      loop.forEach((a, i) => {
        const from = STALKER_LOOPS[step][i]!.anchor;
        const route = planStalkerRoute(nav, a, loop[(i + 1) % loop.length]!);
        assert.ok(route, `${step}: no way on from ${from}`);
        let prev: { x: number; z: number } = a;
        for (const q of route) {
          for (let t = 0; t <= 1; t += 0.05) {
            const d = Math.hypot(prev.x + (q.x - prev.x) * t - at.x, prev.z + (q.z - prev.z) * t - at.z);
            assert.ok(d >= LOOP_GAP, `${step}: the loop passes ${d.toFixed(1)} m from its machine after ${from}`);
          }
          if (Math.sign(prev.x - 4.01) !== Math.sign(q.x - 4.01)) crossings++;
          prev = q;
        }
      });
      assert.ok(crossings >= 2, `${step}: the loop crosses the centre path`);
      assert.ok(STALKER_LOOPS[step].filter((l) => l.listen > 0).length >= 2, `${step}: places to listen`);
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
