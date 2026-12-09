import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';
import { disposeMergeCaches } from './kit/merge.ts';
import { KitRegistry } from './registry.ts';
import { Level, loadLevel } from './level.ts';

function minimalLevel(): LevelData {
  return {
    id: 'dispose_test',
    name: 'Dispose Test',
    seed: 'test',
    playerStart: { room: 'R01', pos: [0, 0, 0], yaw: 0 },
    checkpoints: [],
    rooms: [
      {
        id: 'R01',
        name: 'Test Room',
        pieces: [{ kit: 'corridor_straight', cell: [0, 0, 0], rot: 0 }],
      },
    ],
    doors: [],
  };
}

test('Level.dispose and KitRegistry.dispose release geometries, pools, cached GLBs and listeners', async () => {
  const events = new EventBus();
  const scene = new THREE.Scene();
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: { custom_glb: 'mock.glb' } });
  const mockGeom = new THREE.BoxGeometry(1, 1, 1);
  const mockMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  let glbGeomDisposed = 0;
  let glbMatDisposed = 0;
  mockGeom.addEventListener('dispose', () => glbGeomDisposed++);
  mockMat.addEventListener('dispose', () => glbMatDisposed++);
  const mockGroup = new THREE.Group();
  mockGroup.add(new THREE.Mesh(mockGeom, mockMat));
  await registry.preload(['custom_glb'], async () => ({ scene: mockGroup }));
  assert.equal(registry.source('custom_glb'), 'glb');

  const level = await loadLevel(minimalLevel(), {
    materials,
    registry,
    events,
    scene,
    lightBudget: { fillLights: 4, shadowLights: 1, shadowMapSize: 512 },
  });
  scene.add(level.group);
  assert.equal(level.pool.size, 4);
  assert.equal(level.shadowPool.size, 1);
  assert.ok(level.group.children.length > 0);

  let disposedGeoms = 0;
  level.group.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
      o.geometry.addEventListener('dispose', () => disposedGeoms++);
    }
  });

  // Build nav fallback before disposing.
  const nav = level.navGraph();
  assert.ok(nav.nodes.length >= 0);

  level.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();

  assert.equal(level.pool.size, 0, 'fill light pool emptied');
  assert.equal(level.shadowPool.size, 0, 'shadow pool emptied');
  assert.equal(level.group.children.length, 0, 'level group cleared');
  assert.ok(disposedGeoms > 0, 'level geometries disposed');
  assert.equal(registry.source('custom_glb'), 'procedural', 'registry GLB cache cleared');
  assert.equal(glbGeomDisposed, 1, 'cached GLB geometry disposed');
  assert.equal(glbMatDisposed, 1, 'cached GLB material disposed');
});

test('checkpointSpot gives an authored checkpoint, scripted ones included, as an eye position and yaw; not a room-entry one to reach', () => {
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const data = minimalLevel();
  data.checkpoints = [
    { id: 'cp_room', room: 'R01', pos: [0, 0, 0], yaw: 0 },
    { id: 'cp_code', room: 'R01', pos: [1, 2, -3], yaw: 90, scripted: true },
  ];
  const level = new Level(data, { materials, registry, events: new EventBus(), scene: new THREE.Scene() });
  const spot = level.checkpointSpot('cp_code')!;
  assert.deepEqual(spot.position.toArray(), [1, 2 + 1.7, -3]);
  assert.ok(Math.abs(spot.yaw - Math.PI / 2) < 1e-9);
  assert.equal(level.checkpointSpot('cp_missing'), null);
  assert.deepEqual(level.checkpoints.map((c) => c.id), ['cp_room'], 'a scripted checkpoint is reached by code only');
  level.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();
});

test('Level.buildAsync reports monotonic progress and matches synchronous Level output', async () => {
  const eventsSync = new EventBus();
  const eventsAsync = new EventBus();
  const matSync = createMaterials(8, 4);
  const matAsync = createMaterials(8, 4);
  const regSync = new KitRegistry({ glb: {} });
  const regAsync = new KitRegistry({ glb: {} });
  const data = minimalLevel();

  const syncLevel = new Level(data, { materials: matSync, registry: regSync, events: eventsSync, scene: new THREE.Scene() });
  const progress: Array<{ f: number; label: string }> = [];
  const asyncLevel = await loadLevel(
    data,
    { materials: matAsync, registry: regAsync, events: eventsAsync, scene: new THREE.Scene() },
    { onProgress: (f, label) => progress.push({ f, label }) },
  );

  assert.ok(progress.length >= 3, 'reports multiple loading stages');
  for (let i = 1; i < progress.length; i++) {
    assert.ok(progress[i]!.f >= progress[i - 1]!.f, `progress monotonic (${progress[i - 1]!.f} -> ${progress[i]!.f})`);
  }
  assert.equal(progress.at(-1)!.f, 1, 'ends at 1.0');
  assert.deepEqual(asyncLevel.roomStats(), syncLevel.roomStats(), 'async build produces identical room geometry stats');

  syncLevel.dispose();
  asyncLevel.dispose();
  regSync.dispose();
  regAsync.dispose();
  disposeMaterials(matSync);
  disposeMaterials(matAsync);
  disposeMergeCaches();
});

test('Level builds room fogVolume, advances timed fades, tracks wakes, and collects live lights', () => {
  const events = new EventBus();
  const scene = new THREE.Scene();
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const data = minimalLevel();
  data.rooms[0]!.fogVolume = { min: [-2, 0, -2], max: [2, 0.55, 2], density: 0.45, heightFalloff: 2.2, ambient: 0.01 };
  data.rooms[0]!.lights = [{ slot: 0, pattern: 'steady', color: '#4fd6d0', intensity: 4, range: 6 }];

  const level = new Level(data, { materials, registry, events, scene });
  const vols = level.fogVolumes();
  assert.equal(vols.length, 1);
  assert.equal(vols[0]!.room, 'R01');

  assert.equal(level.setFogVolume('R01', 0.4, 2), true);
  assert.equal(level.setFogVolume('NOPE', 0.4, 2), false);

  level.update(0.5, 1.0, new THREE.Vector3(0, 1.7, 0), false);
  assert.equal(vols[0]!.visible, true);
  assert.ok(Math.abs(vols[0]!.densityScale - 0.7) < 1e-6, `halfway fade = 0.7 (got ${vols[0]!.densityScale})`);

  level.trackFogActor('priya', 0, 0, 0, 0.1);
  level.trackFogActor('priya', 0.5, 0, 0.2, 0.1);
  assert.equal(vols[0]!.drainStamps().length, 1);

  const flash = new THREE.SpotLight(0xfff1dc, 50, 20, 0.4, 0.5);
  flash.position.set(0, 1.4, -1);
  flash.target.position.set(0, 1.4, 3);
  const lights = level.collectFogLights(flash);
  assert.ok(lights.some((l) => l.isFlashlight), 'flashlight included');
  assert.ok(lights.some((l) => !l.isFlashlight && l.color.g > 0), 'active room light included');

  level.resetFogVolumes();
  assert.equal(vols[0]!.densityScale, 1);

  level.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();
});

// volumetric-fog "Fires light smoke from below" (openspec ep02-lobby-fire-redo D3): a shown fire's flames light the fog
// pass, a hidden one does not, and neither makes a scene light.
test('fires send fog-only light points for shown props in visible rooms, and make no scene light', () => {
  const build = (withFires: boolean) => {
    const data = minimalLevel();
    const room = data.rooms[0]!;
    room.fogVolume = { min: [-2, 0, -2], max: [2, 3, 2], density: 1, profile: 'smoke' };
    if (withFires) {
      room.props = [
        { kit: 'fire', pos: [0.5, 0, 0], params: { width: 1, seed: 'shown', roar: false }, shownWhen: 'burning' },
        { kit: 'fire', pos: [-0.5, 0, 0], params: { width: 1, seed: 'hidden', roar: false }, shownWhen: 'never' },
      ];
    }
    const materials = createMaterials(8, 4);
    const registry = new KitRegistry({ glb: {} });
    const level = new Level(data, { materials, registry, events: new EventBus(), scene: new THREE.Scene() });
    level.setFlagSource(() => ({ burning: true }));
    level.update(1.25, 0.016, new THREE.Vector3(0, 1.7, 0), false);
    const lightObjects: THREE.Light[] = [];
    level.group.traverse((o) => {
      if (o instanceof THREE.Light) lightObjects.push(o);
    });
    const fog = level.collectFogLights(null).map((l) => ({ x: l.position.x, y: l.position.y, r: l.color.r, g: l.color.g, b: l.color.b }));
    const done = () => {
      level.dispose();
      registry.dispose();
      disposeMaterials(materials);
      disposeMergeCaches();
    };
    return { fog, lights: lightObjects.length, done };
  };
  const bare = build(false);
  const fires = build(true);
  assert.equal(fires.fog.length, 1, 'only the shown fire lights the smoke');
  const e = fires.fog[0]!;
  assert.ok(Math.abs(e.x - 0.5) < 1e-6, 'at the shown fire');
  assert.ok(e.y > 0.3 && e.y < 2, 'at flame height');
  assert.ok(e.r > e.g && e.g > e.b, 'warm orange');
  assert.equal(fires.lights, bare.lights, 'no scene light added for the fires');
  bare.done();
  fires.done();
});

test('breakaway_light snaps loose with sparks on lightFixture:break, sweeps its shadow aim live, and resets on level:reset', () => {
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const events = new EventBus();
  const scene = new THREE.Scene();
  const data = minimalLevel();
  data.rooms[0]!.props = [{ kit: 'breakaway_light', pos: [0, 0, 0], params: { id: 'bar_1', ceiling: 3.2, amp: 0.4, period: 2.0 } }];
  data.rooms[0]!.lights = [{ id: 'bar_1', slot: 'wall', pattern: 'steady', color: '#eef8ff', intensity: 14, range: 10, shadow: true }];

  const sparks: Array<{ strong?: boolean }> = [];
  events.on('light:sparks' as never, ((p: { strong?: boolean }) => sparks.push(p)) as never);

  const level = new Level(data, { materials, registry, events, scene });
  level.setLightBudget({ fillLights: 4, shadowLights: 2, shadowMapSize: 512 });
  level.update(0, 0.016, new THREE.Vector3(0, 1.6, 0), false);
  const slot = level.roomLights('R01')[0]!;
  assert.ok(slot.light.light instanceof THREE.SpotLight, 'bound as a shadow-casting SpotLight');
  const spot = slot.light.light;
  const startY = slot.position.y;
  const aimX = (): number => {
    const d = new THREE.Vector3().subVectors(spot.target.position, spot.position).normalize();
    return d.x;
  };
  const startAimX = aimX();

  // Trigger live break: emits strong sparks immediately and drops/swings the followed light + shadow aim.
  events.emit('lightFixture:break' as never, { id: 'bar_1', instant: false } as never);
  assert.ok(sparks.length >= 2 && sparks.some((s) => s.strong), 'initial strong spark burst emitted on break');

  const aimXs: number[] = [];
  let worstZ = 0;
  let highestY = -1;
  // The drop, the burst and more than two full swing periods (medbay-volumetric-fog D7).
  for (let i = 1; i <= 120; i++) {
    level.update(i * 0.05, 0.05, new THREE.Vector3(0, 1.6, 0), false);
    const d = new THREE.Vector3().subVectors(spot.target.position, spot.position).normalize();
    if (i <= 40) aimXs.push(d.x);
    worstZ = Math.max(worstZ, Math.abs(d.z));
    highestY = Math.max(highestY, d.y);
  }
  const minAim = Math.min(...aimXs);
  const maxAim = Math.max(...aimXs);
  assert.ok(slot.position.y < startY - 0.35, `bar dropped below ceiling (${startY.toFixed(2)} -> ${slot.position.y.toFixed(2)})`);
  assert.ok(maxAim - minAim > 0.4, `shadow aim sweeps widely while swinging (${minAim.toFixed(2)}..${maxAim.toFixed(2)})`);
  // The drop pitch never tips the beam along the bar (toward the glass): it leans only sideways, and always points down.
  assert.ok(worstZ < Math.sin((3 * Math.PI) / 180), `beam never leans along the bar (worst |z| ${worstZ.toFixed(3)})`);
  assert.ok(highestY < -0.5, `beam keeps pointing at the floor (highest y ${highestY.toFixed(2)})`);
  assert.ok(sparks.length >= 4, 'secondary sparks emitted as cable catches the drop');

  // Reset restores intact horizontal pose silently.
  const sparksBeforeReset = sparks.length;
  events.emit('level:reset' as never, {} as never);
  level.update(3.0, 0.016, new THREE.Vector3(0, 1.6, 0), false);
  level.update(3.016, 0.016, new THREE.Vector3(0, 1.6, 0), false);
  assert.ok(Math.abs(slot.position.y - startY) < 0.02, 'reset returns bar to ceiling height');
  assert.ok(Math.abs(aimX() - startAimX) < 0.02, `reset returns aim to intact angle (${aimX().toFixed(3)} vs ${startAimX.toFixed(3)})`);
  assert.equal(sparks.length, sparksBeforeReset, 'reset emits no sparks');

  level.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();
});

test('breakaway_light: `hang` lowers the fixture on chains, and a bloodied break shows the housing blood mark (medbay-volumetric-fog D8)', () => {
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const events = new EventBus();
  const scene = new THREE.Scene();
  const data = minimalLevel();
  data.rooms[0]!.props = [
    { kit: 'breakaway_light', pos: [0, 0, 0], params: { id: 'high', ceiling: 3.2 } },
    { kit: 'breakaway_light', pos: [2, 0, 0], params: { id: 'low', ceiling: 3.2, hang: 0.8, length: 0.9 } },
  ];
  data.rooms[0]!.lights = [
    { id: 'high', slot: 'wall', pattern: 'steady', color: '#eef8ff', intensity: 10, range: 8 },
    { id: 'low', slot: 'wall', pattern: 'steady', color: '#eef8ff', intensity: 9, range: 7, shadow: false },
  ];
  const sparks: unknown[] = [];
  events.on('light:sparks' as never, ((p: unknown) => sparks.push(p)) as never);
  const level = new Level(data, { materials, registry, events, scene });
  level.setLightBudget({ fillLights: 4, shadowLights: 0, shadowMapSize: 512 });
  level.update(0, 0.016, new THREE.Vector3(0, 1.6, 0), false);

  const marks = (): THREE.Object3D[] => {
    const out: THREE.Object3D[] = [];
    level.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if ((o as THREE.Mesh).isMesh && m && !Array.isArray(m) && m.name.startsWith('blood-tex-')) out.push(o);
    });
    return out;
  };
  const isShown = (o: THREE.Object3D): boolean => {
    let v = o.visible;
    o.traverseAncestors((a) => void (v &&= a.visible));
    return v;
  };
  const shown = (): number => marks().filter(isShown).length;
  assert.ok(marks().length >= 2, 'each fixture carries a blood mark');
  assert.equal(shown(), 0, 'hidden while intact');

  // A plain break (the east bar at lights-on) shows no blood.
  events.emit('lightFixture:break' as never, { id: 'high', instant: true } as never);
  assert.equal(shown(), 0, 'no blood on a plain break');
  // The head hit: a bloodied break shows the mark on that fixture only, and it swings with the bar.
  events.emit('lightFixture:break' as never, { id: 'low', instant: true, bloodied: true } as never);
  const visible = marks().filter(isShown);
  assert.ok(visible.length > 0, 'blood shows after the head hit');
  assert.ok(visible.every((o) => o.getWorldPosition(new THREE.Vector3()).x > 1), 'only on the fixture that was hit');
  assert.equal(sparks.length, 0, 'instant breaks make no sparks');

  events.emit('level:reset' as never, {} as never);
  assert.equal(shown(), 0, 'reset hides it again');

  level.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();
});
