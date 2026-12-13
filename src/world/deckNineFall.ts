import * as THREE from 'three';
import type { Stalker } from '../render/fx/stalker.ts';
import type { CollapsibleFlightDeck } from './stairwellTower.ts';

/** One simulation clock for the detached spans, the surviving outer handrail, the rig and the shot. */
export const SHEAR_AT: Readonly<Record<CollapsibleFlightDeck, number>> = {
  8: 0.94, 7: 1.65, 6: 2.29, 5: 2.9,
};
export const GRASP = 1.32;
export const SLIP = 3.68;
export const IMPACT = SLIP + 2.42;
export const CHECK_DROP = 5.1;
export const LEAN_IN = 6.18;
export const STEP_BACK = 7.92;
export const RELEASE_VIEW = 8.42;

export const RAIL_PIVOT = new THREE.Vector3(5.74, 33.02, -3.2);
export const RAIL_CONTACT = new THREE.Vector3(0, -0.61, 1.48);
const smooth = THREE.MathUtils.smoothstep;
const angles = new THREE.Euler(0, 0, 0, 'YXZ');
/** Strain, a last attempt to pull up, then the post folds. The cable and rail remain attached. */
export function railRotation(t: number, out: THREE.Quaternion): THREE.Quaternion {
  const load = smooth(t, GRASP - 0.04, GRASP + 0.29);
  const twist = smooth(t, 1.68, SLIP);
  const buckle = smooth(t, SLIP - 0.14, SLIP + 0.46);
  const oscillation = Math.sin((t - SLIP) * 17) * 0.07 * Math.exp(-Math.max(0, t - SLIP - 0.42) * 3) * buckle;
  return out.setFromEuler(angles.set(
    0.14 * load + 0.12 * twist + 0.65 * buckle + oscillation,
    -0.17 * load - 0.15 * twist - 0.15 * buckle, -0.06 * load - 0.28 * buckle, 'YXZ',
  ));
}

const rotation = new THREE.Quaternion();
export function gripAt(t: number, out: THREE.Vector3): THREE.Vector3 {
  return out.copy(RAIL_CONTACT).applyQuaternion(railRotation(t, rotation)).add(RAIL_PIVOT);
}

/** The existing creature, still in the room. Only its right arm takes its weight. */
export class DeckNineFall {
  private readonly from = new THREE.Vector3();
  private readonly lastTread = new THREE.Vector3(4.76, 31.28, -1.42);
  private readonly contact = new THREE.Vector3();
  private readonly offhand = new THREE.Vector3();
  private readonly look = new THREE.Vector3(4.6, 33.65, -4.2);
  private pose = '';
  private yaw = 0;

  begin(at: THREE.Vector3, stalker: Stalker | null): void {
    this.from.copy(at);
    this.yaw = stalker?.root.rotation.y ?? Math.PI;
    this.pose = '';
    if (!stalker) return;
    stalker.gait.stop();
    this.pose = 'charge_run';
    stalker.rig.setPose(this.pose, 0.26);
    for (const side of ['leg.L', 'leg.R', 'arm.L', 'arm.R'] as const) {
      stalker.rig.setLimbTarget(side, null);
      stalker.rig.setLimbWeight(side, 0);
    }
    stalker.rig.setLookTarget(this.look);
    stalker.rig.setLookWeight(0.72);
  }

  sample(t: number, dt: number, stalker: Stalker | null, at: THREE.Vector3): void {
    const rise = smooth(t, 0, 0.91);
    const drop = smooth(t, SHEAR_AT[8], GRASP + 0.17);
    const reach = smooth(t, 0.73, GRASP);
    const heave = smooth(t, 1.65, 2.23) - smooth(t, 2.3, 2.72);
    const tear = smooth(t, SLIP - 0.55, SLIP);
    const free = Math.max(0, t - SLIP);
    const contact = gripAt(Math.min(t, SLIP), this.contact);
    const pull = Math.sin(t * 8) * (1 - tear);
    at.copy(this.from).lerp(this.lastTread, rise);
    this.offhand.set(contact.x - 0.85 + pull * 0.06, contact.y - 2.22 + heave * 0.28 + 0.05 * pull - tear * 0.18, contact.z + 0.39);
    at.lerp(this.offhand, drop);
    at.y -= 0.87 * free + 4.905 * free * free;
    at.x -= 0.24 * free;
    at.z += 0.58 * free;
    if (!stalker) return;
    const { root, rig } = stalker;
    const pose = free > 0.39 ? 'dead_sprawl' : t > 2.5 ? 'haul_reach_up' :
      t > 1.8 ? 'lunge_reach' : t > 0.8 ? 'haul_reach_up' : 'charge_run';
    if (pose !== this.pose) {
      this.pose = pose;
      rig.setPose(pose, 0.26);
    }
    const toCamera = Math.atan2(Math.sin(Math.PI - this.yaw), Math.cos(Math.PI - this.yaw));
    root.position.copy(at);
    root.rotation.set(-0.12 * heave + 1.8 * free, this.yaw + toCamera * rise + 0.13 * pull * drop - free * 0.84,
      drop * (0.07 * pull - 0.06) + free * 1.2, 'YXZ');
    root.updateMatrixWorld(true);
    // The rig targets the wrist. The hooked fingers project past the tube.
    contact.y += 0.045;
    contact.z += 0.05;
    rig.setLimbTarget('arm.R', contact);
    rig.setLimbWeight('arm.R', reach * (1 - smooth(free, 0, 0.1)));
    this.offhand.set(at.x - 0.91, at.y + 1.87 + 0.22 * Math.sin(t * 6), at.z - 0.28);
    rig.setLimbTarget('arm.L', this.offhand);
    rig.setLimbWeight('arm.L', reach * (1 - smooth(free, 0, 0.25)));
    rig.setLookWeight(0.72 * (1 - smooth(free, 0, 0.3)));
    rig.update(dt);
  }

  release(stalker: Stalker | null): void {
    if (!stalker || !this.pose) return;
    this.pose = '';
    stalker.rig.setLookTarget(null);
    stalker.rig.setLookWeight(1);
    for (const side of ['arm.L', 'arm.R'] as const) {
      stalker.rig.setLimbTarget(side, null);
      stalker.rig.setLimbWeight(side, 0);
    }
  }
}
