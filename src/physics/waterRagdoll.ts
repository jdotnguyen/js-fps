import * as THREE from 'three';
import type { Humanoid } from '../actors/humanoid.ts';
import type { WaterBody } from '../world/water.ts';
import { applyWaterForces } from '../world/waterMotion.ts';
import type { V3 } from './engine.ts';
import { TrialRagdoll } from './trialRagdoll.ts';
import type { PhysicsWorld } from './world.ts';

export type WaterCurrent = (p: V3, time: number, out: THREE.Vector3) => void;

/** Free, unpowered ragdoll. The cast rig uses the shared humanoid axes, even
 * for imported skins. Only the 14 simulated bones receive physics transforms. */
export class WaterRagdoll {
  private readonly doll: TrialRagdoll;
  private readonly world: PhysicsWorld;
  private readonly generation: number;
  private readonly idle;
  private readonly offsets;
  private readonly flow = new THREE.Vector3();
  private readonly wake = new THREE.Vector3();
  private readonly linear = new THREE.Vector3();
  private readonly angular = new THREE.Vector3();
  private disposed = false;

  constructor(world: PhysicsWorld, actor: Humanoid, velocity: V3, group: number) {
    this.world = world;
    this.generation = world.generation;
    actor.group.updateMatrixWorld(true);
    this.doll = new TrialRagdoll(world.engine, actor.bones, { group, velocity });
    const b = actor.bones;
    this.offsets = this.doll.bodies.map(({ part }) => {
      const bone = b[part.bone];
      return { bone, position: bone.position.clone(), rotation: bone.quaternion.clone() };
    });
    this.idle = [b.neck, b.jaw, b.shoulder_L, b.shoulder_R, b.hand_L, b.hand_R]
      .map(bone => ({ bone, rotation: bone.quaternion.clone() }));
  }

  get valid() {
    return !this.disposed && this.generation === this.world.generation && !this.world.resetting;
  }

  beforeStep(water: WaterBody, current: WaterCurrent, time: number, dt: number) {
    if (!this.valid) return;
    const e = this.world.engine;
    for (const { part, handle } of this.doll.bodies) {
      const p = e.transform(handle).position;
      if (!water.contains(p.x, p.z)) continue;
      const depth = water.level - p.y;
      const torso = part.bone === 'chest' || part.bone === 'spine';
      const radius = torso ? 0.13 : 0.08;
      if (depth <= -radius) continue;
      // Air in the chest and clothing lifts the trunk. Shoes and head
      // settle lower. Damping is relative to local flow, including on limbs.
      const ratio = torso ? 1.035 : part.bone === 'head' || part.bone.startsWith('foot') ? 0.96 : 0.984;
      current(p, time, this.flow);
      this.flow.add(water.flowAt(p.x, p.z, this.wake));
      this.linear.copy(e.linvel(handle));
      applyWaterForces(this.linear, this.flow, depth, dt, radius, ratio, torso ? 3.1 : 4.3);
      this.angular.copy(e.angvel(handle)).multiplyScalar(Math.exp(-2.3 * dt));
      e.setVelocity(handle, this.linear, this.angular);
    }
  }

  writeBones() {
    if (!this.valid) return;
    for (const { bone, rotation } of this.idle) bone.quaternion.copy(rotation);
    this.doll.writeBones();
  }

  dispose() {
    if (this.disposed) return;
    // Unloaded rooms can reuse the same sleeping actor on re-entry.
    for (const { bone, position, rotation } of this.offsets) {
      bone.position.copy(position);
      bone.quaternion.copy(rotation);
    }
    if (this.valid) this.doll.destroy();
    this.disposed = true;
  }
}
