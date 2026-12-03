import * as THREE from 'three';
import { rayAabb, type Interactions } from '../../../actors/interaction.ts';
import type { Aabb } from '../../../actors/motor.ts';
import type { EventBus } from '../../../core/events.ts';
import type { PropSound } from '../../../data/types/level.ts';
import type { PhysicsProps, PropImpact, PropSource } from '../../../physics/interaction.ts';
import type { Collider, CollisionWorld } from '../../collision.ts';

declare module '../../../core/events.ts' {
  interface EventMap {
    'freight:throwImpact': PropImpact;
  }
}

interface Spool {
  id: string;
  object: THREE.Object3D;
  mass: number;
  material: PropSound;
  half: THREE.Vector3;
  center: THREE.Vector3;
  bounds: THREE.Box3;
  homePos: THREE.Vector3;
  homeQuat: THREE.Quaternion;
}

interface Flight {
  spool: Spool;
  center: THREE.Vector3;
  velocity: THREE.Vector3;
  heard: boolean;
}

/** Sweep the prop's full box, including against thin shelf lips between two simulation steps. */
function sweep(world: CollisionWorld, from: THREE.Vector3, delta: THREE.Vector3, half: THREE.Vector3) {
  const distance = delta.length();
  if (!distance) return null;
  const dir = delta.clone().divideScalar(distance);
  let hit: { distance: number; collider: Collider } | null = null;
  for (const c of world.find(
    Math.min(from.x, from.x + delta.x) - half.x, Math.min(from.z, from.z + delta.z) - half.z,
    Math.max(from.x, from.x + delta.x) + half.x, Math.max(from.z, from.z + delta.z) + half.z,
  )) {
    const entry = rayAabb(from, dir, {
      min: [c.minX - half.x, c.minY - half.y, c.minZ - half.z],
      max: [c.maxX + half.x, c.maxY + half.y, c.maxZ + half.z],
    });
    if (entry !== null && entry <= distance && (!hit || entry < hit.distance)) hit = { distance: entry, collider: c };
  }
  return hit;
}

const UPRIGHT = new THREE.Quaternion();

/** The carried item is the same visible spool that was picked up and is released. */
export class FreightThrows {
  private held: Spool | null = null;
  private readonly spools: Spool[] = [];
  private readonly waitingForImpact = new Set<string>();
  private readonly flights = new Map<string, Flight>();
  private readonly off: Array<() => void> = [];
  private readonly source: PropSource;
  private readonly collision: CollisionWorld;
  private readonly bodies: PhysicsProps | null;
  private readonly events: EventBus;
  private readonly camera: THREE.Camera;
  private blockUntilRelease = false;

  constructor(source: PropSource, collision: CollisionWorld, bodies: PhysicsProps | null, events: EventBus, interactions: Interactions, camera: THREE.Camera) {
    this.source = source;
    this.collision = collision;
    this.bodies = bodies;
    this.events = events;
    this.camera = camera;
    for (const p of source.physicsProps()) {
      if (!p.id.startsWith('freight_throw_') || !p.loose || !p.sound) continue;
      const bounds = new THREE.Box3();
      for (const box of p.localColliders) {
        bounds.expandByPoint(new THREE.Vector3(...box.min));
        bounds.expandByPoint(new THREE.Vector3(...box.max));
      }
      if (bounds.isEmpty()) continue;
      const spool: Spool = { id: p.id, object: p.object, mass: p.mass, material: p.sound,
        half: bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5), center: bounds.getCenter(new THREE.Vector3()), bounds,
        homePos: p.object.position.clone(), homeQuat: p.object.quaternion.clone() };
      this.spools.push(spool);
      this.off.push(interactions.add({
        id: p.id,
        prompt: p.id.includes('_can_') ? 'Pick up canister (LMB to throw)' : 'Pick up spool (LMB to throw)',
        get box(): Aabb {
          spool.object.updateWorldMatrix(true, false);
          const b = bounds.clone().applyMatrix4(spool.object.matrixWorld).expandByScalar(0.14);
          return { min: b.min.toArray(), max: b.max.toArray() };
        },
        enabled: () => !this.held && !this.waitingForImpact.has(p.id) && !this.flights.has(p.id),
        use: () => {
          const delta = spool.center.clone().applyMatrix4(spool.object.matrixWorld).sub(camera.position);
          const target = delta.length();
          if (collision.raycast(camera.position.x, camera.position.y, camera.position.z, delta.x, delta.y, delta.z, target - spool.half.length())) return;
          this.held = spool;
          const origin = this.handPosition(spool);
          this.source.setPropPose(p.id, origin, UPRIGHT);
          bodies?.latch(p.id, origin, UPRIGHT);
        },
      }));
    }
    this.off.push(events.on('level:reset', () => this.reset()), events.on('game:restarted', () => this.reset()));
  }

  get blocksWeapon(): boolean {
    return this.held !== null || this.blockUntilRelease;
  }

  private handPosition(spool: Spool): THREE.Vector3 {
    const reach = new THREE.Vector3(0.24, -0.19, -0.69).applyQuaternion(this.camera.quaternion);
    const hit = sweep(this.collision, this.camera.position, reach, spool.half);
    if (hit) reach.setLength(Math.max(0, hit.distance - 0.008));
    return reach.add(this.camera.position).sub(spool.center);
  }

  update(dt: number, firePressed: boolean, fireDown: boolean): void {
    if (!fireDown) this.blockUntilRelease = false;
    const spool = this.held;
    if (spool) {
      const pos = this.handPosition(spool);
      this.source.setPropPose(spool.id, pos, UPRIGHT);
      if (firePressed) {
        const velocity = this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(13);
        velocity.y += 3;
        if (this.bodies?.release(spool.id, velocity.clone().multiplyScalar(spool.mass), { x: 2, y: 4, z: 1 })) {
          this.waitingForImpact.add(spool.id);
        } else {
          this.flights.set(spool.id, { spool, center: pos.add(spool.center), velocity, heard: false });
        }
        this.held = null;
        this.blockUntilRelease = true;
      } else {
        this.bodies?.drive(spool.id, pos, UPRIGHT);
      }
    }
    for (const f of this.flights.values()) this.advance(f, dt);
  }

  /** Consume only the first audible impact of a player throw. Other props and subsequent bounces use normal foley. */
  impact(hit: PropImpact): boolean {
    if (hit.speed < 0.5 || !this.waitingForImpact.delete(hit.id)) return false;
    this.events.emit('freight:throwImpact', hit);
    return true;
  }

  private advance(f: Flight, dt: number): void {
    const delta = f.velocity.clone().multiplyScalar(dt);
    delta.y -= 4.905 * dt * dt;
    f.velocity.y -= 9.81 * dt;
    const hit = sweep(this.collision, f.center, delta, f.spool.half);
    if (hit) delta.setLength(Math.max(0, hit.distance - 0.001));
    f.center.add(delta);
    this.source.setPropPose(f.spool.id, f.center.clone().sub(f.spool.center), UPRIGHT);
    if (!hit) return;
    if (!f.heard) {
      f.heard = true;
      this.events.emit('freight:throwImpact', { id: f.spool.id, material: f.spool.material,
        x: f.center.x, y: f.center.y, z: f.center.z, speed: f.velocity.length() });
    }
    if (f.center.y >= hit.collider.maxY + f.spool.half.y - 0.002 && f.velocity.y <= 0) {
      this.flights.delete(f.spool.id);
    } else {
      // After hitting the side of a rack, fall at its foot. Keep the first clank as the lure.
      f.velocity.set(0, Math.min(0, f.velocity.y), 0);
    }
  }

  reset(): void {
    this.held = null;
    this.flights.clear();
    this.waitingForImpact.clear();
    this.blockUntilRelease = false;
    for (const s of this.spools) {
      this.source.setPropPose(s.id, s.homePos, s.homeQuat);
    }
  }

  dispose(): void {
    for (const unsubscribe of this.off) unsubscribe();
    this.reset();
  }
}
