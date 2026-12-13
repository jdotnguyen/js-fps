import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Flashlight, stutterLevel } from './flashlight.ts';
import { flashingState } from './flashing.ts';

// player-flashlight spec: "The beam follows the view with no delay" and "The beam leaves the chest whatever is drawn".

function setup(): { flashlight: Flashlight; camera: THREE.PerspectiveCamera } {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(2, 1.6, -3);
  camera.updateMatrixWorld(true);
  const flashlight = new Flashlight(new THREE.Scene(), camera);
  flashlight.update(1 / 60);
  return { flashlight, camera };
}

const beam = (f: Flashlight): THREE.Vector3 => f.light.target.position.clone().sub(f.light.position).normalize();
const look = (c: THREE.Camera): THREE.Vector3 => c.getWorldDirection(new THREE.Vector3());

test('a 90 degree turn in one frame points the beam along the new view on that same frame', () => {
  const { flashlight, camera } = setup();
  camera.rotation.set(0, Math.PI / 2, 0);
  camera.updateMatrixWorld(true);
  flashlight.update(1 / 60);
  assert.ok(beam(flashlight).distanceTo(look(camera)) < 1e-9, `beam ${beam(flashlight).toArray()} vs view ${look(camera).toArray()}`);
});

test('every frame of a turn, looking up and down included, the beam equals the view', () => {
  const { flashlight, camera } = setup();
  for (let i = 0; i < 60; i++) {
    camera.rotation.set(Math.sin(i / 7) * 1.2, i * 0.11, 0, 'YXZ');
    camera.updateMatrixWorld(true);
    flashlight.update(1 / 60);
    assert.ok(beam(flashlight).distanceTo(look(camera)) < 1e-9, `frame ${i}`);
  }
});

test('when the turn stops the beam stops and does not drift on', () => {
  const { flashlight, camera } = setup();
  camera.rotation.set(0.3, 2, 0, 'YXZ');
  camera.updateMatrixWorld(true);
  flashlight.update(1 / 60);
  const first = beam(flashlight);
  for (let i = 0; i < 30; i++) flashlight.update(1 / 60);
  assert.ok(beam(flashlight).distanceTo(first) < 1e-9, 'no overshoot, no settling');
});

test('the beam is carried low and to the left of the camera, the same wherever it looks', () => {
  const { flashlight, camera } = setup();
  const offset = (): THREE.Vector3 => flashlight.light.position.clone().sub(camera.position);
  for (const yaw of [0, 1, 2.5]) {
    camera.rotation.set(0, yaw, 0);
    camera.updateMatrixWorld(true);
    flashlight.update(1 / 60);
    const local = offset().applyQuaternion(camera.quaternion.clone().invert());
    assert.ok(Math.abs(local.x - -0.22) < 1e-9 && Math.abs(local.y - -0.32) < 1e-9 && Math.abs(local.z) < 1e-9, `yaw ${yaw}: ${local.toArray()}`);
  }
});

// ep03-left-outside D8 revised: a scene can tell the beam to stutter, a bulb struck back to life.
test('a stutter cuts the beam in and out, then holds it at full, and leaves it at full when over', () => {
  const levels = Array.from({ length: 90 }, (_, i) => stutterLevel(i / 60, 1.5, false));
  assert.ok(levels.some((l) => l < 0.1), 'it cuts out');
  assert.ok(levels.some((l) => l > 0.3 && l < 1), 'it cuts in');
  assert.equal(stutterLevel(1.4, 1.5, false), 1, 'it holds at the end');
  assert.equal(stutterLevel(1.5, 1.5, false), 1);

  const { flashlight } = setup();
  flashlight.on = true;
  for (let i = 0; i < 30; i++) flashlight.update(1 / 60);
  const full = flashlight.light.intensity;
  flashlight.stutter(1.5);
  const seen: number[] = [];
  for (let i = 0; i < 120; i++) {
    flashlight.update(1 / 60);
    seen.push(flashlight.light.intensity);
  }
  assert.ok(Math.min(...seen) < full * 0.1, 'the light itself stutters');
  assert.ok(Math.abs(seen.at(-1)! - full) < full * 1e-3, 'and is back at full after it');
});

test('with reduced flashing a stutter only eases up, with no cut', () => {
  const levels = Array.from({ length: 91 }, (_, i) => stutterLevel(i / 60, 1.5, true));
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i]! >= levels[i - 1]!, `frame ${i} never drops`);
  assert.equal(levels.at(-1), 1);
  const was = flashingState.reduced;
  flashingState.reduced = true;
  try {
    const { flashlight } = setup();
    flashlight.on = true;
    for (let i = 0; i < 30; i++) flashlight.update(1 / 60);
    flashlight.stutter(1);
    let last = 0;
    for (let i = 0; i < 70; i++) {
      flashlight.update(1 / 60);
      assert.ok(flashlight.light.intensity >= last - 1e-9, `frame ${i}`);
      last = flashlight.light.intensity;
    }
  } finally {
    flashingState.reduced = was;
  }
});
