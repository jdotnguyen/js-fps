import * as THREE from 'three';
import type { BodyHit, Humanoid } from '../actors/humanoid.ts';
import type { JointName } from '../actors/skeleton.ts';
import type { AttackKind } from './enemy.ts';

/**
 * Where an enemy blow lands on a squadmate's body (squad-hit-reactions D2). The same point drives his blood, flinch and
 * wound, so they always agree:
 * - swipe: the chest when it comes from in front, else the upper arm on the struck side (the side the striking arm is on);
 * - standing bite: the upper arm nearest the attacker;
 * - a latch, or a bite from the floor: the shin nearest the attacker;
 * - grab: an upper arm (the one facing the grabber's striking arm).
 * The point is found by raycasting the body from the attacker's strike point toward that joint; if the ray misses, the
 * joint's surface nearest the attacker is used.
 */
export interface Blow {
  /** Where the blow came from: the attacker's head or strike point (world). */
  from: THREE.Vector3;
  kind: AttackKind;
  /** The attacker's arm that struck (swipe, grab ticks, a dragger's claw). */
  side?: 'L' | 'R' | undefined;
}

export interface LandedBlow {
  hit: BodyHit;
  /** Unit travel of the blow (attacker toward the hit point), world. */
  dir: THREE.Vector3;
  /** The claw's swing across the body (world, unit): streaks run along it. */
  swing: THREE.Vector3;
  wound: 'claw' | 'bite';
  /** The leg struck (a latch or floor bite), or the arm or side for everything else. */
  part: 'legL' | 'legR' | 'armL' | 'armR' | 'torso';
}

/** A bite from below this height over the mate's feet comes from the floor (a crawler or dragger): it lands on a shin. */
const FLOOR_BITE = 0.9;
/** Surface offset from a joint when the ray misses (m). */
const FALLBACK_SKIN = 0.07;

const tmpJ = new THREE.Vector3();
const tmpL = new THREE.Vector3();
const tmpO = new THREE.Vector3();

/** The mate-local side (+1 his right, -1 his left) of a world point. */
function sideOf(body: Humanoid, p: THREE.Vector3): number {
  tmpL.copy(p).sub(body.group.position);
  const h = body.heading;
  // Body faces -Z at heading 0, so its right is +X; rotate the offset into the body frame.
  const x = tmpL.x * Math.cos(h) - tmpL.z * Math.sin(h);
  return x;
}

/** Which joint a blow of this kind aims for. */
export function blowJoint(body: Humanoid, blow: Blow): { joint: JointName; part: LandedBlow['part'] } {
  const x = sideOf(body, blow.from);
  const low = blow.from.y - body.group.position.y < FLOOR_BITE;
  const near: 'L' | 'R' = x >= 0 ? 'R' : 'L';
  if (blow.kind === 'latch' || (blow.kind === 'bite' && low)) return { joint: `shin_${near}`, part: near === 'L' ? 'legL' : 'legR' };
  if (blow.kind === 'bite') return { joint: `upperArm_${near}`, part: near === 'L' ? 'armL' : 'armR' };
  // Swipe or grab: off to one side, that side's arm; from in front, the attacker's striking arm decides (its right arm
  // lands on his left), and a swipe from square in front lands on the chest.
  let struck: 'L' | 'R' = near;
  if (Math.abs(x) < 0.25) {
    if (blow.kind === 'swipe' && Math.abs(x) < 0.12) return { joint: 'chest', part: 'torso' };
    struck = blow.side === 'R' ? 'L' : blow.side === 'L' ? 'R' : near;
  }
  return { joint: `upperArm_${struck}`, part: struck === 'L' ? 'armL' : 'armR' };
}

/** Resolve a blow onto the body (D2). */
export function landBlow(body: Humanoid, blow: Blow): LandedBlow {
  body.group.updateMatrixWorld(true);
  const { joint, part } = blowJoint(body, blow);
  const at = body.jointWorld(joint, tmpJ);
  // A swipe lands a little below the shoulder joint on the arm, and mid-chest on the torso.
  if (joint.startsWith('upperArm_')) at.y -= 0.12;
  if (joint === 'chest') at.y += 0.06;
  if (joint.startsWith('shin_')) at.y = Math.max(body.group.position.y + 0.18, at.y - 0.15);
  const origin = tmpO.copy(blow.from);
  // From the floor the strike starts at the attacker's hand height, not inside the deck.
  origin.y = Math.max(origin.y, body.group.position.y + 0.15);
  const dir = new THREE.Vector3().subVectors(at, origin);
  const len = dir.length();
  if (len > 1e-4) dir.divideScalar(len);
  else dir.set(0, 0, -1);
  let hit = len > 1e-4 ? body.raycast(origin, dir, len + 0.4) : null;
  // A ray that strikes some other part far from the aim (an arm in front of the chest) is fine; one that wanders onto
  // the far side of the body is not: keep hits on the attacker's side.
  if (hit && hit.point.distanceTo(at) > 0.45) hit = null;
  if (!hit) {
    const out = new THREE.Vector3().subVectors(origin, at);
    out.y = 0;
    if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
    out.normalize();
    const region: BodyHit['region'] = joint === 'chest' ? 'torso' : (joint as BodyHit['region']);
    hit = { humanoid: body, joint, region, distance: len, point: at.clone().addScaledVector(out, FALLBACK_SKIN) };
  } else hit = { ...hit, point: hit.point.clone() };
  // The claw swings across the blow, mostly sideways and down: the striking arm's side sets which way.
  const across = new THREE.Vector3(-dir.z, 0, dir.x);
  if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
  across.normalize().multiplyScalar(blow.side === 'L' ? -1 : 1);
  const swing = across.add(new THREE.Vector3(0, -0.6, 0)).normalize();
  const wound: LandedBlow['wound'] = blow.kind === 'swipe' || blow.kind === 'grab' || (blow.kind === 'latch' && blow.side !== undefined) ? 'claw' : 'bite';
  return { hit, dir, swing, wound, part };
}
