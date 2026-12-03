import type * as THREE from 'three';
import type { JointName, Side } from '../actors/skeleton.ts';
import type { P3 } from './nav.ts';

/**
 * What a `mauled` kill asks of its attacker (stalker-motion-and-kills D5): the humanoid `NpcActor` (R08's lab creature)
 * satisfies it unchanged, and `StalkerAttacker` maps it onto a rigged creature's gait and rig.
 *
 * Facing (`heading`, `place`'s yaw, `turnTo`, `moveTo`'s `yaw`) uses the humanoid convention: 0 faces -Z, and a body
 * facing the direction (x, z) has yaw `atan2(-x, -z)`.
 */
export interface KillAttackerBody {
  /** Facing (radians, humanoid convention). */
  readonly heading: number;
  /** Turn the body to a facing at once (a kill route's steering). */
  turnHeading(h: number): void;
  /** World position of one of its kill joints (a creature maps the humanoid names through its kill joint map). */
  jointWorld(name: JointName, out?: THREE.Vector3): THREE.Vector3;
  /** Hold a named pose (the attacker's own pose names). */
  setPose(name: string, blend?: number): void;
  /** Lean into a lunge (0..1), over the current pose. */
  charge: number;
  /** Stepping rate while it moves (1 = as its speed implies). */
  gaitRate: number;
  /** Play a named performance (a creature's sequence); false when it has none by that name. */
  playPerformance(name: string, opts?: { hold?: number; onDone?: () => void }): boolean;
  stopPerformance(): void;
  /** A kill takes the body (its own controller stands aside) and gives it back. */
  beginKill(): void;
  endKill(): void;
  readonly alive: boolean;
  /** A point along one of its blades (the blade creature); a body with none answers with that hand. */
  bladePoint(side: Side, fraction: number, out?: THREE.Vector3): THREE.Vector3;
}

export interface KillMoveOptions {
  speed?: number;
  /** Facing on arrival (humanoid convention). */
  yaw?: number;
  instant?: boolean;
  /** Points to pass through, ending at the destination. */
  track?: P3[];
  curve?: P3[];
  pose?: string;
  face?: () => P3 | null;
  accel?: number;
  turnRate?: number;
  targetClear?: number;
}

export interface KillAttacker {
  /** Its root on the floor (live: read it again each frame). */
  readonly position: THREE.Vector3;
  /** Still on its way somewhere (a `moveTo` under way). */
  readonly busy: boolean;
  readonly body: KillAttackerBody;
  /** Put it somewhere at once: only a skipped or restored kill does this. */
  place(at: P3, yaw?: number): void;
  /** Walk (or run) there; resolves on arrival, or when stopped. */
  moveTo(at: P3, opts?: KillMoveOptions): Promise<void>;
  stopMove(): void;
  /** Hold a facing while it stands (null: free again). */
  turnTo(yaw: number | null, rate?: number | null): void;
  /** Turn its head to a point read every frame (null: straight ahead). */
  lookAt(get: (() => THREE.Vector3 | null) | null): void;
  /** Keep near a moving point (null: stop following). */
  followTarget(get: (() => THREE.Vector3 | null) | null, distance?: number): void;
  /**
   * Snap its head to a point, fast (an `orient` notice, D4, D7); the head holds there until `lookAt` changes it. A body
   * without one turns its head there with `lookAt`.
   */
  snap?(at: THREE.Vector3): void;
  /**
   * While its hand grips her, the part it holds, every frame (null: let go). A body that has it brings its gripping hand
   * onto that part (a creature's claw pressing her to the floor); the humanoid's hand stays in its pose.
   */
  reach?(hand: 'hand_L' | 'hand_R', at: THREE.Vector3 | null): void;
  /**
   * False while its hand is still on its way to the part a new grip holds (a creature lunging onto her): until then the
   * grip does not draw her in, so the claw comes to her rather than her body sliding to the claw. Absent: always ready.
   */
  gripReady?(hand: 'hand_L' | 'hand_R'): boolean;
}
