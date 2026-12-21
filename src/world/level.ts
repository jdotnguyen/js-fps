import * as THREE from 'three';
import type { DebrisBackend } from '../actors/debrisBackend.ts';
import type { EventBus, EventName } from '../core/events.ts';
import { hashString, Rng } from '../core/rng.ts';
import { detailStream, FixtureSources } from './stationDetail.ts';
import { yieldFrame } from '../core/yieldFrame.ts';
import { TimeSlicer, runSteps, runStepsSliced } from '../core/timeSlice.ts';
import { isKeyPickup, type SpotKind, type AmbientPreset, type DoorData, type DoorKit, type DoorState, type KeyPickupData, type LevelData, type PropSound, type RoomData, type TriggerData, type UnlockSource, type VentData } from '../data/types/level.ts';
import type { UiText } from '../data/types/uiText.ts';
import type { Inventory } from '../game/inventory.ts';
import { accessOpen, checkAccess, type AccessHint, type GateKind } from './access.ts';
import { lampLitOnly } from '../render/fx/lampLit.ts';
import { createShaft } from '../render/fx/shafts.ts';
import { createOceanLife, type OceanZone } from '../render/fx/oceanLife.ts';
import { Particulates } from '../render/fx/particulates.ts';
import { LightController, type ControlledLight, type LightPattern, type ShaftUniforms } from '../render/lights.ts';
import { createDebugCheckerMaterial, disposeTexture, fixtureMaterial, type Materials } from '../render/materials.ts';
import { CollisionWorld, type Collider, type ColliderSurface } from './collision.ts';
import { at } from './kit/geom.ts';
import { wallDecalLookup, type DecalWallTile } from './kit/detail.ts';
import { withWallDecalLookup } from './kit/transit.ts';
import { grillePosition, selectPaSpeaker, type PaSpeaker } from './paSpeakers.ts';
import { buildDoor, DOOR_JAMB_SCREEN, type DoorVisual } from './kit/doors.ts';
import { edgeDir, GridOccupancy, sharedEdgeKey } from './kit/grid.ts';
import {
  PortalCuller,
  makeVerticalQuad,
  quadBox,
  type FallbackLink,
  type OceanWindowPortal,
  type PortalQuad,
  type RoomLightSphere,
} from './portalCull.ts';
import { HullBuilder, type ExteriorHull } from './kit/exteriorHull.ts';
import { AoMergeBuilder, MergeWorkerPool, applyWorldMeterUvs, withVertexColors, type AoFn } from './kit/merge.ts';
import { colliderAo } from './kit/colliderAo.ts';
import { snapModelToSocket, type SnapOptions } from './kit/modelSnap.ts';
import { CELL, CORRIDOR_H, DECK_H, ROOM_H, WALL_MOUNTED_PROPS, joltSwing, swingAngle, transformBox, type BoxSpec, type FillFallback, type FogEmitterSlot, type SwingJolt, type LightOptics, type LightSlotKind, type PieceInteraction, type PieceOutput, type PieceParams, type Socket, type SocketKind } from './kit/types.ts';
import { LightPool, type PooledSlot } from './lightPool.ts';
import { ShadowPool, type ShadowAtlasBudget } from './shadowPool.ts';
import { FogVolumeState, type FogLightInput, type VolumetricFogQuality } from '../render/volumetricFog.ts';
import { SmokeLayers } from '../render/smokeLayers.ts';
import { roomExposure, roomWarmth } from '../render/eyeAdaptation.ts';
import { CharredMaterials, charPiece } from './kit/charred.ts';
import { doorCaster, RigidCaster, shadowCasters, type ShadowCasterSet } from '../render/shadowCasters.ts';
import type { LightBudget } from './world.ts';
import { flashingState } from '../render/flashing.ts';
import type { KitRegistry } from './registry.ts';
import { ExaminableWorld, type ExamineModelLib } from './examinables.ts';
import type { Interactable, Interactions } from '../actors/interaction.ts';
import type { Aabb } from '../actors/motor.ts';
import { PLAYER_TUNING, type PlayerWorld } from '../actors/player.ts';
import type { World, WorldCheckpoint } from './world.ts';
import type { KillAttacker } from '../ai/killAttacker.ts';
import { gridNodes, NavGraph, type Navigator, type P3 } from '../ai/nav.ts';
import { NavMeshNav, navmeshReady } from '../ai/navmesh.ts';
import { buildExterior, type Exterior, type ExteriorWindow } from '../render/fx/exterior.ts';
import { seabedTextures } from '../render/fx/seabed.ts';
import { exteriorUniforms, type ExteriorLamp } from '../render/fx/exteriorLight.ts';
import { VoiceGraph, type VoicePath, type VoicePortal } from '../audio/voicePath.ts';
import type { WorldSfxEvent, WorldSoundLoop } from '../audio/propAudio.ts';
import { WaterBodies, WaterBody } from './water.ts';
import { WaterSurface } from '../render/water/surface.ts';
import { addMurkTo } from '../render/water/murk.ts';
import { FloatingJunk } from '../render/water/junk.ts';
import { applySteadyLights, CAPTURE_LAYER, steadyPatternValue, type CaptureHost } from '../render/roomCaptures.ts';
import { BOUNCE_SHARE, lerpSh, normaliseProbe } from '../render/roomLightProbe.ts';
import { SET_PIECES, type SetPieceActors, type SetPieceBodyModels, type SetPieceEnemies, type SetPieceInstance, type SetPieceLevel, type SetPiecePhysics } from './setpieces/index.ts';
import type { SetPieceRagdolls } from './setpieces/types.ts';
import type { LatchedPhysicsOps } from '../physics/interaction.ts';
import { tipPose, type TipPlan } from '../ai/killTip.ts';
import { overlapsPlayer, throwImpulse, throwSeconds, throwTrack, type PropTumble } from './propThrow.ts';
import { RATTLE_SECONDS, rattleOffset } from './doorRattle.ts';
import { resolveDoorSign } from '../data/doorSigns.ts';
import type { HighlightSource } from '../render/highlightOverlay.ts';
import { isSeenByPlayer, lightAt, sightBlocked, type PlayerView, type ViewLight } from './playerView.ts';

const EYE_HEIGHT = PLAYER_TUNING.eyeHeight;
/** Seconds an auto door stays open after reaching fully open while nobody is nearby. */
const AUTO_DOOR_HOLD = 5.0;
const AUTO_CLOSE_PLAYER_DIST = 3.6;
const AUTO_CLOSE_ACTOR_DIST = 2.8;
/** A jammed door forced at least this far open (`doorPry`) is a way through, not something to check. */
const PRIED_PASSABLE = 0.5;

declare module '../core/events.ts' {
  interface EventMap {
    /** A broken fixture threw sparks: its tube cut out (`strong`) or struck back on (flooded-tunnel spec). */
    'light:sparks': { x: number; y: number; z: number; strong: boolean };
    /** Station power switched (station-power spec). */
    'power:changed': { state: StationPower };
    'room:entered': { id: string; name: string; reverb?: string | undefined; ambience?: string | undefined };
    'door:state': { id: string; state: DoorState };
    'door:opened': { id: string };
    'door:closed': { id: string };
    /** A door started opening or closing (or reversed mid-travel); drives spatial door foley. */
    'door:move': { id: string; kit: DoorKit; dir: 'open' | 'close'; progress: number; position: THREE.Vector3; openSfx?: string; openSfxGain?: number; openSfxFixed?: boolean };
    'door:unlocked': { id: string; by: UnlockSource };
    /** A scene threw, tipped or rolled a named prop (ep02-breach-hide-polish D4): its own impact sounds play quieter. */
    'prop:thrown': { id: string };
    /** Rattle a door's leaves in their frame for `s` seconds (level-kit, ep02-breach-hide-polish D3); its sound with it. */
    'door:rattle': { id: string; s?: number };
    /** The player tried a door they cannot open; `reason` is shown to them. */
    'door:denied': { id: string; reason: string };
    /**
     * A level trigger fired; `event` is its "emit" name, e.g. "trigger:r06_enter". `once` is false for a trigger that
     * fires again each time Jay enters it, so a sequence it reaches too early is not held (sequence-triggers spec).
     */
    'trigger:fired': { id: string; event: string; once?: boolean };
    /**
     * Compile this room's shaders now, under the current lighting, before a door shows them (a sequence `emit`). The
     * load warm-up compiles under main power; after the blackout a room never yet drawn would compile in the frame its
     * door opens (overhaul-priya-r08-death D40).
     */
    'render:warm': { room: string };
    /**
     * ADR-0024: the player tried a gated door or vent without what it needs. `hint` is the
     * text to show, with the item name marked for highlighting. The map uses id/requires/sealed.
     */
    'access:denied': { id: string; kind: GateKind; requires?: string | undefined; sealed?: boolean | undefined; hint: AccessHint };
    /** The player opened a gated door or vent with the item it needs (first time per session). */
    'access:granted': { id: string; kind: GateKind; requires: string };
    'vent:opened': { id: string };
    /** New game: the level went back to its authored state (blinds, screens, glass and camera feeds reset). */
    'level:reset': Record<string, never>;
    /** Synchronized positional one-shot emitted by a level kit prop (misters, reactive equipment alarms). */
    'world:sfx': WorldSfxEvent;
  }
}

export interface LevelDeps {
  materials: Materials;
  registry: KitRegistry;
  events: EventBus;
  scene: THREE.Scene;
  /** Key items held, for access gating (ADR-0024). Without it gated doors never open. */
  inventory?: Inventory | null;
  /** data/dialogue/ui.json, for access hint text. */
  uiText?: UiText;
  /** Apply a uniform 1 m UV debug checkerboard to all procedural structural room geometry. */
  debugChecker?: boolean;
  /** Reduced gore: a `blood_decal` prop builds nothing (level-kit spec). Fixed when the level builds; a running level keeps its decals. */
  reducedGore?: boolean;
  /** Light pool sizes for the active quality tier (render-lighting spec). Default: 8 fill lights, no shadow lights. */
  lightBudget?: LightBudget;
  /** Moving shadow casters the shadow pool watches (shadow-rich-rooms D4). Default: the shared set. */
  shadowCasters?: ShadowCasterSet;
  /**
   * The `prop:<id>` highlight refs some objective names (ep01-wayfinding-signs D2). A prop placement they name keeps its
   * geometry and world matrices from before the room merge, so the glow can draw it again. Default: none.
   */
  highlights?: ReadonlySet<string>;
}

/**
 * An ambient preset. `exposure` scales eye adaptation's key while the player is in the room (1 when unset), so a room
 * meant to read brighter than the station's neutral, such as the conservatory, is not adapted back down to it.
 * `ownCircuit` keeps the preset under backup power instead of `BACKUP_AMBIENT` (a room on its own supply).
 */
export interface AmbientLook {
  sky: number;
  ground: number;
  intensity: number;
  keyColor: number;
  keyIntensity: number;
  exposure?: number;
  warmth?: number;
  ownCircuit?: boolean;
}

/** Eye adaptation key scale of a preset: 1 (the station's neutral) unless the preset sets `exposure`. */
export const ambientExposure = (look: Pick<AmbientLook, 'exposure'>): number => look.exposure ?? 1;

export const AMBIENT: Record<AmbientPreset, AmbientLook> = {
  normal: { sky: 0x8fb0bd, ground: 0x0e1215, intensity: 0.22, keyColor: 0x88a9bd, keyIntensity: 0.28 },
  emergency: { sky: 0xb04a3a, ground: 0x120606, intensity: 0.16, keyColor: 0xa85040, keyIntensity: 0.22 },
  flooded: { sky: 0x2f7a80, ground: 0x031012, intensity: 0.24, keyColor: 0x4a9ca6, keyIntensity: 0.26 },
  dark: { sky: 0x4a5a64, ground: 0x050606, intensity: 0.07, keyColor: 0x566874, keyIntensity: 0.14 },
  dock: { sky: 0x9ec0d2, ground: 0x182128, intensity: 0.34, keyColor: 0x9ec2d4, keyIntensity: 0.32 },
  commons: { sky: 0xffe8cc, ground: 0x2a2018, intensity: 0.44, keyColor: 0xffdfba, keyIntensity: 0.34 },
  admin: { sky: 0xffebd6, ground: 0x241d17, intensity: 0.42, keyColor: 0xffe4c4, keyIntensity: 0.34 },
  // The waiting room's lamps run on backup. The transfer switches their bounce and grade to dark together.
  waiting: { sky: 0xfbd8b6, ground: 0xb7896d, intensity: 0.2, keyColor: 0xffd4a1, keyIntensity: 0.12, warmth: 1, ownCircuit: true },
  hydro: { sky: 0xe6f2ea, ground: 0x1c2520, intensity: 0.42, keyColor: 0xf2faf4, keyIntensity: 0.34 },
  // Observation gallery: dim and neutral, so its lamps and two ceiling pools carry the room and the lab beyond its glass glows through.
  gallery: { sky: 0x9ea6ab, ground: 0x0d0f11, intensity: 0.12, keyColor: 0xa4adb3, keyIntensity: 0.16 },
  // Conservatory dome (ep03-conservatory-overhaul D3): the grow-light sun's warm white from above and green bounce from the
  // forest below. It carries the dome on every tier, Low included, where no sun shadow and no volumetric light help.
  // The dome's grow lights and climate plant run on their own circuit, so the station's backup power (Episode 3 starts
  // on it) leaves this ambient as it is; its own exposure keeps eye adaptation from pulling the sanctuary back down
  // to the station's neutral grey (playtest bug 5).
  conservatory: { sky: 0xd4e8fc, ground: 0xca9b62, intensity: 1.75, keyColor: 0xffda91, keyIntensity: 0.63, exposure: 3.1, ownCircuit: true },
  // The same dome with its grow lights cut (ep03-conservatory-blackout D2): cool and dim, only enough to leave the trees
  // standing against the sea. Its low exposure keeps eye adaptation from lifting the dark back up to grey.
  conservatory_dark: { sky: 0x6a93ad, ground: 0x0a1517, intensity: 1.2, keyColor: 0x7aa0ba, keyIntensity: 1.6, exposure: 0.95, ownCircuit: true },
};
/** Write a preset into a room's live ambient; the frame eases the scene toward it. */
function applyAmbient(to: RoomRuntime['ambient'], preset: AmbientLook): void {
  to.sky.setHex(preset.sky);
  to.ground.setHex(preset.ground);
  to.intensity = preset.intensity;
  to.keyColor.setHex(preset.keyColor);
  to.keyIntensity = preset.keyIntensity;
  to.exposure = ambientExposure(preset);
  to.warmth = preset.warmth ?? 0;
  to.ownCircuit = preset.ownCircuit === true;
}
/** Ambient under backup power (station-power spec): darker than `emergency`, with no red. */
export const BACKUP_AMBIENT = { sky: 0x3a3630, ground: 0x040404, intensity: 0.06, keyColor: 0x4a443c, keyIntensity: 0.08 };
/** The backup look (render-lighting spec "Backup lights"): dim warm white, shorter reach. */
export const BACKUP_LIGHT = { color: '#ffd9a8', scale: 0.25, range: 0.7 };
export type StationPower = 'mains' | 'backup';
const DEFAULT_FOG = '#04080a';
const DEFAULT_FOG_DENSITY = 0.05;

/** A room prop shown by a flag (level-kit "Props shown by a flag", openspec ep02-wing-breach D5). */
interface GatedProp {
  room: string;
  group: THREE.Group;
  colliders: Collider[];
  /** World bounds, padded, for the  view test. */
  sphere: THREE.Sphere;
  shownWhen?: string;
  hiddenWhen?: string;
  swapUnseen: boolean;
  /** Other things the flag shows with the group: a door's blood, which rides on its leaves. */
  also?: THREE.Object3D[];
  /** Rooms (besides `room`) whose view keeps a `swapUnseen` change waiting. */
  alsoRooms?: string[];
}

/** Should a gated prop be drawn under these flags? */
function wantShown(g: Pick<GatedProp, 'shownWhen' | 'hiddenWhen'>, flags: Readonly<Record<string, unknown>>): boolean {
  return (g.shownWhen === undefined || Boolean(flags[g.shownWhen])) && (g.hiddenWhen === undefined || !flags[g.hiddenWhen]);
}

const SLOT_DEFAULTS: Record<LightSlotKind, { color: string; intensity: number; range: number; emissive: number; drop: number }> = {
  ceiling: { color: '#dcefff', intensity: 10, range: 10, emissive: 3.2, drop: 0.22 },
  wall: { color: '#ffd9a8', intensity: 6, range: 7, emissive: 2.6, drop: 0.12 },
  emergency: { color: '#ff2a1a', intensity: 7, range: 8, emissive: 3, drop: -0.1 },
  // Hanging lamp bulb: warm, short range, the light just under the bulb so it pools on the table below.
  pendant: { color: '#ffcf99', intensity: 4, range: 4.5, emissive: 3, drop: 0.15 },
};

interface RoomRuntime {
  data: RoomData;
  index: number;
  height: number;
  group: THREE.Group;
  cells: THREE.Box3[];
  slots: Array<PooledSlot & { kind: LightSlotKind; backup?: boolean; ownColor?: boolean; backupScale?: number }>;
  ticks: Array<(t: number, dt: number, eye?: THREE.Vector3) => void>;
  staticMeshes: THREE.Mesh[];
  merger: AoMergeBuilder;
  ambient: { sky: THREE.Color; ground: THREE.Color; intensity: number; keyColor: THREE.Color; keyIntensity: number; exposure: number; warmth: number; ownCircuit: boolean };
  fog: THREE.Color;
  fogDensity: number;
  visible: boolean;
  stats: { drawCalls: number; triangles: number; materials: number };
}

/** A room's `FogExp2` target easing from one density and colour to another (`Level.setRoomFog`). */
interface RoomFogTween {
  room: RoomRuntime;
  fromDensity: number;
  toDensity: number;
  fromColor: THREE.Color;
  toColor: THREE.Color;
  elapsed: number;
  seconds: number;
}

/** The highest `FogExp2` density a room may author or be set to (the `atmosphere.fogDensity` cap). */
export const ROOM_FOG_MAX_DENSITY = 0.3;

interface DoorRuntime {
  data: DoorData;
  visual: DoorVisual;
  group: THREE.Group;
  collider: Collider;
  rooms: [RoomRuntime, RoomRuntime];
  state: DoorState;
  open: number;
  target: number;
  center: THREE.Vector3;
  /** Seconds the player has been away from an open auto door. */
  away: number;
  /** Opened by a script: an auto door holds open until the next script state or a load. */
  held?: boolean;
  /**
   * Forced part-open by a script (`doorPry`, level-kit spec): the leaves head to `target` at `rate` (fraction per second)
   * whatever the door's state. The next state change drops it.
   */
  forced?: { target: number; rate: number } | null;
  /** Current leaf motion direction, for emitting `door:move` only on starts and reversals. */
  moving: 'open' | 'close' | null;
  auto: boolean;
  staticMeshes: THREE.Mesh[];
  /** Box the interact ray tests (the closed leaves, a little proud on both sides). */
  useBox: Aabb;
  /** `access:granted` already sent this session. */
  granted: boolean;
  /** Used (a bulkhead) while held: it opens by itself once the hold lifts (body-model-streaming D6). */
  openOnRelease?: boolean;
}

interface VentRuntime {
  data: VentData;
  box: Aabb;
  open: boolean;
  granted: boolean;
}

interface PickupRuntime {
  data: KeyPickupData;
  mesh: THREE.Group;
  box: Aabb;
}

interface TriggerRuntime {
  data: TriggerData;
  room: RoomRuntime;
  box: THREE.Box3;
  inside: boolean;
  fired: boolean;
}

export interface LevelDebugData {
  sockets: Array<{ pos: THREE.Vector3; dir: THREE.Vector3 }>;
  slots: Array<{ pos: THREE.Vector3; kind: LightSlotKind; claimed: boolean }>;
  nav: THREE.Vector3[];
  rooms: Array<{ id: string; name: string; cells: THREE.Box3[] }>;
  triggers: THREE.Box3[];
  bounds: THREE.Box3;
  /** Protruding wall structure, in world space: `source` is `<kit>@<cell>`. */
  keepouts: Array<{ room: string; source: string; box: THREE.Box3 }>;
  /** Mesh bounds of wall-mounted props (`WALL_MOUNTED_PROPS`), in world space: `source` is `<kit>[:<id>]@<pos>`. */
  wallProps: Array<{ room: string; source: string; boxes: THREE.Box3[] }>;
}

export interface RoomStats {
  id: string;
  name: string;
  drawCalls: number;
  triangles: number;
  materials: number;
}

const deg = THREE.MathUtils.degToRad;

/** The shadow atlas a light budget asks for (High), holding `tiles` from the start, or null for none. */
function atlasBudget(b: LightBudget, tiles: number): ShadowAtlasBudget | null {
  return b.shadowAtlasTile ? { tileSize: b.shadowAtlasTile, tiles } : null;
}

/** How far (m) a level NPC's `at` may be from the spot it claims (ADR-0029). */
export const SPOT_REACH = 1.5;

/** An activity spot in world space (ADR-0029). */
export interface WorldSpot {
  /** `<room>:<prop index>:<n>`. */
  id: string;
  room: string;
  /** The prop it belongs to (`<room>:<prop index>`): a table's seats share one. */
  group: string;
  kind: SpotKind;
  /** The body's feet. */
  pos: THREE.Vector3;
  /** Facing, radians (0 faces -Z). */
  yaw: number;
  /** Seat surface height (m, world y) for seated kinds. */
  seat?: number;
  /** The NPC holding it, if any. */
  taken: string | null;
}

/** A level-placed NPC, resolved (`Level.npcSpawns()`). */
export interface LevelNpc {
  id: string;
  look: string;
  pos: THREE.Vector3;
  yaw: number;
  pose?: string;
  transformable?: boolean;
  /** The activity spot it holds (ADR-0029) and that spot's seat height. */
  spot?: string;
  seat?: number;
  /** Conversation group (ADR-0029). */
  chat?: string;
  /** Imported body id, overriding the look's pick. */
  model?: string;
  /** Optional explicit list of room ids this NPC may roam between for work spots. */
  roam?: readonly string[];
  visualKey?: string;
  /** Static fallen corpse (zero AI/collision, frozen in dead pose). */
  dead?: boolean;
  /** Composite dark-crimson blood splatters onto the body's materials. */
  blood?: boolean;
  /** An [E] prompt on the body that emits `event` (the room's `talk`). */
  talk?: { prompt: string; event: string; requires?: string | undefined };
  /** Its spot and pose are a post it returns to (the room's `post`). */
  post?: boolean;
  room: string;
}

/** Feet this deep (m) in standing water step on `water`. */
const WET_FEET = 0.02;

/** Placements may sit this far (m) above or below the walkable top they stand on. */
const PLACEMENT_SLACK = 0.05;
/** Pickups and item anchors may rest this far (m) above the top they lie on. */
const ITEM_HOVER = 0.15;

/**
 * Sunken rooms (level-kit spec): every spawn, anchor, pickup or prop of a room with `floorY` that is authored at or
 * below deck level must stand on a walkable top within 5 cm, so nothing is left at `y = 0` over the sunken floor.
 * Placements higher up (wall props, ceiling vents, items on crates) are not checked. A prop with `params.float` is
 * exempt (it floats on water). Returns one line per problem.
 */
export function sunkenPlacementProblems(data: LevelData, world: { query(minX: number, minZ: number, maxX: number, maxZ: number, out: Aabb[]): Aabb[] }): string[] {
  const problems: string[] = [];
  /** `hover`: how far above its top the placement may sit (items rest a little above what they lie on). */
  const check = (room: string, what: string, pos: readonly [number, number, number], hover = PLACEMENT_SLACK): void => {
    const [x, y, z] = pos;
    if (y > PLACEMENT_SLACK) return;
    const out = world.query(x - 0.01, z - 0.01, x + 0.01, z + 0.01, []);
    const onTop = out.some((b) => b.min[0] <= x && b.max[0] >= x && b.min[2] <= z && b.max[2] >= z && b.max[1] - y <= PLACEMENT_SLACK && y - b.max[1] <= hover);
    if (!onTop) problems.push(`${room} ${what} at [${pos.join(', ')}] has no walkable top within ${PLACEMENT_SLACK} m`);
  };
  const sunken = new Set(data.rooms.filter((r) => (r.floorY ?? 0) < 0).map((r) => r.id));
  for (const r of data.rooms) {
    if (!sunken.has(r.id)) continue;
    for (const s of r.spawns ?? []) if (s.float !== true) check(r.id, `spawn ${s.id}`, s.pos);
    // A point anchor (no facing) marks an item, which may rest up to ITEM_HOVER above its top.
    for (const a of r.anchors ?? []) check(r.id, `anchor ${a.id}`, a.pos, a.yaw === undefined ? ITEM_HOVER : PLACEMENT_SLACK);
    for (const p of r.props ?? []) if (p.params?.['float'] !== true) check(r.id, `prop ${p.kit}`, p.pos);
  }
  for (const pk of data.pickups ?? []) if (sunken.has(pk.room)) check(pk.room, `pickup ${pk.id}`, pk.pos, ITEM_HOVER);
  return problems;
}

/** A light slot in world space while a room is built (a swinging one carries its pivot). */
interface RawSlot {
  pos: THREE.Vector3;
  kind: LightSlotKind;
  embedded?: boolean;
  ry: number;
  swing?: { pivot: THREE.Vector3; amp: number; period: number; jolt?: SwingJolt };
  /** Id of the movable prop this fixture belongs to (a train car's cabin lights): it follows the prop and never gets a static dead fixture. */
  owner?: string;
  /** Optional unit aim direction in world space for a shadow spot; omitted aims straight down. */
  aim?: THREE.Vector3;
  /** Optional live Object3D whose world position this slot follows each frame (e.g. scrolling tunnel rib lights). */
  follow?: THREE.Object3D;
  /** When true with `follow`, a shadow spot's aim also tracks the followed object's world -Y axis each frame. */
  followAim?: boolean;
  /** With `follow`, the aim tracks this object's world -Y instead of the followed object's (medbay-volumetric-fog D7). */
  aimFrom?: THREE.Object3D;
  /** Optional custom emissive material on the piece itself driven alongside the slot's diffuser. */
  emissive?: THREE.MeshStandardMaterial;
  /** A switch the piece flips itself (render-lighting "A piece switches its own light"): the slot's pattern is then ignored. */
  gate?: { on: boolean };
  /** Half-angle (degrees) of the slot's shadow spot, in place of its kind's cone (a siren's narrow beam). */
  cone?: number;
  /** With `cone`: may still take a fill light when it holds no shadow spot (kit LightSlot `fill`). */
  fill?: boolean | FillFallback;
  /** Its own shadow near plane, falloff and edge (kit LightSlot `optics`). */
  optics?: LightOptics;
}

/** Placement matrix for a grid cell and a rotation in degrees. */
function cellMatrix(cell: [number, number, number], rot: number): THREE.Matrix4 {
  return at(cell[0] * CELL, cell[1] * DECK_H, cell[2] * CELL, 0, deg(rot), 0);
}

export interface LevelLoadOptions {
  /** Progress callback spanning GLB preload (0..0.35), room building (0.35..0.65), and AO/merge (0.65..1). */
  onProgress?: (fraction: number, label: string) => void;
  /** Awaited between build chunks. Defaults to the next animation frame; the title passes one that waits for the menu to be idle. */
  yieldTo?: () => Promise<void>;
  /** Work at most this long between yields while merging rooms (the title uses it to keep the splash smooth). */
  sliceMs?: number;
}

/** Load every GLB the level needs, then build it asynchronously with frame yields between rooms and merges. */
export async function loadLevel(data: LevelData, deps: LevelDeps, opts?: LevelLoadOptions): Promise<Level> {
  const ids = data.rooms.flatMap((r) => [...r.pieces.map((p) => p.kit), ...(r.props ?? []).map((p) => p.kit)]);
  await deps.registry.preload(
    ids,
    undefined,
    (done, total) => {
      opts?.onProgress?.((done / Math.max(1, total)) * 0.35, `Loading station models (${done}/${total})…`);
    },
    opts?.yieldTo,
  );
  return Level.buildAsync(data, deps, {
    onProgress: opts?.onProgress
      ? (f, label) => opts.onProgress!(0.35 + f * 0.65, label)
      : undefined,
    ...(opts?.yieldTo ? { yieldTo: opts.yieldTo } : {}),
    ...(opts?.sliceMs ? { sliceMs: opts.sliceMs } : {}),
  });
}

/** One key for two rooms, whichever comes first. */
const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * A data-driven kit level (ADR-0003): rooms built from pieces, merged per room and
 * material with baked AO, doors and triggers that emit events, portal-by-adjacency
 * culling and a fixed light pool shared by the visible rooms.
 */
export class Level implements World, CaptureHost {
  readonly id: string;
  /** The validated level data (the map, ADR-0024, and supply pickups read it). */
  readonly source: LevelData;
  readonly name: string;
  readonly group = new THREE.Group();
  readonly lights = new LightController();
  readonly collision = new CollisionWorld(2);
  /** Standing water, one body per room with a `water` block (standing-water spec). */
  readonly water = new WaterBodies();
  /** The visible surface of each room's water (standing-water spec). */
  readonly waterSurfaces = new Map<string, WaterSurface>();

  /** Footstep surface at feet height `y`: `water` wherever the feet are under a water body's surface, else the collider's. */
  surfaceAt(x: number, y: number, z: number): ColliderSurface | null {
    if (this.water.depthAt(x, y, z) > WET_FEET) return 'water';
    return this.collision.surfaceAt(x, y, z);
  }
  readonly spawn: { position: THREE.Vector3; yaw: number };
  readonly bounds = null;
  readonly playerWorld: PlayerWorld;
  checkpoints: WorldCheckpoint[] = [];
  readonly defaultLocation: string;
  readonly debug: LevelDebugData;
  readonly pool: LightPool;
  /** Shadow-casting room spots for slots with `shadow: true` (render-lighting spec). */
  readonly shadowPool: ShadowPool;
  /** The quality tier's light budget, kept so the pools can be sized from the built rooms (applyLightBudget). */
  private lightBudget: LightBudget;
  private readonly deps: LevelDeps;
  private readonly rooms: RoomRuntime[] = [];
  private readonly paSpeakers: PaSpeaker[] = [];
  /** Glass panes (glass partition edges and see-through doors), for `glassAt`: armoured glass stops rounds (medbay-attack). */
  private readonly glassPanes: THREE.Box3[] = [];
  /** Room pairs (`pairKey`) joined by sealed observation glass (in-world-audio: Sealed observation glass muffles hard). */
  private readonly sealedRooms = new Set<string>();
  /** Room intercom grilles (`pa_speaker` props with an `intercom` id): in-world-audio "A live intercom relays a room". */
  private readonly intercomGrilles: Array<{ id: string; room: string; sources: string[]; position: THREE.Vector3; level: number }> = [];
  private readonly roomById = new Map<string, RoomRuntime>();
  private readonly doors: DoorRuntime[] = [];
  private readonly navGates: Collider[] = [];
  private portalCuller!: PortalCuller;
  private readonly visibleRoomIds = new Set<string>();
  private hull!: ExteriorHull;
  /** Everything outside the station, built once (openspec change overhaul-exterior-ocean). */
  private exterior!: Exterior;
  private readonly exteriorWindows: ExteriorWindow[] = [];
  private readonly rockClearance: THREE.Box3[] = [];
  /** Rooms with real windows: the exterior draws only while one of them is visible. */
  private readonly exteriorRooms = new Set<string>();
  /** Ocean life waiting for every room's cells: it is kept out of the other rooms (exterior-ocean), built in `buildExteriorAndDoors`. */
  private readonly pendingOcean: Array<{ room: RoomRuntime; zones: OceanZone[]; rng: Rng }> = [];
  /** Lamps carried by pieces (the supply sub's headlamps), lighting the exterior while shown. */
  private readonly exteriorLampMarkers: THREE.Object3D[] = [];
  private readonly movingLamps: ExteriorLamp[] = [];
  private readonly triggers: TriggerRuntime[] = [];
  private readonly vents: VentRuntime[] = [];
  private readonly soundLoopList: WorldSoundLoop[] = [];
  /** Fog-only light points of props (ep02-lobby-fire-redo D3), in world space. */
  private readonly fogEmitterList: Array<{ room: string; position: THREE.Vector3; color: THREE.Color; scratch: THREE.Color; slot: FogEmitterSlot }> = [];
  /** Props shown by a flag (level-kit "Props shown by a flag"), and where the flags come from. */
  private readonly gatedProps: GatedProp[] = [];
  private flagSource: (() => Readonly<Record<string, unknown>>) | null = null;
  private readonly pickups: PickupRuntime[] = [];
  /** Examinable objects placed by rooms (examine-objects D10); null when no room places one. */
  private examinables: ExaminableWorld | null = null;
  /** Highlighted props' kept geometry by `prop:<id>`; released with the level. */
  private readonly highlightSources = new Map<string, HighlightSource>();
  private readonly pieceInteractions: Array<{ spec: PieceInteraction; box: Aabb }> = [];
  /** Activity spots (ADR-0029) from kit props, in world space. `group` is the prop (a table's seats share it). */
  private readonly spotList: WorldSpot[] = [];
  /** Named positions from room `anchors` (yaw in radians). */
  private readonly anchors = new Map<string, { pos: THREE.Vector3; yaw: number; room: string }>();
  /** Controllable named props (e.g. dock_chair, dock_wand) whose transform/visibility and colliders stay in sync. */
  private readonly movableProps = new Map<
    string,
    {
      object: THREE.Object3D;
      yaw: number;
      initialPos: THREE.Vector3;
      initialYaw: number;
      initialVisible: boolean;
      localColliders: BoxSpec[];
      colliders: Collider[];
    }
  >();
  /** Fixtures (glow, shaft, pooled light) that belong to a movable prop and move with it, keyed by prop id. */
  private readonly propLights = new Map<string, Array<{ objects: Array<{ object: THREE.Object3D; base: THREE.Vector3 }>; slotPos: THREE.Vector3; slotBase: THREE.Vector3 }>>();
  /** Props marked `dynamic` in the level data (a subset of `movableProps`), with their mass. */
  private readonly dynamicProps = new Map<string, { mass: number; loose: boolean; kinematic: boolean; latched?: boolean; released?: boolean; sound: PropSound | null; room: string }>();
  /** Callbacks registered by `PhysicsProps` so latched kit props (vents, panels) release into Rapier when physics is on. */
  private latchedOps: LatchedPhysicsOps | null = null;
  /** Props a scene threw with physics off, on their scripted tumble to rest (ep02-breach-hide-polish D4). */
  private readonly propTweens = new Map<string, { plan: TipPlan; t: number; s: number }>();
  /** Doors rattling in their frames (`door:rattle`): the leaves' rest position and the axis across their plane. */
  private readonly doorRattles = new Map<string, { leaves: THREE.Object3D; base: THREE.Vector3; across: THREE.Vector3; t: number; s: number }>();
  /** Where a skipped or restored kill leaves props, by `after.group` (livelier-cart-slam D11). */
  private readonly afterPoses = new Map<string, Array<{ id: string; pos: THREE.Vector3; rotation: THREE.Quaternion }>>();
  private readonly npcList: LevelNpc[] = [];
  private readonly named = new Map<string, Set<() => void>>();
  /** Authored walks by id (ADR-0028). */
  private readonly walks = new Map<string, NonNullable<LevelData['rooms'][number]['walks']>[number]>();
  private readonly hemi: THREE.HemisphereLight;
  private readonly keyFill: THREE.DirectionalLight;
  /**
   * Room-coloured bounce light (environment-lighting spec, room-light-response D5): one probe, added at build so the
   * program count never changes. It follows the camera room's capture, normalised to the active ambient preset.
   */
  readonly probe = new THREE.LightProbe();
  /** Share of the ambient the probe carries once the camera's room has a capture (design D5). */
  bounceShare = BOUNCE_SHARE;
  /** Each room's bounce light from its capture (raw radiance coefficients). */
  private readonly roomSh = new Map<string, THREE.SphericalHarmonics3>();
  private readonly probeTarget = new THREE.SphericalHarmonics3();
  /** Room lighting state versions (design D2): bumped by power, tints and lights switching off or on. */
  private readonly lightVersions = new Map<string, number>();
  private readonly neighbourScratch: string[] = [];
  private readonly dust: Particulates;
  private readonly visibleSlots: PooledSlot[] = [];
  private readonly fillSlots: PooledSlot[] = [];
  /** The player camera's frustum this frame, for ranking shadow lights by view (null without a camera). */
  private readonly viewFrustum = new THREE.Frustum();
  private readonly viewProj = new THREE.Matrix4();
  /** Swinging fixtures that knocks can set swinging harder (shadow-rich-rooms D6). */
  private readonly swingers: Array<{ room: string; swing: { amp: number; period: number; jolt?: SwingJolt }; rest: THREE.Vector3; along: THREE.Vector3 }> = [];
  /** Room-bounded volumetric floor mist volumes (volumetric-fog spec), keyed by room id. */
  private readonly fogVolumeByRoom = new Map<string, FogVolumeState>();
  private readonly fogVolumeList: FogVolumeState[] = [];
  private readonly fogLightsScratch: FogLightInput[] = [];
  /** Runtime `FogExp2` overrides in flight (`setRoomFog`), keyed by room id; dropped once each settles. */
  private readonly roomFogTweens = new Map<string, RoomFogTween>();
  /** Rooms lit by another preset than their authored one (`setAmbient`). */
  private readonly ambientOverrides = new Map<string, AmbientPreset>();
  /** Low-quality stand-ins for smoke volumes (ep02-lobby-fire-redo D5), drawn only while the volumetric pass is off. */
  private readonly smokeLayers: Array<{ layers: SmokeLayers; room: RoomRuntime }> = [];
  private smokeStandIn = false;
  private readonly charredMaterials = new CharredMaterials();
  private readonly smokeLight = new THREE.Color();
  private readonly fogFlashDir = new THREE.Vector3();

  /** Moving shadow casters the shadow pool watches. */
  get casters(): ShadowCasterSet {
    return this.deps.shadowCasters ?? shadowCasters;
  }
  private current: RoomRuntime | null = null;
  /** Light patterns as authored (resetToData), and the colours a tint replaced (tintRoomLights). */
  private initialPatterns: LightPattern[] = [];
  private lastTime = 0;
  private lastFlashing = false;
  /** The last frame's camera and the player's flashlight, for the seen test (ep02-freight-followups D9). */
  private viewCamera: THREE.Camera | null = null;
  private viewLight: THREE.SpotLight | null = null;
  private readonly seenFrustum = new THREE.Frustum();
  private readonly seenProj = new THREE.Matrix4();
  /** Lights with an `id` (render-lighting spec: a single scripted light), with their authored colours. */
  private readonly namedLights = new Map<string, { slot: RoomRuntime['slots'][number]; color: THREE.Color; glows: THREE.Color[] }>();
  private readonly tinted = new Map<string, { slots: THREE.Color[]; glows: THREE.Color[]; sky: THREE.Color; ground: THREE.Color; intensity: number }>();
  private atmosphereReady = false;
  /** Station power (station-power spec), and what the backup look replaced on each backup light. */
  private powerState: StationPower = 'mains';
  private readonly backupSaved = new Map<PooledSlot, { color: THREE.Color; glows: THREE.Color[]; range: number; pattern: LightPattern }>();
  private readonly backupAmbient = {
    sky: new THREE.Color(BACKUP_AMBIENT.sky),
    ground: new THREE.Color(BACKUP_AMBIENT.ground),
    intensity: BACKUP_AMBIENT.intensity,
    keyColor: new THREE.Color(BACKUP_AMBIENT.keyColor),
    keyIntensity: BACKUP_AMBIENT.keyIntensity,
    exposure: 1,
    warmth: 0,
    ownCircuit: false,
  };
  /** Eye adaptation key scale, eased toward the current room's (`AmbientLook.exposure`) with the rest of its ambient. */
  private exposure = 1;
  private readonly scratch2 = new THREE.Vector3();
  private feetY = 0;
  /** Scene-specific behaviour attached once the rooms are built (`setpieces/index.ts`). */
  private readonly setPieces: SetPieceInstance[] = [];
  private readonly roomSockets: Array<Socket & { room: string }> = [];
  private readonly checkerTargets: Array<{ mesh: THREE.Mesh; origMat: THREE.Material; origUv: THREE.BufferAttribute | null }> = [];
  private checkerMat: THREE.Material | null = null;
  private checkerActive = false;
  private readonly offs: Array<() => void> = [];

  constructor(data: LevelData, deps: LevelDeps, deferBuild = false) {
    this.deps = deps;
    this.id = data.id;
    this.source = data;
    this.name = data.name ?? data.id;
    this.group.name = `level:${data.id}`;
    const rng = new Rng(`${data.id}:${data.seed}`);
    this.debug = { sockets: [], slots: [], nav: [], rooms: [], triggers: [], bounds: new THREE.Box3(), keepouts: [], wallProps: [] };
    const budget = deps.lightBudget ?? { fillLights: 8, shadowLights: 0, shadowMapSize: 1024 };
    this.lightBudget = budget;
    this.pool = new LightPool(this.group, budget.fillLights);
    // Sized again from the level's peak demand once the rooms exist (finalizeBuild -> applyLightBudget).
    this.shadowPool = new ShadowPool(this.group, budget.shadowLights, budget.shadowMapSize, budget.cookieSpots ?? 0, atlasBudget(budget, 1));
    this.hemi = new THREE.HemisphereLight(AMBIENT.normal.sky, AMBIENT.normal.ground, AMBIENT.normal.intensity);
    this.group.add(this.hemi);
    this.keyFill = new THREE.DirectionalLight(AMBIENT.normal.keyColor, AMBIENT.normal.keyIntensity);
    this.keyFill.name = 'level-key-fill';
    this.keyFill.position.set(12, 24, 16);
    this.keyFill.castShadow = false;
    this.group.add(this.keyFill);
    this.probe.name = 'level-bounce-probe';
    this.group.add(this.probe);

    const start = data.playerStart;
    this.spawn = { position: new THREE.Vector3(start.pos[0], start.pos[1] + EYE_HEIGHT, start.pos[2]), yaw: deg(start.yaw) };
    const startRoomData = data.rooms.find((r) => r.id === start.room);
    this.defaultLocation = startRoomData?.name ?? this.name;
    this.playerWorld = {
      colliders: this.collision,
      playerColliders: this.collision.forPlayer,
      surfaceAt: (x, z) => this.surfaceAt(x, this.feetY, z) ?? 'metal',
      waterDepth: (x, y, z) => this.water.depthAt(x, y, z),
    };
    this.dust = new Particulates(rng.fork('dust'), 1400, 6, 0, 4.5);
    this.group.add(this.dust.points);

    if (!deferBuild) this.buildAllSync(data, deps, rng);
  }

  /** Build a level asynchronously, yielding between room construction and per-room AO merges. */
  static async buildAsync(
    data: LevelData,
    deps: LevelDeps,
    opts?: { onProgress?: ((fraction: number, label: string) => void) | undefined; yieldTo?: () => Promise<void>; sliceMs?: number },
  ): Promise<Level> {
    const level = new Level(data, deps, true);
    const rng = new Rng(`${data.id}:${data.seed}`);
    // Advance rng fork identically to constructor's dust fork so procedural seeds match sync builds.
    rng.fork('dust');
    const slicer = opts?.sliceMs ? new TimeSlicer(opts.yieldTo ?? yieldFrame, opts.sliceMs) : undefined;
    await level.buildAllAsync(data, deps, rng, opts?.onProgress, opts?.yieldTo, slicer);
    return level;
  }

  private prepareOccupancy(data: LevelData): GridOccupancy {
    const occupancy = new GridOccupancy();
    for (const d of data.doors) {
      const claim = occupancy.claimDoor(d.id, d.cell, d.rot);
      if (!claim.ok) console.warn(`[level] ${claim.reason}`);
    }
    return occupancy;
  }

  private buildExteriorAndDoors(data: LevelData, deps: LevelDeps, rng: Rng, hull: HullBuilder): void {
    this.buildOceanLife();
    this.hull = hull.build(data.doors, deps.materials);
    this.group.add(this.hull.group);
    this.exterior = buildExterior({
      columns: this.hull.columns,
      windows: this.exteriorWindows,
      rockClearance: this.rockClearance,
      steel: deps.materials.paintDark,
      rng: rng.fork('exterior'),
      // Beams stop short of other rooms, as the ocean life does (`buildOceanLife`).
      rooms: this.rooms.map((r) => ({ id: r.data.id, cells: r.cells })),
      isolatedOcean: new Map(this.rooms.filter(r => r.data.isolatedOcean).map(r => [r.data.id, r.group])),
    });
    this.group.add(this.exterior.group);
    this.group.traverse((o) => {
      if (o.name === 'exterior-lamp') this.exteriorLampMarkers.push(o);
    });
    for (const d of data.doors) this.buildDoor(d, rng);
    const misplaced = sunkenPlacementProblems(data, this.collision);
    if (misplaced.length) throw new Error(`[level] ${data.id}: placements off a sunken floor:\n  ${misplaced.join('\n  ')}`);
    this.filterWorkSpots();
    this.initialPatterns = this.lights.items.map((it) => it.pattern);
  }

  private mergeRoom(room: RoomRuntime, ao: AoFn): void {
    runSteps(this.mergeRoomSteps(room, ao));
  }

  /** The same merge in small steps with the thread handed back between them (the title's preload). */
  private mergeRoomAsync(room: RoomRuntime, ao: AoFn, slicer: TimeSlicer): Promise<void> {
    return runStepsSliced(this.mergeRoomSteps(room, ao), slicer);
  }

  /** One path for both: a step ends after each mesh is added and at the merge's own pause points. */
  private *mergeRoomSteps(room: RoomRuntime, ao: AoFn): Generator<void, void, void> {
    for (const mesh of room.staticMeshes) {
      room.merger.addMesh(mesh);
      yield;
    }
    room.staticMeshes.length = 0;
    room.stats.materials = room.merger.materialCount;
    room.group.add(yield* room.merger.buildSteps(`room:${room.data.id}`, ao));
    // What stands in standing water fades into it with depth (standing-water spec, D5).
    if (room.data.water) addMurkTo(room.group);
    room.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        room.stats.drawCalls++;
        const g = o.geometry;
        room.stats.triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      }
    });
    this.addImportedCost(room);
  }

  /** Merge a room using a `MergeWorkerPool`, keeping `room.staticMeshes` preparation on the main thread. */
  private async mergeRoomInPool(room: RoomRuntime, pool: MergeWorkerPool): Promise<void> {
    for (const mesh of room.staticMeshes) room.merger.addMesh(mesh);
    room.staticMeshes.length = 0;
    room.stats.materials = room.merger.materialCount;
    room.group.add(await room.merger.buildInWorkerPool(`room:${room.data.id}`, pool));
    if (room.data.water) addMurkTo(room.group);
    room.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        room.stats.drawCalls++;
        const g = o.geometry;
        room.stats.triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      }
    });
    this.addImportedCost(room);
  }

  private finalizeBuild(data: LevelData, deps: LevelDeps, ao: AoFn): void {
    // Walks and anchors before the set pieces: one may look its anchors up as it attaches (the Signals wing's chair and
    // waiting-room door; without them its operator never turned and stood up into his desk, off the floor).
    for (const r of data.rooms) for (const w of r.walks ?? []) this.walks.set(w.id, w);
    for (const r of data.rooms) for (const a of r.anchors ?? []) this.anchors.set(a.id, { pos: new THREE.Vector3(...a.pos), yaw: deg(a.yaw ?? 0), room: r.id });
    this.attachSetPieces();
    this.offs.push(
      this.deps.events.on('door:rattle', ({ id, s }) => {
        if (!this.rattleDoor(id, s)) console.warn(`[level] door:rattle: no door "${id}"`);
      }),
      this.deps.events.on('level:reset', () => {
        this.resetRoomFog();
        for (const id of [...this.ambientOverrides.keys()]) this.setAmbient(id, null);
        for (const piece of this.setPieces) piece.reset?.();
        for (const d of this.dynamicProps.values()) if (d.latched) d.released = false;
        this.propTweens.clear();
        for (const r of this.doorRattles.values()) r.leaves.position.copy(r.base);
        this.doorRattles.clear();
        for (const [id, mp] of this.movableProps) {
          this.setPropTransform(id, mp.initialPos, mp.initialYaw);
          this.setPropVisible(id, mp.initialVisible);
        }
      }),
    );
    for (const door of this.doors) {
      const mb = new AoMergeBuilder();
      for (const mesh of door.staticMeshes) mb.addMesh(mesh);
      door.staticMeshes.length = 0;
      door.group.add(mb.build(`door:${door.data.id}`, ao));
    }
    // A dark vault is lit by its own lamps alone (spec scenery-creatures): no camera-room fill, no lamp through its walls,
    // and its doors' faces inside it neither (their faces in the next room stay lit).
    for (const room of this.rooms) {
      const box = this.lampBox(room.data.id);
      if (!box) continue;
      lampLitOnly(room.group, box, true);
      for (const door of this.doors) if (door.rooms.includes(room)) lampLitOnly(door.group, box, true, true);
    }
    if (deps.debugChecker) this.setDebugChecker(true);
    for (const v of data.vents ?? []) {
      const [min, max] = v.box;
      this.vents.push({ data: v, box: { min, max }, open: false, granted: false });
    }
    // Key items only; supply pickups (ammo, medkits) live in game/pickups.ts.
    for (const pk of data.pickups ?? []) if (isKeyPickup(pk)) this.buildPickup(pk);
    const examinables = data.rooms.flatMap((r) => (r.examinables ?? []).map((x) => ({ room: r.id, data: x })));
    if (examinables.length) {
      this.examinables = new ExaminableWorld(examinables, { events: deps.events, flags: () => this.flagSource?.() as Record<string, string | number | boolean> | undefined, roomGroup: (id) => this.roomById.get(id)?.group });
    }
    for (const r of data.rooms) {
      for (const n of r.npcs ?? []) {
        const a = typeof n.at === 'string' ? this.anchors.get(n.at) : null;
        let pos = a ? a.pos.clone() : new THREE.Vector3(...(n.at as [number, number, number]));
        let yaw = n.yaw !== undefined ? deg(n.yaw) : (a?.yaw ?? 0);
        let pose = n.pose;
        let spot: WorldSpot | null = null;
        if (n.spot) {
          // ADR-0029: claim the nearest free spot of the kind (seats come from kit props); lean kinds are just a pose.
          pose ??= n.spot;
          if (n.spot.startsWith('sit_')) {
            spot = this.claimSpot(r.id, n.spot, pos, n.id);
            if (spot) {
              pos = spot.pos.clone();
              if (n.yaw === undefined) yaw = spot.yaw;
            } else console.warn(`[level] npc ${n.id}: no free ${n.spot} spot within ${SPOT_REACH} m of its "at"`);
          }
        }
        this.npcList.push({
          id: n.id,
          look: n.look,
          pos,
          yaw,
          ...(pose !== undefined ? { pose } : {}),
          ...(n.transformable ? { transformable: true } : {}),
          ...(spot ? { spot: spot.id, ...(spot.seat !== undefined ? { seat: spot.seat } : {}) } : {}),
          ...(n.chat ? { chat: n.chat } : {}),
          ...(n.model ? { model: n.model } : {}),
          ...(n.roam?.length ? { roam: n.roam } : {}),
          ...(n.visualKey ? { visualKey: n.visualKey } : {}),
          ...(n.dead ? { dead: true } : {}),
          ...(n.blood ? { blood: true } : {}),
          ...(n.talk ? { talk: n.talk } : {}),
          ...(n.post ? { post: true } : {}),
          room: r.id,
        });
      }
    }
    this.checkpoints = data.checkpoints.filter((cp) => !cp.scripted).map((cp) => {
      const room = this.roomById.get(cp.room)!;
      return { id: cp.id, label: room.data.name, reached: (feet: THREE.Vector3) => this.roomAt(this.scratch2.copy(feet).setY(feet.y + 0.5)) === room };
    });
    for (const r of this.rooms) this.debug.rooms.push({ id: r.data.id, name: r.data.name, cells: r.cells });
    for (const r of this.rooms) for (const c of r.cells) this.debug.bounds.union(c);
    this.portalCuller = this.buildPortalCuller();
    this.applyLightBudget();
  }

  /** Extract the world-space portal graph from doors, glass partitions, open `visibleFrom` edges and ocean windows. */
  private buildPortalCuller(): PortalCuller {
    const ALWAYS_OPEN = (): boolean => true;

    const portals: PortalQuad[] = [];
    const fallbacks: FallbackLink[] = [];
    const oceanWindows: OceanWindowPortal[] = [];
    const roomLights = new Map<string, readonly RoomLightSphere[]>();

    // Map grid cells to their owning rooms and compute each room's union world AABB.
    const cellOwner = new Map<string, RoomRuntime>();
    const cellOwnerXZ = new Map<string, RoomRuntime>();
    const roomCells = new Map<string, Array<readonly [number, number, number]>>();
    const roomBounds = new Map<string, THREE.Box3>();
    for (const r of this.rooms) {
      const seen = new Set<string>();
      const list: Array<readonly [number, number, number]> = [];
      for (const p of r.data.pieces) {
        const cells = p.cells ?? (p.cell ? [p.cell] : []);
        for (const c of cells) {
          const key = `${c[0]},${c[1]},${c[2]}`;
          if (!seen.has(key)) {
            seen.add(key);
            list.push(c);
          }
          cellOwner.set(key, r);
          cellOwnerXZ.set(`${c[0]},${c[2]}`, r);
        }
      }
      roomCells.set(r.data.id, list);
      const box = new THREE.Box3();
      for (const c of r.cells) box.union(c);
      roomBounds.set(r.data.id, box);

      roomLights.set(
        r.data.id,
        r.slots.map((s) => ({
          position: s.position,
          range: s.range,
          active: () => s.pooled !== false && s.item.power !== 0 && s.item.pattern !== 'off',
        })),
      );
    }

    // 1. Door portals (dynamic open / see-through / porthole predicate).
    const doorEdgeKeys = new Set<string>();
    for (const d of this.doors) {
      doorEdgeKeys.add(sharedEdgeKey(d.data.cell, d.data.rot));
      const matrix = cellMatrix(d.data.cell, d.data.rot);
      const cb = d.visual.closedBox;
      const zMid = (cb.min[2] + cb.max[2]) * 0.5;
      const verts: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
        new THREE.Vector3(cb.min[0], cb.min[1], zMid).applyMatrix4(matrix),
        new THREE.Vector3(cb.max[0], cb.min[1], zMid).applyMatrix4(matrix),
        new THREE.Vector3(cb.max[0], cb.max[1], zMid).applyMatrix4(matrix),
        new THREE.Vector3(cb.min[0], cb.max[1], zMid).applyMatrix4(matrix),
      ];
      const box = quadBox(verts);
      portals.push({
        rooms: [d.rooms[0].data.id, d.rooms[1].data.id],
        verts,
        box,
        passable: () => d.open > 0.001 || d.visual.seeThrough || d.visual.porthole,
      });
      if (d.visual.seeThrough) this.glassPanes.push(box);
    }

    // 2. Glass partition portals (`wall_glass_partition` cell edges).
    const alwaysLinked = new Set<string>();
    const seenGlassEdges = new Set<string>();
    for (const r of this.rooms) {
      const floorY = r.data.floorY ?? 0;
      for (const p of r.data.pieces) {
        if (p.kit !== 'wall_glass_partition') continue;
        const rot = p.rot ?? 0;
        const [dx, dz] = edgeDir(rot);
        const cells = p.cells ?? (p.cell ? [p.cell] : []);
        for (const cell of cells) {
          const edgeKey = sharedEdgeKey(cell, rot);
          const other =
            cellOwner.get(`${cell[0] + dx},${cell[1]},${cell[2] + dz}`) ??
            cellOwnerXZ.get(`${cell[0] + dx},${cell[2] + dz}`);
          if (!other || other === r) continue;
          if (p.params?.['acoustic'] === 'sealed') this.sealedRooms.add(pairKey(r.data.id, other.data.id));
          if (seenGlassEdges.has(edgeKey)) continue;
          seenGlassEdges.add(edgeKey);
          const baseY = cell[1] * DECK_H + floorY;
          const ex = cell[0] * CELL + dx * (CELL / 2);
          const ez = cell[2] * CELL + dz * (CELL / 2);
          const verts = makeVerticalQuad(ex, ez, dx, dz, 3.9 / 2, baseY + 0.35, baseY + 2.54);
          const box = quadBox(verts);
          portals.push({
            rooms: [r.data.id, other.data.id],
            verts,
            box,
            passable: ALWAYS_OPEN,
          });
          this.glassPanes.push(box);
          alwaysLinked.add(pairKey(r.data.id, other.data.id));
        }
      }
    }

    // 3. Open `visibleFrom` boundaries (shared non-door edges -> full quad; otherwise AABB fallback).
    for (const toRoom of this.rooms) {
      for (const fromId of toRoom.data.visibleFrom ?? []) {
        const fromRoom = this.roomById.get(fromId);
        if (!fromRoom || fromRoom === toRoom) continue;
        const pk = pairKey(fromId, toRoom.data.id);
        if (alwaysLinked.has(pk)) continue;

        const mutual = fromRoom.data.visibleFrom?.includes(toRoom.data.id) ?? false;
        let sharedEdgesFound = 0;
        if (mutual) {
          const fromFloor = fromRoom.data.floorY ?? 0;
          const toFloor = toRoom.data.floorY ?? 0;
          const minFloor = Math.min(fromFloor, toFloor);
          const maxHeight = Math.max(fromRoom.height, toRoom.height);
          for (const cell of roomCells.get(fromId) ?? []) {
            for (const rot of [0, 90, 180, 270] as const) {
              const [dx, dz] = edgeDir(rot);
              const neighbor = cellOwner.get(`${cell[0] + dx},${cell[1]},${cell[2] + dz}`);
              if (neighbor !== toRoom) continue;
              const edgeKey = sharedEdgeKey(cell, rot);
              if (doorEdgeKeys.has(edgeKey)) continue;
              const ex = cell[0] * CELL + dx * (CELL / 2);
              const ez = cell[2] * CELL + dz * (CELL / 2);
              const baseY = cell[1] * DECK_H;
              const verts = makeVerticalQuad(ex, ez, dx, dz, CELL / 2, baseY + minFloor, baseY + maxHeight);
              portals.push({
                rooms: [fromId, toRoom.data.id],
                verts,
                box: quadBox(verts),
                passable: ALWAYS_OPEN,
              });
              sharedEdgesFound++;
            }
          }
          if (sharedEdgesFound > 0) {
            alwaysLinked.add(pk);
            continue;
          }
        }

        const targetBox = roomBounds.get(toRoom.data.id);
        if (targetBox && !targetBox.isEmpty()) {
          fallbacks.push({ from: fromId, to: toRoom.data.id, targetBox });
        }
      }
    }

    // 4. Exterior ocean windows (`hull.windows` -> `hull.windowViews`).
    for (const w of this.hull.windows) {
      const views = this.hull.windowViews.get(w.room);
      if (!views?.size) continue;
      const verts = makeVerticalQuad(w.x, w.z, w.dx, w.dz, w.halfWidth, w.sill, w.head);
      oceanWindows.push({
        room: w.room,
        verts,
        box: quadBox(verts),
        targets: [...views],
      });
    }

    return new PortalCuller({ portals, fallbacks, oceanWindows, roomLights });
  }

  private buildAllSync(data: LevelData, deps: LevelDeps, rng: Rng): void {
    const occupancy = this.prepareOccupancy(data);
    const hull = new HullBuilder();
    for (const [index, r] of data.rooms.entries()) this.buildRoom(r, index, rng, occupancy, hull);
    this.buildExteriorAndDoors(data, deps, rng, hull);
    const ao = colliderAo(this.collision);
    for (const room of this.rooms) this.mergeRoom(room, ao);
    this.finalizeBuild(data, deps, ao);
  }

  private async buildAllAsync(
    data: LevelData,
    deps: LevelDeps,
    rng: Rng,
    onProgress?: (fraction: number, label: string) => void,
    yieldTo: () => Promise<void> = yieldFrame,
    slicer?: TimeSlicer,
  ): Promise<void> {
    const occupancy = this.prepareOccupancy(data);
    const hull = new HullBuilder();
    const totalRooms = Math.max(1, data.rooms.length);
    for (const [index, r] of data.rooms.entries()) {
      onProgress?.((index / totalRooms) * 0.45, `Building ${r.name}…`);
      this.buildRoom(r, index, rng, occupancy, hull);
      if (slicer) await slicer.tick();
      else await yieldTo();
    }
    onProgress?.(0.48, 'Building exterior hull and doors…');
    this.buildExteriorAndDoors(data, deps, rng, hull);
    if (slicer) await slicer.tick();
    else await yieldTo();
    const ao = colliderAo(this.collision);
    if (typeof Worker !== 'undefined' && this.rooms.length > 0) {
      const pool = new MergeWorkerPool(this.collision, Math.min(4, this.rooms.length));
      let mergedCount = 0;
      try {
        await Promise.all(
          this.rooms.map(async (room) => {
            await this.mergeRoomInPool(room, pool);
            mergedCount++;
            onProgress?.(0.5 + (mergedCount / totalRooms) * 0.45, `Baking lighting: ${room.data.name}…`);
          }),
        );
      } finally {
        pool.dispose();
      }
    } else {
      for (let i = 0; i < this.rooms.length; i++) {
        const room = this.rooms[i]!;
        onProgress?.(0.5 + (i / totalRooms) * 0.45, `Baking lighting: ${room.data.name}…`);
        if (slicer) await this.mergeRoomAsync(room, ao, slicer);
        else {
          this.mergeRoom(room, ao);
          await yieldTo();
        }
      }
    }
    onProgress?.(0.97, 'Finalizing station layout…');
    this.finalizeBuild(data, deps, ao);
    onProgress?.(1, 'Station built');
  }

  // ---------------------------------------------------------------- building

  private buildRoom(r: RoomData, index: number, rng: Rng, occupancy: GridOccupancy, hull: HullBuilder): void {
    const { materials: m, registry } = this.deps;
    const height = r.height ?? ROOM_H;
    const floorY = r.floorY ?? 0;
    const preset = AMBIENT[r.atmosphere?.ambient ?? 'normal'];
    const room: RoomRuntime = {
      data: r,
      index,
      height,
      group: new THREE.Group(),
      cells: [],
      slots: [],
      ticks: [],
      staticMeshes: [],
      merger: new AoMergeBuilder(),
      ambient: {
        sky: new THREE.Color(preset.sky),
        ground: new THREE.Color(preset.ground),
        intensity: preset.intensity,
        keyColor: new THREE.Color(preset.keyColor),
        keyIntensity: preset.keyIntensity,
        exposure: ambientExposure(preset),
        warmth: preset.warmth ?? 0,
        ownCircuit: preset.ownCircuit === true,
      },
      fog: new THREE.Color(r.atmosphere?.fog ?? DEFAULT_FOG),
      fogDensity: r.atmosphere?.fogDensity ?? DEFAULT_FOG_DENSITY,
      visible: true,
      stats: { drawCalls: 0, triangles: 0, materials: 0 },
    };
    room.group.name = `room:${r.id}`;
    this.group.add(room.group);
    this.rooms.push(room);
    this.roomById.set(r.id, room);
    if (r.fogVolume) {
      const fv = new FogVolumeState({
        room: r.id,
        min: r.fogVolume.min,
        max: r.fogVolume.max,
        density: r.fogVolume.density ?? 0.42,
        heightFalloff: r.fogVolume.heightFalloff ?? 2.4,
        ambient: r.fogVolume.ambient ?? 0.012,
        ...(r.fogVolume.color !== undefined ? { color: r.fogVolume.color } : {}),
        ...(r.fogVolume.profile !== undefined ? { profile: r.fogVolume.profile } : {}),
        ...(r.fogVolume.bank !== undefined ? { bank: r.fogVolume.bank } : {}),
        ...(r.fogVolume.haze !== undefined ? { haze: r.fogVolume.haze } : {}),
        ...(r.fogVolume.startScale !== undefined ? { startScale: r.fogVolume.startScale } : {}),
        ...(r.fogVolume.maxOpacity !== undefined ? { maxOpacity: r.fogVolume.maxOpacity } : {}),
      });
      this.fogVolumeByRoom.set(r.id, fv);
      this.fogVolumeList.push(fv);
      if (fv.profile === 'smoke') {
        const layers = new SmokeLayers(fv);
        room.group.add(layers.group);
        this.smokeLayers.push({ layers, room });
      }
    }

    const cellKeys = new Set<string>();
    const rawSlots: RawSlot[] = [];
    const fixtures = new FixtureSources();
    // The room's plain and panelled wall tiles: a wall decal stands in front of the relief of the tile it lies on.
    const decalTiles: DecalWallTile[] = [];
    for (const piece of r.pieces) {
      const cells = piece.cells ?? (piece.cell ? [piece.cell] : []);
      for (const cell of cells) {
        const rot = piece.rot ?? 0;
        if (piece.kit.startsWith('wall_')) {
          const claim = occupancy.claimWall(r.id, piece.kit, cell, rot);
          if (!claim.ok) {
            console.warn(`[level] skipping overlapping wall: ${claim.reason}`);
            continue;
          }
        }
        // A sunken room (level-kit spec) builds every piece from `floorY`, one ceiling-height taller, so the
        // ceiling stays at `height` and walls reach down to the floor without a seam at deck level.
        const matrix = floorY !== 0 ? new THREE.Matrix4().makeTranslation(0, floorY, 0).multiply(cellMatrix(cell, rot)) : cellMatrix(cell, rot);
        const params: PieceParams = { height: height - floorY, ...((r.palette ?? r.area) !== undefined ? { area: r.palette ?? r.area } : {}), ...(piece.params ?? {}) };
        const xz = [cell[0] - (r.translation?.[0] ?? 0) / CELL, cell[2] - (r.translation?.[2] ?? 0) / CELL];
        const tile = piece.kit + '@' + xz.join(',') + '/' + rot;
        const stream = detailStream(rng, `${r.id}:${piece.kit}:${cell.join(',')}`, r.location && r.location + ':' + tile);
        const out = registry.create(piece.kit, params, stream, m);
        if (r.location) fixtures.add(tile, rawSlots.length, rawSlots.length + out.lightSlots.length);
        const hullHeight = (piece.kit.startsWith('wall_') || piece.kit.startsWith('ceiling')) && typeof params.height === 'number' ? params.height : height - floorY;
        if (piece.kit.startsWith('wall_') && piece.kit !== 'wall_glass_partition') {
          decalTiles.push({ toLocal: matrix.clone().invert(), style: piece.kit === 'wall_plain' || piece.kit === 'wall_vent' ? 'plain' : 'panel', height: hullHeight });
        }
        if (r.hull !== false) hull.addPiece(r.id, cell, piece.kit, rot, hullHeight, out.sockets, floorY);
        for (const k of out.keepouts ?? []) {
          const box = new THREE.Box3(new THREE.Vector3(...k.min), new THREE.Vector3(...k.max)).applyMatrix4(matrix);
          this.debug.keepouts.push({ room: r.id, source: `${piece.kit}@${cell.join(',')}`, box });
        }
        this.integrate(room, out, matrix, deg(rot), rawSlots);
        const key = cell.join(',');
        if (!cellKeys.has(key)) {
          cellKeys.add(key);
          const x = cell[0] * CELL;
          const y = cell[1] * DECK_H;
          const z = cell[2] * CELL;
          room.cells.push(new THREE.Box3(new THREE.Vector3(x - 2, y + floorY - 0.5, z - 2), new THREE.Vector3(x + 2, y + Math.max(height, CORRIDOR_H), z + 2)));
        }
      }
    }
    if (r.hull !== false && r.layout) hull.addOpenSides(r.layout);
    if (r.water) {
      const cells = [...cellKeys].map((k) => {
        const [cx, , cz] = k.split(',').map(Number) as [number, number, number];
        return { minX: cx * CELL - 2, maxX: cx * CELL + 2, minZ: cz * CELL - 2, maxZ: cz * CELL + 2 };
      });
      const body = new WaterBody({ room: r.id, level: r.water.level, floor: r.water.floor ?? floorY, cells });
      this.water.add(body);
      const surface = new WaterSurface(body);
      this.waterSurfaces.set(r.id, surface);
      room.group.add(surface.mesh);
      room.ticks.push((t) => surface.update(t));
      if (r.water.junk?.length) {
        const junk = new FloatingJunk(r.water.junk, surface.uniforms);
        room.group.add(junk.group);
        room.ticks.push(() => junk.update(body.level));
      }
    }
    for (const [pi, prop] of (r.props ?? []).entries()) {
      const ry = deg(prop.rot ?? 0);
      const matrix = at(prop.pos[0], prop.pos[1], prop.pos[2], 0, ry, 0);
      if (prop.kit === 'pa_speaker' && typeof prop.params?.intercom === 'string') {
        const sources = typeof prop.params.sources === 'string' ? prop.params.sources.split('|').filter((s) => s !== '') : [];
        this.intercomGrilles.push({ id: prop.params.intercom, room: r.id, sources, position: grillePosition(matrix), level: typeof prop.params.level === 'number' ? prop.params.level : 1 });
      }
      if (prop.kit === 'pa_speaker' && typeof prop.params?.id === 'string') {
        const adjacentRoom = prop.params.serves;
        this.paSpeakers.push({ id: prop.params.id, room: r.id, position: grillePosition(matrix),
          ...(typeof adjacentRoom === 'string' ? { adjacentRoom } : {}) });
      }
      const params: PieceParams = { ceiling: height - prop.pos[1], ...((r.palette ?? r.area) !== undefined ? { area: r.palette ?? r.area } : {}), ...(prop.params ?? {}), ...(this.deps.reducedGore && prop.kit === 'blood_decal' ? { reducedGore: true } : {}) };
      // A door sign reads the far room's wing and name from the level data, so a rename needs no other edit (D5).
      if (prop.kit === 'door_sign') Object.assign(params, resolveDoorSign(this.source, r.id, prop.params?.['door']));
      const buildProp = (): PieceOutput => registry.create(prop.kit, params, detailStream(rng, `${r.id}:${prop.kit}:${prop.pos.join(',')}`, prop.visualKey), m);
      const out = prop.kit === 'blood_decal' && params['surface'] === 'wall' ? withWallDecalLookup(wallDecalLookup(decalTiles, matrix), buildProp) : buildProp();
      // Burnt (level-kit "A charred prop", ep02-lobby-fire-redo D9): remapped before the room merges it.
      if (prop.charred) charPiece(out, this.charredMaterials);
      if (WALL_MOUNTED_PROPS.includes(prop.kit)) {
        // One box per mesh: a prop's overall bounds would join its wall bracket to its face and flag trim it only sits in front of.
        out.object.updateMatrixWorld(true);
        const boxes: THREE.Box3[] = [];
        out.object.traverse((c) => {
          if (c instanceof THREE.Mesh) boxes.push(new THREE.Box3().setFromObject(c).applyMatrix4(matrix));
        });
        const id = typeof prop.params?.['id'] === 'string' ? `:${prop.params['id']}` : '';
        this.debug.wallProps.push({ room: r.id, source: `${prop.kit}${id}@${prop.pos.join(',')}`, boxes });
      }
      (out.spots ?? []).forEach((s, i) => {
        this.spotList.push({
          id: `${r.id}:${pi}:${i}`,
          room: r.id,
          group: `${r.id}:${pi}`,
          kind: s.kind,
          pos: new THREE.Vector3(...s.pos).applyMatrix4(matrix),
          yaw: Math.atan2(Math.sin(s.yaw + ry), Math.cos(s.yaw + ry)),
          ...(s.seat !== undefined ? { seat: s.seat + prop.pos[1] } : {}),
          taken: null,
        });
      });
      if (prop.dynamic) {
        // A physics prop (adopt-physics-engine D11): keep the whole piece as one movable group, out of the room merge,
        // so its meshes and collision boxes follow its rigid body.
        const id = typeof prop.params?.['id'] === 'string' ? prop.params['id'] : `${r.id}:${prop.kit}:${pi}`;
        const grp = new THREE.Group();
        grp.name = `prop:${id}`;
        grp.userData['propId'] = id;
        grp.userData.dynamic = true;
        for (const child of [...out.object.children]) grp.add(child);
        out.object.add(grp);
        this.dynamicProps.set(id, { mass: prop.dynamic.mass, loose: prop.dynamic.loose === true, kinematic: prop.dynamic.kinematic === true, sound: prop.dynamic.sound ?? null, room: r.id });
        this.offs.push(this.casters.add(new RigidCaster(grp)));
      }
      if (prop.after) {
        const id = typeof prop.params?.['id'] === 'string' ? prop.params['id'] : `${r.id}:${prop.kit}:${pi}`;
        const q = prop.after.quat;
        const rotation = q?.length === 4 ? new THREE.Quaternion(q[0], q[1], q[2], q[3]).normalize() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
        const list = this.afterPoses.get(prop.after.group) ?? [];
        list.push({ id, pos: new THREE.Vector3(...prop.after.pos), rotation });
        this.afterPoses.set(prop.after.group, list);
      }
      // Shown by a flag (level-kit "Props shown by a flag", openspec ep02-wing-breach D5): out of the room merge as its own
      // group, its sounds and collision following it.
      const gated = prop.shownWhen !== undefined || prop.hiddenWhen !== undefined ? this.gateProp(r.id, prop, out) : null;
      const staticBefore = room.staticMeshes.length;
      const usesBefore = this.pieceInteractions.length;
      if (prop.member) fixtures.add(prop.member, rawSlots.length, rawSlots.length + out.lightSlots.length);
      const added = this.integrate(room, out, matrix, ry, rawSlots);
      if (gated) {
        this.finishGatedProp(gated, added);
        // Used only while drawn (level-kit "A prop shown by a flag is used only while shown", openspec ep02-jay-pass D10).
        for (const pi of this.pieceInteractions.slice(usesBefore)) {
          const own = pi.spec.enabled;
          const group = gated.group;
          pi.spec = { ...pi.spec, enabled: own ? () => group.visible && own() : () => group.visible };
        }
      }
      const highlightId = prop.id ?? (typeof prop.params?.['id'] === 'string' ? prop.params['id'] : undefined);
      if (highlightId !== undefined && this.deps.highlights?.has(`prop:${highlightId}`)) {
        // A readable page stops glowing once read; a prop shown by a flag glows through its own group, so only while drawn.
        const doc = prop.kit === 'document' && typeof prop.params?.['doc'] === 'string' ? prop.params['doc'] : undefined;
        this.keepHighlight(`prop:${highlightId}`, room, staticBefore, out.object, highlightId, gated?.group, doc === undefined ? undefined : `read:${doc}`);
      }
    }

    // Claim light slots.
    const claimed = new Set<number>();
    const swingRefs: Array<{ ref: null | { position: THREE.Vector3 } }> = [];
    for (const [li, light] of (r.lights ?? []).entries()) {
      let idx = -1;
      if (light.mount) idx = fixtures.resolve(light.mount, rawSlots, claimed);
      else if (typeof light.slot === 'number') idx = light.slot < rawSlots.length && !claimed.has(light.slot) ? light.slot : -1;
      else {
        const kind = light.slot;
        idx = rawSlots.findIndex((s, i) => !claimed.has(i) && (kind === 'auto' || s.kind === kind));
      }
      if (idx < 0) {
        console.warn(`[level] ${r.id} lights[${li}]: no free slot for "${light.slot}" (room has ${rawSlots.length})`);
        continue;
      }
      claimed.add(idx);
      const slot = rawSlots[idx]!;
      const def = SLOT_DEFAULTS[slot.kind];
      const color = new THREE.Color(light.color ?? def.color);
      const emissiveBase = light.emissive ?? def.emissive;
      const shaftBase = light.shaft ?? (slot.kind === 'ceiling' ? 0.05 : 0);
      const drop = light.drop ?? def.drop;
      const glow = fixtureMaterial(color, emissiveBase);
      const mesh = new THREE.Mesh(glowGeometry(slot.kind), glow);
      mesh.position.copy(slot.pos);
      mesh.rotation.y = slot.ry;
      room.group.add(mesh);
      // A moving prop's or live-tracked light keeps its pooled light but not the flat diffuser plate.
      if (slot.owner || slot.follow || slot.embedded) mesh.visible = false;
      const followers: THREE.Object3D[] = slot.owner ? [mesh] : [];
      if (slot.swing) {
        // A swinging fixture: its glow rides a pivot and its pooled light follows (flooded-tunnel spec).
        const sw = slot.swing;
        const pivot = new THREE.Group();
        pivot.position.copy(sw.pivot);
        pivot.rotation.order = 'YXZ';
        pivot.rotation.y = slot.ry;
        room.group.add(pivot);
        pivot.attach(mesh);
        const swingSlot = { ref: null as null | { position: THREE.Vector3 } };
        room.ticks.push((t) => {
          pivot.rotation.x = swingAngle(sw, t);
          pivot.updateMatrixWorld(true);
          if (swingSlot.ref) mesh.getWorldPosition(swingSlot.ref.position).y -= drop;
        });
        swingRefs.push(swingSlot);
        // Knockable (shadow-rich-rooms D6): its rest point, and the direction a positive knock swings it.
        if (sw.jolt) this.swingers.push({ room: r.id, swing: sw, rest: slot.pos.clone(), along: new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), slot.ry) });
      }
      const shafts: ShaftUniforms[] = [];
      if (slot.kind === 'ceiling' && shaftBase > 0) {
        // A shaft stops at the floor, or at the surface of standing water (standing-water spec: murk hides what is under it).
        const len = Math.min(slot.pos.y - 0.15 - (r.water ? Math.max(r.water.level, floorY) : floorY), 3.2);
        const shaft = createShaft(0.55, 1.6, len, color);
        shaft.mesh.position.set(slot.pos.x, slot.pos.y - 0.04 - len / 2, slot.pos.z);
        shaft.mesh.rotation.y = slot.ry;
        room.group.add(shaft.mesh);
        if (slot.owner) followers.push(shaft.mesh);
        room.ticks.push((t) => {
          shaft.uniforms.uTime.value = t;
        });
        shafts.push(shaft.uniforms);
      }
      const emissives = slot.emissive ? [glow, slot.emissive] : [glow];
      const item = this.lights.add({
        name: `${r.id} #${idx} ${slot.kind}`,
        light: null,
        base: light.intensity ?? def.intensity,
        pattern: light.pattern,
        seed: light.visualKey ? hashString(light.visualKey) : 17 + index * 101 + idx * 31,
        emissives,
        emissiveBase,
        shafts,
        shaftBase,
        ...(slot.gate ? { gate: slot.gate } : {}),
      });
      const initialAim = slot.aim ?? (slot.follow && (slot.followAim || slot.aimFrom) ? new THREE.Vector3(0, -1, 0) : undefined);
      room.slots.push({
        item,
        position: slot.pos.clone().setY(slot.pos.y - drop),
        color,
        range: light.range ?? def.range,
        priority: 0,
        kind: slot.kind,
        ...(light.pool === false ? { pooled: false } : {}),
        ...(light.shadow === true ? { shadow: true } : {}),
        ...(light.cookie ? { cookie: light.cookie } : {}),
        ...(light.backup === true ? { backup: true } : {}),
        ...(light.ownColor === true ? { ownColor: true } : {}),
        ...(light.backupScale !== undefined ? { backupScale: light.backupScale, backup: true } : {}),
        ...(initialAim ? { aim: initialAim } : {}),
        ...(slot.cone !== undefined ? { cone: slot.cone } : {}),
        ...(slot.fill ? { fill: slot.fill } : {}),
        ...(slot.optics ? { optics: slot.optics } : {}),
        ...(light.priority ? { shadowRank: light.priority } : {}),
        score: 0,
      });
      if (slot.swing) swingRefs.at(-1)!.ref = room.slots[room.slots.length - 1]!;
      if (slot.follow) {
        const pooled = room.slots[room.slots.length - 1]!;
        const target = slot.follow;
        const aimNode = slot.aimFrom ?? target;
        const trackAim = slot.followAim === true || slot.aimFrom !== undefined;
        const syncFollow = (): void => {
          target.updateWorldMatrix(true, false);
          target.getWorldPosition(pooled.position);
          if (drop !== 0) pooled.position.y -= drop;
          if (trackAim && pooled.aim) {
            if (aimNode !== target) aimNode.updateWorldMatrix(true, false);
            pooled.aim.set(0, -1, 0).transformDirection(aimNode.matrixWorld).normalize();
          }
        };
        syncFollow();
        room.ticks.push(syncFollow);
      }
      if (slot.owner) {
        // A cabin light rides with its prop: setPropTransform shifts the glow, the shaft and the pooled light together.
        const pooled = room.slots[room.slots.length - 1]!;
        const list = this.propLights.get(slot.owner) ?? [];
        list.push({ objects: followers.map((object) => ({ object, base: object.position.clone() })), slotPos: pooled.position, slotBase: pooled.position.clone() });
        this.propLights.set(slot.owner, list);
      }
      if (light.sparks) this.sparkers.push({ room, position: room.slots[room.slots.length - 1]!.position, light: item, prev: 1 });
      if (light.id) {
        if (this.namedLights.has(light.id)) console.warn(`[level] light id "${light.id}" is used twice`);
        const s = room.slots[room.slots.length - 1]!;
        this.namedLights.set(light.id, { slot: s, color: s.color.clone(), glows: s.item.emissives.map((m) => m.emissive.clone()) });
      }
    }
    rawSlots.forEach((s, i) => {
      this.debug.slots.push({ pos: s.pos.clone(), kind: s.kind, claimed: claimed.has(i) });
      if (!claimed.has(i) && !s.owner && !s.follow && !s.embedded) {
        // A dead fixture: dark diffuser, merged with the room. (A moving prop's own unclaimed fixture stays out: it would be left behind.)
        const dead = glowGeometry(s.kind);
        room.merger.add(dead, this.deps.materials.black, at(s.pos.x, s.pos.y, s.pos.z, 0, s.ry, 0));
      }
    });

    for (const t of r.triggers ?? []) {
      const box = new THREE.Box3(new THREE.Vector3(...t.box[0]), new THREE.Vector3(...t.box[1]));
      this.triggers.push({ data: t, room, box, inside: false, fired: false });
      this.debug.triggers.push(box);
    }

    // Batch 3D exterior ocean life (fish + bubbles/plankton) once per windowed room (1 Mesh + 1 Points).
    const oceanMarkers: THREE.Object3D[] = [];
    const oceanZones: OceanZone[] = [];
    room.group.updateMatrixWorld(true);
    for (const child of room.group.children) {
      const clearance = child.userData['rockClearance'];
      if (clearance instanceof THREE.Box3) this.rockClearance.push(clearance.clone().applyMatrix4(child.matrixWorld));
      const meta = child.userData['oceanZone'] as { width: number; depth: number; flicker?: boolean; floodlights?: boolean } | undefined;
      if (!meta) continue;
      oceanMarkers.push(child);
      // `floodlights: false`: a piece that lights its own water (the Conservatory dome) wants the fish, not the hull's lamps.
      if (meta.floodlights !== false) this.exteriorWindows.push({ room: r.id, matrix: child.matrixWorld.clone(), width: meta.width, flicker: meta.flicker === true });
      this.exteriorRooms.add(r.id);
      oceanZones.push({ matrix: child.matrixWorld.clone(), width: meta.width, depth: meta.depth });
    }
    for (const mk of oceanMarkers) room.group.remove(mk);
    // Built once every room's cells are known (`buildOceanLife`); the rng is forked here so the draws stay as they were.
    if (oceanZones.length) this.pendingOcean.push({ room, zones: oceanZones, rng: rng.fork(`${r.id}:ocean`) });
  }

  /**
   * Fish and specks outside each windowed room's glass, kept out of every other room's cells: a window's water
   * reaches up to 8.5 m out, and a room built beside it (the Signals Exchange beside the skybridge) would
   * otherwise have fish swimming through it (exterior-ocean: ocean life outside real windows only).
   */
  private buildOceanLife(): void {
    for (const { room, zones, rng } of this.pendingOcean) {
      const keepOut = room.data.isolatedOcean ? [] : this.rooms.filter((o) => o !== room).flatMap((o) => o.cells);
      const ocean = createOceanLife(zones, rng, keepOut);
      room.group.add(ocean.group);
      room.ticks.push((t) => ocean.update(t));
    }
    this.pendingOcean.length = 0;
  }

  /** Activity spots (ADR-0029) in world space, optionally for one room. Read-only views: `taken` names the NPC holding it. */
  spots(roomId?: string): readonly Readonly<WorldSpot>[] {
    return roomId ? this.spotList.filter((s) => s.room === roomId) : this.spotList;
  }

  /** Discard work_* spots that fall outside their room cells or clip walls/props (minimum 0.28 m clearance). */
  private filterWorkSpots(): void {
    const clearR = 0.28;
    const hits: Collider[] = [];
    let write = 0;
    for (let i = 0; i < this.spotList.length; i++) {
      const s = this.spotList[i]!;
      if (!s.kind.startsWith('work_')) {
        this.spotList[write++] = s;
        continue;
      }
      const room = this.roomById.get(s.room);
      if (!room) continue;
      const probe = new THREE.Vector3(s.pos.x, s.pos.y + 0.5, s.pos.z);
      if (!room.cells.some((c) => c.containsPoint(probe))) continue;
      hits.length = 0;
      this.collision.find(s.pos.x - clearR, s.pos.z - clearR, s.pos.x + clearR, s.pos.z + clearR, hits);
      let blocked = false;
      for (const c of hits) {
        if (c.maxY <= s.pos.y + 0.12 || c.minY >= s.pos.y + 1.75) continue;
        const cx = Math.max(c.minX, Math.min(s.pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(s.pos.z, c.maxZ));
        if (Math.hypot(s.pos.x - cx, s.pos.z - cz) < clearR) {
          blocked = true;
          break;
        }
      }
      if (!blocked) this.spotList[write++] = s;
    }
    this.spotList.length = write;
  }

  /** Positional looping sound emitters declared by level props, in world space. */
  soundLoops(): readonly WorldSoundLoop[] {
    return this.soundLoopList;
  }

  /** The nearest free spot of `kind` in the room within SPOT_REACH of `near` (XZ), marked as taken by `by`. */
  private claimSpot(room: string, kind: SpotKind, near: THREE.Vector3, by: string): WorldSpot | null {
    let best: WorldSpot | null = null;
    let bestD = SPOT_REACH;
    for (const s of this.spotList) {
      if (s.room !== room || s.kind !== kind || s.taken) continue;
      const d = Math.hypot(s.pos.x - near.x, s.pos.z - near.z);
      if (d <= bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) best.taken = by;
    return best;
  }

  /** World-space floor, wall, and door sockets collected from built kit pieces. */
  sockets(roomId?: string, kind?: SocketKind): Array<Socket & { room: string }> {
    return this.roomSockets.filter((s) => (!roomId || s.room === roomId) && (!kind || s.kind === kind));
  }

  /**
   * Snap a 3D model onto a named room socket at true-to-life FPS scale and attach it to the room.
   * Returns true when the socket and room exist.
   */
  snapModelToSocket(model: THREE.Object3D, roomId: string, socketName: string, options?: SnapOptions): boolean {
    const room = this.roomById.get(roomId);
    const socket = this.roomSockets.find((s) => s.room === roomId && s.name === socketName);
    if (!room || !socket) return false;
    snapModelToSocket(model, socket, options);
    room.group.add(model);
    return true;
  }

  get debugCheckerEnabled(): boolean {
    return this.checkerActive;
  }

  /** Toggle the uniform 1 m UV debug checkerboard material across all static procedural room & doorframe geometry. */
  setDebugChecker(enabled: boolean): void {
    if (enabled === this.checkerActive) return;
    if (!this.checkerTargets.length) {
      const collect = (group: THREE.Group): void => {
        group.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const mat = Array.isArray(o.material) ? o.material[0] : o.material;
          if (!mat || mat.transparent) return;
          if (mat instanceof THREE.MeshStandardMaterial && mat.emissiveIntensity > 0.5 && mat.color.getHex() === 0) return;
          const uv = o.geometry.getAttribute('uv');
          const origUv = uv instanceof THREE.BufferAttribute ? uv.clone() : null;
          this.checkerTargets.push({ mesh: o, origMat: mat, origUv });
        });
      };
      for (const room of this.rooms) collect(room.group);
      for (const door of this.doors) collect(door.group);
      collect(this.hull.group);
    }
    this.checkerMat ??= withVertexColors(createDebugCheckerMaterial());
    this.checkerActive = enabled;
    for (const t of this.checkerTargets) {
      if (enabled) {
        applyWorldMeterUvs(t.mesh.geometry, 1);
        t.mesh.material = this.checkerMat;
      } else {
        if (t.origUv) t.mesh.geometry.setAttribute('uv', t.origUv.clone());
        t.mesh.material = t.origMat;
      }
    }
  }

  /** Attach every set piece to the built rooms (content-layout spec: scene behaviour lives outside `Level`). */
  private attachSetPieces(): void {
    const handle: SetPieceLevel = {
      id: this.id,
      materials: this.deps.materials,
      events: this.deps.events,
      roomGroup: (id) => this.roomGroup(id),
      stageGroup: () => this.group,
      anchor: (id) => this.anchor(id),
      navGraph: () => this.navGraph(),
      colliders: this.collision,
      setPropTransform: (id, pos, yaw) => this.setPropTransform(id, pos, yaw),
      resetPropGroup: (group) => {
        for (const { id } of this.afterPoses.get(group) ?? []) {
          const mp = this.movableProps.get(id);
          if (mp) this.setPropTransform(id, mp.initialPos, mp.initialYaw);
        }
      },
      setLight: (id, pattern, tint, power) => this.setLight(id, pattern, tint, power),
      setWaterLevel: (room, level, seconds = 0) => {
        const body = this.water.room(room);
        if (!body) return false;
        body.setLevel(level, seconds);
        return true;
      },
      disturbWater: (room, x, z, radius, strength) => {
        this.water.room(room)?.disturb(x, z, radius, strength);
      },
      setFogVolume: (room, scale, seconds = 0) => this.setFogVolume(room, scale, seconds),
      setRoomFog: (room, density, seconds = 0, color) => this.setRoomFog(room, density, seconds, color),
      setAmbient: (room, preset) => this.setAmbient(room, preset),
      seen: (centre, radius) => this.seenByPlayer(centre, radius),
      onScreen: (centre, radius) => this.playerView()?.frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(centre.x, centre.y, centre.z), radius)) ?? false,
      lightAt: (p) => this.lightAt(p),
      setDoor: (id, state) => this.setDoor(id, state),
    };
    for (const piece of SET_PIECES) {
      const instance = piece.attach(handle);
      if (instance) this.setPieces.push(instance);
    }
  }

  /** Creature kill attackers the set pieces lend the NPC director, by kill id (stalker-motion-and-kills D8). */
  killAttackers(): Array<{ id: string; get(): KillAttacker | null }> {
    return this.setPieces.flatMap((p) => [...(p.killAttackers?.() ?? [])]);
  }

  /** Hand loaded body models to any set piece that mounts imported creature geometry. */
  setBodyModels(models: SetPieceBodyModels): void {
    for (const piece of this.setPieces) piece.setBodyModels?.(models);
  }

  /** Hand the set pieces the physics they may use, once it has loaded with interaction on (null: none). */
  setPhysics(physics: SetPiecePhysics | null): void {
    for (const piece of this.setPieces) piece.setPhysics?.(physics);
  }

  setDebris(backend: DebrisBackend | null): void {
    for (const piece of this.setPieces) piece.setDebris?.(backend);
  }

  /** Hand the set pieces ragdolls, once physics has loaded with the `ragdoll` switch on (null: none); see `SetPieceRagdolls`. */
  setRagdolls(ragdolls: SetPieceRagdolls | null): void {
    for (const piece of this.setPieces) piece.setRagdolls?.(ragdolls);
  }

  /** Hand the set pieces the session's people once they are built (null: none); see `SetPieceActors`. */
  setSetPieceActors(actors: SetPieceActors | null): void {
    for (const piece of this.setPieces) piece.setActors?.(actors);
  }

  /** Hand the set pieces the enemies they may run themselves (null: none); see `SetPieceEnemies`. */
  setSetPieceEnemies(enemies: SetPieceEnemies | null): void {
    for (const piece of this.setPieces) piece.setEnemies?.(enemies);
  }

  /** Place a piece: dynamic parts join the room group, static meshes wait for merging. */
  private integrate(room: RoomRuntime, out: PieceOutput, matrix: THREE.Matrix4, ry: number, slots: RawSlot[]): Collider[] {
    const obj = out.object;
    obj.applyMatrix4(matrix);
    obj.updateMatrixWorld(true);
    let movableObj: { id: string; object: THREE.Object3D } | null = null;
    for (const child of [...obj.children]) {
      if (child.userData.dynamic) {
        room.group.attach(child);
        if (typeof child.userData['propId'] === 'string') movableObj = { id: child.userData['propId'], object: child };
        child.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            const mat = Array.isArray(c.material) ? c.material[0] : c.material;
            if (c.name.startsWith('seabed')) return; // far outside the glass: no shadow pass
            c.castShadow = c.userData['noShadow'] !== true && !!mat && !mat.transparent && !(mat instanceof THREE.MeshStandardMaterial && mat.emissiveIntensity > 0.5 && mat.color.getHex() === 0);
            c.receiveShadow = true;
          }
        });
      } else if (child instanceof THREE.Mesh) {
        room.staticMeshes.push(child);
      } else {
        // GLB subtree: merge its meshes.
        child.traverse((c) => {
          if (c instanceof THREE.Mesh) room.staticMeshes.push(c);
        });
      }
    }
    // A loose prop (design D14) keeps its boxes for its rigid body only: movement never sees it.
    const loose = movableObj !== null && this.dynamicProps.get(movableObj.id)?.loose === true;
    const addedColliders = loose ? [] : this.addColliders(out, matrix, `room:${room.data.id}`);
    if (movableObj) {
      movableObj.object.rotation.order = 'YXZ';
      movableObj.object.rotation.set(0, ry, 0);
      movableObj.object.updateMatrixWorld(true);
      this.movableProps.set(movableObj.id, {
        object: movableObj.object,
        yaw: ry,
        initialPos: movableObj.object.position.clone(),
        initialYaw: ry,
        initialVisible: movableObj.object.visible,
        localColliders: out.colliders.map((c) => ({ min: [...c.min], max: [...c.max], ...(c.acoustic ? { acoustic: c.acoustic } : {}) })),
        colliders: addedColliders.slice(0, out.colliders.length),
      });
      if (!this.dynamicProps.has(movableObj.id)) {
        this.offs.push(this.casters.add(new RigidCaster(movableObj.object)));
      }
    }
    for (const lp of out.latchedProps ?? []) {
      lp.object.rotation.order = 'YXZ';
      lp.object.updateMatrixWorld(true);
      const basePos = lp.object.position.clone();
      const baseQuat = lp.object.quaternion.clone();
      // The room floor, not the piece origin (a battery dock hangs on the wall). Cell boxes reach 0.5 m below their floor.
      const floorY = room.cells[0] ? room.cells[0].min.y + 0.5 : new THREE.Vector3(0, 0, 0).applyMatrix4(matrix).y;
      this.movableProps.set(lp.id, {
        object: lp.object,
        yaw: ry,
        initialPos: basePos.clone(),
        initialYaw: ry,
        initialVisible: lp.object.visible,
        localColliders: lp.localColliders.map((c) => ({ min: [...c.min], max: [...c.max] })),
        colliders: [],
      });
      const dyn = { mass: lp.mass, loose: true, kinematic: true, latched: true, released: false, sound: lp.sound, room: room.data.id };
      this.dynamicProps.set(lp.id, dyn);
      this.offs.push(this.casters.add(new RigidCaster(lp.object)));
      lp.bind({
        basePos,
        baseQuat,
        baseYaw: ry,
        floorY,
        release: (localImpulse, localSpin) => {
          if (!this.latchedOps) return false;
          const imp = new THREE.Vector3(...localImpulse).applyQuaternion(baseQuat);
          const spin = new THREE.Vector3(...localSpin).applyQuaternion(baseQuat);
          const ok = this.latchedOps.release(lp.id, { x: imp.x, y: imp.y, z: imp.z }, { x: spin.x, y: spin.y, z: spin.z });
          if (ok) dyn.released = true;
          return ok;
        },
        placeAtObject: () => {
          dyn.released = true;
          lp.object.updateMatrixWorld(true);
          const pos = new THREE.Vector3();
          const quat = new THREE.Quaternion();
          lp.object.matrixWorld.decompose(pos, quat, new THREE.Vector3());
          this.latchedOps?.place(lp.id, { x: pos.x, y: pos.y, z: pos.z }, { x: quat.x, y: quat.y, z: quat.z, w: quat.w });
        },
        latchAtObject: () => {
          dyn.released = false;
          lp.object.updateMatrixWorld(true);
          const pos = new THREE.Vector3();
          const quat = new THREE.Quaternion();
          lp.object.matrixWorld.decompose(pos, quat, new THREE.Vector3());
          this.latchedOps?.latch(lp.id, { x: pos.x, y: pos.y, z: pos.z }, { x: quat.x, y: quat.y, z: quat.z, w: quat.w });
        },
      });
    }
    for (const s of out.lightSlots) {
      const pos = new THREE.Vector3(...s.pos).applyMatrix4(matrix);
      const owner = { ...(movableObj ? { owner: movableObj.id } : {}), ...(s.embedded ? { embedded: true } : {}) };
      const aim = s.aim ? { aim: new THREE.Vector3(...s.aim).transformDirection(matrix).normalize() } : {};
      const follow = s.follow ? { follow: s.follow } : {};
      const followAim = s.followAim ? { followAim: true } : {};
      const aimFrom = s.aimFrom ? { aimFrom: s.aimFrom } : {};
      const emissive = s.emissive ? { emissive: s.emissive } : {};
      const gate = s.gate ? { gate: s.gate } : {};
      const cone = { ...(s.cone !== undefined ? { cone: s.cone, ...(s.fill ? { fill: s.fill } : {}) } : {}), ...(s.optics ? { optics: s.optics } : {}) };
      slots.push(
        s.swing
          ? { pos, kind: s.kind, ry: s.ry + ry, ...owner, ...aim, ...follow, ...followAim, ...aimFrom, ...emissive, ...gate, ...cone, swing: { ...s.swing, pivot: new THREE.Vector3(...s.swing.pivot).applyMatrix4(matrix) } }
          : { pos, kind: s.kind, ry: s.ry + ry, ...owner, ...aim, ...follow, ...followAim, ...aimFrom, ...emissive, ...gate, ...cone },
      );
    }
    for (const s of out.sockets) {
      const pos = new THREE.Vector3(...s.pos).applyMatrix4(matrix);
      const dir = new THREE.Vector3(...s.dir).transformDirection(matrix);
      this.debug.sockets.push({ pos, dir });
      this.roomSockets.push({
        room: room.data.id,
        name: s.name,
        pos: [pos.x, pos.y, pos.z],
        dir: [dir.x, dir.y, dir.z],
        ...(s.kind ? { kind: s.kind } : {}),
      });
    }
    for (const n of out.navNodes) this.debug.nav.push(new THREE.Vector3(...n.pos).applyMatrix4(matrix));
    if (out.tick) room.ticks.push(out.tick);
    for (const l of out.listeners ?? []) {
      this.offs.push(this.deps.events.on(l.event as EventName, l.fn as never));
      this.onNamed(l.event, () => l.fn(undefined));
    }
    for (const spec of out.interactions ?? []) {
      const worldBox = transformBox(spec.box, matrix);
      this.pieceInteractions.push({ spec, box: { min: worldBox.min, max: worldBox.max } });
    }
    for (const sl of out.soundLoops ?? []) {
      this.soundLoopList.push({
        room: room.data.id,
        sound: sl.sound,
        position: new THREE.Vector3(...sl.pos).applyMatrix4(matrix),
        gain: sl.gain,
        maxDist: sl.maxDist ?? 16,
        bus: sl.bus ?? 'ambience',
        ...(sl.rate !== undefined ? { rate: sl.rate } : {}),
        ...(sl.cutoff !== undefined ? { cutoff: sl.cutoff } : {}),
        ...(sl.reverb !== undefined ? { reverb: sl.reverb } : {}),
        ...(sl.active ? { active: sl.active } : {}),
      });
    }
    for (const fe of out.fogEmitters ?? []) {
      const color = new THREE.Color(fe.color);
      this.fogEmitterList.push({ room: room.data.id, position: new THREE.Vector3(...fe.pos).applyMatrix4(matrix), color, scratch: color.clone(), slot: fe });
    }
    out.onSound?.((ev) => {
      const position = new THREE.Vector3(...ev.pos).applyMatrix4(matrix);
      this.deps.events.emit('world:sfx', {
        sound: ev.sound,
        position,
        ...(ev.gain !== undefined ? { gain: ev.gain } : {}),
        ...(ev.rate !== undefined ? { rate: ev.rate } : {}),
        ...(ev.reverb !== undefined ? { reverb: ev.reverb } : {}),
        ...(ev.bus !== undefined ? { bus: ev.bus } : {}),
        ...(ev.maxDist !== undefined ? { maxDist: ev.maxDist } : {}),
      });
    });
    out.onSpark?.((ev) => {
      const p = new THREE.Vector3(...ev.pos).applyMatrix4(matrix);
      this.deps.events.emit('light:sparks', { x: p.x, y: p.y, z: p.z, strong: ev.strong === true });
    });
    return addedColliders;
  }

  /**
   * Wrap a prop's meshes in one group of their own before `integrate` (so they stay out of the room merge), and gate its
   * sound loops on that group being shown.
   */
  private gateProp(room: string, prop: { shownWhen?: string | undefined; hiddenWhen?: string | undefined; swapUnseen?: boolean | undefined; kit: string }, out: PieceOutput): GatedProp {
    const group = new THREE.Group();
    group.name = `gated:${prop.kit}`;
    group.userData.dynamic = true;
    for (const child of [...out.object.children]) group.add(child);
    out.object.add(group);
    for (const sl of out.soundLoops ?? []) {
      const own = sl.active;
      sl.active = own ? () => group.visible && own() : () => group.visible;
    }
    for (const fe of out.fogEmitters ?? []) {
      const own = fe.active;
      fe.active = own ? () => group.visible && own() : () => group.visible;
    }
    return {
      room,
      group,
      colliders: [],
      sphere: new THREE.Sphere(),
      ...(prop.shownWhen !== undefined ? { shownWhen: prop.shownWhen } : {}),
      ...(prop.hiddenWhen !== undefined ? { hiddenWhen: prop.hiddenWhen } : {}),
      swapUnseen: prop.swapUnseen === true,
    };
  }

  /** After `integrate`: its colliders, its bounds, and its look with no flags set. */
  private finishGatedProp(g: GatedProp, colliders: Collider[]): void {
    g.colliders.push(...colliders);
    g.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.group);
    if (box.isEmpty()) box.setFromCenterAndSize(g.group.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(1, 1, 1));
    box.getBoundingSphere(g.sphere);
    // Points and shaders move outside their geometry's bounds (flames rise): pad the sphere so `swapUnseen` is safe.
    g.sphere.radius += 1.5;
    this.gatedProps.push(g);
    this.showGated(g, wantShown(g, {}));
  }

  private showGated(g: GatedProp, shown: boolean): void {
    g.group.visible = shown;
    for (const o of g.also ?? []) o.visible = shown;
    for (const c of g.colliders) c.enabled = shown;
  }

  /**
   * Where props shown by a flag read the flags (the session's game flags). Without a source every such prop is drawn as
   * if no flag were set (tests, tools).
   */
  setFlagSource(fn: (() => Readonly<Record<string, unknown>>) | null): void {
    this.flagSource = fn;
    this.updateGatedProps(null);
  }

  /** Is a prop shown by a flag drawn now (tests). Null for no such prop at that index of the room. */
  gatedPropShown(room: string, index = 0): boolean | null {
    const g = this.gatedProps.filter((x) => x.room === room)[index];
    return g ? g.group.visible : null;
  }

  /** Apply the flags to the props they gate; a `swapUnseen` change waits until the prop is out of view. */
  private updateGatedProps(frustum: THREE.Frustum | null): void {
    if (!this.gatedProps.length) return;
    const flags = this.flagSource?.() ?? {};
    for (const g of this.gatedProps) {
      const want = wantShown(g, flags);
      if (want === g.group.visible) continue;
      if (g.swapUnseen && frustum && [g.room, ...(g.alsoRooms ?? [])].some((r) => this.roomById.get(r)?.visible) && frustum.intersectsSphere(g.sphere)) continue;
      this.showGated(g, want);
    }
  }

  /** Move a controllable named prop (e.g. dock_chair) and keep its collision boxes aligned. */
  setPropTransform(id: string, pos: { x: number; y: number; z: number }, yaw: number): boolean {
    const mp = this.movableProps.get(id);
    if (!mp) return false;
    mp.yaw = yaw;
    mp.object.position.set(pos.x, pos.y, pos.z);
    mp.object.rotation.set(0, yaw, 0);
    mp.object.updateMatrixWorld(true);
    const mat = at(pos.x, pos.y, pos.z, 0, yaw, 0);
    for (let i = 0; i < mp.colliders.length; i++) {
      const col = mp.colliders[i];
      const local = mp.localColliders[i];
      if (col && local) this.collision.move(col, transformBox(local, mat));
    }
    this.moveOwnedLights(id, mp.initialPos, pos);
    return true;
  }

  /** Shift a prop's own light fixtures by how far the prop is from where the level built it (translation only). */
  private moveOwnedLights(id: string, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): void {
    const list = this.propLights.get(id);
    if (!list) return;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    for (const l of list) {
      for (const o of l.objects) o.object.position.set(o.base.x + dx, o.base.y + dy, o.base.z + dz);
      l.slotPos.set(l.slotBase.x + dx, l.slotBase.y + dy, l.slotBase.z + dz);
    }
  }

  /** Register `PhysicsProps` callbacks so latched kit props (vents, service panels) release into Rapier when active. */
  bindLatched(ops: LatchedPhysicsOps): void {
    this.latchedOps = ops;
  }

  /**
   * Props the level data marks `dynamic` (adopt-physics-engine D11): their group, mass, collision boxes in the prop's
   * own frame, and the live `CollisionWorld` colliders that follow it (none for a loose prop). Empty for a level with
   * none.
   */
  physicsProps(): Array<{ id: string; mass: number; loose: boolean; kinematic: boolean; latched?: boolean; sound: PropSound | null; object: THREE.Object3D; localColliders: readonly BoxSpec[]; colliders: readonly Collider[] }> {
    const out = [];
    for (const [id, d] of this.dynamicProps) {
      const mp = this.movableProps.get(id);
      if (mp) {
        out.push({
          id,
          mass: d.mass,
          loose: d.loose,
          kinematic: d.latched ? !d.released : d.kinematic,
          ...(d.latched ? { latched: true } : {}),
          sound: d.sound,
          object: mp.object,
          localColliders: mp.localColliders,
          colliders: mp.colliders,
        });
      }
    }
    return out;
  }

  /**
   * Put every prop of an `after` group at its authored pose (a skipped or restored kill's aftermath, livelier-cart-slam
   * D11) and return the poses, so physics can move the bodies there too. Unknown groups lay out nothing.
   */
  layOut(group: string): Array<{ id: string; pos: THREE.Vector3; rotation: THREE.Quaternion }> {
    const list = this.afterPoses.get(group) ?? [];
    for (const a of list) this.setPropPose(a.id, a.pos, a.rotation);
    return list.filter((a) => this.movableProps.has(a.id));
  }

  /** A prop's authored `after` pose, without moving it (where a kill's `tip` takes it, voss-death-scene D8). */
  afterPose(id: string): { pos: THREE.Vector3; rotation: THREE.Quaternion } | null {
    for (const list of this.afterPoses.values()) {
      const a = list.find((p) => p.id === id);
      if (a) return { pos: a.pos.clone(), rotation: a.rotation.clone() };
    }
    return null;
  }

  /** The current pose of a movable prop, in world space (a kill moving the cart it slams on). */
  propPose(id: string): { pos: THREE.Vector3; rotation: THREE.Quaternion } | null {
    const mp = this.movableProps.get(id);
    return mp ? { pos: mp.object.position.clone(), rotation: mp.object.quaternion.clone() } : null;
  }

  /**
   * Throw, tip or roll a named prop (physical-interaction "A scene can throw, tip or roll a named prop", ep02-breach-hide-
   * polish D4). With physical interaction on and the prop marked `dynamic`, it becomes a dynamic body thrown away from
   * `from`; otherwise it tumbles on a scripted track to its resting pose (the prop's `after` pose) over `seconds`.
   * `instant` (a skipped step, a load) puts it at rest at once, silently. Refused while it overlaps the player at `eye`.
   */
  throwProp(
    id: string,
    opts: { from?: { x: number; y: number; z: number } | null; strength?: number; tumble?: PropTumble; seconds?: number; instant?: boolean; eye?: { x: number; y: number; z: number } | null },
  ): 'thrown' | 'tumbling' | 'placed' | 'overlap' | 'missing' {
    const mp = this.movableProps.get(id);
    if (!mp) return 'missing';
    const rest = this.afterPose(id);
    const tumble = opts.tumble ?? 'tip';
    if (opts.instant) {
      if (!rest) return 'missing';
      this.propTweens.delete(id);
      this.setPropPose(id, rest.pos, rest.rotation);
      this.latchedOps?.place(id, rest.pos, rest.rotation);
      return 'placed';
    }
    mp.object.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(mp.object);
    if (opts.eye && overlapsPlayer(bounds, opts.eye)) return 'overlap';
    const dyn = this.dynamicProps.get(id);
    if (dyn && this.latchedOps && opts.from) {
      const center = bounds.getCenter(new THREE.Vector3());
      const { impulse, spin, at } = throwImpulse(center, opts.from, dyn.mass, opts.strength ?? 2.5, tumble, bounds.max.y - bounds.min.y);
      if (this.latchedOps.release(id, impulse, spin, at)) {
        this.propTweens.delete(id);
        this.deps.events.emit('prop:thrown', { id });
        return 'thrown';
      }
    }
    if (!rest) return 'missing';
    const from = { pos: mp.object.position.clone(), rotation: mp.object.quaternion.clone() };
    this.propTweens.set(id, { plan: throwTrack(from, rest, tumble), t: 0, s: opts.seconds ?? throwSeconds(tumble) });
    this.deps.events.emit('prop:thrown', { id });
    return 'tumbling';
  }

  /** Advance the scripted tumbles of thrown props (physics off). */
  private updatePropTweens(dt: number): void {
    for (const [id, tw] of this.propTweens) {
      tw.t = Math.min(tw.s, tw.t + dt);
      const pose = tipPose(tw.plan, tw.t / tw.s);
      this.setPropPose(id, pose.pos, pose.rotation);
      if (tw.t >= tw.s) this.propTweens.delete(id);
    }
  }

  /**
   * Put a movable prop at a full pose (a physics prop that slid or tipped over). Its collision boxes become the
   * axis-aligned bounds of the turned boxes, so the player and enemies still collide with it where it lies.
   */
  setPropPose(id: string, pos: { x: number; y: number; z: number }, rotation: { x: number; y: number; z: number; w: number }): boolean {
    const mp = this.movableProps.get(id);
    if (!mp) return false;
    mp.object.position.set(pos.x, pos.y, pos.z);
    mp.object.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    mp.object.updateMatrixWorld(true);
    const e = new THREE.Euler().setFromQuaternion(mp.object.quaternion, 'YXZ');
    mp.yaw = e.y;
    const mat = new THREE.Matrix4().compose(mp.object.position, mp.object.quaternion, new THREE.Vector3(1, 1, 1));
    for (let i = 0; i < mp.colliders.length; i++) {
      const col = mp.colliders[i];
      const local = mp.localColliders[i];
      if (col && local) this.collision.move(col, transformBox(local, mat));
    }
    return true;
  }

  /** Show or hide a controllable named prop (e.g. dock_wand). */
  setPropVisible(id: string, visible: boolean): boolean {
    const mp = this.movableProps.get(id);
    if (!mp) return false;
    mp.object.visible = visible;
    return true;
  }

  /** Current transform, visibility and colliders of a controllable named prop (tests and choreography). */
  propState(id: string): { pos: THREE.Vector3; yaw: number; visible: boolean; colliders: readonly Collider[] } | null {
    const mp = this.movableProps.get(id);
    if (!mp) return null;
    return { pos: mp.object.position.clone(), yaw: mp.yaw, visible: mp.object.visible, colliders: mp.colliders };
  }

  private addColliders(out: PieceOutput, matrix: THREE.Matrix4, tag: string): Collider[] {
    const surfaceOf = new Map<BoxSpec, PieceOutput['surfaces'][number]['material']>();
    const added: Collider[] = [];
    for (const s of out.surfaces) surfaceOf.set(s.box, s.material);
    for (let i = 0; i < out.colliders.length; i++) {
      const c = out.colliders[i]!;
      const col = this.collision.add(transformBox(c, matrix), tag, surfaceOf.get(c) ?? null);
      if (c.enabled === false) col.enabled = false;
      if (c.navGate) this.navGates.push(col);
      out.bindCollider?.(i, col);
      added.push(col);
      surfaceOf.delete(c);
    }
    // Surface-only boxes (e.g. gratings inside a larger floor collider).
    for (const [box, material] of surfaceOf) added.push(this.collision.add(transformBox(box, matrix), tag, material));
    return added;
  }

  private buildDoor(d: DoorData, rng: Rng): void {
    const a = this.roomById.get(d.between[0])!;
    const b = this.roomById.get(d.between[1])!;
    // A door into a tall open room (the Conservatory dome) can stop its frame short with `params.frameHeight`.
    const frameHeight = d.params?.['frameHeight'];
    const height = typeof frameHeight === 'number' ? frameHeight : Math.max(a.height, b.height);
    const cellPt = new THREE.Vector3(d.cell[0] * CELL, d.cell[1] * DECK_H + 1, d.cell[2] * CELL);
    const aIsFront = a.cells.some((box) => box.containsPoint(cellPt));
    // A door takes each side's kit palette: the room's own, else its area's (ep02-research-wing D9).
    const frontArea = aIsFront ? (a.data.palette ?? a.data.area) : (b.data.palette ?? b.data.area);
    const backArea = aIsFront ? (b.data.palette ?? b.data.area) : (a.data.palette ?? a.data.area);
    let ref: DoorRuntime | null = null;
    const visual = buildDoor(
      d.kit,
      height,
      () => ref?.state ?? d.state,
      rng.fork(d.id),
      this.deps.materials,
      { ...(frontArea !== undefined ? { front: frontArea } : {}), ...(backArea !== undefined ? { back: backArea } : {}) },
      {
        porthole: d.params?.['porthole'] === 'twin' ? 'twin' : d.params?.['porthole'] === true,
        window: d.params?.['window'] === 'wire',
        split: d.params?.['split'] === true,
        holding: () => (ref ? this.holding(ref) : false),
        ...(typeof d.params?.['blood'] === 'string' ? { bloodSeed: Math.round(Number(d.params['bloodSeed'] ?? 1)) } : {}),
      },
    );
    const matrix = cellMatrix(d.cell, d.rot);
    const group = new THREE.Group();
    group.name = `door:${d.id}`;
    this.group.add(group);
    const frame = visual.frame.object;
    frame.applyMatrix4(matrix);
    frame.updateMatrixWorld(true);
    const staticMeshes: THREE.Mesh[] = [];
    for (const child of frame.children) if (child instanceof THREE.Mesh) staticMeshes.push(child);
    this.addColliders(visual.frame, matrix, `door:${d.id}`);
    visual.leaves.applyMatrix4(matrix);
    group.add(visual.leaves);
    visual.leaves.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = c.material !== this.deps.materials.glass;
        c.receiveShadow = true;
      }
    });
    const collider = this.collision.add(transformBox(visual.closedBox, matrix), `door:${d.id}`, null);
    const cb = visual.closedBox;
    const useBox = transformBox({ min: [cb.min[0], cb.min[1], cb.min[2] - 0.3], max: [cb.max[0], cb.max[1], cb.max[2] + 0.3] }, matrix);
    const center = new THREE.Vector3(0, 1.2, -2).applyMatrix4(matrix);
    const open = d.state === 'open' ? 1 : 0;
    collider.enabled = open === 0;
    visual.setOpen(open);
    const door: DoorRuntime = {
      data: d,
      visual,
      group,
      collider,
      rooms: [a, b],
      state: d.state,
      open,
      target: open,
      center,
      away: 0,
      moving: null,
      auto: d.kit !== 'bulkhead',
      staticMeshes,
      useBox,
      granted: false,
    };
    ref = door;
    this.doors.push(door);
    if (typeof d.params?.['blood'] === 'string') {
      // The blood rides on the leaves; the flag shows it like a `shownWhen` prop, only changing while unseen if asked (level-kit "A glass door can carry blood").
      const g: GatedProp = {
        room: d.between[0],
        alsoRooms: [d.between[1]],
        group: new THREE.Group(),
        colliders: [],
        sphere: new THREE.Sphere(center.clone(), 2),
        shownWhen: d.params['blood'],
        swapUnseen: d.params['swapUnseen'] === true,
        also: visual.blood,
      };
      this.gatedProps.push(g);
      this.showGated(g, false);
    }
    // A moving door leaf redraws the cached shadow maps it falls in (shadow-rich-rooms D4); the version follows the
    // leaves' pose, so every way a door moves (auto, scripted, pried) counts.
    this.offs.push(this.casters.add(doorCaster(visual.leaves, group, center)));
    if (d.unlockOn) {
      const name = d.unlockOn;
      this.onNamed(name, () => this.unlockDoor(door, 'script'));
      // A sequence `emit` of the same name unlocks it too (e.g. `drop:done`, ADR-0014 beat 2).
      this.offs.push(this.deps.events.on(name as EventName, (() => this.unlockDoor(door, 'script')) as never));
    }
    for (const s of visual.frame.sockets) {
      this.debug.sockets.push({ pos: new THREE.Vector3(...s.pos).applyMatrix4(matrix), dir: new THREE.Vector3(...s.dir).transformDirection(matrix) });
    }
  }

  /** A key item lying in the world: a small card (or tool case) with an accent stripe. */
  private buildPickup(pk: KeyPickupData): void {
    const room = this.roomById.get(pk.room)!;
    const kind = this.deps.inventory?.def(pk.item)?.kind ?? 'card';
    const mesh = new THREE.Group();
    mesh.name = `pickup:${pk.id}`;
    const [w, h, d] = kind === 'card' ? [0.16, 0.006, 0.1] : [0.32, 0.08, 0.14];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.deps.materials.paintBone);
    body.position.y = h / 2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, h * 1.2, d * 0.25), fixtureMaterial('#39ff9e', 2.5));
    stripe.position.set(0, h / 2, -d * 0.3);
    mesh.add(body, stripe);
    mesh.position.set(pk.pos[0], pk.pos[1], pk.pos[2]);
    mesh.rotation.y = deg(pk.rot ?? 0);
    room.group.add(mesh);
    const r = 0.25;
    this.pickups.push({ data: pk, mesh, box: { min: [pk.pos[0] - r, pk.pos[1] - 0.05, pk.pos[2] - r], max: [pk.pos[0] + r, pk.pos[1] + 0.3, pk.pos[2] + r] } });
  }

  /** Does any room place an examinable object (the session then builds their models, the sample plan loads their foley)? */
  hasExaminables(): boolean {
    return this.examinables !== null;
  }

  /** Build the models of the rooms' examinables (examine-objects D10); the textures stay the caller's. */
  attachExaminables(lib: ExamineModelLib, textures?: Parameters<ExamineModelLib['buildExamineObject']>[1]): void {
    this.examinables?.attach(lib, textures);
  }

  /** The examinables' world copies (tests, the debug hook). */
  examinableWorld(): ExaminableWorld | null {
    return this.examinables;
  }

  /** A key pickup with a `shownWhen` flag is live only while the flag is set (no flag source: always). */
  private pickupShown(pk: KeyPickupData): boolean {
    if (pk.shownWhen === undefined || !this.flagSource) return true;
    return Boolean(this.flagSource()[pk.shownWhen]);
  }

  // ---------------------------------------------------------------- queries

  /**
   * Keep what the glow needs from a just-integrated prop: the geometry and world matrix of each of its static meshes
   * (they are about to merge into the room), and its live objects (moving or latched props).
   */
  private keepHighlight(ref: string, room: RoomRuntime, staticFrom: number, root: THREE.Object3D, id: string, gatedGroup?: THREE.Object3D, doneWhen?: string): void {
    const parts = room.staticMeshes.slice(staticFrom).map((m) => ({ geometry: m.geometry, matrix: m.matrixWorld.clone() }));
    const live: THREE.Object3D[] = [];
    const mover = this.movableProps.get(id)?.object;
    if (mover) live.push(mover);
    else if (gatedGroup) live.push(gatedGroup); // its meshes have already joined the room group
    else root.children.forEach((c) => { if (c.userData.dynamic) live.push(c); });
    this.highlightSources.set(ref, { room: room.data.id, parts, live, ...(doneWhen !== undefined ? { doneWhen } : {}) });
  }

  /** What the glow draws for `prop:<id>`, or null when no objective names it (or the level has none). */
  highlightSource(ref: string): HighlightSource | null {
    return this.highlightSources.get(ref) ?? null;
  }

  /** A key pickup's live mesh and room, for `pickup:<id>` highlights (supply pickups: `Supplies.meshOf`). */
  pickupHighlight(id: string): { mesh: THREE.Object3D; room: string } | null {
    const pk = this.pickups.find((p) => p.data.id === id);
    return pk ? { mesh: pk.mesh, room: pk.data.room } : null;
  }

  /** Does the level have a room with this id? */
  /** Does something solid stand through a water surface at height `y` here (a wall, a step above it, a case)? */
  solidThroughSurface(x: number, z: number, y: number): boolean {
    const out = this.collision.query(x, z, x, z, this.solidScratch);
    const hit = out.some((b) => b.min[0] <= x && b.max[0] >= x && b.min[2] <= z && b.max[2] >= z && b.min[1] < y - 0.01 && b.max[1] > y + 0.01);
    out.length = 0;
    return hit;
  }

  private readonly solidScratch: Aabb[] = [];

  /**
   * Floor height for gore and pools at (x, z): deck level (0), except over a sunken room (level-kit spec), where it is
   * the highest walkable top at or below deck level there (the sunken floor, a submerged step, a landing).
   */
  floorAt(x: number, z: number): number {
    const sunken = this.rooms.find((r) => (r.data.floorY ?? 0) < 0 && r.cells.some((c) => x >= c.min.x && x <= c.max.x && z >= c.min.z && z <= c.max.z));
    if (!sunken) return 0;
    const out = this.collision.query(x, z, x, z, this.solidScratch);
    let top = sunken.data.floorY ?? 0;
    for (const b of out) if (b.min[0] <= x && b.max[0] >= x && b.min[2] <= z && b.max[2] >= z && b.max[1] <= 0.05 && b.max[1] > top) top = b.max[1];
    out.length = 0;
    return top;
  }

  /** Is this room drawn this frame (it, or what its open doors and windows show)? */
  roomVisible(id: string): boolean {
    return this.roomById.get(id)?.visible ?? false;
  }

  hasRoom(id: string): boolean {
    return this.roomById.has(id);
  }

  /** The room whose file lists the level trigger `id`; null for an unknown trigger (sequence-triggers spec). */
  triggerRoom(id: string): string | null {
    return this.triggers.find((t) => t.data.id === id)?.room.data.id ?? null;
  }

  /**
   * Arm a one-shot trigger again, so it fires the next time the player enters it (openspec ep02-wing-pacing D1: a held
   * scene whose flag was set while the player was elsewhere). Returns false for an unknown trigger.
   */
  rearmTrigger(id: string, options?: { afterRelocation?: boolean }): boolean {
    const t = this.triggers.find((x) => x.data.id === id);
    if (!t) return false;
    t.fired = false;
    // A checkpoint can put the player back inside the very box they loaded from.
    // Ordinary script retries still require a real exit and re-entry.
    if (options?.afterRelocation) t.inside = false;
    return true;
  }

  /** The box of a `lampsOnly` room's cells, the only place its lamps may light it from; null for any other room. */
  lampBox(id: string): THREE.Box3 | null {
    const room = this.roomById.get(id);
    if (!room?.data.atmosphere?.lampsOnly) return null;
    const box = new THREE.Box3();
    for (const c of room.cells) box.union(c);
    return box;
  }

  /** A room's scene group (its geometry, props, water and junk), for warming its shaders before it is first seen. */
  roomGroup(id: string): THREE.Group | null {
    return this.roomById.get(id)?.group ?? null;
  }

  /** Is `p` (a shot's wall impact) on a glass pane, within `tol` of it? The pane's collider face sits up to 0.3 m off the portal plane these boxes are built on. Armoured glass stops rounds (medbay-attack). */
  glassAt(p: { x: number; y: number; z: number }, tol = 0.4): boolean {
    return this.glassPanes.some((b) => p.x >= b.min.x - tol && p.x <= b.max.x + tol && p.y >= b.min.y - tol && p.y <= b.max.y + tol && p.z >= b.min.z - tol && p.z <= b.max.z + tol);
  }

  roomAt(p: THREE.Vector3): RoomRuntime | null {
    if (this.current && this.current.cells.some((c) => c.containsPoint(p))) return this.current;
    for (const r of this.rooms) if (r.cells.some((c) => c.containsPoint(p))) return r;
    return null;
  }

  locationAt(eye: THREE.Vector3): string | null {
    return this.roomAt(eye)?.data.name ?? null;
  }

  /**
   * How a voice at `from` reaches a listener at `to` through rooms, doorways and glass (voice-playback: Voices carry
   * through the station), or null when it is too many rooms away to hear. Door states are read live.
   */
  voicePath(from: THREE.Vector3, to: THREE.Vector3): VoicePath | null {
    return this.voiceGraph().path(from, this.roomAt(from)?.data.id ?? null, to, this.roomAt(to)?.data.id ?? null);
  }

  private voiceGraphCache: VoiceGraph | null = null;

  private voiceGraph(): VoiceGraph {
    if (this.voiceGraphCache) return this.voiceGraphCache;
    const portals: VoicePortal[] = this.doors.map((d) => ({
      rooms: [d.rooms[0].data.id, d.rooms[1].data.id] as const,
      at: d.center,
      // Half open is open enough to talk through; a closed glass door lets a voice through as glass does.
      state: () => (d.open > 0.3 ? 'open' : d.visual.seeThrough ? 'glass' : 'closed'),
    }));
    // Windows and glass partitions: rooms declared visible from each other share a glass portal at their boundary, sealed
    // where their glass partition says so.
    const seen = new Set<string>();
    for (const r of this.rooms) {
      for (const other of r.data.visibleFrom ?? []) {
        const o = this.roomById.get(other);
        const key = pairKey(r.data.id, other);
        if (!o || seen.has(key)) continue;
        seen.add(key);
        const state = this.sealedRooms.has(key) ? 'sealed' : 'glass';
        portals.push({ rooms: [r.data.id, other] as const, at: roomBoundaryPoint(r.cells, o.cells), state: () => state });
      }
    }
    this.voiceGraphCache = new VoiceGraph(portals);
    return this.voiceGraphCache;
  }

  /** Every room intercom grille in the level: its id, the room it is in, the rooms it hears, and the grille's position. */
  intercoms(): ReadonlyArray<{ readonly id: string; readonly room: string; readonly sources: readonly string[]; readonly position: THREE.Vector3; readonly level: number }> {
    return this.intercomGrilles;
  }

  paSpeakerAt(listener: THREE.Vector3, fixture?: string): THREE.Vector3 | null {
    const room = this.roomAt(listener)?.data.id ?? this.currentRoomId();
    return selectPaSpeaker(this.paSpeakers, room, listener, fixture);
  }

  currentRoomId(): string | null {
    return this.current?.data.id ?? null;
  }

  /**
   * Imported props whose model is not loaded (headless builds, the level tests) still count against the room
   * budgets at their recorded cost (spec imported-props): materials once per prop type, triangles per copy, minus
   * the stand-ins already counted (their boxes, and the one draw call all stand-ins in a room share). A loaded model
   * is counted by the traversal like any other mesh.
   */
  private addImportedCost(room: RoomRuntime): void {
    const { registry } = this.deps;
    const copies = new Map<string, number>();
    for (const p of room.data.props ?? []) if (registry.importedCost(p.kit)) copies.set(p.kit, (copies.get(p.kit) ?? 0) + 1);
    let standIns = false;
    for (const [id, n] of copies) {
      if (registry.source(id) === 'glb') continue;
      const cost = registry.importedCost(id)!;
      room.stats.drawCalls += cost.materials;
      room.stats.triangles += (cost.triangles - cost.standInTriangles) * n;
      standIns = true;
    }
    if (standIns) room.stats.drawCalls -= 1;
  }

  /** World-space lamps of shown `exterior-lamp` markers (userData.exteriorLamp: local dir, colour, intensity, range, cone). */
  private pieceLamps(): ExteriorLamp[] {
    this.movingLamps.length = 0;
    for (const o of this.exteriorLampMarkers) {
      let shown = true;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) shown = false;
      const d = o.userData['exteriorLamp'] as { dir: [number, number, number]; color: number; intensity: number; range: number; inner: number; outer: number } | undefined;
      if (!shown || !d) continue;
      o.updateWorldMatrix(true, false);
      this.movingLamps.push({
        position: new THREE.Vector3().setFromMatrixPosition(o.matrixWorld),
        direction: new THREE.Vector3(...d.dir).transformDirection(o.matrixWorld),
        color: new THREE.Color(d.color),
        intensity: d.intensity,
        range: d.range,
        inner: d.inner,
        outer: d.outer,
      });
    }
    return this.movingLamps;
  }

  /** Exterior floodlights (tests and tools). */
  floodlights(): ReadonlyArray<{ room: string; flicker: boolean }> {
    return this.exterior.floodlights;
  }

  roomStats(): RoomStats[] {
    return this.rooms.map((r) => ({ id: r.data.id, name: r.data.name, ...r.stats }));
  }

  /** Draw calls of visible rooms, doors and the shared exterior, before post. */
  visibleDrawCalls(): number {
    let n = this.hull.group.children.length;
    if (this.exterior.group.visible) this.exterior.group.traverse((o) => void (o instanceof THREE.Mesh && o.visible && n++));
    for (const r of this.rooms) if (r.visible) n += r.stats.drawCalls;
    for (const d of this.doors) if (d.group.visible) d.group.traverse((o) => void (o instanceof THREE.Mesh && n++));
    return n;
  }

  /** Subscribe to a level event name, e.g. "trigger:r03_console_used". */
  onNamed(name: string, fn: () => void): () => void {
    let set = this.named.get(name);
    if (!set) {
      set = new Set();
      this.named.set(name, set);
    }
    const s = set;
    s.add(fn);
    return () => s.delete(fn);
  }

  private nav: Navigator | null = null;

  private navigationDoors() {
    // Auto doors can slide open on approach. A prop gate only opens when its
    // owner disables the leaf. Both must be absent from the static voxel bake.
    const doors = this.doors.map(d => ({
      id: d.data.id, box: d.collider,
      isOpen: () => !d.collider.enabled || d.state === 'open' || this.opensForActors(d),
    }));
    for (const box of this.navGates) {
      doors.push({ id: 'gate:' + box.id, box, isOpen: () => !box.enabled });
    }
    // Recast's six-bit area reserves 0 for null and 63 for ordinary walkable spans.
    if (this.navGates.length && doors.length > 62) throw new Error('[nav] more than 62 doors and gates');
    return doors;
  }

  private cacheMesh(mesh: NavMeshNav, start: number) {
    const missing = mesh.unmarkedDoors();
    if (missing.some(id => id.startsWith('gate:'))) {
      mesh.destroy();
      throw new Error(`[nav] missing gate strip: ${missing.join(', ')}`);
    }
    if (missing.length) console.warn(`[nav] doorways with no navmesh: ${missing.join(', ')}`);
    console.info(`[nav] navmesh: ${mesh.edgeCount()} polygons in ${(performance.now() - start).toFixed(0)} ms`);
    this.nav = mesh;
    return mesh;
  }

  /** Build the Recast navmesh asynchronously (off-thread in browsers via navmeshWorker) and cache it. */
  async buildNavAsync(): Promise<Navigator> {
    if (this.nav) return this.nav;
    const t0 = performance.now();
    const navDoors = this.navigationDoors();
    const leaves = new Set(navDoors.map(d => d.box));
    const mesh = await NavMeshNav.buildAsync({
      world: this.collision,
      boxes: this.collision.colliders.filter((c) => c.enabled && !c.playerOnly && !leaves.has(c)),
      doors: navDoors,
    });
    return this.cacheMesh(mesh, t0);
  }

  /**
   * AI navigation. A Recast navmesh over the collision boxes once the WASM is loaded (ADR-0028,
   * `initNavmesh()` at boot); otherwise the ADR-0007 navgraph: kit nav nodes, a node either side
   * of every door, and a 1.5 m grid fill. Either way doors are passable while open.
   */
  navGraph(): Navigator {
    if (this.nav) return this.nav;
    const t0 = performance.now();
    const navDoors = this.navigationDoors();
    if (navmeshReady()) {
      const leaves = new Set(navDoors.map(d => d.box));
      const mesh = new NavMeshNav({ world: this.collision, boxes: this.collision.colliders.filter((c) => c.enabled && !c.playerOnly && !leaves.has(c)), doors: navDoors });
      return this.cacheMesh(mesh, t0);
    }
    const nodes: P3[] = this.debug.nav.map((v) => ({ x: v.x, y: v.y, z: v.z }));
    for (const { box: c } of navDoors) {
      const cx = (c.minX + c.maxX) / 2;
      const cz = (c.minZ + c.maxZ) / 2;
      // The door's thin axis is its normal.
      const alongX = c.maxX - c.minX < c.maxZ - c.minZ;
      for (const s of [-1.2, 1.2]) nodes.push({ x: cx + (alongX ? s : 0), y: c.minY, z: cz + (alongX ? 0 : s) });
    }
    const b = this.debug.bounds;
    if (!b.isEmpty()) nodes.push(...gridNodes(this.collision, { minX: b.min.x + 0.75, maxX: b.max.x - 0.75, minZ: b.min.z + 0.75, maxZ: b.max.z - 0.75, maxY: this.spawn.position.y - EYE_HEIGHT + 0.36 }, 1.5));
    const graph = new NavGraph({ world: this.collision, nodes, doors: navDoors });
    console.info(`[nav] ${graph.nodes.length} nodes, ${graph.edgeCount()} edges in ${(performance.now() - t0).toFixed(0)} ms`);
    this.nav = graph;
    return graph;
  }

  /** Doors and "use" triggers as ADR-0004 interactables. */
  registerInteractions(interactions: Interactions): () => void {
    const offs: Array<() => void> = [];
    for (const t of this.triggers) {
      if (t.data.on !== 'use') continue;
      const trig = t;
      offs.push(
        interactions.add({
          id: `trigger:${t.data.id}`,
          prompt: t.data.prompt ?? 'Use',
          box: { min: t.box.min.toArray(), max: t.box.max.toArray() },
          enabled: () => !(trig.fired && trig.data.once !== false),
          use: () => this.fire(trig),
        }),
      );
    }
    const level = this;
    for (const d of this.doors) {
      const door = d;
      const item: Interactable = {
        id: `door:${d.data.id}`,
        get prompt() {
          return level.doorPrompt(door);
        },
        box: door.useBox,
        // A jammed door forced open far enough to walk through (a pried vault hatch, the lobby's fire door) offers nothing.
        enabled: () => door.state !== 'open' && !(door.auto && door.state === 'closed' && level.doorAccessOpen(door)) && !(door.state === 'jammed' && (door.forced?.target ?? 0) >= PRIED_PASSABLE),
        use: () => this.useDoor(door),
        // A gated door answers a tap with its hint; bulkheads take a hold to open.
        get hold() {
          return door.auto || !level.doorAccessOpen(door) ? undefined : 0.8;
        },
      };
      offs.push(interactions.add(item));
    }
    for (const v of this.vents) {
      const vent = v;
      const item: Interactable = {
        id: `vent:${v.data.id}`,
        get prompt() {
          return level.ventOpen(vent) ? 'Open vent' : 'Check vent';
        },
        box: vent.box,
        enabled: () => !vent.open,
        use: () => this.useVent(vent),
        get hold() {
          return level.ventOpen(vent) ? 1.0 : undefined;
        },
      };
      offs.push(interactions.add(item));
    }
    for (const pk of this.pickups) {
      const pickup = pk;
      const inv = this.deps.inventory;
      offs.push(
        interactions.add({
          id: `pickup:${pk.data.id}`,
          prompt: `Take ${inv?.name(pk.data.item) ?? pk.data.item}`,
          box: pickup.box,
          enabled: () => !!inv && !inv.has(pickup.data.item) && this.pickupShown(pickup.data),
          use: () => {
            inv?.give(pickup.data.item, 'pickup');
            pickup.mesh.visible = false;
          },
        }),
      );
    }
    for (const item of this.examinables?.interactables() ?? []) offs.push(interactions.add(item));
    for (const pi of this.pieceInteractions) {
      const { spec, box } = pi;
      const emit = (event: string, payload?: unknown): void => {
        this.deps.events.emit(event as EventName, (payload ?? {}) as never);
      };
      const item: Interactable = {
        id: spec.id,
        get prompt(): string {
          return typeof spec.prompt === 'function' ? spec.prompt() : spec.prompt;
        },
        box,
        ...(spec.hold !== undefined ? { hold: spec.hold } : {}),
        ...(spec.kept ? { kept: spec.kept } : {}),
        ...(spec.enabled ? { enabled: spec.enabled } : {}),
        use: () => spec.use(emit),
      };
      offs.push(interactions.add(item));
    }
    return () => {
      for (const off of offs) off();
    };
  }

  /**
   * Other bodies that open unlocked auto doors (enemies, squad, NPCs) [Assumed 2026-11-17:
   * shamblers push through auto doors; locked, sealed and card doors still stop them].
   */
  setActors(points: (() => Iterable<{ x: number; y: number; z: number }>) | null): void {
    this.actorPoints = points;
  }

  private actorPoints: (() => Iterable<{ x: number; y: number; z: number }>) | null = null;

  private opensForActors(d: DoorRuntime): boolean {
    return d.auto && !d.data.access && d.state !== 'locked' && !this.holding(d);
  }

  private doorHold: ((doorId: string) => boolean) | null = null;

  /**
   * Hold doors shut while `fn` says so (body-model-streaming "A door holds until the rooms behind it are ready", openspec
   * stream-cast-body-models D6). A held door is a closed door that would open: it does not open by proximity or for
   * other bodies, navigation treats it as shut, a bulkhead used meanwhile opens once the hold lifts, and its jamb screens
   * say it is authenticating. Its state, as saved and as scenes see it, does not change. Null lifts every hold.
   */
  setDoorHold(fn: ((doorId: string) => boolean) | null): void {
    this.doorHold = fn;
  }

  /** Is door `id` holding now. */
  doorHolding(id: string): boolean {
    const d = this.doors.find((x) => x.data.id === id);
    return d ? this.holding(d) : false;
  }

  /** Only a closed door the player could open holds: locked, sealed and jammed doors keep their own screens. */
  private holding(d: DoorRuntime): boolean {
    return d.state === 'closed' && d.open === 0 && this.doorHold !== null && this.doorAccessOpen(d) && this.doorHold(d.data.id);
  }

  /** Distance from the door to the nearest actor (Infinity if none). */
  private nearestActor(d: DoorRuntime): number {
    if (!this.actorPoints || !this.opensForActors(d)) return Infinity;
    let best = Infinity;
    for (const p of this.actorPoints()) {
      if (Math.abs(p.y - (d.center.y - 1.2)) > 2) continue;
      best = Math.min(best, Math.hypot(p.x - d.center.x, p.z - d.center.z));
    }
    return best;
  }

  private doorAccessOpen(door: DoorRuntime): boolean {
    return accessOpen(door.data.access, this.deps.inventory ?? null);
  }

  private ventOpen(vent: VentRuntime): boolean {
    return accessOpen(vent.data.access, this.deps.inventory ?? null);
  }

  /** ADR-0024: check a gate; on denial emit `access:denied` with the hint. True if the player may pass. */
  private gate(kind: GateKind, id: string, access: DoorData['access'], runtime: { granted: boolean }): boolean {
    const result = checkAccess(access, kind, this.deps.inventory ?? null, this.deps.uiText);
    if (!result.ok) {
      this.deps.events.emit('access:denied', { id, kind, requires: access?.requires, sealed: access?.sealed, hint: result.hint });
      return false;
    }
    if (access?.requires !== undefined && !runtime.granted) {
      runtime.granted = true;
      this.deps.events.emit('access:granted', { id, kind, requires: access.requires });
    }
    return true;
  }

  private useVent(vent: VentRuntime): void {
    if (vent.open || !this.gate('vent', vent.data.id, vent.data.access, vent)) return;
    // Crawling through comes with later chapters; for now the vent opens and says so.
    vent.open = true;
    this.deps.events.emit('vent:opened', { id: vent.data.id });
  }

  private doorPrompt(door: DoorRuntime): string {
    const a = door.data.access;
    if (a && door.state !== 'open' && !this.doorAccessOpen(door)) {
      if (a.sealed) return 'Check door';
      return this.deps.inventory?.def(a.requires ?? '')?.kind === 'card' ? 'Check card reader' : 'Check door';
    }
    switch (door.state) {
      case 'locked':
        return (door.data.unlockBy ?? 'player') === 'player' ? 'Unlock door' : 'Check locked door';
      case 'jammed':
        return 'Check jammed door';
      case 'sealed':
        return 'Check sealed door';
      default:
        return door.auto ? 'Open door' : 'Open bulkhead';
    }
  }

  private useDoor(door: DoorRuntime): void {
    const id = door.data.id;
    // ADR-0024 gating comes first: a sealed or carded door answers with its hint.
    if (door.data.access && door.state !== 'open' && !this.gate('door', id, door.data.access, door)) return;
    if (door.state === 'locked') {
      const by = door.data.unlockBy ?? 'player';
      if (by === 'player') {
        if (this.unlockDoor(door, 'player')) this.openDoor(door);
        return;
      }
      // A script-locked door may say why in ui.json (`door_locked_<id>`), e.g. the hubs before the briefing.
      const custom = by === 'script' ? this.deps.uiText?.[`door_locked_${id}`] : undefined;
      const reason = custom ?? (by === 'engineer' ? 'Locked. The engineer could bypass this.' : by === 'medic' ? 'Locked. Needs medical clearance.' : 'Locked. Lockdown override required.');
      this.deps.events.emit('door:denied', { id, reason });
    } else if (door.state === 'jammed') {
      this.deps.events.emit('door:denied', { id, reason: 'Jammed. It will not budge.' });
    } else if (door.state === 'sealed') {
      this.deps.events.emit('door:denied', { id, reason: 'Sealed from the other side.' });
    } else if (this.holding(door)) {
      door.openOnRelease = true;
    } else {
      this.openDoor(door);
    }
  }

  /** Unlock a door by id (squad specialists and scripts will call this). */
  unlock(id: string, by: UnlockSource): boolean {
    const d = this.doors.find((x) => x.data.id === id);
    return d ? this.unlockDoor(d, by) : false;
  }

  // ---------------------------------------------------------------- script control (ADR-0009)

  /** Force a door into a state (sequences, checkpoint restore). False for unknown ids. */
  setDoor(id: string, state: DoorState): boolean {
    const d = this.doors.find((x) => x.data.id === id);
    if (!d) return false;
    this.setDoorState(d, state);
    d.target = state === 'open' ? 1 : 0;
    d.away = 0;
    d.held = state === 'open';
    d.forced = null;
    return true;
  }

  /**
   * Force a door's leaves to `open` (0..1) over `seconds` without changing its state (`doorPry`, level-kit spec): a sealed
   * door stays sealed while something pries it. The next `setDoor` closes or opens it from there. False for unknown ids.
   */
  /**
   * Rattle a door's leaves in their frame for `seconds` (`door:rattle`, ep02-breach-hide-polish D3): a few millimetres
   * across their plane, whatever the door's state. False for an unknown id.
   */
  rattleDoor(id: string, seconds = RATTLE_SECONDS): boolean {
    const d = this.doors.find((x) => x.data.id === id);
    if (!d) return false;
    const leaves = d.visual.leaves;
    const going = this.doorRattles.get(id);
    const base = going ? going.base : leaves.position.clone();
    const across = new THREE.Vector3(0, 0, 1).applyQuaternion(leaves.quaternion).setY(0).normalize();
    this.doorRattles.set(id, { leaves, base, across, t: 0, s: Math.max(0.1, seconds) });
    return true;
  }

  private updateDoorRattles(dt: number): void {
    for (const [id, r] of this.doorRattles) {
      r.t += dt;
      if (r.t >= r.s) {
        r.leaves.position.copy(r.base);
        this.doorRattles.delete(id);
      } else r.leaves.position.copy(r.base).addScaledVector(r.across, rattleOffset(r.t, r.s));
      r.leaves.updateMatrixWorld(true);
    }
  }

  pryDoor(id: string, open: number, seconds: number): boolean {
    const d = this.doors.find((x) => x.data.id === id);
    if (!d) return false;
    const target = Math.min(1, Math.max(0, open));
    if (seconds <= 0) {
      d.open = target;
      d.visual.setOpen(target * target * (3 - 2 * target));
      d.collider.enabled = d.open < 0.6;
    }
    d.forced = { target, rate: seconds > 0 ? Math.max(1e-3, Math.abs(target - d.open) / seconds) : Infinity };
    d.target = target;
    return true;
  }

  /** How far each door's leaves are open (0..1), by id: for tests and the debug overlay. */
  doorOpenness(id: string): number | null {
    return this.doors.find((x) => x.data.id === id)?.open ?? null;
  }

  /**
   * Resolve the physical wall device surface (world-space center, outward unit normal, and active face
   * dimensions) for a squad panel/door job: prefers a nearby `power_box` wall prop (e.g. a bypass box),
   * otherwise uses the door's right-jamb status screen on the side closest to `near`.
   */
  panelDevice(panelId: string | null, near?: { x: number; y: number; z: number } | null): { pos: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number }; width: number; height: number } | null {
    if (near) {
      let best: { d: number; pos: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } } | null = null;
      for (const r of this.source.rooms) {
        for (const p of r.props ?? []) {
          if (p.kit !== 'power_box') continue;
          const d = Math.hypot(p.pos[0] - near.x, p.pos[2] - near.z);
          if (d > 1.2 || (best && d >= best.d)) continue;
          const ry = deg(p.rot ?? 0);
          // Imported power_box faces -Z in prop space (size ~0.46 x 0.50 x 0.40 m).
          const nx = -Math.sin(ry);
          const nz = -Math.cos(ry);
          best = {
            d,
            pos: { x: p.pos[0] + nx * 0.2, y: p.pos[1] + 0.22, z: p.pos[2] + nz * 0.2 },
            normal: { x: nx, y: 0, z: nz },
          };
        }
      }
      if (best) return { pos: best.pos, normal: best.normal, width: 0.36, height: 0.38 };
    }
    if (!panelId) return null;
    const door = this.doors.find((x) => x.data.id === panelId);
    if (!door) return null;
    const mat = cellMatrix(door.data.cell, door.data.rot);
    const ry = deg(door.data.rot ?? 0);
    const face = (fz: 1 | -1) => {
      const p = new THREE.Vector3(DOOR_JAMB_SCREEN.x, DOOR_JAMB_SCREEN.y, DOOR_JAMB_SCREEN.z + fz * DOOR_JAMB_SCREEN.offset).applyMatrix4(mat);
      const nx = Math.sin(ry) * fz;
      const nz = Math.cos(ry) * fz;
      return {
        pos: { x: p.x, y: p.y, z: p.z },
        normal: { x: nx, y: 0, z: nz },
        dist: near ? Math.hypot(p.x - near.x, p.z - near.z) : fz > 0 ? 0 : 1,
      };
    };
    const a = face(1);
    const b = face(-1);
    const pick = a.dist <= b.dist ? a : b;
    return { pos: pick.pos, normal: pick.normal, width: DOOR_JAMB_SCREEN.width * 0.9, height: DOOR_JAMB_SCREEN.height * 0.9 };
  }

  /**
   * Back to the level as authored (new game, load; ADR-0016/0023): door states, trigger
   * `once` latches, vents, light patterns and tints, and key pickups the player does not hold.
   * Sequences then re-apply story state from the flags (`quiet_restore`).
   */
  resetToData(): void {
    for (const d of this.doors) {
      d.granted = false;
      d.held = false;
      d.forced = null;
      this.setDoorState(d, d.data.state);
      d.target = d.state === 'open' ? 1 : 0;
      d.open = d.target;
      d.visual.setOpen(d.open);
      d.away = 0;
      d.moving = null;
      d.collider.enabled = d.open < 0.6;
    }
    for (const t of this.triggers) t.fired = false;
    this.setPower('mains');
    this.lights.items.forEach((it, i) => {
      it.pattern = this.initialPatterns[i] ?? it.pattern;
    });
    // Authored patterns are back: every room's capture is retaken as the player comes near (room-light-response D2).
    for (const r of this.rooms) this.bumpLighting(r.data.id);
    for (const room of [...this.tinted.keys()]) this.tintRoomLights(room, 'none');
    for (const id of this.namedLights.keys()) this.setLight(id, this.namedLights.get(id)!.slot.item.pattern, 'none');
    for (const v of this.vents) {
      v.open = false;
      v.granted = false;
    }
    for (const pk of this.pickups) pk.mesh.visible = !this.deps.inventory?.has(pk.data.item) && this.pickupShown(pk.data);
    for (const r of this.source.rooms) if (r.water) this.water.room(r.id)?.setLevel(r.water.level);
    // Props that hold story state (blinds, screens, camera feeds) go back to their authored look.
    this.deps.events.emit('level:reset', {});
  }

  /**
   * Recolour a room's lights and ambient (ADR-0014 beat 2 emergency red): "emergency", a
   * "#rrggbb" colour, or "none" to restore the authored colours. False for unknown rooms.
   */
  tintRoomLights(roomId: string, tint: string): boolean {
    const room = this.roomById.get(roomId);
    if (!room) return false;
    const glowsOf = (): THREE.Color[] => room.slots.flatMap((s) => s.item.emissives.map((m) => m.emissive));
    let saved = this.tinted.get(roomId);
    if (tint === 'none') {
      if (!saved) return true;
      this.bumpLighting(roomId);
      room.slots.forEach((s, i) => s.color.copy(saved!.slots[i] ?? s.color));
      glowsOf().forEach((c, i) => c.copy(saved!.glows[i] ?? c));
      room.ambient.sky.copy(saved.sky);
      room.ambient.ground.copy(saved.ground);
      room.ambient.intensity = saved.intensity;
      this.tinted.delete(roomId);
      return true;
    }
    if (!saved) {
      saved = {
        slots: room.slots.map((s) => s.color.clone()),
        glows: glowsOf().map((c) => c.clone()),
        sky: room.ambient.sky.clone(),
        ground: room.ambient.ground.clone(),
        intensity: room.ambient.intensity,
      };
      this.tinted.set(roomId, saved);
    }
    const emergency = tint === 'emergency';
    // "black": a true blackout (a scripted escape in the dark): fixtures, their glow and the room's ambient all go to nothing.
    const black = tint === 'black';
    const color = new THREE.Color(emergency ? '#ff2a1a' : black ? '#000000' : tint);
    for (const s of room.slots) s.color.copy(color);
    for (const c of glowsOf()) c.copy(color);
    if (emergency) {
      room.ambient.sky.set(AMBIENT.emergency.sky);
      room.ambient.ground.set(AMBIENT.emergency.ground);
      room.ambient.intensity = AMBIENT.emergency.intensity;
    }
    if (black) room.ambient.intensity = 0;
    this.bumpLighting(roomId);
    return true;
  }

  // ---------------------------------------------------------------- room light response (room-light-response)

  /** The room's lighting state version (design D2): a capture that saw an older one is stale. */
  lightingVersion(roomId: string): number {
    return this.lightVersions.get(roomId) ?? 0;
  }

  /** Mark a room's lighting as changed, so its capture is retaken when the player is near. */
  private bumpLighting(roomId: string): void {
    this.lightVersions.set(roomId, this.lightingVersion(roomId) + 1);
  }

  /** The camera's room (as of the last `update`). */
  currentRoom(): string | null {
    return this.current?.data.id ?? null;
  }

  /** Rooms joined to `roomId` through portals passable right now. The array is reused. */
  neighbours(roomId: string): readonly string[] {
    return this.portalCuller.neighbours(roomId, this.neighbourScratch);
  }

  /** Where a room is captured from: its `atmosphere.capture`, else the centre of its area 1.6 m above its deck (design D1). */
  capturePoint(roomId: string, out: THREE.Vector3): THREE.Vector3 {
    const room = this.roomById.get(roomId);
    const authored = room?.data.atmosphere?.capture;
    if (authored) return out.set(authored[0], authored[1], authored[2]);
    if (!room || room.cells.length === 0) return out.set(0, EYE_HEIGHT, 0);
    const box = new THREE.Box3();
    for (const c of room.cells) box.union(c);
    const deck = Math.min(...room.cells.map((c) => c.min.y + 0.5));
    box.getCenter(out).setY(deck + 1.6);
    // An L-shaped room's centre can fall outside it: use the nearest cell centre then.
    if (!room.cells.some((c) => c.containsPoint(out))) {
      let best = Infinity;
      const p = out.clone();
      for (const c of room.cells) {
        const cc = c.getCenter(new THREE.Vector3()).setY(c.min.y + 0.5 + 1.6);
        const d = cc.distanceToSquared(p);
        if (d < best) {
          best = d;
          out.copy(cc);
        }
      }
    }
    return out;
  }

  /** Put the level's objects on the capture layer; particles (dust) stay off it (design D1). */
  prepareCapture(): void {
    this.group.traverse((o) => o.layers.enable(CAPTURE_LAYER));
    this.dust.points.layers.disable(CAPTURE_LAYER);
  }

  /**
   * Render a room capture face from `eye` (design D1): rooms culled for the face camera, lights bound around the eye
   * unshadowed and at their steady pattern values, and the bounce probe off so a capture never feeds on itself.
   * The player's own view is set up again by the next `update`.
   */
  captureFromEye(eye: THREE.Vector3, draw: () => void, camera: THREE.Camera): void {
    const room = this.roomAt(eye);
    this.cull(room, undefined, camera);
    this.bindLights(room, eye, false);
    applySteadyLights(this.lights.items);
    this.pool.finish();
    this.shadowPool.finish();
    const probe = this.probe.intensity;
    this.probe.intensity = 0;
    try {
      draw();
    } finally {
      this.probe.intensity = probe;
    }
  }

  /** A room's bounce light landed from its capture (raw radiance coefficients). */
  setRoomIrradiance(roomId: string, sh: THREE.SphericalHarmonics3): void {
    this.roomSh.set(roomId, sh);
  }

  doorStates(): Record<string, DoorState> {
    return Object.fromEntries(this.doors.map((d) => [d.data.id, d.state]));
  }

  /** Set the pattern of every light in a room. False if the room has none. */
  /**
   * Switch one named light (render-lighting spec: a single scripted light): its pattern, a tint ("emergency", a
   * "#rrggbb" colour, or "none" for its own colour), and an optional auxiliary `power` scale in [0, 1] that
   * overrides station backup power for this light alone until mains return or the level resets.
   */
  setLight(id: string, pattern: LightPattern, tint?: string, power?: number): boolean {
    const named = this.namedLights.get(id);
    if (!named) return false;
    const clampedPower = power !== undefined ? Math.max(0, Math.min(1, power)) : undefined;
    const powerChanged = clampedPower !== undefined && clampedPower !== named.slot.item.power;
    // A light switching off or on (or recoloured) changes its room's captured look; a flicker does not (design D2).
    if (tint !== undefined || powerChanged || steadyPatternValue(named.slot.item.pattern) !== steadyPatternValue(pattern)) {
      const room = this.rooms.find((r) => r.slots.some((s) => s.item === named.slot.item));
      if (room) this.bumpLighting(room.data.id);
    }
    named.slot.item.pattern = pattern;
    if (clampedPower !== undefined) {
      named.slot.item.power = clampedPower;
      if (clampedPower > 0 && tint === undefined && this.powerState === 'backup') {
        named.slot.color.copy(named.color);
        named.slot.item.emissives.forEach((m, i) => m.emissive.copy(named.glows[i] ?? m.emissive));
        const saved = this.backupSaved.get(named.slot);
        if (saved) named.slot.range = saved.range;
      }
    }
    if (tint !== undefined) {
      const color = tint === 'none' ? named.color : new THREE.Color(tint === 'emergency' ? '#ff2a1a' : tint);
      named.slot.color.copy(color);
      named.slot.item.emissives.forEach((m, i) => m.emissive.copy(tint === 'none' ? named.glows[i] ?? m.emissive : color));
    }
    return true;
  }

  /** The player's flashlight, a light of the seen test (ep02-freight-followups D9). */
  setViewLight(light: THREE.SpotLight | null): void {
    this.viewLight = light;
  }

  /**
   * What the player sees (ep02-freight-followups D9): the last frame's camera, every live light of the level and the
   * flashlight while it is on. Null before the first frame with a camera.
   */
  playerView(): PlayerView | null {
    const cam = this.viewCamera;
    if (!cam) return null;
    cam.updateMatrixWorld();
    this.seenProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.seenFrustum.setFromProjectionMatrix(this.seenProj);
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    return { eye, frustum: this.seenFrustum, lights: this.viewLights(), blocked: (a, b) => sightBlocked(this.collision, a, b) };
  }

  /**
   * The player is examining an object in his hands (examine-objects D8): the session sets it. Meanwhile he sees nothing,
   * so every scene asking `seen` treats him as looking at no door and no body.
   */
  examining = false;

  /** Is a body (a sphere about `centre`) seen by the player: on screen, in his line of sight and lit (D9)? Never while he
   *  is examining an object (examine-objects D8). */
  seenByPlayer(centre: { x: number; y: number; z: number }, radius: number): boolean {
    if (this.examining) return false;
    return isSeenByPlayer(this.playerView(), centre, radius);
  }

  /** How lit a point is by the level's live lights and the flashlight (0: dark), on the seen test's scale. */
  lightAt(p: { x: number; y: number; z: number }): number {
    return lightAt(this.viewLights(), p);
  }

  private viewLights(): ViewLight[] {
    const out: ViewLight[] = [];
    for (const r of this.rooms) {
      for (const s of r.slots) {
        const intensity = s.item.base * s.item.level;
        if (intensity > 0.005) out.push({ x: s.position.x, y: s.position.y, z: s.position.z, range: s.range, intensity });
      }
    }
    const f = this.viewLight;
    if (f && f.intensity > 0.01) {
      f.updateMatrixWorld();
      f.target.updateMatrixWorld();
      const at = new THREE.Vector3().setFromMatrixPosition(f.matrixWorld);
      const dir = new THREE.Vector3().setFromMatrixPosition(f.target.matrixWorld).sub(at).normalize();
      out.push({ x: at.x, y: at.y, z: at.z, range: f.distance, intensity: f.intensity, dir, cosOuter: Math.cos(f.angle) });
    }
    return out;
  }

  /** Current station power (station-power spec). */
  get power(): StationPower {
    return this.powerState;
  }

  /**
   * Station power (station-power spec, render-lighting "Backup lights"). Under `backup` every room's main lights go
   * out and only its backup lights glow: `emergency` slots and lights marked `backup`, or the room's first claimed
   * light when it has neither. Patterns and tints stay stored per light, so `mains` puts every light back as it was.
   */
  setPower(state: StationPower): void {
    if (state === this.powerState) return;
    this.powerState = state;
    for (const room of this.rooms) {
      this.bumpLighting(room.data.id);
      const marked = room.slots.filter((s) => s.kind === 'emergency' || s.backup === true);
      const backups = new Set(marked.length > 0 ? marked : room.slots.slice(0, 1));
      for (const s of room.slots) {
        const isBackup = backups.has(s);
        if (state === 'mains') {
          s.item.power = 1;
          const saved = this.backupSaved.get(s);
          if (saved) {
            s.color.copy(saved.color);
            s.item.emissives.forEach((m, i) => m.emissive.copy(saved.glows[i] ?? m.emissive));
            s.range = saved.range;
            // A standby beacon goes dark again, unless a script has switched it meanwhile.
            if (s.kind === 'emergency' && saved.pattern === 'off' && s.item.pattern === 'steady') s.item.pattern = 'off';
            this.backupSaved.delete(s);
          }
          continue;
        }
        s.item.power = isBackup ? (s.backupScale ?? BACKUP_LIGHT.scale) : 0;
        if (!isBackup) continue;
        this.backupSaved.set(s, { color: s.color.clone(), glows: s.item.emissives.map((m) => m.emissive.clone()), range: s.range, pattern: s.item.pattern });
        // An emergency beacon on standby (`off` on main power) comes on when the mains fail.
        if (s.kind === 'emergency' && s.item.pattern === 'off') s.item.pattern = 'steady';
        if (!s.ownColor) {
          s.color.set(BACKUP_LIGHT.color);
          for (const m of s.item.emissives) m.emissive.set(BACKUP_LIGHT.color);
        }
        if (s.backupScale === undefined) s.range *= BACKUP_LIGHT.range;
      }
    }
    this.deps.events.emit('power:changed', { state });
  }

  setRoomLights(room: string, pattern: LightPattern): boolean {
    let any = false;
    let changed = false;
    for (const it of this.lights.items) {
      if (!it.name.startsWith(`${room} `)) continue;
      if (steadyPatternValue(it.pattern) !== steadyPatternValue(pattern)) changed = true;
      it.pattern = pattern;
      any = true;
    }
    if (changed) this.bumpLighting(room);
    return any;
  }

  /** Broken fixtures (`sparks: true`) of the visible rooms, with their last brightness. */
  private readonly sparkers: Array<{ room: RoomRuntime; position: THREE.Vector3; light: ControlledLight; prev: number }> = [];

  /** A broken fixture throws sparks when its tube cuts out or strikes back on (flooded-tunnel spec). */
  private updateSparks(): void {
    for (const s of this.sparkers) {
      const now = s.light.level;
      const strike = s.prev < 0.4 && now > 0.75;
      const cut = s.prev > 0.75 && now < 0.3;
      if ((strike || cut) && s.room.visible) this.deps.events.emit('light:sparks', { x: s.position.x, y: s.position.y, z: s.position.z, strong: cut });
      s.prev = now;
    }
  }

  /** Pattern of each room's first light, enough to snapshot and restore. */
  roomLightPatterns(): Record<string, LightPattern> {
    const out: Record<string, LightPattern> = {};
    for (const r of this.rooms) {
      const first = this.lights.items.find((it) => it.name.startsWith(`${r.data.id} `));
      if (first) out[r.data.id] = first.pattern;
    }
    return out;
  }

  /** Eye position and yaw (radians) of the authored checkpoint `id`, scripted ones included; null for an unknown id. */
  checkpointSpot(id: string): { position: THREE.Vector3; yaw: number } | null {
    const cp = this.source.checkpoints.find((c) => c.id === id);
    return cp ? { position: new THREE.Vector3(cp.pos[0], cp.pos[1] + EYE_HEIGHT, cp.pos[2]), yaw: deg(cp.yaw) } : null;
  }

  /** A named anchor from the level data (`anchor:<id>` in sequences). Yaw in radians. Copies. */
  anchor(id: string): { pos: THREE.Vector3; yaw: number } | null {
    const a = this.anchors.get(id);
    return a ? { pos: a.pos.clone(), yaw: a.yaw } : null;
  }

  /**
   * An authored walk (ADR-0028): its control points (anchors resolved to feet positions) and
   * default speed, or null if no room has it.
   */
  walk(id: string): { points: P3[]; speed?: number } | null {
    const w = this.walks.get(id);
    if (w) {
      const points: P3[] = [];
      for (const pt of w.points) {
        const a = typeof pt === 'string' ? this.anchors.get(pt) : null;
        if (typeof pt === 'string' && !a) return null;
        const v = a ? a.pos : { x: (pt as number[])[0]!, y: (pt as number[])[1]!, z: (pt as number[])[2]! };
        points.push({ x: v.x, y: v.y, z: v.z });
      }
      return { points, ...(w.speed !== undefined ? { speed: w.speed } : {}) };
    }
    return null;
  }

  /** Every authored walk id (ADR-0028), for tests and debug overlays. */
  walkIds(): string[] {
    return [...this.walks.keys()];
  }

  /** Every anchor id, for tests and debug overlays. */
  anchorIds(): string[] {
    return [...this.anchors.keys()];
  }

  /** NPCs placed by room `npcs` entries, resolved to positions (yaw in radians). Copies. */
  npcSpawns(): LevelNpc[] {
    return this.npcList.map((n) => ({ ...n, pos: n.pos.clone() }));
  }

  /** World position of a door or a room's centre, for look-at and sound targets. */
  anchorPosition(kind: 'door' | 'room', id: string): THREE.Vector3 | null {
    if (kind === 'door') return this.doors.find((d) => d.data.id === id)?.center.clone() ?? null;
    const room = this.rooms.find((r) => r.data.id === id);
    if (!room || room.cells.length === 0) return null;
    const box = new THREE.Box3();
    for (const c of room.cells) box.union(c);
    return box.getCenter(new THREE.Vector3());
  }

  /**
   * What lights each claimed slot of the visible rooms this frame, for the ?debug lighting overlay (shadow-rich-rooms D9):
   * a shadow spot, a fill light, or nothing (the pool was full, or the light is out).
   */
  lightingState(): {
    slots: Array<{ slot: PooledSlot; by: 'shadow' | 'fill' | 'none' }>;
    claimed: number;
    room: string | null;
  } {
    const slots: Array<{ slot: PooledSlot; by: 'shadow' | 'fill' | 'none' }> = [];
    for (const r of this.rooms) {
      if (!r.visible) continue;
      for (const s of r.slots) {
        const l = s.item.light;
        slots.push({ slot: s, by: l instanceof THREE.SpotLight ? 'shadow' : l ? 'fill' : 'none' });
      }
    }
    return { slots, claimed: slots.length, room: this.current?.data.id ?? null };
  }

  /**
   * Knock swinging lamps within `radius` of `at` (a shotgun blast): each gains up to `strength` rad/s of swing, less
   * with distance, away from the blast. Returns how many were knocked (render-lighting "Swaying lights").
   */
  joltLightsNear(at: THREE.Vector3, radius: number, strength: number): number {
    let n = 0;
    for (const s of this.swingers) {
      const d = s.rest.distanceTo(at);
      if (d > radius) continue;
      const side = Math.sign(this.scratch2.copy(s.rest).sub(at).dot(s.along)) || 1;
      joltSwing(s.swing.jolt!, side * strength * (1 - d / radius));
      n++;
    }
    return n;
  }

  /** Knock swinging lamps whose bulb a shot's ray (from `from` along `dir`, `length` m) passes within `reach` m of. */
  joltLightsAlong(from: THREE.Vector3, dir: THREE.Vector3, length: number, strength: number, reach = 0.3): number {
    let n = 0;
    for (const s of this.swingers) {
      const t = this.scratch2.copy(s.rest).sub(from).dot(dir);
      if (t < 0 || t > length) continue;
      const closest = this.scratch2.copy(from).addScaledVector(dir, t);
      if (closest.distanceTo(s.rest) > reach) continue;
      joltSwing(s.swing.jolt!, (Math.sign(dir.dot(s.along)) || 1) * strength);
      n++;
    }
    return n;
  }

  /** Knock every swinging lamp in a room (the `lightJolt` sequence action). False when the room has none. */
  joltRoomLights(roomId: string, strength: number): boolean {
    let any = false;
    for (const s of this.swingers) {
      if (s.room !== roomId) continue;
      joltSwing(s.swing.jolt!, strength);
      any = true;
    }
    return any;
  }

  /** Controlled light fixtures in a room (for positional fluorescent buzz and flicker arcs), with their slot kind. */
  roomLights(roomId: string): ReadonlyArray<{ position: THREE.Vector3; light: ControlledLight; kind: LightSlotKind }> {
    const room = this.rooms.find((r) => r.data.id === roomId);
    if (!room) return [];
    return room.slots.map((s) => ({ position: s.position, light: s.item, kind: s.kind }));
  }

  // ---------------------------------------------------------------- door + trigger logic

  private setDoorState(door: DoorRuntime, state: DoorState): void {
    if (door.state === state) return;
    door.state = state;
    this.deps.events.emit('door:state', { id: door.data.id, state });
    if (state === 'open') this.deps.events.emit('door:opened', { id: door.data.id });
    if (state === 'closed') this.deps.events.emit('door:closed', { id: door.data.id });
  }

  private unlockDoor(door: DoorRuntime, by: UnlockSource): boolean {
    if (door.state !== 'locked') return false;
    const need = door.data.unlockBy ?? 'player';
    if (by !== 'script' && by !== need) return false;
    this.setDoorState(door, 'closed');
    this.deps.events.emit('door:unlocked', { id: door.data.id, by });
    return true;
  }

  private openDoor(door: DoorRuntime): boolean {
    if (door.state !== 'closed' && door.state !== 'open') return false;
    this.setDoorState(door, 'open');
    door.target = 1;
    door.away = 0;
    return true;
  }

  private fire(t: TriggerRuntime): void {
    if (t.fired && t.data.once !== false) return;
    t.fired = true;
    this.deps.events.emit('trigger:fired', { id: t.data.id, event: t.data.emit, once: t.data.once !== false });
    // The emit name is a bus event too (spawn points' `on`, `area:dark`, sequence triggers).
    (this.deps.events.emit as (name: string, payload: unknown) => void)(t.data.emit, { id: t.data.id });
    const set = this.named.get(t.data.emit);
    if (set) for (const fn of [...set]) fn();
  }

  private updateDoors(dt: number, eye: THREE.Vector3): void {
    for (const d of this.doors) {
      const dx = eye.x - d.center.x;
      const dz = eye.z - d.center.z;
      const dist = Math.hypot(dx, dz);
      const nearY = Math.abs(eye.y - EYE_HEIGHT - (d.center.y - 1.2)) < 1.5;
      if (d.openOnRelease && (d.state !== 'closed' || !this.holding(d))) {
        d.openOnRelease = false;
        if (d.state === 'closed') this.openDoor(d);
      }
      if (d.auto) {
        const actor = this.nearestActor(d);
        if (d.state === 'closed' && dist < 2.6 && nearY && this.doorAccessOpen(d) && !this.holding(d)) {
          if (d.data.access) this.gate('door', d.data.id, d.data.access, d);
          this.openDoor(d);
        }
        else if (d.state === 'closed' && actor < 1.8) this.openDoor(d);
        else if (d.state === 'open' && !d.held) {
          // Hold open until the leaves finish opening and nobody is nearby for AUTO_DOOR_HOLD seconds.
          d.away = d.open >= 1 && dist > AUTO_CLOSE_PLAYER_DIST && actor > AUTO_CLOSE_ACTOR_DIST ? d.away + dt : 0;
          if (d.away >= AUTO_DOOR_HOLD) {
            this.setDoorState(d, 'closed');
            d.target = 0;
          }
        }
      }
      if (d.state !== 'open' && d.target > 0) d.target = 0;
      // A pried door holds its forced opening whatever its state.
      if (d.forced) d.target = d.forced.target;
      // Never close on the player standing in the doorway: auto doors smoothly re-open, sealed/manual doors pause.
      if (d.target === 0 && d.open > 0 && dist < 0.9) {
        if (d.auto && this.doorAccessOpen(d)) this.openDoor(d);
        else d.target = d.open;
      }
      const travelTime =
        typeof d.data.params?.['travelTime'] === 'number' && d.data.params['travelTime'] > 0
          ? d.data.params['travelTime']
          : d.visual.travelTime;
      const speed = d.forced ? dt * d.forced.rate : dt / travelTime;
      if (d.open !== d.target) {
        const dir: 'open' | 'close' = d.open < d.target ? 'open' : 'close';
        if (d.moving !== dir) {
          d.moving = dir;
          this.deps.events.emit('door:move', { id: d.data.id, kit: d.data.kit, dir, progress: d.open, position: d.center.clone(), ...(typeof d.data.params?.['openSfx'] === 'string' ? { openSfx: d.data.params['openSfx'] } : {}), ...(typeof d.data.params?.['openSfxGain'] === 'number' ? { openSfxGain: d.data.params['openSfxGain'] } : {}), ...(d.data.params?.['openSfxFixed'] === true ? { openSfxFixed: true } : {}) });
        }
        d.open = dir === 'open' ? Math.min(d.target, d.open + speed) : Math.max(d.target, d.open - speed);
        const e = d.open * d.open * (3 - 2 * d.open);
        d.visual.setOpen(e);
        if (d.open === d.target) d.moving = null;
      } else {
        d.moving = null;
      }
      d.collider.enabled = d.open < 0.6;
    }
  }

  private updateTriggers(eye: THREE.Vector3): void {
    const feet = this.scratch2.set(eye.x, eye.y - EYE_HEIGHT + 0.1, eye.z);
    for (const t of this.triggers) {
      const inside = t.box.containsPoint(feet) || t.box.containsPoint(eye);
      if (inside !== t.inside) {
        t.inside = inside;
        if ((inside && t.data.on === 'enter') || (!inside && t.data.on === 'exit')) this.fire(t);
      }
    }
  }

  /** All volumetric floor-mist volumes authored in this level (volumetric-fog spec). */
  fogVolumes(): FogVolumeState[] {
    return this.fogVolumeList;
  }

  /** Fade (or snap when `seconds <= 0`) a room's volumetric floor-mist density scale. */
  setFogVolume(roomId: string, scale: number, seconds = 0): boolean {
    const vol = this.fogVolumeByRoom.get(roomId);
    if (!vol) return false;
    vol.setDensity(scale, seconds);
    return true;
  }

  /**
   * Override a room's `FogExp2` (ep03-conservatory-overhaul D7): ease its density, and its colour when `color` is given,
   * to the target over `seconds` (at once when `seconds <= 0`). `density` null eases back to the authored atmosphere.
   * The scene fog follows the current room's values as before. A level reset puts every room back as authored. False
   * for an unknown room.
   */
  setRoomFog(roomId: string, density: number | null, seconds = 0, color?: string | null): boolean {
    const room = this.roomById.get(roomId);
    if (!room) return false;
    const authored = room.data.atmosphere;
    const toDensity = density === null ? (authored?.fogDensity ?? DEFAULT_FOG_DENSITY) : Math.max(0, Math.min(ROOM_FOG_MAX_DENSITY, density));
    const toColor =
      density === null || color === null ? new THREE.Color(authored?.fog ?? DEFAULT_FOG) : color !== undefined ? new THREE.Color(color) : room.fog.clone();
    if (seconds <= 0) {
      this.roomFogTweens.delete(roomId);
      room.fogDensity = toDensity;
      room.fog.copy(toColor);
      return true;
    }
    this.roomFogTweens.set(roomId, { room, fromDensity: room.fogDensity, toDensity, fromColor: room.fog.clone(), toColor, elapsed: 0, seconds });
    return true;
  }

  /** A room's current `FogExp2` target (tests and debug); null for an unknown room. */
  roomFog(roomId: string): { density: number; color: number } | null {
    const room = this.roomById.get(roomId);
    return room ? { density: room.fogDensity, color: room.fog.getHex() } : null;
  }

  /**
   * Light a room by another ambient preset while it lasts (ep03-conservatory-blackout D2: the dome with its grow lights
   * cut); null puts back its authored one. The scene eases to it as on a change of room, at once on the next first frame.
   * A level reset puts every room back. False for an unknown room.
   */
  setAmbient(roomId: string, preset: AmbientPreset | null): boolean {
    const room = this.roomById.get(roomId);
    if (!room) return false;
    if (preset === null ? !this.ambientOverrides.has(roomId) : this.ambientOverrides.get(roomId) === preset) return true;
    if (preset === null) this.ambientOverrides.delete(roomId);
    else this.ambientOverrides.set(roomId, preset);
    applyAmbient(room.ambient, AMBIENT[preset ?? room.data.atmosphere?.ambient ?? 'normal']);
    this.bumpLighting(roomId);
    return true;
  }

  /** The preset a room is lit by now (tests and debug); null for an unknown room. */
  roomAmbient(roomId: string): { preset: AmbientPreset; intensity: number; exposure: number } | null {
    const room = this.roomById.get(roomId);
    if (!room) return null;
    return { preset: this.ambientOverrides.get(roomId) ?? room.data.atmosphere?.ambient ?? 'normal', intensity: room.ambient.intensity, exposure: room.ambient.exposure };
  }

  /** Every room's `FogExp2` back to its authored atmosphere, at once. */
  private resetRoomFog(): void {
    this.roomFogTweens.clear();
    for (const r of this.rooms) {
      r.fogDensity = r.data.atmosphere?.fogDensity ?? DEFAULT_FOG_DENSITY;
      r.fog.set(r.data.atmosphere?.fog ?? DEFAULT_FOG);
    }
  }

  private updateRoomFog(dt: number): void {
    for (const [id, tw] of this.roomFogTweens) {
      tw.elapsed = Math.min(tw.seconds, tw.elapsed + dt);
      const t = tw.elapsed / tw.seconds;
      const k = t * t * (3 - 2 * t);
      tw.room.fogDensity = tw.fromDensity + (tw.toDensity - tw.fromDensity) * k;
      tw.room.fog.copy(tw.fromColor).lerp(tw.toColor, k);
      if (tw.elapsed >= tw.seconds) this.roomFogTweens.delete(id);
    }
  }

  /** Forward a moving actor's feet position into any matching volumetric floor-mist volume. */
  trackFogActor(id: string, x: number, y: number, z: number, dt: number, radius = 0.55, weight = 1): void {
    for (const v of this.fogVolumeList) if (v.visible) v.trackActor(id, x, y, z, dt, radius, weight);
  }

  /** Emit a radial wake puff into any volumetric floor-mist volume covering `(x, z)`. */
  fogImpulse(x: number, z: number, radius = 1.0, strength = 1.0): void {
    for (const v of this.fogVolumeList) v.impulse(x, z, radius, strength);
  }

  /**
   * The volumetric pass's quality (render-quality tiers). At `off` (Low) smoke volumes show their stand-in layers instead
   * (volumetric-fog "Smoke on Low quality"); switching needs no rebuild.
   */
  setVolumetricQuality(q: VolumetricFogQuality): void {
    this.smokeStandIn = q === 'off';
  }

  /** The Low-quality smoke layers of a room's smoke volume (tests). */
  smokeLayersOf(roomId: string): SmokeLayers | null {
    return this.smokeLayers.find((s) => s.room.data.id === roomId)?.layers ?? null;
  }

  /** Reset all volumetric floor-mist fades and wakes (restart / restore). */
  resetFogVolumes(): void {
    for (const v of this.fogVolumeList) v.reset();
  }

  /**
   * Collect live dynamic lights in visible rooms (pooled + shadow lights) plus the player's flashlight
   * for the volumetric floor-mist pass (volumetric-fog spec: Live room lights and flashlight illuminate the mist).
   */
  collectFogLights(flashlight?: THREE.SpotLight | null): readonly FogLightInput[] {
    const out = this.fogLightsScratch;
    out.length = 0;
    if (this.fogVolumeList.length === 0) return out;
    if (flashlight && flashlight.intensity > 0.01) {
      this.fogFlashDir.subVectors(flashlight.target.position, flashlight.position).normalize();
      out.push({
        position: flashlight.position,
        color: flashlight.color.clone().multiplyScalar(flashlight.intensity),
        range: flashlight.distance,
        spotDir: this.fogFlashDir,
        cosOuter: Math.cos(flashlight.angle),
        cosInner: Math.cos(flashlight.angle * (1 - flashlight.penumbra)),
        isFlashlight: true,
      });
    }
    for (const r of this.rooms) {
      if (!r.visible) continue;
      for (const s of r.slots) {
        if (s.pooled === false) continue;
        const intensity = s.item.base * s.item.level;
        if (intensity <= 0.005) continue;
        const light = s.item.light;
        if (light instanceof THREE.SpotLight) {
          const dir = new THREE.Vector3().subVectors(light.target.position, light.position).normalize();
          out.push({
            position: light.position,
            color: light.color.clone().multiplyScalar(intensity),
            range: light.distance,
            spotDir: dir,
            cosOuter: Math.cos(light.angle),
            cosInner: Math.cos(light.angle * (1 - light.penumbra)),
          });
        } else {
          out.push({
            position: s.position,
            color: s.color.clone().multiplyScalar(intensity),
            range: s.range,
          });
        }
      }
    }
    // Props' fog-only light points (a fire's flames lighting its smoke, ep02-lobby-fire-redo D3): no scene light.
    for (const e of this.fogEmitterList) {
      if (!this.roomById.get(e.room)?.visible) continue;
      if (e.slot.active && !e.slot.active()) continue;
      const k = e.slot.intensity(this.lastTime);
      if (k <= 0.005) continue;
      out.push({ position: e.position, color: e.scratch.copy(e.color).multiplyScalar(k), range: e.slot.range });
    }
    return out;
  }

  // ---------------------------------------------------------------- per frame

  update(t: number, dt: number, eye: THREE.Vector3, reducedFlashing: boolean, camera?: THREE.Camera, visualOnly = false): void {
    this.feetY = eye.y - EYE_HEIGHT;
    if (camera) this.viewCamera = camera;
    const room = this.roomAt(eye);
    if (room && room !== this.current) {
      this.current = room;
      this.deps.events.emit('room:entered', {
        id: room.data.id,
        name: room.data.name,
        reverb: room.data.atmosphere?.reverb,
        ambience: room.data.atmosphere?.ambience,
      });
    }
    this.updateDoors(dt, eye);
    if (!visualOnly) this.updateTriggers(eye);
    if (this.propTweens.size) this.updatePropTweens(dt);
    if (this.doorRattles.size) this.updateDoorRattles(dt);
    this.water.update(dt);
    const feet = { x: eye.x, y: this.feetY, z: eye.z };
    if (!visualOnly) for (const piece of this.setPieces) piece.update?.(dt, feet);
    if (this.roomFogTweens.size) this.updateRoomFog(dt);

    // Frustum-clipped multi-hop portal culling.
    const cur = this.current;
    this.cull(cur, room ? undefined : eye, camera);

    // Atmosphere follows the current room.
    if (cur) {
      const scene = this.deps.scene;
      const fog = scene.fog;
      const k = this.atmosphereReady ? 1 - Math.exp(-dt * 1.5) : 1;
      this.atmosphereReady = true;
      if (fog instanceof THREE.FogExp2) {
        fog.color.lerp(cur.fog, k);
        fog.density += (cur.fogDensity - fog.density) * k;
        if (scene.background instanceof THREE.Color) scene.background.copy(fog.color);
      }
      // A runtime whiteout (setRoomFog above the authored density) also covers the exterior behind the glass, whose
      // shaders draw without scene fog: the sea, the floodlight beams and the sea life (ep03-conservatory-overhaul 5.4).
      const mist = Math.max(0, cur.fogDensity - (cur.data.atmosphere?.fogDensity ?? DEFAULT_FOG_DENSITY));
      const ext = exteriorUniforms;
      ext.uMistDensity.value += (mist - ext.uMistDensity.value) * k;
      if (ext.uMistDensity.value < 1e-4) ext.uMistDensity.value = 0;
      ext.uMistColor.value.copy(fog instanceof THREE.FogExp2 ? fog.color : cur.fog);
      const amb = this.powerState === 'backup' && !cur.ambient.ownCircuit ? this.backupAmbient : cur.ambient;
      // Bounce light (room-light-response D5): with a capture, the probe carries `w` of the preset and the hemisphere the rest.
      const sh = this.roomSh.get(cur.data.id);
      const w = sh ? this.bounceShare : 0;
      if (sh) normaliseProbe(sh, amb, w, this.probeTarget);
      else for (const v of this.probeTarget.coefficients) v.set(0, 0, 0);
      lerpSh(this.probe.sh, this.probeTarget, k);
      this.hemi.color.lerp(amb.sky, k);
      this.hemi.groundColor.lerp(amb.ground, k);
      this.hemi.intensity += (amb.intensity * (1 - w) - this.hemi.intensity) * k;
      this.keyFill.color.lerp(amb.keyColor, k);
      this.keyFill.intensity += (amb.keyIntensity - this.keyFill.intensity) * k;
      this.exposure += (amb.exposure - this.exposure) * k;
      roomExposure.value = this.exposure;
      roomWarmth.value += (amb.warmth - roomWarmth.value) * k;
    }

    // Light pool: slots of visible rooms, current room first; shadow lights to what is in view.
    let frustum: THREE.Frustum | null = null;
    if (camera) {
      camera.updateMatrixWorld();
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum = this.viewFrustum.setFromProjectionMatrix(this.viewProj);
    }
    this.bindLights(cur, eye, true, dt, frustum);
    this.updateGatedProps(frustum);
    this.examinables?.sync();
    this.lastTime = t;
    this.lastFlashing = reducedFlashing;
    flashingState.reduced = reducedFlashing;
    this.lights.update(t, reducedFlashing);
    this.updateSparks();
    this.pool.finish();
    this.shadowPool.finish();

    for (const r of this.rooms) if (r.visible) for (const tick of r.ticks) tick(t, dt, eye);
    for (const vol of this.fogVolumeList) {
      vol.visible = this.roomById.get(vol.room)?.visible ?? false;
      vol.advance(dt);
    }
    for (const s of this.smokeLayers) {
      if (!s.room.visible) continue;
      // Tinted by the room's lamps as they are now (a `fire` pattern flickers them).
      const light = this.smokeLight.setRGB(0, 0, 0);
      for (const slot of s.room.slots) {
        const k = slot.item.base * slot.item.level;
        if (k > 0.005) light.r += slot.color.r * k, light.g += slot.color.g * k, light.b += slot.color.b * k;
      }
      s.layers.update(t, this.smokeStandIn, light);
    }
    const outside = this.rooms.some((r) => r.visible && this.exteriorRooms.has(r.data.id));
    this.exterior.update(t, eye, outside, reducedFlashing, outside ? this.pieceLamps() : undefined);
    for (const d of this.doors) if (d.group.visible) d.visual.tick(t);
    // Taken pickups stay gone, also after loading a save that holds the item.
    const inv = this.deps.inventory;
    for (const pk of this.pickups) pk.mesh.visible = !inv?.has(pk.data.item) && this.pickupShown(pk.data);
    this.dust.update(eye, t, dt);
  }

  /**
   * Which rooms (and doors) draw when the view is in `cur`: recursive frustum-clipped portal traversal
   * across open/see-through doors, glass partitions, open `visibleFrom` boundaries, and ocean windows,
   * with a 1-hop light-bleed guard and a 360-degree transitive fallback when `camera` is omitted.
   */
  private cull(cur: RoomRuntime | null, exteriorEye?: THREE.Vector3, camera?: THREE.Camera): void {
    if (!cur) {
      for (const r of this.rooms) {
        r.visible = true;
        r.group.visible = true;
      }
      for (const d of this.doors) d.group.visible = true;
      return;
    }
    this.portalCuller.computeVisible(cur.data.id, this.visibleRoomIds, camera, exteriorEye);
    // An exterior camera can see directly into a seaward-facing pane without a source window.
    if (exteriorEye) {
      for (const w of this.hull.windows) {
        if ((exteriorEye.x - w.x) * w.dx + (exteriorEye.z - w.z) * w.dz > 0) this.visibleRoomIds.add(w.room);
      }
    }
    for (const r of this.rooms) {
      r.visible = this.visibleRoomIds.has(r.data.id);
      r.group.visible = r.visible;
    }
    for (const d of this.doors) d.group.visible = d.rooms[0].visible || d.rooms[1].visible;
  }

  /**
   * Give the visible rooms' light slots to the pooled lights, nearest `eye` first, `cur` first of all.
   * Opted-in slots take the shadow spots first, ranked by `frustum` and held across frames (render-lighting); the
   * rest share the fill pool. With `shadows` false (a side view) the shadow pool is suspended, not re-bound.
   */
  private bindLights(cur: RoomRuntime | null, eye: THREE.Vector3, shadows = true, dt = 0, frustum: THREE.Frustum | null = null): void {
    const slots = this.visibleSlots;
    const fill = this.fillSlots;
    slots.length = 0;
    fill.length = 0;
    for (const r of this.rooms) {
      if (!r.visible) {
        for (const s of r.slots) s.item.light = null;
        continue;
      }
      for (const s of r.slots) {
        if (s.pooled === false || s.item.power === 0 || (s.item.gate ? !s.item.gate.on : s.item.pattern === 'off')) {
          // Glow-only, switched off (by pattern, or by its piece's own switch), or out under backup power: patterns and tints still drive its fixture.
          s.item.light = null;
          continue;
        }
        s.priority = r === cur ? 1 : 0;
        slots.push(s);
      }
    }
    if (shadows) this.shadowPool.assign(slots, eye, { dt, frustum, casters: this.casters });
    else this.shadowPool.suspend();
    // A beam (a slot with its own narrow cone, a siren's sweep) only ever lights as a spot: as a fill point light it
    // would wash the whole room, so without a spot it keeps just its glowing lens. A wide cone marked `fill` (a sun) may.
    for (const s of slots) if (!this.shadowPool.holds(s) && (s.cone === undefined || s.fill)) fill.push(s);
    this.pool.assign(fill, eye);
  }

  /** Resize the light pools for a quality tier (render-lighting spec). Materials recompile once, on the next frame. */
  setLightBudget(budget: LightBudget): void {
    this.lightBudget = budget;
    this.applyLightBudget();
  }

  /**
   * The most pooled lights, and of those the most opted in to shadows, that any one room and the rooms linked to it
   * (doors, glass, `visibleFrom`, open or shut) can show at once. High sizes its fill pool and its shadow atlas by
   * these, so no visible light goes unlit or unshadowed for want of a pool slot (render-lighting spec).
   */
  lightDemandPeak(): { fill: number; shadow: number } {
    if (!this.portalCuller) return { fill: 0, shadow: 0 };
    let fill = 0;
    let shadow = 0;
    const linked: string[] = [];
    for (const r of this.rooms) {
      this.portalCuller.linkedRooms(r.data.id, linked);
      let f = 0;
      let s = 0;
      for (const room of [r, ...linked.map((id) => this.roomById.get(id))]) {
        for (const slot of room?.slots ?? []) {
          if (slot.pooled === false) continue;
          f++;
          if (slot.shadow === true) s++;
        }
      }
      fill = Math.max(fill, f);
      shadow = Math.max(shadow, s);
    }
    return { fill, shadow };
  }

  /** Size both pools from the current budget; on High (`fillToPeak`, atlas), from the level's peak demand too. */
  private applyLightBudget(): void {
    const b = this.lightBudget;
    const peak = this.lightDemandPeak();
    const fill = b.fillToPeak ? Math.min(Math.max(b.fillLights, peak.fill), b.fillLightsMax ?? Infinity) : b.fillLights;
    this.pool.resize(fill);
    this.shadowPool.resize(b.shadowLights, b.shadowMapSize, b.cookieSpots ?? 0, atlasBudget(b, Math.max(1, peak.shadow - b.shadowLights)));
  }

  /**
   * Draw this frame's shadow-atlas tiles (High): after `update`, before the main render. The native spots' maps are
   * drawn by three inside the main render; the atlas tiles must exist before it.
   */
  renderShadows(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    this.shadowPool.renderAtlas(renderer, this.deps.scene, camera);
  }

  /**
   * Run `draw` as if the view were at `eye` (a security camera feed, ADR-0023): the rooms it can
   * see are visible and the pooled lights are bound around it. The player's own view is set up
   * again by the next `update`, so call this before it each frame, never between `update` and the
   * main render. Light patterns are not advanced (`update` does that).
   */
  renderFromEye(eye: THREE.Vector3, draw: () => void, camera?: THREE.Camera): void {
    const room = this.roomAt(eye);
    this.cull(room, undefined, camera);
    // Feeds light their rooms unshadowed: the frame's one shadow pass belongs to the player's view.
    this.bindLights(room, eye, false);
    this.lights.update(this.lastTime, this.lastFlashing); // sets the bound lights' intensities for these slots
    this.pool.finish();
    this.shadowPool.finish();
    draw();
  }

  attract(t: number, camera: THREE.PerspectiveCamera): void {
    camera.position.copy(this.spawn.position);
    camera.position.y += Math.sin(t * 0.3) * 0.03;
    camera.rotation.set(-0.06 + Math.sin(t * 0.07) * 0.05, this.spawn.yaw + Math.sin(t * 0.09) * 0.45, 0);
  }

  /** Release geometries, non-shared materials/textures, light pools, water surfaces, navmesh and listeners. */
  dispose(): void {
    for (const off of this.offs) off();
    this.offs.length = 0;
    // Before the room groups are walked: the examinables' models free themselves, and the textures they share are not ours.
    this.examinables?.dispose();
    this.examinables = null;
    // The exterior whiteout is shared with every exterior shader (a cutscene's sea too): clear it with the level.
    exteriorUniforms.uMistDensity.value = 0;
    roomExposure.value = 1; // shared with the post chain, like the whiteout
    roomWarmth.value = 0;
    for (const src of this.highlightSources.values()) for (const part of src.parts) part.geometry.dispose();
    this.highlightSources.clear();
    for (const piece of this.setPieces) piece.dispose();
    this.setPieces.length = 0;
    for (const s of this.smokeLayers) s.layers.dispose();
    this.charredMaterials.dispose();
    this.smokeLayers.length = 0;
    this.pool.resize(0);
    this.shadowPool.resize(0, undefined, undefined, null);
    this.hemi.dispose();
    this.keyFill.dispose();
    this.probe.dispose();
    this.roomSh.clear();
    this.dust.dispose();
    for (const surface of this.waterSurfaces.values()) surface.dispose();
    this.waterSurfaces.clear();
    if (this.nav instanceof NavMeshNav) this.nav.destroy();
    this.nav = null;
    if (this.checkerMat) {
      const map = (this.checkerMat as THREE.MeshStandardMaterial).map;
      if (map) disposeTexture(map);
      this.checkerMat.dispose();
      this.checkerMat = null;
    }
    const sharedMats = new Set<THREE.Material>();
    for (const m of Object.values(this.deps.materials)) {
      if (m instanceof THREE.Material) sharedMats.add(m);
    }
    // Dropping a speculative title world must not close bitmaps used by the next level.
    const sharedTex = seabedTextures();
    const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap'] as const;
    for (const m of sharedMats) {
      const rec = m as unknown as Record<string, unknown>;
      for (const slot of texSlots) {
        const t = rec[slot];
        if (t instanceof THREE.Texture) sharedTex.add(t);
      }
    }
    const geoms = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const instanced: THREE.InstancedMesh[] = [];
    this.group.traverse((o) => {
      // An instanced mesh (the foliage scatter's plants) also frees its per-instance buffers.
      if (o instanceof THREE.InstancedMesh) instanced.push(o);
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
        if (o.geometry) geoms.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!(m instanceof THREE.Material) || sharedMats.has(m)) continue;
          mats.add(m);
          const rec = m as unknown as Record<string, unknown>;
          for (const slot of texSlots) {
            const t = rec[slot];
            if (t instanceof THREE.Texture && !sharedTex.has(t)) textures.add(t);
          }
        }
      }
    });
    for (const im of instanced) im.dispose();
    for (const g of geoms) g.dispose();
    for (const t of textures) disposeTexture(t);
    for (const m of mats) m.dispose();
    this.group.clear();
  }
}

function glowGeometry(kind: LightSlotKind): THREE.BufferGeometry {
  if (kind === 'ceiling') return new THREE.BoxGeometry(1.2, 0.02, 0.24);
  if (kind === 'emergency') return new THREE.SphereGeometry(0.075, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  if (kind === 'pendant') return new THREE.SphereGeometry(0.06, 12, 8); // the bulb inside the pendant_light shade
  return new THREE.SphereGeometry(0.07, 12, 8);
}

/** The point where two rooms' cells come closest: the middle of their shared wall, for a glass portal. */
function roomBoundaryPoint(a: readonly THREE.Box3[], b: readonly THREE.Box3[]): THREE.Vector3 {
  let best = new THREE.Vector3();
  let bestD = Infinity;
  const ca = new THREE.Vector3();
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  for (const x of a) {
    for (const y of b) {
      y.getCenter(ca);
      x.clampPoint(ca, pa);
      y.clampPoint(pa, pb);
      const d = pa.distanceToSquared(pb);
      if (d < bestD) {
        bestD = d;
        best = pa.clone().add(pb).multiplyScalar(0.5);
      }
    }
  }
  best.y = Math.min(best.y, (a[0]?.min.y ?? 0) + 1.6);
  return best;
}
