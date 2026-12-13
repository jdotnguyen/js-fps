import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skipsAo } from '../post.ts';
import { GlbWeapon, weaponModelIds, type WeaponModelSpec } from './glbWeapons.ts';

/**
 * `GlbWeapon` with hand-made clips: the rest pose held from `Take`'s last frame (the new models have no idle clip), the
 * metre scale and half turn, and a muzzle carried by the gun bone.
 */

/** A rig with the gun bone under a scaled parent (like the real models' 1142x Armature), and a Take clip that moves it. */
function make(spec: Partial<WeaponModelSpec> = {}): GlbWeapon {
  const scene = new THREE.Group();
  const armature = new THREE.Object3D();
  armature.scale.setScalar(100);
  const bone = new THREE.Object3D();
  bone.name = 'Base';
  armature.add(bone);
  scene.add(armature);
  const take = new THREE.AnimationClip('Armature|Take', 0.5, [new THREE.VectorKeyframeTrack('Base.position', [0, 0.5], [0, 0, 0, 0.3, 0.2, 0.1])]);
  const shoot = new THREE.AnimationClip('Armature|Shoot', 0.3, [new THREE.VectorKeyframeTrack('Base.position', [0, 0.3], [0.3, 0.2, 0.1, 0.35, 0.2, 0.1])]);
  return new GlbWeapon('pistol', { scene, animations: [take, shoot] }, { url: '', scale: 0.024, ref: [0, 0, 0], bone: 'Base', muzzle: [0, 0, 0], rearSight: [0, 0, 0], frontSight: [0, 0, 1], ...spec });
}

const bonePos = (w: GlbWeapon): THREE.Vector3 => w.model.getObjectByName('Base')!.position.clone();

test('the rest pose is the last frame of Take, and it holds', () => {
  const w = make();
  assert.ok(w.has('Rest'));
  w.update(0);
  assert.ok(bonePos(w).distanceTo(new THREE.Vector3(0.3, 0.2, 0.1)) < 1e-6, 'starts at rest, not at the first frame of Take');
  w.update(5);
  assert.ok(bonePos(w).distanceTo(new THREE.Vector3(0.3, 0.2, 0.1)) < 1e-6, 'and stays');
});

test('playing a clip leaves the rest pose and playRest returns to it', () => {
  const w = make();
  w.play('Take', { fade: 0 });
  w.update(0.25);
  assert.ok(Math.abs(bonePos(w).x - 0.15) < 1e-6, 'mid-Take');
  w.playRest(0);
  w.update(0.05);
  assert.ok(Math.abs(bonePos(w).x - 0.3) < 1e-6, 'back at rest');
  assert.equal(w.clip, 'Rest');
});

test('every mesh of a weapon is left out of ambient occlusion (weapon-viewmodels: AO never shades the weapons)', () => {
  const scene = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Base';
  scene.add(bone);
  // An opaque, depth-writing material: the kind the AO pass would otherwise draw into its scene and shade.
  const gun = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  const glove = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  bone.add(gun, glove);
  assert.equal(skipsAo(gun), false, 'a plain solid mesh is shaded by AO (the premise)');
  const w = new GlbWeapon('pistol', { scene, animations: [] }, { url: '', scale: 0.024, ref: [0, 0, 0], bone: 'Base', muzzle: [0, 0, 0], rearSight: [0, 0, 0], frontSight: [0, 0, 1] });
  const meshes: THREE.Mesh[] = [];
  w.model.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  assert.equal(meshes.length, 2);
  for (const m of meshes) assert.equal(skipsAo(m), true, 'flagged to skip AO');
});

test('without the rifle asked for, only the pistol and shotgun models are loaded (ep04-scar-rifle D2)', () => {
  assert.deepEqual(weaponModelIds(), ['pistol', 'shotgun']);
  assert.deepEqual(weaponModelIds({ rifle: true }), ['pistol', 'shotgun', 'rifle']);
});
