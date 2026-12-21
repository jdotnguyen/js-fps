import { upperSamples } from './upperSamples.ts';
import { AMBIENCE_PRESETS, resolveAmbience, type AmbiencePreset, type AmbiencePresetId, type StationPhase } from '../audio/ambience.ts';
import { soundForSurface } from '../audio/footsteps.ts';
import { EXAMINE_SOUNDS } from '../audio/examineSounds.ts';
import { PICKUP_SOUNDS } from '../audio/pickupSounds.ts';
import { CINEMATIC_SAMPLES, COLD_OPEN_SAMPLES, SAMPLE_URLS, type SampleName } from '../audio/sounds.ts';
import type { KillTable } from '../data/types/kills.ts';
import type { DoorData, DoorKit, LevelData, PropSound, RoomData } from '../data/types/level.ts';
import type { RoomFoleyData } from '../data/types/roomFoley.ts';
import { actFlashlight, currentAct } from '../game/playerActs.ts';
import { sidearmAllowed } from '../game/sidearm.ts';
import type { SequenceDef } from '../script/types.ts';
import { CHEM_SYNTH_SAMPLES } from '../world/kit/chemSynth.ts';
import { floorSurfaceForKey, isPaletteMaterialKey, paletteFor, type PaletteMaterialKey } from '../world/kit/palettes.ts';
import type { SurfaceMaterial } from '../world/kit/types.ts';

/**
 * Pure gameplay audio sample planner (openspec `stream-gameplay-audio`, spec `audio-assets`).
 *
 * Maps a level's authored rooms, doors, props, pickups, foley, setpiece encounters, kills, and
 * sequences to the exact recorded sample names required immediately for the player's current
 * destination/restore state and in the background for reachable adjacent/approach rooms.
 */

const EXCLUDED_GAMEPLAY_SAMPLES: ReadonlySet<string> = new Set<string>([...COLD_OPEN_SAMPLES, ...CINEMATIC_SAMPLES]);

/** True when `name` is a registered gameplay sample (never a cold-open or cutscene-only clip). */
export function isGameplaySample(name: string): name is SampleName {
  return name in SAMPLE_URLS && !EXCLUDED_GAMEPLAY_SAMPLES.has(name);
}

/** Equipment and subsystem sample banks reused by destination resolution. */
export const FLASHLIGHT_SAMPLES: readonly SampleName[] = ['flashlightOn', 'flashlightOff'];
export const PISTOL_SAMPLES: readonly SampleName[] = ['pistolShot', 'pistolReloadOut', 'pistolReloadIn', 'pistolReloadSlide', 'dryFire'];
export const SHOTGUN_SAMPLES: readonly SampleName[] = ['shotgunShot', 'shotgunPump', 'shotgunShell'];
export const RIFLE_SAMPLES: readonly SampleName[] = ['rifleShot', 'rifleMagOut', 'rifleMagIn', 'rifleCharge'];
export const WATER_SPLASH_SAMPLES: readonly SampleName[] = [
  'footWadeShallow',
  'footWadeDeep',
  'waterSplashBullet',
  'waterSplashBody',
  'waterSplashStomp',
  'waterSplashKick',
];
export const COMBAT_SAMPLES: readonly SampleName[] = [
  'zombieVoice',
  'distantMoan',
  'creatureLand',
  'limbThud',
  'kill_crunch',
  'kill_tear',
  'kill_burst',
  'hitClaw',
  'hitBite',
  'hitSlam',
  'lowHeartbeat',
  'jayBreath',
  'metalKnock',
];
export const SQUAD_COMBAT_SAMPLES: readonly SampleName[] = [
  'squadPistolShot',
  'squadStomp',
  'squadShove',
  'squadLatch',
  'pistolReloadOut',
  'pistolReloadIn',
  'pistolReloadSlide',
];
export const COMMONS_LIFE_SAMPLES: readonly SampleName[] = [
  'chairScrape',
  'tableClink',
  'kitchenClatter',
  'coffeeBrew',
  'murmurA',
  'murmurB',
  'murmurC',
];
/**
 * Sounds the kill code (`src/ai/npcKills.ts`) plays itself, outside a kill's authored beats: the head crunches, the
 * cart slam, the throw into the glass, the slide down it, and the creature pounding on it afterwards. A kill step
 * prepares them with its beats; without them the pounding falls back to the synthesized `glassThud`. A test checks
 * this list against the code.
 */
export const KILL_CODE_SAMPLES: readonly string[] = [
  'head_crunch_1',
  'head_crunch_2',
  'head_crunch_3',
  'kill_crunch',
  'fleshTear',
  'cartSlam',
  'metalKnock',
  'cartRattle',
  'body_glass_hit',
  'creature_glass_hit',
  'blood_splat_glass',
  'glass_squeak',
  'creak',
  'creature_clicks',
  'zombieVoice',
];
export const TERMINAL_MENU_SAMPLES: readonly SampleName[] = ['terminalBoot', 'terminalSolved'];
/** The foley of holding and working an examinable object (`audio/examineSounds.ts`), planned with a room that places one. */
export const EXAMINE_SAMPLES: readonly SampleName[] = Object.values(EXAMINE_SOUNDS);
export const CHEM_ENCOUNTER_SAMPLES: readonly SampleName[] = [...CHEM_SYNTH_SAMPLES, 'chemAmbience'];

/** Freight Storage encounter + Stalker sample bank, registered with `freight_hall` (and `freight_entry_hall` when entered directly). */
export const FREIGHT_ENCOUNTER_SAMPLES: readonly SampleName[] = [
  'freightGlassIn',
  'freightGlassOut',
  'freightTaste',
  'freightThroat',
  'freightListen',
  'freightCoil',
  'freightWithdraw',
  'freightLanding',
  'freightLift',
  'freightDescent',
  'freightLock',
  'freightBars',
  'freightCable',
  'freightLoad',
  'freightClamp',
  'freightBuckle',
  'freightSettle',
  'freightShelf',
  'freightShift',
  'freightDrop',
  'freightStrain',
  'freightHousing',
  'freightVent',
  'freightBin',
  'freightStatic',
  'freightJoshSteady',
  'freightJoshRun',
  'freightJoshRelief',
  'freightHallBed',
  'freightFanLoop',
  'freightHoistMotor',
  'freightHoistLurch',
  'freightBoothHum',
  'freightChuteHum',
  'freightEngineLoop',
  'freightMachineLife',
  'freightGrilleDenied',
  'freightBackupOn',
  'freightShutterRoll',
  'freightRevealHit',
  'freightLampChainSnap',
  'freightLampCrash',
  'freightDarkTension',
  'freightHullCreak',
  'freightGrilleRaise',
  'freightChuteWarn',
  'freightBinCrash',
  'freightBodyDrag',
  'freightHopperScrape',
  'freightCageSmash',
  'freightRackCollapse',
  'freightJumpScareStinger',
  'stationShutdownSlam',
  'stalkerBodyCrunch',
  'stalkerLowGrowl',
  'stalkerCatchRoar',
  'stalkerDistractRoar',
  'stalkerIdlePurr',
  'stalkerStepProwlConcrete',
  'stalkerStepBoundConcrete',
  'stalkerHandSlamConcrete',
  'stalkerHitMetalRack',
  'stalkerCoilChitter',
  'stalkerSnarl',
  'stalkerArmSwing',
  'stalkerAlertShriek',
  'powerDown',
  'winchClunk',
  'subClamp',
  'breakerClunk',
  'doorDenied',
  'doorUnlocked',
  'propMetal',
];

/** Episode 3 Main Stairwell vertical chase sample bank, registered with `S01`. */
export const STAIRWELL_ENCOUNTER_SAMPLES: readonly SampleName[] = [
  'drip',
  // Giles fires on 8B via stairwell:cover, outside the squad combat director.
  'squadPistolShot',
  'airlockHiss',
  'intercomClick',
  'intercomStatic',
  'signalsPowerUp',
  'hullGroan',
  'valveTurn',
  'batteryLeverLock',
  'signalsHaleLock',
  // Every sound the chase plays (`STAIRWELL_CHASE_SOUNDS`; a test checks they are all here), and the kit's riser smash.
  'concourseMetalTear',
  'stalkerCatchRoar',
  'stalkerHandSlamMetal',
  'stalkerBodyCrunch',
  'stalkerStepGrate',
  'stalkerStepBoundConcrete',
  'stalkerAlertShriek',
  'stalkerHitMetalRack',
  'freightJumpScareStinger',
  'stairwellBulkheadHit',
  'stairwellBreachBoom',
  'stairwellDoorRip',
  'stairwellDoorSlam',
  'stairwellSpanSnap',
  'stairwellDebrisCrumble',
  'stairwellAlarm',
  'stairwellBreakerFault',
  'stairwellChaseMusic',
  'stairwellAftermathDrone',
  'floodDoorSlam',
  'powerDown',
];

/** Episode 3 Signals wing sample bank (openspec ep03-left-outside), registered with its rooms and the Skybridge. */
export const SIGNALS_WING_SAMPLES: readonly SampleName[] = [
  'signalsKnock',
  'signalsPatchIn',
  'signalsPatchOut',
  'signalsDeadButton',
  'signalsPowerUp',
  'signalsChairCreak',
  // Elias behind the stitching (D6): played from his chair, skipped by `hasSound` unless loaded here.
  'signalsEliasCough',
  'signalsEliasBreath1',
  'signalsEliasBreath2',
  'signalsEliasBreath3',
  'signalsEliasExhale',
  'signalsDuctDrag',
  'officePhone',
  'conservatoryDread',
  'concourseMetalTear',
  'signalsHaleLock',
  'signalsDrawer',
  'signalsPapers',
  // The hall breaker's surge and the flashlight scene after it (D8 revised).
  'signalsTorchSmack',
  'signalsTorchRattle',
  'signalsTorchBuzz',
  'flashlightOff',
  'flashlightOn',
  'freightJumpScareStinger',
  'powerDown',
  'signalsStitchTick',
  'signalsStitchPull',
  'conservatoryBreakerThrow',
];

/** Garden walk and bench radio. */
export const CONSERVATORY_ENCOUNTER_SAMPLES: readonly SampleName[] = [
  'conservatoryRadioStatic',
  'conservatoryCalmMusic',
];

/** Episode 3 Ocean Glass Skybridge & Surface Relay climax sample bank. */
export const RELAY_ENCOUNTER_SAMPLES: readonly SampleName[] = [
  'relayHaleCry',
  'relayShepherdPass',
  'relayShepherdImpact',
  'hullGroan',
  'concourseMetalTear',
  'signalsDuctDrag',
  'conservatoryRadioStatic',
  'wingKillGlassShatter',
  'body_glass_hit',
  'palm_glass_hit',
  'waterSplashStomp',
  'waterSplashBody',
  'waterSplashTakeoff',
  'waterSplashKick',
  'cultureBubble',
  'archPass',
];

const DOOR_KIT_SAMPLES: Readonly<Record<DoorKit, readonly SampleName[]>> = {
  pressure_slide: ['doorPressureOpen', 'doorPressureClose'],
  glass_slide: ['doorGlassOpen', 'doorGlassClose'],
  bulkhead: ['doorBulkheadOpen', 'doorBulkheadClose'],
};

const PROP_IMPACT_SAMPLES: Readonly<Record<PropSound, readonly SampleName[]>> = {
  cart: ['propCartKnock', 'propCartCrash'],
  glass: ['propGlass', 'propGlassHard'],
  metal: ['propMetal'],
  thud: ['propThud'],
  dish: ['propMetal', 'propDishSpin'],
};

const BRASS_CASING_BY_SURFACE: Readonly<Record<SurfaceMaterial, SampleName>> = {
  concrete: 'casingBrassConcrete',
  metal: 'casingBrassMetal',
  grate: 'casingBrassGrate',
  rubber: 'casingBrassSoft',
  water: 'casingWater',
  soil: 'casingBrassSoft',
};

const HULL_CASING_BY_SURFACE: Readonly<Record<SurfaceMaterial, SampleName>> = {
  concrete: 'casingHullConcrete',
  metal: 'casingHullMetal',
  grate: 'casingHullGrate',
  rubber: 'casingHullSoft',
  water: 'casingWater',
  soil: 'casingHullSoft',
};

const LOCKED_DOOR_STATES: ReadonlySet<string> = new Set(['locked', 'sealed', 'jammed']);

function addIfGameplay(out: Set<SampleName>, name: string | undefined): void {
  if (name && isGameplaySample(name)) out.add(name);
}

function addAllGameplay(out: Set<SampleName>, names: Iterable<string>): void {
  for (const name of names) addIfGameplay(out, name);
}

function addAmbiencePreset(out: Set<SampleName>, presetId: AmbiencePresetId, includePhaseVariants: boolean, phase: StationPhase): void {
  const visit = (id: AmbiencePresetId): void => {
    const preset: AmbiencePreset = AMBIENCE_PRESETS[id];
    for (const bed of preset.beds) addIfGameplay(out, bed.sample);
    for (const shot of preset.oneshots) {
      if (!includePhaseVariants && shot.phases && !shot.phases.includes(phase)) continue;
      addIfGameplay(out, shot.sound);
      if (shot.fallback) addIfGameplay(out, shot.fallback);
    }
  };
  const base: AmbiencePreset = AMBIENCE_PRESETS[presetId];
  const activeId =
    phase === 'blackout' && base.blackoutPreset
      ? resolveAmbience(base.blackoutPreset)
      : phase === 'lockdown' && base.lockdownPreset
        ? resolveAmbience(base.lockdownPreset)
        : presetId;
  visit(activeId);
  if (includePhaseVariants) {
    visit(presetId);
    if (base.lockdownPreset) visit(resolveAmbience(base.lockdownPreset));
    if (base.blackoutPreset) visit(resolveAmbience(base.blackoutPreset));
  }
}

/** Floor acoustic surfaces present in a room, matching `resolvePalette` / `floorSurfaceForKey`. */
function roomSurfaces(room: RoomData): Set<SurfaceMaterial> {
  const surfaces = new Set<SurfaceMaterial>();
  const pal = paletteFor(room.palette ?? room.area);
  const layout = room.layout;
  const floorKey: PaletteMaterialKey =
    layout?.floorMaterial && isPaletteMaterialKey(layout.floorMaterial) ? layout.floorMaterial : pal.floor;
  if (layout?.floor === 'floor_grate') surfaces.add('grate');
  else if (layout?.floor === 'floor_carpet') {
    surfaces.add('rubber');
    surfaces.add('metal');
  } else {
    surfaces.add(floorSurfaceForKey(floorKey));
  }
  for (const piece of Object.values(layout?.floorOverride ?? {})) {
    if (piece === 'floor_grate') surfaces.add('grate');
    else if (piece === 'floor_carpet') surfaces.add('rubber');
    else if (piece === 'floor_plate') surfaces.add('metal');
  }
  for (const p of room.props ?? []) {
    if (p.kit === 'floor_grate' || p.kit === 'catwalk' || p.kit === 'walkway') surfaces.add('grate');
    else if (p.kit === 'floor_carpet') surfaces.add('rubber');
    // The dome's forest floor is a `soil` collider (ep03-conservatory-overhaul D6).
    else if (p.kit === 'conservatory_dome') surfaces.add('soil');
    // The Main Stairwell's treads and landings are open grate on steel frames (ep03-stairwell-overhaul D7).
    else if (p.kit === 'stairwell_tower') {
      surfaces.add('grate');
      surfaces.add('metal');
    }
  }
  if (room.water) surfaces.add('water');
  if (surfaces.size === 0) surfaces.add('metal');
  return surfaces;
}

function roomHasGlass(room: RoomData): boolean {
  for (const piece of Object.values(room.layout?.wallOverride ?? {})) {
    if (piece.includes('glass')) return true;
  }
  return (room.props ?? []).some((p) => p.kit.includes('glass'));
}

function roomHasKit(room: RoomData, kit: string): boolean {
  return (room.props ?? []).some((p) => p.kit === kit);
}

/** Room graph for audio reachability: doors always cost 1 step, even where sealed glass links `visibleFrom`. */
export interface AudioRoomGraph {
  /** Open passages (`visibleFrom` with no door between the two rooms): 0 steps. */
  readonly open: Map<string, Set<string>>;
  /** Door connections: 1 step each. */
  readonly doors: Map<string, Array<{ room: string; door: string; authoredLocked: boolean }>>;
}

export function buildAudioRoomGraph(level: Pick<LevelData, 'rooms' | 'doors'>): AudioRoomGraph {
  const doorPairs = new Set<string>();
  const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const doors = new Map<string, Array<{ room: string; door: string; authoredLocked: boolean }>>();
  for (const d of level.doors) {
    const [a, b] = d.between;
    doorPairs.add(pairKey(a, b));
    const authoredLocked = LOCKED_DOOR_STATES.has(d.state ?? 'closed');
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      let list = doors.get(from);
      if (!list) doors.set(from, (list = []));
      list.push({ room: to, door: d.id, authoredLocked });
    }
  }
  const open = new Map<string, Set<string>>();
  const linkOpen = (a: string, b: string): void => {
    if (a === b || doorPairs.has(pairKey(a, b))) return;
    let s = open.get(a);
    if (!s) open.set(a, (s = new Set()));
    s.add(b);
  };
  for (const r of level.rooms) {
    for (const other of r.visibleFrom ?? []) {
      linkOpen(r.id, other);
      linkOpen(other, r.id);
    }
  }
  return { open, doors };
}

export interface ReachableAudioRooms {
  /** Current room + open passages (0 doors). */
  immediate: Set<string>;
  /** Rooms 1 unlocked door from `immediate`, plus their open passages. */
  adjacentUnlocked: Set<string>;
  /** Rooms 1 locked door from `immediate` (not reachable by any unlocked door): audible pacers/glass only. */
  adjacentLocked: Set<string>;
  /** Rooms 2 unlocked doors from `immediate` (approach lead time, never crossing locked encounter gates), plus their open passages. */
  approach: Set<string>;
}

/** Expand a set of rooms across zero-cost open passages. */
function expandOpen(graph: AudioRoomGraph, seeds: Iterable<string>, exclude?: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  const queue: string[] = [];
  for (const r of seeds) {
    if (exclude?.has(r) || out.has(r)) continue;
    out.add(r);
    queue.push(r);
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of graph.open.get(cur) ?? []) {
      if (exclude?.has(next) || out.has(next)) continue;
      out.add(next);
      queue.push(next);
    }
  }
  return out;
}

export function reachableAudioRooms(
  graph: AudioRoomGraph,
  room: string | null,
  doorStates?: ReadonlyMap<string, string>,
): ReachableAudioRooms {
  if (!room) return { immediate: new Set(), adjacentUnlocked: new Set(), adjacentLocked: new Set(), approach: new Set() };
  const isLocked = (door: string, authoredLocked: boolean): boolean => {
    const live = doorStates?.get(door);
    return live !== undefined ? LOCKED_DOOR_STATES.has(live) : authoredLocked;
  };
  const immediate = expandOpen(graph, [room]);
  const lockedSeeds = new Set<string>();
  const unlockedSeeds = new Set<string>();
  for (const r of immediate) {
    for (const edge of graph.doors.get(r) ?? []) {
      if (immediate.has(edge.room)) continue;
      if (isLocked(edge.door, edge.authoredLocked)) lockedSeeds.add(edge.room);
      else unlockedSeeds.add(edge.room);
    }
  }
  const adjacentUnlocked = expandOpen(graph, unlockedSeeds, immediate);
  const seenUnlocked = new Set<string>([...immediate, ...adjacentUnlocked]);
  const adjacentLocked = expandOpen(graph, lockedSeeds, seenUnlocked);
  const seen = new Set<string>([...seenUnlocked, ...adjacentLocked]);
  const appSeeds = new Set<string>();
  for (const r of adjacentUnlocked) {
    for (const edge of graph.doors.get(r) ?? []) {
      if (seen.has(edge.room)) continue;
      if (!isLocked(edge.door, edge.authoredLocked)) appSeeds.add(edge.room);
    }
  }
  const approach = expandOpen(graph, appSeeds, seen);
  return { immediate, adjacentUnlocked, adjacentLocked, approach };
}

interface SequenceAudioEntry {
  readonly def: SequenceDef;
  readonly samples: ReadonlySet<SampleName>;
  readonly emittedEvents: ReadonlySet<string>;
  readonly setFlags: ReadonlySet<string>;
  readonly spawnGroups: ReadonlySet<string>;
  /** The scene has the squad fire (`squad:scripted_fire`), with or without an enemy there. */
  readonly squadFires: boolean;
  readonly rooms: ReadonlySet<string>;
  readonly isRestore: boolean;
}

function walkStepsForAudio(
  node: unknown,
  kills: KillTable,
  samples: Set<SampleName>,
  emittedEvents: Set<string>,
  setFlags: Set<string>,
  spawnGroups: Set<string>,
  evalFlags?: Readonly<Record<string, string | number | boolean>>,
): void {
  if (Array.isArray(node)) {
    for (const item of node) walkStepsForAudio(item, kills, samples, emittedEvents, setFlags, spawnGroups, evalFlags);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const step = node as Record<string, unknown>;
  const action = step['do'];
  if (action === 'if' && evalFlags && typeof step['flag'] === 'string') {
    const actual = evalFlags[step['flag']];
    const matched = 'is' in step ? actual === step['is'] : Boolean(actual);
    const branch = matched ? step['then'] : step['else'];
    if (branch) walkStepsForAudio(branch, kills, samples, emittedEvents, setFlags, spawnGroups, evalFlags);
    return;
  }
  if (typeof action === 'string') {
    if (action === 'sfx' && typeof step['id'] === 'string') {
      addIfGameplay(samples, step['id']);
    } else if (action === 'ambience' && typeof step['id'] === 'string') {
      addAmbiencePreset(samples, resolveAmbience(step['id']), false, 'morning');
    } else if (action === 'intercom') {
      addAllGameplay(samples, ['intercomClick', 'intercomStatic']);
    } else if ((action === 'kill' || action === 'npcKill') && typeof step['kind'] === 'string') {
      const kill = kills[step['kind']];
      if (kill) {
        addAllGameplay(samples, KILL_CODE_SAMPLES);
        for (const beat of kill.beats) {
          for (const ev of beat.events ?? []) {
            if (ev.do === 'sfx' && ev.id) addAllGameplay(samples, ev.id);
          }
        }
      }
    } else if (action === 'setFlag' && typeof step['flag'] === 'string') {
      if (step['value'] !== false) {
        setFlags.add(step['flag']);
        if (step['flag'] === 'blade_voice') addAllGameplay(samples, ['bladeShriekBurst', 'stalkerSnarl']);
      }
    } else if (action === 'spawnGroup' && typeof step['group'] === 'string') {
      spawnGroups.add(step['group']);
    } else if (action === 'emit' && typeof step['event'] === 'string') {
      const ev = step['event'];
      emittedEvents.add(ev);
      if (ev === 'door:rattle') addIfGameplay(samples, 'doorRattle');
      else if (ev === 'wing:take_cover') {
        // The lab uses Josh's reactions and the creature before Freight unlocks.
        addAllGameplay(samples, [
          'freightJoshRun', 'freightJoshSteady', 'freightJoshRelief', 'footConcrete',
          'ductBang', 'ductScrape', 'ventCoverBurst', 'intercomStatic', 'stalkerSnarl', 'stalkerSniff',
          'stalkerStepProwlConcrete', 'stalkerStepBoundConcrete', 'stalkerHandSlamConcrete',
          'stalkerHandSlamMetal', 'stalkerScrapeMetal',
        ]);
      } else if (ev === 'freight:restore' || ev === 'freight:sync') addAllGameplay(samples, FREIGHT_ENCOUNTER_SAMPLES);
      else if (ev === 'transit:start_ride') addIfGameplay(samples, 'trainTunnelCruise');
      else if (ev === 'transit:juggernaut_reveal' || ev === 'transit:juggernaut_act') {
        addAllGameplay(samples, ['juggernautStep', 'juggernautKnuckle']);
      } else if (ev === 'r11:power_up') addIfGameplay(samples, 'powerBayHum');
    }
  }
  for (const val of Object.values(step)) {
    if (val && typeof val === 'object') walkStepsForAudio(val, kills, samples, emittedEvents, setFlags, spawnGroups, evalFlags);
  }
}

export interface AudioPlanState {
  room: string | null;
  flags: Readonly<Record<string, string | number | boolean>>;
  /** Sequences currently running. */
  runningScenes?: Iterable<string>;
  /** Sequences known to start immediately at entry (debug `?seq=`, jump `restart`/`then`/`into`). */
  pendingScenes?: Iterable<string>;
  /** Live door states by door id; defaults to authored `door.state` when absent. */
  doorStates?: ReadonlyMap<string, string>;
  /** Explicit shotgun ownership override (in addition to `flags['weapon:shotgun']`). */
  ownsShotgun?: boolean;
  /** The rifle is carried (ep04-scar-rifle). */
  ownsRifle?: boolean;
  /** True when `?enemies=` spawned enemies outside room spawn tables. */
  hasDebugEnemies?: boolean;
}

export interface AudioSampleResolution {
  /** Samples needed immediately (awaited before releasing player control, or promoted to urgent priority). */
  immediate: SampleName[];
  /** Samples for adjacent/approach rooms and upcoming encounters (background bounded concurrency). */
  upcoming: SampleName[];
  /** Menu-engine samples needed by reachable interactive overlays (e.g. wall terminals). */
  menuSamples: SampleName[];
}

export interface AudioPlanDeps {
  level: LevelData;
  sequences: readonly SequenceDef[];
  kills: KillTable;
  roomFoley: RoomFoleyData;
  soundLoops?: ReadonlyArray<{ readonly room: string; readonly sound: SampleName }>;
  hasSquad?: boolean;
  overheardRoom?: string;
}

const JUGGERNAUT_ANCHOR = 'r16a_juggernaut_reveal';
/** A scene's scripted volley: its shots, and any reload, need the squad's gun sounds in rooms that spawn no enemy. */
const SQUAD_FIRE_EVENT = 'squad:scripted_fire';

export class AudioSamplePlan {
  readonly graph: AudioRoomGraph;
  private readonly level: LevelData;
  private readonly kills: KillTable;
  private readonly roomsById: Map<string, RoomData>;
  private readonly doorsByRoom: Map<string, DoorData[]>;
  private readonly loopsByRoom: Map<string, Set<SampleName>>;
  private readonly foleyByRoom: Map<string, Set<SampleName>>;
  private readonly pickupsByRoom: Map<string, NonNullable<LevelData['pickups']>>;
  private readonly sequencesById: Map<string, SequenceAudioEntry>;
  private readonly sequencesByRoom: Map<string, SequenceAudioEntry[]>;
  private readonly sequencesByEvent: Map<string, SequenceAudioEntry[]>;
  private readonly restoreSequences: SequenceAudioEntry[];
  private readonly bladeGroups: Set<string>;
  private readonly hasDuctR04: boolean;
  private readonly hasIntro: boolean;
  private readonly hasShotgunPickup: boolean;
  private readonly hasSquad: boolean;
  private readonly overheardRoom: string;
  private readonly juggernautRooms: Set<string>;

  constructor(deps: AudioPlanDeps) {
    this.level = deps.level;
    this.kills = deps.kills;
    this.graph = buildAudioRoomGraph(deps.level);
    this.roomsById = new Map(deps.level.rooms.map((r) => [r.id, r]));
    this.hasSquad = deps.hasSquad ?? false;
    this.overheardRoom = deps.overheardRoom ?? 'R02';
    this.hasDuctR04 = deps.level.rooms.some((r) => (r.anchors ?? []).some((a) => a.id === 'duct_r04'));
    this.hasIntro = deps.level.rooms.some((r) => (r.anchors ?? []).some((a) => a.id === 'post_front'));
    this.hasShotgunPickup = (deps.level.pickups ?? []).some((p) => p.kind === 'weapon_shotgun');
    this.juggernautRooms = new Set(
      deps.level.rooms.filter((r) => (r.anchors ?? []).some((a) => a.id === JUGGERNAUT_ANCHOR)).map((r) => r.id),
    );

    this.doorsByRoom = new Map();
    const doorRoomsById = new Map<string, readonly [string, string]>();
    for (const d of deps.level.doors) {
      doorRoomsById.set(d.id, d.between);
      for (const r of d.between) {
        let list = this.doorsByRoom.get(r);
        if (!list) this.doorsByRoom.set(r, (list = []));
        list.push(d);
      }
    }

    this.loopsByRoom = new Map();
    for (const loop of deps.soundLoops ?? []) {
      if (!isGameplaySample(loop.sound)) continue;
      let set = this.loopsByRoom.get(loop.room);
      if (!set) this.loopsByRoom.set(loop.room, (set = new Set()));
      set.add(loop.sound);
    }

    this.foleyByRoom = new Map();
    for (const cue of deps.roomFoley.cues) {
      if (!isGameplaySample(cue.sound)) continue;
      let set = this.foleyByRoom.get(cue.room);
      if (!set) this.foleyByRoom.set(cue.room, (set = new Set()));
      set.add(cue.sound);
    }

    this.pickupsByRoom = new Map();
    const pickupRoomsByItem = new Map<string, Set<string>>();
    for (const p of deps.level.pickups ?? []) {
      let list = this.pickupsByRoom.get(p.room);
      if (!list) this.pickupsByRoom.set(p.room, (list = []));
      list.push(p);
      const key = p.item ?? p.kind;
      if (key) {
        let rooms = pickupRoomsByItem.get(key);
        if (!rooms) pickupRoomsByItem.set(key, (rooms = new Set()));
        rooms.add(p.room);
      }
    }

    // Trigger emit -> rooms that define it, for mapping sequence triggers back to their room.
    const triggerRooms = new Map<string, Set<string>>();
    const addTriggerRoom = (ev: string, roomId: string): void => {
      let set = triggerRooms.get(ev);
      if (!set) triggerRooms.set(ev, (set = new Set()));
      set.add(roomId);
    };
    this.bladeGroups = new Set();
    for (const r of deps.level.rooms) {
      for (const t of r.triggers ?? []) {
        addTriggerRoom(t.emit, r.id);
        addTriggerRoom(`trigger:${t.emit}`, r.id);
      }
      for (const n of r.npcs ?? []) {
        if (n.talk?.event) addTriggerRoom(n.talk.event, r.id);
      }
      for (const sp of r.spawns ?? []) {
        if (sp.variant === 'bladeHunter' && sp.group) this.bladeGroups.add(sp.group);
      }
    }

    this.sequencesById = new Map();
    this.sequencesByRoom = new Map();
    this.sequencesByEvent = new Map();
    this.restoreSequences = [];

    for (const def of deps.sequences) {
      const samples = new Set<SampleName>();
      const emittedEvents = new Set<string>();
      const setFlags = new Set<string>();
      const spawnGroups = new Set<string>();
      walkStepsForAudio(def.steps, deps.kills, samples, emittedEvents, setFlags, spawnGroups);

      const rooms = new Set<string>();
      if (def.room !== undefined) {
        for (const r of typeof def.room === 'string' ? [def.room] : def.room) {
          if (this.roomsById.has(r)) rooms.add(r);
        }
      }
      const trig = def.trigger;
      let isRestore = false;
      if (trig) {
        if (trig.event === 'room:entered' && typeof trig.match?.['id'] === 'string') {
          if (this.roomsById.has(trig.match['id'])) rooms.add(trig.match['id']);
        } else if (trig.event === 'game:mode') {
          isRestore = true;
        } else if (trig.event.startsWith('door:') && typeof trig.match?.['id'] === 'string') {
          const pair = doorRoomsById.get(trig.match['id']);
          if (pair) {
            rooms.add(pair[0]);
            rooms.add(pair[1]);
          }
        } else if ((trig.event === 'pickup:taken' || trig.event === 'item:given') && typeof trig.match?.['id'] === 'string') {
          for (const r of pickupRoomsByItem.get(trig.match['id']) ?? []) rooms.add(r);
        }
        for (const r of triggerRooms.get(trig.event) ?? []) rooms.add(r);
      }

      const entry: SequenceAudioEntry = { def, samples, emittedEvents, setFlags, spawnGroups, squadFires: emittedEvents.has(SQUAD_FIRE_EVENT), rooms, isRestore };
      this.sequencesById.set(def.id, entry);
      if (isRestore) this.restoreSequences.push(entry);
      if (trig) {
        let list = this.sequencesByEvent.get(trig.event);
        if (!list) this.sequencesByEvent.set(trig.event, (list = []));
        list.push(entry);
      }
      for (const r of rooms) {
        let list = this.sequencesByRoom.get(r);
        if (!list) this.sequencesByRoom.set(r, (list = []));
        list.push(entry);
      }
    }
  }

  /** Resolve immediate, upcoming, and menu audio sample lists for the current/destination state. */
  resolve(state: AudioPlanState): AudioSampleResolution {
    const immediate = new Set<SampleName>();
    const upcoming = new Set<SampleName>();
    const menuSamples = new Set<SampleName>();

    const flags = state.flags;
    const phase: StationPhase = flags['station_power'] === 'backup' ? 'blackout' : flags['drop_started'] ? 'lockdown' : 'morning';
    const act = currentAct(this.level.acts, flags);
    const armed = act?.armed !== false && sidearmAllowed(flags, this.hasDuctR04);
    const flashlightOn = actFlashlight(this.level.acts, flags);
    const ownsShotgun = state.ownsShotgun ?? (!this.hasShotgunPickup || flags['weapon:shotgun'] === true);

    if (flashlightOn) addAllGameplay(immediate, FLASHLIGHT_SAMPLES);
    if (armed) {
      addAllGameplay(immediate, PISTOL_SAMPLES);
      addAllGameplay(immediate, ['propGlassHard', 'propMetal', 'propThud', 'propCartKnock']);
      if (ownsShotgun) addAllGameplay(immediate, SHOTGUN_SAMPLES);
      if (state.ownsRifle || flags['weapon:rifle'] === true) addAllGameplay(immediate, RIFLE_SAMPLES);
    }
    if (state.hasDebugEnemies) {
      addAllGameplay(immediate, COMBAT_SAMPLES);
      if (this.hasSquad) addAllGameplay(immediate, SQUAD_COMBAT_SAMPLES);
    }
    if (flags['blade_voice'] === true) addAllGameplay(immediate, ['bladeShriekBurst', 'stalkerSnarl']);

    const reach = reachableAudioRooms(this.graph, state.room, state.doorStates);
    const immediateRooms = reach.immediate;
    const upcomingRooms = new Set<string>([...reach.adjacentUnlocked, ...reach.approach]);

    for (const r of immediateRooms) this.addRoomSamples(r, immediate, menuSamples, { phase, flags, armed, ownsShotgun, includePhaseVariants: false });
    for (const r of upcomingRooms) this.addRoomSamples(r, upcoming, menuSamples, { phase, flags, armed, ownsShotgun, includePhaseVariants: true });
    // Behind a locked door (1 door away), prepare only what can be heard through the door/glass (pacers, prop loops, doors).
    for (const r of reach.adjacentLocked) this.addLockedAdjacentSamples(r, upcoming, flags);
    // Immediate rooms' alternate phase ambience variants can warm in background so power/lockdown transitions stay smooth.
    for (const r of immediateRooms) {
      const room = this.roomsById.get(r);
      if (room) addAmbiencePreset(upcoming, resolveAmbience(room.atmosphere?.ambience), true, phase);
    }

    // Immediate sequences: running scenes, explicitly pending entry scenes, restore sequences eligible now,
    // and eligible sequences owned by immediate rooms.
    const immediateSeqs = new Set<SequenceAudioEntry>();
    for (const id of state.runningScenes ?? []) {
      const e = this.sequencesById.get(id);
      if (e) immediateSeqs.add(e);
    }
    for (const id of state.pendingScenes ?? []) {
      const e = this.sequencesById.get(id);
      if (e) immediateSeqs.add(e);
    }
    // CutsceneController starts `intro_shift_change` directly on levels with `post_front` before `introSeen`.
    if (this.hasIntro && !flags['introSeen'] && state.room === this.level.playerStart.room) {
      const intro = this.sequencesById.get('intro_shift_change');
      if (intro) immediateSeqs.add(intro);
    }
    for (const e of this.restoreSequences) {
      if (this.isEligible(e, flags)) immediateSeqs.add(e);
    }
    for (const r of immediateRooms) {
      for (const e of this.sequencesByRoom.get(r) ?? []) {
        if (this.isEligible(e, flags)) immediateSeqs.add(e);
      }
    }

    // Expand chained sequences emitted by immediate scenes, and record flags they set (for 1-hop upcoming eligibility).
    const immediateExpanded = this.expandChained(immediateSeqs, flags);
    const soonFlags: Record<string, string | number | boolean> = { ...flags };
    for (const e of immediateExpanded) {
      this.addSequenceSamples(e, immediate, flags);
      for (const f of e.setFlags) soonFlags[f] = true;
    }
    // If an active/immediate scene will arm the player (e.g. Ep1 `drop` setting `gunDrawn`, or `act_jay`),
    // prepare weapon/flashlight cues ahead of the handoff.
    if (!armed && (currentAct(this.level.acts, soonFlags)?.armed !== false && sidearmAllowed(soonFlags, this.hasDuctR04))) {
      addAllGameplay(upcoming, PISTOL_SAMPLES);
    }
    if (!flashlightOn && actFlashlight(this.level.acts, soonFlags)) {
      addAllGameplay(upcoming, FLASHLIGHT_SAMPLES);
    }

    // Upcoming sequences: eligible sequences owned by unlocked adjacent/approach rooms (including flags set by immediate scenes).
    const upcomingSeqs = new Set<SequenceAudioEntry>();
    for (const r of upcomingRooms) {
      for (const e of this.sequencesByRoom.get(r) ?? []) {
        if (!immediateExpanded.has(e) && this.isEligible(e, soonFlags)) upcomingSeqs.add(e);
      }
    }
    for (const e of this.expandChained(upcomingSeqs, soonFlags)) {
      if (!immediateExpanded.has(e)) this.addSequenceSamples(e, upcoming, soonFlags);
    }

    for (const s of immediate) upcoming.delete(s);
    return {
      immediate: [...immediate],
      upcoming: [...upcoming],
      menuSamples: [...menuSamples],
    };
  }

  private isEligible(entry: SequenceAudioEntry, flags: Readonly<Record<string, string | number | boolean>>): boolean {
    const trig = entry.def.trigger;
    if (!trig) return true;
    if (trig.unless && flags[trig.unless]) return false;
    if (trig.requires && !flags[trig.requires]) return false;
    return true;
  }

  private expandChained(seeds: Iterable<SequenceAudioEntry>, flags: Readonly<Record<string, string | number | boolean>>): Set<SequenceAudioEntry> {
    const visited = new Set<SequenceAudioEntry>();
    const queue: SequenceAudioEntry[] = [];
    for (const e of seeds) {
      if (visited.has(e)) continue;
      visited.add(e);
      queue.push(e);
    }
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const ev of cur.emittedEvents) {
        for (const next of this.sequencesByEvent.get(ev) ?? []) {
          if (visited.has(next)) continue;
          if (next.def.trigger?.unless && flags[next.def.trigger.unless]) continue;
          visited.add(next);
          queue.push(next);
        }
      }
      // Also follow sequences chained onto `sequence:ended` for `cur.def.id`.
      for (const next of this.sequencesByEvent.get('sequence:ended') ?? []) {
        if (visited.has(next)) continue;
        if (next.def.trigger?.match?.['id'] !== cur.def.id) continue;
        if (next.def.trigger?.unless && flags[next.def.trigger.unless]) continue;
        visited.add(next);
        queue.push(next);
      }
    }
    return visited;
  }

  private addSequenceSamples(
    entry: SequenceAudioEntry,
    out: Set<SampleName>,
    flags: Readonly<Record<string, string | number | boolean>>,
  ): void {
    if (entry.isRestore) {
      const samples = new Set<SampleName>();
      const emitted = new Set<string>();
      const setFlags = new Set<string>();
      const groups = new Set<string>();
      walkStepsForAudio(entry.def.steps, this.kills, samples, emitted, setFlags, groups, flags);
      for (const s of samples) out.add(s);
      if (this.hasSquad && emitted.has(SQUAD_FIRE_EVENT)) addAllGameplay(out, SQUAD_COMBAT_SAMPLES);
      if (groups.size > 0) {
        addAllGameplay(out, COMBAT_SAMPLES);
        if (this.hasSquad) addAllGameplay(out, SQUAD_COMBAT_SAMPLES);
        for (const g of groups) {
          if (this.bladeGroups.has(g)) addAllGameplay(out, ['bladeShriekBurst', 'stalkerSnarl']);
        }
      }
      return;
    }
    for (const s of entry.samples) out.add(s);
    if (this.hasSquad && entry.squadFires) addAllGameplay(out, SQUAD_COMBAT_SAMPLES);
    if (entry.spawnGroups.size > 0) {
      addAllGameplay(out, COMBAT_SAMPLES);
      if (this.hasSquad) addAllGameplay(out, SQUAD_COMBAT_SAMPLES);
      for (const g of entry.spawnGroups) {
        if (this.bladeGroups.has(g)) addAllGameplay(out, ['bladeShriekBurst', 'stalkerSnarl']);
      }
    }
  }

  /** Sounds audible through a locked door or observation glass from the next room (pacers, prop loops, door hardware). */
  private addLockedAdjacentSamples(
    roomId: string,
    out: Set<SampleName>,
    flags: Readonly<Record<string, string | number | boolean>>,
  ): void {
    const room = this.roomsById.get(roomId);
    if (!room) return;
    for (const pacer of room.pacers ?? []) {
      if (pacer.hiddenWhen && flags[pacer.hiddenWhen]) continue;
      addAllGameplay(out, pacer.roar?.sounds ?? []);
    }
    for (const loopSound of this.loopsByRoom.get(roomId) ?? []) out.add(loopSound);
    for (const door of this.doorsByRoom.get(roomId) ?? []) {
      addAllGameplay(out, DOOR_KIT_SAMPLES[door.kit]);
      const openSfx = door.params?.['openSfx'];
      if (typeof openSfx === 'string') addIfGameplay(out, openSfx);
    }
  }

  private addRoomSamples(
    roomId: string,
    out: Set<SampleName>,
    menuOut: Set<SampleName>,
    ctx: { phase: StationPhase; flags: Readonly<Record<string, string | number | boolean>>; armed: boolean; ownsShotgun: boolean; includePhaseVariants: boolean },
  ): void {
    const room = this.roomsById.get(roomId);
    if (!room) return;

    if (this.level.id === 'upper_deck') addAllGameplay(out, upperSamples(roomId, ctx.flags, COMBAT_SAMPLES));

    // 1. Ambience preset + room lighting buzz/hum/sparks.
    addAmbiencePreset(out, resolveAmbience(room.atmosphere?.ambience), ctx.includePhaseVariants, ctx.phase);
    const lights = room.lights ?? [];
    if (lights.some((l) => l.slot !== 'pendant' && l.pattern !== 'off')) addIfGameplay(out, 'fluorescentBuzz');
    if (lights.some((l) => l.pattern === 'flicker' || l.pattern === 'dying' || l.pattern === 'failing')) addIfGameplay(out, 'tubeStrike');
    if (ctx.phase === 'blackout' || ctx.includePhaseVariants) {
      if (lights.some((l) => (l.backupScale ?? 0) > 0)) addIfGameplay(out, 'backupHum');
    }

    // 2. Floor surfaces (footsteps + casings when armed + water splashes).
    const surfaces = roomSurfaces(room);
    for (const surf of surfaces) {
      addIfGameplay(out, soundForSurface(surf));
      if (ctx.armed) {
        addIfGameplay(out, BRASS_CASING_BY_SURFACE[surf]);
        if (ctx.ownsShotgun) addIfGameplay(out, HULL_CASING_BY_SURFACE[surf]);
      }
    }
    if (room.water || surfaces.has('water')) {
      addAllGameplay(out, WATER_SPLASH_SAMPLES);
      if (ctx.armed) addIfGameplay(out, 'casingWater');
    }
    if (ctx.armed && roomHasGlass(room)) addIfGameplay(out, 'glassThud');

    // 3. Doors touching this room.
    for (const door of this.doorsByRoom.get(roomId) ?? []) {
      addAllGameplay(out, DOOR_KIT_SAMPLES[door.kit]);
      addAllGameplay(out, ['doorDenied', 'doorUnlocked']);
      const openSfx = door.params?.['openSfx'];
      if (typeof openSfx === 'string') addIfGameplay(out, openSfx);
    }

    // 4. Prop sound loops & kit prop one-shots.
    for (const loopSound of this.loopsByRoom.get(roomId) ?? []) out.add(loopSound);
    for (const prop of room.props ?? []) {
      if (prop.hiddenWhen && ctx.flags[prop.hiddenWhen]) continue;
      if (prop.shownWhen && !ctx.flags[prop.shownWhen] && !ctx.includePhaseVariants) continue;
      if (prop.dynamic?.sound) addAllGameplay(out, PROP_IMPACT_SAMPLES[prop.dynamic.sound]);
      if (prop.kit === 'chem_synthesizer') addAllGameplay(out, CHEM_ENCOUNTER_SAMPLES);
      else if (prop.kit === 'wall_terminal' || prop.kit === 'relay_signal_console') {
        for (const s of TERMINAL_MENU_SAMPLES) menuOut.add(s);
      }
      else if (prop.kit === 'ceiling_vent' || prop.kit === 'vent_grate') addIfGameplay(out, 'grateClatter');
      else if (prop.kit === 'signals_reels') addIfGameplay(out, 'relayClick');
      else if (prop.kit === 'dehumidifier') addIfGameplay(out, 'humidityAlarm');
      else if (prop.kit === 'hydro_mister' || prop.kit === 'mist_bar') addAllGameplay(out, ['misterValve', 'misterSpray', 'misterSputter']);
      // The lever sequence starts from the prop, so its first sound must be ready before the interaction.
      else if (prop.kit === 'ep02_freight_release' && prop.params?.['part'] === 'armed') addIfGameplay(out, 'batteryLeverPull');
      else if (prop.kit === 'power_cell_dock' || prop.kit === 'power_cell') {
        addAllGameplay(out, ['batteryLeverPull', 'batteryDrop', 'batteryInsert', 'batteryLeverLock', 'batteryPickup']);
      } else if (prop.kit === 'intercom') addAllGameplay(out, ['intercomClick', 'intercomStatic']);
      else if (prop.kit === 'ambient_loop' && typeof prop.params?.['sound'] === 'string') addIfGameplay(out, prop.params['sound']);
    }

    // 5. Room foley, Commons ambient life, and scenery pacers.
    if (this.level.id === 'mina_morning') {
      if (roomId === 'U06' || roomId === 'U04' || roomId === 'U03') addAllGameplay(out, ['crewLocker', 'coatShift', 'relayClick']);
      if (roomId === 'U18' || roomId === 'MCAR' || roomId === 'C00_lift_lobby') addIfGameplay(out, 'liftTravel');
      if (roomId === 'E02_signals_exchange' || roomId === 'E04_waiting_room' || roomId === 'E03_front_office') {
        addAllGameplay(out, ['officeType', 'officeChair', 'coatShift']);
      }
      if (roomId === 'B01_skybridge') addIfGameplay(out, 'railCreak');
    }
    for (const s of this.foleyByRoom.get(roomId) ?? []) out.add(s);
    if (roomId === this.overheardRoom && !ctx.flags['drop_started']) addAllGameplay(out, COMMONS_LIFE_SAMPLES);
    for (const pacer of room.pacers ?? []) {
      if (pacer.hiddenWhen && ctx.flags[pacer.hiddenWhen]) continue;
      addAllGameplay(out, pacer.roar?.sounds ?? []);
    }

    // 6. Pickups in this room.
    for (const pickup of this.pickupsByRoom.get(roomId) ?? []) {
      if (pickup.shownWhen && !ctx.flags[pickup.shownWhen] && !ctx.includePhaseVariants) continue;
      if (pickup.kind) {
        const sound = PICKUP_SOUNDS[pickup.kind];
        if (sound) addIfGameplay(out, sound);
        if (pickup.kind === 'weapon_shotgun') addAllGameplay(out, SHOTGUN_SAMPLES);
        if (pickup.kind === 'weapon_rifle') addAllGameplay(out, RIFLE_SAMPLES);
      }
    }

    // 6b. Examinable objects in this room (examine-objects D12): the foley of holding and working one.
    if (room.examinables?.length) addAllGameplay(out, EXAMINE_SAMPLES);

    // 7. Enemy spawns & combat in this room.
    const spawns = room.spawns ?? [];
    if (spawns.length > 0) {
      addAllGameplay(out, COMBAT_SAMPLES);
      if (this.hasSquad) addAllGameplay(out, SQUAD_COMBAT_SAMPLES);
      if (spawns.some((sp) => sp.variant === 'bladeHunter')) addAllGameplay(out, ['bladeShriekBurst', 'stalkerSnarl']);
    }

    // 8. Encounter / setpiece banks owned by this room.
    // Freight Storage belongs to `freight_hall` (and `freight_storage_enter` via `freight:restore`), so locked
    // `D_W2_freight` keeps it out of W2 until unlocked or entered directly.
    if (roomId === 'freight_hall') addAllGameplay(out, FREIGHT_ENCOUNTER_SAMPLES);
    if (roomId === 'S01') addAllGameplay(out, STAIRWELL_ENCOUNTER_SAMPLES);
    if (roomId === 'C01_conservatory') addAllGameplay(out, CONSERVATORY_ENCOUNTER_SAMPLES);
    if (roomId === 'B01_skybridge' || roomId === 'H01_relay_gallery' || roomId === 'H02_hale_booth') {
      addAllGameplay(out, RELAY_ENCOUNTER_SAMPLES);
    }
    if (/^E0\d_/.test(roomId) || roomId === 'B01_entry' || roomId === 'B01_skybridge') addAllGameplay(out, SIGNALS_WING_SAMPLES);
    if (this.juggernautRooms.has(roomId)) addAllGameplay(out, ['juggernautStep', 'juggernautKnuckle']);
    if (roomId === 'R15a' || roomId === 'R16a') addIfGameplay(out, 'trainTunnelCruise');
    // Room intercoms declared on `room.intercoms` (if any) or props.
    if (roomHasKit(room, 'intercom_grille')) addAllGameplay(out, ['intercomClick', 'intercomStatic']);
  }
}

/** Immediate sample set for non-station sandbox worlds (`demo`, `lab`, `corner`). */
export function resolveSandboxAudio(opts: { kind: 'demo' | 'lab' | 'corner'; hasDebugEnemies: boolean }): AudioSampleResolution {
  const immediate = new Set<SampleName>();
  addAllGameplay(immediate, FLASHLIGHT_SAMPLES);
  addAllGameplay(immediate, PISTOL_SAMPLES);
  addAllGameplay(immediate, SHOTGUN_SAMPLES);
  addAllGameplay(immediate, ['footPlate', 'footConcrete', 'casingBrassMetal', 'casingBrassGrate', 'casingBrassConcrete', 'casingHullMetal', 'casingHullGrate', 'casingHullConcrete']);
  if (opts.kind === 'demo') {
    addAllGameplay(immediate, ['roomTone', 'ventFan', 'waterRumble', 'consoleHum', 'fluorescentBuzz', 'drip', 'metalKnock', 'hullGroan', 'creak', 'pressurePing', 'consoleBeep', 'klaxon', 'distantMoan']);
  } else {
    addAmbiencePreset(immediate, 'hull_hum', false, 'morning');
  }
  if (opts.hasDebugEnemies) addAllGameplay(immediate, COMBAT_SAMPLES);
  return { immediate: [...immediate], upcoming: [], menuSamples: [] };
}
