import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { trackAsset } from '../../core/pendingAssets.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import {
  DOOR_FLIGHT_S,
  DOOR_IMPACT,
  DECK_COUNT,
  DECK_HEIGHT,
  FLIGHT_B_CENTER_X,
  FLIGHT_Z_NORTH,
  FLIGHT_Z_SOUTH,
  INNER_COLUMN_X,
  RISER_DECKS,
  stairwellTowerWaypoints,
  type RiserDeck,
} from '../stairwellTower.ts';
import type { StairwellBreachPayload, StairwellCollapsePayload, StairwellIntegrityPayload, StairwellSmashPayload } from '../kit/stairwell.ts';
import type { SetPiece, SetPieceActors, SetPieceInstance, SetPieceLevel, SetPiecePhysics, SetPiecePusher } from './types.ts';

/**
 * Episode 3's Main Stairwell chase (`stairwellChase`, openspec ep03-stairwell-overhaul), one continuous climb of all eight
 * decks:
 * - `deck1_hold`: the Stalker beats on Deck 1's armoured bulkhead (its terminal counting the door's integrity down) while
 *   Giles waits by the lift. 3.5 s with the player on Deck 1, or the player starting up the first flight, breaches it.
 * - `chase`: the Stalker charges up the real flights after the player (`HybridGait` on the treads, D5), rubber-banded on
 *   the gap between them, and smashes each inner-column riser box it passes; a riser's smash darkens the decks it feeds,
 *   above it (D3). Every shouted line draws it on faster for a moment. Giles runs a deck or so ahead and holds the Deck 9
 *   door (D2).
 * - `caught`: it reached the player (D5): the session shows the death screen and a restart goes back to Deck 1.
 * - `collapsed`: with the player on Deck 9, it charges onto Flight 8B, which shears and takes it and three flights below
 *   down the shaft (D4, D6), the view held on the fall a moment (ep03-conservatory-overhaul D12).
 */

export type StairwellChaseState = 'deck1_hold' | 'chase' | 'caught' | 'collapsed';

export interface StairwellSoundCue {
  sound: SoundName;
  at?: P3;
  gain?: number;
  rate?: number;
  reverb?: number;
  /** Seconds before it plays. */
  delay?: number;
}

/** Every sound the chase plays itself: the stairwell's sample bank must hold them all (a test checks). */
export const STAIRWELL_CHASE_SOUNDS = [
  'concourseMetalTear',
  'stalkerCatchRoar',
  'stalkerHandSlamMetal',
  'stalkerStepGrate',
  'stalkerStepBoundConcrete',
  'stalkerAlertShriek',
  'stalkerHitMetalRack',
  'stairwellBulkheadHit',
  'stairwellBreachBoom',
  'stairwellDoorRip',
  'stairwellDoorSlam',
  'stairwellDebrisCrumble',
  'floodDoorSlam',
] as const satisfies readonly SoundName[];
export type StairwellChaseSound = (typeof STAIRWELL_CHASE_SOUNDS)[number];

/** The chase's music (D7): the chase cue, the drone after the fall, or none. `cut` stops the one playing dead. */
export type StairwellMusicCue = 'chase' | 'aftermath' | 'stop';

export interface StairwellRestorePayload {
  state: Exclude<StairwellChaseState, 'caught'>;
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
    'stairwell:deck2_reached': Record<string, never>;
    'stairwell:deck9_reached': Record<string, never>;
    'stairwell:appliance_smash': StairwellSmashPayload;
    'stairwell:collapse_8b': StairwellCollapsePayload;
    'stairwell:breach': StairwellBreachPayload;
    'stairwell:door_integrity': StairwellIntegrityPayload;
    'stairwell:state': { state: StairwellChaseState; silent?: boolean };
    'stairwell:restore': StairwellRestorePayload;
    'stairwell:reduced_flashing': { enabled: boolean };
    'stairwell:sound': StairwellSoundCue;
    'stairwell:bark': { deck: number; id: string };
    /** The Stalker reached the player (D5): `at` is its head, for the view to whip round onto. */
    'stairwell:caught': { at: P3 };
    'stairwell:giles_lead': { on: boolean };
    'stairwell:giles_move': StairwellGilesMove;
    /** Giles is on his way to the Deck 9 door: open it for him to hold. */
    'stairwell:exit_open': Record<string, never>;
    /**
     * The Flight 8B collapse shot (ep03-conservatory-overhaul D12): `active` turns the player's view onto `target` under a
     * short movement and look lock, sent again with a new `target` as the span falls; `active: false` hands the view back.
     */
    'stairwell:collapse_frame': { active: boolean; target?: P3 };
    /** The ringing near-silence after the fall: everything but speech low-passed for `seconds`, before Giles speaks. */
    'stairwell:ring': { seconds: number };
    /** Deck 1's alarm (D7): its loop sounding, while its red lights run. */
    'stairwell:alarm': { on: boolean };
    /** A station PA announcement (D7), a line id. */
    'stairwell:pa': { id: string };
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

/**
 * The bulkhead countdown (D7): its integrity as the hold begins, what each of the Stalker's hits takes, and the seconds
 * between hits (room for the PA's reading of each). The hit that takes it to 0 breaks it.
 */
export const DOOR_START_INTEGRITY = 80;
export const BULKHEAD_HIT_DAMAGE = 20;
export const BULKHEAD_HIT_INTERVAL = 3;
/** Seconds with the player on Deck 1 before the bulkhead gives. */
export const BREACH_AFTER = (DOOR_START_INTEGRITY / BULKHEAD_HIT_DAMAGE) * BULKHEAD_HIT_INTERVAL;
/** The PA's reading after a hit, by the integrity it leaves (D7). The opening scene's own line read the 80%. */
export const PA_READINGS: Readonly<Record<number, string>> = { 60: 'chase_pa_60', 40: 'chase_pa_40', 20: 'chase_pa_20' };
export const PA_BREACH = 'chase_pa_breach';
/** A hit's camera rumble and the breach's (radians of shake, seconds): small ones. */
export const HIT_RUMBLE = { amount: 0.011, seconds: 0.45 } as const;
export const BREACH_RUMBLE = { amount: 0.028, seconds: 0.9 } as const;
/** Where a hit shakes debris loose: along the wall over and beside the bulkhead, falling out from it. */
const DEBRIS_SPOTS: readonly P3[] = [
  { x: -5.72, y: 3.25, z: -2.9 },
  { x: -5.72, y: 3.4, z: -1.6 },
  { x: -5.72, y: 3.25, z: -0.3 },
];
/** Deck 1's red alarm lights (`S01.json`, D7): on through the hold, out with Deck 1's power. */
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

/** The catch (D5): the Stalker within this 3D distance of the player's feet, and this close in height. */
export const CATCH_DISTANCE = 1.85;
export const CATCH_HEIGHT = 1.6;
/** A shout's surge (D5): this much faster, for this long. */
export const SURGE_FACTOR = 1.28;
export const SURGE_SECONDS = 1.8;

/** Giles's lead (D2): his pace, and the most he runs ahead of the player's feet, in height (he keeps 3.5-6.5 m above). */
export const GILES_SPEED = 5.4;
/** His pace while less than 3.5 m above the player: he is never let fall behind. */
export const GILES_CATCH_UP_SPEED = 6.8;
export const GILES_AHEAD_MIN = 3.5;
/**
 * The most spine points one run of his takes. The spine passes over the same spots on every deck, and an NPC's route is
 * followed in plan: a run longer than one deck's loop (8 points) would be lost on its own repeat.
 */
const GILES_RUN_POINTS = 6;
export const GILES_AHEAD_MAX = 6.5;
/** Where Giles waits on Deck 1, and holds the Deck 9 door (`D_S01_S02`). */
const GILES_START: P3 = { x: -2.35, y: 0, z: -1.35 };
export const GILES_DOOR: P3 = { x: 4.0, y: DECK_COUNT * DECK_HEIGHT, z: -6.4 };
const GILES_RETHINK = 0.25;
/** He is sent on only as he nears the end of his last run (m along the stairs): a run sent anew starts from a turn. */
const GILES_EXTEND_WITHIN = 5;

/** The Stalker is on Flight 8B from this height; there, with the player on Deck 9, the flight shears (D6). */
export const COLLAPSE_ON_Y = DECK_COUNT * DECK_HEIGHT - 1.8;
/** Reaching Deck 9 brings a Stalker further back up to here on Flight 8A at once (D6), so the fall comes without a wait. */
export const DECK9_SNAP_Y = 28.5;

/** A riser strike without a model to time it (tests, a failed load): the blow, then the end of the move. */
const STRIKE_BLOW = 0.45;
const STRIKE_SECONDS = 0.9;
/** The longest a strike may take with a model before the chase goes on anyway. */
const STRIKE_TIMEOUT = 2.5;

/** How long the collapse shot holds the player's view on Flight 8B (s, D12). */
export const COLLAPSE_LOOK_SECONDS = 1.5;
/** When the ringing duck starts after the shear (s), and how long it runs before Giles's line (D12). */
export const COLLAPSE_RING_DELAY = 0.6;
export const COLLAPSE_RING_SECONDS = 2.0;
/** How long sparks shower from the shear and the falling span (s). */
const SPARK_SECONDS = 2.2;
/** Where the shot first looks: just past the Deck 9 edge where Flight 8B shears, a little below the landing. */
export const COLLAPSE_LOOK_TARGET: P3 = { x: FLIGHT_B_CENTER_X, y: DECK_COUNT * DECK_HEIGHT - 1.2, z: FLIGHT_Z_NORTH + 1.6 };
/** The shot then follows the falling span down, but no lower than this (m), so it never stares straight down the shaft. */
export const COLLAPSE_LOOK_FLOOR_Y = DECK_COUNT * DECK_HEIGHT - 6;
/** Seconds between the shot's target updates while it follows the span, and the least move (m) worth one. */
const LOOK_FOLLOW_INTERVAL = 0.2;
const LOOK_FOLLOW_MIN_MOVE = 0.4;
/** The Deck 8 lights by the flight, tinted spark-orange on the firelight pattern while it falls (calm under reduced flashing). */
const SPARK_LIGHT_IDS = ['stair_d8_a', 'stair_d8_b'] as const;
const SPARK_TINT = '#ff9440';

const STALKER_PUSHER_RADIUS = 0.42; // 0.84 m wide (docs/physics.md)
const STALKER_PUSHER_HEIGHT = 1.85;

/** Light ids owned by a 1-based deck in `S01.json`. */
export function deckLightIds(deck: number): string[] {
  return [`stair_d${deck}_a`, `stair_d${deck}_b`, `stair_d${deck}_c`];
}

/**
 * The Stalker's pace (m/s) for how far behind the player it is along the stairs (m): fast while far back and out of
 * sight, close behind just quicker than a walk, so a player who walks is run down and one who stops is caught.
 */
export function stalkerChaseSpeed(gap: number): number {
  if (gap > 18) return 6.4;
  if (gap > 11) return 5.2;
  if (gap > 6) return 4.4;
  return 3.8;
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
    if (w.kind === 'flight_a_start' && riser) {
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
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly vel = new Float32Array(SparkShower.COUNT * 3);
  private readonly life = new Float32Array(SparkShower.COUNT);
  private next = 0;
  private alive = 0;
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.pos = new Float32Array(SparkShower.COUNT * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffb860,
      size: 0.08,
      sizeAttenuation: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.name = 'stairwell_8b_sparks';
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.clear();
  }

  /** Throw `n` sparks from `at` (the parent's local space). */
  emit(at: THREE.Vector3, n: number): void {
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % SparkShower.COUNT;
      this.pos[i * 3] = at.x;
      this.pos[i * 3 + 1] = at.y;
      this.pos[i * 3 + 2] = at.z;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 3.5;
      this.vel[i * 3] = Math.cos(a) * sp;
      this.vel[i * 3 + 1] = Math.random() * 2.5 - 0.5;
      this.vel[i * 3 + 2] = Math.sin(a) * sp;
      this.life[i] = 0.45 + Math.random() * 0.7;
    }
    this.points.visible = true;
  }

  update(dt: number): void {
    if (!this.points.visible) return;
    this.alive = 0;
    for (let i = 0; i < SparkShower.COUNT; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      if (this.life[i]! <= 0) {
        this.pos[i * 3 + 1] = -1000;
        continue;
      }
      this.alive++;
      this.vel[i * 3 + 1]! -= GRAVITY * dt;
      this.pos[i * 3]! += this.vel[i * 3]! * dt;
      this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt;
      this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt;
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    if (this.alive === 0) this.points.visible = false;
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
    for (let i = 0; i < SparkShower.COUNT; i++) this.pos[i * 3 + 1] = -1000;
    this.points.visible = false;
    this.alive = 0;
  }

  dispose(): void {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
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
    if (!(o instanceof THREE.Mesh) && !(o instanceof THREE.Points)) return;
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
      const strikeAt = new Map<RiserDeck, number>();
      for (const [i, riser] of strikes) strikeAt.set(riser, path.at[i]!);
      const unsubs: Array<() => void> = [];
      const killedDecks = new Set<number>();
      const smashedRisers = new Set<RiserDeck>();
      const dimming = new Map<number, DimmingDeck>();
      const knockedProps = new Set<string>();

      let state: StairwellChaseState = 'deck1_hold';
      let reducedFlashing = false;
      let disposed = false;
      let physics: SetPiecePhysics | null = null;
      let pusher: SetPiecePusher | null = null;
      let actors: SetPieceActors | null = null;

      // The bulkhead hold: seconds with the player on Deck 1, the hits taken, and whether Deck 1's alarm is sounding.
      let holdClock = 0;
      let hits = 0;
      let alarmOn = false;
      // The riser box faulting now, the one the Stalker goes for (D9).
      let armed: RiserDeck | null = null;
      let musicTimer = 0;

      // The Stalker: how far along its way it is, the leg it is running, the riser it is striking.
      let stalker: Stalker | null = null;
      let stalkerS = 0;
      let legStartS = 0;
      let legEndS = 0;
      let striking: { riser: RiserDeck; clock: number; smashed: boolean } | null = null;
      let surge = 0;
      let roar = 0;
      let deck9Reached = false;
      let okaforDeck8Bark = false;
      const stalkerPos = new THREE.Vector3().copy(PARKED);
      let stepTimer = 0;
      let roarTimer = 1.5;
      let stride = 0;
      let falling = false;
      let fallVelY = 0;
      let bottomCrashed = false;

      // Giles: whether he is on his lead run, the last spine point he was sent to, when he next thinks.
      let gilesLeading = false;
      let gilesIdx = -1;
      let gilesThink = 0;
      let gilesAtDoor = false;

      // The framed collapse (D12): seconds since the shear, or -1 when no collapse is playing out.
      let collapseClock = -1;
      let framing = false;
      let ringed = false;
      let gilesSpoke = false;
      let sparkLights = false;
      let sparkAcc = 0;
      // The spark shower exists from the start, so the warm-up draws its points once (see `onFirstDraw`).
      const sparks = new SparkShower();
      room.add(sparks.points);
      sparks.points.visible = true;
      onFirstDraw(sparks.points, () => sparks.clear());
      // The Stalker's light (D7) hangs where play never hides it, and is always in the scene, dark while it waits: the
      // scene's light count never changes (render-lighting).
      const glow = new THREE.PointLight(STALKER_GLOW.color, 0, STALKER_GLOW.distance, 2);
      glow.name = 'stairwell_stalker_glow';
      glow.castShadow = false;
      const glowParent = level.stageGroup?.() ?? room;
      glowParent.add(glow);
      const placeGlow = (lit: boolean): void => {
        if (lit) {
          room.localToWorld(glow.position.set(stalkerPos.x, stalkerPos.y + STALKER_GLOW.height, stalkerPos.z));
          glowParent.worldToLocal(glow.position);
        } else glow.position.set(PARKED.x, PARKED.y, PARKED.z);
        glow.intensity = lit ? STALKER_GLOW.intensity : 0;
      };
      let stalkerWarmed = false;
      const hinge = new THREE.Vector3();
      const lookAt = new THREE.Vector3();
      const lastLook = new THREE.Vector3();
      let lookFollow = 0;
      let fallingFlight: THREE.Object3D | null = null;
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

      /** One of the Stalker's hits on the bulkhead (D7): the boom, the crumble, the rumble, the terminal and the PA. */
      const hitBulkhead = (integrity: number): void => {
        level.events.emit('stairwell:door_integrity', { integrity });
        emitSound('stairwellBulkheadHit', BULKHEAD, 1.0);
        shakeDebris(10);
        level.events.emit('stairwell:rumble', { ...HIT_RUMBLE });
        const line = PA_READINGS[integrity];
        if (line) level.events.emit('stairwell:pa', { id: line });
      };

      const setDeckLights = (deck: number, pattern: 'steady' | 'off', power?: number): void => {
        for (const id of deckLightIds(deck)) level.setLight?.(id, pattern, undefined, power);
      };

      const setSparkLights = (on: boolean): void => {
        sparkLights = on;
        for (const id of SPARK_LIGHT_IDS) {
          if (on) level.setLight?.(id, 'fire', SPARK_TINT, 1);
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
        if (riser === 3) level.events.emit('stairwell:bark', { deck: riser, id: 'chase_giles_01' });
        else if (riser === 5) level.events.emit('stairwell:bark', { deck: riser, id: 'chase_okafor_01' });
        else if (riser === 7) level.events.emit('stairwell:bark', { deck: riser, id: 'chase_giles_02' });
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

      /**
       * The spine point Giles should be running to with the player's feet at `y`: the furthest no more than GILES_AHEAD_MAX m
       * above them (the spine climbs at most 2 m a point, so it is more than 4.5 m above), or the top.
       */
      const gilesWant = (y: number): number => {
        let want = 0;
        for (let i = 0; i < lead.points.length; i++) if (lead.points[i]!.y <= y + GILES_AHEAD_MAX) want = i;
        return want;
      };

      /** Send Giles on up the spine to `want` (and, at its top, into the Deck 9 doorway), or put him there at once. */
      const leadGiles = (want: number, watch: P3 | null, instant: boolean, playerY: number | null = null): void => {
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
          track.push(GILES_DOOR);
          if (!gilesAtDoor) level.events.emit('stairwell:exit_open', {});
          gilesAtDoor = true;
        }
        gilesIdx = want;
        if (!track.length) return;
        const behind = feet !== null && playerY !== null && feet.y < playerY + GILES_AHEAD_MIN;
        const speed = behind ? GILES_CATCH_UP_SPEED : GILES_SPEED;
        level.events.emit('stairwell:giles_move', { track: instant ? [track[track.length - 1]!] : track, speed, watch, instant });
      };

      const stepGiles = (dt: number, playerFeet: Readonly<P3> | null): void => {
        if (state !== 'chase' || !gilesLeading || !playerFeet || gilesAtDoor) return;
        gilesThink -= dt;
        if (gilesThink > 0) return;
        gilesThink = GILES_RETHINK;
        const want = gilesWant(playerFeet.y);
        // Not until he is nearly at the end of the run he is on (a fresh run starts with a turn), unless he has none.
        const feet = actors?.feet('giles') ?? null;
        if (feet && gilesIdx >= 0 && lead.at[gilesIdx]! - lead.progressOf(feet) > GILES_EXTEND_WITHIN) return;
        if (want > gilesIdx) leadGiles(want, want === lead.points.length - 1 ? playerFeet : null, false, playerFeet.y);
      };

      // --- Beats ------------------------------------------------------------------------------------------------------

      const breach = (instant: boolean): void => {
        if (state !== 'deck1_hold') return;
        level.events.emit('stairwell:door_integrity', { integrity: 0 });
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
          // The biggest boom of the hold, the door tearing away, the roar (D7).
          emitSound('stairwellBreachBoom', BULKHEAD, 1.0);
          emitSound('concourseMetalTear', BULKHEAD, 0.9, 1, 0.12);
          // The leaf wrenched off, then slamming into Flight 1A across the deck as it lands there (D10).
          emitSound('stairwellDoorRip', BULKHEAD, 1.0);
          emitSound('stairwellDoorSlam', DOOR_IMPACT, 1.0, 1, DOOR_FLIGHT_S);
          emitSound('stalkerCatchRoar', { x: BREACH_POINT.x, y: 1.6, z: BREACH_POINT.z }, 0.95, 1, 0.45);
          level.events.emit('fx:debris', { x: BULKHEAD.x + 0.3, y: 1.6, z: BULKHEAD.z, dx: 1, dy: 0.25, dz: 0, count: 90, speed: 5, embers: false });
          shakeDebris(16);
          level.events.emit('stairwell:rumble', { ...BREACH_RUMBLE });
          level.events.emit('stairwell:pa', { id: PA_BREACH });
        }
        level.events.emit('stairwell:music', { cue: 'chase' });
        musicTimer = 0;
        armBreaker(nextRiser());
        // Giles goes as soon as the door does.
        setGilesLead(true);
        gilesThink = 0;
      };

      const triggerCollapse = (instant = false): void => {
        if (state === 'collapsed') return;
        dropPusher();
        striking = null;
        level.events.emit('stairwell:collapse_8b', { instant });
        enterState('collapsed', instant);
        armBreaker(null);
        // The chase cue cuts dead as the flight shears; the drone holds Deck 9 after (D7).
        level.events.emit('stairwell:music', instant ? { cue: 'stop', cut: true } : { cue: 'aftermath', cut: true });
        if (instant) {
          falling = false;
          bottomCrashed = true;
          parkStalker();
          return;
        }
        stalker?.gait.stop();
        falling = true;
        fallVelY = 0.8;
        bottomCrashed = false;
        emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.2, z: stalkerPos.z }, 0.95, 0.92);
        // D12: turn the player's view onto the flight under a short lock, light the fall with sparks, then a ringing
        // near-silence before Giles speaks (the bark waits for the timeline in `update`).
        hinge.set(FLIGHT_B_CENTER_X, DECK_COUNT * DECK_HEIGHT, FLIGHT_Z_NORTH);
        emitSound('concourseMetalTear', { x: hinge.x, y: hinge.y - 0.4, z: hinge.z + 0.6 }, 1.0, 1.08);
        collapseClock = 0;
        ringed = false;
        gilesSpoke = false;
        sparkAcc = 0;
        framing = true;
        level.events.emit('stairwell:collapse_frame', { active: true, target: { ...COLLAPSE_LOOK_TARGET } });
        lastLook.set(COLLAPSE_LOOK_TARGET.x, COLLAPSE_LOOK_TARGET.y, COLLAPSE_LOOK_TARGET.z);
        // The span may be a physics prop held outside the room's group, so look for it from the scene root.
        let root: THREE.Object3D = room;
        while (root.parent) root = root.parent;
        fallingFlight = root.getObjectByName('stairwell_flight_8b') ?? null;
        lookFollow = 0;
        setSparkLights(true);
        sparks.clear();
        room.worldToLocal(hinge);
        sparks.emit(hinge, 40);
      };

      /** Stop the collapse beat where it stands: hand the view back, drop the sparks and their light. */
      const endCollapseBeat = (): void => {
        collapseClock = -1;
        fallingFlight = null;
        if (framing) {
          framing = false;
          level.events.emit('stairwell:collapse_frame', { active: false });
        }
        if (sparkLights) setSparkLights(false);
        sparks.clear();
      };

      /** Advance the framed collapse: release the view, start the ring, then Giles's line; sparks throughout. */
      const stepCollapseBeat = (dt: number): void => {
        if (collapseClock < 0) {
          sparks.update(dt);
          return;
        }
        collapseClock += dt;
        if (framing && collapseClock < COLLAPSE_LOOK_SECONDS) {
          // Follow the span down (its middle, in world space), a few times a second.
          lookFollow += dt;
          const flight = fallingFlight;
          if (flight?.visible && lookFollow >= LOOK_FOLLOW_INTERVAL) {
            lookFollow = 0;
            lookAt.set(0, -1, (FLIGHT_Z_SOUTH - FLIGHT_Z_NORTH) / 2);
            flight.localToWorld(lookAt);
            lookAt.y = Math.max(COLLAPSE_LOOK_FLOOR_Y, Math.min(COLLAPSE_LOOK_TARGET.y, lookAt.y));
            if (lookAt.distanceTo(lastLook) >= LOOK_FOLLOW_MIN_MOVE) {
              lastLook.copy(lookAt);
              level.events.emit('stairwell:collapse_frame', { active: true, target: { x: lookAt.x, y: lookAt.y, z: lookAt.z } });
            }
          }
        }
        if (framing && collapseClock >= COLLAPSE_LOOK_SECONDS) {
          framing = false;
          level.events.emit('stairwell:collapse_frame', { active: false });
        }
        if (!ringed && collapseClock >= COLLAPSE_RING_DELAY) {
          ringed = true;
          level.events.emit('stairwell:ring', { seconds: COLLAPSE_RING_SECONDS });
        }
        if (!gilesSpoke && collapseClock >= COLLAPSE_RING_DELAY + COLLAPSE_RING_SECONDS) {
          gilesSpoke = true;
          level.events.emit('stairwell:bark', { deck: 8, id: 'chase_giles_03' });
        }
        if (collapseClock < SPARK_SECONDS) {
          const flight = fallingFlight;
          sparkAcc += dt * 45;
          const n = Math.floor(sparkAcc);
          sparkAcc -= n;
          if (n > 0 && flight?.visible) sparks.emitAlong(flight, room, n);
        }
        if (sparkLights && collapseClock >= SPARK_SECONDS) setSparkLights(false);
        sparks.update(dt);
        if (gilesSpoke && !framing && !sparkLights) {
          collapseClock = -1;
          // The climb is over: Giles goes back to following the player.
          setGilesLead(false);
        }
      };

      const reset = (): void => {
        endCollapseBeat();
        dropPusher();
        killedDecks.clear();
        smashedRisers.clear();
        dimming.clear();
        knockedProps.clear();
        holdClock = 0;
        hits = 0;
        setAlarm(false);
        armBreaker(null);
        level.events.emit('stairwell:music', { cue: 'stop', cut: true });
        striking = null;
        surge = 0;
        roar = 0;
        deck9Reached = false;
        okaforDeck8Bark = false;
        falling = false;
        fallVelY = 0;
        bottomCrashed = false;
        stalkerS = 0;
        parkStalker();
        setGilesLead(false);
        for (let d = 1; d <= DECK_COUNT; d++) setDeckLights(d, 'steady', 1);
        // The spark lights are lit only by the fall.
        for (const id of SPARK_LIGHT_IDS) level.setLight?.(id, 'steady', 'none', 1);
        level.events.emit('stairwell:door_integrity', { integrity: DOOR_START_INTEGRITY });
        state = 'deck1_hold';
      };

      const restore = (payload: StairwellRestorePayload): void => {
        reset();
        if (payload.state === 'collapsed') {
          for (const riser of RISER_DECKS) smashRiser(riser, true);
          level.events.emit('stairwell:door_integrity', { integrity: 0 });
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
          const playerY = deck * DECK_HEIGHT;
          leadGiles(gilesWant(playerY), null, true);
          return;
        }
        enterState('deck1_hold', true);
      };

      unsubs.push(
        level.events.on('stairwell:deck2_reached', () => breach(false)),
        level.events.on('stairwell:deck9_reached', () => {
          if (state !== 'chase') return;
          deck9Reached = true;
          // No wait at the top: a Stalker still far back is brought up onto Flight 8A, a deck below in the dark.
          const snap = path.distanceAtHeight(DECK9_SNAP_Y);
          if (stalkerS < snap) {
            striking = null;
            for (const riser of RISER_DECKS) smashRiser(riser, true);
            placeStalker(snap, true);
            startLeg();
          }
        }),
        level.events.on('stairwell:bark', () => {
          if (state !== 'chase') return;
          surge = SURGE_SECONDS;
          emitSound('stalkerAlertShriek', { x: stalkerPos.x, y: stalkerPos.y + 1.5, z: stalkerPos.z }, 0.95);
        }),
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
        stalker.onFootfall = (_side, kind, at) => {
          if (state !== 'chase' || !stalker?.root.visible) return;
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
          placeStalker(stalkerS, true);
          if (striking) beginStrike(striking.riser);
          else startLeg();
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

      /**
       * A hold the player has left without breaking the door: only a debug jump does that (the climb breaks it on Deck 2),
       * after its level ran a moment with the player on Deck 1. Giles is let go, the alarm stops and the door is whole.
       */
      const abandonHold = (): void => {
        if (!gilesLeading && !alarmOn && holdClock === 0) return;
        setGilesLead(false);
        setAlarm(false);
        holdClock = 0;
        hits = 0;
        level.events.emit('stairwell:door_integrity', { integrity: DOOR_START_INTEGRITY });
      };

      const stepHold = (dt: number, playerFeet: Readonly<P3> | null): void => {
        // Only with the player on Deck 1: a reset or a jump to a later place (the Conservatory, the Skybridge) leaves this
        // state behind, and must neither slam nor take Giles there.
        if (playerFeet && playerFeet.y >= 2 * DECK_HEIGHT) abandonHold();
        if (!onDeck1(playerFeet)) return;
        if (!gilesLeading) {
          // The climb begins: its objective goes up at once (D2), and Giles waits by the lift for the door to give.
          level.events.emit('stairwell:state', { state: 'deck1_hold', silent: true });
          setGilesLead(true);
          level.events.emit('stairwell:giles_move', { track: [GILES_START], speed: GILES_SPEED, watch: BULKHEAD, instant: true });
        }
        if (holdClock === 0) {
          level.events.emit('stairwell:door_integrity', { integrity: DOOR_START_INTEGRITY });
          setAlarm(true);
        }
        holdClock += dt;
        // A hit every interval, each taking its share of the door, until one breaks it (D7).
        while (state === 'deck1_hold' && holdClock >= (hits + 1) * BULKHEAD_HIT_INTERVAL) {
          hits++;
          const integrity = DOOR_START_INTEGRITY - hits * BULKHEAD_HIT_DAMAGE;
          if (integrity > 0) hitBulkhead(integrity);
          else breach(false);
        }
      };

      const stepChase = (dt: number, playerFeet: Readonly<P3> | null): void => {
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
          stalker.update(dt);
          stalkerPos.copy(stalker.root.position);
        } else path.sample(stalkerS, stalkerPos);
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

        if (playerFeet && !okaforDeck8Bark && playerFeet.y >= 7 * DECK_HEIGHT) {
          okaforDeck8Bark = true;
          level.events.emit('stairwell:bark', { deck: 8, id: 'chase_okafor_02' });
        }

        // It reached the player: caught (D5).
        if (playerFeet) {
          const dy = Math.abs(stalkerPos.y - playerFeet.y);
          const d = Math.hypot(stalkerPos.x - playerFeet.x, stalkerPos.y - playerFeet.y, stalkerPos.z - playerFeet.z);
          if (d < CATCH_DISTANCE && dy < CATCH_HEIGHT) {
            caught(playerFeet);
            return;
          }
        }

        // With the player on Deck 9 (and off the flight), Flight 8B shears under it. Never before (D5).
        const onFlight8B = stalkerPos.y >= COLLAPSE_ON_Y && stalkerPos.x > FLIGHT_B_CENTER_X - 1.2 && stalkerPos.z > FLIGHT_Z_NORTH - 0.05;
        const clear = (f: P3 | null): boolean => !f || f.y >= DECK_COUNT * DECK_HEIGHT - 0.3 || f.z < FLIGHT_Z_NORTH - 0.2;
        if (deck9Reached && onFlight8B && clear(playerFeet) && clear(actors?.feet('giles') ?? null)) triggerCollapse(false);
      };

      const caught = (playerFeet: Readonly<P3>): void => {
        striking = null;
        enterState('caught');
        level.events.emit('stairwell:music', { cue: 'stop' });
        const chest = new THREE.Vector3(playerFeet.x, playerFeet.y + 1.2, playerFeet.z);
        if (stalker) stalker.gait.lunge(chest);
        emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 1.0);
        level.events.emit('stairwell:caught', { at: { x: stalkerPos.x, y: stalkerPos.y + 1.6, z: stalkerPos.z } });
      };

      const stepFall = (dt: number): void => {
        fallVelY -= GRAVITY * dt;
        stalkerPos.y += fallVelY * dt;
        stalkerPos.x = THREE.MathUtils.lerp(stalkerPos.x, 1.8, dt * 1.4);
        if (stalker) {
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.x += dt * 2.8;
          stalker.root.updateMatrixWorld(true);
          stalker.rig.update(dt);
        }
        // Swallowed by the dark below the lit decks, it boomed onto Deck 1 a moment later.
        if (stalkerPos.y <= 0.3) {
          falling = false;
          if (!bottomCrashed) {
            bottomCrashed = true;
            emitSound('floodDoorSlam', { x: stalkerPos.x, y: 0.5, z: stalkerPos.z }, 0.9, 0.78);
          }
          parkStalker();
        }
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
          stepDimming(dt);
          stepCollapseBeat(dt);
          stepGiles(dt, feet);
          if (state === 'deck1_hold') {
            // Out of play the Stalker waits hidden, once the loading screen's warm-up has drawn it.
            if (stalkerWarmed && stalker?.root.visible) stalker.root.visible = false;
            stepHold(dt, feet);
          } else if (state === 'chase') stepChase(dt, feet);
          else if (state === 'caught') stalker?.update(dt);
          else if (state === 'collapsed' && falling) stepFall(dt);
          // Its light rides with it while it is in the shaft (D7).
          placeGlow((state === 'chase' || state === 'caught' || (state === 'collapsed' && falling)) && stalkerPos.y > PARKED.y + 1);
        },
        reset,
        dispose() {
          if (disposed) return;
          disposed = true;
          if (framing) level.events.emit('stairwell:collapse_frame', { active: false });
          framing = false;
          sparks.dispose();
          glow.removeFromParent();
          glow.dispose();
          dropPusher();
          for (const off of unsubs) off();
          unsubs.length = 0;
          dimming.clear();
          stalker?.root.removeFromParent();
          stalker?.dispose();
          stalker = null;
        },
      };

      return instance;
    },
  };
}

export const stairwellChase: SetPiece = createStairwellChase();
