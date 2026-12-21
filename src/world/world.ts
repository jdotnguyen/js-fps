import type { ColliderSurface } from './collision.ts';
import type * as THREE from 'three';
import type { Interactions } from '../actors/interaction.ts';
import type { PlayerWorld } from '../actors/player.ts';
import type { LightController } from '../render/lights.ts';
import type { Navigator } from '../ai/nav.ts';

/**
 * What a game session needs from a playable space. Implemented by the hand-built demo
 * room (world/demoRoom.ts) and by data-driven kit levels (world/level.ts, ADR-0003).
 */

export interface WorldCheckpoint {
  id: string;
  label: string;
  /** True once the player's feet are inside the checkpoint area. */
  reached(feet: THREE.Vector3): boolean;
}

export interface World {
  id: string;
  group: THREE.Group;
  lights: LightController;
  /** Eye position and yaw for a new game. */
  spawn: { position: THREE.Vector3; yaw: number };
  /** Fly-camera clamp, if any. */
  bounds: THREE.Box3 | null;
  /** Colliders and footstep surfaces for the player motor (ADR-0004). */
  playerWorld: PlayerWorld;
  checkpoints: WorldCheckpoint[];
  /**
   * Eye position and yaw where an authored checkpoint (scripted ones included) puts the player, for a save taken when
   * code reaches it (`checkpoint:reached`); null for an unknown id. Worlds without authored checkpoints omit it.
   */
  checkpointSpot?(id: string): { position: THREE.Vector3; yaw: number } | null;
  /** Location label for saves before any checkpoint. */
  defaultLocation: string;
  /** Shared AI navigation (ADR-0007), built on first use. */
  navGraph(): Navigator;
  /** Register this world's doors, consoles and other usables. Returns an unregister. */
  registerInteractions(interactions: Interactions): () => void;
  /** New game: put doors, light patterns, trigger latches and pickups back as authored (data levels only). */
  resetToData?(): void;
  /** Title-screen camera move. */
  attract(t: number, camera: THREE.PerspectiveCamera): void;
  /** During visual warmup behind a transition, leave gameplay triggers and set pieces untouched. */
  update(t: number, dt: number, cameraPosition: THREE.Vector3, reducedFlashing: boolean, camera?: THREE.Camera, visualOnly?: boolean): void;
  /** Footstep surface at a body's feet, including standing water (standing-water spec). Worlds without water omit it. */
  surfaceAt?(x: number, y: number, z: number): ColliderSurface | null;
  /** Resize this world's light pools for a quality tier (render-lighting spec). Worlds without pools omit it. */
  setLightBudget?(budget: LightBudget): void;
  /** Draw this frame's shadow-atlas tiles (High), after `update` and before the main render. Worlds without one omit it. */
  renderShadows?(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void;
  /** Release geometries, materials, light pools, navmesh, and event listeners (session teardown). */
  dispose?(): void;
}

/** Light pool sizes a quality tier gives each world (render-lighting spec, RENDER_TIERS). */
export interface LightBudget {
  fillLights: number;
  shadowLights: number;
  shadowMapSize: number;
  /** Shadow spots that can project a light pattern (shadow-rich-rooms D7). Default 0. */
  cookieSpots?: number;
  /** Shadow atlas tile edge in texels, or 0 / omitted for no atlas (High: every opted-in visible light casts shadows). */
  shadowAtlasTile?: number;
  /** Size the fill pool to the level's peak demand, never below `fillLights` nor above `fillLightsMax` (High). */
  fillToPeak?: boolean;
  /** Most fill lights the GPU allows (fragment uniforms). */
  fillLightsMax?: number;
}

/** The light budget a fitted quality tier gives a world. */
export function lightBudgetOf(t: {
  fillLights: number;
  fillToPeak: boolean;
  fillLightsMax: number;
  shadowLights: number;
  shadowMapSize: number;
  cookieSpots: number;
  shadowAtlasTile: number;
}): LightBudget {
  return {
    fillLights: t.fillLights,
    shadowLights: t.shadowLights,
    shadowMapSize: t.shadowMapSize,
    cookieSpots: t.cookieSpots,
    shadowAtlasTile: t.shadowAtlasTile,
    fillToPeak: t.fillToPeak,
    fillLightsMax: t.fillLightsMax,
  };
}
