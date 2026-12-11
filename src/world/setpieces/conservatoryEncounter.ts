import * as THREE from 'three';
import type { Navigator, P3 } from '../../ai/nav.ts';
import type { Surface } from '../../actors/player.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { STALKER_ALERT_SOUND, STALKER_STEP_GAIN, stalkerCueSound, stalkerTouchdownSound } from '../../audio/stalkerAudio.ts';
import { STALKER_RAGDOLL, stalkerFall } from '../../actors/creature/stalkerRagdoll.ts';
import { flashingState } from '../../render/flashing.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import { DOME_BREAKER, DOME_CONSOLE, DOME_IRRIGATION_VALVE, DOME_O2_MANIFOLD, DOME_PADS, DOME_RADIUS, conservatoryDomeWaypoints } from '../kit/conservatory.ts';
import { ARC_SECONDS } from '../kit/conservatoryMachines.ts';
import { fireFlicker } from '../kit/fire.ts';
import { BurningBody } from './conservatory/burning.ts';
import { DomeLights } from './conservatory/domeLights.ts';
import { hearsFootstep } from './conservatory/hearing.ts';
import { Hiding, HIDING_ANCHORS } from './conservatory/hiding.ts';
import { HUNT, Hunter, type HuntVoice, type LoopPoint } from './conservatory/hunter.ts';
import { LIFT_CLIMB, liftClimbCues, type LiftClimbCue, type LiftClimbTimeline } from './conservatory/liftClimb.ts';
import { STALKER_LOOPS } from './conservatory/loops.ts';
import { StalkerMover } from './conservatory/stalkerMover.ts';
import { STALKER_NAV, planStalkerRoute, routeLength, routeThrough, stalkerFloor } from './conservatory/stalkerPath.ts';
import { StealthSteps, type DomeMachine, type StealthStep } from './conservatory/steps.ts';
import { WHISPER_LINES, Whispers, type WhisperInput } from './conservatory/whispers.ts';
import { applyCharredStalkerLook } from './relayClimax.ts';
import type { SetPiece, SetPieceActors, SetPieceInstance, SetPieceLevel, SetPieceRagdoll, SetPieceRagdolls } from './types.ts';

/**
 * Episode 3 Conservatory encounter set piece (`conservatoryEncounter`, openspec ep03-conservatory D3,
 * ep03-conservatory-overhaul D8-D9, ep03-conservatory-blackout).
 *
 * Manages Beats 4-8 inside `C01_conservatory` (dome centre [4, 32, -40]):
 * - `breather`: the sanctuary. Calm music from the entry; the sequence `conservatory_sanctuary` has Giles lead Okafor
 *   along the walkway and down the lobby path to his bench, talking on the way, and the two talk there once Okafor has
 *   joined him (`conservatory:sanctuary` beats). The climb starts after that talk (or after `SANCTUARY.fallback`).
 * - `lift_climb`: the Stalker climbs the hung `LIFT 01` shaft (`conservatory/liftClimb.ts`, D8). The lobby's deck
 *   indicator lights deck by deck with a bang and a cable twang from the shaft, Giles hails on his radio between decks 3
 *   and 5 and gets static back from it, and after Deck 9 the lift's doors in the dome wall are forced open from inside.
 * - `reveal_cutscene`: the walk-past (D9). The Stalker walks out of the lobby, down its ramp and along the lobby path to
 *   pause in full light at `cons_walkpast_pause`, a couple of metres from Okafor at the bench; the sequence
 *   `conservatory_walkpast` frames it, freezes Giles and plays a burst of static from his radio, which the Stalker snaps
 *   toward and stalks past on the side away from Okafor. The piece owns the creature's motion and timing and tells the
 *   sequence where it is through `conservatory:walkpast_beat`; `gone` waits until it has really walked past. Which side it
 *   goes by on depends on where Giles's radio is, so from the pause to `gone` the piece also says where to look
 *   (`conservatory:walkpast_frame`): the view stays on the creature whichever way it goes.
 * - `stealth`: one task at a time (`conservatory/steps.ts`, ep03-conservatory-blackout D1): cut the grow lights, open the
 *   oxygen tank's valve, throw the breaker. The machines send `conservatory:use`; `conservatory:step` says which one works
 *   now, on entry and on every restore, and the objectives run on it. The cut leaves the dome to two spotlights
 *   (`conservatory/domeLights.ts`). The blind Stalker walks a set loop and listens, warns before it charges, goes for the
 *   open valve and for the two optional machines (`conservatory/hunter.ts`), and moves on its own feet
 *   (`conservatory/stalkerMover.ts`); it hears `player:footstep` by floor and gait (`conservatory/hearing.ts`), and
 *   touching it kills. Giles hides near the player's next machine in `shadow` mode (`conservatory/hiding.ts`), whispering
 *   hints (`conservatory/whispers.ts`). The Stalker never hears or catches him.
 * - `tank_blast` -> `cleared`: the breaker, thrown with the Stalker at the open tank: arcs along the conduit, then the blast
 *   (`fire:ignite` + `conservatory:tank_blast`), the Stalker burning as it goes down, and `D_C01_B01` unlocked. The supply
 *   is gone for good: the dome stays dark but for the emergency spots and the fire. The Stalker's charred body lies there until the player has left the dome, then it is gone.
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
  /** The stealth step to resume at (`lights` when left out); `breaker` resumes at the tank with its valve shut. */
  step?: StealthStep;
  /** In the `tank` step: the player is already at the tank. */
  tankReached?: boolean;
  /** `cleared`, with the player still in the dome: the burned Stalker lies where it fell. */
  body?: boolean;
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
    /** The stealth's step (D1): on entry, on each change, and `silent` on a restore. Machines and objectives follow it. */
    'conservatory:step': { step: StealthStep; silent?: boolean };
    /** The player worked a machine. */
    'conservatory:use': { machine: DomeMachine };
    /** What a machine is doing, for its piece to show. */
    'conservatory:machine': { machine: DomeMachine; act: 'tripped' | 'thrown' | 'used' | 'shock' | 'stop' };
    /** Every machine back as built (a reset or a restore). */
    'conservatory:machines_reset': Record<string, never>;
    /** The player has come up to the tank in the `tank` step. */
    'conservatory:tank_reached': { silent?: boolean };
    /** The breaker has been thrown for good, or an optional machine used: their objectives finish on it. */
    'conservatory:done': { machine: DomeMachine };
    /** How far the Stalker hears on this difficulty, a scale of the radius (the session answers each step with it). */
    'conservatory:hearing': { scale: number };
    /** The dread music (D12): on from the stealth's start; off with `cut` at the breaker, then a low tail. */
    'conservatory:dread': { on: boolean; cut?: boolean };
    /** The hunting layer over it: in while the Stalker warns, charges or has the tank. */
    'conservatory:hunted': { on: boolean };
    /** Where the Stalker's body is, for the purr it carries; inactive once it is out of sight for good. */
    'conservatory:stalker_at': { active: false } | { active: true; at: P3 };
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
    /** The lift doors in the dome wall: forced open, or shut (`open: false`); `instant` for a restore. The dome unblocks them. */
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
    /** Giles beckons from his hiding place (the `breaker` step). */
    'conservatory:shadow_wave': { watch: P3 };
    /** Giles's `shadow` mode (D10): on at stealth start, off on `cleared`, a reset or a restore. The session holds him. */
    'conservatory:shadow': { active: boolean };
    /** In `shadow` mode: crouch-walk Giles to `to` and face `watch` (the Stalker) there; `instant` puts him there. */
    'conservatory:shadow_move': { to: P3; watch: P3; instant?: boolean };
    'door:unlock': { id: string };
    'checkpoint:reached': { id: string; label?: string };
  }
}

const ROOM = 'C01_conservatory';
/** The dome piece's origin (`C01_conservatory.json`): walkway level, the forest floor 1.2 m below. */
const DOME_CENTER: readonly [number, number, number] = [4.0, 32.0, -40.0];
const domeWorld = (p: readonly [number, number, number]): P3 => ({ x: p[0] + DOME_CENTER[0], y: p[1] + DOME_CENTER[1], z: p[2] + DOME_CENTER[2] });
/** The machinery (sound sources) in world space. */
const CONSOLE_WORLD = domeWorld(DOME_CONSOLE.pos);
const TANK_WORLD = domeWorld(DOME_O2_MANIFOLD.pos);
const VALVE_WORLD = domeWorld(DOME_IRRIGATION_VALVE.pos);
const BREAKER_WORLD = domeWorld(DOME_BREAKER.pos);
const BOX_WORLD: P3 = { x: 25.2, y: 31.6, z: -46.4 };
/** Where the Stalker goes for the tank, the irrigation valve and the electrical box: their anchors, else in front of each. */
const TANK_FRONT: P3 = { x: TANK_WORLD.x + 1.8, y: TANK_WORLD.y, z: TANK_WORLD.z };
const VALVE_FRONT: P3 = { x: VALVE_WORLD.x - 1.5, y: VALVE_WORLD.y, z: VALVE_WORLD.z };
const BOX_FRONT: P3 = { x: 23.8, y: 30.95, z: -45.6 };
/** The tank's own pad (world x, z): where the player has reached it, and the one dangerous place while the Stalker is on it. */
const TANK_PAD = ((): { minX: number; maxX: number; minZ: number; maxZ: number } => {
  const p = DOME_PADS.find((d) => d.id === 'tank')!;
  return { minX: p.minX + DOME_CENTER[0], maxX: p.maxX + DOME_CENTER[0], minZ: p.minZ + DOME_CENTER[2], maxZ: p.maxZ + DOME_CENTER[2] };
})();
const onTankPad = (p: Readonly<P3>): boolean => p.x >= TANK_PAD.minX && p.x <= TANK_PAD.maxX && p.z >= TANK_PAD.minZ && p.z <= TANK_PAD.maxZ;
/** Where a restore to a step puts the player (its checkpoint's anchor): the Stalker starts clear of it. */
const STEP_PLAYER: Readonly<Record<StealthStep, string>> = { lights: 'cons_bench_player', tank: 'cons_console', breaker: 'cons_tank' };
/** Where the burning Stalker runs to and goes down: beside the centre path, its arms on the stone, where the way out leads past it. */
const BURN_END: { anchor: string; fallback: P3 } = { anchor: 'stalker_burn_end', fallback: { x: 1.7, y: 30.8, z: -57.4 } };
/** The Stalker's own dim light in the dark dome, its colour as in the stairwell (D2); parked dark when unused. */
export const DOME_GLOW = { color: 0xa9bccc, intensity: 30, distance: 8, height: 1.35 } as const;
const PARKED: P3 = { x: 4, y: -60, z: -40 };
/** Which way a restored body lies (radians): along the path, as the run from the tank brings it there. */
const LIE_YAW = 2.2;
/** The same light while it burns, so the scene never gains one. */
const BURN_GLOW = { color: 0xff7a2a, intensity: 130, distance: 18 } as const;

/** `LIFT 01`'s doors in the dome wall (built, with their colliders, by the kit's `conservatory_dome`; D15) and its leaves. */
const LIFT_DOORS_GROUP = 'lift01_doors';
/** How far each leaf is forced aside (m). */
const LIFT_DOOR_PRY = 0.75;
/** The shaft behind the doors, where the bangs come from: x, z, and each deck's floor height (deck 1 at 0, 4 m apart). */
const SHAFT = { x: -2.4, z: -5.0, deckHeight: 4.0, bangAbove: 1.6 } as const;

/** The walk-past's route out of the lift (anchors when the level has them, else these). */
const WALKPAST_ROUTE_FALLBACK: Readonly<Record<string, P3>> = {
  lift_lobby_doors: { x: -4.0, y: 32.0, z: -8.6 },
  lift_lobby_mid: { x: -4.0, y: 32.0, z: -9.6 },
  lift_lobby_exit: { x: -4.0, y: 32.0, z: -12.4 },
  lift_lobby_ramp_foot: { x: -4.0, y: 30.8, z: -18.6 },
  cons_bench: { x: 1.94, y: 30.8, z: -35.46 },
  cons_bench_player: { x: 1.06, y: 30.8, z: -35.66 },
};
/** `C00_lift_lobby`, the head of the lift's shaft (world x -6..-2, z -10..-6), with the doors' threshold in the dome wall. */
const LOBBY_BOX = { minX: -6, maxX: -2, minZ: -11.6, maxZ: -6.0 } as const;
/**
 * The landing outside the lift's doors and its stepped ramp down to the forest (world x -5.2..-2.8): the authored legs
 * through it are walked as they are, since a straight line down the steps never passes the clearance check.
 */
const LOBBY_RAMP_BOX = { minX: -5.4, maxX: -2.6, minZ: -19.0, maxZ: -10.0 } as const;
/** Where the Stalker pauses beside the bench (its head; it stands on the floor below), and the fallback without it. */
const WALKPAST_PAUSE_ANCHOR = 'cons_walkpast_pause';
const WALKPAST_PAUSE_FALLBACK: P3 = { x: 0.3, y: 33.0, z: -33.2 };
/** Where the Stalker comes up into the shaft's head: over the torn hatch, in the dark behind the doors. */
const SHAFT_TOP: P3 = { x: -4.0, y: 32.0, z: -7.2 };
/** Where the Stalker stands once the walk-past has handed off (and after a restore to `stealth`). */
const STEALTH_START_FALLBACK: P3 = { x: -11.0, y: 30.8, z: -36.0 };

/** The walkway's deck is at the dome's origin height; the forest floor 1.2 m below. A player above this is up on it. */
const WALKWAY_ABOVE = DOME_CENTER[1] - 0.6;
const LOUD_SURFACES: ReadonlySet<Surface> = new Set(['grate', 'metal']);
/** Giles is not in the dome when he is farther than this from its centre across (m), or this far off its height (m). */
const SHADOW_AWAY = { radius: 36, height: 3 } as const;
/** How fast he goes between hiding places (m/s), near the pace of the crouched walk's capture. */
export const SHADOW_SPEED = 1.1;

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

/** The kill (D8): the burn after the blast. */
export const TANK_BLAST = {
  /** The breaker's arcs run this long before the blast (s), as its piece draws them. */
  arc: ARC_SECONDS,
  /** Burning, it runs this fast for the trees (m/s) and goes down; its flames sink to a smoulder, then go out (s). */
  burnSpeed: 4.2,
  fallSeconds: 1.3,
  lieSeconds: 2.5,
  smoulderSeconds: 30,
  /** Its skin has charred this long after the blast (s), inside the flames, to this share of its own colour. */
  charAt: 0.35,
  charKeep: 0.08,
  /**
   * It goes down as a ragdoll (D18, `stalkerFall`). Without one (physics off, or not loaded yet) and after a restore it
   * lies as a recorded ragdoll fall came to rest: `pose` (written by `stalkerRagdoll.test.ts` with STALKER_RAGDOLL_RECORD=1)
   * and its root turned from the way it ran (`yaw`, `pitch`, `roll`, radians, 'YXZ') and moved from where it went down
   * (`side` to its right, `ahead`, `lift`, m), turned and moved in over `fallSeconds` and held still after `settle` s.
   */
  lie: { pose: 'dead_sprawl', blend: 0.6, yaw: 2.658, pitch: 1.059, roll: 2.066, side: -0.872, ahead: 1.29, lift: 0.537, settle: 2.5 },
  /** Longest it may run before it goes down where it is (s). */
  limit: 12,
  /**
   * The body lies there while the player is within this of the dome's middle (m): past it, the airlock's door hides the
   * spot. Once out of sight it is gone for good, as Giles fears at the airlock: it comes back burned at Hale's booth.
   */
  leave: DOME_RADIUS + 5,
} as const;

/** The recorded fall's turn from the way it ran (`TANK_BLAST.lie`), eased in from none. */
const LIE_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(TANK_BLAST.lie.pitch, TANK_BLAST.lie.yaw, TANK_BLAST.lie.roll, 'YXZ'));
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const _turn = new THREE.Quaternion();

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
      const tankFront = (): P3 => at('cons_tank', TANK_FRONT);

      // Each step's loop (ep03-conservatory-blackout D5); a handle without the anchors (tests) walks the kit's forest ring.
      // Read on first use: the level registers its anchors after it attaches its set pieces.
      const loops = new Map<StealthStep, readonly LoopPoint[]>();
      const loopFor = (step: StealthStep): readonly LoopPoint[] => {
        const known = loops.get(step);
        if (known) return known;
        const authored = STALKER_LOOPS[step].flatMap((l) => {
          const a = level.anchor?.(l.anchor);
          return a ? [{ ...l, pos: { x: a.pos.x, y: a.pos.y, z: a.pos.z } }] : [];
        });
        const loop =
          authored.length === STALKER_LOOPS[step].length
            ? authored
            : conservatoryDomeWaypoints()
                .filter((w) => w.ring === 'forest')
                .map((w, i) => ({ anchor: `waypoint_${i}`, listen: i % 3 === 0 ? 4 : 0, pos: domeWorld(w.pos) }));
        loops.set(step, loop);
        return loop;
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
      let lurePoint: THREE.Vector3 | null = null;
      /** Metres walked since the static: `gone` waits for the walk past to have happened (bug: it once came at once). */
      let pastFrom = 0;
      let pastPlanned = 0;
      /** The shot holds the view on the Stalker (from its pause to `gone`). */
      let framing = false;
      const lastPlayer = new THREE.Vector3(4, 30.8, -36);
      let havePlayer = false;

      // The steps, the dome's light, and the clocks of the machines.
      const steps = new StealthSteps();
      const dome = new DomeLights(level, ROOM, (what) => {
        if (what === 'spots') emitSound('conservatorySpotStrike', { x: DOME_CENTER[0], y: DOME_CENTER[1] + 6, z: DOME_CENTER[2] + (lastPlayer.z > DOME_CENTER[2] ? 28 : -28) }, 0.8, 1, 10);
        else emitSound('conservatoryLampDie', lampAt(what), 0.8, 0.94 + (what % 4) * 0.04, 12);
      });
      let throwClock = -1;
      /** The breaker tripped this long ago (s): it cannot be thrown again at once. */
      let tripClock = Infinity;
      let boxClock = -1;
      let hearingScale = 1;
      let roused = false;
      let waitLine = 0;

      // The Stalker: what it does, and what moves it.
      let stalker: Stalker | null = null;
      let stalkerLoading = false;
      const floorUnder = (x: number, z: number, near: number): number | null => (level.colliders ? stalkerFloor(level.colliders, x, z, near) : null);
      const mover = new StalkerMover(floorUnder);
      const stalkerPos = mover.pos;
      const hunter = new Hunter({
        body: mover,
        plan: (from, to) => {
          const n = nav();
          return n ? planStalkerRoute(n, { ...from }, { ...to }) : [{ ...to }];
        },
        direct: (a, b) => nav()?.direct({ ...a }, { ...b }, STALKER_NAV.clearance) ?? true,
        voice: (kind) => speak(kind),
      });
      let caughtEmitted = false;
      let purrClock = 0;
      /** Seconds since the blast while it burns, or -1; and since it went down. */
      let burnClock = -1;
      let downClock = -1;
      /** It already lay there when the game was restored: no run, no fall. */
      let lain = false;
      /** Ragdolls, once physics is in with them on (D18); its fall while it lasts; where and which way it went down. */
      let ragdolls: SetPieceRagdolls | null = null;
      let fall: SetPieceRagdoll | null = null;
      /** It went down as a ragdoll, which left it lying as it fell. */
      let ragdolled = false;
      const fallAt = new THREE.Vector3();
      const downAt = new THREE.Vector3();
      let downYaw = LIE_YAW;
      /** Its charred skin, once burnt. */
      let char: ReturnType<typeof applyCharredStalkerLook> | null = null;

      // Giles in `shadow` mode (D10), and his whispers.
      let actors: SetPieceActors | null = null;
      let shadowOn = false;
      const hiding = new Hiding((step) => {
        const [a, b] = HIDING_ANCHORS[step];
        const place = level.anchor?.(a);
        const other = level.anchor?.(b);
        if (!place || !other) return null;
        return [
          { x: place.pos.x, y: place.pos.y, z: place.pos.z },
          { x: other.pos.x, y: other.pos.y, z: other.pos.z },
        ];
      });
      const whispers = new Whispers();
      /** What the whisper rules saw last: a queued hint asks it again when it would start (and is dropped if stale). */
      let whisperSeen: WhisperInput | null = null;
      let lastStepSurface: Surface | null = null;
      let waveClock = 0;

      // Its dim light hangs where play never hides it and is always in the scene, dark while it waits, so the scene's light
      // count never changes (render-lighting).
      const glow = new THREE.PointLight(DOME_GLOW.color, 0, DOME_GLOW.distance, 2);
      glow.name = 'conservatory_stalker_glow';
      glow.castShadow = false;
      const glowParent = level.stageGroup?.() ?? room;
      glowParent.add(glow);
      const flames = new BurningBody(glowParent);
      unsubs.push(() => flames.dispose());
      const burstAt = new THREE.Vector3();
      const placeGlow = (lit: boolean, burn = 0): void => {
        glow.color.setHex(burn > 0 ? BURN_GLOW.color : DOME_GLOW.color);
        glow.distance = burn > 0 ? BURN_GLOW.distance : DOME_GLOW.distance;
        if (lit) {
          room.localToWorld(glow.position.set(stalkerPos.x, stalkerPos.y + DOME_GLOW.height, stalkerPos.z));
          glowParent.worldToLocal(glow.position);
        } else glow.position.set(PARKED.x, PARKED.y, PARKED.z);
        glow.intensity = !lit ? 0 : burn > 0 ? BURN_GLOW.intensity * burn : DOME_GLOW.intensity;
      };
      placeGlow(false);

      // ---------------------------------------------------------------- the lift doors (D8)
      let doors: { left: THREE.Object3D | null; right: THREE.Object3D | null; restL: number; restR: number } | null | undefined;
      let doorOpen = 0;
      let doorTarget = 0;
      let doorRate = 0;
      let doorsWarned = false;
      const findDoors = (): void => {
        if (doors !== undefined) return;
        const left = room.getObjectByName('lift01_door_l') ?? null;
        const right = room.getObjectByName('lift01_door_r') ?? null;
        doors = left || right ? { left, right, restL: left?.position.x ?? 0, restR: right?.position.x ?? 0 } : null;
        if (!doors && !doorsWarned) {
          doorsWarned = true;
          console.warn(`[conservatory] LIFT 01: no "${LIFT_DOORS_GROUP}" in the dome; the pry-open plays without them`);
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

      /** A grow light's place, by its order in `GROW_LIGHTS`: round the ring, the sun last over the middle. */
      const lampAt = (i: number): P3 => {
        if (i >= 8) return domeWorld([0, 24, 0]);
        const a = ((i % 2 === 0 ? i / 2 : (i - 1) / 2 + 4) / 8) * Math.PI * 2;
        return domeWorld([Math.sin(a) * 20, 14, Math.cos(a) * 20]);
      };
      const head = (): P3 => ({ x: stalkerPos.x, y: stalkerPos.y + 1.5, z: stalkerPos.z });
      const speak = (kind: HuntVoice): void => {
        switch (kind) {
          case 'growl':
            return emitSound('stalkerLowGrowl', head(), 1.5);
          case 'charge':
            return emitSound(STALKER_ALERT_SOUND, head(), 1);
          case 'lured':
            return emitSound('stalkerDistractRoar', head(), 1.1);
          case 'shocked':
            emitSound('conservatoryBoxShock', BOX_WORLD, 1.1, 1, 8);
            emitSound('stalkerCatchRoar', head(), 0.9, 1.16);
            level.events.emit('conservatory:machine', { machine: 'electrical_box', act: 'shock' });
            boxClock = -1;
            return;
          case 'sniff':
            return;
          case 'catch':
            return emitSound('stalkerCatchRoar', head(), 1);
        }
      };

      const enterState = (next: ConservatoryState, silent = false): void => {
        state = next;
        level.events.emit('conservatory:state', { state, silent });
      };

      const showStalker = (): boolean => state === 'reveal_cutscene' || state === 'stealth' || state === 'tank_blast' || burnClock >= 0;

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
          room.add(loaded.root);
          mover.bind(loaded);
          loaded.root.visible = showStalker();
          // Its feet, claws and breath (D4): the gait calls these where they happen.
          loaded.onFootfall = (_side, kind, where) => {
            if (!loaded.root.visible) return;
            const mode = loaded.gait.mode;
            const gain = kind === 'hand' ? STALKER_STEP_GAIN.hand : mode === 'charge' || mode === 'bound' ? STALKER_STEP_GAIN.bound : STALKER_STEP_GAIN.prowl;
            emitSound(stalkerTouchdownSound(mode, kind, where.y > WALKWAY_ABOVE ? 'grate' : 'concrete'), { x: where.x, y: where.y, z: where.z }, gain * 0.6);
          };
          loaded.onCue = (cue, where) => {
            // The charge has its own shriek (`speak`).
            if (!loaded.root.visible || cue === 'charge') return;
            emitSound(stalkerCueSound(cue), { x: where.x, y: where.y, z: where.z }, cue === 'armSwing' || cue === 'strike' ? 1.6 : 0.8);
            if (hunter.atTank && cue === 'armSwing') emitSound('stalkerHitMetalRack', TANK_WORLD, 1.2, 0.86);
          };
        });
      };

      const placeStalker = (p: P3, visible: boolean, yaw = mover.yaw): void => {
        mover.place(p, yaw);
        if (stalker) stalker.root.visible = visible;
      };

      // ---------------------------------------------------------------- Giles's shadow mode (D10)

      /** Stealth starts: Giles splits off (the session holds him crouched) and says so. */
      const enterShadow = (silent = false): void => {
        if (shadowOn) return;
        shadowOn = true;
        hiding.reset();
        whispers.reset();
        waveClock = 0;
        level.events.emit('conservatory:shadow', { active: true });
        if (silent) return;
        level.events.emit('conservatory:bark', { id: WHISPER_LINES.split, valid: () => state === 'stealth' && steps.step === 'lights' });
        whispers.said();
      };

      const leaveShadow = (): void => {
        if (!shadowOn) return;
        shadowOn = false;
        hiding.reset();
        level.events.emit('conservatory:shadow', { active: false });
      };

      /** Keep Giles at his hiding place (ep03-conservatory-blackout D9), and whisper what the rules call for. */
      const updateShadow = (dt: number, playerFeet: Readonly<P3> | undefined): void => {
        if (!shadowOn) return;
        const feet = actors?.feet('giles') ?? null;
        // Once the player is at the tank he goes ahead to the breaker, to be there waving when the valve opens.
        const step = steps.tankReached ? 'breaker' : steps.step;
        if (feet && steps.step && step) {
          // Not in the dome at all (a jump or a restore left him where the level built him): put him at his place at once.
          const away = Math.hypot(feet.x - DOME_CENTER[0], feet.z - DOME_CENTER[2]) > SHADOW_AWAY.radius || Math.abs(feet.y - DOME_CENTER[1]) > SHADOW_AWAY.height;
          const to = hiding.update(dt, step, feet, stalkerPos);
          const goal = to ?? (away ? hiding.place : null);
          if (goal) level.events.emit('conservatory:shadow_move', { to: { ...goal }, watch: { x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, ...(away ? { instant: true } : {}) });
          // At the breaker he waves Okafor in until he is there (D9).
          const place = hiding.place;
          if (steps.step === 'breaker' && state === 'stealth' && place && playerFeet && Math.hypot(feet.x - place.x, feet.z - place.z) < 0.6) {
            waveClock -= dt;
            if (waveClock <= 0 && Math.hypot(playerFeet.x - BREAKER_WORLD.x, playerFeet.z - BREAKER_WORLD.z) > 3) {
              waveClock = 4;
              level.events.emit('conservatory:shadow_wave', { watch: { x: playerFeet.x, y: playerFeet.y, z: playerFeet.z } });
            }
          }
        }
        if (state !== 'stealth') return;
        const player = playerFeet ? { x: playerFeet.x, y: playerFeet.y, z: playerFeet.z } : null;
        const onWalkway = player !== null && player.y > WALKWAY_ABOVE && lastStepSurface !== null && LOUD_SURFACES.has(lastStepSurface);
        const seen: WhisperInput = { stalker: { x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, stalkerYaw: mover.yaw, player, playerOnWalkway: onWalkway, warning: hunter.mode === 'warn', hunting: hunter.hunting };
        whisperSeen = seen;
        // With the tank open it is deaf to them both: nothing to hush about.
        if (hunter.luredToTank) return;
        const rule = whispers.update(dt, seen);
        // A hint that has to wait behind another line is said only if what it warns of still holds then (bug 10).
        if (rule) level.events.emit('conservatory:bark', { id: WHISPER_LINES[rule], valid: () => state === 'stealth' && whisperSeen !== null && Whispers.holds(rule, whisperSeen) });
      };

      // ---------------------------------------------------------------- the steps (D1), and the kill (D8)

      const emitStep = (silent: boolean): void => {
        level.events.emit('conservatory:step', { step: steps.step!, ...(silent ? { silent: true } : {}) });
      };

      const setRoused = (on: boolean): void => {
        if (roused === on) return;
        roused = on;
        level.events.emit('conservatory:hunted', { on });
      };

      /** The stealth starts, or resumes, at `step`: the lights as that step has them, the Stalker on its loop. */
      const startStealth = (step: StealthStep, resume: { tankReached: boolean } | null): void => {
        steps.begin(step, resume?.tankReached ?? false);
        dome.snap(steps.dark);
        enterState('stealth', resume !== null);
        if (resume) hunter.begin(loopFor(step), at(steps.tankReached ? STEP_PLAYER.breaker : STEP_PLAYER[step], domeWorld([0, -1.2, 0])));
        else {
          hunter.clear();
          hunter.join(loopFor(step));
        }
        emitStep(resume !== null);
        if (steps.tankReached) level.events.emit('conservatory:tank_reached', { silent: true });
        level.events.emit('conservatory:dread', { on: true });
        enterShadow(resume !== null);
      };

      const nextStep = (): void => {
        hunter.join(loopFor(steps.step!));
        emitStep(false);
      };

      const use = (machine: DomeMachine): void => {
        if (state !== 'stealth' || caughtEmitted) return;
        switch (machine) {
          case 'console':
            if (!steps.cutLights()) return;
            emitSound('conservatoryConsoleCut', CONSOLE_WORLD, 0.9);
            dome.cut();
            nextStep();
            level.events.emit('conservatory:bark', { id: 'cons_giles_03' });
            level.events.emit('checkpoint:reached', { id: 'cp_conservatory_dark', label: 'The Conservatory · Blackout' });
            return;
          case 'tank':
            if (!steps.openValve()) return;
            emitSound('conservatoryValveHiss', TANK_WORLD, 0.9);
            emitSound('conservatoryO2Purge', TANK_WORLD, 1.1, 1, 8);
            nextStep();
            hunter.lureToTank(tankFront(), TANK_WORLD);
            level.events.emit('conservatory:bark', { id: 'cons_okafor_02', valid: () => state === 'stealth' && !hunter.atTank });
            level.events.emit('conservatory:bark', { id: 'cons_giles_breaker', valid: () => state === 'stealth' });
            return;
          case 'breaker': {
            if (tripClock < 1.2) return;
            const result = steps.throwBreaker(hunter.atTank);
            if (result === 'tripped') {
              tripClock = 0;
              emitSound('conservatoryBreakerTrip', BREAKER_WORLD, 0.9);
              level.events.emit('conservatory:machine', { machine: 'breaker', act: 'tripped' });
              level.events.emit('conservatory:bark', { id: waitLine++ % 2 === 0 ? 'cons_giles_wait_01' : 'cons_giles_wait_02', valid: () => state === 'stealth' && !hunter.atTank });
            } else if (result === 'blast') {
              throwClock = 0;
              level.events.emit('conservatory:done', { machine: 'breaker' });
              emitSound('conservatoryBreakerThrow', BREAKER_WORLD, 1.1);
              emitSound('conservatoryArc', { x: (BREAKER_WORLD.x + TANK_WORLD.x) / 2, y: BREAKER_WORLD.y + 1, z: (BREAKER_WORLD.z + TANK_WORLD.z) / 2 }, 1, 1, 8);
              level.events.emit('conservatory:machine', { machine: 'breaker', act: 'thrown' });
              // Both layers stop dead, so the blast lands in silence (D12).
              setRoused(false);
              level.events.emit('conservatory:dread', { on: false, cut: true });
              enterState('tank_blast');
            }
            return;
          }
          case 'electrical_box':
            if (hunter.luredToTank || !steps.useOptional('electrical_box')) return;
            boxClock = 0;
            emitSound('conservatoryBoxSpark', BOX_WORLD, 1.1, 1, 8);
            level.events.emit('conservatory:machine', { machine: 'electrical_box', act: 'used' });
            level.events.emit('conservatory:done', { machine: 'electrical_box' });
            hunter.drawToBox(at('cons_box', BOX_FRONT), BOX_WORLD);
            return;
          case 'irrigation_valve':
            if (hunter.luredToTank || !steps.useOptional('irrigation_valve')) return;
            emitSound('conservatoryPipeBurst', VALVE_WORLD, 1.1, 1, 8);
            level.events.emit('conservatory:machine', { machine: 'irrigation_valve', act: 'used' });
            level.events.emit('conservatory:done', { machine: 'irrigation_valve' });
            hunter.drawToValve(at('cons_valve', VALVE_FRONT));
            return;
        }
      };

      const purr = (on: boolean): void => {
        level.events.emit('conservatory:stalker_at', on ? { active: true, at: head() } : { active: false });
      };

      /** The Stalker is out of sight for good (or until the next restore). */
      const hideStalker = (): void => {
        burnClock = -1;
        downClock = -1;
        lain = false;
        fall?.dispose();
        fall = null;
        ragdolled = false;
        char?.undo();
        char = null;
        stalker?.rig.clearLayers();
        if (stalker) stalker.root.visible = false;
        flames.out();
        placeGlow(false);
        purr(false);
      };

      /** Out of its run it goes down where it is: as a ragdoll when it can (D18), or into the recorded fall's rest. */
      const goDown = (): void => {
        mover.letGo();
        downAt.copy(stalkerPos);
        downYaw = mover.yaw;
        if (!stalker) return;
        if (ragdolls) {
          const rig = stalker.rig;
          rig.setPose(null, 0);
          rig.clearLayers();
          rig.clearAdjustments();
          rig.setLookTarget(null);
          fall = ragdolls.creature(rig, stalker.root, STALKER_RAGDOLL, stalkerFall(downYaw));
          ragdolled = true;
        } else stalker.rig.setPose(TANK_BLAST.lie.pose, TANK_BLAST.lie.blend);
      };

      /** `body`: an instant blast's Stalker lies where it fell, its fire long out. */
      const detonateTank = (instant = false, body = false): void => {
        throwClock = -1;
        level.events.emit('conservatory:tank_blast', { instant });
        level.events.emit('fire:ignite', { id: 'cons_tank_fire', delay: 0, grow: instant ? 0 : 0.4 });
        level.events.emit('door:unlock', { id: 'D_C01_B01' });
        steps.end();
        leaveShadow();
        if (instant) {
          dome.snap(true, true);
          hideStalker();
          if (body) {
            ensureStalkerLoaded();
            const end = at(BURN_END.anchor, BURN_END.fallback);
            placeStalker(end, true, LIE_YAW);
            lain = true;
            burnClock = TANK_BLAST.limit;
            downClock = 0;
          }
        } else {
          dome.blast();
          burnClock = 0;
          downClock = -1;
          const end = at(BURN_END.anchor, BURN_END.fallback);
          const n = nav();
          mover.limp = 1;
          mover.charge((n && planStalkerRoute(n, { x: stalkerPos.x, y: stalkerPos.y, z: stalkerPos.z }, end)) || [end], TANK_BLAST.burnSpeed);
        }
        enterState('cleared', instant);
        if (!instant) {
          emitSound('conservatoryTankExplosion', TANK_WORLD, 1.2, 1, 12);
          emitSound('stalkerCatchRoar', head(), 1.1, 0.88);
          level.events.emit('conservatory:bark', { id: 'cons_giles_04' });
          level.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
        }
      };

      /** On fire, it runs for the trees and goes down behind them. The body stays until the player has left the dome. */
      const updateBurn = (dt: number): void => {
        burnClock += dt;
        if (downClock >= 0 && havePlayer && Math.hypot(lastPlayer.x - DOME_CENTER[0], lastPlayer.z - DOME_CENTER[2]) > TANK_BLAST.leave) {
          hideStalker();
          return;
        }
        if (stalker && !char && burnClock >= TANK_BLAST.charAt) {
          char = applyCharredStalkerLook(stalker.root, TANK_BLAST.charKeep);
          if (lain) char.embers(0);
        }
        if (downClock < 0) {
          mover.update(dt);
          if (mover.done || burnClock >= TANK_BLAST.limit) {
            downClock = 0;
            goDown();
            emitSound('stalkerCatchRoar', head(), 0.7, 0.7);
            purr(false);
          }
        } else if (fall) {
          // It falls as a ragdoll; its light follows its hips, and once it lies still its bodies go and the pose stays.
          if (!fall.sync(dt)) {
            fall.dispose();
            fall = null;
          } else {
            room.worldToLocal(fall.rootPosition(fallAt));
            stalkerPos.x = fallAt.x;
            stalkerPos.z = fallAt.z;
            if (fall.settled) {
              fall.dispose();
              fall = null;
            }
          }
          downClock += dt;
        } else {
          // Without a ragdoll it eases into the recorded fall's rest, and nothing moves it after that.
          const lie = TANK_BLAST.lie;
          if (stalker && !ragdolled && downClock < lie.settle) {
            if (lain && downClock === 0) {
              // Restored, and its model is in.
              mover.letGo();
              stalker.rig.setPose(lie.pose, 0);
              downAt.copy(stalkerPos);
              downYaw = mover.yaw;
            }
            stalker.rig.update(dt);
            const k = lain ? 1 : Math.min(1, downClock / TANK_BLAST.fallSeconds);
            const e = k * k;
            stalker.root.quaternion.setFromAxisAngle(Y_AXIS, downYaw).multiply(_turn.identity().slerp(LIE_TURN, e));
            const c = Math.cos(downYaw);
            const s = Math.sin(downYaw);
            stalker.root.position.set(
              downAt.x + e * (lie.side * c + lie.ahead * s),
              downAt.y + e * lie.lift,
              downAt.z + e * (lie.ahead * c - lie.side * s),
            );
          }
          if (stalker || !lain) downClock += dt;
        }
        if (lain) return;
        // It catches at once; the flames sink as it lies there, smoulder, and go out.
        const lying = downClock - TANK_BLAST.fallSeconds;
        if (lying > TANK_BLAST.lieSeconds + TANK_BLAST.smoulderSeconds) {
          if (glow.intensity > 0) {
            char?.embers(0);
            flames.out();
            placeGlow(false);
          }
          return;
        }
        const heat = Math.min(1, burnClock / 0.25) * (lying < 0 ? 1 : Math.max(0.25 * Math.min(1, 1 - (lying - TANK_BLAST.lieSeconds) / TANK_BLAST.smoulderSeconds), 1 - lying / TANK_BLAST.lieSeconds));
        if (lying > 0) char?.embers(Math.min(1, heat * 2));
        if (stalker) flames.update(burnClock, heat, stalker.root);
        const burst = flames.blast(burnClock, glowParent.worldToLocal(room.localToWorld(burstAt.set(TANK_WORLD.x, TANK_WORLD.y, TANK_WORLD.z))));
        placeGlow(true, heat * (flashingState.reduced ? 0.8 : fireFlicker(burnClock) + 2.5 * burst));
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
            emitSound('conservatoryLiftPry', { x: SHAFT_TOP.x, y: SHAFT_TOP.y + 1.2, z: LOBBY_BOX.minZ - 0.4 }, 1.0, 1, 8);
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
        lurePoint = null;
        pastFrom = 0;
        placeStalker(SHAFT_TOP, true, Math.PI);
        mover.walk(walkThrough(SHAFT_TOP, emergeRoute()), WALKPAST.stalkSpeed, true);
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
        stalker?.gait?.snap(lurePoint);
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
        let pastRoute = [mid, beyond];
        // Still inside the lift lobby (the player met it there): the only way on is back out through the arch, wide of
        // him, then down into the forest.
        if (inLobby(stalkerPos)) {
          const exit = routePoint('lift_lobby_exit');
          const foot = routePoint('lift_lobby_ramp_foot');
          const aside = lastPlayer.x > exit.x ? -1.4 : 1.4;
          const near = new THREE.Vector3().lerpVectors(stalkerPos, lurePoint, 0.5);
          near.set(THREE.MathUtils.clamp(near.x, LOBBY_BOX.minX + 0.6, LOBBY_BOX.maxX - 0.6), stalkerPos.y, THREE.MathUtils.clamp(near.z, LOBBY_BOX.minZ + 0.8, LOBBY_BOX.maxZ - 0.8));
          pastRoute = [near, new THREE.Vector3(exit.x + aside, exit.y, exit.z), new THREE.Vector3(foot.x + aside, foot.y, foot.z), new THREE.Vector3(foot.x + aside, foot.y, foot.z - WALKPAST.beyond)];
        }
        const planned = walkThrough(stalkerPos, pastRoute);
        // No way round by the nav route (it was cut short): walk the points as they are rather than hand off at once.
        if (routeLength(stalkerPos, planned) >= WALKPAST.minPastDistance) pastRoute = planned;
        walkPhase = 'past';
        phaseClock = 0;
        pastFrom = mover.walked;
        pastPlanned = routeLength(stalkerPos, pastRoute);
        mover.walk(pastRoute, WALKPAST.pastSpeed);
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
        startStealth('lights', null);
        level.events.emit('checkpoint:reached', { id: 'cp_conservatory_stealth', label: 'The Conservatory · Hunted' });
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
        lurePoint = null;
        pastFrom = 0;
        pastPlanned = 0;
        whisperSeen = null;
        throwClock = -1;
        tripClock = Infinity;
        boxClock = -1;
        waitLine = 0;
        caughtEmitted = false;
        steps.end();
        hunter.clear();
        dome.snap(false);
        setRoused(false);
        lastStepSurface = null;
        leaveShadow();
        placeStalker(STEALTH_START_FALLBACK, false);
        hideStalker();
        setDoors(false, 0);
        level.events.emit('conservatory:lift_deck', { deck: 0 });
        level.events.emit('conservatory:calm_music', { on: false });
        level.events.emit('conservatory:cutscene', { active: false });
        level.events.emit('conservatory:dread', { on: false });
        level.events.emit('conservatory:machines_reset', {});
      };

      const restore = (p: ConservatoryRestorePayload): void => {
        reset();
        // From the walk-past on, the Stalker has come through: the doors stand forced and the indicator shows Deck 9.
        if (p.state !== 'breather' && p.state !== 'lift_climb') {
          setDoors(true, 0);
          level.events.emit('conservatory:lift_deck', { deck: 9 });
        }
        if (p.state === 'cleared') {
          detonateTank(true, p.body === true);
        } else if (p.state === 'stealth' || p.state === 'reveal_cutscene' || p.state === 'tank_blast') {
          // A walk-past or blast cannot be resumed halfway: both come back as the stealth they lead into or out of.
          ensureStalkerLoaded();
          // The valve opened before he died is shut again: he resumes at the tank (D14).
          const step = p.step === 'breaker' ? 'tank' : (p.step ?? 'lights');
          startStealth(step, { tankReached: p.step === 'breaker' || p.tankReached === true });
          if (stalker) stalker.root.visible = true;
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
        level.events.on('conservatory:use', ({ machine }) => use(machine)),
        level.events.on('conservatory:hearing', ({ scale }) => {
          hearingScale = scale;
        }),
        // Footsteps carry by floor and gait (D6): the walkway is loud, the soil quiet; the difficulty and a roaring burst
        // pipe scale it (ep03-conservatory-blackout D6-D7).
        // Only the player's steps: Giles's (and anyone else's) never reach it (D10).
        level.events.on('player:footstep', (step) => {
          lastStepSurface = step.surface;
          if (state !== 'stealth' || caughtEmitted) return;
          if (!hearsFootstep(step, stalkerPos, hearingScale * hunter.hearing)) return;
          hunter.hear({ x: step.x, y: step.y, z: step.z });
        }),
        level.events.on('conservatory:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

      const updateWalkpast = (dt: number): void => {
        walkClock += dt;
        phaseClock += dt;
        mover.update(dt);
        if (walkClock > WALKPAST.limit && walkPhase !== 'settle') {
          walkPhase = 'settle';
          phaseClock = 0;
          endFrame();
        }
        if (walkPhase === 'pause' || walkPhase === 'lure') frameStalker(WALKPAST.framePauseEase);
        switch (walkPhase) {
          case 'emerge':
            if (mover.done) {
              walkPhase = 'pause';
              phaseClock = 0;
              level.events.emit('conservatory:walkpast_beat', { beat: 'pause' });
            }
            return;
          case 'pause':
            // It stands in full light, close enough to touch, head working the air.
            if (phaseClock >= WALKPAST.pauseHold) {
              walkPhase = 'lure';
              phaseClock = 0;
              level.events.emit('conservatory:walkpast_beat', { beat: 'lure' });
            }
            return;
          case 'lure':
            // No sequence played the static: the piece sounds it from Giles's radio and lures past the bench.
            if (phaseClock >= WALKPAST.lureFallback) {
              emitSound('conservatoryRadioStatic', 'radio', 0.85);
              lureTo(routePoint('cons_bench'));
            }
            return;
          case 'past': {
            const done = mover.done;
            const pastWalked = mover.walked - pastFrom;
            frameStalker(WALKPAST.framePastEase);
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
            purr(true);
            return;
          }

          // 2. The dome's lights, the machines' clocks.
          dome.update(dt);
          tripClock += dt;
          if (state === 'cleared') {
            if (burnClock < 0) return;
            updateBurn(dt);
            if (burnClock >= 0 && downClock < 0) purr(true);
            return;
          }
          if (state !== 'stealth' && state !== 'tank_blast') return;

          // 3. Giles keeps to his hiding place and whispers (D9).
          updateShadow(dt, playerFeet);

          // 4. The tank is reached, with its valve still shut: a step of its own for the objectives (D10).
          if (state === 'stealth' && playerFeet && steps.step === 'tank' && !steps.tankReached && onTankPad(playerFeet) && Math.abs(playerFeet.y - TANK_WORLD.y) < 1.5 && steps.reachTank()) {
            level.events.emit('conservatory:tank_reached', {});
            level.events.emit('checkpoint:reached', { id: 'cp_conservatory_tank', label: 'The Conservatory · Oxygen Tank' });
          }

          // 5. The Stalker. Contact kills the player, never Giles.
          if (caughtEmitted) return;
          const covered = hunter.cover > 0;
          mover.update(dt);
          if (hunter.update(dt, state === 'stealth' ? (playerFeet ?? null) : null, playerFeet ? onTankPad(playerFeet) : false)) {
            caughtEmitted = true;
            setRoused(false);
            level.events.emit('conservatory:dread', { on: false });
            level.events.emit('conservatory:caught', {});
            return;
          }
          if (covered && hunter.cover <= 0) level.events.emit('conservatory:machine', { machine: 'irrigation_valve', act: 'stop' });
          if (state === 'stealth') setRoused(hunter.roused || hunter.mode === 'lured');
          placeGlow(steps.dark);
          if ((purrClock -= dt) <= 0) {
            purrClock = 0.1;
            purr(true);
          }
          // The box sputters out if the Stalker never came to it.
          if (boxClock >= 0 && (boxClock += dt) > HUNT.boxArm + 12) {
            boxClock = -1;
            level.events.emit('conservatory:machine', { machine: 'electrical_box', act: 'stop' });
          }

          // 6. The breaker is thrown: the arcs run along the conduit, then the blast (D8).
          if (throwClock >= 0 && (throwClock += dt) >= TANK_BLAST.arc) detonateTank(false);
        },
        reset,
        setActors(a) {
          actors = a;
        },
        setRagdolls(r) {
          ragdolls = r;
          if (r) return;
          // Its bodies went with the world; it lies as it was.
          fall?.dispose();
          fall = null;
        },
        dispose() {
          if (disposed) return;
          disposed = true;
          for (const off of unsubs) off();
          unsubs.length = 0;
          glow.removeFromParent();
          fall?.dispose();
          fall = null;
          mover.bind(null);
          char?.undo();
          stalker?.dispose();
          stalker = null;
        },
      };

      return instance;
    },
  };
}

export const conservatoryEncounter: SetPiece = createConservatoryEncounter();
