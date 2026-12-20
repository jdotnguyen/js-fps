import * as THREE from 'three';
import { ShepherdLeg } from './shepherdLeg.ts';

/** Legs 0-2 run front to back on the right (+X), 3-5 on the left, as `buildDiver` names them. */
const SIDE = [1, 1, 1, -1, -1, -1] as const;
const ROW = [0, 1, 2, 0, 1, 2] as const;
/** Alternating tripods: right front, right rear and left middle step together. */
const TRIPOD = [0, 0.5, 0, 0.5, 0, 0.5] as const;
const DUTY = 0.62;
const STRIDE = 0.476;
const NECK = new THREE.Vector3(0, 1.0, 0.72);
const REACH_GOAL = new THREE.Vector3(0.91, -1.05, 0.57);
const REACH_WRIST = new THREE.Vector3(0.92, -0.41, 0.36);
const REACH_POLE = new THREE.Vector3(0.88, -0.58, -0.57);
const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;

/** Zero at the centre of each fan's power stroke, repeating every 2π. */
export function paddlePhase(phase: number, leg: number): number {
  return phase - 0.75 * ROW[leg]! + 0.23 * SIDE[leg]!;
}

/**
 * Poses the Shepherd built by `buildDiver`: six legs, a hood on a neck pivot, blue veins that
 * pulse, and skin that reads wet out of the water. Each pose sets targets; `apply` eases to them.
 */
export class ShepherdRig {
  readonly root: THREE.Object3D;
  readonly neck = new THREE.Group();
  private readonly legs: ShepherdLeg[];
  private readonly look = { yaw: 0, pitch: 0, roll: 0 };
  private readonly flow: THREE.Vector4;
  private readonly vessels = new Set<{ value: number }>();
  private readonly skins = new Map<THREE.MeshStandardMaterial, number>();
  private gait = 0.105;
  private onFloor = false;
  private rollCompensation = 0;
  private kick = 0;

  constructor(root: THREE.Object3D) {
    this.root = root;
    const fringe = root.getObjectByName('fringe') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    this.flow = fringe.material.userData.flow;
    const hood = root.getObjectByName('hood');
    this.neck.name = 'neck';
    this.neck.position.copy(NECK);
    root.add(this.neck);
    if (hood) {
      this.neck.add(hood);
      hood.position.copy(NECK).negate();
    }
    this.legs = SIDE.map((_, i) => new ShepherdLeg(root.getObjectByName('leg' + i)!));
    root.traverse(child => {
      if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.MeshStandardMaterial)) return;
      const m = child.material;
      if (m.userData.pulse) this.vessels.add(m.userData.pulse);
      if (!this.skins.has(m)) this.skins.set(m, m.roughness);
    });
  }

  /** Extend the open fan sideways as part of a swimming stroke. */
  brush(weight: number): void {
    const leg = this.legs[0]!;
    leg.goal.lerp(REACH_GOAL, weight);
    leg.wrist.lerp(REACH_WRIST, weight);
    leg.pole.lerp(REACH_POLE, weight);
    leg.spread *= 1 - weight;
    leg.curl *= 1 - weight;
  }

  /** A wave travels down the three pairs. The fans cup on the power stroke,
   * then turn edge-on and recover close to the belly. The inside legs shorten
   * their stroke on a bank. The hind pair streams aft during the climb. */
  paddle(phase: number, effort: number, bank: number, climb: number): void {
    this.onFloor = false;
    this.rollCompensation = 0;
    this.legs.forEach((leg, i) => {
      const row = ROW[i]!, side = SIDE[i]!;
      const cycle = paddlePhase(phase, i);
      const power = Math.cos(cycle);
      const stroke = (0.32 + 0.68 * effort) * (1 + side * bank);
      const sweep = stroke * Math.sin(cycle);
      const open = (0.5 + 0.5 * power) * stroke;
      const reach = row === 0 ? 0.67 : row === 1 ? -0.1 : -0.9;
      const aft = reach - 0.42 * sweep - (0.12 + 0.06 * row) * climb;
      leg.goal.set(side * (0.36 + 0.22 * open), -0.67 + 0.07 * row - 0.38 * open, aft);
      leg.pole.set(side, -0.15 + 0.3 * power, -0.28 - 0.16 * row);
      leg.wrist.set(side * 0.32, -0.62 - 0.3 * power, aft - 0.18 * sweep);
      leg.spread = side * ((row - 1) * 0.69 + 0.32 * sweep);
      leg.curl = (1 - row) * 0.26 + 0.68 * power - 0.24 * sweep;
    });
  }

  /** Keep toes fixed in the flooded passage while the shoulders rise and turn.
   * The scripted walk travels along world +X, independent of the animal's yaw. */
  walk(metres: number): number[] {
    this.gait += metres / STRIDE;
    const down: number[] = [];
    this.legs.forEach((leg, i) => {
      const side = SIDE[i]!, row = ROW[i]!;
      const p = (this.gait + TRIPOD[i]!) % 1;
      const planted = p < DUTY;
      const swing = Math.max(0, (p - DUTY) / (1 - DUTY));
      const lift = planted ? 0 : Math.sin(Math.PI * swing) ** 2;
      if (!this.onFloor || !leg.planted || !planted) {
        const offset = STRIDE * (DUTY / 2 - p + THREE.MathUtils.smoothstep(swing, 0, 1));
        leg.pin.set(side * (row === 1 ? 1.01 : 0.58), 0, (1 - row) * 0.58).add(leg.hip.position);
        this.root.localToWorld(leg.pin);
        leg.pin.x += offset;
      }
      if (this.onFloor && planted && !leg.planted) down.push(i);
      leg.planted = planted;
      leg.pin.y = 0.084 + 0.195 * lift;
      leg.hip.worldToLocal(leg.goal.copy(leg.pin));
      leg.pole.set(side, 1.3, (row - 1) * 0.39);
      leg.wrist.set(side * 0.25, -1, (1 - row) * 0.43);
      leg.spread = 0;
      leg.curl = -0.42 * lift;
    });
    this.onFloor = true;
    this.rollCompensation = 0;
    for (const leg of this.legs) leg.solve(1);
    return down;
  }

  /** Rear legs grip the rim as the front pair unfold towards B-47. */
  hang(t: number, reach: number): void {
    this.onFloor = false;
    this.rollCompensation = 0;
    this.legs.forEach((leg, i) => {
      const row = ROW[i]!, side = SIDE[i]!;
      const wave = Math.sin(t * 1.6 + i * 1.1);
      leg.goal.set(side * (0.42 + 0.07 * wave), -0.34 - row * 0.09,
        row === 2 ? -1.15 : row === 1 ? -0.37 : 0.71 + 0.42 * reach + 0.08 * wave);
      leg.pole.set(side, 0.8, 0);
      leg.wrist.set(-side * 0.5, -0.6, 1 - row);
      leg.spread = side * (row - 1) * 0.25;
      leg.curl = 0.3 * wave;
    });
  }

  collapse(k: number): void {
    this.onFloor = false;
    this.rollCompensation = -this.root.rotation.z;
    this.legs.forEach((leg, i) => {
      const side = SIDE[i]!, row = ROW[i]!;
      // As the trunk rolls, the two sides need different hip-to-floor distances.
      leg.goal.set(side * (0.78 + 0.46 * k), 0, (1 - row) * (0.58 + k * 0.22));
      leg.hip.localToWorld(leg.goal);
      leg.goal.y = 0.084;
      leg.hip.worldToLocal(leg.goal);
      leg.pole.set(side, 1.2 - 1.06 * k, 0.75 * k);
      leg.wrist.set(side * k, -1 + 0.67 * k, (1 - row) * 0.46);
      leg.spread = 0;
      leg.curl = 0;
    });
  }

  /** Where the neck should turn, in the animal's own frame (rad). */
  attend(yaw: number, pitch: number, roll = 0): void {
    this.look.yaw = clamp(yaw, -0.8, 0.8);
    this.look.pitch = clamp(pitch, this.onFloor ? -0.2 : -0.13, 0.48);
    this.look.roll = clamp(roll, -0.35, 0.35);
  }

  /** Turn the neck toward a world point, weighted. */
  attendTo(point: THREE.Vector3, weight: number, roll = 0): void {
    const p = this.root.worldToLocal(point.clone()).sub(NECK);
    const yaw = Math.atan2(p.x, Math.max(0.2, p.z));
    const pitch = Math.atan2(-p.y, Math.hypot(p.x, p.z));
    this.attend(yaw * weight, pitch * weight + (this.onFloor ? 0.11 : 0), roll);
  }

  /** A sharp nod of the hood: its click. */
  click(strength = 1): void {
    this.kick = 0.16 * strength;
  }

  /** Ground contacts are already solved in walk. Ease free limbs and the neck. */
  apply(dt: number, rate = 10): void {
    const k = rate === Infinity ? 1 : 1 - Math.exp(-rate * dt);
    for (const leg of this.legs) {
      if (!this.onFloor) leg.solve(k);
      // Keep the toe fans level with the floor through the sideways roll.
      leg.fan.rotation.z = this.rollCompensation;
    }
    this.kick = damp(this.kick, 0, 14, dt);
    if (rate === Infinity) {
      this.neck.rotation.set(this.look.pitch + this.kick, this.look.yaw, this.look.roll);
      return;
    }
    this.neck.rotation.y += (this.look.yaw - this.neck.rotation.y) * Math.min(1, k * 0.5);
    this.neck.rotation.x += (this.look.pitch + this.kick - this.neck.rotation.x) * Math.min(1, k * (this.kick > 0.01 ? 2 : 0.5));
    this.neck.rotation.z += (this.look.roll - this.neck.rotation.z) * Math.min(1, k * 0.4);
  }

  /** Blue veins breathe; `level` 1 is their built glow. */
  pulse(t: number, level: number): void {
    const glow = level * (0.78 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.7)));
    for (const uniform of this.vessels) uniform.value = glow;
    this.flow.x = t;
  }

  /** 0 in water, 1 streaming wet in air. Velocity is in body axes, m/s. */
  wet(w: number, forward = 0, lateral = 0): void {
    this.flow.y = 1 - w;
    this.flow.z = clamp(forward, -1, 2);
    this.flow.w = clamp(lateral, -1, 1);
    for (const [m, rough] of this.skins) m.roughness = rough + (0.213 - rough) * w;
  }

  /** Water beads on the lower rim of the bill and under each moving knee. */
  drip(i: number, out: THREE.Vector3): THREE.Vector3 {
    if (i === 6) return this.neck.localToWorld(out.set(0, -0.36, 0.8));
    return this.legs[i]!.kneePosition(out);
  }

  /** A toe's world position. */
  toe(i: number, out: THREE.Vector3): THREE.Vector3 {
    return this.legs[i]!.fan.localToWorld(out.set(0, -0.084, 0));
  }

  /** Back to the built pose, its veins and skin as they were. */
  rest(): void {
    this.gait = 0.105;
    this.paddle(0, 0, 0, 0);
    this.look.yaw = this.look.pitch = this.look.roll = 0;
    this.kick = 0;
    this.apply(0, Infinity);
    this.pulse(0, 1);
    this.wet(0);
  }
}
