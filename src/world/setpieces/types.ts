import type * as THREE from 'three';
import type { PreparedBodyModel } from '../../actors/bodyModel.ts';
import type { ColliderQuery } from '../../actors/motor.ts';
import type { KillAttacker } from '../../ai/killAttacker.ts';
import type { Navigator, P3 } from '../../ai/nav.ts';
import type { EventBus } from '../../core/events.ts';
import type { LightPattern } from '../../render/lights.ts';
import type { Materials } from '../../render/materials.ts';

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
  /** Named anchor lookup (optional for minimal test handles). */
  anchor?(id: string): { pos: THREE.Vector3; yaw: number } | null;
  /** Live room navigation graph (optional for minimal test handles). */
  navGraph?(): Navigator;
  /** Authoritative room collision world for creature anti-clipping (optional for minimal test handles). */
  readonly colliders?: ColliderQuery;
  /** Move a dynamic named prop and its colliders (optional for minimal test handles). */
  setPropTransform?(id: string, pos: P3, yaw: number): boolean;
  /** Switch one named light (`Level.setLight`): pattern, tint and auxiliary power (optional for minimal test handles). */
  setLight?(id: string, pattern: LightPattern, tint?: string, power?: number): boolean;
  /** Asset base URL (defaults to `/`). */
  readonly baseUrl?: string;
}

/** A set piece wired into one built level. */
export interface SetPieceInstance {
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
