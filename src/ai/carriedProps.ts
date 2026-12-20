import * as THREE from 'three';
import { heldGripFor, type SolvedItem } from '../actors/heldGrip.ts';
import { gripFrameFor, HELD_GRIP_RADIUS, type GripFrame } from '../actors/heldProps.ts';
import type { HandDetailBone } from '../actors/handPhysics.ts';
import { makeStationRadio, RADIO } from '../world/kit/stationRadio.ts';
import { CASE_HANDLE, makeTagCaseObject } from '../world/kit/tagCase.ts';

/**
 * Items an NPC holds during an `npcOffer` (openspec ep02-josh-arrival): the radio Hale holds out in his right hand for Josh
 * to take, and the case he is handed, which he carries off in his left (the right is the one that offers). Unlike the
 * pose-driven held items (heldProps.ts), these follow the offer, not the pose. Each is placed in the rig's own grip frame
 * when its hand has finger bones, else in the canonical hand frame (the bone points -Y, the palm faces -X on the right
 * hand and +X on the left, the thumb side -Z).
 */

export type Hand = 'L' | 'R';

/** The canonical grip for a hand without finger bones, for something `radius` thick: as the mug's (MUG_IN_HAND). */
function canonicalGrip(radius: number, side: Hand): GripFrame {
  const s = side === 'R' ? -1 : 1;
  return {
    position: new THREE.Vector3(s * (0.002 + radius), -0.075, 0),
    up: new THREE.Vector3(0, 0, -1),
    handle: new THREE.Vector3(s, 0, 0),
    palm: new THREE.Vector3(s, 0, 0),
  };
}

/** The grip frame's axes: along the knuckle row toward the index, out of the palm, and toward the fingertips. */
function axes(g: GripFrame, side: Hand): { up: THREE.Vector3; palm: THREE.Vector3; fingers: THREE.Vector3 } {
  const palm = g.palm.clone().normalize();
  const up = g.up.clone().addScaledVector(palm, -g.up.dot(palm)).normalize();
  // The left hand mirrors the right, so the same cross product points back up its wrist.
  const fingers = new THREE.Vector3().crossVectors(palm, up).normalize();
  if (side === 'L') fingers.negate();
  return { up, palm, fingers };
}

/** Put `object` in the hand: its local +Y and +Z onto y and z (hand space), +X to match, and its local point `hold` on the grip. */
function place(object: THREE.Object3D, grip: GripFrame, y: THREE.Vector3, z: THREE.Vector3, hold: THREE.Vector3): void {
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  object.position.copy(grip.position).sub(hold.clone().applyQuaternion(object.quaternion));
}

/** Radius (m) of the case's carry handle bar, which the fingers close round. */
const CASE_HANDLE_RADIUS = 0.011;

/** The sealed case, held by its front handle: the bar along the knuckles, the case hanging below the fingers, flat to the leg. */
function carriedCase(handBones: readonly HandDetailBone[] | undefined, side: Hand): THREE.Object3D {
  const grip = gripFrameFor(handBones, CASE_HANDLE_RADIUS, side) ?? canonicalGrip(CASE_HANDLE_RADIUS, side);
  const { palm, fingers } = axes(grip, side);
  const object = makeTagCaseObject();
  // Its lid (+Y) toward the palm, its back (+Z) toward the fingertips, so the handle's face (-Z) points back up the wrist
  // and the width runs along the knuckles.
  place(object, grip, palm.clone().negate(), fingers, CASE_HANDLE);
  return object;
}

/**
 * The radio, gripped round its body like a mug: upright along the knuckles, its back in the palm, its display facing out.
 * A right hand closes round it with the mug's solved wrap, so it sits in the frame that wrap was solved for, moved in
 * toward the palm until its back touches it (it is thinner than the mug).
 */
function carriedRadio(handBones: readonly HandDetailBone[] | undefined, side: Hand): THREE.Object3D {
  const mug = HELD_GRIP_RADIUS.mug;
  const grip = (side === 'R' ? heldGripFor(handBones, 'mug')?.frame : null) ?? gripFrameFor(handBones, mug, side) ?? canonicalGrip(mug, side);
  const { up, palm } = axes(grip, side);
  const object = makeStationRadio();
  object.name = 'carried_station_radio';
  place(object, grip, up, palm.clone().negate(), new THREE.Vector3(0, -0.01, 0));
  object.position.addScaledVector(palm, -(mug - RADIO.d / 2));
  return object;
}

/** Okafor's pocket notebook (ep03-left-outside D10): width, length and thickness, m. */
export const NOTEBOOK = { w: 0.1, l: 0.145, t: 0.014 };

let notebookMats: THREE.Material[] | null = null;
/** Shared: `setCarried` frees a carried item's geometry, never its materials. Box faces +x, -x, +y, -y, +z, -z. */
function notebookMaterials(): THREE.Material[] {
  if (!notebookMats) {
    const pages = new THREE.MeshStandardMaterial({ color: 0xe6dfcc, roughness: 0.9, metalness: 0 });
    const cover = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.75, metalness: 0.02 });
    notebookMats = [pages, cover, cover, cover, pages, pages];
  }
  return notebookMats;
}

/** The notebook lying in the open hand: back cover on the palm, spine to the thumb side, its length along the fingers. */
function carriedNotebook(handBones: readonly HandDetailBone[] | undefined, side: Hand): THREE.Object3D {
  const half = NOTEBOOK.t / 2;
  const grip = gripFrameFor(handBones, half, side) ?? canonicalGrip(half, side);
  // The rigid assistant palm has a raised thenar pad. Keep the cover outside
  // the skin and its edge clear of the thumb while she carries it to the desk.
  if (!handBones?.length && side === 'L') grip.position.set(0.026 + half, -0.112, 0.009);
  const { palm, fingers } = axes(grip, side);
  const object = new THREE.Mesh(new THREE.BoxGeometry(NOTEBOOK.w, NOTEBOOK.t, NOTEBOOK.l), notebookMaterials());
  object.name = 'carried_notebook';
  // Its front cover (+Y) faces out of the palm and its length (+Z) runs to the fingertips; its middle sits on the grip.
  place(object, grip, palm, fingers, new THREE.Vector3(0, 0, 0));
  return object;
}

/** Each item's model, and the hand it is held in when it is handed over rather than held out (the case: the left). */
const CARRIED: Readonly<Record<string, { make: (handBones: readonly HandDetailBone[] | undefined, side: Hand) => THREE.Object3D; received: Hand; wrap?: SolvedItem }>> = {
  tag_case: { make: carriedCase, received: 'L' },
  station_radio: { make: carriedRadio, received: 'R', wrap: 'mug' },
  notebook: { make: carriedNotebook, received: 'L' },
};

/** The solved finger wrap a right hand closes round this item with (heldGrip.ts), if any. */
export function carriedWrap(item: string): SolvedItem | null {
  return CARRIED[item]?.wrap ?? null;
}

/** The hand an item is held in: an item held out is in the offering hand (the right), one handed over in its own. */
export function carriedHand(item: string, received: boolean): Hand {
  return received ? (CARRIED[item]?.received ?? 'R') : 'R';
}

/** A fresh object for `item` placed in that hand of a body with these finger bones (null: no model for the item). */
export function makeCarriedProp(item: string, handBones: readonly HandDetailBone[] | undefined, side: Hand = 'R'): THREE.Object3D | null {
  return CARRIED[item]?.make(handBones, side) ?? null;
}

/** What `setHandedItem` needs of a body (`Humanoid`). */
export interface CarryingBody {
  readonly handBones: readonly HandDetailBone[] | undefined;
  setCarried(object: THREE.Object3D | null, side?: Hand, wrap?: SolvedItem | null): void;
  carrying(side?: Hand): THREE.Object3D | null;
}

/**
 * Outside an `npcOffer`: put `item` in the hand it is received in, as if it had just been handed over, or (`held` false)
 * take it back out of that hand. Either is a no-op when the hand already is that way, and taking it out leaves anything
 * else in the hand alone.
 */
export function setHandedItem(body: CarryingBody, item: string, held: boolean): void {
  const side = carriedHand(item, true);
  const now = body.carrying(side);
  const has = now?.userData['item'] === item;
  if (!held) {
    if (has) body.setCarried(null, side);
    return;
  }
  if (has) return;
  const object = makeCarriedProp(item, body.handBones, side);
  if (!object) return;
  object.userData['item'] = item;
  body.setCarried(object, side, side === 'R' ? carriedWrap(item) : null);
}
