/**
 * A creature's ragdoll (ep03-conservatory-blackout D18): a few rigid bodies built from a `CreatureRig`'s bones, joined
 * with limited joints, falling from the pose the creature has now, and written back onto the rig each frame until it
 * lies still. Engine-agnostic: it talks only to `PhysicsEngine` through a `PhysicsWorld`.
 *
 * The joint frames. Rapier gives a ball joint no frames of its own, so its limits are measured between the two bodies'
 * own axes. Each body is therefore turned so that, with the rig at rest (every joint neutral), every body has the
 * creature's own orientation: x to its right, y up, z ahead. A joint's relative rotation is then the identity at rest,
 * and its limits read as turns about the creature's own axes. A body's world rotation is its bone's world rotation
 * times the inverse of that bone's rest rotation (relative to the creature's root), so it stays so however the bone
 * turns. Hinges (knees, elbows) use the rig's own hinge axis and range.
 *
 * The root body drives the creature's root: the rig's joints above it are held at rest (the caller sets the rig to no
 * pose), so the root turns with it and sits where the root body's bone would put it.
 */
import * as THREE from 'three';
import type { CreatureRig, RigJoint } from '../actors/creature/rig.ts';
import type { BodyHandle, ColliderDesc, JointHandle, V3 } from './engine.ts';
import type { PhysicsWorld } from './world.ts';

type Range = readonly [number, number];

/**
 * One collider of a part: a capsule from a bone to another (`extend` m further on), or a ball at a bone; `offset` moves it
 * that far along the creature's own axes at rest (m), for flesh that hangs off the bone line.
 */
export type RagdollShape =
  | { kind: 'capsule'; from?: string; to: string; radius: number; extend?: number; offset?: readonly [number, number, number] }
  | { kind: 'ball'; at: string; radius: number; offset?: readonly [number, number, number] };

export interface CreatureRagdollPart {
  /** The rig joint this body moves. */
  joint: string;
  /** The rig joint of the body it hangs from; null for the root body (the first part). */
  parent: string | null;
  shapes: readonly RagdollShape[];
  /**
   * A ball joint's limits about the creature's own axes at rest (x right, y up, z ahead), in degrees; or a hinge, which
   * takes its axis from the rig's limit for the joint, and its range too unless it gives a narrower one (degrees, inside
   * the rig's). Omitted on the root body.
   */
  link?: { kind: 'ball'; x: Range; y: Range; z: Range } | { kind: 'hinge'; range?: Range };
}

export interface CreatureRagdollSpec {
  /** Parents before children; the first is the root body. */
  parts: readonly CreatureRagdollPart[];
  /** kg/m³ for every collider. */
  density: number;
  friction: number;
  /** One no-collide group (1..15) for the whole body, so its overlapping parts never push each other apart. */
  group: number;
  linearDamping: number;
  angularDamping: number;
  /** It is still when every body sleeps, or this long after it began (s), whatever it is doing. */
  maxSeconds: number;
}

export interface RagdollStart {
  /** Every body's velocity as it begins (m/s, world). */
  linvel: V3;
  /** Every body's spin as it begins (rad/s, world). */
  angvel?: V3;
  /** Extra velocity for some parts by joint name (m/s, world), such as arms flung ahead. */
  push?: Readonly<Record<string, V3>>;
  /**
   * Muscle for the first moments: each named joint is driven toward these angles (degrees, about the creature's own axes
   * at rest; a hinge's angle is `x`) for `seconds`, then let go, so the fall can throw the arms ahead and still land limp.
   */
  reach?: { joints: Readonly<Record<string, Partial<V3>>>; seconds: number; stiffness: number; damping: number };
  /**
   * A guiding hand for the first moments, so a fall ends the way a scene needs and not however it tumbles: the named
   * bodies turn toward lying with the creature's front (+z at rest) along `face` and its up (+y) along `head` (world), at
   * `rate` (rad/s per radian off), for `seconds`; after that they fall as they will.
   */
  steer?: { bodies: readonly string[]; face: V3; head: V3; seconds: number; rate: number };
}

interface Built {
  part: CreatureRagdollPart;
  joint: RigJoint;
  body: BodyHandle;
  /** The bone's rotation at rest, relative to the creature's root frame. */
  rest: THREE.Quaternion;
}

const D2R = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _one = new THREE.Vector3(1, 1, 1);

const v3 = (v: THREE.Vector3): V3 => ({ x: v.x, y: v.y, z: v.z });

/** World position and rotation of an object (its scale left out). */
function worldOf(o: THREE.Object3D, pos: THREE.Vector3, rot: THREE.Quaternion): void {
  o.matrixWorld.decompose(pos, rot, _v2);
}

export class CreatureRagdoll {
  private readonly world: PhysicsWorld;
  private readonly rig: CreatureRig;
  private readonly root: THREE.Object3D;
  private readonly spec: CreatureRagdollSpec;
  private readonly built: Built[] = [];
  private readonly links: JointHandle[] = [];
  private readonly generation: number;
  /** The root body's bone, at rest, from the creature's root, in the root's frame (world scale). */
  private readonly rootOffset = new THREE.Vector3();
  private age = 0;
  private gone = false;
  /** Joints driven by `start.reach` until it ends. */
  private reaching: JointHandle[] = [];
  private reachSeconds = 0;
  /** Bodies turned by `start.steer`, the way it turns them, and until when. */
  private steering: Built[] = [];
  private readonly steerTo = new THREE.Quaternion();
  private steerRate = 0;
  private steerSeconds = 0;

  constructor(world: PhysicsWorld, rig: CreatureRig, root: THREE.Object3D, spec: CreatureRagdollSpec, start: RagdollStart) {
    this.world = world;
    this.rig = rig;
    this.root = root;
    this.spec = spec;
    this.generation = world.generation;
    const engine = world.engine;

    // The shapes, anchors and rest rotations are measured on the rig at rest; the bodies start where the pose is now.
    const saved = rig.joints.map((j) => [j.bone.position.clone(), j.bone.quaternion.clone(), j.bone.scale.clone()] as const);
    for (const j of rig.joints) {
      j.bone.position.copy(j.neutralT);
      j.bone.quaternion.copy(j.neutralQ);
      j.bone.scale.copy(j.neutralS);
    }
    root.updateMatrixWorld(true);
    const rootPos = new THREE.Vector3();
    const rootRot = new THREE.Quaternion();
    worldOf(root, rootPos, rootRot);
    const toRoot = rootRot.clone().invert();
    const at = (name: string): THREE.Vector3 => rig.joint(name).bone.getWorldPosition(new THREE.Vector3());
    const rest = new Map<string, { origin: THREE.Vector3; rot: THREE.Quaternion }>();
    for (const part of spec.parts) {
      const bone = rig.joint(part.joint).bone;
      const origin = new THREE.Vector3();
      const rot = new THREE.Quaternion();
      worldOf(bone, origin, rot);
      rest.set(part.joint, { origin, rot: toRoot.clone().multiply(rot) });
    }
    const local = (p: THREE.Vector3, part: CreatureRagdollPart): THREE.Vector3 => p.clone().sub(rest.get(part.joint)!.origin).applyQuaternion(toRoot);
    const colliders = new Map<string, ColliderDesc[]>();
    for (const part of spec.parts) {
      colliders.set(
        part.joint,
        part.shapes.map((s): ColliderDesc => {
          const base = { density: spec.density, friction: spec.friction, noCollideGroup: spec.group };
          if (s.kind === 'ball') {
            const c = local(at(s.at), part);
            if (s.offset) c.add(new THREE.Vector3(...s.offset));
            return { ...base, shape: { kind: 'ball', radius: s.radius }, offset: v3(c) };
          }
          const a = local(at(s.from ?? part.joint), part);
          const b = local(at(s.to), part);
          const dir = b.clone().sub(a);
          const len = dir.length();
          dir.normalize();
          if (s.extend) b.addScaledVector(dir, s.extend);
          const full = len + (s.extend ?? 0);
          const mid = a.clone().add(b).multiplyScalar(0.5);
          if (s.offset) mid.add(new THREE.Vector3(...s.offset));
          const turn = new THREE.Quaternion().setFromUnitVectors(UP, dir);
          return {
            ...base,
            shape: { kind: 'capsule', halfHeight: Math.max(0.01, full / 2 - s.radius), radius: s.radius },
            offset: v3(mid),
            rotation: { x: turn.x, y: turn.y, z: turn.z, w: turn.w },
          };
        }),
      );
    }
    const first = spec.parts[0]!;
    this.rootOffset.copy(rest.get(first.joint)!.origin).sub(rootPos).applyQuaternion(toRoot);
    // Joints: the child's bone, seen from the parent's body at rest; a hinge's axis turned into the creature's frame.
    const linkDescs = spec.parts.map((part) => {
      if (!part.parent) return null;
      const anchorA = local(rest.get(part.joint)!.origin, spec.parts.find((p) => p.joint === part.parent)!);
      if (part.link?.kind === 'hinge') {
        const lim = rig.def.limits[part.joint];
        if (lim?.kind !== 'hinge') throw new Error(`ragdoll: ${part.joint} has no hinge limit in the rig`);
        const axis = new THREE.Vector3(...lim.axis).normalize().applyQuaternion(rest.get(part.joint)!.rot);
        const range = part.link.range ?? lim.range;
        return { kind: 'revolute' as const, anchorA: v3(anchorA), anchorB: { x: 0, y: 0, z: 0 }, axis: v3(axis), limits: [range[0] * D2R, range[1] * D2R] as [number, number] };
      }
      const l = part.link;
      const r = (a: Range): [number, number] => [a[0] * D2R, a[1] * D2R];
      return {
        kind: 'spherical' as const,
        anchorA: v3(anchorA),
        anchorB: { x: 0, y: 0, z: 0 },
        ...(l ? { limits: { x: r(l.x), y: r(l.y), z: r(l.z) } } : {}),
      };
    });

    // Back to the pose it has now, and the bodies there.
    rig.joints.forEach((j, i) => {
      const [p, q, s] = saved[i]!;
      j.bone.position.copy(p);
      j.bone.quaternion.copy(q);
      j.bone.scale.copy(s);
    });
    root.updateMatrixWorld(true);
    const pos = new THREE.Vector3();
    const rot = new THREE.Quaternion();
    for (const part of spec.parts) {
      const joint = rig.joint(part.joint);
      const r = rest.get(part.joint)!.rot;
      worldOf(joint.bone, pos, rot);
      rot.multiply(_q.copy(r).invert());
      const push = start.push?.[part.joint];
      const body = engine.createBody({
        kind: 'dynamic',
        position: v3(pos),
        rotation: { x: rot.x, y: rot.y, z: rot.z, w: rot.w },
        linvel: push ? { x: start.linvel.x + push.x, y: start.linvel.y + push.y, z: start.linvel.z + push.z } : start.linvel,
        ...(start.angvel ? { angvel: start.angvel } : {}),
        linearDamping: spec.linearDamping,
        angularDamping: spec.angularDamping,
      });
      for (const c of colliders.get(part.joint)!) engine.createCollider(c, body);
      this.built.push({ part, joint, body, rest: r.clone() });
    }
    spec.parts.forEach((part, i) => {
      const d = linkDescs[i];
      if (!d) return;
      const parent = this.built.find((b) => b.part.joint === part.parent)!;
      const handle = engine.createJoint(d, parent.body, this.built[i]!.body);
      this.links.push(handle);
      const aim = start.reach?.joints[part.joint];
      if (aim && start.reach) {
        const angles: Partial<V3> = {};
        for (const k of ['x', 'y', 'z'] as const) if (aim[k] !== undefined) angles[k] = aim[k]! * D2R;
        engine.setMotor(handle, { angles, stiffness: start.reach.stiffness, damping: start.reach.damping });
        this.reaching.push(handle);
      }
    });
    this.reachSeconds = start.reach?.seconds ?? 0;
    if (start.steer) {
      const z = new THREE.Vector3(start.steer.face.x, start.steer.face.y, start.steer.face.z).normalize();
      const y = new THREE.Vector3(start.steer.head.x, start.steer.head.y, start.steer.head.z);
      y.addScaledVector(z, -y.dot(z)).normalize();
      const x = new THREE.Vector3().crossVectors(y, z);
      this.steerTo.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      this.steering = this.built.filter((b) => start.steer!.bodies.includes(b.part.joint));
      this.steerRate = start.steer.rate;
      this.steerSeconds = start.steer.seconds;
    }
  }

  /** Its bodies still exist (a restart or teardown of the physics world drops them). */
  get alive(): boolean {
    return !this.gone && this.world.generation === this.generation;
  }

  /** Every body sleeps, or it has fallen for `maxSeconds`. */
  get settled(): boolean {
    if (!this.alive) return true;
    if (this.age >= this.spec.maxSeconds) return true;
    const engine = this.world.engine;
    return this.built.every((b) => engine.isSleeping(b.body));
  }

  /** The root body's world position (its bone, as the body has it). */
  rootPosition(out = new THREE.Vector3()): THREE.Vector3 {
    if (!this.alive) return out.setFromMatrixPosition(this.root.matrixWorld);
    const p = this.world.engine.transform(this.built[0]!.body).position;
    return out.set(p.x, p.y, p.z);
  }

  /**
   * Put the creature where its bodies are: its root from the root body, each other body's joint as a layer over no pose
   * (so `rig.update` keeps its clamps, twist helpers and springs), then update the rig. Returns false once the bodies are
   * gone (the world was reset or destroyed), leaving the pose as it last was.
   */
  sync(dt: number): boolean {
    if (!this.alive) return false;
    this.age += dt;
    const engine = this.world.engine;
    if (this.reaching.length && this.age >= this.reachSeconds) {
      for (const j of this.reaching) engine.setMotor(j, null);
      this.reaching = [];
    }
    if (this.steering.length) {
      if (this.age >= this.steerSeconds) this.steering = [];
      for (const b of this.steering) {
        const r = engine.transform(b.body).rotation;
        // The turn from where the body is to where it should be, as a spin that closes it at `steerRate`.
        const off = _q.set(r.x, r.y, r.z, r.w).invert().premultiply(this.steerTo);
        if (off.w < 0) off.set(-off.x, -off.y, -off.z, -off.w);
        const angle = 2 * Math.acos(Math.min(1, off.w));
        const sin = Math.sqrt(Math.max(0, 1 - off.w * off.w));
        const k = sin > 1e-6 ? (angle * this.steerRate) / sin : 0;
        engine.setVelocity(b.body, engine.linvel(b.body), { x: off.x * k, y: off.y * k, z: off.z * k });
      }
    }
    const first = engine.transform(this.built[0]!.body);
    const rootRot = _q2.set(first.rotation.x, first.rotation.y, first.rotation.z, first.rotation.w);
    const rootPos = _v.set(first.position.x, first.position.y, first.position.z).sub(_v2.copy(this.rootOffset).applyQuaternion(rootRot));
    _m.compose(rootPos, rootRot, _one);
    const parent = this.root.parent;
    if (parent) _m.premultiply(_m2.copy(parent.matrixWorld).invert());
    _m.decompose(this.root.position, this.root.quaternion, _v2);
    this.root.updateMatrixWorld(true);
    // Parents first: each body's bone turned to where the body is, from its parent bone as it now stands.
    const want = new THREE.Quaternion();
    const parentRot = new THREE.Quaternion();
    for (let i = 1; i < this.built.length; i++) {
      const b = this.built[i]!;
      const t = engine.transform(b.body);
      want.set(t.rotation.x, t.rotation.y, t.rotation.z, t.rotation.w).multiply(b.rest);
      b.joint.bone.parent!.getWorldQuaternion(parentRot);
      const local = parentRot.invert().multiply(want);
      b.joint.bone.quaternion.copy(local);
      b.joint.bone.updateMatrixWorld(true);
      this.rig.setLayer(b.joint.name, _q.copy(b.joint.neutralQ).invert().multiply(local));
    }
    this.rig.update(dt);
    return true;
  }

  /** Free its bodies; the creature keeps the pose it has. */
  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    if (this.world.generation !== this.generation) return;
    const engine = this.world.engine;
    for (const j of this.links) engine.destroyJoint(j);
    for (const b of this.built) engine.destroyBody(b.body);
    this.links.length = 0;
    this.reaching = [];
    this.steering = [];
  }
}
