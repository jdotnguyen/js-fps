import * as THREE from 'three';
import type { Aabb } from '../../actors/motor.ts';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import { DOME_CONSOLE, DOME_IRRIGATION_VALVE, DOME_O2_MANIFOLD, conservatoryDomeWaypoints } from '../kit/conservatory.ts';
import { hearsFootstep } from './conservatory/hearing.ts';
import { LIFT_CLIMB, liftClimbCues, type LiftClimbCue, type LiftClimbTimeline } from './conservatory/liftClimb.ts';
import { rampMistFog } from './conservatory/mist.ts';
import type { SetPiece, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 3 Conservatory encounter set piece (`conservatoryEncounter`, openspec ep03-conservatory D3,
 * ep03-conservatory-overhaul D8-D9).
 *
 * Manages Beats 4-8 inside `C01_conservatory` (dome centre [4, 32, -40]):
 * - `breather`: the sanctuary. Calm music from the entry; at the clearing Giles and Okafor talk on the bench.
 * - `lift_climb`: the Stalker climbs the hung `LIFT 01` shaft (`conservatory/liftClimb.ts`, D8). The lobby's deck
 *   indicator lights deck by deck with a bang and a cable twang from the shaft, Giles hails on his radio between decks 3
 *   and 5 and gets static back from it, and after Deck 9 the lobby doors are forced open from inside.
 * - `reveal_cutscene`: the walk-past (D9). The Stalker walks out of the lobby and pauses close to Okafor in full light; the
 *   sequence `conservatory_walkpast` frames it, freezes Giles and plays a burst of static from his radio, which the
 *   Stalker snaps toward and stalks past. The piece owns the creature's motion and timing and tells the sequence where it
 *   is through `conservatory:walkpast_beat`.
 * - `stealth`: blind Stalker patrols the wooded pathways; it hears `player:footstep` by floor and gait
 *   (`conservatory/hearing.ts`, ep03-conservatory-overhaul D6); 15 s mist sprinklers mask footsteps (all but a close
 *   sprint) & bulkhead pressurization and white the dome out (`conservatory/mist.ts`, D7); loud noise in quiet windows
 *   alerts the Stalker (one-hit kill on contact).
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
    'conservatory:bark': { id: string };
    /** The lobby's deck indicator (kit `lift_deck_indicator`): light this deck (1-9), 0 for none. */
    'conservatory:lift_deck': { deck: number };
    /** The breather's calm music loop: start it, or fade it out (at the first bang). */
    'conservatory:calm_music': { on: boolean };
    /** The lift doors in the lobby: forced open over `seconds`, or shut (`open: false`); `instant` for a restore. */
    'conservatory:lift_doors': { open: boolean; instant?: boolean };
    'conservatory:walkpast_beat': { beat: WalkpastBeat };
    /** The walk-past sequence played the static burst from Giles's radio (the wiring answers with `radio_heard`). */
    'conservatory:walkpast_static': Record<string, never>;
    /** Where the static burst sounded: Giles's radio. The Stalker snaps toward it. */
    'conservatory:radio_heard': P3;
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
};
/** `C00_lift_lobby`'s floor (world x -6..-2, z -10..-6), with the doors' threshold. */
const LOBBY_BOX = { minX: -6, maxX: -2, minZ: -10.6, maxZ: -5.3 } as const;
/** Where the Stalker starts the shaft, just behind the doors. */
const SHAFT_TOP: P3 = { x: -2.85, y: 32.0, z: -5.4 };
/** Where the Stalker stands once the walk-past has handed off (and after a restore to `stealth`). */
const STEALTH_START_FALLBACK: P3 = { x: -11.0, y: 30.8, z: -36.0 };

/** The bench talk once the player reaches the clearing, then the climb (D8: "after the sanctuary breather"). */
export const BENCH_TALK: ReadonlyArray<{ at: number; line: string }> = [
  { at: 0.0, line: 'cons_giles_walk_02' },
  { at: 8.2, line: 'cons_okafor_bench_01' },
];
export const CLIMB_AFTER_BENCH = 15.5;

/** The walk-past (D9): how close to Okafor the Stalker pauses (m), how long, and its speeds (m/s). */
export const WALKPAST = {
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

      // Patrol on the forest floor only (the walkway is reached by ramps; nav-bound movement is D11's).
      const patrol = conservatoryDomeWaypoints()
        .filter((w) => w.ring === 'forest' || w.ring === 'clearing')
        .map((w) => new THREE.Vector3(w.pos[0] + DOME_CENTER[0], w.pos[1] + DOME_CENTER[1], w.pos[2] + DOME_CENTER[2]));

      const unsubs: Array<() => void> = [];
      let state: ConservatoryState = 'breather';
      let disposed = false;

      // Breather & climb clocks
      let benchClock = -1;
      let benchCursor = 0;
      let climbClock = 0;
      let climbCursor = 0;

      // Walk-past
      let walkPhase: WalkPhase = 'emerge';
      let walkClock = 0;
      let phaseClock = 0;
      let walkRoute: THREE.Vector3[] = [];
      let walkCursor = 0;
      let lurePoint: THREE.Vector3 | null = null;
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

      const placeStalker = (p: P3, visible: boolean): void => {
        stalkerPos.set(p.x, p.y, p.z);
        if (stalker) {
          stalker.root.position.copy(stalkerPos);
          stalker.root.visible = visible;
        }
      };

      /** Send the Stalker to `target`. It roars as it turns, unless it was already hunting (`roar: false`). */
      const alertStalkerTo = (target: P3, duration = 6.0, roar = true): void => {
        alertTarget = new THREE.Vector3(target.x, target.y, target.z);
        alertTimer = duration;
        if (roar) emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 0.8, 1.05);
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
        enterState('cleared', instant);
        if (!instant) {
          emitSound('conservatoryTankExplosion', TANK_WORLD, 1.0);
          emitSound('stalkerCatchRoar', TANK_WORLD, 0.95, 0.88);
          level.events.emit('conservatory:bark', { id: 'cons_giles_04' });
          level.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
        }
      };

      // ---------------------------------------------------------------- breather -> climb -> walk-past

      const startClimb = (): void => {
        benchClock = -1;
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

      /** The doors have given: out it comes, toward the player (D9). */
      const startWalkpast = (): void => {
        walkPhase = 'emerge';
        walkClock = 0;
        phaseClock = 0;
        walkCursor = 0;
        lurePoint = null;
        walkRoute = walkpastRoute(
          [routePoint('lift_lobby_doors'), routePoint('lift_lobby_mid'), routePoint('lift_lobby_exit'), routePoint('lift_lobby_ramp_foot')],
          havePlayer ? lastPlayer : null,
        );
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
        // him, then down into the forest (until the Stalker paths on the nav mesh, D11).
        if (stalkerPos.x > LOBBY_BOX.minX && stalkerPos.x < LOBBY_BOX.maxX && stalkerPos.z > LOBBY_BOX.minZ && stalkerPos.z < LOBBY_BOX.maxZ) {
          const exit = routePoint('lift_lobby_exit');
          const foot = routePoint('lift_lobby_ramp_foot');
          const aside = lastPlayer.x > exit.x ? -1.4 : 1.4;
          const near = new THREE.Vector3().lerpVectors(stalkerPos, lurePoint, 0.5);
          near.set(THREE.MathUtils.clamp(near.x, LOBBY_BOX.minX + 0.6, LOBBY_BOX.maxX - 0.6), stalkerPos.y, THREE.MathUtils.clamp(near.z, LOBBY_BOX.minZ + 0.8, LOBBY_BOX.maxZ - 0.8));
          walkRoute = [near, new THREE.Vector3(exit.x + aside, exit.y, exit.z), new THREE.Vector3(foot.x + aside, foot.y, foot.z), new THREE.Vector3(foot.x + aside, foot.y, foot.z - WALKPAST.beyond)];
        }
        walkCursor = 0;
        walkPhase = 'past';
        phaseClock = 0;
      };

      const endWalkpast = (): void => {
        level.events.emit('conservatory:cutscene', { active: false });
        level.events.emit('conservatory:walkpast_beat', { beat: 'done' });
        level.events.emit('conservatory:bark', { id: 'cons_giles_02' });
        alertTarget = null;
        patrolCursor = 0;
        enterState('stealth');
      };

      // ---------------------------------------------------------------- reset & restore

      const reset = (): void => {
        state = 'breather';
        benchClock = -1;
        benchCursor = 0;
        climbClock = 0;
        climbCursor = 0;
        walkPhase = 'emerge';
        walkRoute = [];
        lurePoint = null;
        mistRemaining = 0;
        pressurizing = false;
        pressurizeTimer = 0;
        pressurized = false;
        tankLureTimer = 0;
        patrolCursor = 0;
        alertTarget = null;
        alertTimer = 0;
        caughtEmitted = false;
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
          ensureStalkerLoaded();
          if (stalker) stalker.root.visible = true;
        } else if (p.state === 'lift_climb') {
          startClimb();
        } else {
          enterState(p.state, true);
        }
      };

      unsubs.push(
        level.events.on('conservatory:entered', () => {
          if (state !== 'breather') return;
          level.events.emit('conservatory:calm_music', { on: true });
          level.events.emit('conservatory:bark', { id: 'cons_giles_01' });
        }),
        level.events.on('conservatory:clearing_reached', () => {
          if (state !== 'breather' || benchClock >= 0) return;
          benchClock = 0;
          benchCursor = 0;
          // A player who ran past the entry trigger still gets the breather's music.
          level.events.emit('conservatory:calm_music', { on: true });
        }),
        level.events.on('conservatory:radio_heard', (p) => lureTo(p)),
        level.events.on('conservatory:mist_toggle', () => {
          if (state !== 'stealth' || mistRemaining > 0) return;
          startMist();
          emitSound('archPass', CONSOLE_WORLD, 0.7, 0.9);
          // The sprinklers are fed through the irrigation valve: it opens with a squeak and a hiss.
          emitSound('conservatoryValveHiss', VALVE_WORLD, 0.75);
        }),
        // Footsteps carry by floor and gait (D6): the walkway is loud, the soil quiet, the mist masks all but a close sprint.
        level.events.on('player:footstep', (step) => {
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
          level.events.emit('conservatory:bark', { id: 'cons_okafor_02' });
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
          // Down a ramp or up onto the walkway: the height follows the ground covered.
          stalkerPos.y += (target.y - stalkerPos.y) * (step / dist);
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
        }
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
          case 'past':
            if (followRoute(WALKPAST.pastSpeed, dt)) {
              walkPhase = 'settle';
              phaseClock = 0;
              level.events.emit('conservatory:walkpast_beat', { beat: 'gone' });
            }
            return;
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

          // 0. The bench talk, then the climb (D8).
          if (state === 'breather' && benchClock >= 0) {
            benchClock += dt;
            while (benchCursor < BENCH_TALK.length && BENCH_TALK[benchCursor]!.at <= benchClock) {
              level.events.emit('conservatory:bark', { id: BENCH_TALK[benchCursor]!.line });
              benchCursor++;
            }
            if (benchClock >= CLIMB_AFTER_BENCH) startClimb();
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

          // 3. Acoustic bright-light blind-Stalker stealth loop
          if (state === 'stealth') {
            if (playerFeet) {
              // Hearing runs on `player:footstep` (above); here only contact.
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
              const rem = moveStalkerToward(alertTarget, 5.2, dt);
              if (rem < 0.6 || alertTimer <= 0) alertTarget = null;
            } else if (patrol.length > 0) {
              const wp = patrol[patrolCursor % patrol.length]!;
              const rem = moveStalkerToward(wp, 2.2, dt);
              if (rem < 0.7) patrolCursor++;
            }
            return;
          }

          // 4. O2 tank purge lure & detonation climax
          if (state === 'tank_blast') {
            tankLureTimer -= dt;
            moveStalkerToward(new THREE.Vector3(tankFront.x, tankFront.y, tankFront.z), 5.6, dt);
            if (tankLureTimer <= 0) {
              detonateTank(false);
            }
          }
        },
        reset,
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
