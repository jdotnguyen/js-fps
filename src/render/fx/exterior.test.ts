import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { fitRockScale } from './seabed.ts';
import { buildExterior, createBeamConeGeometry, createExteriorBeamMaterial, lampCount, windowRuns, type ExteriorColumn, type ExteriorWindow } from './exterior.ts';

/** A window tile on a north wall (outward -Z) centred at x, glass centre height 1.65. */
const north = (room: string, x: number, flicker = false): ExteriorWindow => ({
  room,
  matrix: new THREE.Matrix4().makeTranslation(x, 1.65, -1.79),
  width: 4,
  flicker,
});

test('rocks clear a vessel route even when only a rotated edge overlaps it', () => {
  const route = new THREE.Box3(new THREE.Vector3(-8, -3, -1), new THREE.Vector3(8, 1, 1));
  const rock = new THREE.Box3(new THREE.Vector3(-3, 0, -0.5), new THREE.Vector3(3, 5, 0.5));
  const ground = -4;
  const pose = new THREE.Matrix4().makeTranslation(0, ground - 0.2, 3);
  assert.equal(fitRockScale(rock, pose, ground, [route]), 1, 'outside the route');
  pose.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  const scale = fitRockScale(rock, pose, ground, [route]);
  assert.ok(scale > 0 && ground + (rock.max.y - 0.2) * scale <= route.min.y);
  pose.setPosition(0, ground - 0.2, 0).scale(new THREE.Vector3().setScalar(0.1));
  assert.equal(fitRockScale(rock, pose, ground, [route]), 1, 'already below the route');
});

test('lamp count follows the glass: 1 per ~7 m, at least one', () => {
  assert.equal(lampCount(4), 1);
  assert.equal(lampCount(8), 1);
  assert.equal(lampCount(12), 2);
  assert.equal(lampCount(16), 2);
  assert.equal(lampCount(24), 3);
});

test('adjacent tiles merge into one run; other walls and rooms stay separate', () => {
  const runs = windowRuns([north('A', 4), north('A', 8), north('A', 12), north('A', 24), north('B', 16)]);
  const lens = runs.map((r) => `${r.room}:${(r.end - r.start).toFixed(0)}`).sort();
  assert.deepEqual(lens, ['A:12', 'A:4', 'B:4']);
});

const columns = (): ExteriorColumn[] => {
  const out: ExteriorColumn[] = [];
  for (let gx = 0; gx < 4; gx++) for (let gz = 0; gz < 2; gz++) out.push({ gx, gz, x: gx * 4, z: gz * 4, bottom: -0.85 });
  out.push({ gx: 4, gz: 0, x: 16, z: 0, bottom: -0.85 }); // a one-cell corridor stub
  return out;
};

test('the exterior builds headless, flickers only flagged lamps, and hides on request', () => {
  const ext = buildExterior({ columns: columns(), windows: [north('A', 4, true), north('A', 8), north('A', 12)], steel: new THREE.MeshStandardMaterial(), rng: new Rng('t') });
  for (const name of ['exterior-water-dome', 'seabed-ground', 'exterior-legs', 'exterior-floodlight-housings', 'exterior-floodlight-beams']) {
    assert.ok(ext.group.getObjectByName(name), name);
  }
  const eye = new THREE.Vector3(4, 1.7, 2);
  let dipped = false;
  for (let t = 0; t < 30; t += 1 / 30) {
    ext.update(t, eye, true, false);
    const [a, b] = ext.floodlights;
    if (a!.intensity < a!.base) dipped = true;
    assert.equal(b!.intensity, b!.base, 'the other lamp stays steady');
  }
  assert.ok(dipped, 'the flicker lamp dips within 30 s');
  for (let t = 30; t < 60; t += 1 / 30) {
    ext.update(t, eye, true, true);
    assert.equal(ext.floodlights[0]!.intensity, ext.floodlights[0]!.base, 'reduced flashing holds it steady');
  }
  ext.update(61, eye, false, false);
  assert.equal(ext.group.visible, false);
  assert.ok(ext.group.getObjectByName('exterior-water-dome')!.position.equals(eye), 'dome follows the eye');
});

test('shared exterior beam helpers produce water-fogged volumetric shader and aAlong cone', () => {
  const mat = createExteriorBeamMaterial(1, 0.24);
  assert.equal(mat.uniforms['uLevel']?.value, 1);
  assert.equal(mat.uniforms['uBody']?.value, 0.24);
  assert.equal(mat.uniforms['uTime']?.value, 0);
  assert.ok(mat.fragmentShader.includes('waterFog('));
  const cone = createBeamConeGeometry(3, 10);
  const along = cone.getAttribute('aAlong');
  assert.ok(along && along.count > 0, 'aAlong attribute present');
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < along.count; i++) {
    const v = along.getX(i);
    if (v < min) min = v;
    if (v > max) max = v;
  }
  assert.ok(Math.abs(min) < 1e-4 && Math.abs(max - 1) < 1e-4, `aAlong spans [0, 1], got [${min}, ${max}]`);
});

test('a floodlight beam stops short of another room standing in the water in front of the glass, never its own', () => {
  // Room A's 12 m of north glass; room B's cells 3 m out, across the beams' path (the Signals Exchange beside the skybridge).
  const b = new THREE.Box3(new THREE.Vector3(-2, -0.5, -10), new THREE.Vector3(18, 3.2, -5));
  // A's own cells reach right up to its lamps: they must not cut its beams.
  const a = new THREE.Box3(new THREE.Vector3(2, -0.5, -2.3), new THREE.Vector3(14, 3.2, 2));
  const windows = [north('A', 4), north('A', 8), north('A', 12)];
  const beamPoints = (rooms: Array<{ id: string; cells: THREE.Box3[] }>): THREE.Vector3[] => {
    const ext = buildExterior({ columns: columns(), windows, steel: new THREE.MeshStandardMaterial(), rng: new Rng('t'), rooms });
    const mesh = ext.group.getObjectByName('exterior-floodlight-beams') as THREE.Mesh | undefined;
    if (!mesh) return [];
    // The cone's vertices and its triangles' centres and edge midpoints.
    const pos = mesh.geometry.getAttribute('position');
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, i + k)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      pts.push(p, q, r, p.clone().add(q).add(r).divideScalar(3), p.clone().lerp(q, 0.5), q.clone().lerp(r, 0.5), r.clone().lerp(p, 0.5));
    }
    return pts;
  };
  assert.ok(beamPoints([]).some((p) => b.containsPoint(p)), 'without the rooms the beams run through B');
  const clipped = beamPoints([{ id: 'A', cells: [a] }, { id: 'B', cells: [b] }]);
  assert.ok(clipped.length > 0, 'the lamps still show a beam');
  assert.ok(clipped.every((p) => !b.containsPoint(p)), 'no beam enters B');
  assert.deepEqual(beamPoints([{ id: 'A', cells: [a] }]).length, beamPoints([]).length, "the lamp's own room never cuts its beam");
});
