import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { trackAsset } from '../../core/pendingAssets.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import { lightStairwellStalker } from './stairwellLighting.ts';
import { fitStairwellBuild } from './stairwellBuild.ts';
import { fitStairwellSnarl } from './stairwellSnarl.ts';
import { fitStairwellHair } from './stairwellHair.ts';
import {
  CHECK_DROP, DeckNineFall, FADE_POOL, FALL_END, GRASP, IMPACT, LEAN_IN, SETTLED, SHEAR_AT, SLIP, SNAP, STEP_BACK, gripAt, saddleAt,
} from '../deckNineFall.ts';
import { APPROACH_DURATION, approachCharge } from '../stairwellApproach.ts';
import {
  DOOR_FLIGHT_S,
  DOOR_IMPACT,
  DECK_COUNT,
  DECK_HEIGHT,
  FLIGHT_B_CENTER_X,
  FLIGHT_Z_NORTH,
  FLIGHT_Z_SOUTH,
  HALF_DECK_HEIGHT,
  INNER_COLUMN_X,
  type CollapsibleFlightDeck,
  RISER_DECKS,
  stairwellTowerWaypoints,
  type RiserDeck,
} from '../stairwellTower.ts';
import type { StairwellBreachPayload, StairwellCollapsePayload, StairwellSmashPayload } from '../kit/stairwell.ts';
import type { SetPiece, SetPieceActors, SetPieceInstance, SetPieceLevel, SetPiecePhysics, SetPiecePusher } from './types.ts';

/**
 * Episode 3's Main Stairwell chase (`stairwellChase`, openspec ep03-stairwell-overhaul), one continuous climb of all eight
 * decks:
 * - The lift inspection, discovery and two locks advance on actions. Only the north Deck 4 landing starts the failures.
 * - `chase`: the Stalker charges up the real flights after the player (`HybridGait` on the treads, D5), rubber-banded on
 *   the gap between them, and smashes each inner-column riser box it passes; a riser's smash darkens the decks it feeds,
 *   above it (D3). Every shouted line draws it on faster for a moment. Giles sprints straight to Deck 9 and holds the
 *   door (D2).
 * - `caught`: it reached the player (D5): the session shows the death screen and a restart goes back to Deck 1.
 * - `collapsed`: with the player on Deck 9, it charges onto Flight 8B, which shears and takes it and three flights below
 *   down the shaft (D4, D6), with free movement and look throughout.
 */

export type StairwellChaseState = 'inspect' | 'car_lit' | 'car_confirmed' | 'motion_alert' | 'approach'
  | 'assist' | 'secured' | 'chase' | 'caught' | 'collapsed';

export type StairwellChannel = 1 | 2 | 3 | 4 | null;
export type StairwellAction = 'light' | 'confirm' | 'alert' | 'signal_lost' | 'impact' | 'left_latched' | 'right_latched';

export interface StairwellSoundCue {
  sound: SoundName;
  at?: P3;
  variant?: number;
  refDistance?: number;
  gain?: number;
  rate?: number;
  reverb?: number;
  /** Seconds before it plays. */
  delay?: number;
}

/** Every sound the chase plays itself: the stairwell's sample bank must hold them all (a test checks). */
export const STAIRWELL_CHASE_SOUNDS = [
  'batteryLeverLock',
  'signalsHaleLock',
  'concourseMetalTear',
  'stalkerCatchRoar',
  'stalkerHandSlamMetal',
  'stalkerBodyCrunch',
  'stalkerStepGrate',
  'stalkerStepBoundConcrete',
  'stalkerAlertShriek',
  'stalkerHitMetalRack',
  'stairwellBulkheadHit',
  'stairwellBreachBoom',
  'stairwellDoorRip',
  'stairwellDoorSlam',
  'stairwellSpanSnap',
  'stairwellDebrisCrumble',
] as const satisfies readonly SoundName[];
export type StairwellChaseSound = (typeof STAIRWELL_CHASE_SOUNDS)[number];

/** The chase's music (D7): the chase cue, the drone after the fall, or none. `cut` stops the one playing dead. */
export type StairwellMusicCue = 'chase' | 'aftermath' | 'stop';

export interface StairwellRestorePayload {
  state: 'inspect' | 'secured' | 'chase' | 'collapsed';
  /** A `chase` restore (a debug jump): the deck whose foot the Stalker starts at, the risers below it smashed. Default 3. */
  stalkerDeck?: number;
}

/** Giles's lead run (D2), answered by the session's NPC director (`setLead` / `leadMove`). */
export interface StairwellGilesMove {
  track: P3[];
  speed: number;
  watch: P3 | null;
  instant?: boolean;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'stairwell:camera': { channel: StairwellChannel };
    'stairwell:action': { action: StairwellAction };
    'stairwell:lock_failed': { side: 'left' | 'right' };
    'stairwell:interrupt': { id: string };
    'stairwell:deck9_reached': Record<string, never>;
    'stairwell:appliance_smash': StairwellSmashPayload;
    'stairwell:collapse_8b': StairwellCollapsePayload;
    'stairwell:breach': StairwellBreachPayload;
    'stairwell:state': { state: StairwellChaseState; silent?: boolean };
    'stairwell:restore': StairwellRestorePayload;
    'stairwell:reduced_flashing': { enabled: boolean };
    'stairwell:sound': StairwellSoundCue;
    'stairwell:bark': { deck: number; id: string };
    /** The Stalker reached the player (D5): `at` is its head, for the view to whip round onto. */
    'stairwell:caught': { at: P3 };
    'stairwell:aim': { target: P3 };
    'stairwell:cover': { target: P3 | null };
    'stairwell:fall': Record<string, never>;
    'stairwell:giles_lead': { on: boolean };
    'stairwell:giles_move': StairwellGilesMove;
    'stairwell:check_drop': { active: boolean };
    /** Giles is on his way to the Deck 9 door: open it for him to hold. */
    'stairwell:exit_open': Record<string, never>;
    /** The ringing near-silence after the fall: everything but speech low-passed for `seconds`, before Giles speaks. */
    'stairwell:ring': { seconds: number };
    /** Deck 1's alarm (D7): its loop sounding, while its red lights run. */
    'stairwell:alarm': { on: boolean };
    /** A ground shake through the player's view (D7): `amount` radians for `seconds`; the session drops it with reduced motion. */
    'stairwell:rumble': { amount: number; seconds: number };
    'stairwell:music': { cue: StairwellMusicCue; cut?: boolean };
    /**
     * The riser box faulting now (D9): its deck and where it is, its alarm sounding there, or `deck: null` for none. One at
     * a time, from the breach: smashed, its power reroutes to the next box up, the one the Stalker goes for next.
     */
    'stairwell:breaker': { deck: RiserDeck | null; at?: P3 };
    /** How close the Stalker is, 0 (far) to 1 (on the player), a few times a second in the chase: the cue rides with it. */
    'stairwell:music_intensity': { value: number };
  }
}

const ROOM = 'S01';
const GRAVITY = 9.81;
/** Duration (s) of a deck's light dimming/stutter before snapping fully off. */
export const DECK_BLACKOUT_SECONDS = 0.45;
/** Maximum allowed brightness transitions/second under reducedFlashing (render-lighting & stairwell-chase specs). */
export const REDUCED_FLASHING_MAX_HZ = 3;

/**
 * Which decks each riser box feeds (D3): smashing it darkens them, the decks above it, so the dark climbs ahead of the
 * player rather than behind.
 */
export const RISER_CIRCUITS: Readonly<Record<RiserDeck, readonly number[]>> = {
  1: [1, 2, 3],
  3: [4, 5],
  5: [6, 7],
  7: [8],
};

export const BREACH_RUMBLE = { amount: 0.015, seconds: 0.36 } as const;
/** Where a hit shakes debris loose: along the wall over and beside the bulkhead, falling out from it. */
const DEBRIS_SPOTS: readonly P3[] = [
  { x: -5.72, y: 3.25, z: -2.9 },
  { x: -5.72, y: 3.4, z: -1.6 },
  { x: -5.72, y: 3.25, z: -0.3 },
];
/** Deck 1's red alarm lights (`S01.json`, D7): active only during the lock emergency. */
export const ALARM_LIGHT_IDS = ['stair_alarm_a', 'stair_alarm_b'] as const;
/** Each riser box's amber warning light (`S01.json`, D9): running `alarm` while it is the box faulting, else off. */
export const BREAKER_LIGHT_IDS: Readonly<Record<RiserDeck, string>> = {
  1: 'stair_breaker_d1',
  3: 'stair_breaker_d3',
  5: 'stair_breaker_d5',
  7: 'stair_breaker_d7',
};
/** The Stalker's carried light (D7): dim, short and shadowless, at its chest, so it reads in the decks it has darkened. */
export const STALKER_GLOW = { color: 0xa9bccc, intensity: 7, distance: 4.5, height: 1.25 } as const;
/**
 * The weight under each of the Stalker's footfalls (D7): Freight Storage's bound concrete thump, a little lower, under the
 * grate's rattle (gain, rate).
 */
export const STEP_THUMP = { gain: 0.95, rate: 0.86 } as const;
/** Seconds between the chase cue's intensity updates. */
const MUSIC_INTENSITY_INTERVAL = 0.25;
/** The Stalker stands roaring in the broken doorway this long before it charges: the player's moment to run. */
export const BREACH_ROAR = 1.4;
/** Where the Stalker comes through the bulkhead (inside the door at x = -5.88). */
const BREACH_POINT = new THREE.Vector3(-5.2, 0, -1.6);
const BULKHEAD: P3 = { x: -5.88, y: 1.4, z: -1.6 };
const DECK_4_Y = 3 * DECK_HEIGHT;
// The two wheels seat, then the animal takes another run at the door.
const FIRST_RETURN_HIT = 3.2;
// Leave room after the first crack to cross to the inspection rail before the door tears away.
const SECOND_CRACK = 1.82;
const DOOR_GIVES_WAY = 2.55;
const WALK_LEAD = 7;
const CLIMB_LINES = ['climb_giles_01', 'climb_okafor_01'] as const;
const APPROACH_FROM = approachCharge(0);
const APPROACH_TO = approachCharge(APPROACH_DURATION);

/** The catch (D5): the Stalker within this 3D distance of the player's feet, and this close in height. */
export const CATCH_DISTANCE = 1.85;
export const CATCH_HEIGHT = 1.6;
/** A shout's surge (D5): this much faster, for this long. */
export const SURGE_FACTOR = 1.28;
export const SURGE_SECONDS = 1.8;

/** Giles runs from the first flight, including before the locks fail. */
export const GILES_SPEED = 6.8;
/**
 * The most spine points one run of his takes. The spine passes over the same spots on every deck, and an NPC's route is
 * followed in plan: a run longer than one deck's loop (8 points) would be lost on its own repeat.
 */
const GILES_RUN_POINTS = 6;
/** Where Giles waits on Deck 1, and holds the Deck 9 door (`D_S01_S02`). */
const GILES_START: P3 = { x: -0.3, y: 0, z: -5.15 };
const SERVICE_PANEL: P3 = { x: -0.3, y: 1.25, z: -5.69 };
export const GILES_DOOR: P3 = { x: 2.45, y: DECK_COUNT * DECK_HEIGHT, z: -4.94 };
export const GILES_COVER: P3 = { x: 4.04, y: 32, z: -4.74 };
const GILES_LIP: P3 = { x: 2.96, y: 32, z: -3.73 };
const CHECK_TARGET: P3 = { x: 3.62, y: 27.7, z: -1.18 };
const GILES_RETHINK = 0.25;
/** He is sent on only as he nears the end of his last run (m along the stairs): a run sent anew starts from a turn. */
const GILES_EXTEND_WITHIN = 5;

/** The Stalker is on Flight 8B from this height; there, with the player on Deck 9, the flight shears (D6). */
export const COLLAPSE_ON_Y = DECK_COUNT * DECK_HEIGHT - 1.8;

/** A riser strike without a model to time it (tests, a failed load): the blow, then the end of the move. */
const STRIKE_BLOW = 0.45;
const STRIKE_SECONDS = 0.9;
/** The longest a strike may take with a model before the chase goes on anyway. */
const STRIKE_TIMEOUT = 2.5;

/** When the ringing duck starts after the shear (s), and how long it runs before Giles's line (D12). */
// Let the metal ring and its reflection travel back up the shaft before muffling the room.
export const COLLAPSE_RING_DELAY = IMPACT + 1.2;
export const COLLAPSE_RING_SECONDS = FALL_END - COLLAPSE_RING_DELAY + 0.04;
/** How long sparks shower from the shear and the falling span (s). */
const SPARK_SECONDS = SLIP + 1.07;
/** The Deck 8 lights by the flight, tinted spark-orange on the firelight pattern while it falls (calm under reduced flashing). */
const SPARK_LIGHT_IDS = ['stair_d8_a', 'stair_d8_b'] as const;
const SPARK_TINT = '#ff9440';

const STALKER_PUSHER_RADIUS = 0.42; // 0.84 m wide (docs/physics.md)
const STALKER_PUSHER_HEIGHT = 1.85;

/** Light ids owned by a 1-based deck in `S01.json`. */
export function deckLightIds(deck: number): string[] {
  const ids = [`stair_d${deck}_a`, `stair_d${deck}_b`, `stair_d${deck}_c`];
  if (deck === 8) ids.push('stair_d8_work');
  if (deck === 1) ids.push('stair_d1_d', 'stair_d1_e', 'stair_d1_panel');
  return ids;
}

/**
 * The Stalker's pace (m/s) for how far behind the player it is along the stairs (m): fast while far back and out of
 * sight, close behind just quicker than a walk, so a player who walks is run down and one who stops is caught.
 */
export function stalkerChaseSpeed(gap: number): number {
  // Give a novice more room at every gap, including during a shout.
  // The close pace still just overtakes the player's 3.2 m/s walk.
  const pace = gap > 35 ? 17 : gap > 18 ? 11 : gap > 11 ? 7 : gap > 6 ? 4.4 : 3.8;
  return pace * 0.85;
}

interface DimmingDeck {
  readonly deck: number;
  elapsed: number;
  lastStep: number;
  readonly reducedFlashing: boolean;
}

/**
 * Compute normalized brightness in [0, 1] during a deck's `DECK_BLACKOUT_SECONDS` shutdown transition.
 * With `reducedFlashing` on, monotonically ramps down in <= 1 step/transition (zero strobe, <= 3 Hz).
 */
export function deckBlackoutBrightness(elapsed: number, reducedFlashing: boolean): number {
  const u = Math.max(0, Math.min(1, elapsed / DECK_BLACKOUT_SECONDS));
  if (u >= 1) return 0;
  if (reducedFlashing) return 1 - u;
  // Brief industrial arc dip then snap off (still <= 3 state changes over 0.45 s)
  if (u < 0.35) return 0.35;
  if (u < 0.65) return 0.78;
  return 0.12;
}

/** A polyline through the stairwell measured along its length: where a distance along it is, and how far along a point is. */
export class StairPath {
  readonly points: readonly THREE.Vector3[];
  /** Distance along the path to each point. */
  readonly at: readonly number[];
  readonly total: number;

  constructor(points: readonly THREE.Vector3[]) {
    this.points = points;
    const at = [0];
    for (let i = 1; i < points.length; i++) at.push(at[i - 1]! + points[i]!.distanceTo(points[i - 1]!));
    this.at = at;
    this.total = at[at.length - 1]!;
  }

  /** The point `s` m along it (clamped to its ends). */
  sample(s: number, out = new THREE.Vector3()): THREE.Vector3 {
    const d = Math.min(Math.max(s, 0), this.total);
    for (let i = 1; i < this.points.length; i++) {
      if (d <= this.at[i]! || i === this.points.length - 1) {
        const len = this.at[i]! - this.at[i - 1]!;
        return out.lerpVectors(this.points[i - 1]!, this.points[i]!, len > 0 ? (d - this.at[i - 1]!) / len : 0);
      }
    }
    return out.copy(this.points[0]!);
  }

  /** How far along it the point nearest `p` is (m). */
  progressOf(p: P3): number {
    let best = Infinity;
    let bestS = 0;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1]!;
      const b = this.points[i]!;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const len2 = abx * abx + aby * aby + abz * abz;
      const t = len2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / len2)) : 0;
      const dx = a.x + abx * t - p.x;
      const dy = a.y + aby * t - p.y;
      const dz = a.z + abz * t - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) {
        best = d2;
        bestS = this.at[i - 1]! + t * (this.at[i]! - this.at[i - 1]!);
      }
    }
    return bestS;
  }

  /** The first distance along it at which it is `y` m high (its end when it never is). */
  distanceAtHeight(y: number): number {
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1]!;
      const b = this.points[i]!;
      if (b.y >= y) {
        if (a.y >= y) return this.at[i - 1]!;
        return this.at[i - 1]! + ((y - a.y) / (b.y - a.y)) * (this.at[i]! - this.at[i - 1]!);
      }
    }
    return this.total;
  }
}

/** The spot on a riser deck's landing the Stalker strikes its riser from, and the point on the box it strikes. */
export function riserStrike(deck: RiserDeck): { stand: THREE.Vector3; target: THREE.Vector3 } {
  // The lobby box faces west on the south post. Strike from the aisle outside Flight 1A.
  if (deck === 1) return {
    stand: new THREE.Vector3(0.05, 0, FLIGHT_Z_SOUTH),
    target: new THREE.Vector3(0.65, 1.2, FLIGHT_Z_SOUTH),
  };
  const y = (deck - 1) * DECK_HEIGHT;
  return {
    stand: new THREE.Vector3(INNER_COLUMN_X - 0.27, y, FLIGHT_Z_NORTH - 0.8),
    target: new THREE.Vector3(INNER_COLUMN_X - 0.4, y + 1.2, FLIGHT_Z_NORTH - 0.25),
  };
}

/**
 * The Stalker's way up (D5): in through the bulkhead, then the tower's stair spine, turning aside on each riser deck to
 * strike its box. `strikes` gives the index of each strike's point.
 */
export function stalkerChasePath(): { path: StairPath; strikes: Map<number, RiserDeck> } {
  const points: THREE.Vector3[] = [BREACH_POINT.clone()];
  const strikes = new Map<number, RiserDeck>();
  for (const w of stairwellTowerWaypoints()) {
    points.push(new THREE.Vector3(...w.pos));
    const riser = RISER_DECKS.find((d) => d === w.deck);
    // Detour from the first lobby point, returning north along the west rail before turning onto the stairs.
    if (riser && (riser === 1 ? points.length === 2 : w.kind === 'flight_a_start')) {
      strikes.set(points.length, riser);
      points.push(riserStrike(riser).stand);
    }
  }
  return { path: new StairPath(points), strikes };
}

/** Giles's way up (D2): the tower's stair spine from the lobby to the Deck 9 landing. */
export function gilesLeadPath(): StairPath {
  return new StairPath(stairwellTowerWaypoints().map((w) => new THREE.Vector3(...w.pos)));
}

/**
 * A small additive spark shower that follows the falling Flight 8B (D12). Owned by the set piece, so the tower is left
 * alone; it lights nothing itself, the Deck 8 lights carry the glow.
 */
class SparkShower {
  static readonly COUNT = 120;
  readonly streaks: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly pos: Float32Array;
  private readonly vel = new Float32Array(SparkShower.COUNT * 3);
  private readonly life = new Float32Array(SparkShower.COUNT);
  private next = 0;
  private alive = 0;
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.pos = new Float32Array(SparkShower.COUNT * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    const colors = new Float32Array(this.pos.length);
    for (let i = 0; i < colors.length; i += 6) colors.set([3.2, 1.75, 0.55, 0.34, 0.045, 0.004], i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.streaks = new THREE.LineSegments(geo, mat);
    this.streaks.name = 'stairwell_8b_sparks';
    this.streaks.frustumCulled = false;
    this.clear();
  }

  /** Throw `n` sparks from `at` (the parent's local space). */
  emit(at: THREE.Vector3, n: number): void {
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % SparkShower.COUNT;
      at.toArray(this.pos, i * 6);
      at.toArray(this.pos, i * 6 + 3);
      const a = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 3.5;
      this.vel[i * 3] = Math.cos(a) * sp;
      this.vel[i * 3 + 1] = Math.random() * 2.5 - 0.5;
      this.vel[i * 3 + 2] = Math.sin(a) * sp;
      this.life[i] = 0.45 + Math.random() * 0.7;
    }
    this.streaks.visible = true;
  }

  update(dt: number): void {
    if (!this.streaks.visible) return;
    this.alive = 0;
    for (let i = 0; i < SparkShower.COUNT; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      if (this.life[i]! <= 0) {
        this.pos[i * 6 + 1] = this.pos[i * 6 + 4] = -1000;
        continue;
      }
      this.alive++;
      this.vel[i * 3 + 1]! -= GRAVITY * dt;
      // Fixed exposure length keeps the streaks consistent at different frame rates.
      const exposure = Math.min(0.032, this.life[i]! * 0.2);
      for (let axis = 0; axis < 3; axis++) {
        const j = i * 6 + axis;
        const v = this.vel[i * 3 + axis]!;
        this.pos[j]! += v * dt;
        this.pos[j + 3] = this.pos[j]! - v * exposure;
      }
    }
    this.streaks.geometry.getAttribute('position').needsUpdate = true;
    if (this.alive === 0) this.streaks.visible = false;
  }

  /** Spark from a random point along the falling span, `flight` the tower's Flight 8B group. */
  emitAlong(flight: THREE.Object3D, parent: THREE.Object3D, n: number): void {
    const u = Math.random();
    this.tmp.set((Math.random() - 0.5) * 2.2, -2 * u, (FLIGHT_Z_SOUTH - FLIGHT_Z_NORTH) * u);
    flight.localToWorld(this.tmp);
    parent.worldToLocal(this.tmp);
    this.emit(this.tmp, n);
  }

  clear(): void {
    this.life.fill(0);
    this.pos.fill(-1000);
    this.streaks.visible = false;
    this.alive = 0;
  }

  dispose(): void {
    this.streaks.removeFromParent();
    this.streaks.geometry.dispose();
    this.streaks.material.dispose();
  }
}

export interface StairwellChaseOptions {
  /** Optional custom Stalker loader (omitted in production to load the real GLB; pass `async () => null` in headless tests). */
  loadModel?: (baseUrl?: string) => Promise<Stalker | null>;
}

const defaultLoader = async (baseUrl?: string): Promise<Stalker | null> => {
  if (typeof window === 'undefined') return null;
  return (await import('../../render/fx/stalker.ts')).loadStalker(baseUrl);
};

/** Under the floor, out of every view: where the Stalker waits, drawn once by the loading screen's warm-up (D5). */
const PARKED = new THREE.Vector3(0, -60, 0);

/**
 * Call `done` once any mesh or points under `root` has been drawn. Hidden objects are left out of the loading screen's
 * shader warm-up, so what play shows later stays shown (parked out of sight) until the warm-up has drawn it, shadow pass
 * included, and only then hides (openspec stop-midgame-shader-stalls).
 */
function onFirstDraw(root: THREE.Object3D, done: () => void): void {
  const drawn: Array<[THREE.Object3D, THREE.Object3D['onAfterRender']]> = [];
  let fired = false;
  const fire = (): void => {
    if (fired) return;
    fired = true;
    for (const [o, prev] of drawn) o.onAfterRender = prev;
    done();
  };
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) && !(o instanceof THREE.Points) && !(o instanceof THREE.LineSegments)) return;
    const prev = o.onAfterRender;
    drawn.push([o, prev]);
    o.onAfterRender = function (this: THREE.Object3D, ...args: Parameters<THREE.Object3D['onAfterRender']>) {
      prev.apply(this, args);
      fire();
    };
  });
}

export function createStairwellChase(opts: StairwellChaseOptions = {}): SetPiece {
  return {
    id: 'stairwell_chase',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const room = level.roomGroup(ROOM);
      if (!room) return null;

      const { path, strikes } = stalkerChasePath();
      const lead = gilesLeadPath();
      const deck4Arrival = lead.distanceAtHeight(DECK_4_Y);
      const strikeAt = new Map<RiserDeck, number>();
      for (const [i, riser] of strikes) strikeAt.set(riser, path.at[i]!);
      const unsubs: Array<() => void> = [];
      const killedDecks = new Set<number>();
      const smashedRisers = new Set<RiserDeck>();
      const dimming = new Map<number, DimmingDeck>();
      const knockedProps = new Set<string>();

      let state: StairwellChaseState = 'inspect';
      let reducedFlashing = false;
      let disposed = false;
      let physics: SetPiecePhysics | null = null;
      let pusher: SetPiecePusher | null = null;
      let actors: SetPieceActors | null = null;

      let channel: StairwellChannel = null;
      let requestedLight = false;
      let signalLost = false;
      let announced = false;
      const latches = new Set<'left_latched' | 'right_latched'>();
      let approachTime = 0;
      let failureClock = -1;
      let nextHit = FIRST_RETURN_HIT;
      let lastHit = -1;
      let climbLine = 0;
      let lastProgress = 0;
      let sprintTime = 0;
      let playerY = 0;
      let alarmOn = false;
      // The riser box faulting now, the one the Stalker goes for (D9).
      let armed: RiserDeck | null = null;
      let musicTimer = 0;

      // The Stalker: how far along its way it is, the leg it is running, the riser it is striking.
      let stalker: Stalker | null = null;
      let stalkerS = 0;
      let legStartS = 0;
      let legEndS = 0;
      let detour: { path: StairPath; distance: number } | null = null;
      let striking: { riser: RiserDeck; clock: number; smashed: boolean } | null = null;
      let surge = 0;
      let roar = 0;
      let deck9Reached = false;
      let shoutCooldown = 0;
      const pursuitLines = new Set<string>();
      const stalkerPos = new THREE.Vector3().copy(PARKED);
      let stepTimer = 0;
      let roarTimer = 1.5;
      let stride = 0;
      let falling = false;
      const fall = new DeckNineFall();
      let snarl: ((t: number) => void) | null = null;
      let blood: ((dt: number) => void) | null = null;
      let hair: ReturnType<typeof fitStairwellHair> | null = null;
      let checkingDrop = false;

      // Giles: whether he is on his lead run, the last spine point he was sent to, when he next thinks.
      let gilesLeading = false;
      let gilesIdx = -1;
      let gilesThink = 0;
      let gilesAtDoor = false;
      let aiming = false;
      let shotAge = -1;
      let sideStep = 0;
      let fell = false;
      const endCover = (): void => {
        if (aiming) level.events.emit('stairwell:cover', { target: null });
        aiming = false;
        shotAge = -1;
        sideStep = 0;
      };

      // Seconds since the start of the collapse, or -1 when no collapse is playing out.
      let collapseClock = -1;
      let ringed = false;
      let sparkLights = false;
      let sparkAcc = 0;
      // The spark shower exists from the start, so the warm-up draws its points once (see `onFirstDraw`).
      const sparks = new SparkShower();
      room.add(sparks.streaks);
      sparks.streaks.visible = true;
      onFirstDraw(sparks.streaks, () => sparks.clear());
      // The Stalker's light (D7) hangs where play never hides it, and is always in the scene, dark while it waits: the
      // scene's light count never changes (render-lighting).
      const glow = new THREE.PointLight(STALKER_GLOW.color, 0, STALKER_GLOW.distance, 2);
      glow.name = 'stairwell_stalker_glow';
      glow.castShadow = false;
      const glowParent = level.stageGroup?.() ?? room;
      glowParent.add(glow);
      const skinLight = new THREE.Vector2();
      const placeGlow = (lit: boolean): void => {
        glow.position.set(stalkerPos.x, stalkerPos.y + STALKER_GLOW.height, stalkerPos.z);
        skinLight.set(lit && state !== 'approach' ? 0.78 : 0, 0);
        glow.intensity = lit ? STALKER_GLOW.intensity : 0;
        glow.distance = STALKER_GLOW.distance;
        if (state === 'collapsed' && lit) {
          // Backlight the hand and crest from over the void. A light between the
          // player and the hand would cross the safety line and wash out the catch.
          const dive = THREE.MathUtils.smoothstep(collapseClock, SLIP, SLIP + 1.15);
          const fade = 1 - THREE.MathUtils.smoothstep(collapseClock, SETTLED, FADE_POOL);
          const grab = THREE.MathUtils.smoothstep(collapseClock, SNAP, GRASP);
          skinLight.set(0.94 * fade, grab * (1 - dive));
          glow.position.x -= 1.32;
          glow.position.y = Math.max(18.65, glow.position.y + 2.22 - dive);
          glow.position.z += 0.97 - 1.58 * dive;
          glow.color.setRGB(1 - 0.63 * dive, 0.52 + 0.24 * dive, 0.21 + 0.79 * dive);
          glow.distance = 6.4 + 2.6 * dive;
          glow.intensity = (12 + 15 * dive) * fade;
        } else if (state === 'collapsed') {
          // Reuse the same fill for the warm fixture over the entry without changing shader light counts.
          glow.position.set(2.31, 34.26, -5.17);
          glow.color.setHex(0xffba71);
          glow.intensity = 11;
        } else {
          glow.color.setHex(STALKER_GLOW.color);
          if (state === 'chase' || state === 'caught') {
            // Offset the cool pursuit light above the shoulders so the torso
            // doesn't occlude it and the body stays legible between circuits.
            glow.position.y += 1.43;
            glow.position.x -= 1.18;
            glow.position.z += 0.64;
            glow.color.setHex(0x8edaf9);
          }
        }
        glowParent.worldToLocal(room.localToWorld(glow.position));
      };
      let stalkerWarmed = false;
      const hinge = new THREE.Vector3();
      const fallingFlights = new Map<CollapsibleFlightDeck, THREE.Object3D>();
      const tmp = new THREE.Vector3();

      const emitSound = (sound: StairwellChaseSound, at?: P3, gain = 0.85, rate = 1, delay = 0): void => {
        level.events.emit('stairwell:sound', { sound, ...(at ? { at: { x: at.x, y: at.y, z: at.z } } : {}), gain, rate, reverb: 0.72, ...(delay > 0 ? { delay } : {}) });
      };

      /** One footfall: the grate's rattle over a deep thump of its weight. */
      const stepSound = (at: P3): void => {
        const odd = stride++ % 2;
        emitSound('stalkerStepGrate', at, 0.65, 1.03 + odd * 0.07);
        emitSound('stalkerStepBoundConcrete', at, STEP_THUMP.gain, STEP_THUMP.rate + odd * 0.04);
      };

      const setAlarm = (on: boolean): void => {
        if (alarmOn === on) return;
        alarmOn = on;
        for (const id of ALARM_LIGHT_IDS) level.setLight?.(id, on ? 'alarm' : 'off', undefined, on ? 1 : 0);
        level.events.emit('stairwell:alarm', { on });
      };

      /** Fault the box `riser` (null: none), the box faulting before it going quiet. */
      const armBreaker = (riser: RiserDeck | null): void => {
        if (armed === riser) return;
        if (armed) level.setLight?.(BREAKER_LIGHT_IDS[armed], 'off', undefined, 0);
        armed = riser;
        if (riser) level.setLight?.(BREAKER_LIGHT_IDS[riser], 'alarm', undefined, 1);
        const at = riser ? riserStrike(riser).target : null;
        level.events.emit('stairwell:breaker', at && riser ? { deck: riser, at: { x: at.x, y: at.y, z: at.z } } : { deck: null });
      };
      const nextRiser = (): RiserDeck | null => RISER_DECKS.find((r) => !smashedRisers.has(r)) ?? null;

      /** Debris shaken off the wall around the bulkhead: chunks falling out and down, and their crumble after the boom. */
      const shakeDebris = (count: number): void => {
        for (const at of DEBRIS_SPOTS) {
          level.events.emit('fx:debris', { x: at.x, y: at.y, z: at.z, dx: 1, dy: -0.35, dz: 0, count, speed: 1.4, embers: false });
        }
        emitSound('stairwellDebrisCrumble', DEBRIS_SPOTS[1], 0.85, 1, 0.22);
      };

      // A second fall follows the flex of the overhead tray. It arrives as
      // the operator turns from the monitor, spreading across the aisle.
      let fallout = 0;
      const stepFallout = (dt: number): void => {
        if (fallout <= 0) return;
        fallout -= dt;
        if (fallout > 0) return;
        for (const z of [-3.6, -2.8, -2.05, -1.3, -0.55, 0.2]) {
          level.events.emit('fx:debris', {
            x: -4.73, y: 3.48, z, dx: 0.55, dy: -1, dz: (z + 1.6) * 0.28,
            count: 9, speed: 1.7, embers: false,
          });
        }
      };

      const setDeckLights = (deck: number, pattern: 'steady' | 'off', power?: number): void => {
        for (const id of deckLightIds(deck)) level.setLight?.(id, pattern, undefined, power);
      };

      const setSparkLights = (on: boolean): void => {
        sparkLights = on;
        for (const id of SPARK_LIGHT_IDS) {
          if (on) level.setLight?.(id, reducedFlashing ? 'steady' : 'fire', SPARK_TINT, 0.35);
          // Back as they were: dark once Deck 8's riser is smashed.
          else if (killedDecks.has(8)) level.setLight?.(id, 'off', 'none', 0);
          else level.setLight?.(id, 'steady', 'none', 1);
        }
      };

      const enterState = (next: StairwellChaseState, silent = false): void => {
        state = next;
        level.events.emit('stairwell:state', { state, silent });
      };

      // --- The Stalker's body ---------------------------------------------------------------------------------------

      /** The tread under `x, z` nearest `nearY`, from the level's colliders (D5: its feet land on the steps). */
      const floorAt = (x: number, z: number, nearY: number): number | null => {
        const world = level.colliders;
        if (!world) return null;
        const boxes = world.query(x - 0.02, z - 0.02, x + 0.02, z + 0.02, []);
        let best: number | null = null;
        for (const b of boxes) {
          const top = b.max[1];
          if (top > nearY + 0.45 || top < nearY - 0.45) continue;
          if (best === null || top > best) best = top;
        }
        return best;
      };

      const placeStalker = (s: number, visible: boolean): void => {
        stalkerS = s;
        path.sample(s, stalkerPos);
        if (!stalker) return;
        const ahead = path.sample(Math.min(path.total, s + 0.5), tmp);
        stalker.gait.placeAt(stalkerPos, Math.atan2(ahead.x - stalkerPos.x, ahead.z - stalkerPos.z));
        stalker.root.visible = visible;
        stalker.update(0);
      };

      const parkStalker = (): void => {
        stalkerPos.copy(PARKED);
        if (!stalker) return;
        stalker.gait.stop();
        stalker.gait.placeAt(PARKED, 0);
        stalker.root.rotation.set(0, 0, 0);
        // Not hidden before the warm-up has drawn it once.
        stalker.root.visible = !stalkerWarmed;
      };

      /** The same warmed body charges straight down CAM 02's offstage set. Leaving the feed freezes this run. */
      const stepApproach = (dt: number): void => {
        if (!stalker || dt <= 0) return;
        const from = APPROACH_FROM;
        const to = APPROACH_TO;
        if (approachTime === 0) {
          const start = new THREE.Vector3(from.x, 0, from.z);
          stalker.gait.placeAt(start, 0);
          stalker.gait.charge([start, new THREE.Vector3(to.x, 0, to.z)], 5, { snapFacing: true });
        }
        // Compensate for pickup out of the stand without restarting the gait or sliding the feet.
        const left = APPROACH_DURATION - approachTime;
        stalker.root.visible = true;
        if (left > 0) {
          stalker.gait.setPathSpeed((to.z - from.z - stalker.gait.pathDistance) / left);
          stalker.update(Math.min(dt, left));
          approachTime += dt;
        }
        stalkerPos.copy(stalker.root.position);
      };

      const ensurePusher = (): void => {
        if (pusher || !physics || state !== 'chase') return;
        pusher = physics.bodyPusher(STALKER_PUSHER_RADIUS, STALKER_PUSHER_HEIGHT);
        pusher.update({ x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, STALKER_PUSHER_HEIGHT);
      };

      const dropPusher = (): void => {
        pusher?.destroy();
        pusher = null;
      };

      /** Run on from where it is to its next riser, or to the top. */
      const startLeg = (): void => {
        let stop = path.total;
        for (const [riser, at] of strikeAt) if (!smashedRisers.has(riser) && at > stalkerS + 1e-3 && at < stop) stop = at;
        legStartS = stalkerS;
        legEndS = stop;
        if (!stalker) return;
        const points = [path.sample(stalkerS)];
        for (let i = 0; i < path.points.length; i++) if (path.at[i]! > stalkerS + 1e-3 && path.at[i]! <= stop + 1e-3) points.push(path.points[i]!.clone());
        stalker.gait.charge(points, 4.5, { snapFacing: true, followFloor: floorAt });
      };

      // A player can step well outside catch reach on the lift bridges and inspection bays.
      // Chase to that sound and back through the same turn, preserving the next riser strike.
      const checkLanding = (feet: P3): void => {
        if (detour || striking || roar > 0 || feet.x >= 1.5 || stalkerPos.x > 2.85) return;
        const north = feet.z < 0;
        const y = Math.round(stalkerPos.y / HALF_DECK_HEIGHT) * HALF_DECK_HEIGHT;
        if (y < DECK_HEIGHT || y >= DECK_COUNT * DECK_HEIGHT || Math.abs(feet.y - y) > 0.8 ||
            Math.abs(stalkerPos.y - y) > 0.08 || (north ? stalkerPos.z > -4 : stalkerPos.z < 2.45)) return;
        const origin = stalkerPos.clone().setY(y);
        // Round the beam at the inside corner of Deck 4 instead of cutting through the rail.
        const target = new THREE.Vector3(feet.x, y, feet.z);
        const turn = north && y === DECK_4_Y && feet.z > -3.8 ? new THREE.Vector3(-0.25, y, -4.15) : null;
        const branch = new StairPath(turn ? [origin, turn, target, turn, origin] : [origin, target, origin]);
        detour = { path: branch, distance: 0 };
        stalker?.gait.charge(branch.points, 4.5, { followFloor: floorAt });
      };

      const smashRiser = (riser: RiserDeck, instant: boolean): void => {
        if (smashedRisers.has(riser)) return;
        smashedRisers.add(riser);
        level.events.emit('stairwell:appliance_smash', { deck: riser, instant });
        // Its power reroutes to the next box up: that one faults now, and draws the Stalker on.
        if (armed === riser) armBreaker(state === 'chase' ? nextRiser() : null);
        for (const deck of RISER_CIRCUITS[riser]) killDeck(deck, instant);
        if (instant) return;
        const { target } = riserStrike(riser);
        emitSound('stalkerHitMetalRack', target, 1.0);
        physics?.knock({ x: target.x, y: target.y - 0.4, z: target.z }, { x: -1, y: 0.25, z: 0 }, 2.4, 2.2, knockedProps, 'swing');
        // Panicked shouts as the dark climbs: each one draws it on (the surge below).
        if (riser === 3 && playerY < 6 * DECK_HEIGHT) level.events.emit('stairwell:bark', { deck: riser, id: 'chase_giles_01' });
        else if (riser === 5 && playerY < 6 * DECK_HEIGHT) level.events.emit('stairwell:bark', { deck: riser, id: 'chase_okafor_01' });
      };

      const killDeck = (deck: number, instant: boolean): void => {
        if (deck < 1 || deck > DECK_COUNT || killedDecks.has(deck)) return;
        killedDecks.add(deck);
        // Deck 1's alarm runs on Deck 1's power.
        if (deck === 1) setAlarm(false);
        if (instant) {
          dimming.delete(deck);
          setDeckLights(deck, 'off', 0);
          return;
        }
        dimming.set(deck, { deck, elapsed: 0, lastStep: -1, reducedFlashing });
      };

      const beginStrike = (riser: RiserDeck): void => {
        striking = { riser, clock: 0, smashed: false };
        const { target } = riserStrike(riser);
        // It shrieks at the noise as it lunges.
        emitSound('stalkerAlertShriek', { x: target.x, y: target.y + 0.3, z: target.z }, 0.9);
        if (!stalker) return;
        if (riser === 1 || riser === 5) stalker.gait.shoulderCharge(target, { speed: 4.5 });
        else stalker.gait.flail(target);
      };

      // --- Giles ------------------------------------------------------------------------------------------------------

      const setGilesLead = (on: boolean): void => {
        if (gilesLeading === on) return;
        gilesLeading = on;
        gilesIdx = -1;
        gilesAtDoor = false;
        gilesThink = 0;
        level.events.emit('stairwell:giles_lead', { on });
      };

      /** Send Giles on up the spine to `want` (and, at its top, into the Deck 9 doorway), or put him there at once. */
      const leadGiles = (want: number, watch: P3 | null, instant: boolean): void => {
        const feet = actors?.feet('giles') ?? null;
        let from = gilesIdx + 1;
        if (feet && !instant) {
          const s = lead.progressOf(feet);
          from = lead.at.findIndex((a) => a > s + 0.05);
          if (from < 0) from = lead.points.length - 1;
        }
        // One deck's loop at most (see GILES_RUN_POINTS); a restore puts him at `want` at once.
        const start = Math.max(0, from);
        if (!instant) want = Math.min(want, start + GILES_RUN_POINTS - 1);
        const track: P3[] = [];
        for (let i = start; i <= want; i++) track.push(lead.points[i]!);
        const top = want === lead.points.length - 1;
        if (top) {
          track.push(GILES_COVER);
          gilesAtDoor = true;
          watch = { x: FLIGHT_B_CENTER_X, y: 30, z: FLIGHT_Z_SOUTH };
        }
        gilesIdx = want;
        if (!track.length && watch && feet) track.push(feet);
        if (!track.length) return;
        const speed = GILES_SPEED;
        level.events.emit('stairwell:giles_move', { track: instant ? [track[track.length - 1]!] : track, speed, watch, instant });
      };

      const stepGiles = (dt: number, playerFeet: Readonly<P3> | null): void => {
        if ((state !== 'chase' && state !== 'secured') || !gilesLeading || !playerFeet || gilesAtDoor) return;
        gilesThink -= dt;
        if (gilesThink > 0) return;
        gilesThink = GILES_RETHINK;
        const want = lead.points.length - 1;
        // Not until he is nearly at the end of the run he is on (a fresh run starts with a turn), unless he has none.
        const feet = actors?.feet('giles') ?? null;
        if (feet && gilesIdx >= 0 && lead.at[gilesIdx]! - lead.progressOf(feet) > GILES_EXTEND_WITHIN) return;
        if (want > gilesIdx) leadGiles(want, null, false);
      };

      // --- Beats ------------------------------------------------------------------------------------------------------

      const breach = (instant: boolean): void => {
        if (!instant && state !== 'secured') return;
        level.events.emit('stairwell:breach', { instant });
        enterState('chase', instant);
        surge = 0;
        placeStalker(0, true);
        // It stands in the doorway roaring, then charges (a restore charges at once).
        roar = instant ? 0 : BREACH_ROAR;
        legStartS = legEndS = 0;
        if (instant) startLeg();
        else stalker?.gait.placeAt(BREACH_POINT, Math.atan2(1, 0));
        ensurePusher();
        if (!instant) {
          // The failure of both locks, the door tearing away, the roar (D7).
          emitSound('stairwellBreachBoom', BULKHEAD, 1.0);
          emitSound('concourseMetalTear', BULKHEAD, 0.9, 1, 0.12);
          // The leaf wrenched off, then slamming into Flight 1A across the deck as it lands there (D10).
          emitSound('stairwellDoorRip', BULKHEAD, 1.0);
          emitSound('stairwellDoorSlam', DOOR_IMPACT, 1.0, 1, DOOR_FLIGHT_S);
          emitSound('stalkerCatchRoar', { x: BREACH_POINT.x, y: 1.6, z: BREACH_POINT.z }, 0.95, 1, 0.45);
          level.events.emit('fx:debris', { x: BULKHEAD.x + 0.3, y: 1.6, z: BULKHEAD.z, dx: 1, dy: 0.25, dz: 0, count: 90, speed: 5, embers: false });
          shakeDebris(25);
          fallout = 0.34;
          level.events.emit('stairwell:rumble', { ...BREACH_RUMBLE });
        }
        level.events.emit('stairwell:music', { cue: 'chase' });
        musicTimer = 0;
        armBreaker(nextRiser());
        setGilesLead(true);
        gilesThink = 0;
      };

      const stopClimb = (): void => {
        if (climbLine > CLIMB_LINES.length) return;
        // Clear any queued reply before stopping the active line can promote it.
        for (let i = climbLine - 1; i >= 0; i--) level.events.emit('stairwell:interrupt', { id: CLIMB_LINES[i]! });
        climbLine = CLIMB_LINES.length + 1;
      };

      const stopPursuitLines = (): void => {
        for (const id of [...pursuitLines].reverse()) level.events.emit('stairwell:interrupt', { id });
        pursuitLines.clear();
      };

      // Keep the direct blow and its shaft echo on the same take. As Tomas goes up,
      // the runs at the door get closer together, with room for an occasional double hit.
      const hitBulkhead = (height: number): void => {
        const high = THREE.MathUtils.clamp(height / DECK_4_Y, 0, 1);
        lastHit = (lastHit + 1 + Math.floor(Math.random() * 2)) % 3;
        level.events.emit('stairwell:sound', {
          sound: 'stairwellBulkheadHit', at: BULKHEAD, variant: lastHit,
          gain: 0.82 + 0.18 * high, rate: 0.86 + Math.random() * 0.16, refDistance: 13, reverb: 0.9,
        });
        level.events.emit('stairwell:blow', { resisted: true });
        nextHit = (lastHit === 1 ? 2.1 : 3.8) + Math.random() * 0.8 - high;
      };

      const failLock = (side: 'right' | 'left'): void => {
        const right = side === 'right';
        level.events.emit('stairwell:lock_failed', { side });
        emitSound(right ? 'signalsHaleLock' : 'batteryLeverLock', { ...BULKHEAD, z: right ? -2.68 : -0.52 }, 1.65, right ? 1.2 : 0.84);
        level.events.emit('stairwell:rumble', { amount: right ? 0.003 : 0.005, seconds: 0.24 });
      };

      const stepSecured = (dt: number, feet: Readonly<P3> | null): void => {
        if (dt <= 0) return;
        if (failureClock >= 0) {
          const before = failureClock;
          failureClock += dt;
          if (before < SECOND_CRACK && failureClock >= SECOND_CRACK) failLock('left');
          if (failureClock >= DOOR_GIVES_WAY) breach(false);
          return;
        }
        if (!feet) return;
        const progress = lead.progressOf(feet);
        if (feet.y >= DECK_4_Y - 0.05 && feet.y < DECK_4_Y + 1 && feet.z <= FLIGHT_Z_NORTH &&
            feet.x >= 1.1 && feet.x <= 5.9 && progress >= deck4Arrival) {
          failureClock = 0;
          stopClimb();
          failLock('right');
          return;
        }
        // Losing earshot of Giles ends the exchange, never the pounding below.
        nextHit -= dt;
        if (nextHit <= 0) hitBulkhead(feet.y);
        if (climbLine > CLIMB_LINES.length) return;
        const giles = actors?.feet('giles');
        // Ignore a single fast sample at a turn. A sustained sprint or leaving Giles behind cuts the exchange.
        sprintTime = progress - lastProgress > dt * 4.4 ? sprintTime + dt : Math.max(0, sprintTime - dt);
        lastProgress = progress;
        if (sprintTime >= 0.8 || (giles && Math.abs(progress - lead.progressOf(giles)) > WALK_LEAD)) {
          stopClimb();
          return;
        }
        if (climbLine < CLIMB_LINES.length && feet.y >= (climbLine + 1) * DECK_HEIGHT) {
          const id = CLIMB_LINES[climbLine++]!;
          level.events.emit('stairwell:bark', { deck: climbLine + 1, id });
        }
      };

      const checkDrop = (active: boolean): void => {
        if (checkingDrop === active) return;
        checkingDrop = active;
        level.events.emit('stairwell:check_drop', { active });
      };

      const triggerCollapse = (instant = false): void => {
        if (state === 'collapsed') return;
        stopPursuitLines();
        dropPusher();
        striking = null;
        level.events.emit('stairwell:collapse_8b', { instant });
        enterState('collapsed', instant);
        // Dust from the four spans catches the emergency strips below the rail.
        level.setFogVolume?.(ROOM, 1.55, instant ? 0 : 3.2);
        level.setRoomFog?.(ROOM, 0.059, instant ? 0 : 2.4, '#2c6077');
        armBreaker(null);
        level.events.emit('stairwell:music', instant ? { cue: 'stop', cut: true } : { cue: 'aftermath', cut: true });
        if (instant) {
          falling = false;
          if (stalker) fall.restore(stalker, stalkerPos);
          return;
        }
        falling = true;
        fall.begin(stalker);
        emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.2, z: stalkerPos.z }, 0.68, 0.92);
        hinge.set(FLIGHT_B_CENTER_X, DECK_COUNT * DECK_HEIGHT, FLIGHT_Z_NORTH);
        collapseClock = 0;
        ringed = false;
        sparkAcc = 0;
        // Physics may have reparented a span outside the room.
        let root: THREE.Object3D = room;
        while (root.parent) root = root.parent;
        for (const deck of [8, 7, 6, 5] as const) {
          const flight = root.getObjectByName('stairwell_flight_' + deck + 'b');
          if (flight) fallingFlights.set(deck, flight);
        }
        setSparkLights(true);
        sparks.clear();
        room.worldToLocal(hinge);
        sparks.emit(hinge, 14);
      };

      const endCollapseBeat = (): void => {
        collapseClock = -1;
        snarl?.(collapseClock);
        fallingFlights.clear();
        fall.release(stalker);
        checkDrop(false);
        if (sparkLights) setSparkLights(false);
        sparks.clear();
      };

      const stepCollapseBeat = (dt: number): void => {
        if (collapseClock < 0 || dt <= 0) return;
        const before = collapseClock;
        collapseClock += dt;
        const t = collapseClock;
        snarl?.(t);
        const crosses = (mark: number): boolean => before < mark && t >= mark;
        if (falling) fall.sample(t, dt, stalker, stalkerPos, actors?.playerEye?.(tmp));
        if (crosses(SNAP)) emitSound('stairwellSpanSnap', stalkerPos, 1.35);
        for (const deck of [8, 7, 6, 5] as const) {
          if (!crosses(SHEAR_AT[deck])) continue;
          tmp.copy(hinge);
          tmp.y -= (8 - deck) * DECK_HEIGHT;
          tmp.z += 0.4;
          sparks.emit(tmp, reducedFlashing ? 18 : 54);
          level.events.emit('stairwell:rumble', { amount: 0.012 / (9 - deck), seconds: 0.32 });
        }
        if (crosses(GRASP)) {
          gripAt(GRASP, tmp);
          emitSound('stalkerHandSlamMetal', tmp, 1, 0.86);
          sparks.emit(saddleAt(GRASP, tmp), 12);
        }
        if (crosses(SLIP)) {
          gripAt(SLIP, tmp);
          emitSound('concourseMetalTear', tmp, 0.68, 1.44);
          emitSound('stalkerAlertShriek', tmp, 0.81, 0.88);
          sparks.emit(saddleAt(SLIP, tmp), reducedFlashing ? 22 : 62);
          level.events.emit('stairwell:rumble', { amount: 0.013, seconds: 0.3 });
        }
        if (t < SPARK_SECONDS) {
          sparkAcc += dt * (reducedFlashing ? 19 : 51);
          const n = Math.floor(sparkAcc);
          sparkAcc -= n;
          if (n > 0) {
            for (const [deck, flight] of fallingFlights) {
              const age = t - SHEAR_AT[deck];
              if (age > 0 && age < 0.86 && flight.visible) sparks.emitAlong(flight, room, n);
            }
            if (t > GRASP && t < SLIP) sparks.emit(saddleAt(t, tmp), n);
          }
        } else if (sparkLights) setSparkLights(false);
        // Exposed conduit spits into the shaft above the intact flight.
        if (t >= SLIP && t < IMPACT - 0.2) {
          sparkAcc += dt * (reducedFlashing ? 13 : 42);
          const n = Math.floor(sparkAcc);
          sparkAcc -= n;
          if (n > 0) sparks.emit(tmp.set(5.69, Math.max(16.6, stalkerPos.y + 1.28), -0.59), n);
        }
        sparks.update(dt);
        if (crosses(CHECK_DROP)) {
          level.events.emit('stairwell:giles_move', { track: [GILES_LIP], speed: 2.3, watch: CHECK_TARGET });
        }
        if (crosses(IMPACT)) {
          // Flight 4B is nearly 20 m below the listener. Layer the ringing steel take over a low thump.
          const hit = { sound: 'stalkerHitMetalRack', at: stalkerPos.clone(), refDistance: 19, reverb: 1 } as const;
          level.events.emit('stairwell:sound', { ...hit, variant: 1, gain: 1.35, rate: 0.9 });
          level.events.emit('stairwell:sound', { ...hit, variant: 2, gain: 0.64, rate: 0.64 });
          level.events.emit('stairwell:rumble', { amount: 0.009, seconds: 0.23 });
        }
        if (crosses(SETTLED)) {
          falling = false;
          fall.release(stalker);
        }
        if (crosses(LEAN_IN)) checkDrop(true);
        if (!ringed && t >= COLLAPSE_RING_DELAY) {
          ringed = true;
          level.events.emit('stairwell:ring', { seconds: COLLAPSE_RING_SECONDS });
        }
        if (crosses(STEP_BACK)) {
          checkDrop(false);
          level.events.emit('stairwell:giles_move', { track: [GILES_DOOR], speed: 2.1, watch: { x: 4.5, y: 32, z: -3.73 } });
          level.events.emit('stairwell:exit_open', {});
        }
        if (t >= COLLAPSE_RING_DELAY + COLLAPSE_RING_SECONDS) {
          level.events.emit('stairwell:bark', { deck: 9, id: 'chase_giles_03' });
          endCollapseBeat();
        }
      };

      const reset = (): void => {
        endCover();
        fell = false;
        level.setFogVolume?.(ROOM, 1, 0);
        level.setRoomFog?.(ROOM, null, 0, null);
        stopClimb();
        stopPursuitLines();
        fallout = 0;
        approachTime = 0;
        failureClock = -1;
        nextHit = FIRST_RETURN_HIT;
        lastHit = -1;
        climbLine = 0;
        lastProgress = 0;
        sprintTime = 0;
        playerY = 0;
        endCollapseBeat();
        dropPusher();
        killedDecks.clear();
        smashedRisers.clear();
        dimming.clear();
        knockedProps.clear();
        channel = null;
        requestedLight = false;
        signalLost = false;
        announced = false;
        latches.clear();
        setAlarm(false);
        armBreaker(null);
        level.events.emit('stairwell:music', { cue: 'stop', cut: true });
        striking = null;
        surge = 0;
        roar = 0;
        deck9Reached = false;
        shoutCooldown = 0;
        falling = false;
        stalkerS = 0;
        detour = null;
        parkStalker();
        setGilesLead(false);
        for (let d = 1; d <= DECK_COUNT; d++) setDeckLights(d, 'steady', 1);
        // The spark lights are lit only by the fall.
        for (const id of SPARK_LIGHT_IDS) level.setLight?.(id, 'steady', 'none', 1);
        state = 'inspect';
      };

      const restore = (payload: StairwellRestorePayload): void => {
        reset();
        if (payload.state === 'secured') {
          setGilesLead(true);
          const start = stairwellTowerWaypoints().findIndex((w) => w.kind === 'flight_a_start');
          leadGiles(start, lead.points[start + 1]!, true);
          enterState('secured', true);
          return;
        }
        if (payload.state === 'collapsed') {
          for (const riser of RISER_DECKS) smashRiser(riser, true);
          level.events.emit('stairwell:breach', { instant: true });
          triggerCollapse(true);
          return;
        }
        if (payload.state === 'chase') {
          const deck = Math.min(DECK_COUNT, Math.max(1, Math.round(payload.stalkerDeck ?? 3)));
          for (const riser of RISER_DECKS) if (riser < deck) smashRiser(riser, true);
          breach(true);
          // At the foot of its deck's first flight, a deck below a player put on the next.
          placeStalker(deck > 1 ? path.distanceAtHeight((deck - 1) * DECK_HEIGHT) : 0, true);
          startLeg();
          setGilesLead(true);
          // Start the chase jump a deck and a half ahead, then let him run freely.
          let start = lead.points.length - 1;
          while (lead.points[start]!.y > (deck + 1.5) * DECK_HEIGHT) start--;
          leadGiles(start, null, true);
          return;
        }
        announced = true;
        enterState('inspect', true);
      };

      unsubs.push(
        level.events.on('stairwell:blow', ({ resisted }) => {
          if (state !== 'assist' && !(state === 'secured' && resisted)) return;
          shakeDebris(resisted ? 7 : 20);
          if (!resisted) fallout = 0.38;
        }),
        level.events.on('stairwell:camera', (e) => {
          channel = e.channel;
          if (state === 'inspect' && channel === 1) requestedLight = true;
          if (state === 'motion_alert' && channel === 2) enterState('approach');
        }),
        level.events.on('stairwell:action', ({ action }) => {
          // Animation and speech callbacks may arrive late, twice, or after leaving the desk.
          if (state === 'inspect' && action === 'light' && requestedLight) enterState('car_lit');
          else if (state === 'car_lit' && channel === 1 && action === 'confirm') enterState('car_confirmed');
          else if (state === 'car_confirmed' && action === 'alert') {
            enterState('motion_alert');
            if (channel === 2) enterState('approach');
          } else if (state === 'approach' && action === 'signal_lost' && channel === 2) {
            signalLost = true;
          } else if (state === 'approach' && action === 'impact' && (channel === 2 || signalLost)) {
            channel = null;
            parkStalker();
            enterState('assist');
            setAlarm(true);
          } else if (state === 'assist' && (action === 'left_latched' || action === 'right_latched')) {
            latches.add(action);
            if (latches.size === 2) {
              setAlarm(false);
              setGilesLead(true);
              enterState('secured');
            }
          }
        }),
        level.events.on('stairwell:deck9_reached', () => {
          if (state !== 'chase') return;
          deck9Reached = true;
        }),
        level.events.on('stairwell:bark', ({ id }) => {
          if (state !== 'chase') return;
          pursuitLines.add(id);
          shoutCooldown = 3.8;
          surge = SURGE_SECONDS;
          // The response and its shaft echo overlap the shouted line at full sprint.
          emitSound('stalkerAlertShriek', { x: stalkerPos.x, y: stalkerPos.y + 1.5, z: stalkerPos.z }, 0.6);
        }),
        level.events.on('player:died', endCover),
        level.events.on('stairwell:restore', (p) => restore(p)),
        level.events.on('stairwell:reduced_flashing', (p) => {
          reducedFlashing = Boolean(p.enabled);
        }),
        level.events.on('level:reset', () => reset()),
      );

      // The Stalker loads with the level and waits parked under the floor, drawn by the warm-up, so its first frame in play
      // compiles nothing (D5).
      const loading = (opts.loadModel ?? defaultLoader)(level.baseUrl).then((loaded) => {
        if (disposed || !loaded) {
          loaded?.dispose();
          return;
        }
        stalker = loaded;
        fitStairwellBuild(stalker);
        const muzzle = fitStairwellSnarl(stalker.rig.lookAt.head.bone);
        snarl = muzzle.update;
        blood = lightStairwellStalker(stalker.root, skinLight, muzzle.face);
        hair = fitStairwellHair(muzzle.face, skinLight);
        stalker.onFootfall = (_side, kind, at) => {
          if ((state !== 'chase' && !falling) || !stalker?.root.visible) return;
          if (kind === 'hand') return emitSound('stalkerHandSlamMetal', at, 0.7, 1 + (stride++ % 2) * 0.06);
          stepSound(at);
        };
        stalker.onBlow = () => {
          if (striking && !striking.smashed) {
            striking.smashed = true;
            smashRiser(striking.riser, false);
          }
        };
        room.add(stalker.root);
        stalker.gait.placeAt(PARKED, 0);
        stalker.update(0);
        stalker.root.visible = true;
        onFirstDraw(stalker.root, () => {
          stalkerWarmed = true;
        });
        if (state === 'chase') {
          detour = null;
          placeStalker(stalkerS, true);
          if (striking) beginStrike(striking.riser);
          else startLeg();
        } else if (state === 'collapsed' && !falling) {
          fall.restore(stalker, stalkerPos);
        }
      });
      trackAsset(loading);

      const stepDimming = (dt: number): void => {
        for (const [deck, rec] of [...dimming.entries()]) {
          rec.elapsed += dt;
          const levelVal = deckBlackoutBrightness(rec.elapsed, rec.reducedFlashing);
          if (rec.elapsed >= DECK_BLACKOUT_SECONDS || levelVal <= 0) {
            setDeckLights(deck, 'off', 0);
            dimming.delete(deck);
          } else {
            // Quantize updates to <= 3 Hz when reducedFlashing is on so brightness never strobes
            const stepBucket = Math.floor(rec.elapsed * REDUCED_FLASHING_MAX_HZ);
            if (!rec.reducedFlashing || stepBucket !== rec.lastStep) {
              rec.lastStep = stepBucket;
              setDeckLights(deck, 'steady', levelVal);
            }
          }
        }
      };

      const onDeck1 = (feet: Readonly<P3> | null): boolean => feet !== null && feet.y < DECK_HEIGHT - 0.5;

      const stepLobby = (feet: Readonly<P3> | null): void => {
        if (!onDeck1(feet)) {
          if (feet && feet.y >= 2 * DECK_HEIGHT && gilesLeading) setGilesLead(false);
          return;
        }
        if (state !== 'inspect') return;
        if (!announced) {
          announced = true;
          enterState('inspect');
        }
        if (!gilesLeading) {
          setGilesLead(true);
          const start = level.anchor?.('stair_panel')?.pos ?? GILES_START;
          level.events.emit('stairwell:giles_move', { track: [start], speed: GILES_SPEED, watch: SERVICE_PANEL, instant: true });
        }
      };

      const stepChase = (dt: number, playerFeet: Readonly<P3> | null): void => {
        // If Giles is still clearing the last tread, keep the weight on the span. Crossing the landing
        // first would lose the collapse trigger altogether. Backing down puts the player at risk again.
        const clear = (f: P3 | null): boolean => !f || (f.y >= DECK_COUNT * DECK_HEIGHT - 0.1 && f.z <= FLIGHT_Z_NORTH);
        // Once across the bottom tread, even an update that takes the entire
        // flight must resolve the shot and shear before the catch.
        const charging = () => stalkerPos.y >= 30 && stalkerPos.x > FLIGHT_B_CENTER_X - 1.2 &&
          stalkerPos.z <= FLIGHT_Z_SOUTH + 0.1;
        const safe = deck9Reached && clear(playerFeet);
        const giles = actors?.feet('giles') ?? null;
        sideStep = Math.max(0, sideStep - dt);
        if (shotAge >= 0) shotAge += dt;
        if (!aiming && giles && clear(giles)) {
          aiming = true;
          level.events.emit('stairwell:aim', { target: { x: FLIGHT_B_CENTER_X, y: 31.2, z: FLIGHT_Z_SOUTH } });
        }
        // Keep the charge and the shear separate. A late runner can reach the
        // landing after the creature is already bearing down on the span.
        const coverFlight = (): boolean => {
          if (shotAge < 0 && giles && clear(giles) && charging()) {
            const target = { x: stalkerPos.x, y: stalkerPos.y + 1.2, z: stalkerPos.z };
            // Keep the muzzle inside the two rails. If Tomas backs into
            // the shot, step across the landing to open another angle.
            if (playerFeet && playerFeet.z > giles.z && playerFeet.z < target.z) {
              const t = (playerFeet.z - giles.z) / (target.z - giles.z);
              const x = giles.x + (target.x - giles.x) * t;
              if (Math.abs(x - playerFeet.x) < 0.4) {
                if (sideStep === 0) {
                  const at = { ...GILES_COVER, x: giles.x < FLIGHT_B_CENTER_X ? 5.5 : GILES_COVER.x };
                  level.events.emit('stairwell:giles_move', { track: [at], speed: GILES_SPEED, watch: stalkerPos.clone() });
                  sideStep = 0.55;
                }
                return safe && stalkerPos.y >= COLLAPSE_ON_Y;
              }
            }
            shotAge = 0;
            level.events.emit('stairwell:cover', { target });
            emitSound('stalkerBodyCrunch', target, 0.68);
          }
          if (!safe || !charging() || stalkerPos.y < COLLAPSE_ON_Y) return false;
          if (clear(giles) && (!giles || shotAge >= 0.22)) {
            endCover();
            triggerCollapse(false);
          }
          return true;
        };
        if (coverFlight()) return;
        playerY = playerFeet?.y ?? 0;
        shoutCooldown = Math.max(0, shoutCooldown - dt);
        surge = Math.max(0, surge - dt);
        const playerS = playerFeet ? path.progressOf(playerFeet) : stalkerS + 8;
        const speed = stalkerChaseSpeed(playerS - stalkerS) * (surge > 0 ? SURGE_FACTOR : 1);

        if (roar > 0) {
          roar -= dt;
          if (roar <= 0) startLeg();
        } else if (striking) {
          striking.clock += dt;
          if (!stalker && !striking.smashed && striking.clock >= STRIKE_BLOW) {
            striking.smashed = true;
            smashRiser(striking.riser, false);
          }
          const done = stalker ? !stalker.gait.active || striking.clock >= STRIKE_TIMEOUT : striking.clock >= STRIKE_SECONDS;
          if (done) {
            if (!striking.smashed) smashRiser(striking.riser, false);
            striking = null;
            startLeg();
          }
        } else if (detour) {
          stalker?.gait.setPathSpeed(speed);
          detour.distance = stalker ? stalker.gait.pathDistance : detour.distance + speed * dt;
          if (stalker ? !stalker.gait.active : detour.distance >= detour.path.total) {
            detour = null;
            startLeg();
          }
        } else if (stalker) {
          stalker.gait.setPathSpeed(speed);
          stalkerS = Math.min(legEndS, legStartS + stalker.gait.pathDistance);
          if (!stalker.gait.active) stalkerS = legEndS;
        } else {
          stalkerS = Math.min(legEndS, stalkerS + speed * dt);
        }
        if (roar <= 0 && !striking && stalkerS >= legEndS - 1e-3) {
          const riser = [...strikeAt].find(([r, at]) => !smashedRisers.has(r) && Math.abs(at - legEndS) < 1e-3)?.[0];
          if (riser) beginStrike(riser);
        }

        if (stalker) {
          // HybridGait caps its stride at 7 m/s. Advance whole strides faster while far down the shaft,
          // keeping turns, footfalls and the floor solver intact. Limit the speedup during a strike.
          const travel = roar > 0 ? 1 : THREE.MathUtils.clamp(speed / 7, 1, striking ? 1.5 : 3.2);
          const steps = Math.ceil(travel);
          for (let i = 0; i < steps; i++) stalker.update(dt * travel / steps);
          stalkerPos.copy(stalker.root.position);
        } else if (detour) detour.path.sample(detour.distance, stalkerPos);
        else path.sample(stalkerS, stalkerPos);
        pusher?.update({ x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, STALKER_PUSHER_HEIGHT);

        musicTimer -= dt;
        if (musicTimer <= 0) {
          musicTimer = MUSIC_INTENSITY_INTERVAL;
          level.events.emit('stairwell:music_intensity', { value: THREE.MathUtils.clamp(1 - (playerS - stalkerS - 4) / 14, 0, 1) });
        }

        stepTimer -= dt;
        if (!stalker && stepTimer <= 0) {
          // No body to step: its footfalls on the grates by the clock.
          stepTimer = Math.max(0.2, 0.34 - (speed - 3.8) * 0.03);
          stepSound(stalkerPos);
        }
        roarTimer -= dt;
        if (roarTimer <= 0) {
          roarTimer = 3.8;
          emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 0.88, 0.96);
        }

        // Giles's "two more decks" is about the player's climb. Waiting for strike 7 can put that line
        // half a flight from the top, where it also delays Okafor's last warning.
        if (!shoutCooldown && playerY >= 6 * DECK_HEIGHT && playerY < 6 * DECK_HEIGHT + 0.25 && !deck9Reached &&
            smashedRisers.has(5) && !pursuitLines.has('chase_giles_02')) {
          level.events.emit('stairwell:bark', { deck: 7, id: 'chase_giles_02' });
        }
        if (!shoutCooldown && !pursuitLines.has('chase_okafor_02') && playerY >= 7 * DECK_HEIGHT && !deck9Reached &&
            playerY - stalkerPos.y <= DECK_HEIGHT) {
          level.events.emit('stairwell:bark', { deck: 8, id: 'chase_okafor_02' });
        }

        if (coverFlight()) return;

        // It reached the player: caught (D5).
        if (playerFeet) {
          const dy = Math.abs(stalkerPos.y - playerFeet.y);
          const d = Math.hypot(stalkerPos.x - playerFeet.x, stalkerPos.y - playerFeet.y, stalkerPos.z - playerFeet.z);
          if (d < CATCH_DISTANCE && dy < CATCH_HEIGHT) {
            caught(playerFeet);
            return;
          }
          checkLanding(playerFeet);
        }
      };

      const caught = (playerFeet: Readonly<P3>): void => {
        stopPursuitLines();
        striking = null;
        endCover();
        enterState('caught');
        level.events.emit('stairwell:music', { cue: 'stop' });
        const chest = new THREE.Vector3(playerFeet.x, playerFeet.y + 1.2, playerFeet.z);
        if (stalker) stalker.gait.lunge(chest);
        emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 1.0);
        level.events.emit('stairwell:caught', { at: { x: stalkerPos.x, y: stalkerPos.y + 1.6, z: stalkerPos.z } });
      };


      const instance: SetPieceInstance = {
        setPhysics(nextPhysics) {
          dropPusher();
          physics = nextPhysics;
          if (physics && state === 'chase') ensurePusher();
        },
        setActors(next) {
          actors = next;
        },
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          const feet = playerFeet ?? null;
          stepFallout(dt);
          stepDimming(dt);
          if (state === 'collapsed' && feet && !fell && feet.y < 30.7 && feet.x > 3 && feet.x < 6.2 &&
              feet.z > FLIGHT_Z_NORTH - 0.4 && feet.z < FLIGHT_Z_SOUTH + 0.4) {
            fell = true;
            level.events.emit('stairwell:fall', {});
          }
          if (!fell) stepCollapseBeat(dt);
          const watching = state === 'approach' && channel === 2;
          if (watching) stepApproach(dt);
          else if (state === 'secured') stepSecured(dt, feet);
          else if (state !== 'chase' && state !== 'caught' && state !== 'collapsed') {
            // Out of play the Stalker waits hidden, once the loading screen's warm-up has drawn it.
            if (stalkerWarmed && stalker?.root.visible) stalker.root.visible = false;
            stepLobby(feet);
          } else if (state === 'chase') stepChase(dt, feet);
          else if (state === 'caught') stalker?.update(dt);
          if (stalker?.root.visible) {
            // Apply the hit after gait solving. While the charge holds at the
            // shear threshold, the rig isn't being sampled again every frame.
            if (shotAge >= 0 && shotAge < 0.22) {
              const recoil = Math.sin(Math.PI * shotAge / 0.22);
              stalker.rig.lookAt.head.bone.rotateX(-recoil * dt * 1.8);
            }
            const landed = state === 'collapsed' && !falling;
            hair?.(dt, landed ? SETTLED : collapseClock);
            if (!landed) blood?.(dt);
          }
          if (dt > 0) stepGiles(dt, feet);
          // Its light rides with it while it is in the shaft (D7).
          const lightingFall = state === 'collapsed' && collapseClock >= 0 && collapseClock < FADE_POOL;
          placeGlow((watching || state === 'chase' || state === 'caught' || lightingFall) && stalkerPos.y > PARKED.y + 1);
        },
        reset,
        dispose() {
          if (disposed) return;
          endCover();
          disposed = true;
          stopClimb();
          stopPursuitLines();
          endCollapseBeat();
          sparks.dispose();
          glow.removeFromParent();
          glow.dispose();
          dropPusher();
          for (const off of unsubs) off();
          unsubs.length = 0;
          dimming.clear();
          stalker?.root.removeFromParent();
          stalker?.dispose();
          snarl = null;
          blood = null;
          hair = null;
          stalker = null;
        },
      };

      return instance;
    },
  };
}

export const stairwellChase: SetPiece = createStairwellChase();
