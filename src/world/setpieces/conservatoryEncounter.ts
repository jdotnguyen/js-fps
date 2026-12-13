import * as THREE from 'three';
import type { Navigator, P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { STALKER_ALERT_SOUND, STALKER_STEP_GAIN, stalkerCueSound, stalkerTouchdownSound } from '../../audio/stalkerAudio.ts';
import { STALKER_RAGDOLL, stalkerFall } from '../../actors/creature/stalkerRagdoll.ts';
import { flashingState } from '../../render/flashing.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import { DOME_RADIUS } from '../kit/conservatory.ts';
import { BREAKER_AT, CONSOLE_AT, FILTER_BAND, FILTER_TUNNEL, VESSEL } from '../kit/rootworksLayout.ts';
import { ARC_SECONDS } from '../kit/conservatoryMachines.ts';
import { fireFlicker } from '../kit/fire.ts';
import { BurningBody } from './conservatory/burning.ts';
import { DomeLights } from './conservatory/domeLights.ts';
import { carriesTo, hearsFootstep } from './conservatory/hearing.ts';
import { Hunter, type HuntVoice, type LoopPoint } from './conservatory/hunter.ts';
import { LIFT_CLIMB, liftClimbCues, type LiftClimbCue, type LiftClimbTimeline } from './conservatory/liftClimb.ts';
import { PUMP_ROUTE, RESTART_APPROACH, STALKER_LOOPS } from './conservatory/loops.ts';
import { StalkerMover } from './conservatory/stalkerMover.ts';
import { STALKER_NAV, planStalkerRoute, routeLength, routeThrough, stalkerFloor } from './conservatory/stalkerPath.ts';
import { StealthSteps, type DomeMachine, type StealthStep } from './conservatory/steps.ts';
import { applyCharredStalkerLook } from './relayClimax.ts';
import type { SetPiece, SetPieceActors, SetPieceInstance, SetPieceLevel, SetPieceRagdoll, SetPieceRagdolls } from './types.ts';

/** One blind hunter follows sounds from the nursery to the oxygen vessel (ep03-rootworks-to-relay D2-D4). */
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
  route?: RootStage;
  /** `cleared`, with the player still in the dome: the burned Stalker lies where it fell. */
  body?: boolean;
}

/** The walk-past's beats, for the sequence (D9): `start` (doors open), `pause` (beside Okafor), `lure`, `gone`, `done`. */
export type RootStage = 'descent' | 'basin' | 'filter';
export type GalleryPhase = 'run' | 'quiet' | 'hold' | 'rejoin';
export type RadioDisplay = number | 'lower' | null;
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
    'conservatory:machine': { machine: DomeMachine; act: 'tripped' | 'thrown' };
    /** Every machine back as built (a reset or a restore). */
    'conservatory:machines_reset': Record<string, never>;
    /** The player has come up to the tank in the `tank` step. */
    'conservatory:tank_reached': { silent?: boolean };
    /** The breaker has been thrown during the attack. */
    'conservatory:done': { machine: DomeMachine };
    /** How far the Stalker hears on this difficulty, a scale of the radius (the session answers each step with it). */
    'conservatory:hearing': { scale: number };
    'conservatory:route': { stage: RootStage };
    'conservatory:pump': { running: boolean; at: P3; instant?: boolean };
    'conservatory:escape': Record<string, never>;
    'conservatory:airlock_entered': Record<string, never>;
    'conservatory:reunited': Record<string, never>;
    'conservatory:gallery': { phase: GalleryPhase; at: P3; watch: P3 };
    'conservatory:radio': { bars: RadioDisplay };
    'conservatory:rush': { at: P3; instant: boolean };
    'conservatory:finish_pass': Record<string, never>;
    'conservatory:shutter_impact': Record<string, never>;
    'conservatory:breaker_ready': { ready: boolean };
    'rootworks:grow': { on: boolean };
    'rootworks:gate': { id: 'descent' | 'ramp' | 'service' | 'escape' | 'upper'; open: boolean; instant?: boolean };
    'rootworks:pumps': { running: boolean; instant?: boolean };
    'rootworks:lamp': { swing: number };
    'rootworks:knock': Record<string, never>;
    'rootworks:latch': { live: boolean };
    'conservatory:shutter': { closed: boolean; instant?: boolean };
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
    'door:unlock': { id: string };
    'checkpoint:reached': { id: string; label?: string };
  }
}

const ROOM = 'C01_conservatory';
/** The dome piece's origin (`C01_conservatory.json`): walkway level, the forest floor 1.2 m below. */
const DOME_CENTER: readonly [number, number, number] = [4.0, 32.0, -40.0];
const domeWorld = (p: readonly [number, number, number]): P3 => ({ x: p[0] + DOME_CENTER[0], y: p[1] + DOME_CENTER[1], z: p[2] + DOME_CENTER[2] });
/** The machinery (sound sources) in world space. */
const CONSOLE_WORLD = domeWorld(CONSOLE_AT);
const TANK_WORLD = domeWorld([VESSEL.x, VESSEL.axisY, VESSEL.z]);
const BREAKER_WORLD = domeWorld(BREAKER_AT);
const TANK_FRONT: P3 = domeWorld([VESSEL.x, BREAKER_AT[1], VESSEL.z + 2.5]);
const STEP_PLAYER: Readonly<Record<StealthStep, string>> = { lights: 'cons_shutter_view', tank: 'cons_console', breaker: 'cons_tank' };
/** Where the burning Stalker runs to and goes down: beside the centre path, its arms on the stone, where the way out leads past it. */
const BURN_END: { anchor: string; fallback: P3 } = { anchor: 'stalker_burn_end', fallback: { x: -4.7, y: 27.5, z: -53.6 } };
/** The Stalker's own dim light in the dark dome, its colour as in the stairwell (D2); parked dark when unused. */
export const DOME_GLOW = { color: 0xa9bccc, intensity: 30, distance: 8, height: 1.35, roused: 1.6 } as const;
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
export const SANCTUARY = {
  /** Okafor has joined Giles when he stands within this distance of `cons_bench_player` (m). */
  near: 3.5,
  /** Longest Giles waits at his bench for Okafor before the talk goes on anyway (s). */
  waitPlayer: 8,
  /** Safety timeout (s) if the walk or the final speech sequence fails to finish. */
  fallback: 39,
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
  pauseHold: 1.25,
  /** If the sequence never plays the static (no sequence runner), the piece lures it itself after this long. */
  lureFallback: 3.0,
  stalkSpeed: 3.85,
  pastSpeed: 2.65,
  /** Metres beyond the radio it walks before the piece hands off into `stealth`. */
  beyond: 6.0,
  /** Seconds from the gesture through stowing the handset. */
  settle: 4.8,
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
  /** Burning, it runs this fast for the duct (m/s) and goes down; its flames sink to a smoulder, then go out (s). */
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

const RADIO: readonly [number, RadioDisplay][] = [[1.45, 5], [2.25, 4], [2.54, 3], [2.83, 2], [3.12, 1], [3.57, 0], [4.2, 'lower']];

type WalkPhase = 'emerge' | 'pause' | 'lure' | 'past' | 'strike' | 'return' | 'settle';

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
      const tankFront = (): P3 => at('cons_tank_front', TANK_FRONT);
      const valve = () => at('cons_tank', TANK_FRONT);
      const loopFor = (step: StealthStep): readonly LoopPoint[] =>
        step === 'lights' || route === 'descent' ? STALKER_LOOPS.lights :
        steps.tankReached || step === 'breaker' ? STALKER_LOOPS.breaker : STALKER_LOOPS.tank;
      const nav = (): Navigator | null => level.navGraph?.() ?? null;

      const unsubs: Array<() => void> = [];
      let state: ConservatoryState = 'breather';
      let disposed = false;

      // The sanctuary (-1: not begun), Giles at his bench, how long he has waited there, and the call to talk.
      let sanctuaryClock = -1;
      let gilesAtBench = false;
      let benchWait = 0;
      let benchCalled = false;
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
      let hearingScale = 1;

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
        contact: (a, b) => nav()?.direct({ ...a }, { ...b }, 0.08) ?? true,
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
      let actors: SetPieceActors | null = null;
      let ragdolls: SetPieceRagdolls | null = null;
      let fall: SetPieceRagdoll | null = null;
      /** It went down as a ragdoll, which left it lying as it fell. */
      let ragdolled = false;
      const fallAt = new THREE.Vector3();
      const downAt = new THREE.Vector3();
      let downYaw = LIE_YAW;
      /** Its charred skin, once burnt. */
      let char: ReturnType<typeof applyCharredStalkerLook> | null = null;

      // Transient solo-route cues are rebuilt on every checkpoint load.
      let route: RootStage | null = null;
      let motorTime = 0;
      let pumpCall = -1;
      let clink = false;
      let shutter = false;
      let radioIndex = 0;
      let reunited = false;
      let knocks = -1;
      let captionTime = 0;
      let ready = false;
      const setReady = (value: boolean) => {
        if (value === ready) return;
        ready = value;
        level.events.emit('conservatory:breaker_ready', { ready });
      };
      const hideCaption = () => {
        if (captionTime > 0) level.events.emit('subtitle:hide', { id: 'rootworks_sound' });
        captionTime = 0;
      };
      const caption = (text: string) => {
        captionTime = 2;
        level.events.emit('subtitle:show', {
          id: 'rootworks_sound', speaker: 'environment', name: 'Rootworks', text, emote: null,
          channel: 'local', priority: 'background', duration: captionTime,
        });
      };
      const strike = { x: 28.65, y: 31.65, z: -40 };
      const back = { x: 23.35, y: 30.8, z: -40 };
      let rush = false;
      const glass = () => at('cons_shutter_giles', routePoint('cons_bench'));
      const gallery = (phase: GalleryPhase): void => {
        const here = phase === 'rejoin' ? { x: 5.12, y: 32, z: -72.4 } : glass();
        level.events.emit('conservatory:gallery', { phase, at: here, watch: havePlayer ? { x: lastPlayer.x, y: lastPlayer.y, z: lastPlayer.z } : routePoint('cons_bench_player') });
      };
      // The gallery runs round the outside of the nursery. Its passage
      // is independent of the latch and never blocks player progression.
      const alongGallery = (anchor: string, instant: boolean): void => {
        const goal = level.anchor?.(anchor);
        if (!goal) return;
        level.events.emit('conservatory:gallery', {
          phase: instant ? 'hold' : 'run', at: goal.pos, watch: at('rootworks_vestibule', { x: 4, y: 32, z: -67 }),
        });
      };
      const closeShutter = (instant: boolean): void => {
        if (shutter) return;
        shutter = true;
        level.events.emit('conservatory:shutter', { closed: true, instant });
        if (!instant) {
          if (!rush) level.events.emit('conservatory:shutter_impact', {});
          emitSound('conservatoryShaftBang', glass(), 1.05, 1.18, 16);
        }
        gallery('hold');
      };
      const radio = (bars: RadioDisplay) => level.events.emit('conservatory:radio', { bars });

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
        glow.intensity = !lit ? 0 : burn > 0 ? BURN_GLOW.intensity * burn : DOME_GLOW.intensity * (hunter.roused ? DOME_GLOW.roused : 1);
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
          // The same actor traverses both sides of the garden floor. Either room can be culled.
          glowParent.add(loaded.root);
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

      const gate = (id: 'descent' | 'ramp' | 'service' | 'escape' | 'upper', open: boolean, instant = false) =>
        level.events.emit('rootworks:gate', { id, open, instant });
      const pump = (running: boolean, instant = false): void => {
        motorTime = running ? 13 : 0;
        if (!running && !instant) caption('[Pumps winding down]');
        level.events.emit('rootworks:pumps', { running, instant });
        level.events.emit('conservatory:pump', { running, instant, at: { x: 19, y: 28.3, z: -43 } });
      };
      const descend = (stage: RootStage, instant = false): void => {
        if (stage === route) return;
        route = stage;
        if (stage === 'descent') {
          gate('descent', true, instant);
          alongGallery('cons_shutter_exit', instant);
          gate('ramp', true, instant);
          pumpCall = instant ? 2.8 : 4.25;
        } else if (stage === 'basin') {
          pump(true, instant);
          alongGallery('rootworks_upper_door', instant);
          if (instant) pumpCall = -1;
        } else {
          if (motorTime > 0) pump(false, instant);
          level.events.emit('rootworks:latch', { live: true });
          gate('service', true, instant);
          if (!instant) {
            emitSound('metalKnock', { x: 16.1, y: 28.7, z: -49.2 });
            level.events.emit('rootworks:lamp', { swing: 0.38 });
          }
        }
        level.events.emit('conservatory:route', { stage });
        if (!instant && stage !== 'descent') {
          const filter = stage === 'filter';
          level.events.emit('checkpoint:reached', { id: filter ? 'cp_rootworks_filter' : 'cp_rootworks', label: filter ? 'Rootworks · Filtration' : 'Rootworks · Pump basin' });
        }
      };
      const inGap = (p: P3) => p.y < 29 &&
        p.x - DOME_CENTER[0] >= FILTER_TUNNEL.minX && p.x - DOME_CENTER[0] <= FILTER_TUNNEL.maxX &&
        p.z - DOME_CENTER[2] >= FILTER_BAND.minZ && p.z - DOME_CENTER[2] <= FILTER_BAND.maxZ;
      const listen = () => {
        const lip = at('cons_filter_listen', { x: 10.7, y: 27.5, z: -51.6 });
        hunter.investigateFilter(lip, { x: lip.x, y: lip.y + 0.55, z: -49.6 });
        level.events.emit('rootworks:lamp', { swing: 0.26 });
      };
      const updateRoute = (dt: number, p: P3): void => {
        if (pumpCall >= 0 && (pumpCall -= dt) <= 0) {
          pumpCall = -1;
          hunter.join(STALKER_LOOPS.tank);
          hunter.followRoute(PUMP_ROUTE);
          emitSound('conservatoryPipeBurst', PUMP_ROUTE[1], 0.9, 1, 18);
        }
        if (route === 'descent' && p.y < 28.1) descend('basin');
        if (motorTime > 0) {
          motorTime -= dt;
          if (motorTime <= 0) pump(false);
        }
        if (route === 'basin' && p.y < 28.4 && p.z < -46.45) descend('filter');
      };
      const emitStep = (silent: boolean): void => {
        level.events.emit('rootworks:grow', { on: !steps.dark });
        level.events.emit('conservatory:step', { step: steps.step!, ...(silent ? { silent: true } : {}) });
      };

      const startStealth = (step: StealthStep, resume: { tankReached: boolean; route?: RootStage | undefined } | null): void => {
        steps.begin(step, resume?.tankReached ?? false);
        dome.snap(steps.dark);
        enterState('stealth', resume !== null);
        emitStep(resume !== null);
        if (step !== 'lights') {
          descend('descent', true);
          if (resume?.route || steps.tankReached) {
            descend('basin', true);
            if (resume?.route === 'filter' || steps.tankReached) descend('filter', true);
          }
        }
        if (resume) {
          const id = steps.tankReached ? STEP_PLAYER.breaker : route === 'basin' ? 'cons_basin' : route === 'filter' ? 'cons_filter' : STEP_PLAYER[step];
          const loop = loopFor(step);
          const approach = route && !steps.tankReached ? RESTART_APPROACH[route] : null;
          hunter.begin(approach ? [...loop, approach] : loop, at(id, domeWorld([0, -1.2, 0])));
          if (approach) hunter.join(loop);
        } else hunter.leaveBench(loopFor(step));
        if (steps.tankReached) level.events.emit('conservatory:tank_reached', { silent: true });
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
            emitStep(false);
            descend('descent');
            // The lamps dying all at once: it turns to the console and comes to look, giving him time to get clear.
            hunter.hearMachine(CONSOLE_WORLD);
            level.events.emit('checkpoint:reached', { id: 'cp_conservatory_dark', label: 'The Conservatory · Blackout' });
            return;
          case 'tank':
            if (!steps.openValve()) return;
            emitSound('conservatoryValveHiss', TANK_WORLD, 0.9);
            emitSound('conservatoryO2Purge', TANK_WORLD, 1.1, 1, 8);
            nextStep();
            hunter.lureToTank(tankFront(), TANK_WORLD);
            return;
          case 'breaker': {
            if (tripClock < 1.2) return;
            const result = steps.throwBreaker(hunter.mode === 'attack');
            if (result === 'tripped') {
              tripClock = 0;
              emitSound('conservatoryBreakerTrip', BREAKER_WORLD, 0.9);
              level.events.emit('conservatory:machine', { machine: 'breaker', act: 'tripped' });
            } else if (result === 'blast') {
              throwClock = 0;
              setReady(false);
              level.events.emit('conservatory:done', { machine: 'breaker' });
              emitSound('conservatoryBreakerThrow', BREAKER_WORLD, 1.1);
              emitSound('conservatoryArc', { x: (BREAKER_WORLD.x + TANK_WORLD.x) / 2, y: BREAKER_WORLD.y + 1, z: (BREAKER_WORLD.z + TANK_WORLD.z) / 2 }, 1, 1, 8);
              level.events.emit('conservatory:machine', { machine: 'breaker', act: 'thrown' });
              // Both layers stop dead, so the blast lands in silence (D12).
              enterState('tank_blast');
            }
            return;
          }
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
        hunter.clear();
        level.events.emit('rootworks:grow', { on: false });
        gate('descent', true, true);
        gate('ramp', true, true);
        gate('service', true, true);
        gate('escape', true, instant);
        if (reunited) {
          gate('upper', true, true);
          level.setDoor?.('D_C01_B01', 'locked');
        } else level.events.emit('conservatory:escape', {});
        steps.end();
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
          level.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'Rootworks · Escape' });
        }
      };

      /** It goes down by the duct. Only let it slip away after the stairs and sealed door hide the fall. */
      const updateBurn = (dt: number): void => {
        burnClock += dt;
        if (downClock >= 0 && havePlayer && Math.hypot(lastPlayer.x - DOME_CENTER[0], lastPlayer.z - DOME_CENTER[2]) > TANK_BLAST.leave) {
          if (reunited) emitSound('stalkerHitMetalRack', { x: 5, y: 34.5, z: -69 }, 0.42, 0.7, 10);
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
            // Give the final line its own watchdog even after a late arrival.
            // The sequence signals 'talked' when the recording has finished.
            sanctuaryClock = 0;
            level.events.emit('conservatory:sanctuary', { beat: 'bench' });
          }
        }
        if (sanctuaryClock >= SANCTUARY.fallback) startClimb();
      };

      const startClimb = (): void => {
        sanctuaryClock = -1;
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
            level.events.emit('conservatory:bark', { id: cue.line, valid: () => state === 'lift_climb' });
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
        radioIndex = 0;
        rush = false;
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
        const view = level.anchor?.('cons_shutter_view');
        if (view && nav()) {
          // Follow the burst down the east path. Giles makes the threshold,
          // Okafor stops to its left. The return trip passes him in daylight.
          const path = walkThrough(stalkerPos, [mid, new THREE.Vector3(9, 30.8, -40), new THREE.Vector3(26.5, 30.8, -40)]);
          if (path.length && path.at(-1)!.x > 25) {
            rush = true;
            level.events.emit('conservatory:rush', { at: view.pos, instant: false });
            mover.charge([...path, strike], 5);
            return;
          }
        }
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
        if (state !== 'reveal_cutscene') return;
        // A skip can land during the lift emergence. Settle on the same crossing.
        const view = level.anchor?.('cons_shutter_view');
        if (view && nav() && (rush || walkPhase !== 'settle')) {
          if (walkPhase !== 'settle') placeStalker(back, true, -Math.PI / 2);
          level.events.emit('conservatory:rush', { at: view.pos, instant: true });
        } else if (walkPhase !== 'settle') placeStalker(at('cons_walkpast_pause', WALKPAST_PAUSE_FALLBACK), true);
        closeShutter(true);
        radio(null);
        endFrame();
        level.events.emit('conservatory:cutscene', { active: false });
        level.events.emit('conservatory:walkpast_beat', { beat: 'done' });
        startStealth('lights', null);
        level.events.emit('checkpoint:reached', { id: 'cp_conservatory_stealth', label: 'The Conservatory · Hunted' });
      };

      // ---------------------------------------------------------------- reset & restore

      const reset = (): void => {
        if (state === 'reveal_cutscene') radio(null);
        state = 'breather';
        shutter = false;
        level.setDoor?.('D_C01_B01', 'locked');
        reunited = false;
        knocks = -1;
        route = null;
        hideCaption();
        setReady(false);
        pumpCall = -1;
        clink = false;
        havePlayer = false;
        pump(false, true);
        for (const id of ['descent', 'ramp', 'service', 'escape', 'upper'] as const) gate(id, false, true);
        level.events.emit('rootworks:latch', { live: false });
        level.events.emit('conservatory:shutter', { closed: true, instant: true });
        sanctuaryClock = -1;
        gilesAtBench = false;
        benchWait = 0;
        benchCalled = false;
        climbClock = 0;
        climbCursor = 0;
        endFrame();
        walkPhase = 'emerge';
        lurePoint = null;
        pastFrom = 0;
        pastPlanned = 0;
        throwClock = -1;
        tripClock = Infinity;
        caughtEmitted = false;
        steps.end();
        hunter.clear();
        dome.snap(false);
        level.events.emit('rootworks:grow', { on: true });
        placeStalker(STEALTH_START_FALLBACK, false);
        hideStalker();
        setDoors(false, 0);
        level.events.emit('conservatory:lift_deck', { deck: 0 });
        level.events.emit('conservatory:calm_music', { on: false });
        level.events.emit('conservatory:cutscene', { active: false });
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
          reunited = !p.body;
          if (p.body) {
            closeShutter(true);
            alongGallery('rootworks_upper_door', true);
          }
          else level.events.emit('conservatory:shutter', { closed: true, instant: true });
          detonateTank(true, p.body === true);
        } else if (p.state === 'stealth' || p.state === 'reveal_cutscene' || p.state === 'tank_blast') {
          // A walk-past or blast cannot be resumed halfway: both come back as the stealth they lead into or out of.
          ensureStalkerLoaded();
          // The valve opened before he died is shut again: he resumes at the tank (D14).
          const step = p.step === 'breaker' ? 'tank' : (p.step ?? 'lights');
          closeShutter(true);
          startStealth(step, { route: p.route, tankReached: p.step === 'breaker' || p.tankReached === true });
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
          else if (beat === 'talked' && benchCalled) startClimb();
        }),
        level.events.on('conservatory:finish_pass', endWalkpast),
        level.events.on('sequence:ended', ({ id, cancelled }) => {
          if (id === 'conservatory_walkpast' && cancelled && state === 'reveal_cutscene') reset();
        }),
        level.events.on('player:died', () => {
          if (state === 'reveal_cutscene') reset();
          if (motorTime > 0) pump(false, true);
          hideCaption();
          purr(false);
        }),
        level.events.on('conservatory:airlock_entered', () => {
          if (state !== 'cleared' || reunited) return;
          reunited = true;
          gallery('rejoin');
          level.setDoor?.('D_C01_B01', 'locked');
          level.events.emit('conservatory:reunited', {});
          level.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Signals · Airlock' });
        }),
        level.events.on('conservatory:radio_heard', (p) => lureTo(p)),
        level.events.on('conservatory:use', ({ machine }) => use(machine)),
        level.events.on('conservatory:hearing', ({ scale }) => {
          hearingScale = scale;
          // The same difficulty sets how many warnings it gives and how long it holds one against him.
          hunter.setLeniency(scale);
        }),
        // Footsteps carry by floor and gait (D6): the walkway is loud, the soil quiet; the difficulty and a roaring burst
        // pipe scale it (ep03-conservatory-blackout D6-D7).
        // Only the player's steps: Giles's (and anyone else's) never reach it (D10).
        level.events.on('player:footstep', (step) => {
          if (state !== 'stealth' || caughtEmitted) return;
          const filter = inGap(step);
          const mask = motorTime > 0 && step.y < 28.6 ? 0.38 : 1;
          if (!hearsFootstep(step, stalkerPos, hearingScale * hunter.hearing * mask, filter ? null : nav())) return;
          if (filter) return listen();
          hunter.hear({ x: step.x, y: step.y, z: step.z });
        }),
        level.events.on('conservatory:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

      const signQuiet = (): void => {
        walkPhase = 'settle';
        phaseClock = 0;
        closeShutter(false);
        gallery('quiet');
        const pane = glass();
        framing = true;
        level.events.emit('conservatory:walkpast_frame', { active: true, target: { ...pane, y: pane.y + 1.48 }, ease: 0.62 });
        level.events.emit('conservatory:walkpast_beat', { beat: 'gone' });
      };
      const updateWalkpast = (dt: number): void => {
        walkClock += dt;
        phaseClock += dt;
        mover.update(dt);
        if (walkClock > WALKPAST.limit && walkPhase !== 'settle') signQuiet();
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
              emitSound('conservatoryRadioStatic', 'radio', 0.94);
              level.events.emit('conservatory:walkpast_static', {});
              if (!lurePoint) lureTo(routePoint('cons_bench'));
              level.events.emit('conservatory:shutter', { closed: false });
              gallery('run');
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
            // The gallery is across the garden. Let Giles run there while
            // the camera follows the close pass rather than cutting him away.
            if (phaseClock >= 6.7) closeShutter(false);
            if (rush && mover.done && shutter) {
              mover.attack({ x: 29.86, y: 32.9, z: -40 });
              walkPhase = 'strike';
              phaseClock = 0;
              return;
            }
            const done = mover.done;
            const pastWalked = mover.walked - pastFrom;
            frameStalker(WALKPAST.framePastEase);
            // `gone` only once it has walked past: far enough, for long enough, and to the end of its way.
            if (done && pastWalked >= Math.min(WALKPAST.minPastDistance, pastPlanned * 0.9) && phaseClock >= WALKPAST.minPastSeconds && (shutter || !level.anchor?.('cons_shutter_giles'))) {
              signQuiet();
            }
            return;
          }
          case 'strike':
            if (phaseClock - dt < 0.42 && phaseClock >= 0.42) {
              level.events.emit('conservatory:shutter_impact', {});
              emitSound('stalkerHitMetalRack', strike, 1.2, 0.86);
            }
            if (phaseClock >= 1.25) {
              walkPhase = 'return';
              mover.walk([back], 3.6);
            }
            return;
          case 'return':
            frameStalker(WALKPAST.framePastEase);
            if (mover.done) signQuiet();
            return;
          case 'settle':
            while (radioIndex < RADIO.length && phaseClock >= RADIO[radioIndex]![0]) {
              const bars = RADIO[radioIndex++]![1];
              radio(bars);
              if (bars === 0) emitSound('intercomClick', undefined, 0.85);
            }
            if (phaseClock >= WALKPAST.settle) endWalkpast();
            return;
        }
      };

      const instance: SetPieceInstance = {
        setActors(next) {
          actors = next;
        },
        update(rawDt, cameraFeet) {
          if (disposed) return;
          // Subtracting standing eye height during a crouch puts the contact
          // ray below the floor. The motor stays on the real deck.
          const playerFeet = actors?.playerFeet?.() ?? cameraFeet;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          if (captionTime > 0 && captionTime <= dt) hideCaption();
          else if (captionTime > 0) captionTime -= dt;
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
            if (!reunited && playerFeet && playerFeet.z < -61 && knocks < 0) knocks = 0;
            if (!reunited && knocks >= 0 && knocks < 1.5) {
              const prev = knocks;
              knocks += dt;
              for (const t of [0, 0.32, 0.73]) if (prev <= t && knocks > t) {
                if (t === 0) caption('[Three knocks]');
                level.events.emit('rootworks:knock', {});
                emitSound('metalKnock', { x: 10.5, y: 33, z: -66.5 }, 1.12, 0.85, 10);
              }
              if (knocks >= 1.5) {
                gate('upper', true);
                alongGallery('rootworks_vestibule', false);
                level.events.emit('door:unlock', { id: 'D_C01_B01' });
              }
            }
            if (burnClock < 0) return;
            updateBurn(dt);
            if (burnClock >= 0 && downClock < 0) purr(true);
            return;
          }
          if (state !== 'stealth' && state !== 'tank_blast') return;

          if (caughtEmitted) return;
          if (state === 'stealth' && playerFeet) {
            if (steps.step === 'tank' && !steps.tankReached) updateRoute(dt, playerFeet);
            // Grating carries. The loose tray and hanging rings mark two
            // avoidable contact points. Each can ring only once until left.
            const nearTray = Math.abs(playerFeet.y - 30.8) < 0.4 && Math.abs(playerFeet.x - 20.4) < 0.64 && Math.abs(playerFeet.z + 34.8) < 0.52;
            const nearChain = playerFeet.y < 28.6 && playerFeet.x > 14.7 && playerFeet.x < 17.4 && Math.abs(playerFeet.z + 42) < 0.45;
            if ((nearChain || nearTray) && !clink) {
              const source = nearTray ? { x: 20.4, y: 30.8, z: -34.8 } : { x: 16, y: 27.8, z: -42 };
              emitSound('metalKnock', source, 0.94, 1.24);
              if (carriesTo(source, stalkerPos, (motorTime > 0 && nearChain ? 5 : 12) * hearingScale, nav())) hunter.hear(source);
            }
            clink = nearChain || nearTray;
          }
          if (state === 'stealth' && playerFeet && route === 'filter' && !steps.tankReached &&
              Math.abs(playerFeet.y - valve().y) < 1 && Math.hypot(playerFeet.x - valve().x, playerFeet.z - valve().z) < 3 && steps.reachTank()) {
            hunter.join(STALKER_LOOPS.breaker);
            level.events.emit('conservatory:tank_reached', {});
            level.events.emit('checkpoint:reached', { id: 'cp_conservatory_tank', label: 'Rootworks · Oxygen' });
          }

          // 5. The Stalker. Contact kills the player, never Giles.
          if (caughtEmitted) return;
          mover.update(dt);
          if (hunter.update(dt, state === 'stealth' ? (playerFeet ?? null) : null)) {
            caughtEmitted = true;
            level.events.emit('conservatory:caught', {});
            return;
          }
          setReady(state === 'stealth' && steps.step === 'breaker' && hunter.mode === 'attack');
          placeGlow(steps.dark);
          if ((purrClock -= dt) <= 0) {
            purrClock = 0.1;
            purr(true);
          }
          if (throwClock >= 0 && (throwClock += dt) >= TANK_BLAST.arc) detonateTank(false);
        },
        reset,
        setRagdolls(r) {
          ragdolls = r;
          if (r) return;
          // Its bodies went with the world; it lies as it was.
          fall?.dispose();
          fall = null;
        },
        dispose() {
          if (disposed) return;
          actors = null;
          disposed = true;
          hideCaption();
          if (state === 'reveal_cutscene') {
            radio(null);
            endFrame();
            level.events.emit('conservatory:cutscene', { active: false });
          }
          if (motorTime > 0) pump(false, true);
          purr(false);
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
