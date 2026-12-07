import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import {
  DECK_COUNT,
  DECK_HEIGHT,
  FLIGHT_B_CENTER_X,
  FLIGHT_Z_NORTH,
  FLIGHT_Z_SOUTH,
  stairwellTowerWaypoints,
  type StairwellWaypoint,
} from '../stairwellTower.ts';
import type { StairwellCollapsePayload, StairwellSmashPayload } from '../kit/stairwell.ts';
import type { SetPiece, SetPieceInstance, SetPieceLevel, SetPiecePhysics, SetPiecePusher } from './types.ts';

/**
 * Episode 3 Main Stairwell vertical chase set piece (`stairwellChase`, openspec ep03-stairwell-chase).
 *
 * Keeps all Episode 3 stairwell encounter state out of `src/world/level.ts`:
 * - Beat 2 (`deck1_hold`): sealed armored concourse door slams without breaching, then `stairwell:deck2_reached`
 *   triggers the tilt-up / mid-climb skip (`mid_climb_skip`) to Deck 4 (`cp_stairwell_climb`).
 * - Beat 3 (`chase`): Vault A Stalker breaches below with a `BodyPusher` (0.42 m radius, 1.85 m height) and sprints
 *   up the 16 open-grate switchback flights directly beneath Okafor & Giles, smashing each deck's mounted power
 *   appliance (`stairwell:appliance_smash` -> Rapier `LatchedPhysicsHandle.release` or `?physics=off` fallback) and
 *   shutting off that deck's angled down-and-across `ShadowAtlas` lights floor-by-floor.
 * - Climax (`collapsed`): when Okafor clears onto Deck 9 (`stairwell:deck9_reached`) and the Stalker surges onto
 *   Flight 8B, Flight 8B shears loose (`stairwell:collapse_8b`), plunging the Stalker back into the dark abyss.
 */

export type StairwellChaseState = 'deck1_hold' | 'mid_climb_skip' | 'chase' | 'collapsed';

export interface StairwellSoundCue {
  sound: SoundName;
  at?: P3;
  gain?: number;
  rate?: number;
  reverb?: number;
}

export interface StairwellRestorePayload {
  state: StairwellChaseState;
  killedDecks?: readonly number[];
  collapsed?: boolean;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'stairwell:deck2_reached': Record<string, never>;
    'stairwell:deck9_reached': Record<string, never>;
    'stairwell:mid_climb_skip': { to: P3; checkpoint: string };
    'stairwell:appliance_smash': StairwellSmashPayload;
    'stairwell:collapse_8b': StairwellCollapsePayload;
    'stairwell:state': { state: StairwellChaseState; silent?: boolean };
    'stairwell:restore': StairwellRestorePayload;
    'stairwell:reduced_flashing': { enabled: boolean };
    'stairwell:sound': StairwellSoundCue;
    'stairwell:bark': { deck: number; id: string };
    /**
     * The Flight 8B collapse shot (ep03-conservatory-overhaul D12): `active` turns the player's view onto `target` under a
     * short movement and look lock, sent again with a new `target` as the span falls; `active: false` hands the view back.
     */
    'stairwell:collapse_frame': { active: boolean; target?: P3 };
    /** The ringing near-silence after the fall: everything but speech low-passed for `seconds`, before Giles speaks. */
    'stairwell:ring': { seconds: number };
  }
}

const ROOM = 'S01';
const GRAVITY = 9.81;
/** Duration (s) of a deck's light dimming/stutter before snapping fully off. */
export const DECK_BLACKOUT_SECONDS = 0.45;
/** Maximum allowed brightness transitions/second under reducedFlashing (render-lighting & stairwell-chase specs). */
export const REDUCED_FLASHING_MAX_HZ = 3;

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
  if (reducedFlashing) {
    // Smooth monotonic ramp from 1 -> 0 with no upward flicker spikes
    return 1 - u;
  }
  // Brief industrial arc dip then snap off (still <= 3 state changes over 0.45 s)
  if (u < 0.35) return 0.35;
  if (u < 0.65) return 0.78;
  return 0.12;
}

/** Waypoint index along `stairwellTowerWaypoints()` corresponding to a 1-based deck's hairpin turn. */
function deckWaypointIndex(waypoints: readonly StairwellWaypoint[], deck: number): number {
  const idx = waypoints.findIndex((w) => w.deck === deck && (w.kind === 'mid_landing_b' || w.kind === 'flight_a_start'));
  return idx >= 0 ? idx : waypoints.length - 1;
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

export function createStairwellChase(opts: StairwellChaseOptions = {}): SetPiece {
  return {
    id: 'stairwell_chase',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const room = level.roomGroup(ROOM);
      if (!room) return null;

      const waypoints = stairwellTowerWaypoints();
      const unsubs: Array<() => void> = [];
      const killedDecks = new Set<number>();
      const dimming = new Map<number, DimmingDeck>();
      const knockedProps = new Set<string>();

      let state: StairwellChaseState = 'deck1_hold';
      let reducedFlashing = false;
      let disposed = false;

      // Beat 2 door-hold pulse timer
      let doorSlamTimer = 2.6;
      let doorSlams = 0;

      // Beat 3 Stalker chase state
      let stalker: Stalker | null = null;
      let stalkerLoading = false;
      let physics: SetPiecePhysics | null = null;
      let pusher: SetPiecePusher | null = null;
      let stalkerWpIdx = 2; // Starts on Deck 1 Flight 1A surging upward
      const stalkerPos = new THREE.Vector3(...waypoints[2]!.pos);
      let stalkerYaw = 0;
      let stalkerStepTimer = 0;
      let stalkerRoarTimer = 1.5;
      let stalkerStride = 0;
      let stalkerFalling = false;
      let stalkerFallVelY = 0;
      let stalkerBottomCrashed = false;
      let deck9Reached = false;

      // The framed collapse (D12): seconds since the shear, or -1 when no collapse is playing out.
      let collapseClock = -1;
      let framing = false;
      let ringed = false;
      let gilesSpoke = false;
      let sparkLights = false;
      let sparkAcc = 0;
      let sparks: SparkShower | null = null;
      const hinge = new THREE.Vector3();
      const lookAt = new THREE.Vector3();
      const lastLook = new THREE.Vector3();
      let lookFollow = 0;
      let fallingFlight: THREE.Object3D | null = null;

      const setSparkLights = (on: boolean): void => {
        sparkLights = on;
        for (const id of SPARK_LIGHT_IDS) {
          if (on) level.setLight?.(id, 'fire', SPARK_TINT, 1);
          else level.setLight?.(id, 'steady', 'none', 1);
        }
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
        sparks?.clear();
      };

      const emitSound = (sound: SoundName, at?: P3, gain = 0.85, rate = 1): void => {
        level.events.emit('stairwell:sound', { sound, ...(at ? { at } : {}), gain, rate, reverb: 0.72 });
      };

      const setDeckLights = (deck: number, pattern: 'steady' | 'off', power?: number): void => {
        for (const id of deckLightIds(deck)) {
          level.setLight?.(id, pattern, undefined, power);
        }
      };

      const ensurePusher = (): void => {
        if (pusher || !physics || state !== 'chase' || stalkerFalling) return;
        pusher = physics.bodyPusher(STALKER_PUSHER_RADIUS, STALKER_PUSHER_HEIGHT);
        pusher.update({ x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, STALKER_PUSHER_HEIGHT);
      };

      const dropPusher = (): void => {
        if (!pusher) return;
        pusher.destroy();
        pusher = null;
      };

      const ensureStalkerLoaded = (): void => {
        if (stalker || stalkerLoading || disposed) return;
        stalkerLoading = true;
        const loader = opts.loadModel ?? ((base) => loadStalker(base));
        void loader(level.baseUrl).then((loaded) => {
          stalkerLoading = false;
          if (disposed || !loaded) {
            loaded?.dispose();
            return;
          }
          stalker = loaded;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.y = stalkerYaw;
          stalker.root.visible = state === 'chase' || (state === 'collapsed' && stalkerFalling);
          stalker.rig.setPose('charge_run');
          stalker.rig.resetSprings();
          room.add(stalker.root);
        });
      };

      const killDeck = (deck: number, instant = false): void => {
        if (deck < 1 || deck > DECK_COUNT || killedDecks.has(deck)) return;
        killedDecks.add(deck);
        level.events.emit('stairwell:appliance_smash', { deck, instant });
        if (instant) {
          dimming.delete(deck);
          setDeckLights(deck, 'off', 0);
          return;
        }
        // Knock any loose Rapier debris near the deck's corner landing
        const wp = waypoints[deckWaypointIndex(waypoints, deck)];
        if (wp && physics) {
          physics.knock(
            { x: wp.pos[0], y: wp.pos[1] + 0.8, z: wp.pos[2] },
            { x: -1, y: 0.25, z: 0 },
            2.4,
            2.2,
            knockedProps,
            'swing',
          );
        }
        dimming.set(deck, { deck, elapsed: 0, lastStep: -1, reducedFlashing });
        // Panicked bark cues on key decks (neither Giles nor Okafor knows the Stalker is blind)
        if (deck === 4) level.events.emit('stairwell:bark', { deck, id: 'chase_giles_01' });
        else if (deck === 5) level.events.emit('stairwell:bark', { deck, id: 'chase_okafor_01' });
        else if (deck === 6) level.events.emit('stairwell:bark', { deck, id: 'chase_giles_02' });
        else if (deck === 7) level.events.emit('stairwell:bark', { deck, id: 'chase_okafor_02' });
      };

      const enterState = (next: StairwellChaseState, silent = false): void => {
        state = next;
        level.events.emit('stairwell:state', { state, silent });
      };

      const startChaseAtDeck4 = (silent = false): void => {
        deck9Reached = false;
        stalkerFalling = false;
        stalkerBottomCrashed = false;
        stalkerFallVelY = 0;
        // Breach surge kills Decks 1..3 immediately so looking down through the grates from Deck 4 is pitch black
        killDeck(1, silent);
        killDeck(2, silent);
        killDeck(3, silent);
        const startIdx = Math.max(0, deckWaypointIndex(waypoints, 3));
        stalkerWpIdx = startIdx;
        stalkerPos.set(...waypoints[startIdx]!.pos);
        if (stalker) {
          stalker.root.position.copy(stalkerPos);
          stalker.root.visible = true;
        }
        enterState('chase', silent);
        ensureStalkerLoaded();
        ensurePusher();
        if (!silent) {
          emitSound('concourseMetalTear', { x: -5.5, y: 1.5, z: -1.6 }, 1.0);
          emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 0.95);
        }
      };

      const triggerCollapse = (instant = false): void => {
        if (state === 'collapsed') return;
        dropPusher();
        level.events.emit('stairwell:collapse_8b', { instant });
        enterState('collapsed', instant);
        if (instant) {
          stalkerFalling = false;
          stalkerBottomCrashed = true;
          if (stalker) stalker.root.visible = false;
          return;
        }
        stalkerFalling = true;
        stalkerFallVelY = 0.8;
        stalkerBottomCrashed = false;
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
        if (!sparks) {
          sparks = new SparkShower();
          room.add(sparks.points);
        }
        sparks.clear();
        room.worldToLocal(hinge);
        sparks.emit(hinge, 40);
      };

      /** Advance the framed collapse: release the view, start the ring, then Giles's line; sparks throughout. */
      const stepCollapseBeat = (dt: number): void => {
        if (collapseClock < 0) {
          sparks?.update(dt);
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
        if (sparks && collapseClock < SPARK_SECONDS) {
          const flight = fallingFlight;
          sparkAcc += dt * 45;
          const n = Math.floor(sparkAcc);
          sparkAcc -= n;
          if (n > 0 && flight?.visible) sparks.emitAlong(flight, room, n);
        }
        if (sparkLights && collapseClock >= SPARK_SECONDS) setSparkLights(false);
        sparks?.update(dt);
        if (gilesSpoke && !framing && !sparkLights) collapseClock = -1;
      };

      const restore = (payload: StairwellRestorePayload): void => {
        reset();
        const decksToKill = payload.killedDecks ?? (payload.state === 'collapsed' ? [1, 2, 3, 4, 5, 6, 7] : payload.state === 'chase' ? [1, 2, 3] : []);
        for (const d of decksToKill) killDeck(d, true);
        if (payload.state === 'chase') {
          startChaseAtDeck4(true);
        } else if (payload.state === 'collapsed' || payload.collapsed) {
          triggerCollapse(true);
        } else {
          enterState(payload.state, true);
        }
      };

      const reset = (): void => {
        endCollapseBeat();
        dropPusher();
        killedDecks.clear();
        dimming.clear();
        knockedProps.clear();
        doorSlamTimer = 2.6;
        doorSlams = 0;
        deck9Reached = false;
        stalkerFalling = false;
        stalkerFallVelY = 0;
        stalkerBottomCrashed = false;
        stalkerWpIdx = 2;
        stalkerPos.set(...waypoints[2]!.pos);
        if (stalker) {
          stalker.root.visible = false;
          stalker.root.position.copy(stalkerPos);
        }
        for (let d = 1; d <= DECK_COUNT; d++) setDeckLights(d, 'steady', 1);
        state = 'deck1_hold';
      };

      // Subscribe to gameplay triggers & state events
      unsubs.push(
        level.events.on('stairwell:deck2_reached', () => {
          if (state !== 'deck1_hold') return;
          enterState('mid_climb_skip');
          level.events.emit('stairwell:mid_climb_skip', {
            to: { x: 2.2, y: 12.0, z: -4.3 },
            checkpoint: 'cp_stairwell_climb',
          });
          startChaseAtDeck4(false);
        }),
        level.events.on('stairwell:deck9_reached', () => {
          deck9Reached = true;
          if (state === 'chase' && stalkerPos.y >= 26.0) {
            triggerCollapse(false);
          }
        }),
        level.events.on('stairwell:restore', (p) => restore(p)),
        level.events.on('stairwell:reduced_flashing', (p) => {
          reducedFlashing = Boolean(p.enabled);
        }),
        level.events.on('level:reset', () => reset()),
      );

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

      const instance: SetPieceInstance = {
        setPhysics(nextPhysics) {
          dropPusher();
          physics = nextPhysics;
          if (physics && state === 'chase' && !stalkerFalling) ensurePusher();
        },
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          stepDimming(dt);
          stepCollapseBeat(dt);

          if (state === 'deck1_hold') {
            // Beat 2: false-relief muffled door slams on Deck 1 armored door
            if (doorSlams < 2) {
              doorSlamTimer -= dt;
              if (doorSlamTimer <= 0) {
                doorSlams++;
                doorSlamTimer = 4.5;
                emitSound('stalkerHandSlamMetal', { x: -5.85, y: 1.4, z: -1.6 }, 0.85);
                emitSound('floodDoorSlam', { x: -5.85, y: 1.4, z: -1.6 }, 0.7);
              }
            }
            return;
          }

          if (state === 'chase') {
            const targetWp = waypoints[Math.min(stalkerWpIdx + 1, waypoints.length - 1)]!;
            const dx = targetWp.pos[0] - stalkerPos.x;
            const dy = targetWp.pos[1] - stalkerPos.y;
            const dz = targetWp.pos[2] - stalkerPos.z;
            const dist = Math.hypot(dx, dy, dz);

            // Rubber-banded chase speed: surges if >2 decks below player, stays right beneath boots for pure dread
            const playerY = playerFeet ? playerFeet.y : stalkerPos.y + 5.5;
            const verticalGap = playerY - stalkerPos.y;
            const speed = verticalGap > 8.5 ? 5.6 : verticalGap > 4.2 ? 4.1 : verticalGap > 2.2 ? 3.2 : 2.3;
            const move = speed * dt;

            if (dist <= move + 0.05) {
              stalkerPos.set(targetWp.pos[0], targetWp.pos[1], targetWp.pos[2]);
              if (stalkerWpIdx < waypoints.length - 1) stalkerWpIdx++;
            } else if (dist > 1e-4) {
              stalkerPos.x += (dx / dist) * move;
              stalkerPos.y += (dy / dist) * move;
              stalkerPos.z += (dz / dist) * move;
              stalkerYaw = Math.atan2(dx, dz);
            }

            // Smash each deck's power appliance as the Stalker reaches its height
            const currentDeck = Math.min(DECK_COUNT, Math.max(1, Math.floor(stalkerPos.y / DECK_HEIGHT) + 1));
            for (let d = 1; d <= currentDeck; d++) {
              if (d < DECK_COUNT && !killedDecks.has(d)) killDeck(d, false);
            }

            // Pounding metal-grate footsteps & echoing roars below the player's boots
            stalkerStepTimer -= dt;
            if (stalkerStepTimer <= 0) {
              stalkerStepTimer = Math.max(0.2, 0.34 - (speed - 2.3) * 0.03);
              emitSound('stalkerHandSlamMetal', { x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, 0.65, 1.05 + (stalkerStride % 2) * 0.08);
              stalkerStride++;
            }
            stalkerRoarTimer -= dt;
            if (stalkerRoarTimer <= 0) {
              stalkerRoarTimer = 3.8;
              emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 0.88, 0.96);
            }

            pusher?.update({ x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, STALKER_PUSHER_HEIGHT);

            if (stalker) {
              stalker.root.visible = true;
              stalker.root.position.copy(stalkerPos);
              stalker.root.rotation.y = stalkerYaw;
              stalker.rig.setPose(stalkerStride % 2 === 0 ? 'charge_pump_l' : 'charge_pump_r');
              stalker.rig.update(dt);
            }

            // Once Okafor is safely on Deck 9 and the Stalker surges onto Flight 8B (y >= 30 m), collapse Flight 8B!
            if ((deck9Reached && stalkerPos.y >= 29.5) || stalkerWpIdx >= waypoints.length - 1) {
              triggerCollapse(false);
            }
            return;
          }

          if (state === 'collapsed' && stalkerFalling) {
            stalkerFallVelY -= GRAVITY * dt;
            stalkerPos.y += stalkerFallVelY * dt;
            stalkerPos.x = THREE.MathUtils.lerp(stalkerPos.x, 1.8, dt * 1.4);
            if (stalker) {
              stalker.root.position.copy(stalkerPos);
              stalker.root.rotation.x += dt * 2.8;
              stalker.rig.update(dt);
            }
            if (stalkerPos.y <= 0.3) {
              stalkerPos.y = 0.3;
              stalkerFalling = false;
              if (stalker) stalker.root.visible = false;
              if (!stalkerBottomCrashed) {
                stalkerBottomCrashed = true;
                emitSound('floodDoorSlam', { x: stalkerPos.x, y: 0.5, z: stalkerPos.z }, 0.9, 0.78);
              }
            }
          }
        },
        reset,
        dispose() {
          if (disposed) return;
          disposed = true;
          if (framing) level.events.emit('stairwell:collapse_frame', { active: false });
          framing = false;
          sparks?.dispose();
          sparks = null;
          dropPusher();
          for (const off of unsubs) off();
          unsubs.length = 0;
          dimming.clear();
          stalker?.dispose();
          stalker = null;
        },
      };

      return instance;
    },
  };
}

export const stairwellChase: SetPiece = createStairwellChase();
