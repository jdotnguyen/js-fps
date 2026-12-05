import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tipPose } from '../ai/killTip.ts';
import { overlapsPlayer, THROW, throwImpulse, throwTrack } from './propThrow.ts';

// physical-interaction "A scene can throw, tip or roll a named prop" (openspec ep02-breach-hide-polish D4).

test('a throw goes away from where it comes from, harder for a heavier prop, never faster than the cap', () => {
  const center = { x: 0, y: 0.5, z: 0 };
  const { impulse } = throwImpulse(center, { x: 0, y: 0.5, z: -2 }, 30, 3, 'roll');
  assert.ok(impulse.z > 0 && Math.abs(impulse.x) < 1e-9, 'along +z, away from the thrower');
  assert.ok(impulse.y > 0 && impulse.y < 0.1 * impulse.z, 'a roll stays low');
  assert.ok(Math.abs(Math.hypot(impulse.x, impulse.y, impulse.z) - 30 * 3) < 1e-6, 'mass times speed');
  const fast = throwImpulse(center, { x: -1, y: 0, z: 0 }, 30, 50, 'roll').impulse;
  assert.ok(Math.abs(Math.hypot(fast.x, fast.y, fast.z) - 30 * THROW.maxSpeed) < 1e-6, 'clamped');
});

test('a tip spins it over the way it is thrown; a roll only slews it round', () => {
  const tip = throwImpulse({ x: 0, y: 0.5, z: 0 }, { x: -1, y: 0.5, z: 0 }, 40, 2.5, 'tip');
  // Thrown along +x: the top must go toward +x, a turn about -z.
  const top = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(tip.spin.x, 0, tip.spin.z).normalize(), 0.3);
  assert.ok(top.x > 0, `the top goes over toward the throw (${top.x.toFixed(3)})`);
  assert.ok(tip.impulse.y > 0.15 * tip.impulse.x, 'a tip lifts a little');
  const roll = throwImpulse({ x: 0, y: 0.5, z: 0 }, { x: -1, y: 0.5, z: 0 }, 40, 2.5, 'roll');
  assert.equal(Math.hypot(roll.spin.x, roll.spin.z), 0, 'a roll does not tip');
  assert.notEqual(roll.spin.y, 0, 'it slews');
});

test('the player overlaps a prop only when standing in or against its bounds', () => {
  const box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 2));
  assert.equal(overlapsPlayer(box, { x: 0.5, y: 1.7, z: 1 }), true, 'inside');
  assert.equal(overlapsPlayer(box, { x: 1.3, y: 1.7, z: 1 }), true, 'touching its side');
  assert.equal(overlapsPlayer(box, { x: 1.6, y: 1.7, z: 1 }), false, 'a step away');
  assert.equal(overlapsPlayer(box, { x: 0.5, y: 5, z: 1 }), false, 'on the floor above');
});

test('the scripted tumble starts where the prop stands and ends exactly at rest', () => {
  const from = { pos: new THREE.Vector3(0, 0, 0), rotation: new THREE.Quaternion() };
  const rest = { pos: new THREE.Vector3(0.6, 0.3, 0.2), rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0.3, 0, 'YXZ')) };
  for (const tumble of ['tip', 'roll'] as const) {
    const plan = throwTrack(from, rest, tumble);
    assert.ok(tipPose(plan, 0).pos.distanceTo(from.pos) < 1e-6, `${tumble}: starts in place`);
    const end = tipPose(plan, 1);
    assert.ok(end.pos.distanceTo(rest.pos) < 1e-6 && end.rotation.angleTo(rest.rotation) < 1e-6, `${tumble}: ends at rest`);
  }
});
