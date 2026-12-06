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
import { FREIGHT_FAN, MEZZANINE, hopperLampFallTime } from '../kit/freight.ts';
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
  rate?: number;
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
    'freight:ambience': { preset: 'freight_hall' | 'freight_dark' | null };
    'freight:pa_denied': Record<string, never>;
    'freight:stair_lunge_done': Record<string, never>;
    'freight:pa_power_down': Record<string, never>;
    'freight:camera': FreightCameraDirective;
    'freight:stalker_pose': { active: boolean; at: P3 };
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
const RACK_B_AT: P3 = { x: 46.8, y: 1.8, z: 69.6 };
/**
 * Rack knockdowns (design 14): each rack hinges on its north rail, so the Stalker runs to the aisle south of it and
 * shoulder-charges its south face. Past the time limit the knock is skipped and the rack stays up.
 */
const RACK_A_KNOCK = { approach: { x: 58.2, y: 0, z: 58.8 }, face: { x: 58.2, y: 1.4, z: 60.18 }, limit: 9 };
/**
 * Knockdown #2 is a flail from the north lane at rack_b's north face, which then goes over south, away from it, across the
 * centre aisle (stalker-weight-and-clearance D5, D6).
 */
const RACK_B_KNOCK = { approach: { x: 45.4, y: 0, z: 70.8 }, face: { x: 45.4, y: 1.4, z: 69.6 }, limit: 5.5, style: 'flail' as const };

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
const C1_PA_AT = 2.0;
const C1_BACKUP_AT = C1_PA_AT + 8.4;
const C1_BACKUP_AFTER_PA = 0.9;
/** How long the backup lamps flicker before they hold steady (s). */
const C1_BACKUP_FLICKER = 1.4;
/** After Josh tries the locked grille: the buzzer and the PA's denial run (s), then a crash in the hall turns the camera. */
const C1_CRASH_DELAY = 2.6;
/** The lane cage, where the crash is heard (it is shoved aside as the camera turns). */
const C1_CRASH_AT: P3 = { x: 61.1, y: 1.0, z: 71.1 };
type DarkCue = { t: number; sound: SoundName; at: P3; gain: number };
/**
 * After the blackout, heard only (s from the blackout): the drag from behind row 2 east along Lane 2, round to the
 * hopper's foot, the scrape up its steel and the last crunch and growl up the chute.
 */
const C1_DARK_DRAG: readonly DarkCue[] = [
  { t: 0.35, sound: 'freightBodyDrag', at: { x: 54.6, y: 0.2, z: 70.4 }, gain: 2.8 },
  { t: 0.9, sound: 'stalkerLowGrowl', at: { x: 54.2, y: 1.4, z: 71 }, gain: 3.4 },
  { t: 1.45, sound: 'freightBodyDrag', at: { x: 53.6, y: 0.2, z: 71.4 }, gain: 2.8 },
  { t: 2.55, sound: 'freightBodyDrag', at: { x: 52.8, y: 0.2, z: 72.6 }, gain: 2.8 },
  { t: 3.1, sound: 'stalkerLowGrowl', at: { x: 52.7, y: 1.4, z: 73.2 }, gain: 3.4 },
  { t: 3.6, sound: 'freightBodyDrag', at: { x: 52.5, y: 0.2, z: 73.8 }, gain: 2.8 },
  { t: 4.4, sound: 'freightHopperScrape', at: C1_HOPPER_FOOT, gain: 3.6 },
  { t: 4.5, sound: 'stalkerBodyCrunch', at: C1_HOPPER_FOOT, gain: 3.5 },
  { t: 5.6, sound: 'stalkerBodyCrunch', at: C1_CHUTE_AT, gain: 3.2 },
  { t: 5.7, sound: 'stalkerLowGrowl', at: C1_CHUTE_AT, gain: 3.4 },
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
const R_STARE = 2.8;
const R_HOIST = R_HIT + R_STARE;
const R_VAULT = R_HOIST + 0.35;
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
 * The north stair's descent (design 16, merged with Knockdown #2): as Josh goes down, the stair lamp's chain (strained since
 * the Cutscene 1 roar) snaps and the lamp crashes to the floor beside the stair, glowing low where it lies. The Stalker
 * lunges out of the dark onto the crash, finds nothing, and bolts away into rack_b, which falls. Then Josh's line.
 */
const STAIR_LAMP = { light: 'freight_stair_lamp_n', lamp: 'stair_n' } as const;
/** The stair lamp's ceiling plate and chain (its piece in `freight_hall`), and where it lands. */
const STAIR_LAMP_AT: P3 = { x: 42.75, y: FREIGHT_FAN.ceilingY - 0.05, z: 71 };
const STAIR_LAMP_DROP = 2.4;
// Clear of the stair's hall-side rail (x 41.57) by a metre, so the lunge onto it never reaches over the rail (D5).
const STAIR_CRASH_AT: P3 = { x: 42.6, y: 0.25, z: 71 };
const S_LAND = hopperLampFallTime(FREIGHT_FAN.ceilingY - 0.1, STAIR_LAMP_DROP);
const S_LUNGE = S_LAND + 0.45;
const S_SEARCH = S_LUNGE + 0.9;
const S_BOLT = S_SEARCH + 0.6;
/** Where it waits for the crash, in the dark of the lane north of rack_b, facing the stair: a 2.5 m lunge from it. */
const STAIR_LUNGE_FROM: P3 = { x: 45.1, y: 0, z: 71.1 };
/**
 * The Stalker's own pusher (stalker-weight-and-clearance D7): its body's radius plus the player pusher's margin, its
 * standing height and its crouched height (m). Each flail swing throws what lies within `SWING_REACH` m of the claw along
 * the swing, at `SWING_STRENGTH` times a walker's knock.
 */
const STALKER_PUSHER = { radius: 0.72 + 0.12, height: 1.85, crouched: 1.45 } as const;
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
 * Port Wing Freight Storage setpiece (openspec ep02-freight-storage).
 * Coordinates the 4-act horror arc:
 *  1) Arrival with Hybrid-C Mezzanine blocks -> PA denial -> Cutscene 1 (rigged crawling/begging male scientist, Lane 2 cage smash, drag up into Hopper, blackout, 288 blood decals)
 *  2) Safe dark flashlight search through smashed bloody Lane 2 -> Hopper -> Mezzanine
 *  3) Mezzanine power/hoist restore (lifts Lane 3 hoist container, spins true fan shadows) -> restrained Cutscene 2 shadow tease -> grille release + Rack Knockdown #1 (Rapier spill)
 *  4) Live anti-clipping blind Stalker with echoing hoof steps & Jurassic-Park raptor purr, North-stair jump-scare Rack Knockdown #2, LMB throw rage-roars, Reject Chute, guttural catch roar -> Death Overlay, and calm exit vestibule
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
      let darkDragTime = -1;
      let darkDragNext = 0;

      // Cutscene 2: the cabin reveal (time from the lever, and which beats have played), then the hoist parking.
      let revealActive = false;
      let revealTime = 0;
      let revealBeat = 0;
      let hoistParkTimer = -1;
      let spotFlickerTimer = -1;
      // The north stair's falling lamp and the lunge (time from the trigger, and which beats have played).
      let stairActive = false;
      let stairTime = 0;
      let stairBeat = 0;
      /** It waits for the crash in the dark lane: put there only where the player sees neither it go nor it come (D9). */
      let stairStaged = false;

      // Dual scripted rack knockdowns (Rapier physics cargo spill).
      let rackAKnocked = false;
      let rackBKnocked = false;
      /** The north-stair descent plays once per run, whether or not the Stalker reaches rack_b. */
      let rackBTried = false;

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
                if (disposed || revealActive || stairActive) return;
                if (hunter?.state === 'orient') return;
                const bounding = hunter?.state === 'investigate' || hunter?.state === 'knock' || hunter?.state === 'gate_charge';
                const sound: SoundName =
                  kind === 'hand'
                    ? 'stalkerHandSlamConcrete'
                    : bounding
                      ? 'stalkerStepBoundConcrete'
                      : 'stalkerStepProwlConcrete';
                playSound({
                  sound,
                  at: { x: at.x, y: at.y, z: at.z },
                  gain: kind === 'hand' ? STALKER_STEP_GAIN.hand : bounding ? STALKER_STEP_GAIN.bound : STALKER_STEP_GAIN.prowl,
                  reverb: 0.86,
                  occlude: false,
                  echo: true,
                });
              },
              onCue: (cue, at) => {
                if (disposed || revealActive || stairActive) return;
                // The search and head-snap cues stay quiet: the sniffing reads through the purr bed, a snap is silent.
                if (cue === 'search' || cue === 'snap') return;
                const sound: SoundName =
                  cue === 'coil' || cue === 'charge'
                    ? 'stalkerCoilChitter'
                    : cue === 'armSwing' || cue === 'strike'
                      ? 'stalkerArmSwing'
                      : 'stalkerSnarl';
                const gain = cue === 'coil' || cue === 'charge' ? 3.8 : cue === 'armSwing' || cue === 'strike' ? 3.2 : 4.2;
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
                if (disposed || revealActive || dragActive) return;
                const { sound, sparks } = freightImpactCues(hit);
                playSound(sound);
                if (sparks) level.events.emit('light:sparks' as EventName, sparks as never);
              },
              onDistractRoar: (at) => {
                if (disposed || revealActive || stairActive) return;
                playSound({
                  sound: 'stalkerDistractRoar',
                  at: { x: at.x, y: at.y + 1.4, z: at.z },
                  gain: 4.4,
                  reverb: 0.9,
                  occlude: false,
                  echo: true,
                });
              },
              onAlertShriek: (at) => {
                if (disposed || revealActive || stairActive) return;
                playSound({
                  sound: 'stalkerAlertShriek',
                  at: { x: at.x, y: at.y + 1.5, z: at.z },
                  gain: 4.0,
                  reverb: 0.9,
                  occlude: false,
                  echo: true,
                });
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
        stairStaged = false;
        catchActive = false;
        caughtDead = false;
        catchTime = 0;
        level.events.emit('freight:camera', { active: false });
      };

      const applyStableState = (state: FreightStableState, silent = true): void => {
        dropPusher();
        cancelCutscenes();
        act = state;
        grilleTimer = 0;
        rackAKnocked = false;
        rackBKnocked = false;
        rackBTried = false;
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
          level.events.emit('freight:ambience', { preset: null });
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
          level.events.emit('freight:ambience', { preset: null });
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
        playSound({ sound: 'freightGrilleDenied', at: GRILLE_AT, gain: 1.6, reverb: 0.5, occlude: false, echo: true });
        if (act !== 'arrival') return;
        dragActive = true;
        dragTime = 0;
        level.events.emit('freight:pa_denied', {});
        crashTimer = C1_CRASH_DELAY;
      };

      /**
       * The crash that gets Josh's attention: the lane cage is thrown aside with a loud smash, the control is taken (the
       * cutscene's black bars slide in) and the camera turns onto Neil crawling out.
       */
      const startCutscene1 = (): void => {
        playSound({ sound: 'freightCageSmash', at: C1_CRASH_AT, gain: 4.6, reverb: 0.85, occlude: false, echo: true });
        playSound({ sound: 'stalkerHitMetalRack', at: C1_CRASH_AT, gain: 4.2, reverb: 0.85, occlude: false, echo: true });
        level.events.emit('freight:lane_cage', { smashed: true });
        hunter?.stageForKill(c1StalkerAt, c1StalkerYaw);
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
        playSound({ sound: 'stationShutdownSlam', gain: 2.6, reverb: 0.5, occlude: false, echo: false });
        playSound({ sound: 'powerDown', gain: 2.6, reverb: 0.7, occlude: false, echo: false });
        level.events.emit('freight:state', { state: 'dark_search', silent: false });
      };

      // Act 2/3 -> Cutscene 2 (design 12, 16): the breaker, a roar, the fan and its light, and the cabin reveal.
      const onParkTrigger = (): void => {
        if (hoistState !== 'idle' || revealActive || dragActive) return;
        hoistState = 'sweeping';
        emitControls();
        playSound({ sound: 'breakerClunk', at: BOOTH_PARK_AT, gain: 0.9, reverb: 0.15, occlude: false, echo: false });
        level.events.emit('freight:ambience', { preset: null });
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

      /** The reveal's beats, in order, as their times come up. */
      const revealBeats: ReadonlyArray<{ at: number; run(): void }> = [
        {
          // The breaker noise carried: something answers from the dark of the hall.
          at: R_ROAR,
          run: () => playSound({ sound: 'stalkerDistractRoar', at: REVEAL_ROAR_AT, gain: 3.0, reverb: 0.94, occlude: false, echo: true }),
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
        // Its face clears the shutters: one hit, then only its breath and purr through the glass, and the fan.
        { at: R_HIT, run: () => playSound({ sound: 'freightRevealHit', at: CONSOLE_HEAD_AT, gain: 2.4, reverb: 0.2, occlude: false, echo: false }) },
        // The shutters are fully up on it a metre away: Josh jumps (the view jolts; his stifled line is a sequence).
        { at: R_SHUTTERS_UP, run: () => level.events.emit('freight:startle', {}) },
        {
          // The interlock clears and the hoist lurches into motion across the hall, loud and industrial; its head snaps
          // to the sound and it roars that way (ep02-audit-audio-vo D5).
          at: R_HOIST,
          run: () => {
            playSound({ sound: 'winchClunk', at: HOIST_SOUND_AT, gain: 2.2, reverb: 0.45, occlude: false, echo: true });
            playSound({ sound: 'freightHoistLurch', at: HOIST_SOUND_AT, gain: 3.2, reverb: 0.6, occlude: false, echo: true });
            level.events.emit('freight:hoist', { pose: 'reveal_sweep' });
            hoistParkTimer = HOIST_SWEEP;
            hunter?.snapTo({ x: HOIST_SOUND_AT.x, y: HOIST_SOUND_AT.y, z: HOIST_SOUND_AT.z });
            playSound({ sound: 'stalkerDistractRoar', at: { x: REVEAL_AT.x + 0.5, y: REVEAL_AT.y + 1.9, z: REVEAL_AT.z }, gain: 3.0, reverb: 0.7, occlude: false, echo: true });
          },
        },
        {
          // Over the rail and down into the hall.
          at: R_VAULT,
          run: () => {
            hunter?.lookAt(null);
            hunter?.scriptMove(REVEAL_VAULT);
            const land = REVEAL_VAULT[3]!;
            pendingSounds.push({ in: 0.9, cue: { sound: 'stalkerHandSlamConcrete', at: { ...land.at, y: 0.2 }, gain: 4.2, reverb: 0.86, occlude: false, echo: true } });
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
        if (grilleState === 'locked') grilleState = 'ready';
        emitControls();
        level.events.emit('freight:camera', { active: false });
        level.events.emit('freight:state', { state: 'power_restored', silent: false });
        level.events.emit('freight:cutscene2_done', {});
      };

      /** The hoist's sweep is done: it parks over the east apron and the grille interlock clears. */
      const parkHoist = (): void => {
        hoistParkTimer = -1;
        hoistState = 'parked';
        emitControls();
        level.events.emit('freight:hoist', { pose: 'parked' });
        playSound({ sound: 'subClamp', at: HOIST_SOUND_AT, gain: 2.2, reverb: 0.45, occlude: false, echo: false });
        playSound({ sound: 'doorUnlocked', at: BOOTH_RELEASE_AT, gain: 1.1, reverb: 0.15, occlude: false, echo: false });
      };

      /** Cutscene 1's grab: a roar behind the rack, the rack's end slammed (knocking the hopper lamp), the hold. */
      const onKillBeat = (beat: string): void => {
        if (disposed || beat !== 'c1_grab' || !dragActive) return;
        level.events.emit('freight:hopper_lamp', { lamp: 'north', kick: C1_LAMP_KICK });
        playSound({ sound: 'stalkerDistractRoar', at: { x: c1GrabAt.x, y: 1.7, z: c1GrabAt.z }, gain: 4.4, reverb: 0.9, occlude: false, echo: true });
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
        playSound({ sound: 'freightGrilleRaise', at: GRILLE_AT, gain: 3.5, reverb: 0.72, occlude: false, echo: true });
        hunter?.setDormant(false);
        // Knockdown #1 (design 14): the grille noise sends it charging, and its route strikes rack_a on the way.
        if (!hunter || rackAKnocked) {
          hunter?.hear('grille', grilleTarget);
          return;
        }
        hunter.knock({
          ...RACK_A_KNOCK,
          onHit: () => {
            if (disposed || rackAKnocked) return;
            rackAKnocked = true;
            level.events.emit('freight:rack_knock', { id: 'rack_a', knocked: true });
            playSound({ sound: 'freightRackCollapse', at: RACK_A_AT, gain: 4.0, reverb: 0.88, occlude: false, echo: true });
            playSound({ sound: 'stalkerSnarl', at: RACK_A_AT, gain: 3.8, reverb: 0.9, occlude: false, echo: true });
          },
          then: () => {
            if (!disposed) hunter.hear('grille', grilleTarget);
          },
        });
      };

      /** Act 4, going down the north stair (design 16): the stair lamp falls, and the Stalker goes for the noise. */
      const onNorthAmbushTrigger = (): void => {
        if (rackBTried || rackBKnocked || grilleState !== 'open' || escaped || dragActive || revealActive || catchActive) return;
        rackBTried = true;
        stairActive = true;
        stairTime = 0;
        stairBeat = 0;
        stairStaged = false;
        stageStairLunge();
        level.events.emit('freight:hopper_lamp', { lamp: STAIR_LAMP.lamp, fall: true });
        level.setLight?.(STAIR_LAMP.light, 'flicker');
        level.events.emit('light:sparks' as EventName, { ...STAIR_LAMP_AT, strong: false } as never);
        playSound({ sound: 'freightLampChainSnap', at: STAIR_LAMP_AT, gain: 2.6, reverb: 0.7, occlude: false, echo: true });
      };

      /**
       * Put it in the dark lane to wait for the crash, facing it: as the chain snaps, or the first moment before the lamp
       * lands that neither where it stands nor the lane is seen (D9). Never placed in view: if no such moment comes, it
       * has no lunge, and goes for the crash's noise from where it is.
       */
      const stageStairLunge = (): void => {
        if (stairStaged || !hunter || !hunter.canPlaceUnseen(STAIR_LUNGE_FROM)) return;
        stairStaged = true;
        const yaw = Math.atan2(STAIR_CRASH_AT.x - STAIR_LUNGE_FROM.x, STAIR_CRASH_AT.z - STAIR_LUNGE_FROM.z);
        hunter.stageScripted(STAIR_LUNGE_FROM, yaw);
      };

      /** Josh's line once the Stalker has bolted into rack_b (or missed it). */
      const endStairScene = (): void => {
        if (!disposed) level.events.emit('freight:stair_lunge_done', {});
      };

      /** The stair descent's beats, in order. */
      const stairBeats: ReadonlyArray<{ at: number; run(): void }> = [
        {
          // The lamp hits the floor and lies there, still lit; out in the dark it has heard.
          at: S_LAND,
          run: () => {
            level.setLight?.(STAIR_LAMP.light, 'steady', undefined, FALLEN_LAMP_POWER);
            level.events.emit('light:sparks' as EventName, { ...STAIR_CRASH_AT, strong: true } as never);
            playSound({ sound: 'freightLampCrash', at: STAIR_CRASH_AT, gain: 3.4, reverb: 0.8, occlude: false, echo: true });
            stageStairLunge();
            // Never staged unseen: it heard the crash from where it is, and runs at it.
            if (!stairStaged) hunter?.hear('tote', STAIR_CRASH_AT);
          },
        },
        {
          // Out of the dark onto the crash, right below him.
          at: S_LUNGE,
          run: () => {
            if (!stairStaged) return;
            hunter?.scriptLunge({ ...STAIR_CRASH_AT, y: 0.3 });
            playSound({ sound: 'freightJumpScareStinger', at: STAIR_CRASH_AT, gain: 2.0, occlude: false, echo: false });
            playSound({ sound: 'stalkerSnarl', at: { ...STAIR_CRASH_AT, y: 1.4 }, gain: 4.2, reverb: 0.86, occlude: false, echo: true });
          },
        },
        // Nothing there: its head snaps round, out along the lane toward rack_b.
        { at: S_SEARCH, run: () => { if (stairStaged) hunter?.snapTo({ x: 47.5, y: 1.2, z: 70.2 }); } },
        {
          // It rages at rack_b's end and claws it over, across the aisle (Knockdown #2, design 14; D5).
          at: S_BOLT,
          run: () => {
            stairActive = false;
            hunter?.endScript();
            if (!hunter) {
              endStairScene();
              return;
            }
            hunter.knock({
              ...RACK_B_KNOCK,
              onHit: () => {
                if (disposed || rackBKnocked || escaped) return;
                rackBKnocked = true;
                level.events.emit('freight:rack_knock', { id: 'rack_b', knocked: true });
                playSound({ sound: 'freightRackCollapse', at: RACK_B_AT, gain: 4.0, reverb: 0.88, occlude: false, echo: true });
                playSound({ sound: 'stalkerDistractRoar', at: RACK_B_AT, gain: 3.8, reverb: 0.9, occlude: false, echo: true });
              },
              then: endStairScene,
            });
          },
        },
      ];

      const onChuteTrigger = (): void => {
        if (chutePhase !== 'idle' || dragActive || revealActive || catchActive) return;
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
        playSound({ sound: 'freightGrilleRaise', at: GRILLE_AT, gain: 3.2, rate: 0.92, reverb: 0.72, occlude: false, echo: true });
        // It stays in the world (D8): the closing grille's motor brings it at the bars, which it slams, then it turns back
        // into the hall. Out of Josh's sight it is put to rest for the rest of his act, so nothing of it carries into the
        // corridor and the Comms Post (ep02-breach-hide-polish D6).
        hunter?.chargeGate({ approach: grilleTarget, face: GATE_FACE, flanks: gateFlanks, limit: GATE_CHARGE_LIMIT, onSlam: slamGate });
        hunter?.restOnceUnseen();
        level.events.emit('freight:state', { state: 'escaped', silent: false });
      };

      /** The Stalker's shoulder lands on the shut grille (D8): the bars shake and ring, sparks fly, and it shrieks. */
      const slamGate = (at: P3): void => {
        if (disposed) return;
        const hit: P3 = { x: GATE_FACE.x, y: Math.max(0.8, Math.min(2.2, at.y)), z: at.z };
        level.events.emit('freight:grille_slam', { strength: 1 });
        playSound({ sound: 'freightCageSmash', at: hit, gain: 4.4, reverb: 0.8, occlude: false, echo: true });
        playSound({ sound: 'stalkerHitMetalRack', at: hit, gain: 4.4, reverb: 0.84, occlude: false, echo: true });
        playSound({ sound: 'stalkerAlertShriek', at: { x: hit.x - 0.6, y: 1.9, z: hit.z }, gain: 4.0, reverb: 0.9, occlude: false, echo: true });
        level.events.emit('light:sparks' as EventName, { ...hit, strong: true } as never);
      };

      const onThrowImpact = (hit: PropImpact): void => {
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
        if (escaped || dragActive || revealActive || stairActive || catchActive || caughtDead) return;
        // Crouched steps are too soft for it to hear; a walk carries 7.5 m, a run 18 m.
        if (f.crouch) return;
        if (act === 'arrival' || act === 'dark_search') return;
        if (onMezzanine(f)) return;
        hunter?.hear(f.sprint || f.landing ? 'sprint' : 'footstep', { x: f.x, y: f.y, z: f.z });
      };

      const onWeaponFired = (): void => {
        if (escaped || dragActive || revealActive || stairActive || catchActive || caughtDead || !lastPlayerFeet) return;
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
        level.events.on('freight:restore', ({ state }) => applyStableState(state, true)),
        level.events.on('freight:cutscene1_done', endCutscene1),
        // The backup lamps come on shortly after the PA has finished its report.
        level.events.on('speech:ended', ({ id }) => {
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
          if (dragActive && crashTimer >= 0) {
            // Waiting on the crash: Josh still has the grille in front of him, and the PA is reporting the lock.
            if ((crashTimer -= dt) < 0) {
              crashTimer = -1;
              startCutscene1();
            }
          } else if (dragActive) {
            dragTime += dt;
            level.events.emit('freight:stalker_pose', { active: true, at: hunter?.position ?? c1GrabAt });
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
              playSound({ sound: 'freightBackupOn', gain: 2.0, reverb: 0.6, occlude: false, echo: false });
            }
            if (at(C1_PA_AT)) level.events.emit('freight:pa_power_down', {});
            while (darkDragNext < C1_DARK_DRAG.length && C1_DARK_DRAG[darkDragNext]!.t <= darkDragTime) {
              const cue = C1_DARK_DRAG[darkDragNext++]!;
              playSound({ sound: cue.sound, at: cue.at, gain: cue.gain, reverb: 0.9, occlude: false, echo: true });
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
          if (!revealActive && hunter && act === 'power_restored' && hunter.state === 'waiting' && !hunter.scriptBusy && !stairActive) {
            hunter.endScript();
            hunter.wakeToProwl();
          }
          if (stairActive) {
            if (!stairStaged && stairTime < S_LAND) stageStairLunge();
            stairTime += dt;
            while (stairActive && stairBeat < stairBeats.length && stairBeats[stairBeat]!.at <= stairTime) stairBeats[stairBeat++]!.run();
          }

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
              playSound({
                sound: 'freightBinCrash',
                at: HOPPER_IMPACT_AT,
                gain: 3.8,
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
            stairActive ||
            catchActive ||
            caughtDead ||
            act === 'arrival' ||
            act === 'dark_search' ||
            onMezzanine(playerFeet) ||
            inExitVestibule(playerFeet) ||
            outsideHuntArea(playerFeet);
          hunter?.update(dt, safe ? null : playerFeet);
          // Its body shoves what lies in its way, low when it crouches; never moved back by it (D7).
          if (physics && hunter?.bodyOut) {
            stalkerPusher ??= physics.bodyPusher(STALKER_PUSHER.radius, STALKER_PUSHER.height);
            stalkerPusher.update(hunter.position, hunter.crouching ? STALKER_PUSHER.crouched : STALKER_PUSHER.height);
          } else if (stalkerPusher) dropPusher();
          if (hunter) {
            // At the glass its breath and purr come through to him; out in the hall, wherever it hunts.
            const atGlass = revealActive && revealTime >= R_SHUTTERS && revealTime < R_FREE;
            level.events.emit('freight:stalker_pose', {
              active: atGlass || (hunter.isActive && !catchActive && !caughtDead && !revealActive),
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
