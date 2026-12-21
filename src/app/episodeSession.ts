/**
 * The contract between the play session and an episode's session modules (episode-session-contract D1 to D4).
 *
 * A module is a static entry, imported by its episode's world file (`src/world/episodes/epNN.ts`, `sessionModules`),
 * and a body loaded only when the entry applies to the level. The body is wired once with the session's services and
 * returns the hooks the session calls at fixed points. The session never names a module: it runs every one that
 * applies, in registration order (`episodeSessionRunner.ts`).
 */
import type * as THREE from 'three';
import type { AudioEngine } from '../audio/engine.ts';
import type { AmbienceDirector } from '../audio/ambience.ts';
import type { Interactions } from '../actors/interaction.ts';
import type { Player } from '../actors/player.ts';
import type { EventBus } from '../core/events.ts';
import type { Input } from '../core/input.ts';
import type { SettingsStore } from '../core/settings.ts';
import type { DialogueLibrary } from '../dialogue/library.ts';
import type { WebAudioVoicePlayer } from '../dialogue/voicePlayer.ts';
import type { Game } from '../game/game.ts';
import type { PhysicsProps, PropImpact } from '../physics/interaction.ts';
import type { Flashlight } from '../render/flashlight.ts';
import type { PlayerHud } from '../ui/hud/playerHud.ts';
import type { Toasts } from '../ui/toast.ts';
import type { CollisionWorld } from '../world/collision.ts';
import type { Level } from '../world/level.ts';
import type { AudioSampleStreamer } from './audioSampleStreamer.ts';
import type { LaunchPlan } from './launch.ts';

/** What `applies` may read of the level: its authored data, before anything is wired. */
export type SessionLevel = Pick<Level, 'source'>;

/**
 * A debug jump a module owns (`?jump=<key>` under `?debug`, scene-jumps). The session applies it once play starts, in
 * this order: the table's `clearFlags` and `takeItems`, `despawn`, `flags`, `before`, `items`, `objectives`, `doors`,
 * the landing at `anchor`, `scenes`, then `emit`.
 */
export interface SessionJump {
  /** The anchor the player lands at, or null when one of `scenes` places him itself. */
  readonly anchor: string | null;
  /** Story flags set on top of the opening counted as played. */
  readonly flags: Readonly<Record<string, boolean | string | number>>;
  /** A checkpoint landing instead of a named anchor. */
  readonly checkpoint?: string;
  readonly fallbackAnchor?: string;
  readonly scene?: { seq: string; at: string };
  entryScenes?(search: string): readonly string[];
  /** Characters sent away, when present (they started with the level and do not belong where the jump lands). */
  readonly despawn?: readonly string[];
  /** Sequences started before the landing (a scene that puts a room as it was). */
  readonly before?: readonly string[];
  /** Items given. */
  readonly items?: readonly string[];
  /** Objectives set active. */
  readonly objectives?: readonly string[];
  /** Doors opened. */
  readonly doors?: readonly string[];
  /** Sequences started after the landing, in order. */
  readonly scenes?: readonly string[];
  /** Events emitted last, with an empty payload, for a set piece to put itself as the flags have it. */
  readonly emit?: readonly string[];
  /** Sequences the entry audio plan counts as running on arrival that the session does not start (an `emit` starts them). */
  readonly audioScenes?: readonly string[];
}

/** A module's debug jumps, read before anything is wired (the start room, the entry audio plan). */
export interface SessionJumpTable {
  readonly delayMs?: number;
  readonly initialFlags?: SessionJump['flags'];
  readonly snapPacers?: boolean;
  /** Flags every jump of the table deletes first (story flags, `obj:`, `read:`, `gave:` and `held:` ones included). */
  readonly clearFlags: readonly string[];
  /** Items every jump of the table takes away first. */
  readonly takeItems: readonly string[];
  readonly jumps: Readonly<Record<string, SessionJump>>;
}

/** Inputs available before the cast, audio and gameplay systems are created. */
export interface SessionStart {
  readonly levelId: string;
  readonly launch: LaunchPlan;
  readonly flags: Readonly<import('../script/types.ts').Flags> | null;
  readonly jump: string | null;
  readonly search: string;
  readonly events: EventBus;
}

/** The static half of a module (D1): tiny, always in its episode's build. */
export interface SessionModuleEntry {
  readonly id: string;
  /** Whether the module runs on this level. Takes the level, not an episode: rooms are shared between episodes. */
  applies(level: SessionLevel, launch: LaunchPlan): boolean;
  readonly jumps?: SessionJumpTable;
  /** On Continue, ignore a stale debug URL and restore the saved checkpoint. */
  readonly ignoreJumpOnLoad?: boolean;
  /** A developer-only level may not yet be the starting level in its episode manifest. */
  readonly debugEpisode?: string;
  /** This cast joins the player later, even if an earlier act uses one of their bodies. */
  readonly keepSquad?: boolean;
  readonly creatureAnchor?: string;
  /** Decode these recordings only on entry, never in the shared background queue. */
  readonly voicePrefix?: string;
  /** The checkpoint handlers must run after the cast is back in place. */
  readonly resetCastFirst?: boolean;
  /**
   * The squad stays out of every level this module applies to. Static, because the entry audio plan asks before anything
   * is wired; the session asks again, with `gates.squad`, once the modules are wired (D3).
   */
  readonly squad?: 'hidden';
  /** The body, loaded only when `applies` is true. */
  load(start: SessionStart): Promise<SessionModuleBody>;
}

/** The lazy half of a module (D1). */
export type SessionStage = 'systems' | 'speech' | 'scenes';

export interface SessionModuleBody {
  /** Wire only when the services the body needs have been created. */
  readonly stage?: SessionStage;
  readonly ambientRoom?: string;
  readonly profiles?: readonly string[];
  readonly models?: readonly string[];
  readonly noRevives?: boolean;
  wire(services: SessionServices): SessionHooks;
}

/** One rendered frame, as `view` sees it. */
export interface SessionFrame {
  /** Scene time since the last frame (0 while frozen). */
  readonly dt: number;
  /** Simulation time since the session started. */
  readonly time: number;
  /** The developer's fly camera has the view: a module leaves the camera alone. */
  readonly flying: boolean;
}

/** What a module's `view` asks of the frame once it has placed the camera. */
export interface SessionView {
  /** The field of view the camera eases to; the player's setting when no module asks for one. */
  readonly fov?: number;
}

/** Queries the session combines across modules, taking the most restrictive answer (D3). */
export interface SessionGates {
  /** False keeps the sidearm away. */
  sidearm?(): boolean;
  tutorials?(): boolean;
  markers?(): boolean;
  squadReady?(): boolean;
  squadVisible?(): boolean;
  /** False silences the station's background PA. */
  paFree?(): boolean;
  /** 'hidden' keeps the squad out of the level. Asked once, when the modules have been wired. */
  squad?(): 'with' | 'hidden';
  /** False hides the player's own body (the module has taken the camera away from his eye). */
  playerBody?(): boolean;
}

/** The hook points (D2). Every member is optional; the session calls each for every active module in registration order. */
export interface SessionHooks {
  objectivePosition?(id: string, flags: import('../script/types.ts').Flags, manualPulse: boolean): { x: number; y: number; z: number } | null;
  warmProp?(): THREE.Object3D | null | undefined;
  debug?(): Record<string, unknown>;
  beforeGuidance?(): void;
  scenesReady?(): void;
  sequencesReady?(): void;
  beforeJump?(jump: string): void;
  relayedToPlayer?(from: THREE.Vector3): boolean;
  talking?(): boolean;
  beforePa?(dt: number): void;
  afterPa?(dt: number): void;
  afterEnemies?(dt: number): void;
  beforeActors?(dt: number): void;
  afterGameRender?(): void;
  controller?(frame: import('../core/gamepad.ts').GamepadFrame): boolean;
  ownsPointer?(): boolean;
  sayHint?(id: string): boolean;
  afterJump?(jump: string): void;
  /** During loading, awaited before control is released. */
  preload?(): Promise<void>;
  /** In `update`, before `game.update`. */
  beforeGame?(dt: number): void;
  /** Inside the physics step, before the physics world steps. */
  physics?(dt: number): void;
  /** In `update`, after the cast director. */
  update?(dt: number): void;
  /** Straight after the cast director moves bodies. */
  afterActors?(): void;
  /** In `render`, after the player's look: may place the camera and ask for a field of view. */
  view?(frame: SessionFrame): SessionView | void;
  /** A loose prop hit something: true when the module plays its sound itself. */
  propImpact?(impact: PropImpact): boolean;
  gates?: SessionGates;
  /** The buttons of the module's own overlay while it is up, for controller navigation; null otherwise. */
  menuButtons?(): readonly HTMLElement[] | null;
  /** Session dispose. */
  dispose?(): void;
}

/**
 * The session's systems, built once and handed to every module (D4). A module declares the slice it uses with `Pick`.
 * Members created after wiring, or replaced during play, are getters: read them when they are needed, never while
 * wiring (some are not made yet then).
 */
export interface SessionServices {
  readonly npcs: import('../ai/npcs.ts').NpcDirector | null;
  readonly squad: import('../ai/squad.ts').Squad | null;
  readonly enemies: ReturnType<typeof import('../ai/enemyGame.ts').setupEnemies> | null;
  readonly viewmodel: import('../render/viewmodel/viewmodel.ts').Viewmodel | null;
  readonly playerBody: import('../actors/playerBody.ts').PlayerBody | null;
  readonly cameraFeeds: import('../render/cameraFeed.ts').CameraFeeds | null;
  readonly speech: import('../dialogue/speech.ts').SpeechManager | null;
  readonly sequences: import('../script/runtime.ts').SequenceManager | null;
  readonly guidance: import('../game/guidance.ts').Guidance | null;
  readonly gameHost: ReturnType<typeof import('../script/gameHost.ts').createGameHost>;
  say(id: string, opts?: import('../dialogue/speech.ts').SayOptions): void;
  freeControl(): boolean;
  readonly score: import('../audio/scorePlayer.ts').ScorePlayer;
  readonly rifleModel: THREE.Object3D | undefined;
  readonly ui: HTMLElement;
  readonly creature: import('../render/fx/juggernaut.ts').Juggernaut | null;
  readonly sceneEnemies: import('../world/setpieces/types.ts').SetPieceEnemies;
  prepareCredits(): void;
  /** Advance to another visit in this episode, carrying the player's equipment and slot. */
  transitionLevel(levelId: string): void;
  ending(): void;
  readonly tutorialBlocking: boolean;
  readonly reducedGore: boolean;
  resetController(): void;
  /** Current cast rig for contact passes after the director has animated the actor. */
  npcBody(id: string): import('../actors/humanoid.ts').Humanoid | null;
  readonly events: EventBus;
  readonly audio: AudioEngine;
  readonly level: Level;
  readonly camera: THREE.PerspectiveCamera;
  readonly player: Player;
  readonly game: Game;
  readonly hud: PlayerHud;
  readonly settings: SettingsStore;
  readonly interactions: Interactions;
  readonly flashlight: Flashlight;
  readonly collisionWorld: CollisionWorld | null;
  readonly physicsProps: PhysicsProps | null;
  /** Only present while rigid-body ragdolls are enabled and loaded. */
  readonly ragdollWorld: import('../physics/world.ts').PhysicsWorld | null;
  /** The developer jump the session was opened with (`?jump=` under `?debug`), or null. */
  readonly debugJump: string | null;
  readonly input: Input | null;
  readonly toasts: Toasts | null;
  readonly ambience: AmbienceDirector | null;
  readonly voicePlayer: WebAudioVoicePlayer | null;
  readonly dialogue: DialogueLibrary;
  readonly audioStreamer: AudioSampleStreamer | null;
}
