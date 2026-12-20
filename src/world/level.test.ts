import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';
import { disposeSeabedCache, preloadSeabed } from '../render/fx/seabed.ts';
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

test('restoring inside an entry trigger counts as a fresh arrival only on relocation', () => {
  const data = minimalLevel();
  data.rooms[0]!.triggers = [{ id: 'entry', on: 'enter', box: [[-1, 0, -1], [1, 3, 1]], once: true, emit: 'conservatory:entered' }];
  const events = new EventBus();
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const level = new Level(data, { materials, registry, events, scene: new THREE.Scene() });
  const arrivals: string[] = [];
  events.on('trigger:fired', ({ id }) => arrivals.push(id));
  const eye = new THREE.Vector3(0, 1.7, 0);
  try {
    level.update(0, 0.016, eye, false);
    level.rearmTrigger('entry');
    level.update(0.016, 0.016, eye, false);
    assert.deepEqual(arrivals, ['entry']);
    level.rearmTrigger('entry', { afterRelocation: true });
    level.update(0.032, 0.016, eye, false);
    level.update(0.048, 0.016, eye, false);
    assert.deepEqual(arrivals, ['entry', 'entry']);
  } finally {
    level.dispose();
    disposeMaterials(materials);
  }
});

test('repeated station fittings retain flicker but isolate blackout, controls and disposal', async () => {
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  function instance(id: string, x: number) {
    const data = minimalLevel();
    data.seed = id;
    const room = data.rooms[0]!;
    room.location = 'test/station';
    room.props = [
      { kit: 'ep01_dispatch', member: 'desk', pos: [x, 0, 0], visualKey: 'station:desk' },
      { kit: 'breakaway_light', member: 'bar', pos: [x, 0, 0], params: { id } },
    ];
    room.lights = [
      { id, slot: 'ceiling', pattern: 'steady', visualKey: 'station:lamp', mount: { source: 'desk', emitter: 0, kind: 'ceiling' } },
      { slot: 'wall', pattern: 'steady', visualKey: 'station:bar', mount: { source: 'bar', emitter: 0, kind: 'wall' } },
    ];
    if (x) { room.props.reverse(); room.lights.reverse(); }
    return { data, deps: { materials, registry, events: new EventBus(), scene: new THREE.Scene() } };
  }
  const first = instance('first', 0), second = instance('return', 4);
  const a = new Level(first.data, first.deps);
  const b = await loadLevel(second.data, second.deps);
  try {
    const lamp = (level: Level) => level.roomLights('R01').find(s => s.kind === 'ceiling')!;
    const left = lamp(a), right = lamp(b);
    assert.equal(left.light.seed, right.light.seed);
    assert.ok(Math.abs(right.position.x - left.position.x - 4) < 1e-5);
    const bulb = right.light.emissives.at(-1)!;
    const lit = bulb.emissive.getHex();
    assert.ok(lit);
    a.tintRoomLights('R01', 'black');
    assert.equal(left.light.emissives.at(-1)!.emissive.getHex(), 0);
    assert.equal(bulb.emissive.getHex(), lit);
    a.dispose();
    assert.ok(b.tintRoomLights('R01', 'black'));
    assert.equal(bulb.emissive.getHex(), 0);
    assert.ok(b.tintRoomLights('R01', 'none'));
    assert.equal(bulb.emissive.getHex(), lit);
  } finally {
    b.dispose();
    registry.dispose();
    disposeMaterials(materials);
    disposeMergeCaches();
  }
});

test('discarding a prepared world leaves the shared seabed bitmaps usable until session teardown', async t => {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const scene = new THREE.Group();
  let closed = 0;
  const texture = () => new THREE.Texture({ close() { closed++; } } as unknown as ImageBitmap);
  const ground = texture();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(20, 1, 20), new THREE.MeshStandardMaterial({ map: ground })));
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({
    map: texture(), normalMap: texture(), aoMap: texture(),
  })));
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => ({ scene }));
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  try {
    await preloadSeabed();
    for (let i = 0; i < 2; i++) {
      const level = new Level(minimalLevel(), { materials, registry, events: new EventBus(), scene: new THREE.Scene(), inventory: null });
      const floor = level.group.getObjectByName('seabed-ground') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      assert.equal(floor.material.map, ground);
      level.dispose();
      assert.equal(closed, 0);
    }
  } finally {
    registry.dispose();
    disposeSeabedCache();
    disposeMaterials(materials);
    disposeMergeCaches();
  }
  assert.equal(closed, 4);
});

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

test('ocean life outside a window never swims or drifts into another room built in front of it (exterior-ocean)', () => {
  const events = new EventBus();
  const scene = new THREE.Scene();
  const materials = createMaterials(8, 4);
  const registry = new KitRegistry({ glb: {} });
  const data = minimalLevel();
  // 12 m of glass facing north (-Z), and a second room 4 m out from its middle cell, inside the water's 8.5 m reach.
  data.rooms[0]!.pieces = [0, 1, 2].map((x) => ({ kit: 'wall_window', cell: [x, 0, 0] as [number, number, number], rot: 0 }));
  data.rooms.push({ id: 'R02', name: 'Neighbour', pieces: [{ kit: 'corridor_straight', cell: [1, 0, -2], rot: 0 }] });
  const level = new Level(data, { materials, registry, events, scene });
  const keepOut = level.debug.rooms.find((r) => r.id === 'R02')!.cells;
  assert.ok(keepOut.length > 0);
  const life = level.group.getObjectByName('room:R01')!.getObjectByName('ocean-life')!;
  const fish = life.getObjectByName('ocean-fish') as THREE.InstancedMesh;
  const specks = life.getObjectByName('ocean-bubbles-plankton') as THREE.Points;
  const inside = (p: THREE.Vector3): boolean => keepOut.some((b) => b.containsPoint(p));

  // Every fish along its whole patrol (the shader's track: `span` along X, `ampY` up and down, 0.18 in Z, nose to tail).
  const track = fish.geometry.getAttribute('aTrack');
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  let outside = 0;
  assert.ok(fish.count > 0, 'some fish are left outside the glass');
  for (let i = 0; i < fish.count; i++) {
    fish.getMatrixAt(i, m);
    const span = track.getX(i);
    const amp = track.getW(i);
    for (let s = -1; s <= 1; s += 0.05) {
      for (const [dx, dy, dz] of [[0.16, 0, 0], [-0.27, 0, 0], [0, amp + 0.09, 0], [0, -amp - 0.07, 0], [0, 0, 0.18], [0, 0, -0.18]] as const) {
        p.set(s * span + dx, dy, dz).applyMatrix4(m);
        assert.ok(!inside(p), `fish ${i} swims into R02 at ${p.toArray().map((v) => v.toFixed(2)).join(', ')}`);
      }
    }
    p.set(0, 0, 0).applyMatrix4(m);
    if (p.z < -2) outside++;
  }
  assert.equal(outside, fish.count, 'the fish are on the water side of the glass');

  // Every speck at the ends of its drift (bubbles rise half their span either way; plankton sway up to 0.45 m).
  const pos = specks.geometry.getAttribute('position');
  const motion = specks.geometry.getAttribute('aMotion');
  assert.ok(pos.count > 0, 'some specks are left');
  for (let i = 0; i < pos.count; i++) {
    const bubble = motion.getW(i) > 0.5;
    const reach = bubble ? [0.07, motion.getY(i) / 2, 0.07] : [0.45, 0.25, 0.2];
    for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
      p.set(pos.getX(i) + sx * reach[0]!, pos.getY(i) + sy * reach[1]!, pos.getZ(i) + sz * reach[2]!);
      assert.ok(!inside(p), `speck ${i} drifts into R02`);
    }
  }

  level.dispose();
  registry.dispose();
  disposeMaterials(materials);
  disposeMergeCaches();
});
