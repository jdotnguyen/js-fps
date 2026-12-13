import * as THREE from 'three';
import type { Humanoid } from '../actors/humanoid.ts';
import { solveTwoBone } from '../actors/ik.ts';
import type { PoseLibrary } from '../actors/poses.ts';
import type { CinematicBody } from '../data/types/cinematic.ts';
import type { ActorMove, ActorView } from './timeline.ts';

/**
 * One actor's body in a cutscene (openspec fix-topside-body D2, D3; ep02-sub-descent-cinematic D2, D8): its pose and
 * look switched on the cut and settled before it is seen, its hands placed on what they rest on or hold (the scene's
 * `staging.cast.<actor>.body.hands`), its head kept level under the look, and the set movements' turn, cock and nod laid
 * on top. What is laid over the pose is handed back before each step, so it never adds up.
 *
 * The same work the post-credits scene's stage does for the masked man (topsideCallStage.ts, which adds his finger tap
 * and lifted hand); a new scene's stage uses this.
 */

/** Where a hand's fingers run in its own frame. */
const FINGERS = new THREE.Vector3(0, -1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);
const STEP = 1 / 30;
/** Steps that settle a pose, its look and its hands before anything is seen. */
export const SETTLE_STEPS = 90;
/** Eye height of the look layer standing (animator.ts), before a pose's pelvis drop. */
const EYE_HEIGHT = 1.55;

interface HandPlace {
  at: THREE.Vector3;
  pole: THREE.Vector3;
  aim: THREE.Vector3 | null;
  palm: THREE.Vector3;
}

/** A hand bone's finger definitions, as body models give them (`handBones`). */
interface HandBoneDef {
  kind: string;
  side: 'L' | 'R';
  finger?: string;
  phalanx?: number;
  curlAxis?: readonly number[];
}

export class ActorRig {
  readonly body: Humanoid;
  /** The actor's set movement now, on top of its pose and look. */
  move: Readonly<ActorMove> = { turn: 0, tilt: 0, nod: 0, lift: 0, tap: 0 };
  /** Degrees the head leans forward, toward the lens, on top of its pose. */
  headTilt = 0;
  private pose: string;
  private readonly poses: PoseLibrary;
  private readonly placing: CinematicBody | null;
  private readonly hands: Record<'L' | 'R', HandPlace | null> = { L: null, R: null };
  private readonly palm: Record<'L' | 'R', THREE.Vector3 | null> = { L: null, R: null };
  private readonly moved: Array<{ bone: THREE.Object3D; was: THREE.Quaternion }> = [];
  private readonly q = new THREE.Quaternion();
  private readonly parentTurn = new THREE.Quaternion();
  private readonly parentInverse = new THREE.Quaternion();
  private readonly roll = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly want = new THREE.Matrix4();
  private readonly own = new THREE.Matrix4();

  constructor(body: Humanoid, poses: PoseLibrary, firstPose: string, placing: CinematicBody | null, handBones: readonly HandBoneDef[]) {
    this.body = body;
    this.poses = poses;
    this.pose = firstPose;
    this.placing = placing;
    if (placing) body.lookDownMax = THREE.MathUtils.degToRad(placing.lookDown);
    for (const def of handBones) {
      if (def.kind === 'finger' && def.finger === 'index' && def.phalanx === 1 && def.curlAxis) {
        this.palm[def.side] = new THREE.Vector3().fromArray(def.curlAxis).normalize().cross(FINGERS).normalize();
      }
    }
    this.placeHandsFor(firstPose);
  }

  /** The actor as a shot has it: its pose, switched with no blend, and its look; both settle before the cut is seen. */
  cut(view: ActorView, camera: THREE.Vector3, blend = 0): void {
    const posed = view.pose !== this.pose;
    if (posed) {
      this.pose = view.pose;
      this.body.setPose(view.pose, blend);
      this.placeHandsFor(view.pose);
    }
    const look = this.lookPoint(view);
    const looked = !this.body.lookTarget || !look.equals(this.body.lookTarget);
    this.body.lookTarget = look;
    if (!blend && (posed || looked)) for (let i = 0; i < SETTLE_STEPS; i++) this.step(STEP, camera);
  }

  /**
   * The look as the shot has it now, between cuts: a turn of the look within the shot (`lookTo`) moves the target each
   * frame, and the look layer's springs carry the head and chest after it (ep02-sub-descent-cinematic D12, `glance`).
   */
  look(view: ActorView): void {
    if (view.lookTo === undefined) return;
    const target = this.lookPoint(view);
    if (this.body.lookTarget) this.body.lookTarget.copy(target);
    else this.body.lookTarget = target;
  }

  /**
   * Where the head looks: the view's look, or ahead; turning toward `lookTo`, the direction from the eyes swings between
   * the two at an even rate and the distance follows, so a far mark and a near one blend without a lurch at the end.
   */
  private lookPoint(view: ActorView): THREE.Vector3 {
    const from = view.look ? new THREE.Vector3().fromArray(view.look) : this.ahead();
    if (view.lookTo === undefined || !view.lookBlend) return from;
    const to = new THREE.Vector3().fromArray(view.lookTo);
    const eye = this.eye();
    const a = from.sub(eye);
    const b = to.sub(eye);
    const reach = THREE.MathUtils.lerp(a.length(), b.length(), view.lookBlend);
    const qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), a.normalize());
    const qb = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), b.normalize());
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(qa.slerp(qb, view.lookBlend));
    return eye.addScaledVector(dir, reach);
  }

  /** The actor's eyes, as the look layer reckons them: its eye height, less its pose's pelvis drop. */
  private eye(): THREE.Vector3 {
    const { position } = this.body.group;
    return new THREE.Vector3(position.x, position.y + EYE_HEIGHT + Math.min(0, this.poses.get(this.pose).pelvis.y), position.z);
  }

  settle(camera: THREE.Vector3): void {
    for (let i = 0; i < SETTLE_STEPS; i++) this.step(STEP, camera);
  }

  /** Advance the body `dt` seconds, then lay the hands, the level head and the set movements over it. */
  step(dt: number, camera: THREE.Vector3): void {
    for (let i = this.moved.length - 1; i >= 0; i--) this.moved[i]!.bone.quaternion.copy(this.moved[i]!.was);
    this.moved.length = 0;
    this.body.update(dt, camera);
    this.placeHands();
    this.levelHead();
    this.moveHead();
  }

  /** A point level with the actor's eyes, 20 m the way it faces. */
  private ahead(): THREE.Vector3 {
    const heading = this.body.heading;
    return this.eye().add(new THREE.Vector3(-Math.sin(heading) * 20, 0, -Math.cos(heading) * 20));
  }

  private placeHandsFor(pose: string): void {
    for (const side of ['L', 'R'] as const) {
      const place = this.placing?.hands[pose]?.[side];
      const vec = (v: readonly number[] | undefined): THREE.Vector3 | null => (v ? new THREE.Vector3().fromArray(v) : null);
      this.hands[side] = place ? { at: vec(place.at)!, pole: vec(place.pole)!, aim: vec(place.aim), palm: vec(place.palm)?.normalize() ?? DOWN } : null;
    }
  }

  /** Slide an authored wrist contact in world space, keeping its elbow pole and palm. */
  moveHand(side: 'L' | 'R', x: number, y: number, z: number): void {
    const hand = this.hands[side];
    if (!hand) return;
    if (hand.aim) hand.aim.sub(hand.at);
    hand.at.set(x, y, z);
    if (hand.aim) hand.aim.add(hand.at);
  }

  /** Change a placed hand's orientation in world space without disturbing its elbow pole. */
  orientHand(side: 'L' | 'R', fingers: THREE.Vector3, palm: THREE.Vector3): void {
    const hand = this.hands[side];
    if (!hand?.aim) return;
    hand.aim.copy(hand.at).add(fingers);
    hand.palm.copy(palm);
  }

  private placeHands(): void {
    const bones = this.body.bones;
    for (const side of ['L', 'R'] as const) {
      const place = this.hands[side];
      if (!place) continue;
      this.remember(bones[`upperArm_${side}`]);
      this.remember(bones[`foreArm_${side}`]);
      solveTwoBone(bones[`upperArm_${side}`], bones[`foreArm_${side}`], bones[`hand_${side}`], place.at, place.pole);
      if (place.aim) this.aimHand(side, place.aim, place.palm);
    }
  }

  /** Turn a hand so its fingers reach toward `aim` with its palm facing `palmWant`. */
  private aimHand(side: 'L' | 'R', aim: THREE.Vector3, palmWant: THREE.Vector3): void {
    const palm = this.palm[side];
    if (!palm) return;
    const hand = this.body.bones[`hand_${side}`];
    hand.getWorldPosition(this.a);
    const fingers = this.b.subVectors(aim, this.a).normalize();
    const down = this.c.copy(palmWant).addScaledVector(fingers, -fingers.dot(palmWant)).normalize();
    this.want.makeBasis(fingers, down, this.d.crossVectors(fingers, down));
    const across = this.a.crossVectors(FINGERS, palm);
    this.own.makeBasis(FINGERS, palm, across).transpose();
    this.q.setFromRotationMatrix(this.want.multiply(this.own));
    hand.parent!.getWorldQuaternion(this.parentTurn);
    this.remember(hand).quaternion.copy(this.parentTurn.invert().multiply(this.q));
  }

  /** Turn the head about its own facing until it sits level (fix-topside-body D3). */
  private levelHead(): void {
    const head = this.body.bones.head;
    head.updateWorldMatrix(true, false);
    head.getWorldQuaternion(this.q);
    const facing = this.a.set(0, 0, -1).applyQuaternion(this.q);
    const headUp = this.b.set(0, 1, 0).applyQuaternion(this.q);
    const levelUp = this.c.copy(UP).addScaledVector(facing, -facing.dot(UP));
    if (levelUp.lengthSq() < 1e-4) return;
    levelUp.normalize();
    const angle = Math.atan2(this.d.crossVectors(headUp, levelUp).dot(facing), headUp.dot(levelUp));
    if (Math.abs(angle) < 1e-4) return;
    head.parent!.getWorldQuaternion(this.parentTurn);
    this.roll.setFromAxisAngle(facing, angle).premultiply(this.parentInverse.copy(this.parentTurn).invert()).multiply(this.parentTurn);
    this.remember(head).quaternion.premultiply(this.roll);
  }

  /** The head tilt and the set movements' turn, cock and nod. Forward (toward the lens) is -x, left is +y and +z. */
  private moveHead(): void {
    const { turn, tilt, nod } = this.move;
    const forward = this.headTilt + nod;
    if (forward === 0 && turn === 0 && tilt === 0) return;
    const rad = THREE.MathUtils.degToRad;
    this.euler.set(rad(-forward), rad(turn), rad(tilt));
    this.remember(this.body.bones.head).quaternion.multiply(this.q.setFromEuler(this.euler));
  }

  private remember<T extends THREE.Object3D>(bone: T): T {
    this.moved.push({ bone, was: bone.quaternion.clone() });
    return bone;
  }
}
