import assert from 'node:assert/strict';
import test from 'node:test';
import type { Aabb, ColliderQuery } from '../../../actors/motor.ts';
import { segmentBox, type P3 } from '../../../ai/nav.ts';
import { validate } from '../../../core/validate.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import { levelValidator } from '../../../data/types/level.ts';
import { KitRegistry } from '../../registry.ts';
import { STALKER_NAV, planStalkerRoute } from './stalkerPath.ts';

// ep03-conservatory-overhaul D11, spec conservatory "The Stalker moves around obstacles in the dome": a route to a point
// behind a trunk goes round it, and no point on it lies inside a solid collider. Checked on the real dome (its forest's
// trunk colliders and its navmesh), for the planner and for the encounter's Stalker as it hunts and patrols.

/** Body height band a solid must reach into to stop the Stalker (above a step, below its back). */
const BAND = { low: 0.36, high: 1.8 };

/** The solid boxes whose footprint lies within `r` of p in the body's height band. */
function solidsAt(world: ColliderQuery, p: P3, r: number): Aabb[] {
  return world.query(p.x - r, p.z - r, p.x + r, p.z + r, []).filter((b) => {
    if (b.max[1] <= p.y + BAND.low || b.min[1] >= p.y + BAND.high) return false;
    const dx = Math.max(b.min[0] - p.x, 0, p.x - b.max[0]);
    const dz = Math.max(b.min[2] - p.z, 0, p.z - b.max[2]);
    return Math.hypot(dx, dz) < r;
  });
}

/** Every point every 5 cm along a polyline. */
function* along(pts: readonly P3[]): Generator<P3> {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05));
    for (let k = 0; k <= n; k++) yield { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
  }
}

async function buildDome() {
  const g = globalThis as { document?: unknown; Path2D?: unknown };
  const prev = { doc: g.document, path: g.Path2D };
  const noop = (): undefined => undefined;
  const grad = (): { addColorStop: () => undefined } => ({ addColorStop: noop });
  const ctx = new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad }, { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) });
  g.document ??= { createElement: () => ({ width: 64, height: 64, getContext: () => ctx, style: {} }) };
  g.Path2D ??= function Path2D(): unknown {
    return new Proxy({}, { get: () => noop });
  };
  const THREE = await import('three');
  const { EventBus } = await import('../../../core/events.ts');
  const { createMaterials } = await import('../../../render/materials.ts');
  const { loadLevel } = await import('../../level.ts');
  const { initNavmesh } = await import('../../../ai/navmesh.ts');
  await initNavmesh();
  const registry = new KitRegistry({ glb: {} });
  const level = validate(levelValidator(registry.ids()), readLevel('stairwell'), 'episodes/ep03/levels/stairwell');
  const events = new EventBus();
  const built = await loadLevel(level, { materials: createMaterials(8, 4), registry, events, scene: new THREE.Scene() });
  const restore = (): void => {
    built.dispose();
    g.document = prev.doc;
    g.Path2D = prev.path;
  };
  return { THREE, built, EventBus, restore, events };
}

// ep03-rootworks-to-relay D3: the hunt's short routes are destinations on two floors, so each has to be walkable from
// the one before it, on its own deck, or the creature stands and waits.
test('every crossing of the hunt, and the way down the pumps call it by, is walkable on the real floors', async () => {
  const { built, restore, events } = await buildDome();
  try {
    for (const id of ['ramp', 'descent', 'service'] as const) events.emit('rootworks:gate', { id, open: true, instant: true });
    const { PUMP_ROUTE, STALKER_LOOPS } = await import('./loops.ts');
    const nav = built.navGraph();
    const broken: string[] = [];
    const leg = (name: string, from: P3, to: P3): void => {
      const route = planStalkerRoute(nav, from, to);
      const end = route?.at(-1);
      if (!end || Math.hypot(end.x - to.x, end.z - to.z) > STALKER_NAV.dropLastLeg || Math.abs(end.y - to.y) > 0.6) {
        broken.push(`${name}: ${from.x.toFixed(1)},${from.y},${from.z.toFixed(1)} -> ${to.x.toFixed(1)},${to.y},${to.z.toFixed(1)}`);
      }
    };
    for (const [name, loop] of Object.entries(STALKER_LOOPS)) {
      loop.forEach((stop, i) => leg(`${name} ${stop.anchor}`, stop.pos, loop[(i + 1) % loop.length]!.pos));
    }
    PUMP_ROUTE.slice(1).forEach((p, i) => leg(`pump route ${i + 1}`, PUMP_ROUTE[i]!, p));
    // And from one set of crossings to the next, the way the hunt moves on.
    leg('garden to the pump route', STALKER_LOOPS.lights[0]!.pos, PUMP_ROUTE[0]!);
    leg('pump route to the basin', PUMP_ROUTE.at(-1)!, STALKER_LOOPS.tank[0]!.pos);
    leg('basin to the vessel', STALKER_LOOPS.tank[0]!.pos, STALKER_LOOPS.breaker[0]!.pos);
    leg('listen at the filter', STALKER_LOOPS.tank[0]!.pos, built.anchor('cons_filter_listen')!.pos);
    leg('valve lure', STALKER_LOOPS.breaker[0]!.pos, built.anchor('cons_tank_front')!.pos);
    assert.deepEqual(broken, []);
  } finally {
    restore();
  }
});

/** The forest's trunk colliders: tall, narrow solids standing on the dome's floor. */
function trunks(world: ColliderQuery): Aabb[] {
  return world.query(-26, -70, 34, -10, []).filter((b) => {
    const w = b.max[0] - b.min[0];
    const d = b.max[2] - b.min[2];
    return Math.abs(b.min[1] - 30.8) < 0.3 && b.max[1] - b.min[1] > 2.5 && w < 2 && d < 2 && Math.hypot((b.min[0] + b.max[0]) / 2 - 4, (b.min[2] + b.max[2]) / 2 + 40) < 24;
  });
}

/** A start and a goal on either side of `trunk`, both clear standing room, the straight line between them through it. */
function across(world: ColliderQuery, trunk: Aabb, from: P3 | null, reach: number): { from: P3; to: P3 } | null {
  const cx = (trunk.min[0] + trunk.max[0]) / 2;
  const cz = (trunk.min[2] + trunk.max[2]) / 2;
  const half = Math.max(trunk.max[0] - cx, trunk.max[2] - cz);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const to = { x: cx + dx * (half + 0.9), y: 30.8, z: cz + dz * (half + 0.9) };
    const start = from ?? { x: cx - dx * (half + 2.5), y: 30.8, z: cz - dz * (half + 2.5) };
    if (Math.hypot(to.x - start.x, to.z - start.z) > reach) continue;
    if (solidsAt(world, to, 0.5).length || solidsAt(world, start, 0.5).length) continue;
    if (!segmentBox(start.x, 31.8, start.z, to.x, 31.8, to.z, trunk)) continue;
    return { from: start, to };
  }
  return null;
}

test('the Stalker plans round a trunk to a point behind it, and every point of its route is clear of every solid', async () => {
  const { built, restore } = await buildDome();
  try {
    const nav = built.navGraph();
    const world = nav.world;
    const forest = trunks(world);
    assert.ok(forest.length >= 4, `the dome has its forest (${forest.length} trunks)`);
    let checked = 0;
    for (const trunk of forest) {
      const pair = across(world, trunk, null, Infinity);
      if (!pair) continue;
      const route = planStalkerRoute(nav, pair.from, pair.to);
      assert.ok(route && route.length > 0, `a route round the trunk at ${trunk.min[0].toFixed(1)},${trunk.min[2].toFixed(1)}`);
      const end = route.at(-1)!;
      assert.ok(Math.hypot(end.x - pair.to.x, end.z - pair.to.z) <= STALKER_NAV.dropLastLeg, 'it ends at the noise, or as near it as the floor allows');
      for (const p of along([pair.from, ...route])) {
        const hit = solidsAt(world, p, 0.05);
        assert.equal(hit.length, 0, `route point ${p.x.toFixed(2)},${p.z.toFixed(2)} lies inside a solid`);
      }
      if (++checked >= 8) break;
    }
    assert.ok(checked >= 4, `enough trunks checked (${checked})`);
  } finally {
    restore();
  }
});

test("the encounter's Stalker hunts a noise behind a trunk and patrols the dome without ever standing inside a solid", async () => {
  const { THREE, built, EventBus, restore } = await buildDome();
  try {
    const { createConservatoryEncounter } = await import('../conservatoryEncounter.ts');
    const nav = built.navGraph();
    const world = nav.world;
    const events = new EventBus();
    const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
    const inst = createConservatoryEncounter({ loadModel: async () => stalker as never }).attach({
      id: 'stairwell',
      materials: {} as never,
      events,
      roomGroup: (id) => built.roomGroup(id),
      anchor: (id) => built.anchor(id),
      navGraph: () => nav,
      colliders: world,
    })!;
    assert.ok(inst);
    events.emit('conservatory:restore', { state: 'stealth' });
    await new Promise((r) => setTimeout(r, 0)); // the model loads
    const player = { x: 4, y: 32, z: -12.2 }; // at the south entry, far from it
    const here = (): P3 => ({ x: stalker.root.position.x, y: stalker.root.position.y, z: stalker.root.position.z });
    const inside: string[] = [];
    const sample = (): void => {
      const p = here();
      if (solidsAt(world, p, 0.05).length) inside.push(`${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`);
    };

    // A sprint heard behind the nearest trunk it has one across.
    const start = here();
    let pair: { from: P3; to: P3 } | null = null;
    for (const t of trunks(world).sort((a, b) => Math.hypot(a.min[0] - start.x, a.min[2] - start.z) - Math.hypot(b.min[0] - start.x, b.min[2] - start.z))) {
      pair = across(world, t, start, 15);
      if (pair) break;
    }
    assert.ok(pair, 'a trunk between the Stalker and a noise');
    const sprint = (): void => events.emit('player:footstep', { surface: 'grate', x: pair.to.x, y: pair.to.y, z: pair.to.z, sprint: true });
    sprint();
    let nearest = Infinity;
    for (let i = 0; i < 160; i++) {
      // One noise only brings it near (ep03-conservatory-blackout D6); a second makes it charge the place.
      if (i === 30) sprint();
      inst.update?.(0.05, player);
      sample();
      nearest = Math.min(nearest, Math.hypot(stalker.root.position.x - pair.to.x, stalker.root.position.z - pair.to.z));
    }
    assert.ok(nearest < STALKER_NAV.dropLastLeg, `it reaches the noise behind the trunk (${nearest.toFixed(2)} m)`);

    // Then its patrol round the forest and along the walkway.
    let walked = 0;
    let last = here();
    for (let i = 0; i < 1800; i++) {
      inst.update?.(0.05, player);
      sample();
      const p = here();
      walked += Math.hypot(p.x - last.x, p.z - last.z);
      last = p;
    }
    assert.ok(walked > 30, `it patrols (${walked.toFixed(0)} m)`);
    assert.deepEqual(inside.slice(0, 5), [], `never inside a solid (${inside.length} frames)`);
    inst.dispose();
  } finally {
    restore();
  }
});

// Playtest bug 2 (ep03-conservatory-overhaul D9): on the real dome the walk-past stopped at the lobby exit, 22 m from
// Okafor (the nav refused the stepped ramp), and went straight to `gone`. It must come down the lobby path to pause a
// couple of metres from him at the bench, then walk past on the side away from him once the static sounds.
test('the walk-past on the real dome comes down to the bench, pauses close to Okafor and walks past wide of him', async () => {
  const { THREE, built, EventBus, restore } = await buildDome();
  try {
    const { createConservatoryEncounter, WALKPAST } = await import('../conservatoryEncounter.ts');
    const { LIFT_CLIMB } = await import('./liftClimb.ts');
    const nav = built.navGraph();
    const events = new EventBus();
    const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
    const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach({
      id: 'stairwell',
      materials: {} as never,
      events,
      roomGroup: (id) => built.roomGroup(id),
      anchor: (id) => built.anchor(id),
      navGraph: () => nav,
      colliders: nav.world,
    })!;
    const player = built.anchor('cons_bench_player')!.pos;
    const radio = built.anchor('cons_bench')!.pos.clone().setY(32.1); // Giles's handheld, crouched at his bench
    const flat = (p: P3): number => Math.hypot(p.x - player.x, p.z - player.z);
    const beats: Array<{ beat: string; t: number; at: P3 }> = [];
    let t = 0;
    const here = (): P3 => ({ x: stalker.root.position.x, y: stalker.root.position.y, z: stalker.root.position.z });
    events.on('conservatory:walkpast_beat', (e) => beats.push({ beat: e.beat, t, at: here() }));
    events.on('conservatory:walkpast_static', () => events.emit('conservatory:radio_heard', { x: radio.x, y: radio.y, z: radio.z }));
    events.emit('conservatory:restore', { state: 'lift_climb' });
    await new Promise((r) => setTimeout(r, 0));
    let closest = Infinity;
    let strikes = 0;
    events.on('conservatory:shutter_impact', () => { strikes++; });
    for (let i = 0; i < 2400 && !beats.some((b) => b.beat === 'done'); i++, t += 0.05) {
      inst.update?.(0.05, player);
      if (beats.at(-1)?.beat === 'lure' && !beats.some((b) => b.beat === 'static')) {
        beats.push({ beat: 'static', t, at: here() });
        events.emit('conservatory:walkpast_static', {});
      }
      if (beats.some((b) => b.beat === 'static') && !beats.some((b) => b.beat === 'gone')) {
        const d = flat(here());
        if (d < closest) {
          closest = d;
        }
      }
    }
    const beat = (n: string) => beats.find((b) => b.beat === n);
    assert.deepEqual(beats.map((b) => b.beat), ['start', 'pause', 'lure', 'static', 'gone', 'done']);
    const pause = beat('pause')!;
    assert.ok(flat(pause.at) >= 1.9 && flat(pause.at) <= 3.2, `it pauses close to Okafor (${flat(pause.at).toFixed(2)} m), not in the lobby`);
    assert.ok(Math.abs(pause.at.y - 30.8) < 0.3, 'down on the forest floor');
    // The chase runs clear of him and ends back in his path at the shutter.
    assert.ok(closest >= 1.8, `it never comes closer than 1.8 m on the way past (${closest.toFixed(2)} m)`);
    const gone = beat('gone')!;
    const pane = built.anchor('cons_shutter_view')!.pos;
    assert.equal(strikes, 1, 'it strikes the shutter once');
    assert.ok(Math.hypot(gone.at.x - pane.x, gone.at.z - pane.z) < 5, 'it has turned back into the lane at the handoff');
    assert.ok(gone.t - beat('static')!.t >= WALKPAST.minPastSeconds, 'gone only after it has walked past');
    assert.ok(Math.hypot(gone.at.x - pause.at.x, gone.at.z - pause.at.z) >= WALKPAST.minPastDistance - 0.5, 'and well on past him');
    inst.dispose();
  } finally {
    restore();
  }
});
