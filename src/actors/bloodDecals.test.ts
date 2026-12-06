import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Blood decals made in play (spec blood-decals, gore-wall-spray D1-D9), headless: a stub 2D canvas, so the atlas draws
// nothing; placement, budgets and freeing are real.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { BloodDecals, MAX_BLOOD_DECALS, WALL_SPRAY_PER_SHOT, WALL_DECAL_STANDOFF, PROP_DECAL_STANDOFF, clampToFace, decalStandoff, patchDecalShader } = await import('./bloodDecals.ts');
const { GoreSystem } = await import('./gore.ts');
const { SPRAY_REACH } = await import('./shots.ts');
const { Rng } = await import('../core/rng.ts');
const { DECAL_STANDOFF, WALL_RELIEF } = await import('../world/kit/detail.ts');

const UP = new THREE.Vector3(0, 1, 0);
/** A wall 4 m long and 3 m tall whose face at z = 0 looks toward +Z. */
const WALL = { min: [-2, 0, -0.25] as const, max: [2, 3, 0] as const };
const FACING = new THREE.Vector3(0, 0, 1);

function scaleOf(mesh: THREE.InstancedMesh, i: number): number {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixScale(m).x;
}

test('the decal ring holds at most MAX_BLOOD_DECALS; the next replaces the oldest', () => {
  const decals = new BloodDecals(new Rng('ring'));
  for (let i = 0; i < MAX_BLOOD_DECALS + 12; i++) decals.stamp({ at: new THREE.Vector3(i, 0, 0), normal: UP, kind: 'puddle', size: 0.4, dark: false });
  assert.equal(decals.count, MAX_BLOOD_DECALS);
  const xs = decals.list().map((d) => Math.round(d.at.x));
  assert.equal(Math.min(...xs), 12, 'the first 12 were replaced');
  assert.equal(Math.max(...xs), MAX_BLOOD_DECALS + 11);
  assert.equal(decals.mesh.count, MAX_BLOOD_DECALS, 'one instanced mesh, one draw call');
});

test('a decal grows in after its delay; clearing removes every decal', () => {
  const decals = new BloodDecals(new Rng('grow'));
  const slot = decals.stamp({ at: new THREE.Vector3(), normal: FACING, kind: 'spatter', size: 0.5, dark: false, delay: 0.1, grow: 0.08 });
  assert.equal(scaleOf(decals.mesh, slot), 0, 'hidden during its delay');
  for (let i = 0; i < 20; i++) decals.update(1 / 60);
  assert.ok(Math.abs(scaleOf(decals.mesh, slot) - 0.5) < 1e-6, 'full size once grown');
  decals.clear();
  assert.equal(decals.count, 0);
  for (let i = 0; i < MAX_BLOOD_DECALS; i++) assert.equal(scaleOf(decals.mesh, i), 0);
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
  assert.ok(gore.prewarm().includes(gore.bloodDecals.atlas), 'the atlas is uploaded with the level (D3)');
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
  gore.wallSpray([{ point: new THREE.Vector3(0, 1.5, 0), normal: FACING, gap: 1, box: WALL }]);
  assert.ok(gore.bloodDecals.count > 0);
  assert.ok(gore.bloodDecals.list().every((d) => d.dark), 'every decal is drawn in the reduced grey');
  gore.mode = 'full';
  gore.bloodDecals.clear();
  gore.wallSpray([{ point: new THREE.Vector3(0, 1.5, 0), normal: FACING, gap: 1, box: WALL }]);
  assert.ok(gore.bloodDecals.list().every((d) => !d.dark));
});

test('one shot sprays at most WALL_SPRAY_PER_SHOT decals however many pellets hit', () => {
  const gore = new GoreSystem(new Rng('cap'));
  const eight = Array.from({ length: 8 }, (_, i) => ({ point: new THREE.Vector3(-1 + i * 0.25, 1.5, 0), normal: FACING, gap: 0.5, box: WALL }));
  const placed = gore.wallSpray(eight);
  assert.ok(placed <= WALL_SPRAY_PER_SHOT && placed > 0, `${placed}`);
  assert.equal(gore.bloodDecals.count, placed);
  const one = new GoreSystem(new Rng('one'));
  const n = one.wallSpray([{ point: new THREE.Vector3(0, 1.5, 0), normal: FACING, gap: SPRAY_REACH, box: WALL }]);
  assert.ok(n >= 2 && n <= 3, `a pistol hit sprays 2 or 3 (${n})`);
});

test('spray stays on its face and stands in front of the wall relief', () => {
  // The wall relief the kit builds is never in front of a wall decal (level-kit "Wall decals sit in front of the wall's relief").
  const relief = Math.max(WALL_RELIEF.plate, WALL_RELIEF.panel, WALL_RELIEF.trim, WALL_RELIEF.skirting);
  assert.ok(WALL_DECAL_STANDOFF >= relief + DECAL_STANDOFF - 1e-9, `${WALL_DECAL_STANDOFF} >= ${relief + DECAL_STANDOFF}`);
  assert.equal(decalStandoff(WALL), WALL_DECAL_STANDOFF);
  assert.equal(decalStandoff({ min: [0, 0, 0], max: [1, 0.9, 1] }), PROP_DECAL_STANDOFF, 'a crate has no relief');

  // A pillar face 0.3 m wide: a spray 5 cm from its edge is pulled in, and shrunk to the face.
  const pillar = { min: [0, 0, -0.3] as const, max: [0.3, 3, 0] as const };
  const gore = new GoreSystem(new Rng('edge'));
  gore.wallSpray([{ point: new THREE.Vector3(0.05, 1.5, 0), normal: FACING, gap: 2, box: pillar }]);
  for (const d of gore.bloodDecals.list()) {
    assert.ok(d.size <= 0.3 + 1e-6, `no wider than the face (${d.size.toFixed(3)})`);
    assert.ok(d.at.x - d.size / 2 >= -1e-6 && d.at.x + d.size / 2 <= 0.3 + 1e-6, `within the face (${d.at.x.toFixed(3)})`);
    assert.ok(d.at.z >= WALL_DECAL_STANDOFF - 1e-6, 'in front of the relief');
  }

  const out = new THREE.Vector3();
  const s = clampToFace(new THREE.Vector3(1.95, 0.1, 0), FACING, WALL, 0.5, out);
  assert.equal(s, 0.5);
  assert.deepEqual(out.toArray(), [1.75, 0.25, 0], 'moved in from the end and up off the floor');
});
