import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// ep02-ending-and-credits D1, D8: the Security Room's stage builds from the level kit and frees what it built.
// Headless: stub 2D canvases (the monitor's screen) like world/headlessSlice.ts.
const noop = (): void => undefined;
const ctx2d = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, style: {} }) };

const { KitRegistry } = await import('../world/registry.ts');
const { loadSecurityRoom, shotSeconds } = await import('./securityRoomData.ts');
const { CCTV_FEED, SecurityRoomStage, PRIYA_INFECTION } = await import('./securityRoomStage.ts');
const { sampleMidRoll, samplePrelude } = await import('./securityRoomTimeline.ts');
const { FEED_SIZE } = await import('../render/cameraFeed.ts');
const { default: priyaPack } = await import('../data/cast/priya/mocap.json', { with: { type: 'json' } });

const data = loadSecurityRoom();

/** Every material the kit asks for: one each, so the test can tell owned finishes from the rest. */
function finishes(): Record<string, THREE.MeshStandardMaterial> {
  return new Proxy({} as Record<string, THREE.MeshStandardMaterial>, { get: (t, k: string) => (t[k] ??= new THREE.MeshStandardMaterial({ name: k })) });
}

/** Node cannot import a pack the way the game does; Priya's is handed over directly. */
const loadMocapPack = async (lib: { addPack(name: string, raw: never): void }, name: string): Promise<void> => {
  if (name === 'priya') lib.addPack(name, priyaPack as never);
};

function build() {
  const draws = { scene: 0, look: 0 };
  const stage = new SecurityRoomStage(data, { materials: finishes() as never, registry: new KitRegistry({ glb: {} }), loadMocapPack }, { scene: () => void draws.scene++, look: () => void draws.look++ });
  return { stage, draws };
}

test('the room, its dressing, Priya and the monitor feed are built', () => {
  const { stage } = build();
  const kits = new Set<string>();
  stage.scene.traverse((o) => void (o.name && kits.add(o.name)));
  assert.ok(stage.scene.getObjectByName('feed:hall'), 'the desk monitor shows the feed');
  const feed = stage.feeds.get('hall')!;
  assert.equal(feed.state, 'live');
  assert.equal(feed.fps, 10);
  assert.deepEqual([feed.raw.width, feed.raw.height], [FEED_SIZE.w, FEED_SIZE.h]);
  assert.deepEqual(feed.camera.position.toArray(), [...data.feed.from]);
  assert.equal((stage.scene.getObjectByName('feed:hall') as THREE.Mesh).material, feed.screen);
  assert.equal(stage.priya.group.parent, stage.scene);
  assert.equal(stage.priya.infection, PRIYA_INFECTION);
  let meshes = 0;
  stage.scene.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes++));
  assert.ok(meshes > 40, `${meshes} meshes: walls, floors, ceilings and props`);
  const lights = stage.scene.children.filter((o) => (o as THREE.Light).isLight);
  assert.equal(lights.length, 2 + data.lights.hall.length + 1);
  stage.dispose();
});

test('the feed renders at 10 fps, and Priya is put where each shot has her', () => {
  const { stage, draws } = build();
  const from = data.prelude.priya.start + 0.5;
  for (let i = 0; i < 60; i++) {
    stage.apply(samplePrelude(data, from + i / 60, false), 1 / 60);
    stage.update(1 / 60);
  }
  assert.ok(draws.scene >= 9 && draws.scene <= 11, `${draws.scene} feed frames in 1 s`);
  const walked = samplePrelude(data, from + 59 / 60, false).priya.at;
  assert.ok(stage.priya.group.position.distanceTo(new THREE.Vector3(...walked)) < 1e-6, 'on her prelude mark');
  assert.ok(stage.priya.speed > 0.4, 'walking');
  // The snap-cut: straight into the office, no walk across.
  stage.apply(sampleMidRoll(data, 0), 1 / 60);
  assert.ok(stage.priya.group.position.distanceTo(new THREE.Vector3(...data.midRoll.priya.from)) < 1e-6);
  const facing = sampleMidRoll(data, data.midRoll.turnAt + data.midRoll.turn + 0.2);
  stage.apply(facing, 1 / 60);
  assert.ok(Math.abs(stage.priya.heading - facing.priya.heading) < 1e-9, 'turned as the timeline turns her');
  assert.equal(stage.priya.lookTarget, stage.camera.position, 'looking at the lens');
  stage.dispose();
});

test('the mid-roll shot is seen through the office\'s own camera: a dark fullscreen feed from the corner, live only for that shot', () => {
  const { stage, draws } = build();
  const cctv = stage.feeds.get(CCTV_FEED)!;
  assert.ok(cctv, 'the office camera is built');
  assert.equal(cctv.fullscreen, true);
  assert.equal(cctv.look, 'surveillance');
  assert.equal(cctv.label, data.midRoll.cctv!.label);
  assert.equal(cctv.fps, data.midRoll.cctv!.fps);
  assert.deepEqual(cctv.camera.position.toArray(), [...data.camera.from], 'the corner the shot is framed from');
  assert.equal(cctv.camera.fov, data.camera.fov);
  // The prelude: the office camera renders nothing.
  for (let i = 0; i < 30; i++) {
    stage.apply(samplePrelude(data, 1 + i / 60, false), 1 / 60);
    stage.update(1 / 60);
  }
  assert.equal(cctv.state, 'off');
  assert.equal(stage.cctv, null);
  const preludeScenes = draws.scene;
  // The snap-cut: live from its first frame, at the camera's own rate.
  for (let i = 0; i < 60; i++) {
    stage.apply(sampleMidRoll(data, i / 60), 1 / 60);
    stage.update(1 / 60);
  }
  assert.equal(stage.cctv, cctv);
  assert.equal(cctv.state, 'live');
  assert.ok(cctv.hasFrame, 'a frame to show from the cut');
  const fps = draws.scene - preludeScenes - 10; // the monitor's own 10 a second go on
  assert.ok(Math.abs(fps - data.midRoll.cctv!.fps) <= 2, `${fps} office camera frames in 1 s`);
  stage.dispose();
});

test('the guard lies dead at the desk, in his chair', () => {
  const { stage } = build();
  const guard = stage.corpse!;
  assert.ok(guard, 'a body at the desk');
  assert.equal(guard.group.parent, stage.scene);
  assert.equal(guard.state, 'dead');
  assert.ok(guard.group.position.distanceTo(new THREE.Vector3(...data.corpse!.at)) < 1e-6);
  const body = guard.group;
  stage.dispose();
  assert.equal(body.parent, null, 'removed with the scene');
});

test('the screen shot squares the lens to the monitor, and the feed zooms in and follows Priya', () => {
  const { stage } = build();
  const start = data.prelude.shots.slice(0, data.prelude.shots.findIndex((p) => p.screen)).reduce((t, p) => t + shotSeconds(p), 0);
  const s = samplePrelude(data, start + 1, false);
  stage.apply(s, 1 / 60);
  const screen = stage.scene.getObjectByName('feed:hall')!;
  const centre = new THREE.Box3().setFromObject(screen).getCenter(new THREE.Vector3());
  assert.ok(Math.abs(stage.camera.position.distanceTo(centre) - s.camera.screen!) < 1e-6, 'that far from the screen');
  const forward = stage.camera.getWorldDirection(new THREE.Vector3());
  assert.ok(forward.angleTo(centre.clone().sub(stage.camera.position)) < 1e-3, 'looking at its middle');
  assert.ok(Math.abs(stage.camera.position.y - centre.y) < 1e-6, 'square to it');
  const feed = stage.feeds.get('hall')!.camera;
  assert.equal(feed.fov, s.feed.fov);
  const her = stage.priya.group.position.clone().setY(stage.priya.group.position.y + 1.35);
  assert.ok(feed.getWorldDirection(new THREE.Vector3()).angleTo(her.sub(feed.position)) < 1e-3, 'the feed holds on her');
  // Back to the mid-roll: the feed at rest.
  stage.apply(sampleMidRoll(data, 0), 1 / 60);
  assert.equal(feed.fov, data.feed.fov);
  stage.dispose();
});

test('dispose frees every geometry, the feed\'s render targets, Priya\'s body and the lights', () => {
  const { stage } = build();
  const geometries = new Set<THREE.BufferGeometry>();
  stage.scene.traverse((o) => void ((o as THREE.Mesh).isMesh && geometries.add((o as THREE.Mesh).geometry)));
  const freed = new Set<unknown>();
  for (const g of geometries) g.addEventListener('dispose', () => void freed.add(g));
  const feed = stage.feeds.get('hall')!;
  for (const t of [feed.raw, feed.output]) t.addEventListener('dispose', () => void freed.add(t));
  feed.screen.addEventListener('dispose', () => void freed.add(feed.screen));
  const body = stage.priya.group;
  stage.dispose();
  assert.equal([...geometries].filter((g) => !freed.has(g)).length, 0, 'every geometry disposed');
  for (const t of [feed.raw, feed.output, feed.screen]) assert.ok(freed.has(t), 'the feed\'s targets and screen');
  assert.equal(body.parent, null, 'Priya removed');
  assert.equal(stage.scene.children.length, 0, 'nothing left in the scene');
  stage.dispose(); // twice is harmless
});

// ep02-security-room-hails D6: the handheld radio on the desk.

test('the station radio kit lies on its back on the surface it is placed on, display up, and the stage builds it on the desk', async () => {
  const { Rng } = await import('../core/rng.ts');
  const { RADIO } = await import('../world/kit/stationRadio.ts');
  const out = new KitRegistry({ glb: {} }).create('station_radio', {}, new Rng('station-radio'), finishes() as never);
  const box = new THREE.Box3().setFromObject(out.object);
  assert.ok(Math.abs(box.min.y) < 0.002, `rests on its surface (lowest point ${box.min.y.toFixed(4)} m)`);
  assert.ok(box.max.y < RADIO.d + 0.01, `lies flat, ${(box.max.y * 100).toFixed(1)} cm tall`);
  assert.ok(box.max.z - box.min.z > RADIO.h, 'its long axis along the surface, with the antenna');
  const placed = data.dressing.find((p) => p.kit === 'station_radio')!;
  const { stage } = build();
  let meshes = 0;
  stage.scene.traverse((o) => {
    const p = o.getWorldPosition(new THREE.Vector3());
    if ((o as THREE.Mesh).isMesh && Math.hypot(p.x - placed.pos[0], p.z - placed.pos[2]) < 0.15 && Math.abs(p.y - placed.pos[1]) < 0.06) meshes++;
  });
  assert.ok(meshes >= 3, `${meshes} meshes of the radio on the desk where it was placed`);
  stage.dispose();
});
