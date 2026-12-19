import * as THREE from 'three';
import type { Stalker } from '../render/fx/stalker.ts';
import type { CollapsibleFlightDeck } from './stairwellTower.ts';

/** One simulation clock for the detached spans, the surviving outer handrail, the rig and the landing. */
export const SHEAR_AT: Readonly<Record<CollapsibleFlightDeck, number>> = {
  8: 0.94, 7: 1.65, 6: 2.29, 5: 2.9,
};
export const SNAP = 0.72;
const TAKEOFF = SHEAR_AT[8] - 0.06;
export const GRASP = 1.32;
export const SLIP = 3.68;
export const IMPACT = SLIP + 1.68;
export const SETTLED = IMPACT + 0.26;
// As the player clears the last step Giles moves into their peripheral vision
// and puts his light on the rail. Turning to watch the drop is up to the player.
export const CHECK_DROP = 0.12;
export const LEAN_IN = 1.39;
export const FADE_POOL = SETTLED + 0.56;
export const STEP_BACK = 7.92;
export const FALL_END = 8.42;

export const RAIL_PIVOT = new THREE.Vector3(5.74, 33.02, -3.2);
export const RAIL_CONTACT = new THREE.Vector3(0, -0.61, 1.48);
export const RAIL_RADIUS = 0.078;
export const RAIL_SADDLE = new THREE.Vector3(0, -0.3, 0.73);
// Local +Z follows the tube downhill. Seat the heel of the palm on the
// inside edge, leaving the two longer digits free to hook over the outside.
const slope = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), RAIL_CONTACT.clone().normalize());
const reachOffset = new THREE.Vector3(-0.074, 0.303, 0).applyQuaternion(slope);
const wristOffset = new THREE.Vector3(-0.0935, 0.083, 0.016).applyQuaternion(slope);
const slipOffset = new THREE.Vector3(-0.066, 0.081, 0.022).applyQuaternion(slope);
const palm = slope.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.087, 0.663, 0.017)));
const reachingPalm = slope.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.8, -0.27)));
// The dead_sprawl rig's origin is at its feet. Lay the torso uphill on the first surviving span, 4B.
const LANDED = new THREE.Vector3(4.22, 14.69, -0.05);
const SPRAWL = new THREE.Euler(3.83, 3.16, 2.72, 'YXZ');
// The rig pivots at the feet. Turn the tumble down the length of the open
// span and carry the feet around the torso so the head clears the east wall.
// Equally timed keys: lateral and longitudinal correction (m), yaw (rad).
const tumblePath = new THREE.CatmullRomCurve3([
  [0, 0, 0], [-0.14, 0.56, 0.47], [0.61, 1.24, 1.08], [0.85, 1.62, 1.31],
  [0.65, 1.48, 1.33], [0.1, 1.23, 1.33], [-0.14, 0.9, 1.26],
  [-0.45, 0.29, 0.87], [-0.39, 0.07, 0.37], [0, 0, 0],
].map(([x, z, yaw]) => new THREE.Vector3(x, z, yaw)), false, 'catmullrom');
// Head-local normal of the stairwell Stalker's muzzle. Model forward points through the crown.
export const FACE_AXIS = new THREE.Vector3(0.2, 0.9, -0.38).normalize();
const smooth = THREE.MathUtils.smoothstep;
const angles = new THREE.Euler(0, 0, 0, 'YXZ');
/** Strain, a last attempt to pull up, then the post folds. The cable and rail remain attached. */
export function railRotation(t: number, out: THREE.Quaternion): THREE.Quaternion {
  const load = smooth(t, GRASP - 0.04, GRASP + 0.29);
  const shear = smooth(t, SNAP, GRASP - 0.2) * (1 - load);
  const twist = smooth(t, 1.68, SLIP);
  const buckle = smooth(t, SLIP - 0.14, SLIP + 0.46);
  const oscillation = Math.sin((t - SLIP) * 17) * 0.07 * Math.exp(-Math.max(0, t - SLIP - 0.42) * 3) * buckle;
  return out.setFromEuler(angles.set(
    0.14 * load + 0.12 * twist + 0.65 * buckle + oscillation,
    -0.11 * shear - 0.17 * load - 0.15 * twist - 0.15 * buckle, -0.06 * load - 0.28 * buckle, 'YXZ',
  ));
}

const rotation = new THREE.Quaternion();
export function gripAt(t: number, out: THREE.Vector3): THREE.Vector3 {
  return out.copy(RAIL_CONTACT).applyQuaternion(railRotation(t, rotation)).add(RAIL_PIVOT);
}

/** The broken saddle under the grip scrapes the steel edge as the rail twists. */
export function saddleAt(t: number, out: THREE.Vector3): THREE.Vector3 {
  out.copy(RAIL_SADDLE).y -= 0.98;
  return out.applyQuaternion(railRotation(t, rotation)).add(RAIL_PIVOT);
}

/** The existing creature, still in the room. Only its right arm takes its weight. */
export class DeckNineFall {
  private readonly from = new THREE.Vector3();
  private readonly contact = new THREE.Vector3();
  private readonly offhand = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly turn = new THREE.Vector3();
  private readonly hand = new THREE.Quaternion();
  private readonly curl = new THREE.Quaternion();
  private readonly fingers: { name: string; turn: THREE.Quaternion; closeAt: number; openAt: number }[] = [];
  private readonly freeArm: { name: string; turn: THREE.Quaternion }[] = [];
  private pose = '';
  private yaw = 0;

  begin(stalker: Stalker | null): void {
    this.pose = '';
    this.fingers.length = 0;
    this.freeArm.length = 0;
    if (stalker) {
      const { rig } = stalker;
      for (const { name } of [...rig.chain('arm.L'), ...rig.chain('fingers.L')]) {
        const turn = rig.poseRotation('rail_hang', name).invert().multiply(rig.poseRotation('rail_dangle', name));
        this.freeArm.push({ name, turn });
      }
      for (const { name } of rig.chain('fingers.R')) {
        const turn = rig.poseRotation('rail_hang', name).invert().multiply(rig.poseRotation('rail_grip', name));
        // Spread the thumb at the base first. Its tip closes last, opposing
        // the two long claws once they have cleared the far side of the rail.
        const thumb = name.includes('Thumb');
        const middle = name.includes('Middle');
        const closeAt = GRASP + (name.includes('Thumb1') ? -0.11 : thumb ? 0.045 : middle ? -0.1 : 0);
        const openAt = SLIP - (thumb ? 0.065 : middle ? 0.028 : 0);
        this.fingers.push({ name, turn, closeAt, openAt });
      }
    }
    // Keep the live charge, including its planted feet and step sounds, until the bracket gives way.
    stalker?.gait.setPathSpeed(2.65);
  }

  private launch(stalker: Stalker | null, at: THREE.Vector3): void {
    this.from.copy(at);
    this.yaw = stalker?.root.rotation.y ?? Math.PI;
    this.pose = 'lunge_reach';
    if (!stalker) return;
    stalker.gait.stop();
    stalker.rig.setPose(this.pose, 0.12);
    for (const side of ['leg.L', 'leg.R', 'arm.L', 'arm.R'] as const) {
      stalker.rig.setLimbTarget(side, null);
      stalker.rig.setLimbWeight(side, 0);
    }
    this.look.set(4.6, 33.65, -4.2);
  }

  sample(t: number, dt: number, stalker: Stalker | null, at: THREE.Vector3, playerEye?: THREE.Vector3): void {
    if (t < TAKEOFF) {
      stalker?.update(dt);
      if (stalker) at.copy(stalker.root.position);
      return;
    }
    if (!this.pose) this.launch(stalker, at);
    const jump = THREE.MathUtils.clamp((t - TAKEOFF) / (GRASP - TAKEOFF), 0, 1);
    const reach = smooth(t, TAKEOFF, GRASP);
    const drop = smooth(t, GRASP - 0.14, GRASP + 0.26);
    const heave = smooth(t, 1.65, 2.23) - smooth(t, 2.3, 2.72);
    const tear = smooth(t, SLIP - 0.55, SLIP);
    const free = THREE.MathUtils.clamp(t - SLIP, 0, IMPACT - SLIP);
    const tumble = free / (IMPACT - SLIP);
    const contact = gripAt(Math.min(t, SLIP), this.contact);
    const pull = Math.sin(t * 8) * (1 - tear);
    // Swing from the shoulders. The root is at the feet, about two metres below them.
    const swing = drop * (0.16 + 0.08 * Math.cos((t - GRASP) * 5) * (1 - tear) - 0.08 * heave);
    const swingOffset = 2 * Math.sin(swing);
    // Push across to the outer rail. The wrist catches first, then the torso swings under it.
    this.offhand.set(contact.x - 0.56, contact.y - 1.36, contact.z + 0.12);
    at.copy(this.from).lerp(this.offhand, jump);
    // Leave room for the reaching forearm between the post and the wall.
    at.x -= 0.24 * Math.sin(Math.PI * jump);
    at.y += 4.905 * (GRASP - TAKEOFF) ** 2 * jump * (1 - jump);
    this.offhand.set(contact.x - 1.13 - pull * 0.08, contact.y - 2.49 + heave * 0.22 + 0.05 * pull - tear * 0.12, contact.z + 0.22);
    at.lerp(this.offhand, drop);
    // Keep the shoulder inboard until the wrist has seated. Directly over
    // the rail the elbow would hit full flexion and drive the hand through it.
    at.x -= 0.455 * smooth(t, TAKEOFF + 0.03, GRASP) * (1 - smooth(t, GRASP, GRASP + 0.28));
    at.z += swingOffset;
    // A ballistic arc ending at the treads, with a short rebound as the weight settles.
    at.lerp(LANDED, tumble);
    tumblePath.getPoint(tumble, this.turn);
    at.x += this.turn.x;
    at.z += this.turn.y;
    at.y += 4.905 * free * (IMPACT - SLIP - free);
    const bounce = THREE.MathUtils.clamp(t - IMPACT, 0, SETTLED - IMPACT);
    at.y += 4.905 * bounce * (SETTLED - IMPACT - bounce);
    if (!stalker) return;
    const { root, rig } = stalker;
    const pose = free > 0.39 ? 'dead_sprawl' : t > GRASP - 0.19 ? 'rail_hang' : 'lunge_reach';
    if (pose !== this.pose) {
      this.pose = pose;
      // The shortest arc flips the loaded shoulder through its rear limit.
      rig.setPose(pose, 0.26, pose === 'dead_sprawl' ? rig.limb('arm.R').root : undefined);
    }
    const toCamera = Math.atan2(Math.sin(Math.PI - this.yaw), Math.cos(Math.PI - this.yaw));
    root.position.copy(at);
    root.rotation.set(swing * (1 - tumble) + SPRAWL.x * tumble,
      this.yaw + toCamera * reach + 0.08 * pull * drop + (SPRAWL.y - Math.PI) * tumble + this.turn.z,
      drop * (0.04 * pull - 0.12) * (1 - tumble) + SPRAWL.z * tumble, 'YXZ');
    root.updateMatrixWorld(true);
    // Lock the palm to the same frame as the visible tube as the post bends.
    // The thumb closes last and peels away first. Keep the base hang intact.
    railRotation(Math.min(t, SLIP), this.hand);
    const peel = smooth(t, SLIP - 0.3, SLIP - 0.075);
    this.offhand.copy(wristOffset).lerp(slipOffset, peel);
    this.offhand.addScaledVector(reachOffset, 1 - smooth(t, GRASP - 0.11, GRASP));
    contact.add(this.offhand.applyQuaternion(this.hand));
    const hook = smooth(t, GRASP - 0.175, GRASP + 0.062);
    this.hand.multiply(this.curl.slerpQuaternions(reachingPalm, palm, hook));
    rig.setLimbTarget('arm.R', contact, { handRotation: this.hand });
    for (const { name, turn, closeAt, openAt } of this.fingers) {
      const close = smooth(t, closeAt - 0.075, closeAt + 0.09);
      const open = smooth(t, openAt - 0.05, openAt + 0.13);
      rig.setLayer(name, close > open ? this.curl.identity().slerp(turn, close - open) : null);
    }
    rig.setLimbWeight('arm.R', reach * (1 - smooth(free, 0, 0.1)));
    // Let the unloaded arm trail the drop. Ease out of the straight reach
    // into a bent elbow and loose claws, then return it to the falling pose.
    const hang = smooth(t, GRASP, GRASP + 0.44) * (1 - smooth(t, SLIP - 0.06, SLIP + 0.2));
    for (const { name, turn } of this.freeArm) {
      rig.setLayer(name, hang > 0 ? this.curl.identity().slerp(turn, hang) : null);
    }
    const relax = hang * (0.88 + 0.055 * Math.sin(t * 5 - 1) - 0.12 * heave);
    this.offhand.set(at.x - 1.19, at.y + 1.32 + 0.1 * Math.sin(t * 6) + 0.14 * heave, at.z - 0.18 - swingOffset);
    rig.setLimbTarget('arm.L', this.offhand);
    rig.setLimbWeight('arm.L', reach * (1 - relax) * (1 - smooth(free, 0, 0.25)));
    // Lift the head as the arm takes the load, then keep tracking through the failed pull-up.
    if (playerEye && t <= SLIP) this.look.lerp(playerEye, 1 - Math.exp(-14 * dt));
    rig.setLookTarget(this.look, FACE_AXIS);
    rig.setLookWeight(smooth(t, GRASP - 0.12, GRASP + 0.4) * (1 - smooth(free, 0, 0.3)));
    rig.update(dt);
  }

  /** Restore the landing without playing the approach, the catch or the impact again. */
  restore(stalker: Stalker, at: THREE.Vector3): void {
    this.release(stalker);
    this.pose = 'dead_sprawl';
    stalker.gait.stop();
    stalker.root.visible = true;
    stalker.root.position.copy(at.copy(LANDED));
    stalker.root.rotation.copy(SPRAWL);
    stalker.root.updateMatrixWorld(true);
    stalker.rig.setPose('dead_sprawl', 0);
    stalker.rig.setLookWeight(0);
    stalker.rig.resetSprings();
    stalker.rig.update(0);
  }

  release(stalker: Stalker | null): void {
    if (!stalker || !this.pose) return;
    this.pose = '';
    for (const { name } of this.fingers) stalker.rig.setLayer(name, null);
    for (const { name } of this.freeArm) stalker.rig.setLayer(name, null);
    this.fingers.length = 0;
    this.freeArm.length = 0;
    stalker.rig.setLookTarget(null);
    stalker.rig.setLookWeight(1);
    for (const side of ['arm.L', 'arm.R'] as const) {
      stalker.rig.setLimbTarget(side, null);
      stalker.rig.setLimbWeight(side, 0);
    }
  }
}
