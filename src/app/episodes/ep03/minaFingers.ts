import * as THREE from 'three';
import { shapeSplay, type FingerBoneDef, type FingerName } from '../../../actors/handPhysics.ts';
import { heldGripFor, solveHeldGrip, WRAP_FINGER_HALF, WRAP_MARGIN } from '../../../actors/heldGrip.ts';
import { gripFrameFor, mugRotation } from '../../../actors/heldProps.ts';
import type { Humanoid } from '../../../actors/humanoid.ts';

type Side = 'L' | 'R';
type Placement = { splay: Partial<Record<FingerName, number>>; thumb?: THREE.Quaternion[] };
type Curl = (bone: FingerBoneDef) => number;
const order: Record<FingerName, number> = { middle: 0, ring: .07, index: .12, pinky: .17, thumb: .22 };

// Bind once. The animator supplies the starting rotations each frame, including
// breathing, idle and speech. Never edit the skin shared by the other visits.
export function fingerPose(body: Humanoid, side: Side, curl: Curl, placement?: Placement) {
  const hand = body.bones[`hand_${side}`];
  const joints: { joint: THREE.Object3D; rotation: THREE.Quaternion; delay: number }[] = [];
  for (const bone of body.handBones ?? []) {
    if (bone.kind !== 'finger' || bone.side !== side) continue;
    const joint = hand.getObjectByName(bone.name);
    if (!joint) continue;
    const axis = new THREE.Vector3(...bone.curlAxis);
    const rotation = new THREE.Quaternion().setFromAxisAngle(axis, curl(bone));
    if (placement?.thumb && bone.finger === 'thumb') {
      rotation.copy(placement.thumb[bone.phalanx - 1]!);
    } else if (placement && bone.phalanx === 1) {
      const angle = placement.splay[bone.finger] ?? 0;
      rotation.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.fromArray(bone.splayAxis), angle));
    }
    const delay = order[bone.finger] + (bone.phalanx - 1) * .09;
    joints.push({ joint, rotation, delay });
  }
  return (weight: number) => {
    for (const { joint, rotation, delay } of joints) {
      joint.quaternion.slerp(rotation, THREE.MathUtils.smoothstep(weight, delay, .6 + delay));
    }
  };
}

// The receiver's bridge is 37 mm across and 24 mm thick. Work in the
// solver's local frame (+Y along the handle, +X away from the palm).
function receiverGrip(body: Humanoid) {
  const frame = gripFrameFor(body.handBones, .015, 'L');
  if (!frame) return null;
  return solveHeldGrip(body.handBones, frame, shapeSplay('grip'), {
    turnHandle: false,
    rotation: f => mugRotation(f.up, f.handle),
    clearance(p) {
      const x = Math.abs(p.x) - .012, z = Math.abs(p.z) - .0185;
      return Math.hypot(Math.max(0,x), Math.max(0,z)) + Math.min(0,Math.max(x,z)) - WRAP_FINGER_HALF - WRAP_MARGIN;
    },
  }, 'L');
}

const receiverAxes = mugRotation(new THREE.Vector3(0,0,1), new THREE.Vector3(0,-1,0));

// The generic grip lets the thumb find the nearest surface. Keep it on
// the side of the cup, below the rim, or alongside the telephone bridge.
// These tangents are in prop space. Solve each joint in its parent's
// frame, keeping the original segment lengths and painted skin weights.
function opposeThumb(hand: THREE.Bone, side: Side, wrist: THREE.Quaternion) {
  const tangents = side === 'R'
    ? [[25.5,20,-10.5], [27.5,-6,13], [21,-8,20.5]]
    : [[30.5,4,19], [16,-24.5,-10.5], [24.5,-9.5,-8]];
  const parent = wrist.clone();
  return tangents.map((tangent, i) => {
    const next = hand.getObjectByName(`finger_${side}_thumb_${Math.min(3,i + 2)}`)!;
    const from = next.position.clone().normalize();
    const to = new THREE.Vector3().fromArray(tangent).normalize().applyQuaternion(parent.clone().invert());
    const rotation = new THREE.Quaternion().setFromUnitVectors(from,to);
    parent.multiply(rotation);
    return rotation;
  });
}

export function receptionGrip(body: Humanoid, item: 'phone' | 'cup') {
  const phone = item === 'phone';
  const grip = phone ? receiverGrip(body) : heldGripFor(body.handBones, 'mug');
  if (!grip) return null;
  const { position, up, handle } = grip.frame;
  const wrist = mugRotation(up,handle).invert();
  if (phone) wrist.premultiply(receiverAxes);
  const side = phone ? 'L' : 'R';
  const thumb = opposeThumb(body.bones[`hand_${side}`], side, wrist);
  const splay = { ...grip.splay };
  if (phone) {
    // Tuck the outside fingers between the flared ends of the handset.
    splay.index -= .21;
    splay.pinky += .045;
  } else {
    splay.index -= .13;
  }
  const close = fingerPose(body, side, b => {
    // The generic solver leaves room for animation. Seat the pads against
    // the ceramic when Mina supports the full weight of the cup.
    const settle = phone || b.phalanx === 1 ? 0 : b.phalanx === 2 ? .075 : .11;
    return grip.contact[b.finger][b.phalanx - 1]! + settle;
  }, { splay, thumb });
  return { position, wrist, close };
}
