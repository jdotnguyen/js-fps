import { Matrix4, Quaternion, Vector3 } from 'three';
import type { PartGeometry } from './bodyGeometry.ts';
import { solveTwoBone } from './ik.ts';
import type { HandContact, LimbContactInput } from './limbContact.ts';
import type { Aabb } from './motor.ts';
import type { Side } from './skeleton.ts';

export interface RestFit {
  palm: Quaternion;
  offset: Vector3;
  thigh: number;
}

const forward = new Vector3();
const down = new Vector3();
const across = new Vector3();
const frame = new Matrix4();

function palmFrame(out: Quaternion): Quaternion {
  across.crossVectors(forward, down).normalize();
  forward.crossVectors(down, across);
  return out.setFromRotationMatrix(frame.makeBasis(forward, down, across));
}

/** Fit once per hand. A scan's wrist pivot can be several centimetres off the palm centre.
 * Find the supporting plane closest to the middle of the palm, allowing modest roll and pitch. */
export function fitRest(parts: readonly PartGeometry[], side: Side): RestFit {
  const sign = side === 'L' ? -1 : 1;
  const hands = [];
  let thigh = 0;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const part of parts) {
    if (part.layer !== 'body') continue;
    const pos = part.geometry.getAttribute('position');
    if (part.bone === `hand_${side}`) {
      hands.push(pos);
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > -0.025) continue;
        minZ = Math.min(minZ, pos.getZ(i));
        maxZ = Math.max(maxZ, pos.getZ(i));
      }
    } else if (part.bone === `thigh_${side}`) {
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < -0.16 && pos.getY(i) > -0.3) thigh = Math.max(thigh, -pos.getZ(i));
      }
    }
  }
  const offset = new Vector3(0, -0.09, minZ < Infinity ? (minZ + maxZ) / 2 : 0);
  const normal = new Vector3(-sign, 0, 0);
  let best = Infinity;
  for (let pitch = -2; pitch <= 2; pitch++) {
    for (let roll = -3; roll <= 3; roll++) {
      down.set(-sign, pitch * 0.1, roll * 0.12).normalize();
      let depth = -Infinity;
      for (const pos of hands) {
        for (let i = 0; i < pos.count; i++) {
          if (pos.getY(i) <= -0.025) depth = Math.max(depth, across.fromBufferAttribute(pos, i).dot(down));
        }
      }
      const gap = depth - offset.dot(down);
      if (gap < best && depth > -Infinity) {
        normal.copy(down);
        best = gap;
      }
    }
  }
  offset.addScaledVector(normal, best < Infinity ? best - 0.002 : 0.028);
  down.copy(normal);
  forward.set(0, -1, 0);
  const palm = palmFrame(new Quaternion()).invert();
  // A thumb can hang over a rounded thigh. Measure the pads above the centre of the leg separately.
  let gap = 0.02;
  for (const pos of hands) {
    for (let i = 0; i < pos.count; i++) {
      across.fromBufferAttribute(pos, i).sub(offset).applyQuaternion(palm);
      if (Math.abs(across.z) < 0.04 && Math.abs(across.x) < 0.055) gap = Math.min(gap, -across.y);
    }
  }
  return { palm, offset, thigh: Math.min(0.12, thigh || 0.09) - Math.max(0, gap) };
}

const target = new Vector3();
const pole = new Vector3();
const delta = new Vector3();
const rotation = new Quaternion();
const parent = new Quaternion();

/** Place the palm on a reachable worktop, otherwise follow the slope of the animated thigh. */
export function restHand(
  input: LimbContactInput, side: Side, weight: number, fit: RestFit, boxes: readonly Aabb[],
  shoulder: Vector3, elbow: Vector3, wrist: Vector3, contact: HandContact,
): void {
  const { group, bones, scaleY } = input;
  const sign = side === 'L' ? -1 : 1;
  const reach = (shoulder.distanceTo(elbow) + elbow.distanceTo(wrist)) * 0.99;
  // Choose the support from arm length and seat position, independent of breathing or leaning.
  target.set(sign * 0.19, 0, -Math.min(0.46, reach * 0.9)).applyMatrix4(group.matrixWorld);
  let table: Aabb | undefined;
  for (const box of boxes) {
    const { min, max } = box;
    if (target.x < min[0] || target.x > max[0] || target.z < min[2] || target.z > max[2]) continue;
    if (max[1] < target.y + 0.63 || max[1] >= shoulder.y - 0.06) continue;
    if (!table || max[1] > table.max[1]) table = box;
  }
  if (table) {
    target.set(sign * 0.19, 0, -0.46).applyMatrix4(group.matrixWorld);
    target.y = table.max[1];
    down.set(0, -1, 0);
    forward.set(-sign * 0.15, 0, -1).transformDirection(group.matrixWorld);
    palmFrame(rotation).multiply(fit.palm);
    target.addScaledVector(delta.copy(fit.offset).applyQuaternion(rotation), -scaleY);
    // Shorter arms can slide back along the surface without lifting off it.
    delta.subVectors(target, shoulder);
    const depth = delta.dot(forward);
    const available = reach * reach - delta.addScaledVector(forward, -depth).lengthSq();
    const slide = Math.max(0, depth - Math.sqrt(Math.max(0, available)));
    target.addScaledVector(forward, -slide);
    if (available <= 0) table = undefined;
  }
  if (!table) {
    bones[`thigh_${side}`].getWorldPosition(target);
    bones[`shin_${side}`].getWorldPosition(forward);
    forward.sub(target);
    target.addScaledVector(forward, 0.54);
    forward.normalize();
    down.set(0, -1, 0).addScaledVector(forward, forward.y).normalize();
    palmFrame(rotation).multiply(fit.palm);
    target.addScaledVector(down, -fit.thigh * scaleY);
    target.addScaledVector(delta.copy(fit.offset).applyQuaternion(rotation), -scaleY);
  }
  const fore = bones[`foreArm_${side}`];
  const hand = bones[`hand_${side}`];
  pole.set(sign * 0.48, shoulder.y - group.position.y - 0.35, 0.45).applyMatrix4(group.matrixWorld);
  solveTwoBone(bones[`upperArm_${side}`], fore, hand, target, pole, weight);
  hand.quaternion.slerp(rotation.premultiply(fore.getWorldQuaternion(parent).invert()), weight);
  contact.normal.copy(down).negate();
  contact.kind = table ? 'world' : 'body';
  contact.weight = weight;
  contact.seated = true;
}
