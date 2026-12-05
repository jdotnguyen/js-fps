import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CollisionWorld } from './collision.ts';
import { isSeenByPlayer, lightAt, sightBlocked, type PlayerView, type ViewLight } from './playerView.ts';

// openspec ep02-freight-followups task 5.1 (D9): seen = on screen, in the line of sight, and lit.

/** The player at the origin, eye 1.6 m up, looking down -z, in a hall with one rack across x -1..1 at z -9..-8. */
function view(lights: ViewLight[], { glass = false } = {}): PlayerView {
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 200);
  camera.position.set(0, 1.6, 0);
  camera.lookAt(0, 1.6, -10);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const world = new CollisionWorld();
  world.add({ min: [-1, 0, -9], max: [1, 2.6, -8] }, 'storage rack', 'metal');
  // A grille across the way at z -4, x 2..8: a see-through partition when marked so.
  world.add({ min: [2, 0, -4.2], max: [8, 3, -4], ...(glass ? { acoustic: 'glass' as const } : {}) }, 'grille', 'metal');
  return { eye: { x: 0, y: 1.6, z: 0 }, frustum, lights, blocked: (a, b) => sightBlocked(world, a, b) };
}

const lamp = (x: number, z: number, intensity = 15, range = 12): ViewLight => ({ x, y: 4, z, range, intensity });
/** The flashlight at the eye, aimed down -z with a 26 degree half-angle, 24 m long. */
const flashlight: ViewLight = { x: 0, y: 1.6, z: 0, range: 24, intensity: 70, dir: { x: 0, y: 0, z: -1 }, cosOuter: Math.cos(THREE.MathUtils.degToRad(26)) };
const body = (x: number, z: number) => ({ x, y: 1.1, z });

test('a body on screen under a lit lamp is seen; off screen, or with no view yet, it is not', () => {
  const v = view([lamp(4, -10)]);
  assert.equal(isSeenByPlayer(v, body(4, -10), 1.25), true, 'in front, lit');
  assert.equal(isSeenByPlayer(v, body(4, 10), 1.25), false, 'behind him');
  assert.equal(isSeenByPlayer(v, body(40, -2), 1.25), false, 'far off to the side');
  assert.equal(isSeenByPlayer(null, body(4, -10), 1.25), false, 'before the first frame nothing is seen');
});

test('a body on screen in the dark is not seen, unless it stands close enough to make out', () => {
  const v = view([lamp(-30, -40)]);
  assert.equal(lightAt(v.lights, body(4, -10)), 0);
  assert.equal(isSeenByPlayer(v, body(4, -10), 1.25), false, 'dark, 10 m off');
  assert.equal(isSeenByPlayer(v, body(0.5, -3.5), 0.5), true, 'dark but a few metres away');
});

test('a body behind a rack is not seen, even lit; one beside it is', () => {
  const v = view([lamp(0, -12)]);
  assert.equal(isSeenByPlayer(v, body(0, -11), 0.4), false, 'behind the rack');
  assert.equal(isSeenByPlayer(v, body(3, -11), 0.4), true, 'clear of its end');
});

test('the flashlight beam lights what it falls on, and nothing outside its cone', () => {
  const v = view([flashlight]);
  assert.equal(isSeenByPlayer(v, body(3, -15), 0.6), true, 'in the beam, 15 m out');
  assert.equal(isSeenByPlayer(v, body(7, -9), 0.6), false, 'on screen but outside the beam');
  assert.equal(isSeenByPlayer(view([]), body(3, -15), 0.6), false, 'the same place with the flashlight off');
});

test('a see-through partition (a grille) does not hide what stands behind it; a solid one does', () => {
  const lit = [lamp(4.5, -6)];
  assert.equal(isSeenByPlayer(view(lit, { glass: true }), body(4.5, -6), 0.3), true, 'behind the bars');
  assert.equal(isSeenByPlayer(view(lit), body(4.5, -6), 0.3), false, 'behind a solid panel');
});
