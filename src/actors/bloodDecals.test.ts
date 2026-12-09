import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Blood decals made in play (spec blood-decals, visceral-gore-overhaul D2, D3), headless: a stub 2D canvas, so the atlas draws
// nothing; placement, orientations, budgets and freeing are real.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const {
  BloodDecals,
  DECAL_TEXTURES,
  HEAD_BURST_SPRAY_CAP,
  LIMB_SPRAY_CAP,
  MAX_BLOOD_DECALS,
  WALL_SPRAY_PER_SHOT,
  HEAVY_SPRAY_PER_SHOT,
  sprayCapForIntensity,
  WALL_DECAL_STANDOFF,
  PROP_DECAL_STANDOFF,
  clampToFace,
  decalStandoff,
  patchDecalShader,
} = await import('./bloodDecals.ts');
const { CollisionWorld } = await import('../world/collision.ts');
const { GoreSystem } = await import('./gore.ts');
const { SPRAY_REACH } = await import('./shots.ts');
const { Rng } = await import('../core/rng.ts');
const { DECAL_STANDOFF, WALL_RELIEF } = await import('../world/kit/detail.ts');

const UP = new THREE.Vector3(0, 1, 0);
/** A wall 4 m long and 3 m tall whose face at z = 0 looks toward +Z. */
const WALL = { min: [-2, 0, -0.25] as const, max: [2, 3, 0] as const };
const FACING = new THREE.Vector3(0, 0, 1);

function scaleVecOf(mesh: THREE.InstancedMesh, i: number): THREE.Vector3 {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixScale(m);
}

test('the decal ring holds at most MAX_BLOOD_DECALS over the 12-cell atlas; the next replaces the oldest', () => {
  assert.ok(MAX_BLOOD_DECALS >= 4 * HEAVY_SPRAY_PER_SHOT, 'several heavy blasts fit before older blood is replaced');
  assert.equal(DECAL_TEXTURES.length, 12);
  const decals = new BloodDecals(new Rng('ring'));
  for (let i = 0; i < MAX_BLOOD_DECALS + 12; i++) {
    decals.stamp({ at: new THREE.Vector3(i, 0, 0), normal: UP, kind: 'puddle', size: 0.4, dark: false });
  }
  assert.equal(decals.count, MAX_BLOOD_DECALS);
  const xs = decals.list().map((d) => Math.round(d.at.x));
  assert.equal(Math.min(...xs), 12, 'the first 12 were replaced');
  assert.equal(Math.max(...xs), MAX_BLOOD_DECALS + 11);
  assert.equal(decals.mesh.count, MAX_BLOOD_DECALS, 'one instanced mesh, one draw call');
});

test('a decal grows in after its delay; clearing removes every decal', () => {
  const decals = new BloodDecals(new Rng('grow'));
  const slot = decals.stamp({ at: new THREE.Vector3(), normal: FACING, kind: 'spatter', size: 0.5, dark: false, delay: 0.1, grow: 0.08 });
  assert.equal(scaleVecOf(decals.mesh, slot).x, 0, 'hidden during its delay');
  for (let i = 0; i < 20; i++) decals.update(1 / 60);
  assert.ok(Math.abs(scaleVecOf(decals.mesh, slot).x - 0.5) < 1e-6, 'full size once grown');
  decals.clear();
  assert.equal(decals.count, 0);
  for (let i = 0; i < MAX_BLOOD_DECALS; i++) assert.equal(scaleVecOf(decals.mesh, i).x, 0);
});

test('wall drip stamps orient upright with gravity and close high-intensity wall sprays include a downward drip', () => {
  const decals = new BloodDecals(new Rng('drips'));
  const normals = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0)];
  for (let i = 0; i < 16; i++) {
    decals.stamp({ at: new THREE.Vector3(0, 1.5, 0), normal: normals[i % normals.length]!, kind: 'drip', size: 0.45, stretch: 1.4, dark: false });
  }
  for (const d of decals.list()) {
    assert.equal(d.kind, 'drip');
    assert.ok(d.up.y > 0.99, `local +Y stays upright so local -Y runs straight down with gravity (${d.up.y.toFixed(4)})`);
  }

  // Close high-intensity spray on a wall face produces at least one gravity-aligned drip decal.
  const gore = new GoreSystem(new Rng('close-heavy-wall'));
  gore.wallSpray([{ point: new THREE.Vector3(0, 1.4, 0), normal: FACING, gap: 1.0, box: WALL, intensity: 1.1 }]);
  const drips = gore.bloodDecals.list().filter((d) => d.kind === 'drip');
  assert.ok(drips.length >= 1, 'at least one wall drip placed on close heavy hit');
  for (const d of drips) assert.ok(d.up.y > 0.99);
});

test('floor fan stamps stretch directionally along the spray travel vector', () => {
  const decals = new BloodDecals(new Rng('floor-fan'));
  const travel = new THREE.Vector3(0.6, -0.3, -0.8).normalize();
  const floorBox = { min: [-4, -0.2, -4] as const, max: [4, 0, 4] as const };
  decals.spray([{ point: new THREE.Vector3(0, 0, 0), normal: UP, gap: 1.2, box: floorBox, dir: travel, intensity: 0.9 }], false, 4);
  const placed = decals.list();
  assert.ok(placed.length >= 2);
  const horiz = new THREE.Vector3(travel.x, 0, travel.z).normalize();
  for (let i = 0; i < placed.length; i++) {
    const d = placed[i]!;
    assert.ok(d.stretch > 1.2, `floor fan is elongated (${d.stretch})`);
    assert.ok(d.up.dot(horiz) > 0.95, `oriented along horizontal travel (${d.up.dot(horiz).toFixed(3)})`);
    const sc = scaleVecOf(decals.mesh, i);
    // After delay/grow finishes, Y scale exceeds X scale by stretch.
    assert.ok(sc.y >= sc.x);
  }
});

test('disposing frees the decal geometry, material and atlas; gore disposes its decals', () => {
  const decals = new BloodDecals(new Rng('dispose'));
  const freed: string[] = [];
  decals.mesh.geometry.addEventListener('dispose', () => void freed.push('geometry'));
  decals.mesh.material.addEventListener('dispose', () => void freed.push('material'));
  decals.atlas.addEventListener('dispose', () => void freed.push('atlas'));
  decals.dispose();
  assert.deepEqual(freed.sort(), ['atlas', 'geometry', 'material']);

  const gore = new GoreSystem(new Rng('gore-dispose'));
  let atlasFreed = false;
  gore.bloodDecals.atlas.addEventListener('dispose', () => void (atlasFreed = true));
  assert.ok(gore.prewarm().includes(gore.bloodDecals.atlas), 'the atlas is uploaded with the level');
  gore.dispose();
  assert.ok(atlasFreed);
});

test('reduced gore decals keep the texture alpha but draw a neutral grey with no red', () => {
  const shader = { vertexShader: '#include <common>\n#include <uv_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' };
  patchDecalShader(shader);
  const grey = /mix\(diffuseColor\.rgb, vec3\(([0-9.]+)\), vDark\)/.exec(shader.fragmentShader);
  assert.ok(grey, 'the reduced colour replaces the texel colour after the map is applied');
  assert.ok(Number(grey[1]) < 0.1, 'and it is dark');
  assert.match(shader.vertexShader, /vDark = aDark;/);

  const gore = new GoreSystem(new Rng('reduced'));
  gore.mode = 'reduced';
  gore.wallSpray([{ point: new THREE.Vector3(0, 1.5, 0), normal: FACING, gap: 1, box: WALL, intensity: 1.0 }]);
  assert.ok(gore.bloodDecals.count > 0);
  assert.ok(gore.bloodDecals.list().every((d) => d.dark), 'every decal is drawn in the reduced grey');
  gore.mode = 'full';
  gore.bloodDecals.clear();
  gore.wallSpray([{ point: new THREE.Vector3(0, 1.5, 0), normal: FACING, gap: 1, box: WALL, intensity: 1.0 }]);
  assert.ok(gore.bloodDecals.list().every((d) => !d.dark));
});

test('a shot sprays at most its intensity cap however many targets hit: 14 for a light hit, up to 44 for a heavy blast', () => {
  assert.equal(sprayCapForIntensity(0.5), WALL_SPRAY_PER_SHOT);
  assert.equal(sprayCapForIntensity(1.0), HEAVY_SPRAY_PER_SHOT);
  assert.ok(HEAVY_SPRAY_PER_SHOT >= 3 * WALL_SPRAY_PER_SHOT - 1, 'a heavy blast paints about three times a light hit');
  const gore = new GoreSystem(new Rng('cap'));
  const many = Array.from({ length: 20 }, (_, i) => ({
    point: new THREE.Vector3(-1.5 + (i % 8) * 0.35, 1.5, 0),
    normal: FACING,
    gap: 0.5,
    box: WALL,
    intensity: 1.2,
  }));
  const placed = gore.wallSpray(many);
  assert.ok(placed <= HEAVY_SPRAY_PER_SHOT && placed > 3 * WALL_SPRAY_PER_SHOT - 4, `${placed}`);
  assert.equal(gore.bloodDecals.count, placed);
  const light = new GoreSystem(new Rng('light'));
  const lightPlaced = light.wallSpray(many.map((t) => ({ ...t, intensity: 0.6 })));
  assert.ok(lightPlaced <= WALL_SPRAY_PER_SHOT && lightPlaced > 0, `a light hit keeps the old cap (${lightPlaced})`);
  const one = new GoreSystem(new Rng('one'));
  const n = one.wallSpray([{ point: new THREE.Vector3(0, 1.5, 0), normal: FACING, gap: SPRAY_REACH, box: WALL, intensity: 0.45 }]);
  assert.ok(n >= 2 && n <= 3, `a standard pistol hit sprays 2 or 3 (${n})`);
});

test('spray stays on its face and stands in front of the wall relief', () => {
  const relief = Math.max(WALL_RELIEF.plate, WALL_RELIEF.panel, WALL_RELIEF.trim, WALL_RELIEF.skirting);
  assert.ok(WALL_DECAL_STANDOFF >= relief + DECAL_STANDOFF - 1e-9, `${WALL_DECAL_STANDOFF} >= ${relief + DECAL_STANDOFF}`);
  assert.equal(decalStandoff(WALL), WALL_DECAL_STANDOFF);
  assert.equal(decalStandoff({ min: [0, 0, 0], max: [1, 0.9, 1] }), PROP_DECAL_STANDOFF, 'a crate has no relief');

  // A pillar face 0.3 m wide: a spray 5 cm from its edge is pulled in, and shrunk to the face (even with drip stretch).
  const pillar = { min: [0, 0, -0.3] as const, max: [0.3, 3, 0] as const };
  const gore = new GoreSystem(new Rng('edge'));
  gore.wallSpray([{ point: new THREE.Vector3(0.05, 1.5, 0), normal: FACING, gap: 1.0, box: pillar, intensity: 1.1 }]);
  for (const d of gore.bloodDecals.list()) {
    const w = d.size;
    assert.ok(w <= 0.3 + 1e-6, `no wider than the face (${w.toFixed(3)})`);
    assert.ok(d.at.x - w / 2 >= -1e-6 && d.at.x + w / 2 <= 0.3 + 1e-6, `within the face (${d.at.x.toFixed(3)})`);
    assert.ok(d.at.z >= WALL_DECAL_STANDOFF - 1e-6, 'in front of the relief');
  }

  const out = new THREE.Vector3();
  const s = clampToFace(new THREE.Vector3(1.95, 0.1, 0), FACING, WALL, 0.5, out);
  assert.equal(s, 0.5);
  assert.deepEqual(out.toArray(), [1.75, 0.25, 0], 'moved in from the end and up off the floor');
});

test('severSpray paints surrounding walls, floor and ceiling within LIMB_SPRAY_CAP and HEAD_BURST_SPRAY_CAP bounds', () => {
  const world = new CollisionWorld();
  world.add({ min: [-2, -0.2, -4], max: [2, 0, 4] }, 'room:R1');
  world.add({ min: [-2, 2.7, -4], max: [2, 3.0, 4] }, 'room:R1');
  world.add({ min: [-1.4, 0, -4], max: [-1.2, 3, 4] }, 'room:R1');
  world.add({ min: [1.2, 0, -4], max: [1.4, 3, 4] }, 'room:R1');
  world.add({ min: [-2, 0, -1.8], max: [2, 3, -1.5] }, 'room:R1');

  const gore = new GoreSystem(new Rng('sever-spray'), () => 0);
  gore.setColliderWorld(world);

  const limbCount = gore.severSpray(new THREE.Vector3(0, 1.35, 0), new THREE.Vector3(0, 0, -1), 'limbSever', 1.0);
  assert.ok(limbCount > 0 && limbCount <= LIMB_SPRAY_CAP, `limbSever placed ${limbCount} <= ${LIMB_SPRAY_CAP}`);

  gore.clear();
  const headCount = gore.severSpray(new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0, 0.1, -1).normalize(), 'headBurst', 1.4);
  assert.ok(headCount > 0 && headCount <= HEAD_BURST_SPRAY_CAP, `headBurst placed ${headCount} <= ${HEAD_BURST_SPRAY_CAP}`);
  const placed = gore.bloodDecals.list();
  assert.ok(placed.some((d) => Math.abs(d.normal.y) < 0.5), 'sprays corridor walls');
  assert.ok(placed.some((d) => d.normal.y > 0.5), 'sprays floor');
  assert.ok(placed.some((d) => d.normal.y < -0.5), 'sprays ceiling');

  // Reduced gore skips detached-limb/skull sever spray.
  gore.clear();
  gore.mode = 'reduced';
  assert.equal(gore.severSpray(new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0, 0, -1), 'headBurst', 1.4), 0);
});

test('decal colour comes from the blood palette, inked by the photo red over DECAL_INK_REF (design D10)', async () => {
  const { DECAL_INK_REF } = await import('./bloodDecals.ts');
  const { BLOOD_GLSL } = await import('./bloodPalette.ts');
  const shader = { vertexShader: '#include <common>\n#include <uv_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' };
  patchDecalShader(shader);
  assert.ok(shader.fragmentShader.includes(BLOOD_GLSL.FRESH) && shader.fragmentShader.includes(BLOOD_GLSL.DRIED), 'palette literals, not hand-typed colours');
  assert.match(shader.fragmentShader, /diffuseColor\.r \/ 0\.070/);
  assert.ok(DECAL_INK_REF > 0.04 && DECAL_INK_REF < 0.12, 'a measured mean of the photos, in linear red');
});

test('decals dry on the gore clock only: a zero-dt pause leaves dryness unchanged, and clear() resets it (design D11)', () => {
  const decals = new BloodDecals(new Rng('dry'));
  const slot = decals.stamp({ at: new THREE.Vector3(), normal: FACING, kind: 'puddle', size: 0.5, dark: false });
  assert.equal(decals.drynessAt(slot), 0, 'wet when new');
  decals.update(10);
  assert.equal(decals.drynessAt(slot), 0, 'still wet before 20 s');
  decals.update(30);
  const mid = decals.drynessAt(slot);
  assert.ok(mid > 0 && mid < 1, `drying at 40 s (${mid.toFixed(3)})`);
  for (let i = 0; i < 100; i++) decals.update(0);
  assert.equal(decals.drynessAt(slot), mid, 'paused (no dt): unchanged');
  decals.update(100);
  assert.equal(decals.drynessAt(slot), 1, 'dry by two minutes');
  assert.equal(decals.list()[0]!.dryness, 1);
  decals.clear();
  assert.equal(decals.time.value, 0, 'the clock restarts with a clear');
  const again = decals.stamp({ at: new THREE.Vector3(), normal: FACING, kind: 'puddle', size: 0.5, dark: false });
  assert.equal(decals.drynessAt(again), 0);
});

test('drying also blends colour, roughness and the wet rim in the decal and drop-mark shaders', async () => {
  const shader = {
    vertexShader: '#include <common>\n#include <uv_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>',
  };
  patchDecalShader(shader);
  assert.match(shader.vertexShader, /vDry = smoothstep\(20\.0, 120\.0, uGoreTime - aLife\.x\)/);
  assert.match(shader.vertexShader, /vRim = aLife\.z \* \(1\.0 - vDry\)/, 'the rim fades with dryness');
  assert.match(shader.fragmentShader, /roughnessFactor = mix\(roughnessFactor, 0\.62, vDry\)/);

  const { patchDropMarkShader } = await import('./gore.ts');
  const mark = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>' };
  patchDropMarkShader(mark);
  assert.match(mark.vertexShader, /uGoreTime - aBirth/);
  assert.match(mark.fragmentShader, /step\(0\.0005, diffuseColor\.r - diffuseColor\.g\)/, 'a grey (reduced) mark never dries to brown');
});

test('a drip is placed at full size, revealed top-down within 3 s; other kinds keep the radial grow (design D12)', () => {
  const decals = new BloodDecals(new Rng('drip-run'));
  const drip = decals.stamp({ at: new THREE.Vector3(0, 1.5, 0), normal: FACING, kind: 'drip', size: 0.4, stretch: 1.4, dark: false });
  const spatter = decals.stamp({ at: new THREE.Vector3(1, 1.5, 0), normal: FACING, kind: 'spatter', size: 0.4, dark: false, grow: 0.5 });
  const [d0, s0] = decals.list();
  assert.equal(d0!.kind, 'drip');
  assert.equal(d0!.reveal, 0, 'nothing has run yet');
  assert.ok(Math.abs(scaleVecOf(decals.mesh, drip).x - 0.4) < 1e-6, 'full width from the first frame');
  assert.ok(Math.abs(scaleVecOf(decals.mesh, drip).y - 0.56) < 1e-6, 'and full length');
  assert.ok(scaleVecOf(decals.mesh, spatter).x < 0.4, 'a spatter starts small and grows');
  assert.equal(s0!.reveal, 1, 'only drips are revealed');

  let prev = 0;
  for (let i = 0; i < 100; i++) {
    decals.update(1 / 30);
    const r = decals.list()[0]!.reveal;
    assert.ok(r >= prev, 'the reveal never runs back up');
    prev = r;
  }
  assert.ok(decals.time.value > 3, 'more than 3 s passed');
  assert.equal(prev, 1, 'a drip has run its full length within 3 s');
  assert.ok(Math.abs(scaleVecOf(decals.mesh, spatter).x - 0.4) < 1e-6, 'the spatter reached full size');
});

test('a shotgun blast into a chest paints at least three times the wall a pistol hit does', async () => {
  const { fireShot, WEAPON_HITS } = await import('./shots.ts');
  const wallDecals = (weapon: 'pistol' | 'shotgun'): number => {
    const world = new CollisionWorld();
    world.add({ min: [-5, 0, -3.7], max: [5, 3, -3.5] }, 'room:R1');
    world.add({ min: [-5, -0.2, -20], max: [5, 0, 5] }, 'room:R1');
    const humanoid = {} as never;
    const targets = {
      raycast: (o: THREE.Vector3, dir: THREE.Vector3, max: number) => {
        const p = o.clone().addScaledVector(dir, 2);
        return max >= 2 && Math.hypot(p.x, p.y - 1.4) < 0.3 ? { humanoid, joint: 'spine', region: 'torso', distance: 2, point: p } : null;
      },
      applyHit: () => ({ applied: 9, weakSpot: false, killed: false, severed: null }),
    };
    let seed = 7;
    const random = (): number => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const report = fireShot(WEAPON_HITS[weapon], new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), 0, world, targets as never, random, 'player', undefined, () => 0);
    const gore = new GoreSystem(new Rng(`chest-${weapon}`));
    gore.wallSpray(report.sprays);
    return gore.bloodDecals.list().filter((d) => Math.abs(d.normal.y) < 0.5).length;
  };
  const pistol = wallDecals('pistol');
  const shotgun = wallDecals('shotgun');
  assert.ok(pistol > 0, `${pistol}`);
  assert.ok(shotgun >= 3 * 12, `a chest blast leaves at least 36 on the wall (${shotgun})`);
});
