import type * as THREE from 'three';
import type { PreparedBodyModel } from '../../actors/bodyModel.ts';
import type { DebrisBackend } from '../../actors/debrisBackend.ts';
import type { CreatureRig } from '../../actors/creature/rig.ts';
import type { ColliderQuery } from '../../actors/motor.ts';
import type { KillAttacker } from '../../ai/killAttacker.ts';
import type { Navigator, P3 } from '../../ai/nav.ts';
import type { EventBus } from '../../core/events.ts';
import type { AmbientPreset } from '../../data/types/level.ts';
import type { LightPattern } from '../../render/lights.ts';
import type { Materials } from '../../render/materials.ts';
import type { CreatureRagdollSpec, RagdollStart } from '../../physics/creatureRagdoll.ts';

/** Narrow read-only view of loaded body models for set pieces that reuse creature limbs. */
export interface SetPieceBodyModels {
  get(id: string): PreparedBodyModel | undefined;
}

/**
 * What a set piece may reach in a built level (content-layout spec, design D7). Kept narrow: it grows when a piece
 * needs more, so `Level` never learns a scene's room, glass or prop names.
 */
export interface SetPieceLevel {
  /** The level's id (`research_wing`). */
  readonly id: string;
  readonly materials: Materials;
  readonly events: EventBus;
  /** A room's built group, its static meshes already merged. Null when the level has no such room. */
  roomGroup(id: string): THREE.Group | null;
  /**
   * The level's own group, which play never hides (a room's group is hidden out of view): for a set piece's real lights,
   * which must stay in the scene so its light count never changes (render-lighting).
   */
  stageGroup?(): THREE.Group;
  /** Named anchor lookup (optional for minimal test handles). */
  anchor?(id: string): { pos: THREE.Vector3; yaw: number } | null;
  /** Live room navigation graph (optional for minimal test handles). */
  navGraph?(): Navigator;
  /** Authoritative room collision world for creature anti-clipping (optional for minimal test handles). */
  readonly colliders?: ColliderQuery;
  /** Move a dynamic named prop and its colliders (optional for minimal test handles). */
  setPropTransform?(id: string, pos: P3, yaw: number): boolean;
  /** Return the members of an authored aftermath group to their starting transforms on restart. */
  resetPropGroup?(group: string): void;
  /** Switch one named light (`Level.setLight`): pattern, tint and auxiliary power (optional for minimal test handles). */
  setLight?(id: string, pattern: LightPattern, tint?: string, power?: number): boolean;
  /** Change a room's standing-water level smoothly over `seconds` (optional for minimal test handles). */
  setWaterLevel?(room: string, level: number, seconds?: number): boolean;
  /**
   * Fade a room's volumetric fog density scale (`Level.setFogVolume`) over `seconds`, at once when 0. False when the room
   * has no fog volume (optional for minimal test handles).
   */
  setFogVolume?(room: string, scale: number, seconds?: number): boolean;
  /**
   * Override a room's `FogExp2` (`Level.setRoomFog`): ease to `density` (null: the authored value) and, when given, to
   * `color` (null: the authored colour) over `seconds`. Every tier draws it; a level reset restores the authored fog
   * (optional for minimal test handles).
   */
  setRoomFog?(room: string, density: number | null, seconds?: number, color?: string | null): boolean;
  /**
   * Light a room by another ambient preset (`Level.setAmbient`), eased as on a change of room; null puts back the room's
   * authored one, as a level reset does (optional for minimal test handles).
   */
  setAmbient?(room: string, preset: AmbientPreset | null): boolean;
  /** Stamp a ripple disturbance on a room's standing water (optional for minimal test handles). */
  disturbWater?(room: string, x: number, z: number, radius: number, strength: number): void;
  /**
   * Is a body (a sphere about `centre`, `radius` m) seen by the player: on his screen, in his line of sight and lit by a
   * light or his flashlight (ep02-freight-followups D9)? False before the first frame (optional for minimal test handles).
   */
  seen?(centre: P3, radius: number): boolean;
  /** Is a body (a sphere about `centre`) anywhere in the camera's view, lit or not, walls ignored (optional for minimal test handles)? */
  onScreen?(centre: P3, radius: number): boolean;
  /** How lit a point is by the level's live lights and the flashlight, 0 in the dark (optional for minimal test handles). */
  lightAt?(p: P3): number;
  /** Close, open or lock one door (`Level.setDoor`), as a script does (optional for minimal test handles). */
  setDoor?(id: string, state: 'open' | 'closed' | 'locked'): boolean;
  /** Asset base URL (defaults to `/`). */
  readonly baseUrl?: string;
}

/**
 * The physics a set piece may use once the engine has loaded with physical interaction on (stalker-weight-and-clearance
 * D7). Never given with it off, so a piece plays the same without it, throwing nothing.
 */
export interface SetPiecePhysics {
  /** A kinematic capsule `radius` m wide and `height` m tall that shoves props and is never pushed back. */
  bodyPusher(radius: number, height: number): SetPiecePusher;
  /** `PhysicsProps.knock`: knock the loose props within `reach` m of `from`, each once per `done` set. */
  knock(from: P3, travel: P3, reach: number, strength: number, done: Set<string>, style?: 'walk' | 'swing'): void;
}

/** A body pusher a set piece owns: follow the feet each step (a new height for a crouch), destroy when done. */
export interface SetPiecePusher {
  update(feet: P3, height?: number): void;
  destroy(): void;
}

/**
 * The people a set piece may watch once the session has built them (ep03-conservatory-overhaul D10: the Conservatory
 * keeps Giles near its Stalker). Read-only; a piece moves people only through events the session answers.
 */
/**
 * Enemies a set piece runs itself (ep04-priya-arm-fight D4: Priya in her arm fight). Answered by the session's enemy
 * director, so the enemy is an ordinary one: shot, struck and drawn like any other.
 */
export interface SetPieceEnemies {
  /** Spawn one enemy of `variant` standing at `at`, facing `yaw` (radians), not yet hunting. Null for an unknown variant. */
  spawn(variant: string, at: P3, yaw: number, opts?: Parameters<import('../../ai/enemyDirector.ts').EnemyDirector['spawn']>[3]): SetPieceEnemy | null;
}

/** One enemy a set piece spawned. */
export interface SetPieceEnemy {
  readonly body?: import('../../actors/humanoid.ts').Humanoid;
  readonly id: string;
  readonly alive: boolean;
  feet(): P3;
  head(): P3;
  /** Winding up or striking. */
  attacking(): boolean;
  /** Along the navmesh to `goal` at `speed` m/s, then turn to `face`, without hunting (`Enemy.setErrand`); null ends it. */
  errand(goal: P3 | null, speed?: number, face?: P3): void;
  /** Hunt the player now, rushing in at `charge` m/s first. */
  hunt(charge?: number): void;
  /** Take it out of the scene. */
  remove(): void;
}

export interface SetPieceActors {
  /** The motor position, unaffected by eye height, head bob or a scripted camera. */
  playerFeet?(): Readonly<P3>;
  /** The player's current eye height, including crouch, independent of camera effects. */
  playerEye?(out: THREE.Vector3): THREE.Vector3;
  /** Where a named NPC or squadmate (`giles`) stands, or null when there is none. */
  feet(id: string): P3 | null;
  /** Current pose of a visible actor, for dressing that depends on contact. */
  pose?(id: string): string | null;
}

/**
 * Ragdolls a set piece may make, once the physics world has loaded with the `ragdoll` switch on
 * (ep03-conservatory-blackout D18). Without them a set piece poses its bodies itself.
 */
export interface SetPieceRagdolls {
  /** A ragdoll of a creature's rig and root, falling from the pose it has now (see `CreatureRagdoll`). */
  creature(rig: CreatureRig, root: THREE.Object3D, spec: CreatureRagdollSpec, start: RagdollStart): SetPieceRagdoll;
}

/** A ragdoll a set piece owns: sync it each frame until it has settled, then dispose of it (the pose stays). */
export interface SetPieceRagdoll {
  /** Put the body where the ragdoll is; false once its bodies are gone (the physics world was reset or destroyed). */
  sync(dt: number): boolean;
  /** It lies still, or has fallen for as long as it may. */
  readonly settled: boolean;
  /** Where its root body is now (world). */
  rootPosition(out?: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

/** A set piece wired into one built level. */
export interface SetPieceInstance {
  /** Independent of prop interaction. The piece owns and releases its fragments. */
  setDebris?(backend: DebrisBackend | null): void;
  /** The physics world is ready (or gone: null); see `SetPiecePhysics`. */
  setPhysics?(physics: SetPiecePhysics | null): void;
  /** Ragdolls are available (or gone: null); see `SetPieceRagdolls`. */
  setRagdolls?(ragdolls: SetPieceRagdolls | null): void;
  /** The session's people are built (or gone: null); see `SetPieceActors`. */
  setActors?(actors: SetPieceActors | null): void;
  /** The session's enemy director is ready (or gone: null); see `SetPieceEnemies`. */
  setEnemies?(enemies: SetPieceEnemies | null): void;
  /** Called once imported body models finish loading, so set pieces can swap in real creature geometry. */
  setBodyModels?(models: SetPieceBodyModels): void;
  /** Creature bodies this piece lends the kill system as attackers (`NpcDirector.registerAttacker`), by kill id. */
  killAttackers?(): ReadonlyArray<{ id: string; get(): KillAttacker | null }>;
  /** Per-frame update with simulation `dt` (seconds) and optional live player foot position. */
  update?(dt: number, playerFeet?: Readonly<P3>): void;
  /** New game (`level:reset`): back to the authored state. */
  reset?(): void;
  /** The level is torn down: drop listeners and references. */
  dispose(): void;
}

/** Behaviour that belongs to one scene of a level, plugged in through `setpieces/index.ts`. */
export interface SetPiece {
  /** Stable name, for errors and tests. */
  readonly id: string;
  /** Called once after every room is built and merged. Null when the level lacks what the piece needs. */
  attach(level: SetPieceLevel): SetPieceInstance | null;
}
