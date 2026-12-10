import * as THREE from 'three';
import type { Aabb } from '../../actors/motor.ts';
import { segmentHit, type Navigator, type P3 } from '../../ai/nav.ts';
import type { Surface } from '../../actors/player.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import { DOME_CONSOLE, DOME_IRRIGATION_VALVE, DOME_O2_MANIFOLD, conservatoryDomeWaypoints } from '../kit/conservatory.ts';
import { hearsFootstep } from './conservatory/hearing.ts';
import { LIFT_CLIMB, liftClimbCues, type LiftClimbCue, type LiftClimbTimeline } from './conservatory/liftClimb.ts';
import { rampMistFog } from './conservatory/mist.ts';
import { ShadowPlanner, type ShadowEnv } from './conservatory/shadow.ts';
import { STALKER_NAV, planStalkerRoute, routeLength, routeThrough, stalkerFloor } from './conservatory/stalkerPath.ts';
import { WHISPER_LINES, Whispers, type WhisperInput } from './conservatory/whispers.ts';
import type { SetPiece, SetPieceActors, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 3 Conservatory encounter set piece (`conservatoryEncounter`, openspec ep03-conservatory D3,
 * ep03-conservatory-overhaul D8-D9).
 *
 * Manages Beats 4-8 inside `C01_conservatory` (dome centre [4, 32, -40]):
 * - `breather`: the sanctuary. Calm music from the entry; the sequence `conservatory_sanctuary` has Giles lead Okafor
 *   along the walkway and down the lobby path to his bench, talking on the way, and the two talk there once Okafor has
 *   joined him (`conservatory:sanctuary` beats). The climb starts after that talk (or after `SANCTUARY.fallback`).
 * - `lift_climb`: the Stalker climbs the hung `LIFT 01` shaft (`conservatory/liftClimb.ts`, D8). The lobby's deck
 *   indicator lights deck by deck with a bang and a cable twang from the shaft, Giles hails on his radio between decks 3
 *   and 5 and gets static back from it, and after Deck 9 the lobby doors are forced open from inside.
 * - `reveal_cutscene`: the walk-past (D9). The Stalker walks out of the lobby, down its ramp and along the lobby path to
 *   pause in full light at `cons_walkpast_pause`, a couple of metres from Okafor at the bench; the sequence
 *   `conservatory_walkpast` frames it, freezes Giles and plays a burst of static from his radio, which the Stalker snaps
 *   toward and stalks past on the side away from Okafor. The piece owns the creature's motion and timing and tells the
 *   sequence where it is through `conservatory:walkpast_beat`; `gone` waits until it has really walked past. Which side it
 *   goes by on depends on where Giles's radio is, so from the pause to `gone` the piece also says where to look
 *   (`conservatory:walkpast_frame`): the view stays on the creature whichever way it goes.
 * - `stealth`: blind Stalker patrols the wooded pathways; it hears `player:footstep` by floor and gait
 *   (`conservatory/hearing.ts`, ep03-conservatory-overhaul D6); 15 s mist sprinklers mask footsteps (all but a close
 *   sprint) & bulkhead pressurization and white the dome out (`conservatory/mist.ts`, D7); loud noise in quiet windows
 *   alerts the Stalker (one-hit kill on contact). Its patrol (the `stalker_patrol_NN` anchors), alert and the tank lure
 *   walk nav routes round the trees, and it waits where it is when it has none (`conservatory/stalkerPath.ts`, D11).
 *   Giles splits off in `shadow` mode (D10): crouched, 8-14 m from the Stalker at the `cover_NN` anchors
 *   (`conservatory/shadow.ts`), whispering hints (`conservatory/whispers.ts`). The Stalker never hears or catches him:
 *   it listens only to `player:footstep` and catches only the player.
 * - `tank_blast` -> `cleared`: O2 manifold purge lures the Stalker beside the tank and ignites
 *   (`fire:ignite` + `conservatory:tank_blast`), seemingly killing it and unlocking `D_C01_B01`.
 */

export type ConservatoryState = 'breather' | 'lift_climb' | 'reveal_cutscene' | 'stealth' | 'tank_blast' | 'cleared';

export interface ConservatorySoundCue {
  sound: SoundName;
  at?: P3;
  /** `'radio'`: out of Giles's handheld, wherever he stands (diegetic comms); the wiring places it. */
  from?: 'radio';
  gain?: number;
  rate?: number;
  reverb?: number;
  /** Full-gain distance (m) for a positional cue that must carry (the shaft bangs). */
  refDistance?: number;
}

export interface ConservatoryRestorePayload {
  state: ConservatoryState;
  pressurized?: boolean;
}

/** The walk-past's beats, for the sequence (D9): `start` (doors open), `pause` (beside Okafor), `lure`, `gone`, `done`. */
export type WalkpastBeat = 'start' | 'pause' | 'lure' | 'gone' | 'done';

/**
 * The sanctuary's beats, between the piece and the sequence `conservatory_sanctuary` (beat 4): the piece starts it
 * (`walk`: Giles leads Okafor down to his bench), the sequence says Giles is there (`giles_at_bench`), the piece says
 * when Okafor has joined him (`bench`, or once it has waited long enough), and the sequence says the bench talk is over
 * (`talked`), after which the climb starts.
 */
export type SanctuaryBeat = 'walk' | 'giles_at_bench' | 'bench' | 'talked';

declare module '../../core/events.ts' {
  interface EventMap {
    'conservatory:entered': Record<string, never>;
    'conservatory:clearing_reached': Record<string, never>;
    'conservatory:mist_toggle': Record<string, never>;
    'conservatory:mist_state': { active: boolean; remaining: number };
    'conservatory:pressurize': Record<string, never>;
    'conservatory:pressurized': Record<string, never>;
    'conservatory:ignite_tank': Record<string, never>;
    'conservatory:tank_blast': { instant?: boolean };
    'conservatory:cutscene': { active: boolean };
    'conservatory:state': { state: ConservatoryState; silent?: boolean };
    'conservatory:restore': ConservatoryRestorePayload;
    'conservatory:caught': Record<string, never>;
    'conservatory:sound': ConservatorySoundCue;
    /**
     * A line from the encounter. `valid`: a hint's condition, asked again when the line would start; a line that waited
     * behind another and no longer fits is dropped rather than played late.
     */
    'conservatory:bark': { id: string; valid?: () => boolean };
    'conservatory:sanctuary': { beat: SanctuaryBeat };
    /** The lobby's deck indicator (kit `lift_deck_indicator`): light this deck (1-9), 0 for none. */
    'conservatory:lift_deck': { deck: number };
    /** The breather's calm music loop: start it, or fade it out (at the first bang). */
    'conservatory:calm_music': { on: boolean };
    /** The lift doors in the lobby: forced open over `seconds`, or shut (`open: false`); `instant` for a restore. */
    'conservatory:lift_doors': { open: boolean; instant?: boolean };
    'conservatory:walkpast_beat': { beat: WalkpastBeat };
    /**
     * The walk-past's shot: hold the view on `target` (the Stalker's head), eased over `ease` s. Sent every frame from
     * its pause to `gone`, then once with `active: false`; also on a reset or a restore cutting it short.
     */
    'conservatory:walkpast_frame': { active: false } | { active: true; target: P3; ease: number };
    /** The walk-past sequence played the static burst from Giles's radio (the wiring answers with `radio_heard`). */
    'conservatory:walkpast_static': Record<string, never>;
    /** Where the static burst sounded: Giles's radio. The Stalker snaps toward it. */
    'conservatory:radio_heard': P3;
    /** Giles's `shadow` mode (D10): on at stealth start, off on `cleared`, a reset or a restore. The session holds him. */
    'conservatory:shadow': { active: boolean };
    /** In `shadow` mode: crouch-walk Giles to `to` and face `watch` (the Stalker) there; `instant` puts him there. */
    'conservatory:shadow_move': { to: P3; watch: P3; instant?: boolean };
    'door:unlock': { id: string };
    'checkpoint:reached': { id: string; label?: string };
  }
}

const ROOM = 'C01_conservatory';
/** The room the tower (and `LIFT 01`'s rear doors) belongs to. */
const TOWER_ROOM = 'S01';
/** The dome piece's origin (`C01_conservatory.json`): walkway level, the forest floor 1.2 m below. */
const DOME_CENTER: readonly [number, number, number] = [4.0, 32.0, -40.0];
const domeWorld = (p: readonly [number, number, number]): P3 => ({ x: p[0] + DOME_CENTER[0], y: p[1] + DOME_CENTER[1], z: p[2] + DOME_CENTER[2] });
/** The machinery (sound sources) in world space. */
const CONSOLE_WORLD = domeWorld(DOME_CONSOLE.pos);
const TANK_WORLD = domeWorld(DOME_O2_MANIFOLD.pos);
const VALVE_WORLD = domeWorld(DOME_IRRIGATION_VALVE.pos);
/** Where the player stands to work each machine (and so where a lured Stalker goes): its anchor, else 1.8 m in front. */
const CONSOLE_FRONT: P3 = { x: CONSOLE_WORLD.x - 1.8, y: CONSOLE_WORLD.y, z: CONSOLE_WORLD.z };
const TANK_FRONT: P3 = { x: TANK_WORLD.x + 1.8, y: TANK_WORLD.y, z: TANK_WORLD.z };

/**
 * `LIFT 01`'s rear doors on Deck 9 (built by `stairwellTower.ts`, ep03-conservatory-overhaul D8): the group and leaves
 * it names, and where their collider sits (`LIFT_REAR_DOOR_X` -2.85, 1.2 m wide, 2.4 m tall, on the north wall's face).
 */
const LIFT_DOORS_GROUP = 'lift01_rear_doors';
const LIFT_DOOR_BOX = { minX: -3.45, maxX: -2.25, minY: 32.0, maxY: 34.4, minZ: -6.4, maxZ: -5.95 } as const;
/** How far each leaf is forced aside (m). */
const LIFT_DOOR_PRY = 0.5;
/** The shaft behind the doors, where the bangs come from: x, z, and each deck's floor height (deck 1 at 0, 4 m apart). */
const SHAFT = { x: -2.4, z: -5.0, deckHeight: 4.0, bangAbove: 1.6 } as const;

/** The walk-past's route out of the lift (anchors when the level has them, else these). */
const WALKPAST_ROUTE_FALLBACK: Readonly<Record<string, P3>> = {
  lift_lobby_doors: { x: -2.85, y: 32.0, z: -7.0 },
  lift_lobby_mid: { x: -4.0, y: 32.0, z: -8.2 },
  lift_lobby_exit: { x: -4.0, y: 32.0, z: -12.4 },
  lift_lobby_ramp_foot: { x: -4.0, y: 30.8, z: -18.6 },
  cons_bench: { x: 1.94, y: 30.8, z: -35.46 },
  cons_bench_player: { x: 1.06, y: 30.8, z: -35.66 },
};
/** `C00_lift_lobby`'s floor (world x -6..-2, z -10..-6), with the doors' threshold. */
const LOBBY_BOX = { minX: -6, maxX: -2, minZ: -10.6, maxZ: -5.3 } as const;
/**
 * The lobby's landing on the walkway and its stepped ramp down to the forest (world x -5.2..-2.8): the authored legs
 * through it are walked as they are, since a straight line down the steps never passes the clearance check.
 */
const LOBBY_RAMP_BOX = { minX: -5.4, maxX: -2.6, minZ: -19.0, maxZ: -10.0 } as const;
/** Where the Stalker pauses beside the bench (its head; it stands on the floor below), and the fallback without it. */
const WALKPAST_PAUSE_ANCHOR = 'cons_walkpast_pause';
const WALKPAST_PAUSE_FALLBACK: P3 = { x: 0.3, y: 33.0, z: -33.2 };
/** Where the Stalker starts the shaft, just behind the doors. */
const SHAFT_TOP: P3 = { x: -2.85, y: 32.0, z: -5.4 };
/** Where the Stalker stands once the walk-past has handed off (and after a restore to `stealth`). */
const STEALTH_START_FALLBACK: P3 = { x: -11.0, y: 30.8, z: -36.0 };

/**
 * The patrol (D11): the room's `stalker_patrol_NN` anchors in walking order, a loop of the forest with a pass along the
 * walkway on each side (01-04 are on the walkway, 05-12 in the forest). It starts from `stalker_patrol_08`.
 */
const PATROL_ORDER: readonly string[] = [8, 11, 7, 3, 9, 6, 2, 12, 5, 1, 10, 4].map((n) => `stalker_patrol_${String(n).padStart(2, '0')}`);
/** Giles's cover spots (D10): `cover_01` on, each beside a trunk. */
const COVER_ANCHOR = (n: number): string => `cover_${String(n).padStart(2, '0')}`;
const MAX_COVER = 40;
/** The walkway's deck is at the dome's origin height; the forest floor 1.2 m below. A player above this is up on it. */
const WALKWAY_ABOVE = DOME_CENTER[1] - 0.6;
const LOUD_SURFACES: ReadonlySet<Surface> = new Set(['grate', 'metal']);
/** Giles is not in the dome when he is farther than this from its centre across (m), or this far off its height (m). */
const SHADOW_AWAY = { radius: 36, height: 3 } as const;

/** The sanctuary (beat 4), then the climb (D8: "after the sanctuary breather"). */
export const SANCTUARY = {
  /** Okafor has joined Giles when he stands within this distance of `cons_bench_player` (m). */
  near: 3.5,
  /** Longest Giles waits at his bench for Okafor before the talk goes on anyway (s). */
  waitPlayer: 40,
  /** Seconds from the end of the bench talk to the first bang. */
  climbAfterTalk: 2.5,
  /** With no sequence leading it (or one cut short), the breather ends this long after it began (s). */
  fallback: 150,
} as const;

/** The walk-past (D9): how close to Okafor the Stalker pauses (m), how long, and its speeds (m/s). */
export const WALKPAST = {
  /** Okafor is at the bench (and the Stalker pauses at `cons_walkpast_pause`) within this distance of it (m). */
  benchNear: 3.0,
  /** The pause spot is used only while it is at least this far from him (m); otherwise the pause is set from him. */
  pauseMin: 1.9,
  /** After the static it walks at least this far, and for at least this long, before `gone` (m, s). */
  minPastDistance: 5.0,
  minPastSeconds: 2.5,
  pauseFromPlayer: 2.4,
  pauseHold: 2.6,
  /** If the sequence never plays the static (no sequence runner), the piece lures it itself after this long. */
  lureFallback: 3.0,
  stalkSpeed: 2.4,
  pastSpeed: 2.0,
  /** Metres beyond the radio it walks before the piece hands off into `stealth`. */
  beyond: 6.0,
  /** Seconds from `gone` to `stealth` (Giles's line follows). */
  settle: 1.0,
  /** The shot of it (`walkpast_frame`): the height it looks at above its feet (m), and the view's ease onto it at the pause
   * and while it walks past (s): the second short enough to keep up with it going by a couple of metres off. */
  frameHeight: 1.95,
  framePauseEase: 1.1,
  framePastEase: 0.35,
  /** Longest the whole walk-past may take before it hands off regardless (s). */
  limit: 40,
} as const;

export const MIST_DURATION = 15.0;
export const PRESSURIZE_DURATION = 6.0;
export const TANK_LURE_DURATION = 2.2;
const CATCH_RADIUS = 1.45;
/** How long a heard footstep holds the Stalker on its spot (s). */
const FOOTSTEP_ALERT_SECONDS = 5.0;

export interface ConservatoryEncounterOptions {
  loadModel?: (baseUrl?: string) => Promise<Stalker | null>;
  /** The climb's timeline (tests shorten it); `LIFT_CLIMB` by default. */
  climb?: LiftClimbTimeline;
}

type WalkPhase = 'emerge' | 'pause' | 'lure' | 'past' | 'settle';

/**
 * The Stalker's way out of the lift to its pause beside Okafor (D9): along `route` (doors, lobby, arch, ramp foot) and
 * on toward the player, stopping `WALKPAST.pauseFromPlayer` short of him. A player standing beside the route (in the
 * lobby, on the ramp) is met there: the route is cut that far short of the point on it nearest him, so it never walks
 * through him. Exported for tests.
 */
export function walkpastRoute(route: readonly P3[], player: Readonly<P3> | null): THREE.Vector3[] {
  const pts = route.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  if (!player || pts.length === 0) return pts;
  const gap = WALKPAST.pauseFromPlayer;
  // The point on the route nearest the player, as a distance along it.
  let best = Infinity;
  let bestS = 0;
  let total = 0;
  const lens: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    lens.push(len);
    const t = len > 1e-6 ? Math.max(0, Math.min(1, ((player.x - a.x) * (b.x - a.x) + (player.z - a.z) * (b.z - a.z)) / (len * len))) : 0;
    const d = Math.hypot(a.x + (b.x - a.x) * t - player.x, a.z + (b.z - a.z) * t - player.z);
    if (d < best) {
      best = d;
      bestS = total + len * t;
    }
    total += len;
  }
  if (bestS < total - 0.5) {
    // Beside the route: stop `gap` short of where it passes him (never before its first stretch).
    const stop = Math.max(Math.min(1.0, total), bestS - gap);
    const out: THREE.Vector3[] = [pts[0]!];
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      const len = lens[i - 1]!;
      if (s + len >= stop) {
        out.push(pts[i - 1]!.clone().lerp(pts[i]!, len > 1e-6 ? (stop - s) / len : 0));
        return out;
      }
      out.push(pts[i]!);
      s += len;
    }
    return out;
  }
  // Past the ramp foot: on toward him, on the line from him back to the lobby.
  const foot = pts.at(-1)!;
  const toFoot = new THREE.Vector3(foot.x - player.x, 0, foot.z - player.z);
  const d = toFoot.length();
  if (d > gap + 1.0) {
    toFoot.multiplyScalar(gap / d);
    pts.push(new THREE.Vector3(player.x + toFoot.x, player.y, player.z + toFoot.z));
  }
  return pts;
}

export function createConservatoryEncounter(opts: ConservatoryEncounterOptions = {}): SetPiece {
  const climbCues: readonly LiftClimbCue[] = liftClimbCues(opts.climb ?? LIFT_CLIMB);
  return {
    id: 'conservatory_encounter',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const room = level.roomGroup(ROOM);
      if (!room) return null;

      const at = (id: string, fallback: P3): P3 => {
        const a = level.anchor?.(id);
        return a ? { x: a.pos.x, y: a.pos.y, z: a.pos.z } : fallback;
      };
      const routePoint = (id: string): P3 => at(id, WALKPAST_ROUTE_FALLBACK[id]!);
      const consoleFront = at('cons_console', CONSOLE_FRONT);
      const tankFront = at('cons_tank', TANK_FRONT);
      const stealthStart = at('stalker_patrol_08', STEALTH_START_FALLBACK);

      // The patrol: the authored anchors (D11); a handle without them (tests) walks the kit's forest ring. Read on first use:
      // the level registers its anchors after it attaches its set pieces.
      const patrol: THREE.Vector3[] = [];
      const patrolPoints = (): THREE.Vector3[] => {
        if (patrol.length > 0) return patrol;
        const authored = PATROL_ORDER.map((id) => level.anchor?.(id)?.pos ?? null).filter((p): p is THREE.Vector3 => p !== null);
        if (authored.length >= 2) patrol.push(...authored.map((p) => p.clone()));
        else {
          for (const w of conservatoryDomeWaypoints()) {
            if (w.ring === 'forest' || w.ring === 'clearing') patrol.push(new THREE.Vector3(w.pos[0] + DOME_CENTER[0], w.pos[1] + DOME_CENTER[1], w.pos[2] + DOME_CENTER[2]));
          }
        }
        return patrol;
      };
      // Giles's cover spots, read on first use the same way.
      const covers: P3[] = [];
      const readCovers = (): void => {
        if (covers.length > 0) return;
        for (let n = 1; n <= MAX_COVER; n++) {
          const a = level.anchor?.(COVER_ANCHOR(n));
          if (a) covers.push({ x: a.pos.x, y: a.pos.y, z: a.pos.z });
        }
      };
      const nav = (): Navigator | null => level.navGraph?.() ?? null;

      const unsubs: Array<() => void> = [];
      let state: ConservatoryState = 'breather';
      let disposed = false;

      // The sanctuary (-1: not begun), Giles at his bench, how long he has waited there, the call to talk, the talk's end.
      let sanctuaryClock = -1;
      let gilesAtBench = false;
      let benchWait = 0;
      let benchCalled = false;
      let talkedClock = -1;
      // The climb
      let climbClock = 0;
      let climbCursor = 0;

      // Walk-past
      let walkPhase: WalkPhase = 'emerge';
      let walkClock = 0;
      let phaseClock = 0;
      let walkRoute: THREE.Vector3[] = [];
      let walkCursor = 0;
      let lurePoint: THREE.Vector3 | null = null;
      /** Metres walked since the static: `gone` waits for the walk past to have happened (bug: it once came at once). */
      let pastWalked = 0;
      let pastPlanned = 0;
      /** The shot holds the view on the Stalker (from its pause to `gone`). */
      let framing = false;
      const lastPlayer = new THREE.Vector3(4, 30.8, -36);
      let havePlayer = false;

      // Encounter timers & flags
      let mistRemaining = 0;
      let pressurizing = false;
      let pressurizeTimer = 0;
      let pressurized = false;
      let tankLureTimer = 0;

      // Stalker patrol & acoustic alert state
      let stalker: Stalker | null = null;
      let stalkerLoading = false;
      const stalkerPos = new THREE.Vector3(stealthStart.x, stealthStart.y, stealthStart.z);
      let stalkerYaw = 0;
      let patrolCursor = 0;
      let alertTarget: THREE.Vector3 | null = null;
      let alertTimer = 0;
      let strideTimer = 0;
      let stridePhase = 0;
      let caughtEmitted = false;
      let patrolWait = 0;

      // Its nav route (D11): the waypoints toward `routeGoal`, how far along, the re-plan clock, and no route (it waits).
      let route: THREE.Vector3[] = [];
      let routeCursor = 0;
      let routeGoal: THREE.Vector3 | null = null;
      let replanClock = 0;
      let routeBlocked = false;

      // Giles in `shadow` mode (D10), and his whispers.
      let actors: SetPieceActors | null = null;
      let shadowOn = false;
      const planner = new ShadowPlanner(covers);
      const whispers = new Whispers();
      /** What the whisper rules saw last: a queued hint asks it again when it would start (and is dropped if stale). */
      let whisperSeen: WhisperInput | null = null;
      let lastStepSurface: Surface | null = null;
      const shadowEnv: ShadowEnv = {
        pathLength: (a, b) => {
          const n = nav();
          if (!n) return Math.hypot(b.x - a.x, b.z - a.z);
          const p = n.findPath(a, b, { radius: 0.25 });
          return p ? routeLength(a, p) : null;
        },
        // A trunk (any solid) across the line at chest height, Giles crouched behind it and the Stalker standing.
        blocked: (a, b) => (level.colliders ? segmentHit(level.colliders, a.x, a.y + 1.0, a.z, b.x, b.y + 1.2, b.z) !== null : false),
      };

      // ---------------------------------------------------------------- the lift doors (D8)
      let doors: { group: THREE.Object3D; left: THREE.Object3D | null; right: THREE.Object3D | null; restL: number; restR: number } | null | undefined;
      let doorCollider: { enabled: boolean } | null | undefined;
      let doorOpen = 0;
      let doorTarget = 0;
      let doorRate = 0;
      let doorsWarned = false;
      const findDoors = (): void => {
        if (doors !== undefined) return;
        const group = level.roomGroup(TOWER_ROOM)?.getObjectByName(LIFT_DOORS_GROUP) ?? room.parent?.getObjectByName(LIFT_DOORS_GROUP) ?? null;
        if (!group) {
          doors = null;
        } else {
          const left = group.getObjectByName(`lift01_rear_door_l`) ?? null;
          const right = group.getObjectByName(`lift01_rear_door_r`) ?? null;
          doors = { group, left, right, restL: left?.position.x ?? 0, restR: right?.position.x ?? 0 };
        }
        // The doors' collider has no handle of its own: find the box the tower put in the doorway.
        const found: Aabb[] = [];
        level.colliders?.query(LIFT_DOOR_BOX.minX, LIFT_DOOR_BOX.minZ, LIFT_DOOR_BOX.maxX, LIFT_DOOR_BOX.maxZ, found);
        const box = found.find(
          (b) =>
            'enabled' in b &&
            b.min[1] >= LIFT_DOOR_BOX.minY - 0.05 &&
            b.max[1] <= LIFT_DOOR_BOX.maxY + 0.05 &&
            b.min[0] >= LIFT_DOOR_BOX.minX - 0.05 &&
            b.max[0] <= LIFT_DOOR_BOX.maxX + 0.05 &&
            b.min[2] >= LIFT_DOOR_BOX.minZ - 0.05 &&
            b.max[2] <= LIFT_DOOR_BOX.maxZ + 0.05,
        ) as unknown as { enabled: boolean } | undefined;
        doorCollider = box ?? null;
        if ((!doors || !doorCollider) && !doorsWarned) {
          doorsWarned = true;
          console.warn(`[conservatory] LIFT 01 rear doors: ${doors ? '' : `no "${LIFT_DOORS_GROUP}" group`}${!doors && !doorCollider ? ', ' : ''}${doorCollider ? '' : 'no doorway collider'}; the pry-open plays without them`);
        }
      };
      const applyDoors = (): void => {
        if (!doors) return;
        // A forced door: it jerks, sticks, then gives (a stepped ease on the 0..1 opening).
        const k = doorOpen;
        const eased = k < 0.35 ? k * 0.45 : k < 0.5 ? 0.1575 : 0.1575 + ((k - 0.5) / 0.5) ** 0.7 * 0.8425;
        if (doors.left) doors.left.position.x = doors.restL - LIFT_DOOR_PRY * eased;
        if (doors.right) doors.right.position.x = doors.restR + LIFT_DOOR_PRY * eased;
      };
      const setDoors = (open: boolean, seconds: number): void => {
        findDoors();
        doorTarget = open ? 1 : 0;
        if (doorCollider) doorCollider.enabled = !open;
        if (seconds <= 0) {
          doorOpen = doorTarget;
          doorRate = 0;
          applyDoors();
        } else {
          doorRate = 1 / seconds;
        }
        level.events.emit('conservatory:lift_doors', { open, ...(seconds <= 0 ? { instant: true } : {}) });
      };

      const emitSound = (sound: SoundName, where?: P3 | 'radio', gain = 0.85, rate = 1, refDistance?: number): void => {
        const place = where === 'radio' ? { from: 'radio' as const } : where ? { at: where } : {};
        level.events.emit('conservatory:sound', { sound, ...place, gain, rate, reverb: 0.65, ...(refDistance !== undefined ? { refDistance } : {}) });
      };

      const enterState = (next: ConservatoryState, silent = false): void => {
        state = next;
        level.events.emit('conservatory:state', { state, silent });
      };

      const showStalker = (): boolean => state === 'reveal_cutscene' || state === 'stealth' || state === 'tank_blast';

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
          stalker.root.visible = showStalker();
          stalker.rig.setPose('standing_prowl');
          stalker.rig.resetSprings();
          room.add(stalker.root);
        });
      };

      /** Drop the nav route: the next `travel` plans afresh. */
      const clearRoute = (): void => {
        route = [];
        routeCursor = 0;
        routeGoal = null;
        replanClock = 0;
        routeBlocked = false;
      };

      const placeStalker = (p: P3, visible: boolean): void => {
        stalkerPos.set(p.x, p.y, p.z);
        clearRoute();
        if (stalker) {
          stalker.root.position.copy(stalkerPos);
          stalker.root.visible = visible;
        }
      };

      /** Send the Stalker to `target`. It roars as it turns, unless it was already hunting (`roar: false`). */
      const alertStalkerTo = (target: P3, duration = 6.0, roar = true): void => {
        alertTarget = new THREE.Vector3(target.x, target.y, target.z);
        alertTimer = duration;
        if (roar) {
          // A new hunt plans at once; a trail it is already on re-plans on its own clock.
          replanClock = 0;
          emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 0.8, 1.05);
        }
      };

      // ---------------------------------------------------------------- Giles's shadow mode (D10)

      /** Stealth starts: Giles splits off (the session holds him crouched) and says so. */
      const enterShadow = (): void => {
        if (shadowOn) return;
        shadowOn = true;
        readCovers();
        planner.reset();
        whispers.reset();
        level.events.emit('conservatory:shadow', { active: true });
        level.events.emit('conservatory:bark', { id: WHISPER_LINES.split });
        whispers.said();
      };

      const leaveShadow = (): void => {
        if (!shadowOn) return;
        shadowOn = false;
        planner.reset();
        level.events.emit('conservatory:shadow', { active: false });
      };

      /** Keep Giles in the band (a new spot when he or his spot leaves it), and whisper what the rules call for. */
      const updateShadow = (dt: number, playerFeet: Readonly<P3> | undefined): void => {
        if (!shadowOn) return;
        const feet = actors?.feet('giles') ?? null;
        if (feet) {
          // Not in the dome at all (a jump or a restore left him where the level built him): plan from where the player
          // stands and put him on his first spot at once.
          const away = Math.hypot(feet.x - DOME_CENTER[0], feet.z - DOME_CENTER[2]) > SHADOW_AWAY.radius || Math.abs(feet.y - DOME_CENTER[1]) > SHADOW_AWAY.height;
          const giles = away ? (havePlayer ? lastPlayer : domeWorld([0, -1.2, 0])) : feet;
          const to = planner.update(dt, giles, stalkerPos, shadowEnv);
          if (to) level.events.emit('conservatory:shadow_move', { to: { ...to }, watch: { x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, ...(away ? { instant: true } : {}) });
        }
        if (state !== 'stealth') return;
        const player = playerFeet ? { x: playerFeet.x, y: playerFeet.y, z: playerFeet.z } : null;
        const onWalkway = player !== null && player.y > WALKWAY_ABOVE && lastStepSurface !== null && LOUD_SURFACES.has(lastStepSurface);
        const seen: WhisperInput = { stalker: { x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, stalkerYaw, player, playerOnWalkway: onWalkway, mistRemaining, hunting: alertTarget !== null };
        whisperSeen = seen;
        const rule = whispers.update(dt, seen);
        // A hint that has to wait behind another line is said only if what it warns of still holds then (bug 10).
        if (rule) level.events.emit('conservatory:bark', { id: WHISPER_LINES[rule], valid: () => state === 'stealth' && whisperSeen !== null && Whispers.holds(rule, whisperSeen) });
      };

      /**
       * The mist sprinklers start (D6, D7): `seconds` of masking, the Stalker loses its trail, and the dome whites out.
       * The one entry for anything that starts a burst.
       */
      const startMist = (seconds = MIST_DURATION): void => {
        mistRemaining = seconds;
        alertTarget = null; // Loud white-noise mist drowns out acoustic tracking
        level.events.emit('conservatory:mist_state', { active: true, remaining: mistRemaining });
        rampMistFog(level, ROOM, true);
      };

      /** The mist stops: masking ends at once and the dome clears over `MIST_FOG.rampOut`, or at once with `instant`. */
      const endMist = (instant = false): void => {
        mistRemaining = 0;
        level.events.emit('conservatory:mist_state', { active: false, remaining: 0 });
        rampMistFog(level, ROOM, false, instant);
      };

      const detonateTank = (instant = false): void => {
        pressurized = true;
        pressurizing = false;
        endMist(instant);
        level.events.emit('conservatory:tank_blast', { instant });
        level.events.emit('fire:ignite', { id: 'cons_tank_fire', delay: 0, grow: instant ? 0 : 0.4 });
        level.events.emit('door:unlock', { id: 'D_C01_B01' });
        if (stalker) stalker.root.visible = false;
        leaveShadow();
        enterState('cleared', instant);
        if (!instant) {
          emitSound('conservatoryTankExplosion', TANK_WORLD, 1.0);
          emitSound('stalkerCatchRoar', TANK_WORLD, 0.95, 0.88);
          level.events.emit('conservatory:bark', { id: 'cons_giles_04' });
          level.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
        }
      };

      // ---------------------------------------------------------------- breather -> climb -> walk-past

      /** Okafor is in the dome: the calm music, and Giles leads him to his bench (the sequence `conservatory_sanctuary`). */
      const startSanctuary = (): void => {
        if (state !== 'breather') return;
        // A player who ran past the entry trigger still gets the breather's music.
        level.events.emit('conservatory:calm_music', { on: true });
        if (sanctuaryClock >= 0) return;
        sanctuaryClock = 0;
        level.events.emit('conservatory:sanctuary', { beat: 'walk' });
      };

      const nearBench = (): boolean => {
        if (!havePlayer) return false;
        const b = routePoint('cons_bench_player');
        return Math.hypot(lastPlayer.x - b.x, lastPlayer.z - b.z) <= SANCTUARY.near && Math.abs(lastPlayer.y - b.y) < 1.0;
      };

      /** The breather's clock: call the bench talk once Okafor has joined Giles, and climb once it is over. */
      const updateSanctuary = (dt: number): void => {
        sanctuaryClock += dt;
        if (gilesAtBench && !benchCalled) {
          benchWait += dt;
          if (nearBench() || benchWait >= SANCTUARY.waitPlayer) {
            benchCalled = true;
            level.events.emit('conservatory:sanctuary', { beat: 'bench' });
          }
        }
        if (talkedClock >= 0) {
          talkedClock += dt;
          if (talkedClock >= SANCTUARY.climbAfterTalk) startClimb();
        } else if (sanctuaryClock >= SANCTUARY.fallback) {
          startClimb();
        }
      };

      const startClimb = (): void => {
        sanctuaryClock = -1;
        talkedClock = -1;
        climbClock = 0;
        climbCursor = 0;
        placeStalker(SHAFT_TOP, false);
        enterState('lift_climb');
        ensureStalkerLoaded();
      };

      const playClimbCue = (cue: LiftClimbCue): void => {
        switch (cue.kind) {
          case 'deck': {
            if (cue.deck === 1) level.events.emit('conservatory:calm_music', { on: false });
            level.events.emit('conservatory:lift_deck', { deck: cue.deck });
            const y = (cue.deck - 1) * SHAFT.deckHeight + SHAFT.bangAbove;
            // Louder as it nears: the far decks carry on a long full-gain distance, the top ones are right there.
            emitSound('conservatoryShaftBang', { x: SHAFT.x, y, z: SHAFT.z }, 0.6 + 0.05 * cue.deck, 0.96 + 0.01 * cue.deck, 14);
            return;
          }
          case 'cable': {
            const y = (cue.deck - 1) * SHAFT.deckHeight + SHAFT.bangAbove + 2;
            emitSound('conservatoryCableTwang', { x: SHAFT.x, y, z: SHAFT.z }, 0.45 + 0.03 * cue.deck, 1, 12);
            return;
          }
          case 'line':
            level.events.emit('conservatory:bark', { id: cue.line });
            return;
          case 'static':
            emitSound('conservatoryRadioStatic', 'radio', 0.8);
            return;
          case 'pry':
            emitSound('conservatoryLiftPry', { x: SHAFT_TOP.x, y: SHAFT_TOP.y + 1.2, z: SHAFT_TOP.z - 1.0 }, 1.0, 1, 8);
            setDoors(true, (opts.climb ?? LIFT_CLIMB).pryOpen);
            return;
          case 'open':
            startWalkpast();
            return;
        }
      };

      const inLobby = (p: P3): boolean => p.x > LOBBY_BOX.minX && p.x < LOBBY_BOX.maxX && p.z > LOBBY_BOX.minZ && p.z < LOBBY_BOX.maxZ;
      const inLobbyOrRamp = (p: P3): boolean =>
        inLobby(p) || (p.x > LOBBY_RAMP_BOX.minX && p.x < LOBBY_RAMP_BOX.maxX && p.z > LOBBY_RAMP_BOX.minZ && p.z < LOBBY_RAMP_BOX.maxZ);

      /**
       * The walk-past's points as the Stalker walks them (D9 with D11): legs through the lift lobby and down its ramp as
       * authored, the rest round the trees by the nav route, cut short where there is none. A handle without nav (tests)
       * walks them straight.
       */
      const walkThrough = (from: P3, pts: readonly THREE.Vector3[]): THREE.Vector3[] => {
        const n = nav();
        if (!n) return [...pts];
        return routeThrough(n, from, pts, (a, b) => inLobbyOrRamp(a) && inLobbyOrRamp(b)).map((p) => new THREE.Vector3(p.x, p.y, p.z));
      };

      /**
       * Where it pauses: at `cons_walkpast_pause` on the lobby path when Okafor is at the bench (the shot the sequence
       * frames), else on its way toward wherever he stands (`walkpastRoute`).
       */
      const emergeRoute = (): THREE.Vector3[] => {
        const lobby = [routePoint('lift_lobby_doors'), routePoint('lift_lobby_mid'), routePoint('lift_lobby_exit'), routePoint('lift_lobby_ramp_foot')];
        const bench = routePoint('cons_bench_player');
        const pause = at(WALKPAST_PAUSE_ANCHOR, WALKPAST_PAUSE_FALLBACK);
        const foot = lobby[3]!;
        if (havePlayer && Math.hypot(lastPlayer.x - bench.x, lastPlayer.z - bench.z) <= WALKPAST.benchNear && Math.hypot(lastPlayer.x - pause.x, lastPlayer.z - pause.z) >= WALKPAST.pauseMin) {
          return [...lobby, { x: pause.x, y: foot.y, z: pause.z }].map((p) => new THREE.Vector3(p.x, p.y, p.z));
        }
        return walkpastRoute(lobby, havePlayer ? lastPlayer : null);
      };

      /** The doors have given: out it comes, toward the player (D9). */
      const startWalkpast = (): void => {
        walkPhase = 'emerge';
        walkClock = 0;
        phaseClock = 0;
        walkCursor = 0;
        lurePoint = null;
        pastWalked = 0;
        walkRoute = walkThrough(SHAFT_TOP, emergeRoute());
        placeStalker(SHAFT_TOP, true);
        enterState('reveal_cutscene');
        ensureStalkerLoaded();
        if (stalker) stalker.root.visible = true;
        level.events.emit('conservatory:cutscene', { active: true });
        level.events.emit('conservatory:walkpast_beat', { beat: 'start' });
      };

      /** The static sounded at `p`: the Stalker snaps toward it and stalks past, wide of Okafor. */
      const lureTo = (p: P3): void => {
        if (state !== 'reveal_cutscene' || (walkPhase !== 'pause' && walkPhase !== 'lure')) return;
        lurePoint = new THREE.Vector3(p.x, p.y, p.z);
        stalkerYaw = Math.atan2(lurePoint.x - stalkerPos.x, lurePoint.z - stalkerPos.z);
        if (stalker) stalker.root.rotation.y = stalkerYaw;
        const dir = new THREE.Vector3(lurePoint.x - stalkerPos.x, 0, lurePoint.z - stalkerPos.z);
        const len = dir.length() || 1;
        dir.multiplyScalar(1 / len);
        // Past the player on the side away from him, then on beyond the radio's spot.
        const side = new THREE.Vector3(-dir.z, 0, dir.x);
        const toPlayer = new THREE.Vector3(lastPlayer.x - stalkerPos.x, 0, lastPlayer.z - stalkerPos.z);
        if (side.dot(toPlayer) > 0) side.multiplyScalar(-1);
        // It stays on the ground it paused on (the forest floor, or the walkway beside a player up there).
        const floorY = stalkerPos.y;
        const mid = new THREE.Vector3(stalkerPos.x + dir.x * (len * 0.5) + side.x * 1.8, floorY, stalkerPos.z + dir.z * (len * 0.5) + side.z * 1.8);
        const beyond = new THREE.Vector3(lurePoint.x + dir.x * WALKPAST.beyond + side.x * 1.6, floorY, lurePoint.z + dir.z * WALKPAST.beyond + side.z * 1.6);
        walkRoute = [mid, beyond];
        // Still inside the lift lobby (the player met it there): the only way on is back out through the arch, wide of
        // him, then down into the forest.
        if (inLobby(stalkerPos)) {
          const exit = routePoint('lift_lobby_exit');
          const foot = routePoint('lift_lobby_ramp_foot');
          const aside = lastPlayer.x > exit.x ? -1.4 : 1.4;
          const near = new THREE.Vector3().lerpVectors(stalkerPos, lurePoint, 0.5);
          near.set(THREE.MathUtils.clamp(near.x, LOBBY_BOX.minX + 0.6, LOBBY_BOX.maxX - 0.6), stalkerPos.y, THREE.MathUtils.clamp(near.z, LOBBY_BOX.minZ + 0.8, LOBBY_BOX.maxZ - 0.8));
          walkRoute = [near, new THREE.Vector3(exit.x + aside, exit.y, exit.z), new THREE.Vector3(foot.x + aside, foot.y, foot.z), new THREE.Vector3(foot.x + aside, foot.y, foot.z - WALKPAST.beyond)];
        }
        const planned = walkThrough(stalkerPos, walkRoute);
        // No way round by the nav route (it was cut short): walk the points as they are rather than hand off at once.
        walkRoute = routeLength(stalkerPos, planned) >= WALKPAST.minPastDistance ? planned : walkRoute;
        walkCursor = 0;
        walkPhase = 'past';
        phaseClock = 0;
        pastWalked = 0;
        pastPlanned = routeLength(stalkerPos, walkRoute);
      };

      /** Keep the walk-past's shot on the Stalker where it stands now. */
      const frameStalker = (ease: number): void => {
        framing = true;
        level.events.emit('conservatory:walkpast_frame', { active: true, target: { x: stalkerPos.x, y: stalkerPos.y + WALKPAST.frameHeight, z: stalkerPos.z }, ease });
      };

      const endFrame = (): void => {
        if (!framing) return;
        framing = false;
        level.events.emit('conservatory:walkpast_frame', { active: false });
      };

      const endWalkpast = (): void => {
        endFrame();
        level.events.emit('conservatory:cutscene', { active: false });
        level.events.emit('conservatory:walkpast_beat', { beat: 'done' });
        level.events.emit('conservatory:bark', { id: 'cons_giles_02' });
        alertTarget = null;
        startPatrol();
        enterState('stealth');
        enterShadow();
      };

      /** The patrol picks up at the point nearest where the Stalker stands (on from it when it is already there). */
      const startPatrol = (): void => {
        let best = 0;
        let bestD = Infinity;
        patrolPoints().forEach((p, i) => {
          const d = Math.hypot(p.x - stalkerPos.x, p.z - stalkerPos.z);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        patrolCursor = bestD < 1 ? best + 1 : best;
        patrolWait = 0;
        clearRoute();
      };

      // ---------------------------------------------------------------- reset & restore

      const reset = (): void => {
        state = 'breather';
        sanctuaryClock = -1;
        gilesAtBench = false;
        benchWait = 0;
        benchCalled = false;
        talkedClock = -1;
        climbClock = 0;
        climbCursor = 0;
        endFrame();
        walkPhase = 'emerge';
        walkRoute = [];
        lurePoint = null;
        pastWalked = 0;
        pastPlanned = 0;
        whisperSeen = null;
        mistRemaining = 0;
        pressurizing = false;
        pressurizeTimer = 0;
        pressurized = false;
        tankLureTimer = 0;
        patrolCursor = 0;
        patrolWait = 0;
        alertTarget = null;
        alertTimer = 0;
        caughtEmitted = false;
        lastStepSurface = null;
        leaveShadow();
        placeStalker(stealthStart, false);
        setDoors(false, 0);
        level.events.emit('conservatory:lift_deck', { deck: 0 });
        level.events.emit('conservatory:calm_music', { on: false });
        level.events.emit('conservatory:cutscene', { active: false });
        endMist(true);
      };

      const restore = (p: ConservatoryRestorePayload): void => {
        reset();
        if (p.pressurized) {
          pressurized = true;
          level.events.emit('conservatory:pressurized', {});
        }
        // From the walk-past on, the Stalker has come through: the doors stand forced and the indicator shows Deck 9.
        if (p.state !== 'breather' && p.state !== 'lift_climb') {
          setDoors(true, 0);
          level.events.emit('conservatory:lift_deck', { deck: 9 });
        }
        if (p.state === 'cleared') {
          detonateTank(true);
        } else if (p.state === 'stealth' || p.state === 'reveal_cutscene' || p.state === 'tank_blast') {
          // A walk-past or blast cannot be resumed halfway: both come back as the stealth they lead into or out of.
          enterState('stealth', true);
          startPatrol();
          ensureStalkerLoaded();
          if (stalker) stalker.root.visible = true;
          enterShadow();
        } else if (p.state === 'lift_climb') {
          startClimb();
        } else {
          enterState(p.state, true);
        }
      };

      unsubs.push(
        level.events.on('conservatory:entered', () => startSanctuary()),
        level.events.on('conservatory:clearing_reached', () => startSanctuary()),
        level.events.on('conservatory:sanctuary', ({ beat }) => {
          if (state !== 'breather' || sanctuaryClock < 0) return;
          if (beat === 'giles_at_bench') gilesAtBench = true;
          else if (beat === 'talked' && talkedClock < 0) talkedClock = 0;
        }),
        level.events.on('conservatory:radio_heard', (p) => lureTo(p)),
        level.events.on('conservatory:mist_toggle', () => {
          if (state !== 'stealth' || mistRemaining > 0) return;
          startMist();
          // The console's feed solenoid lets go beside the player, then the irrigation valve that feeds the sprinklers opens
          // with a squeak and a hiss: the dome's own sounds (the borrowed security-arch chime is gone, bug 11).
          emitSound('conservatoryValveHiss', CONSOLE_WORLD, 0.5, 1.25);
          emitSound('conservatoryValveHiss', VALVE_WORLD, 0.75);
        }),
        // Footsteps carry by floor and gait (D6): the walkway is loud, the soil quiet, the mist masks all but a close sprint.
        // Only the player's steps: Giles's (and anyone else's) never reach it (D10).
        level.events.on('player:footstep', (step) => {
          lastStepSurface = step.surface;
          if (state !== 'stealth' || caughtEmitted) return;
          if (!hearsFootstep(step, stalkerPos, mistRemaining > 0)) return;
          alertStalkerTo({ x: step.x, y: step.y, z: step.z }, FOOTSTEP_ALERT_SECONDS, alertTarget === null);
        }),
        level.events.on('conservatory:pressurize', () => {
          if (state !== 'stealth' || pressurized || pressurizing) return;
          pressurizing = true;
          pressurizeTimer = PRESSURIZE_DURATION;
          emitSound('conservatoryBulkheadPressurize', CONSOLE_WORLD, 0.85);
          // Operating noisy machinery during a quiet window immediately draws the blind Stalker!
          if (mistRemaining <= 0) {
            alertStalkerTo(consoleFront, 7.5);
          }
        }),
        level.events.on('conservatory:ignite_tank', () => {
          if (state !== 'stealth' || !pressurized) return;
          tankLureTimer = TANK_LURE_DURATION;
          enterState('tank_blast');
          emitSound('conservatoryO2Purge', TANK_WORLD, 0.95);
          alertStalkerTo(tankFront, 5.0);
          // "Purging the tank now" is only worth saying before it blows: queued behind Giles, it is dropped after the blast.
          level.events.emit('conservatory:bark', { id: 'cons_okafor_02', valid: () => state === 'tank_blast' });
        }),
        level.events.on('conservatory:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

      const moveStalkerToward = (target: THREE.Vector3, speed: number, dt: number): number => {
        const dx = target.x - stalkerPos.x;
        const dz = target.z - stalkerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          const step = Math.min(dist, speed * dt);
          stalkerPos.x += (dx / dist) * step;
          stalkerPos.z += (dz / dist) * step;
          // Down a ramp or up onto the walkway: its feet stay on the floor under it, or (no colliders) the height follows
          // the ground covered.
          const floor = level.colliders ? stalkerFloor(level.colliders, stalkerPos.x, stalkerPos.z, Math.max(stalkerPos.y, target.y)) : null;
          stalkerPos.y = floor ?? stalkerPos.y + (target.y - stalkerPos.y) * (step / dist);
          stalkerYaw = Math.atan2(dx, dz);
        }
        strideTimer -= dt;
        if (strideTimer <= 0) {
          strideTimer = speed > 4.0 ? 0.24 : 0.48;
          stridePhase++;
        }
        if (stalker) {
          stalker.root.visible = true;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.y = stalkerYaw;
          stalker.rig.setPose(speed > 4.0 ? (stridePhase % 2 === 0 ? 'charge_pump_l' : 'charge_pump_r') : 'standing_prowl');
          stalker.rig.update(dt);
        }
        return dist;
      };

      /** Stand where it is, working the air (no route, D11). */
      const holdStill = (dt: number): void => {
        if (!stalker) return;
        stalker.root.position.copy(stalkerPos);
        stalker.rig.setPose('standing_prowl');
        stalker.rig.update(dt);
      };

      /**
       * Walk toward `goal` along the nav route (D11), re-planning when the goal moves on (at most every
       * `STALKER_NAV.replan` s). Returns the distance left along the route, 0 once its end is reached, or -1 while it has
       * no route and waits where it stands. A handle without nav (tests) walks straight.
       */
      const travel = (goal: P3, speed: number, dt: number): number => {
        const n = nav();
        if (!n) return moveStalkerToward(goal instanceof THREE.Vector3 ? goal : new THREE.Vector3(goal.x, goal.y, goal.z), speed, dt);
        replanClock -= dt;
        const moved = !routeGoal || Math.hypot(routeGoal.x - goal.x, routeGoal.z - goal.z) > STALKER_NAV.retarget;
        if (moved && (!routeGoal || replanClock <= 0)) {
          replanClock = STALKER_NAV.replan;
          routeGoal = new THREE.Vector3(goal.x, goal.y, goal.z);
          const r = planStalkerRoute(n, stalkerPos, goal);
          route = r ? r.map((p) => new THREE.Vector3(p.x, p.y, p.z)) : [];
          routeCursor = 0;
          routeBlocked = r === null;
        }
        if (routeBlocked) {
          holdStill(dt);
          return -1;
        }
        let next = route[routeCursor];
        while (next && Math.hypot(next.x - stalkerPos.x, next.z - stalkerPos.z) < 0.1) next = route[++routeCursor];
        if (!next) {
          holdStill(dt);
          return 0;
        }
        moveStalkerToward(next, speed, dt);
        let left = Math.hypot(next.x - stalkerPos.x, next.z - stalkerPos.z);
        for (let i = routeCursor + 1; i < route.length; i++) left += Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.z - route[i - 1]!.z);
        return left;
      };

      /** Walk the current route; true once its last point is reached. */
      const followRoute = (speed: number, dt: number): boolean => {
        const next = walkRoute[walkCursor];
        if (!next) return true;
        if (moveStalkerToward(next, speed, dt) < 0.1) walkCursor++;
        return walkCursor >= walkRoute.length;
      };

      const updateWalkpast = (dt: number): void => {
        walkClock += dt;
        phaseClock += dt;
        if (walkClock > WALKPAST.limit && walkPhase !== 'settle') {
          walkPhase = 'settle';
          phaseClock = 0;
          endFrame();
        }
        if (walkPhase === 'pause' || walkPhase === 'lure') frameStalker(WALKPAST.framePauseEase);
        switch (walkPhase) {
          case 'emerge':
            if (followRoute(WALKPAST.stalkSpeed, dt)) {
              walkPhase = 'pause';
              phaseClock = 0;
              level.events.emit('conservatory:walkpast_beat', { beat: 'pause' });
            }
            return;
          case 'pause':
            // It stands in full light, close enough to touch, head working the air.
            if (stalker) {
              stalker.root.rotation.y = stalkerYaw + Math.sin(phaseClock * 2.2) * 0.25;
              stalker.rig.update(dt);
            }
            if (phaseClock >= WALKPAST.pauseHold) {
              walkPhase = 'lure';
              phaseClock = 0;
              level.events.emit('conservatory:walkpast_beat', { beat: 'lure' });
            }
            return;
          case 'lure':
            if (stalker) stalker.rig.update(dt);
            // No sequence played the static: the piece sounds it from Giles's radio and lures past the bench.
            if (phaseClock >= WALKPAST.lureFallback) {
              emitSound('conservatoryRadioStatic', 'radio', 0.85);
              lureTo(routePoint('cons_bench'));
            }
            return;
          case 'past': {
            const was = { x: stalkerPos.x, z: stalkerPos.z };
            const done = followRoute(WALKPAST.pastSpeed, dt);
            pastWalked += Math.hypot(stalkerPos.x - was.x, stalkerPos.z - was.z);
            frameStalker(WALKPAST.framePastEase);
            if (done && stalker) stalker.rig.update(dt);
            // `gone` only once it has walked past: far enough, for long enough, and to the end of its way.
            if (done && pastWalked >= Math.min(WALKPAST.minPastDistance, pastPlanned * 0.9) && phaseClock >= WALKPAST.minPastSeconds) {
              walkPhase = 'settle';
              phaseClock = 0;
              endFrame(); // the sequence turns the view to Giles on `gone`
              level.events.emit('conservatory:walkpast_beat', { beat: 'gone' });
            }
            return;
          }
          case 'settle':
            if (stalker) stalker.rig.update(dt);
            if (phaseClock >= WALKPAST.settle) endWalkpast();
            return;
        }
      };

      const instance: SetPieceInstance = {
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          if (playerFeet) {
            lastPlayer.set(playerFeet.x, playerFeet.y, playerFeet.z);
            havePlayer = true;
          }

          // The lift doors part as they are forced.
          if (doorRate > 0 && doorOpen !== doorTarget) {
            doorOpen = doorTarget > doorOpen ? Math.min(doorTarget, doorOpen + doorRate * dt) : Math.max(doorTarget, doorOpen - doorRate * dt);
            applyDoors();
          }

          // 0. The sanctuary and the bench talk, then the climb (D8).
          if (state === 'breather' && sanctuaryClock >= 0) {
            updateSanctuary(dt);
            return;
          }
          if (state === 'lift_climb') {
            climbClock += dt;
            while (climbCursor < climbCues.length && climbCues[climbCursor]!.at <= climbClock && state === 'lift_climb') {
              playClimbCue(climbCues[climbCursor]!);
              climbCursor++;
            }
            return;
          }

          // 1. The walk-past (D9)
          if (state === 'reveal_cutscene') {
            updateWalkpast(dt);
            return;
          }

          // 2. Active mist sprinkler countdown & bulkhead pressurization progress
          if (mistRemaining > 0) {
            mistRemaining = Math.max(0, mistRemaining - dt);
            if (mistRemaining === 0) endMist();
          }
          if (pressurizing) {
            pressurizeTimer -= dt;
            if (pressurizeTimer <= 0) {
              pressurizing = false;
              pressurized = true;
              level.events.emit('conservatory:pressurized', {});
              level.events.emit('conservatory:bark', { id: 'cons_giles_03' });
            }
          }

          // Giles keeps his distance and whispers (D10).
          updateShadow(dt, playerFeet);

          // 3. Acoustic bright-light blind-Stalker stealth loop
          if (state === 'stealth') {
            if (playerFeet) {
              // Hearing runs on `player:footstep` (above); here only contact, and only with the player, never Giles (D10).
              const distToPlayer = Math.hypot(playerFeet.x - stalkerPos.x, playerFeet.z - stalkerPos.z);
              // One-hit kill on contact during stealth
              if (distToPlayer <= CATCH_RADIUS && !caughtEmitted) {
                caughtEmitted = true;
                emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 1.0);
                level.events.emit('conservatory:caught', {});
                return;
              }
            }

            if (alertTarget) {
              alertTimer -= dt;
              const rem = travel(alertTarget, 5.2, dt);
              if ((rem >= 0 && rem < 0.6) || alertTimer <= 0) {
                alertTarget = null;
                clearRoute();
              }
            } else if (patrolPoints().length > 0) {
              const wp = patrol[patrolCursor % patrol.length]!;
              const rem = travel(wp, 2.2, dt);
              // Reached, or no route there for a while: on to the next point.
              patrolWait = rem < 0 ? patrolWait + dt : 0;
              if ((rem >= 0 && rem < 0.7) || patrolWait >= STALKER_NAV.patrolWait) {
                patrolCursor++;
                patrolWait = 0;
                clearRoute();
              }
            }
            return;
          }

          // 4. O2 tank purge lure & detonation climax
          if (state === 'tank_blast') {
            tankLureTimer -= dt;
            travel(tankFront, 5.6, dt);
            if (tankLureTimer <= 0) {
              detonateTank(false);
            }
          }
        },
        reset,
        setActors(a) {
          actors = a;
        },
        dispose() {
          if (disposed) return;
          disposed = true;
          for (const off of unsubs) off();
          unsubs.length = 0;
          stalker?.dispose();
          stalker = null;
        },
      };

      return instance;
    },
  };
}

export const conservatoryEncounter: SetPiece = createConservatoryEncounter();
