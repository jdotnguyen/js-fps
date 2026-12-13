import * as THREE from 'three';
import type { CreatureImpact } from '../../actors/creature/impactReport.ts';
import type { P3 } from '../../ai/nav.ts';
import { STALKER_STEP_GAIN } from '../../audio/stalkerAudio.ts';
import type { SoundName } from '../../audio/sounds.ts';
import type { EventName } from '../../core/events.ts';
import type { PropImpact } from '../../physics/interaction.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import type {
  FreightBloodPayload,
  FreightChuteLampPayload,
  FreightControlsPayload,
  FreightGrillePayload,
  FreightGrilleSlamPayload,
  FreightHoistPayload,
  FreightHopperLampPayload,
  FreightLaneCagePayload,
  FreightPowerPayload,
  FreightRackKnockPayload,
  FreightShuttersPayload,
} from '../kit/freight.ts';
import { FREIGHT_BREATH, FREIGHT_FAN, MEZZANINE, hopperLampFallTime } from '../kit/freight.ts';
import type { HallBounds } from './freight/freightCue.ts';
import { FreightHunter } from './freight/freightHunter.ts';
import type { SetPiece, SetPieceInstance, SetPieceLevel, SetPiecePhysics, SetPiecePusher } from './types.ts';

export type FreightStableState = 'arrival' | 'dark_search' | 'power_restored' | 'grille_open' | 'escaped';

export interface FreightSoundCue {
  sound: SoundName;
  /** Where it plays; left out, it plays at the player (a station-wide sound, which never has a position). */
  at?: P3;
  /** The hall's walls, for the echo copies (set by the piece, from the room it is built in). */
  hall?: HallBounds;
  gain?: number;
  refDistance?: number;
  rate?: number;
  duration?: number;
  reverb?: number;
  occlude?: boolean;
  echo?: boolean;
}

export interface FreightCameraDirective {
  active: boolean;
  /** Where the camera stands; left out, it stays at the player's eye and only turns (Cutscene 1, design 11). */
  at?: P3;
  lookAt?: P3;
  shake?: number;
  /** Vertical field of view (degrees) to ease to, a zoom from where it stands; left out, the player's own. */
  fov?: number;
  /** No `lookAt`: the player keeps their own view and may look round, but cannot move (the cabin reveal, design 16). */
  freeLook?: boolean;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'freight:hoist': FreightHoistPayload;
    'freight:grille': FreightGrillePayload;
    'freight:grille_slam': FreightGrilleSlamPayload;
    'freight:controls': FreightControlsPayload;
    'freight:chute_lamp': FreightChuteLampPayload;
    'freight:power': FreightPowerPayload;
    'freight:blood': FreightBloodPayload;
    'freight:lane_cage': FreightLaneCagePayload;
    'freight:hopper_lamp': FreightHopperLampPayload;
    'freight:rack_knock': FreightRackKnockPayload;
    'freight:shutters': FreightShuttersPayload;
    'freight:cutscene1': Record<string, never>;
    'freight:cutscene1_done': Record<string, never>;
    'freight:cutscene2': Record<string, never>;
    /** The shutters are fully up on the Stalker: Josh jumps (his view jolts, and `freight_storage_startle` says his line). */
    'freight:startle': Record<string, never>;
    'freight:cutscene2_done': Record<string, never>;
    'freight:ambience': { preset: 'freight_hall' | 'freight_dark' | 'freight_essential' | null };
    'freight:call': Record<string, never>;
    'freight:backup': Record<string, never>;
    'freight:cancel': Record<string, never>;
    'freight:pa_denied': Record<string, never>;
    'freight:stair_lunge_done': Record<string, never>;
    'freight:pa_power_down': Record<string, never>;
    'freight:camera': FreightCameraDirective;
    'freight:stalker_pose': { active: boolean; at: P3; quiet?: boolean };
    'freight:sound': FreightSoundCue;
    'freight:state': { state: FreightStableState; silent?: boolean };
    'freight:restore': { state: FreightStableState };
    'freight:sync': Record<string, never>;
    'freight:interlock_denied': Record<string, never>;
    'freight:caught': Record<string, never>;
    'freight:catch_finish': Record<string, never>;
  }
}

/**
 * Positions here are world metres where the hall stands in the station (`research_wing`): turned 180° from where it was authored,
 * `(x, z) -> (68 - x, 76 - z)` (ep02-research-wing D4). Compass words are the hall's own, as the ep02-freight-storage
 * design names them: its north is world +z, its east world -x.
 */
const ROOM = 'freight_hall';
const GRAVITY = 9.81;

const BIN_START: P3 = { x: 52.5, y: 4.5, z: 76 };
const BIN_LAND_Y = 0.62;
const HOIST_SOUND_AT: P3 = { x: 52.5, y: 5.6, z: 65.5 };
const BOOTH_PARK_AT: P3 = { x: 42.1, y: 3.35, z: 65.62 };
const BOOTH_RELEASE_AT: P3 = { x: 42.1, y: 3.35, z: 63.98 };
const SWITCH_AT: P3 = { x: 62.8, y: 1.25, z: 60.4 };
const GRILLE_AT: P3 = { x: 66.9, y: 1.6, z: 64 };
/**
 * The gate charge (ep02-freight-followups D8): the bars' hall face, where its shoulder lands, and the flank lanes it may
 * come round by, out of sight of the vestibule behind the east racks: Lane 2 north of them (`freight_gate_lane_n`) and
 * the lane between their south rows (`freight_gate_lane_s`), each to its corner by the grille (`freight_gate_flank_n`,
 * `_s`).
 */
const GATE_FACE: P3 = { x: 66.8, y: 1.3, z: 64 };
const GATE_LANE_N: P3 = { x: 52.6, y: 0, z: 71.1 };
const GATE_FLANK_N: P3 = { x: 63.6, y: 0, z: 71.1 };
const GATE_LANE_S: P3 = { x: 57.2, y: 0, z: 58.9 };
const GATE_FLANK_S: P3 = { x: 63.6, y: 0, z: 58.9 };
/** The longest the charge may take to reach the bars (s) before it gives up. */
const GATE_CHARGE_LIMIT = 20;
const HOPPER_BEACON_AT: P3 = { x: 52.5, y: 2.8, z: 75.1 };
const HOPPER_IMPACT_AT: P3 = { x: 52.5, y: 0.75, z: 76 };
const RACK_A_AT: P3 = { x: 58.2, y: 1.8, z: 61.8 };
/**
 * The one rack knockdown (design 14; ep02-freight-sound-and-escape D3): rack_a hinges on its north rail, so the Stalker
 * runs to the aisle south of it on its way to the opening grille and shoulder-charges its south face. Only that blow
 * brings it down; past the time limit the knock is skipped, the rack stays up and the Stalker goes on to dispatch.
 * rack_b always stays standing.
 */
const RACK_A_KNOCK = {
  approach: { x: 58.2, y: 0, z: 58.8 }, face: { x: 58.2, y: 1.4, z: 60.18 }, limit: 9,
  // Through the raised load's lane and around the dispatch end. The south
  // aisle is blocked from the other end by the tipped cargo.
  via: [
    { x: 58.25, y: 0, z: 63.75 }, { x: 62.75, y: 0, z: 62.25 },
    { x: 65.75, y: 0, z: 60.75 }, { x: 64.26, y: 0, z: 59.22 },
  ],
};

/**
 * Cutscene 1 (design 11, as reworked 2026-12-02): seen from where Josh stands at the grille; the camera only turns and
 * zooms. Neil Ashby crawls out of Lane 2, round row 2's east end into the center aisle, and barely gets out. The
 * Stalker is never in view: it comes along Lane 2 behind row 2, and a work light clamped to row 1
 * (`freight_rack_lamp`) throws its shadow through the sheets in row 2's east bottom bay onto the aisle floor under the
 * fan. It roars, slams round the rack's end (knocking the hopper lamp swinging) and yanks him back by the ankle behind it.
 * There the kill (`freightAnkleDrag`, sequence `freight_storage_cutscene1`) ends and the sequence despawns him: the
 * lights go out, Josh has his controls back, and the drag to the hopper and up the chute is only heard, in the dark,
 * under the one swinging backup lamp. This piece stages the Stalker, holds the shot, puts out the lights that would
 * wash the shadow out (and the hoist worklight, whose shadow the lamp needs), and lays the sound over it.
 */
/** Where the shot looks: between Neil's way out and the floor the shadow crosses. */
const C1_LOOK: P3 = { x: 53.8, y: 0.3, z: 67.2 };
/** The shot's zoom (vertical field of view, degrees) from where Josh stands. */
const C1_FOV = 34;
/** Lane 2's overhead light: it dies as the scene starts, leaving the lamp to light the lane behind row 2. */
const C1_LANE_LIGHT = 'freight_l_nw';
const C1_LAMP = 'freight_rack_lamp';
/** The hoist worklight: out for the scene, so the lamp has its shadow on every tier that has two. */
const C1_WORKLIGHT = 'freight_worklight';
/** The hall's one backup light, dark on mains: it comes on with the blackout, already swinging (`freight_hopper_lamp`). */
const HOPPER_LAMP_LIGHT = 'freight_hopper_lamp';
/**
 * The hall's other backup lamps, swaying in the draft (rad): the north lamp's twin between the four south racks, and two
 * hung from the ceiling beside the Mezzanine's north stair. With the north lamp, the only lights on backup power.
 */
const DRAFT_LAMPS: ReadonlyArray<{ light: string; lamp: string; sway: number }> = [
  { light: 'freight_hopper_lamp_s', lamp: 'south', sway: 0.12 },
  { light: 'freight_stair_lamp_n', lamp: 'stair_n', sway: 0.09 },
];
/** How long the lane light sputters before it goes dark (s). */
const C1_LANE_DIE = 0.7;
/** Row 2's east end, which the Stalker slams round as it takes his ankle. */
const C1_RACK_END: P3 = { x: 54.75, y: 1.0, z: 69.6 };
const C1_HOPPER_FOOT: P3 = { x: 52.5, y: 0.4, z: 74.4 };
const C1_CHUTE_AT: P3 = { x: 52.5, y: 3.2, z: 75.6 };
/** The kill normally ends Cutscene 1 well before this (s); past it the blackout comes anyway. */
const C1_MAX = 12;
/** The slam knocks the hopper lamp north, toward the hopper (rad/s: about a 0.6 rad first swing on its chain). */
const C1_LAMP_KICK = 1.45;
/** Once knocked, the lamp keeps swinging at least this wide (rad) whenever the hall is restored past Cutscene 1. */
const C1_LAMP_SWAY = 0.3;
/**
 * The blackout, from the moment the Stalker has him (s): the whole hall shuts down at once, the Station PA (its own
 * chime, then the line) reports the failure in the dark, and only once it has finished the backup relay clunks the hanging
 * lamps on, flickering a moment before they hold. `C1_BACKUP_AT` is the latest it comes (the chime and the clip run about
 * 6.8 s); the line ending brings it forward to `C1_BACKUP_AFTER_PA` s after.
 */
const C1_PA_AT = 4.8;
const C1_BACKUP_AT = C1_PA_AT + 8.4;
const C1_BACKUP_AFTER_PA = 0.9;
/** How long the backup lamps flicker before they hold steady (s). */
const C1_BACKUP_FLICKER = 1.4;
/** After Josh tries the locked grille: the buzzer and the PA's denial run (s), then a crash in the hall turns the camera. */
const C1_CRASH_TIMEOUT = 9;
/** The lane cage, where the crash is heard (it is shoved aside as the camera turns). */
const C1_CRASH_AT: P3 = { x: 61.1, y: 1.0, z: 71.1 };
type DarkCue = { t: number; sound: SoundName; at: P3; gain: number };
/**
 * After the blackout, heard only (s from the blackout): the drag from behind row 2 east along Lane 2, round to the
 * hopper's foot, the scrape up its steel and the last crunch and growl up the chute.
 */
const C1_DARK_DRAG: readonly DarkCue[] = [
  { t: 0.35, sound: 'freightBodyDrag', at: { x: 54.6, y: 0.2, z: 70.4 }, gain: 2.1 },
  { t: 0.9, sound: 'stalkerLowGrowl', at: { x: 54.2, y: 1.4, z: 71 }, gain: 2.1 },
  { t: 2.6, sound: 'freightHopperScrape', at: C1_HOPPER_FOOT, gain: 2.2 },
  { t: 3.8, sound: 'stalkerBodyCrunch', at: C1_CHUTE_AT, gain: 2.8 },
];

/**
 * Cutscene 2, the cabin reveal (design 16, replacing design 13's fan-pool kill), from `01 RESTORE POWER / PARK HOIST`:
 * the breaker, a roar in the dark (the noise drew it), the catwalk edge spotlights flicker up (the fan and its light stay off), and the cabin's shutters roll up
 * from the bottom on the Stalker standing on the catwalk at the glass, a metre from Josh: claws, chest, then its face, and
 * one hit. It stands there, breathing, head tilting, sniffing, looking straight at him, and never touches the glass. Then
 * the hoist motor starts across the hall; its head snaps to the sound, it jumps off the unrailed catwalk and drops out of sight, and the
 * hoist lifts the container out of Lane 3. Josh jumps as the shutters finish rolling up (`R_SHUTTERS_UP`). He can look round
 * the whole time but not move (`R_FREE` s in all); then his two lines (`freight_storage_cutscene2`). Times are seconds from the lever.
 */
const R_ROAR = 0.4;
const R_SPOTS = 0.8;
const R_SHUTTERS = 1.1;
/** Where the Stalker stands on the catwalk, facing the glass (the hunter's yaw, atan2(dx, dz): east). */
/**
 * Its snout reaches about 0.4 m past its head bone (measured with the real model: bone 0.53 m east of its root, snout 0.9 m),
 * so the root stands 0.9 m back from the shutters' slats (x 42.54) and its head never goes through the window.
 */
const REVEAL_AT: P3 = { x: 43.6, y: MEZZANINE.deckY, z: 65 };
const REVEAL_YAW = -Math.PI / 2;
/** Its face's height: the hit lands as the shutters' bottom edge clears it. */
const REVEAL_FACE_Y = 4.45;
const R_HIT = R_SHUTTERS + (MEZZANINE.shutterRoll * (REVEAL_FACE_Y - MEZZANINE.window.sill)) / (MEZZANINE.window.head - MEZZANINE.window.sill);
/** The shutters are fully up: Josh startles. */
const R_SHUTTERS_UP = R_SHUTTERS + MEZZANINE.shutterRoll;
/** The stare, then the hoist motor; the head snaps to it, the vault, and Josh moves again as it drops out of sight. */
const R_STARE = FREIGHT_BREATH.hold;
const R_HOIST = R_SHUTTERS_UP + R_STARE;
const R_VAULT = R_HOIST + 0.65;
const R_FREE = R_VAULT + 0.75;
/** The hoist's sweep to its reveal pose (`freight_hoist`), after which it parks and the grille interlock clears (s). */
const HOIST_SWEEP = 3.8;
/** Where the roar comes from: out in the dark of the hall, toward the east racks. */
const REVEAL_ROAR_AT: P3 = { x: 48.5, y: 1.6, z: 66.6 };
/** The window, where the shutters roll and the hit sits. */
const CABIN_WINDOW_AT: P3 = { x: 42.45, y: 4.1, z: 64.8 };
/** Josh's head at the console, where it looks. */
const CONSOLE_HEAD_AT: P3 = { x: 41.65, y: 3.85, z: 64.8 };
/** The jump: it turns from the glass, leaps clear off the open catwalk edge and drops to the hall floor below (s from R_VAULT). */
const REVEAL_VAULT: ReadonlyArray<{ t: number; at: P3; yaw?: number }> = [
  { t: 0.18, at: REVEAL_AT, yaw: Math.PI / 2 },
  { t: 0.42, at: { x: 44.35, y: 2.55, z: 65 } },
  { t: 0.65, at: { x: 44.85, y: 1.4, z: 65.05 } },
  { t: 0.9, at: { x: 45.2, y: 0, z: 65.1 } },
  { t: 1.15, at: { x: 45.4, y: 0, z: 65.2 } },
];

/**
 * The north stair's descent (ep02-freight-sound-and-escape D3, replacing design 16's scripted lunge and Knockdown #2): as
 * Josh first goes down, the stair lamp's chain (strained since the Cutscene 1 roar) snaps and the lamp crashes to the
 * floor beside the stair, glowing low where it lies. That crash is a real noise: the Stalker lunges at it if it is right
 * there, or comes for it from wherever it is, unless a stronger lure holds it. It searches, falls still to listen, and
 * withdraws to dispatch. Nothing protects Josh once he is off the safe upper flight, and nothing falls after it.
 */
const STAIR_LAMP = { light: 'freight_stair_lamp_n', lamp: 'stair_n' } as const;
/** The stair lamp's ceiling plate and chain (its piece in `freight_hall`), and where it lands. */
const STAIR_LAMP_AT: P3 = { x: 42.75, y: FREIGHT_FAN.ceilingY - 0.05, z: 71 };
const STAIR_LAMP_DROP = 2.4;
// Clear of the stair's hall-side rail (x 41.57) by a metre, so the Stalker coming for it never reaches over the rail (D5).
const STAIR_CRASH_AT: P3 = { x: 42.6, y: 0.25, z: 71 };
const S_LAND = hopperLampFallTime(FREIGHT_FAN.ceilingY - 0.1, STAIR_LAMP_DROP);
/**
 * How long after the crash (s) Josh's "It went for the noise" can still follow its investigation: only once it was seen to
 * search the crash and then moved off on its own; drawn away by anything first, or never come, and he says nothing.
 */
const STAIR_WATCH_LIMIT = 30;
/**
 * The Stalker's own pusher (stalker-weight-and-clearance D7): its body's radius plus the player pusher's margin, its
 * standing height and its crouched height (m). Each flail swing throws what lies within `SWING_REACH` m of the claw along
 * the swing, at `SWING_STRENGTH` times a walker's knock.
 */
const STALKER_PUSHER = { radius: 0.72 + 0.12, height: 1.85, crouched: 1.75 } as const;
const SWING_REACH = 1.1;
const SWING_STRENGTH = 2.4;
/** What its fallen light is worth, lying on the floor (of the lamp's full power). */
const FALLEN_LAMP_POWER = 0.3;

// Partial power: the fan and its light stay off; three spotlights along the edge of the catwalk flicker on and steady.
const FAN_LIGHT = 'freight_fan_light';
const CATWALK_SPOTS = ['freight_catwalk_spot_1', 'freight_catwalk_spot_2', 'freight_catwalk_spot_3', 'freight_cabin_up_1', 'freight_cabin_up_2'] as const;
const SPOT_FLICKER_DURATION = 0.85;

const GRILLE_OPEN_DURATION = 1.65;
const CHUTE_WARN_DURATION = 1.1;
const CHUTE_COOLDOWN_DURATION = 4.6;
const CATCH_CUTSCENE_DURATION = 1.55;

/** Calm exit vestibule behind the raised grille. */
function inExitVestibule(p: Readonly<P3>): boolean {
  return p.x >= 67.35 && p.x <= 78 && p.z >= 62.5 && p.z <= 65.5;
}

/**
 * Out of the hunting ground (ep02-freight-followups D10): neither in the hall (its 32 x 24 m floor, x 38-70, z 54-78) nor
 * in the freight corridor behind its jammed inner door (x 70-82, z 70-74), so back in the wing or on past the grille.
 */
function outsideHuntArea(p: Readonly<P3>): boolean {
  const inHall = p.x >= 38 && p.x <= 70 && p.z >= 54 && p.z <= 78;
  const inCorridor = p.x >= 70 && p.x <= 82 && p.z >= 70 && p.z <= 74;
  return !inHall && !inCorridor;
}

/** Player is standing elevated on the Mezzanine deck or upper stairs. */
function onMezzanine(p: Readonly<P3>): boolean {
  return p.y >= 1.35;
}

/**
 * A hard hit while the Stalker charges (design 15): a loud metal impact at the contact point, and sparks off anything
 * but rubber or water. The point is lifted to body height, since the capsule's contact sits at its feet.
 */
export function freightImpactCues(hit: CreatureImpact): {
  sound: FreightSoundCue;
  sparks: { x: number; y: number; z: number; strong: boolean } | null;
} {
  const at: P3 = { x: hit.point.x, y: Math.max(0.6, Math.min(2.2, hit.point.y > 0.05 ? hit.point.y : 1.3)), z: hit.point.z };
  return {
    sound: {
      sound: 'stalkerHitMetalRack',
      at,
      gain: Math.min(4.6, 3.0 + Math.max(0, hit.speed - 2) * 0.4),
      reverb: 0.86,
      occlude: false,
      echo: true,
    },
    sparks: hit.surface === 'rubber' || hit.surface === 'water' ? null : { x: at.x, y: at.y, z: at.z, strong: true },
  };
}

export type FreightHunterLoader =(baseUrl: string) => Promise<Stalker | null>;

const defaultHunterLoader: FreightHunterLoader = async (baseUrl) => {
  if (typeof window === 'undefined') return null;
  return (await import('../../render/fx/stalker.ts')).loadStalker(baseUrl);
};

/**
 * Episode 02 Freight Storage (ep02-freight-sound-and-escape D1–D5).
 *  1) Josh calls for Neil. The dispatch PA finishes before the cage breaks and the drag begins.
 *  2) Backup lights guide the safe crossing to the mezzanine.
 *  3) Essential power reveals the Stalker. The hoist draws it away and clears the interlock when parked.
 *  4) The grille draws it toward dispatch via rack A. The lamp, throws and footsteps compete for its attention.
 *     Reaching the vestibule closes the grille. The Stalker can still strike the locked bars.
 */
export function createFreightStorage(loadModel: FreightHunterLoader = defaultHunterLoader): SetPiece {
  return {
    id: 'freightStorage',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const room = level.roomGroup(ROOM);
      if (!room) return null;

      const anchor = (id: string, fallback: P3): P3 => {
        const a = level.anchor?.(id);
        return a ? { x: a.pos.x, y: a.pos.y, z: a.pos.z } : fallback;
      };

      const stalkerHome = anchor('freight_stalker_start', { x: 46.5, y: 0, z: 59.2 });
      const stalkerPatrol = anchor('freight_patrol', { x: 53.5, y: 0, z: 64.9 });
      const grilleTarget = anchor('freight_grille_target', { x: 65.4, y: 0, z: 64 });
      const hopperTarget = anchor('freight_hopper', { x: 52.5, y: 0, z: 74.5 });
      // Kill staging (design 11, 13): where the Stalker waits for each cutscene's kill, facing its victim. Cutscene 1: in
      // Lane 2 behind row 2, facing east toward the cage he crawls out of (the hunter's yaw: atan2(dx, dz)).
      const c1StalkerAt = anchor('freight_c1_stalker', { x: 57, y: 0, z: 71 });
      const c1GrabAt = anchor('freight_c1_grab', { x: 54.4, y: 0, z: 69.9 });
      const c1StalkerYaw = -Math.PI / 2;
      const gateFlanks = [
        [anchor('freight_gate_lane_n', GATE_LANE_N), anchor('freight_gate_flank_n', GATE_FLANK_N)],
        [anchor('freight_gate_lane_s', GATE_LANE_S), anchor('freight_gate_flank_s', GATE_FLANK_S)],
      ];

      // The hall's walls where it stands in this level (D6): echo copies play from them, not from authored constants.
      const hallBox = new THREE.Box3().setFromObject(room);
      const hall: HallBounds = { x0: hallBox.min.x, x1: hallBox.max.x, z0: hallBox.min.z, z1: hallBox.max.z };

      const playSound = (cue: FreightSoundCue): void => {
        level.events.emit('freight:sound', { ...cue, hall });
      };

      let act: FreightStableState = 'arrival';
      let hoistState: FreightControlsPayload['hoist'] = 'idle';
      let grilleState: FreightControlsPayload['grille'] = 'locked';
      let grilleTimer = 0;
      let escaped = false;

      // Cutscene 1: Neil's crawl -> the roar and the ankle yank -> blackout, and the drag heard in the dark.
      let dragActive = false;
      let dragTime = 0;
      /** Counting down from Josh's try at the grille to the crash that starts the scene (s); below 0 when none is pending. */
      let crashTimer = -1;
      /** The latest the backup lamps come on, counted from the blackout (s), and the countdown of their flicker. */
      let backupAt = C1_BACKUP_AT;
      let backupSteadyIn = -1;
      /** Counting down the lane light's and the lamp's sputter to dark (s); below 0 when not dying. */
      let laneDieTimer = -1;
      /** Time since the blackout while the drag is heard in the dark (s), and the next of its cues; below 0 when silent. */
      let arrivalTime = 0;
      let radioPlayed = false;
      let shifted = false;
      let ran = false;
      let shelfCooldown = 0;
      let closing = -1;
      let nextStep = 0;
      let nextCry = 0;
      let darkDragTime = -1;
      let darkDragNext = 0;

      // Cutscene 2: the cabin reveal (time from the lever, and which beats have played), then the hoist parking.
      let revealActive = false;
      let revealTime = 0;
      let revealBeat = 0;
      let hoistParkTimer = -1;
      let spotFlickerTimer = -1;
      // The north stair's falling lamp (time from the trigger, and which beats have played); it never holds the hunt.
      let stairActive = false;
      let stairTime = 0;
      let stairBeat = 0;
      /** The lamp falls once per attempt (a restore re-arms it). */
      let stairTried = false;
      /** Seconds since the crash while waiting to see the Stalker search it and move off (below 0: not watching). */
      let stairWatch = -1;
      /** It has been seen searching or listening at the crash. */
      let stairReached = false;

      // The one rack knockdown (Rapier physics cargo spill), only on the Stalker's actual blow.
      let rackAKnocked = false;

      // Catch cutscene: guttural roar lunge before Death Overlay.
      let catchActive = false;
      let caughtDead = false;
      let catchTime = 0;
      let catchCamAt: P3 = { x: 58, y: 1.7, z: 65 };
      let catchLookAt: P3 = { x: 57, y: 1.4, z: 65 };

      // Reject chute drop & rearm cycle.
      let chutePhase: 'idle' | 'warning' | 'falling' | 'cooldown' = 'idle';
      let chuteTimer = 0;
      let binY = BIN_START.y;
      let binVy = 0;

      let lastPlayerFeet: P3 | null = null;
      let disposed = false;
      /** Physical interaction, once loaded and switched on (D7): the Stalker shoves and throws props only with it. */
      let physics: SetPiecePhysics | null = null;
      let stalkerPusher: SetPiecePusher | null = null;
      const dropPusher = (): void => {
        stalkerPusher?.destroy();
        stalkerPusher = null;
      };

      const hunter = level.navGraph
        ? new FreightHunter(
            {
              scene: room,
              nav: () => level.navGraph!(),
              ...(level.colliders ? { colliders: level.colliders } : {}),
              home: stalkerHome,
              patrol: stalkerPatrol,
              grille: grilleTarget,
              baseUrl: level.baseUrl ?? '/',
              ...(level.seen ? { seen: (centre: P3, radius: number) => level.seen!(centre, radius) } : {}),
              ...(level.lightAt ? { lightAt: (p: P3) => level.lightAt!(p) } : {}),
              onStep: (at, kind) => {
                if (disposed || revealActive) return;
                if (hunter?.state === 'orient' || nextStep > 0) return;
                nextStep = 0.14;
                const bounding = hunter?.state === 'investigate' || hunter?.state === 'knock' || hunter?.state === 'gate_charge';
                if (!bounding && !escaped && shelfCooldown <= 0 && lastPlayerFeet && Math.hypot(at.x - lastPlayerFeet.x, at.z - lastPlayerFeet.z) < 6) {
                  shelfCooldown = 5;
                  playSound({ sound: 'freightShelf', at: { ...at, y: 1 }, refDistance: 2, gain: 0.8, reverb: 0.3 });
                }
                const sound: SoundName =
                  kind === 'hand'
                    ? 'stalkerHandSlamConcrete'
                    : bounding
                      ? 'stalkerStepBoundConcrete'
                      : 'stalkerStepProwlConcrete';
                playSound({
                  sound,
                  at: { x: at.x, y: at.y, z: at.z },
                  // Match the Freight roar trim. Raw concrete attacks used to overshoot
                  // the master limiter by 4 dB even at the default listening level.
                  gain: 0.36 * (kind === 'hand' ? STALKER_STEP_GAIN.hand : bounding ? STALKER_STEP_GAIN.bound : STALKER_STEP_GAIN.prowl),
                  reverb: 0.55,
                  occlude: false,
                  echo: false,
                });
              },
              onCue: (cue, at) => {
                if (disposed || revealActive) return;
                // The search and head-snap cues stay quiet: the sniffing reads through the purr bed, a snap is silent.
                if (cue === 'snap' || cue === 'charge' || cue === 'bound') return;
                if (nextCry > 0 && cue !== 'search') return;
                nextCry = cue === 'coil' ? 0.65 : 1.6;
                if (cue === 'search' || cue === 'coil') {
                  playSound({ sound: cue === 'coil' ? 'freightCoil' : 'freightListen', at: { ...at },
                    refDistance: 4.5, gain: cue === 'coil' ? 1.45 : 0.7, reverb: 0.28, echo: false, occlude: false });
                  return;
                }
                const swing = cue === 'armSwing' || cue === 'strike';
                const sound: SoundName = swing ? 'stalkerArmSwing' : 'stalkerSnarl';
                const gain = swing ? 2 : 2.5;
                playSound({
                  sound,
                  at: { x: at.x, y: at.y, z: at.z },
                  gain,
                  reverb: 0.88,
                  occlude: false,
                  echo: true,
                });
              },
              onSwing: (claw, dir) => {
                if (disposed || !physics) return;
                physics.knock(claw, dir, SWING_REACH, SWING_STRENGTH, new Set<string>(), 'swing');
              },
              onImpact: (hit) => {
                if (disposed || revealActive || dragActive || escaped) return;
                if (hunter?.state === 'knock' && Math.hypot(hit.point.x - RACK_A_AT.x, hit.point.z - RACK_A_AT.z) < 3) return;
                const { sound, sparks } = freightImpactCues(hit);
                playSound(sound);
                if (sparks) level.events.emit('light:sparks' as EventName, sparks as never);
              },
              onDistractRoar: (at) => {
                if (disposed || revealActive) return;
                playSound({
                  sound: 'stalkerDistractRoar',
                  at: { x: at.x, y: at.y + 1.4, z: at.z },
                  gain: 1.6,
                  reverb: 0.55,
                  occlude: false,
                  echo: true,
                });
              },
              onAlertShriek: (at) => {
                if (disposed || revealActive) return;
                const cue: FreightSoundCue = {
                  sound: 'stalkerAlertShriek',
                  at: { x: at.x, y: at.y + 1.5, z: at.z },
                  gain: 1.4, reverb: 0.55, occlude: false, echo: true,
                };
                // Let the player hear which object drew it before the answering call.
                if (hunter?.focusKind === 'hopper' || hunter?.focusKind === 'lamp') pendingSounds.push({ in: 0.35, cue });
                else playSound(cue);
              },
              onCatch: () => {
                if (disposed || escaped || catchActive || caughtDead || act === 'arrival' || act === 'dark_search') return;
                catchActive = true;
                catchTime = 0;
                const p = lastPlayerFeet ?? { x: 62, y: 0, z: 64 };
                const s = hunter?.position ?? { x: p.x - 1.2, y: 0, z: p.z };
                const dx = s.x - p.x;
                const dz = s.z - p.z;
                const len = Math.max(0.01, Math.hypot(dx, dz));
                const closeAt: P3 = { x: p.x + (dx / len) * 1.15, y: 0, z: p.z + (dz / len) * 1.15 };
                hunter?.stageCatch(closeAt, p);
                catchCamAt = { x: p.x, y: p.y + 1.58, z: p.z };
                catchLookAt = { x: closeAt.x, y: 1.48, z: closeAt.z };
                level.events.emit('freight:camera', { active: true, at: catchCamAt, lookAt: catchLookAt, shake: 0.2 });
                playSound({ sound: 'stalkerCatchRoar', at: catchLookAt, gain: 4.6, reverb: 0.42, occlude: false, echo: false });
                level.events.emit('freight:caught', {});
              },
            },
            loadModel,
          )
        : null;

      const emitControls = (denied = false): void => {
        level.events.emit('freight:controls', {
          hoist: hoistState,
          grille: grilleState,
          ...(denied ? { denied: true } : {}),
        });
      };

      /** Essential systems only: backup lighting stays, the fan and its light stay off, and the catwalk edge spotlights come up. */
      const essentialPower = (instant: boolean): void => {
        level.events.emit('freight:power', { on: false, ...(instant ? { instant: true } : {}) });
        level.setLight?.(FAN_LIGHT, 'steady', undefined, 0);
        spotFlickerTimer = instant ? -1 : SPOT_FLICKER_DURATION;
        const pat = instant ? 'steady' : 'flicker';
        for (const id of CATWALK_SPOTS) level.setLight?.(id, pat, undefined, 1);
      };

      /** Mains (`on`) or full backup: the fan light follows the station and the auxiliary catwalk spots stay off. */
      const stationPower = (on: boolean, instant: boolean): void => {
        level.events.emit('freight:power', { on, ...(instant ? { instant: true } : {}) });
        spotFlickerTimer = -1;
        level.setLight?.(FAN_LIGHT, 'steady', undefined, on ? 1 : 0);
        for (const id of CATWALK_SPOTS) level.setLight?.(id, 'off', undefined, 0);
      };

      const cancelCutscenes = (): void => {
        dragActive = false;
        dragTime = 0;
        crashTimer = -1;
        backupSteadyIn = -1;
        darkDragTime = -1;
        darkDragNext = 0;
        revealActive = false;
        revealTime = 0;
        revealBeat = 0;
        hoistParkTimer = -1;
        stairActive = false;
        stairTime = 0;
        stairBeat = 0;
        stairWatch = -1;
        stairReached = false;
        catchActive = false;
        caughtDead = false;
        catchTime = 0;
        // A delayed sound from a scene a load cut short never plays into the restored hall (ep02-freight-sound-and-escape).
        pendingSounds.length = 0;
        arrivalTime = 0;
        radioPlayed = shifted = ran = false;
        shelfCooldown = 0;
        closing = -1;
        nextStep = nextCry = 0;
        level.events.emit('freight:cancel', {});
        level.events.emit('freight:breath', { time: -1 });
        level.events.emit('freight:camera', { active: false });
      };

      const applyStableState = (state: FreightStableState, silent = true): void => {
        dropPusher();
        cancelCutscenes();
        act = state;
        grilleTimer = 0;
        rackAKnocked = false;
        stairTried = false;
        chutePhase = 'idle';
        chuteTimer = 0;
        binY = BIN_START.y;
        binVy = 0;
        level.setPropTransform?.('freight_bin', BIN_START, 0);
        level.events.emit('freight:chute_lamp', { state: 'idle' });
        level.events.emit('freight:rack_knock', { id: 'rack_a', knocked: false, instant: true });
        level.events.emit('freight:rack_knock', { id: 'rack_b', knocked: false, instant: true });
        // The cabin's shutters stay down until Cutscene 2 rolls them up.
        level.events.emit('freight:shutters', { open: state !== 'arrival' && state !== 'dark_search', instant: true });
        // Lane 2's light and the hoist worklight as Cutscene 1 found them; the rack lamp only lights the hall until then.
        laneDieTimer = -1;
        level.setLight?.(C1_LANE_LIGHT, 'steady');
        level.setLight?.(C1_WORKLIGHT, 'steady');
        level.setLight?.(C1_LAMP, state === 'arrival' ? 'steady' : 'off');
        // The hopper lamp hangs still and dark until Cutscene 1 knocks it and the mains fail; it swings, lit, from then on.
        level.setLight?.(HOPPER_LAMP_LIGHT, state === 'arrival' ? 'off' : 'steady');
        for (const d of DRAFT_LAMPS) level.setLight?.(d.light, state === 'arrival' ? 'off' : 'steady');
        if (state === 'arrival') level.events.emit('freight:hopper_lamp', { still: true });
        else {
          level.events.emit('freight:hopper_lamp', { lamp: 'north', sway: C1_LAMP_SWAY });
          for (const d of DRAFT_LAMPS) level.events.emit('freight:hopper_lamp', { lamp: d.lamp, sway: d.sway });
        }

        if (state === 'arrival') {
          hoistState = 'idle';
          grilleState = 'locked';
          escaped = false;
          stationPower(true, true);
          level.events.emit('freight:ambience', { preset: null });
          level.events.emit('freight:blood', { visible: false });
          level.events.emit('freight:lane_cage', { smashed: false, instant: true });
          level.events.emit('freight:hoist', { pose: 'arrival', instant: true });
          level.events.emit('freight:grille', { open: false, instant: true });
          emitControls();
          hunter?.reset(false);
          hunter?.setDormant(true);
          level.events.emit('freight:stalker_pose', { active: false, at: stalkerHome });
          level.events.emit('freight:state', { state: 'arrival', silent });
          return;
        }

        if (state === 'dark_search') {
          hoistState = 'idle';
          grilleState = 'locked';
          escaped = false;
          stationPower(false, true);
          level.events.emit('freight:ambience', { preset: 'freight_dark' });
          level.events.emit('freight:blood', { visible: true });
          level.events.emit('freight:lane_cage', { smashed: true, instant: true });
          level.events.emit('freight:hoist', { pose: 'arrival', instant: true });
          level.events.emit('freight:grille', { open: false, instant: true });
          emitControls();
          hunter?.reset(false);
          hunter?.setDormant(true);
          level.events.emit('freight:stalker_pose', { active: false, at: stalkerHome });
          level.events.emit('freight:state', { state: 'dark_search', silent });
          return;
        }

        if (state === 'power_restored') {
          hoistState = 'parked';
          grilleState = 'ready';
          escaped = false;
          essentialPower(true);
          level.events.emit('freight:ambience', { preset: 'freight_essential' });
          level.events.emit('freight:blood', { visible: true });
          level.events.emit('freight:lane_cage', { smashed: true, instant: true });
          level.events.emit('freight:hoist', { pose: 'parked', instant: true });
          level.events.emit('freight:grille', { open: false, instant: true });
          emitControls();
          hunter?.reset(false);
          hunter?.wakeToProwl();
          level.events.emit('freight:state', { state: 'power_restored', silent });
          return;
        }

        if (state === 'grille_open') {
          hoistState = 'parked';
          grilleState = 'open';
          escaped = false;
          essentialPower(true);
          level.events.emit('freight:ambience', { preset: 'freight_essential' });
          level.events.emit('freight:blood', { visible: true });
          level.events.emit('freight:lane_cage', { smashed: true, instant: true });
          level.events.emit('freight:hoist', { pose: 'parked', instant: true });
          level.events.emit('freight:grille', { open: true, instant: true });
          emitControls();
          hunter?.reset(true);
          level.events.emit('freight:state', { state: 'grille_open', silent });
          return;
        }

        // escaped: the grille has closed behind Josh in the exit vestibule.
        hoistState = 'parked';
        grilleState = 'locked';
        escaped = true;
        essentialPower(true);
        level.events.emit('freight:ambience', { preset: null });
        level.events.emit('freight:blood', { visible: true });
        level.events.emit('freight:lane_cage', { smashed: true, instant: true });
        level.events.emit('freight:hoist', { pose: 'parked', instant: true });
        level.events.emit('freight:grille', { open: false, instant: true });
        emitControls();
        // After the escape it is at rest (ep02-breach-hide-polish D6): a load there, at the service corridor's checkpoint
        // or later, finds the hall quiet.
        hunter?.reset(true);
        hunter?.setDormant(true);
        level.events.emit('freight:stalker_pose', { active: false, at: stalkerHome });
        level.events.emit('freight:state', { state: 'escaped', silent });
      };

      // Act 1 -> Cutscene 1 (design 11): the PA denial, a crash in the hall, then Neil Ashby's crawl and the ankle drag (a kill), then blackout.
      const onTryExitTrigger = (): void => {
        if (grilleState === 'open' || grilleState === 'opening' || dragActive || revealActive) return;
        // The grille's motor strains against the lock, stalls, and the panel buzzes its refusal.
        playSound({ sound: 'freightGrilleDenied', at: GRILLE_AT, gain: 0.75, duration: 0.5, reverb: 0.22, occlude: false, echo: false });
        if (act !== 'arrival') return;
        dragActive = true;
        dragTime = 0;
        crashTimer = C1_CRASH_TIMEOUT;
        level.events.emit('freight:pa_denied', {});
      };

      /**
       * The crash that gets Josh's attention: the lane cage is thrown aside with a loud smash, the control is taken (the
       * cutscene's black bars slide in) and the camera turns onto Neil crawling out.
       */
      const startCutscene1 = (): void => {
        playSound({ sound: 'freightCageSmash', at: C1_CRASH_AT, gain: 3, reverb: 0.6, occlude: false, echo: true });
        level.events.emit('freight:lane_cage', { smashed: true });
        hunter?.stageForKill(c1StalkerAt, c1StalkerYaw);
        hunter?.hideBehindRack();
        level.setLight?.(C1_LANE_LIGHT, 'dying');
        laneDieTimer = C1_LANE_DIE;
        level.setLight?.(C1_WORKLIGHT, 'off');
        level.setLight?.(C1_LAMP, 'steady');
        // No `at`: the camera stays where Josh stands at the grille, and turns and zooms onto the way out.
        level.events.emit('freight:camera', { active: true, lookAt: C1_LOOK, fov: C1_FOV });
        level.events.emit('freight:cutscene1', {});
      };

      /**
       * Cutscene 1 is over the moment the Stalker has him (the kill ends at the yank and the sequence despawns him): Josh's
       * controls back, blackout under the one swinging lamp, the Stalker gone back to sleep, and the drag heard in the dark.
       */
      const endCutscene1 = (): void => {
        if (!dragActive) return;
        dragActive = false;
        act = 'dark_search';
        darkDragTime = 0;
        darkDragNext = 0;
        backupAt = C1_BACKUP_AT;
        hunter?.setDormant(true);
        level.events.emit('freight:stalker_pose', { active: false, at: stalkerHome });
        level.events.emit('freight:camera', { active: false });
        level.events.emit('freight:lane_cage', { smashed: true, instant: true });
        level.events.emit('freight:blood', { visible: true });
        level.setLight?.(C1_WORKLIGHT, 'steady');
        level.setLight?.(C1_LAMP, 'off');
        stationPower(false, false);
        // Pitch dark until the backup relay (C1_BACKUP_AT); the other lamps are already swaying in the draft.
        for (const d of DRAFT_LAMPS) level.events.emit('freight:hopper_lamp', { lamp: d.lamp, sway: d.sway });
        level.events.emit('freight:ambience', { preset: 'freight_dark' });
        // Station-wide: heard at Josh at full loudness wherever he stands, never placed at the ceiling (D4).
        playSound({ sound: 'stationShutdownSlam', gain: 1.45, reverb: 0.5, occlude: false, echo: false });
        pendingSounds.push({ in: 0.17, cue: { sound: 'powerDown', gain: 1.1, reverb: 0.45 } });
        level.events.emit('freight:state', { state: 'dark_search', silent: false });
      };

      // Act 2/3 -> Cutscene 2 (design 12, 16): the breaker, a roar, the fan and its light, and the cabin reveal.
      const onParkTrigger = (): void => {
        if (hoistState !== 'idle' || revealActive || dragActive) return;
        if (darkDragTime >= 0 || backupSteadyIn >= 0) {
          darkDragTime = backupSteadyIn = -1;
          level.setLight?.(HOPPER_LAMP_LIGHT, 'steady');
          for (const d of DRAFT_LAMPS) level.setLight?.(d.light, 'steady');
        }
        pendingSounds.length = 0;
        hoistState = 'sweeping';
        emitControls();
        playSound({ sound: 'breakerClunk', at: BOOTH_PARK_AT, gain: 0.9, reverb: 0.15, occlude: false, echo: false });
        level.events.emit('freight:ambience', { preset: 'freight_essential' });
        level.events.emit('freight:blood', { visible: true });
        level.events.emit('freight:lane_cage', { smashed: true, instant: true });
        revealActive = true;
        revealTime = 0;
        revealBeat = 0;
        // Behind the shutters, at the glass, looking in at him.
        hunter?.stageScripted(REVEAL_AT, REVEAL_YAW);
        hunter?.lookAt(CONSOLE_HEAD_AT);
        // Look only (about R_FREE s): his own view, no movement.
        level.events.emit('freight:camera', { active: true, freeLook: true });
        level.events.emit('freight:cutscene2', {});
      };

      const breath = (t: number, sound: SoundName, gain: number, rate = 1) => ({
        at: R_SHUTTERS_UP + t,
        run: () => playSound({ sound, at: CABIN_WINDOW_AT, gain, rate, refDistance: 3, reverb: 0.1, occlude: false, echo: false }),
      });
      /** The reveal's beats, in order, as their times come up. */
      const revealBeats: ReadonlyArray<{ at: number; run(): void }> = [
        {
          // The breaker noise carried: something answers from the dark of the hall.
          at: R_ROAR,
          run: () => playSound({ sound: 'stalkerDistractRoar', at: REVEAL_ROAR_AT, gain: 1.2, reverb: 0.6, occlude: false, echo: true }),
        },
        // Essential power only: the hall stays on backup; the catwalk edge spotlights flicker up while the fan stays off.
        { at: R_SPOTS, run: () => essentialPower(false) },
        {
          at: R_SHUTTERS,
          run: () => {
            level.events.emit('freight:shutters', { open: true });
            playSound({ sound: 'freightShutterRoll', at: CABIN_WINDOW_AT, gain: 1.8, reverb: 0.35, occlude: false, echo: false });
          },
        },
        // One face hit, then the close performance takes over.
        { at: R_HIT, run: () => playSound({ sound: 'freightRevealHit', at: CONSOLE_HEAD_AT, gain: 2.4, reverb: 0.2, occlude: false, echo: false }) },
        // The shutters are fully up on it a metre away: Josh jumps (the view jolts; his stifled line is a sequence).
        { at: R_SHUTTERS_UP, run: () => level.events.emit('freight:startle', {}) },
        breath(FREIGHT_BREATH.settle + 0.43, 'freightGlassIn', 1.35, 0.8),
        breath(0.79, 'freightThroat', 1.45),
        breath(FREIGHT_BREATH.sniffs[0]! - 0.14, 'freightTaste', 0.85, 1.06),
        breath(FREIGHT_BREATH.sniffs[1]! - 0.14, 'freightTaste', 0.7, 0.94),
        breath(FREIGHT_BREATH.sniffEnd, 'freightGlassOut', 2.2, 0.78),
        {
          // The hoist lurches into motion across the hall, loud and industrial. Its head snaps
          // to the sound and it roars that way (ep02-audit-audio-vo D5).
          at: R_HOIST,
          run: () => {
            pendingSounds.push(
              { in: 0.2, cue: { sound: 'freightCable', at: HOIST_SOUND_AT, rate: 0.65, duration: 0.85, gain: 0.38, refDistance: 5, reverb: 0.4 } },
              { in: 1.03, cue: { sound: 'freightLoad', at: HOIST_SOUND_AT, gain: 2, refDistance: 6, reverb: 0.45 } },
            );
            playSound({ sound: 'freightHoistLurch', at: HOIST_SOUND_AT, gain: 2.1, duration: 1.5, reverb: 0.4, occlude: false, echo: true });
            level.events.emit('freight:hoist', { pose: 'reveal_sweep' });
            hoistParkTimer = HOIST_SWEEP;
            hunter?.snapTo({ x: HOIST_SOUND_AT.x, y: HOIST_SOUND_AT.y, z: HOIST_SOUND_AT.z });
          },
        },
        {
          at: R_HOIST + 0.4,
          run: () => playSound({ sound: 'stalkerDistractRoar', at: { ...REVEAL_AT, y: REVEAL_AT.y + 1.9 }, gain: 1.07, reverb: 0.45, occlude: false, echo: true }),
        },
        {
          // Over the rail and down into the hall.
          at: R_VAULT,
          run: () => {
            hunter?.lookAt(null);
            hunter?.scriptMove(REVEAL_VAULT);
            const land = REVEAL_VAULT[3]!;
            pendingSounds.push({ in: 0.9, cue: { sound: 'freightLanding', at: { ...land.at, y: 0.2 }, gain: 2.4, refDistance: 5, reverb: 0.58, occlude: false, echo: true } });
          },
        },
        { at: R_FREE, run: () => endCutscene2() },
      ];
      /** Sounds a beat set going a moment later (s until each). */
      const pendingSounds: Array<{ in: number; cue: FreightSoundCue }> = [];

      /**
       * Cutscene 2 is over as it drops out of sight: Josh moves again on essential power, his two lines play
       * (`freight_storage_cutscene2`), and the hoist parks when its sweep is done.
       */
      const endCutscene2 = (): void => {
        if (!revealActive) return;
        revealActive = false;
        act = 'power_restored';
        level.events.emit('freight:camera', { active: false });
        level.events.emit('freight:cutscene2_done', {});
      };

      /** The hoist's sweep is done: it parks over the east apron and the grille interlock clears. */
      const parkHoist = (): void => {
        hoistParkTimer = -1;
        hoistState = 'parked';
        grilleState = 'ready';
        emitControls();
        level.events.emit('freight:state', { state: 'power_restored', silent: false });
        level.events.emit('freight:hoist', { pose: 'parked' });
        playSound({ sound: 'freightClamp', at: HOIST_SOUND_AT, refDistance: 6, gain: 2.2, reverb: 0.45, occlude: false, echo: false });
        playSound({ sound: 'doorUnlocked', at: BOOTH_RELEASE_AT, gain: 1.1, reverb: 0.15, occlude: false, echo: false });
      };

      /** Cutscene 1's grab: a roar behind the rack, the rack's end slammed (knocking the hopper lamp), the hold. */
      const onKillBeat = (beat: string): void => {
        if (disposed || beat !== 'c1_grab' || !dragActive) return;
        level.events.emit('freight:hopper_lamp', { lamp: 'north', kick: C1_LAMP_KICK });
        playSound({ sound: 'stalkerDistractRoar', at: { x: c1GrabAt.x, y: 1.7, z: c1GrabAt.z }, gain: 1.65, reverb: 0.55, occlude: false, echo: true });
        playSound({ sound: 'stalkerHitMetalRack', at: C1_RACK_END, gain: 3.4, reverb: 0.85, occlude: false, echo: true });
        playSound({ sound: 'stalkerBodyCrunch', at: { x: c1GrabAt.x - 0.6, y: 0.3, z: c1GrabAt.z - 1 }, gain: 3.0, reverb: 0.78, occlude: false, echo: true });
      };

      const onReleaseTrigger = (): void => {
        if (grilleState === 'opening' || grilleState === 'open' || revealActive || dragActive) return;
        if (hoistState !== 'parked') {
          emitControls(true);
          playSound({ sound: 'doorDenied', at: BOOTH_RELEASE_AT, gain: 1.0, reverb: 0.15, occlude: false, echo: false });
          level.events.emit('freight:interlock_denied', {});
          return;
        }
        grilleState = 'opening';
        grilleTimer = GRILLE_OPEN_DURATION;
        emitControls();
        playSound({ sound: 'breakerClunk', at: BOOTH_RELEASE_AT, gain: 0.9, reverb: 0.15, occlude: false, echo: false });
        level.events.emit('freight:grille', { open: true });
        playSound({ sound: 'freightLift', at: GRILLE_AT, refDistance: 8, gain: 3.5, reverb: 0.72, occlude: false, echo: true });
        hunter?.setDormant(false);
        // The opening grille is the loudest destination (ep02-freight-sound-and-escape D3): it charges for it by rack_a,
        // which goes over only if its shoulder lands (design 14), then searches round dispatch, rack down or not. A throw
        // or a step heard during the charge is kept and weighed against the grille when the charge is done.
        if (!hunter || rackAKnocked) {
          hunter?.hear('grille', grilleTarget);
          return;
        }
        hunter.knock({
          ...RACK_A_KNOCK,
          onHit: () => {
            if (disposed || rackAKnocked || escaped) return;
            rackAKnocked = true;
            level.events.emit('freight:rack_knock', { id: 'rack_a', knocked: true });
            playSound({ sound: 'freightBuckle', at: RACK_A_AT, gain: 2.8, refDistance: 6, reverb: 0.48, occlude: false });
            playSound({ sound: 'freightRackCollapse', at: RACK_A_AT, gain: 2.5, reverb: 0.64, occlude: false, echo: true });
            pendingSounds.push({ in: 0.75, cue: { sound: 'freightSettle', at: RACK_A_AT, gain: 1.7, refDistance: 5, reverb: 0.35 } });
          },
          then: () => {
            if (!disposed && !escaped) hunter.hear('grille', grilleTarget);
          },
        });
      };

      /**
       * Act 4, first going down the north stair (D3): the stair lamp's chain snaps and it falls. The Stalker is not moved:
       * the crash is a noise like any other, and the hunt (hearing, contact) runs throughout.
       */
      const onNorthAmbushTrigger = (): void => {
        if (stairTried || (grilleState !== 'open' && grilleState !== 'opening') || escaped || dragActive || revealActive || catchActive || caughtDead) return;
        stairTried = true;
        stairActive = true;
        stairTime = 0;
        stairBeat = 0;
        stairWatch = -1;
        stairReached = false;
        playSound({ sound: 'freightStrain', at: STAIR_LAMP_AT, gain: 1.4, refDistance: 4, reverb: 0.4 });
      };

      /** Josh's "It went for the noise" (sequence `freight_storage_stair_lunge`), once he has seen it go and come away. */
      const endStairScene = (): void => {
        if (!disposed) level.events.emit('freight:stair_lunge_done', {});
      };

      /**
       * Follow what the Stalker made of the crash: once it has searched or listened there and then moved off on its own
       * (withdrawing or prowling), Josh may say it went for the noise. Drawn away by anything else first, never come within
       * `STAIR_WATCH_LIMIT` s, caught, escaped or restored: no line (D3, "a skipped response gets no misleading commentary").
       */
      const watchStair = (dt: number): void => {
        if (stairWatch < 0) return;
        if (!hunter || escaped || catchActive || caughtDead) {
          stairWatch = -1;
          return;
        }
        stairWatch += dt;
        const atCrash = hunter.focusKind === 'lamp' && (hunter.state === 'search' || hunter.state === 'listen');
        if (atCrash) stairReached = true;
        else if (stairReached) {
          stairWatch = -1;
          if (hunter.state === 'prowl') endStairScene();
        } else if (stairWatch > STAIR_WATCH_LIMIT) stairWatch = -1;
      };

      /** The stair descent's beats, in order. */
      const stairBeats: ReadonlyArray<{ at: number; run(): void }> = [
        {
          // The lamp hits the floor and lies there, still lit. A real noise: the Stalker lunges if it is right there,
          // or comes from where it is; a stronger lure it already has keeps it, and while it charges it keeps the crash
          // to weigh when it can turn.
          at: 0.35,
          run: () => {
            level.events.emit('freight:hopper_lamp', { lamp: STAIR_LAMP.lamp, fall: true });
            level.setLight?.(STAIR_LAMP.light, 'flicker');
            level.events.emit('light:sparks' as EventName, { ...STAIR_LAMP_AT, strong: false } as never);
            playSound({ sound: 'freightLampChainSnap', at: STAIR_LAMP_AT, gain: 2, refDistance: 4, reverb: 0.45 });
          },
        },
        {
          at: 0.35 + S_LAND,
          run: () => {
            stairActive = false;
            level.setLight?.(STAIR_LAMP.light, 'steady', undefined, FALLEN_LAMP_POWER);
            level.events.emit('light:sparks' as EventName, { ...STAIR_CRASH_AT, strong: true } as never);
            playSound({ sound: 'freightHousing', at: STAIR_CRASH_AT, gain: 1.4, rate: 0.65, refDistance: 3, reverb: 0.45 });
            playSound({ sound: 'freightLampCrash', at: STAIR_CRASH_AT, gain: 2.6, reverb: 0.8, occlude: false, echo: true });
            hunter?.hear('lamp', STAIR_CRASH_AT);
            stairWatch = 0;
            stairReached = false;
          },
        },
      ];

      const onChuteTrigger = (): void => {
        if (escaped || caughtDead || chutePhase !== 'idle' || dragActive || revealActive || catchActive) return;
        chutePhase = 'warning';
        chuteTimer = CHUTE_WARN_DURATION;
        playSound({ sound: 'breakerClunk', at: SWITCH_AT, gain: 0.55, reverb: 0.12, occlude: false, echo: false });
        level.events.emit('freight:chute_lamp', { state: 'warning' });
        playSound({ sound: 'freightChuteWarn', at: HOPPER_BEACON_AT, gain: 2.8, reverb: 0.52, occlude: false, echo: false });
      };

      const onExitTrigger = (): void => {
        if ((grilleState !== 'open' && grilleState !== 'opening') || escaped) return;
        escaped = true;
        act = 'escaped';
        grilleState = 'locked';
        grilleTimer = 0;
        emitControls();
        level.events.emit('freight:grille', { open: false });
        pendingSounds.length = 0;
        if (chutePhase !== 'idle') {
          chutePhase = 'idle';
          level.setPropTransform?.('freight_bin', BIN_START, 0);
          level.events.emit('freight:chute_lamp', { state: 'idle' });
        }
        closing = GRILLE_OPEN_DURATION;
        pendingSounds.push({ in: 0.45, cue: { sound: 'freightJoshRelief', gain: 0.6, reverb: 0.05 } });
        level.events.emit('freight:ambience', { preset: null });
        playSound({ sound: 'freightDescent', at: GRILLE_AT, refDistance: 5, gain: 1.5, reverb: 0.45, occlude: false });
        level.events.emit('freight:state', { state: 'escaped', silent: false });
      };

      const lockGate = (): void => {
        closing = -1;
        playSound({ sound: 'freightLock', at: GRILLE_AT, gain: 1.8, refDistance: 5, reverb: 0.4, occlude: false });
        // It stays in the world (D8): the closing grille's motor brings it at the bars, which it slams, then it turns back
        // into the hall. Out of Josh's sight it is put to rest for the rest of his act, so nothing of it carries into the
        // corridor and the Comms Post (ep02-breach-hide-polish D6).
        hunter?.chargeGate({ approach: grilleTarget, face: GATE_FACE, flanks: gateFlanks, limit: GATE_CHARGE_LIMIT, onSlam: slamGate });
        hunter?.restOnceUnseen();
      };

      /** The Stalker's shoulder lands on the shut grille (D8): the bars shake and ring, sparks fly, and it shrieks. */
      const slamGate = (at: P3): void => {
        if (disposed) return;
        const hit: P3 = { x: GATE_FACE.x, y: Math.max(0.8, Math.min(2.2, at.y)), z: at.z };
        level.events.emit('freight:grille_slam', { strength: 1 });
        playSound({ sound: 'freightBars', at: hit, gain: 3.2, refDistance: 6, reverb: 0.62, occlude: false, echo: true });
        playSound({ sound: 'freightLanding', at: hit, gain: 1.6, refDistance: 5, rate: 0.85, reverb: 0.4, occlude: false });
        pendingSounds.push({ in: 0.32, cue: { sound: 'stalkerAlertShriek', at: { x: hit.x - 0.6, y: 1.9, z: hit.z }, gain: 1.6, reverb: 0.55, occlude: false, echo: true } });
        level.events.emit('light:sparks' as EventName, { ...hit, strong: true } as never);
      };

      const onThrowImpact = (hit: PropImpact): void => {
        if (escaped || caughtDead || catchActive) return;
        const gain = Math.min(3.4, 2.0 + hit.speed * 0.14);
        playSound({
          sound: 'propMetal',
          at: { x: hit.x, y: hit.y, z: hit.z },
          gain,
          reverb: 0.72,
          occlude: false,
          echo: true,
        });
        hunter?.hear('throw', { x: hit.x, y: hit.y, z: hit.z });
      };

      const onPlayerFootstep = (f: { x: number; y: number; z: number; sprint: boolean; landing?: boolean; crouch?: boolean }): void => {
        if (escaped || dragActive || revealActive || catchActive || caughtDead) return;
        // Crouched steps are too soft for it to hear; a walk carries 7.5 m (more while it listens), a run 18 m.
        if (f.crouch) return;
        if (act === 'arrival' || act === 'dark_search') return;
        // The only shelter is height: the Mezzanine deck and the stair's upper flight. Off it, from the lamp's fall on,
        // every step counts (ep02-freight-sound-and-escape D3: no stair immunity).
        if (onMezzanine(f)) return;
        if (f.sprint && !ran) {
          ran = true;
          playSound({ sound: 'freightJoshRun', gain: 0.85, reverb: 0.05 });
        }
        hunter?.hear(f.sprint || f.landing ? 'sprint' : 'footstep', { x: f.x, y: f.y, z: f.z });
      };

      const onWeaponFired = (): void => {
        if (escaped || dragActive || revealActive || catchActive || caughtDead || !lastPlayerFeet) return;
        if (act === 'arrival' || act === 'dark_search') return;
        hunter?.hear('gunshot', { x: lastPlayerFeet.x, y: 0, z: lastPlayerFeet.z });
      };

      const offs: Array<() => void> = [
        level.events.on('trigger:freight_try_exit' as EventName, onTryExitTrigger as never),
        level.events.on('trigger:freight_park' as EventName, onParkTrigger as never),
        level.events.on('trigger:freight_release' as EventName, onReleaseTrigger as never),
        level.events.on('trigger:freight_north_ambush' as EventName, onNorthAmbushTrigger as never),
        level.events.on('trigger:freight_chute' as EventName, onChuteTrigger as never),
        level.events.on('trigger:freight_exit' as EventName, onExitTrigger as never),
        level.events.on('freight:throwImpact', onThrowImpact),
        level.events.on('player:footstep' as EventName, onPlayerFootstep as never),
        level.events.on('weapon:fired' as EventName, onWeaponFired as never),
        level.events.on('wing:service_in' as EventName, () => {
          if (escaped) {
            closing = -1;
            pendingSounds.length = 0;
            hunter?.setDormant(true);
            level.events.emit('freight:cancel', {});
          }
        }),
        level.events.on('freight:restore', ({ state }) => applyStableState(state, true)),
        level.events.on('freight:cutscene1_done', endCutscene1),
        // The backup lamps come on shortly after the PA has finished its report.
        level.events.on('speech:ended', ({ id }) => {
          if (id === 'pa_freight_denied' && crashTimer >= 0) crashTimer = Math.min(crashTimer, 0.65);
          if (id === 'pa_freight_power_down' && darkDragTime >= 0) backupAt = Math.min(backupAt, darkDragTime + C1_BACKUP_AFTER_PA);
        }),
        level.events.on('freight:cutscene2_done', endCutscene2),
        level.events.on('kill:c1_grab' as EventName, (() => onKillBeat('c1_grab')) as never),
      ];

      applyStableState('arrival', true);

      return {
        killAttackers: () => (hunter ? [{ id: 'stalker', get: () => hunter.attacker }] : []),

        setPhysics(p: SetPiecePhysics | null): void {
          dropPusher();
          physics = p;
        },

        update(dt: number, playerFeet?: Readonly<P3>): void {
          if (disposed) return;
          if (playerFeet) lastPlayerFeet = { x: playerFeet.x, y: playerFeet.y, z: playerFeet.z };

          // 1. Cutscene 1 (design 11): the kill moves the bodies and the camera holds on the way out from where Josh stands.
          // The Stalker's breath moves with it; after the blackout the drag is only heard.
          if (act === 'arrival' && !dragActive && playerFeet && playerFeet.x <= 70 && !outsideHuntArea(playerFeet)) {
            const before = arrivalTime;
            arrivalTime += dt;
            if (before < 0.6 && arrivalTime >= 0.6) {
              playSound({ sound: 'freightDrop', at: { x: 50, y: 1, z: 59 }, gain: 1.8, refDistance: 6, reverb: 0.6 });
            }
            if (before < 2.2 && arrivalTime >= 2.2) level.events.emit('freight:call', {});
          }
          if (act === 'dark_search' && !revealActive && darkDragTime < 0 && playerFeet) {
            const radio = { x: 53.4, y: 0.2, z: 71.4 };
            if (!radioPlayed && Math.hypot(playerFeet.x - radio.x, playerFeet.z - radio.z) < 5) {
              radioPlayed = true;
              playSound({ sound: 'freightStatic', at: radio, gain: 0.65, refDistance: 2, reverb: 0.25 });
            }
            if (!shifted && playerFeet.x < 49 && playerFeet.y < 1 && playerFeet.z > 69) {
              shifted = true;
              level.events.emit('freight:overhead_shift', { strength: 1 });
              playSound({ sound: 'freightShift', at: { x: 46, y: 6, z: 69 }, gain: 0.75, refDistance: 4, reverb: 0.55 });
            }
          }
          if (dragActive && crashTimer >= 0) {
            // Waiting on the crash: Josh still has the grille in front of him, and the PA is reporting the lock.
            if ((crashTimer -= dt) < 0) {
              crashTimer = -1;
              startCutscene1();
            }
          } else if (dragActive) {
            dragTime += dt;
            level.events.emit('freight:stalker_pose', { active: true, quiet: true, at: hunter?.position ?? c1GrabAt });
            if (laneDieTimer >= 0 && (laneDieTimer -= dt) < 0) level.setLight?.(C1_LANE_LIGHT, 'off');
            if (dragTime >= C1_MAX) endCutscene1();
          }
          if (darkDragTime >= 0) {
            darkDragTime += dt;
            const was = darkDragTime - dt;
            const at = (t: number): boolean => was < t && darkDragTime >= t;
            if (at(backupAt)) {
              level.setLight?.(HOPPER_LAMP_LIGHT, 'flicker');
              for (const d of DRAFT_LAMPS) level.setLight?.(d.light, 'flicker');
              backupSteadyIn = C1_BACKUP_FLICKER;
              level.events.emit('freight:backup', {});
              pendingSounds.push({ in: 0.65, cue: { sound: 'freightJoshSteady', gain: 0.9, reverb: 0.05 } });
              playSound({ sound: 'freightBackupOn', gain: 2.0, reverb: 0.6, occlude: false, echo: false });
            }
            if (at(C1_PA_AT)) level.events.emit('freight:pa_power_down', {});
            while (darkDragNext < C1_DARK_DRAG.length && C1_DARK_DRAG[darkDragNext]!.t <= darkDragTime) {
              const cue = C1_DARK_DRAG[darkDragNext++]!;
              playSound({ sound: cue.sound, at: cue.at, gain: cue.gain, refDistance: 5, reverb: 0.55, occlude: false, echo: true });
            }
            if (darkDragNext >= C1_DARK_DRAG.length && darkDragTime > backupAt) darkDragTime = -1;
          }
          if (backupSteadyIn >= 0 && (backupSteadyIn -= dt) < 0) {
            backupSteadyIn = -1;
            level.setLight?.(HOPPER_LAMP_LIGHT, 'steady');
            for (const d of DRAFT_LAMPS) level.setLight?.(d.light, 'steady');
          }

          // 2. Cutscene 2: the roar, the catwalk edge spotlights steadying, and the cabin reveal.
          if (spotFlickerTimer >= 0) {
            spotFlickerTimer -= dt;
            if (spotFlickerTimer <= 0) {
              spotFlickerTimer = -1;
              for (const id of CATWALK_SPOTS) level.setLight?.(id, 'steady', undefined, 1);
            }
          }

          if (revealActive) {
            revealTime += dt;
            if (revealTime >= R_SHUTTERS_UP && revealTime - dt <= R_HOIST) {
              level.events.emit('freight:breath', { time: Math.min(R_STARE, revealTime - R_SHUTTERS_UP) });
            }
            while (revealActive && revealBeat < revealBeats.length && revealBeats[revealBeat]!.at <= revealTime) revealBeats[revealBeat++]!.run();
          }
          for (let i = pendingSounds.length - 1; i >= 0; i--) {
            const ps = pendingSounds[i]!;
            if ((ps.in -= dt) > 0) continue;
            pendingSounds.splice(i, 1);
            playSound(ps.cue);
          }
          if (hoistParkTimer >= 0 && (hoistParkTimer -= dt) < 0) parkHoist();
          // After the vault, once it is down in the hall, the hunt has it again.
          if (!revealActive && hunter && act === 'power_restored' && hunter.state === 'waiting' && hoistState === 'parked' && !hunter.scriptBusy && !stairActive) {
            hunter.endScript();
            hunter.wakeToProwl();
          }
          if (stairActive) {
            stairTime += dt;
            while (stairActive && stairBeat < stairBeats.length && stairBeats[stairBeat]!.at <= stairTime) stairBeats[stairBeat++]!.run();
          }
          watchStair(dt);

          // 3. Catch cutscene (guttural roar lunge -> Death Overlay).
          if (catchActive) {
            catchTime += dt;
            level.events.emit('freight:camera', {
              active: true,
              at: catchCamAt,
              lookAt: catchLookAt,
              shake: Math.max(0.05, 0.24 * (1 - catchTime / CATCH_CUTSCENE_DURATION)),
            });
            if (catchTime >= CATCH_CUTSCENE_DURATION) {
              catchActive = false;
              caughtDead = true;
              level.events.emit('freight:camera', { active: false });
              level.events.emit('freight:catch_finish', {});
            }
          }

          // 4. Grille raise completion (Knockdown #1 is the Stalker's own charge, started on release).
          if (grilleState === 'opening') {
            grilleTimer -= dt;
            if (grilleTimer <= 0) {
              grilleState = 'open';
              act = 'grille_open';
              emitControls();
              level.events.emit('freight:state', { state: 'grille_open', silent: false });
            }
          }

          // 5. Reject chute drop & rearm cycle.
          if (chutePhase === 'warning') {
            chuteTimer -= dt;
            if (chuteTimer <= 0) {
              chutePhase = 'falling';
              playSound({ sound: 'freightVent', at: BIN_START, gain: 1.8, refDistance: 6, reverb: 0.4, occlude: false });
              binY = BIN_START.y;
              binVy = 0;
              level.setPropTransform?.('freight_bin', BIN_START, 0);
            }
          } else if (chutePhase === 'falling') {
            binVy += GRAVITY * dt;
            binY = Math.max(BIN_LAND_Y, binY - binVy * dt);
            level.setPropTransform?.('freight_bin', { x: BIN_START.x, y: binY, z: BIN_START.z }, 0);
            if (binY <= BIN_LAND_Y + 1e-4) {
              chutePhase = 'cooldown';
              chuteTimer = CHUTE_COOLDOWN_DURATION;
              level.events.emit('freight:chute_lamp', { state: 'cooldown' });
              playSound({ sound: 'freightBin', at: HOPPER_IMPACT_AT, gain: 2.6, refDistance: 6, reverb: 0.55, occlude: false });
              playSound({
                sound: 'freightBinCrash',
                at: HOPPER_IMPACT_AT,
                gain: 2,
                reverb: 0.82,
                occlude: false,
                echo: true,
              });
              hunter?.hear('hopper', hopperTarget);
            }
          } else if (chutePhase === 'cooldown') {
            chuteTimer -= dt;
            if (chuteTimer <= 0) {
              chutePhase = 'idle';
              binY = BIN_START.y;
              binVy = 0;
              level.setPropTransform?.('freight_bin', BIN_START, 0);
              level.events.emit('freight:chute_lamp', { state: 'idle' });
            }
          }

          // 6. Blind Stalker update (dormant in Acts 1-2, non-lethal during cutscenes/mezzanine/exit vestibule).
          const safe =
            !playerFeet ||
            escaped ||
            dragActive ||
            revealActive ||
            catchActive ||
            caughtDead ||
            act === 'arrival' ||
            act === 'dark_search' ||
            onMezzanine(playerFeet) ||
            inExitVestibule(playerFeet) ||
            outsideHuntArea(playerFeet);
          if (closing >= 0 && (closing -= dt) <= 0) lockGate();
          shelfCooldown -= dt;
          nextStep -= dt;
          nextCry -= dt;
          const wasListening = hunter?.state === 'listen';
          hunter?.update(dt, safe ? null : playerFeet, revealActive ? revealTime - R_SHUTTERS_UP : -1);
          if (wasListening && hunter?.withdrawing && !escaped) {
            playSound({ sound: 'freightWithdraw', at: { ...hunter.position, y: 1.6 }, gain: 1.6, refDistance: 5, reverb: 0.35, occlude: false });
          }
          // Its body shoves what lies in its way, low when it crouches; never moved back by it (D7).
          if (physics && hunter?.bodyOut) {
            stalkerPusher ??= physics.bodyPusher(STALKER_PUSHER.radius, STALKER_PUSHER.height);
            stalkerPusher.update(hunter.position, hunter.crouching ? STALKER_PUSHER.crouched : STALKER_PUSHER.height);
          } else if (stalkerPusher) dropPusher();
          if (hunter) {
            // Only the roaming hunter gets the continuous purr.
            level.events.emit('freight:stalker_pose', {
              active: revealActive || (hunter.isActive && !catchActive && !caughtDead),
              quiet: dragActive || revealActive || hunter.state === 'listen',
              at: hunter.position,
            });
          }
        },

        reset(): void {
          applyStableState('arrival', true);
        },

        dispose(): void {
          disposed = true;
          dropPusher();
          physics = null;
          cancelCutscenes();
          for (const off of offs) off();
          offs.length = 0;
          hunter?.dispose();
        },
      };
    },
  };
}

export const freightStorage: SetPiece = createFreightStorage();
