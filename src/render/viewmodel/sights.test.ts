import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPON_MODELS, type WeaponModelSpec } from './glbWeapons.ts';
import { aimPose } from './viewmodel.ts';
import type { WeaponId } from './rig.ts';

/**
 * Spec `weapon-viewmodels`, "Aimed sights sit on the crosshair" (shotgun-ads-alignment-and-focus D2): at each weapon's settled aim
 * pose, its rear and front sights both lie on the view axis, in front of the eye. The points go through the transforms GlbWeapon and
 * the Viewmodel apply: scale, half turn about Y, the grip (`ref`) to the origin, then the pose (YXZ rotation about the grip, then
 * position). The camera looks down -Z, so the crosshair is the -Z axis at every aspect and field of view.
 */

/** Largest angle (degrees) a sight may sit off the view axis. */
const TOLERANCE_DEG = 0.25;

function toCamera(spec: WeaponModelSpec, pose: { p: readonly number[]; r: readonly number[] }, m: readonly number[]): THREE.Vector3 {
  const s = spec.scale;
  const [rx, ry, rz] = spec.ref;
  const v = new THREE.Vector3(s * (-m[0]! + rx), s * (m[1]! - ry), s * (-m[2]! + rz));
  v.applyEuler(new THREE.Euler(pose.r[0], pose.r[1], pose.r[2], 'YXZ'));
  return v.add(new THREE.Vector3(pose.p[0], pose.p[1], pose.p[2]));
}

/** Angle off the view axis (degrees), with its horizontal (right +) and vertical (up +) parts. */
function offAxis(v: THREE.Vector3): { deg: number; right: number; up: number } {
  const deg = THREE.MathUtils.radToDeg(Math.atan2(Math.hypot(v.x, v.y), -v.z));
  return { deg, right: THREE.MathUtils.radToDeg(Math.atan2(v.x, -v.z)), up: THREE.MathUtils.radToDeg(Math.atan2(v.y, -v.z)) };
}

for (const id of ['shotgun', 'pistol'] as WeaponId[]) {
  test(`${id}: at full aim both sights sit on the crosshair, in front of the eye`, () => {
    const spec = WEAPON_MODELS[id];
    const pose = aimPose(id);
    for (const [name, point] of [['rear', spec.rearSight], ['front', spec.frontSight]] as const) {
      const v = toCamera(spec, pose, point);
      const off = offAxis(v);
      assert.ok(v.z < -0.05, `${id} ${name} sight is ${(-v.z).toFixed(3)} m in front of the eye`);
      assert.ok(
        off.deg <= TOLERANCE_DEG,
        `${id} ${name} sight is ${off.deg.toFixed(2)} deg off the crosshair (${off.right.toFixed(2)} right, ${off.up.toFixed(2)} up)`,
      );
    }
  });
}

test('the front sight is farther from the eye than the rear sight', () => {
  for (const id of ['shotgun', 'pistol'] as WeaponId[]) {
    const spec = WEAPON_MODELS[id];
    const pose = aimPose(id);
    assert.ok(toCamera(spec, pose, spec.frontSight).z < toCamera(spec, pose, spec.rearSight).z, id);
  }
});
