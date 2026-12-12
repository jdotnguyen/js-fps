import * as THREE from 'three';
import { struckFrom, type HitInfo } from '../../actors/hit.ts';
import { CriticalSpring, hitStrength } from '../../actors/hitFlinch.ts';
import { PLAYER_TUNING, type Player } from '../../actors/player.ts';
import type { EventBus } from '../../core/events.ts';
import type { Input } from '../../core/input.ts';
import { PISTOL_RELOAD } from '../../game/pistolTiming.ts';
import { disposeTexture } from '../materials.ts';
import { makeStationRadio } from '../../world/kit/stationRadio.ts';
import { buildPowerCellMesh } from '../../world/kit/transitPuzzles.ts';
import { flashingState } from '../flashing.ts';
import type { ClipName, GlbWeapon, PlayOptions, WeaponModels } from './glbWeapons.ts';
import { WEAPON_IDS, type WeaponId } from './rig.ts';

export type HeldPropKind = 'power_cell' | 'station_radio';

/**
 * Where each camera-space held prop sits (camera space, m and rad): x across, y from `down` (out of view below) to `up`,
 * z from `zDown` to `zUp`, pitched forward `pitchDown` on the way up to `pitchUp`, turned `yaw`. `hidesArms`: the
 * body's own arms are hidden while it shows, as under a weapon.
 */
const HELD_POSES: Readonly<Record<HeldPropKind, { x: number; down: number; up: number; zDown: number; zUp: number; pitchDown: number; pitchUp: number; yaw: number; hidesArms: boolean }>> = {
  // power-cell-dock spec: the battery in lower-mid view.
  power_cell: { x: 0.08, down: -0.74, up: -0.34, zDown: -0.52, zUp: -0.58, pitchDown: 0.55, pitchUp: 0.14, yaw: -0.28, hidesArms: true },
  // research-wing spec: the station radio raised a little into the lower right, its display to the eye, for Voss's call.
  station_radio: { x: 0.2, down: -0.6, up: -0.165, zDown: -0.4, zUp: -0.44, pitchDown: 0.15, pitchUp: -0.25, yaw: -0.35, hidesArms: false },
};

/**
 * An examined object in the held slot (examine-objects D1): its model's root (centred on the object, with its own light),
 * how far it reaches from its centre at rest and at most in any state (`render/examine/fit.ts`). `onLowered` runs once it
 * is out of view and off the slot, or replaced by another.
 */
export interface HeldExamine {
  root: THREE.Object3D;
  radius: number;
  reach: number;
  onLowered?: () => void;
}

/**
 * The examine pose (examine-objects D1): the object's reach at rest fills `fill` of half the view's height (about 40% of
 * the screen tall), unless its widest reach in any state would pass `edge` of it, which sets the distance instead, so
 * turning it or opening its parts never leaves the frame. The distance follows the live FOV, so the session's focus zoom
 * changes the perspective, not the size. Its centre sits `drop` of the half-height below the crosshair (none: the centre
 * ray, which targets parts, passes through the point it turns about, so any part can be turned under the dot); it rises
 * over `raise` seconds from below the screen, pitched `pitch` toward the eye.
 */
const EXAMINE_POSE = { fill: 0.46, edge: 0.92, drop: 0, near: 0.14, far: 0.6, pitch: 0.6, raise: 0.3 } as const;

declare module '../../core/events.ts' {
  interface EventMap {
    'weapon:fired': { weapon: WeaponId };
    /** Where Jay's shot (its first pellet) struck the level, and the way it was travelling (normalised). */
    'weapon:impact': { weapon: WeaponId; x: number; y: number; z: number; dx: number; dy: number; dz: number };
    /** The impact was on armoured glass: chipped, never through (medbay-attack "Shooting the glass"). */
    'weapon:glass': { weapon: WeaponId; x: number; y: number; z: number };
    'weapon:dryFire': { weapon: WeaponId };
    /** `duration` (s) and `empty` are set for the magazine weapons (pistol, rifle), whose reload is a fixed-length animation. */
    'weapon:reloadStart': { weapon: WeaponId; duration?: number; empty?: boolean };
    'weapon:reloaded': { weapon: WeaponId; loaded: number; reserve: number };
    /** A shotgun shell goes into the tube (once per shell during a reload). */
    'weapon:shellInsert': { weapon: WeaponId };
    /** A sound moment inside a weapon animation (see CUES): the audio hangs its samples on these instead of guessing timings. */
    'weapon:cue': { weapon: WeaponId; cue: WeaponCue };
    'weapon:equipped': { weapon: WeaponId };
  }
}

/**
 * Sound moments, each emitted at a fixed point of a GLB clip (seconds into it, see CUES). `eject`: the shotgun's spent hull
 * leaves the port. `charge`: the rifle's charging handle, pulled and let go at the end of a reload from empty.
 */
export type WeaponCue = 'magOut' | 'magIn' | 'slide' | 'eject' | 'charge';

/**
 * First-person weapon viewmodels (ADR-0005): the animated pistol and shotgun GLBs (skinned arms + gun,
 * glbWeapons.ts) driven by their own clips for firing, reloading and (the pistol) drawing, with procedural
 * sway / bob / recoil springs, aim and sprint poses layered on top. The state machine (ammo, switching,
 * cooldowns) is unchanged; clip lengths set the timings. Ammo here is a local stand-in until the weapon
 * state machine and weapons.json land.
 */

/** Seconds into the named clip at which a sound lands (read off the clips' bone tracks, swap-viewmodels-to-just-models design D5 to D7). */
export const CUES = {
  pistol: {
    /** Magazine leaves the grip (Reload). Shared with Giles's reload (game/pistolTiming.ts). */
    magOut: PISTOL_RELOAD.magOut,
    /** Fresh magazine seats. */
    magIn: PISTOL_RELOAD.magIn,
    /** Rack sound start, near the end of the reload (see PISTOL_RELOAD.slide). */
    slide: PISTOL_RELOAD.slide,
    /**
     * Drawing the pistol ends with the same rack: after Take, Reload plays from here (the support hand on its way to the
     * slide) to its end. `Take` itself never moves the slide.
     */
    rackFrom: 2.55,
    /** Cross-fade from the drawn pose into the rack, seconds. */
    rackFade: 0.2,
  },
  // The Benelli M4 (benelli-viewmodel): semi-automatic, so a shot is the recoil and the bolt cycling, with no pump.
  shotgun: {
    /** The bolt is back and the spent hull leaves the port, into Shoot and ShootLast. */
    eject: 0.05,
    /** Shoot has settled and the next shot may fire. */
    ready: 0.65,
    /**
     * Shell-in sound / ammo tick, into ReloadOne and ReloadOne2: the shell seats in the tube 0.07 s later (0.69 s and 0.90 s),
     * which is where the sample's transient is.
     */
    shellOne: 0.62,
    shellOne2: 0.83,
    /**
     * A part-full reload plays one of ReloadOne and ReloadOne2 (in turn, one per reload) with its loop
     * (scripts/build-benelli-viewmodel.mjs LOOPS, the same times). The clip rolls the gun in and loads the first shell. At
     * `at`, the hand at rest after the push, with more to load the loop takes over at `enter`, the same pose: the hand goes
     * back to the side-saddle, takes the next shell, pushes it home (`shell`: its cue, 0.07 s before it seats) and rests
     * at `enter` again. After the last shell the clip goes on from `at`, back to the grip and the gun rolled out.
     */
    loops: {
      ReloadOne: { loop: 'ReloadOneLoop', at: 0.8, enter: 0.522, shell: 0.358 },
      ReloadOne2: { loop: 'ReloadOne2Loop', at: 0.95, enter: 0.626, shell: 0.513 },
    },
    /** The same, into ReloadFull: its seven shells go in from 0.69 s, one about every 0.83 s. */
    shellFull: [0.62, 1.43, 2.27, 3.1, 3.94, 4.77, 5.6],
    /** Where ReloadFull goes on once the gun is full (or the reserve is out): the hand on the bolt, which drops at 6.16 s. */
    fullEnd: 6.0,
  },
  // The SCAR (ep04-scar-rifle D4), read off its Reload clip: one clip for both reloads.
  rifle: {
    /** The magazine leaves the well. */
    magOut: 0.95,
    /** The fresh magazine seats at 1.95 s; the sample's click is 0.1 s in. */
    magIn: 1.85,
    /** The support hand pulls the charging handle and lets it go (empty reloads only). */
    charge: 3.45,
    /**
     * A part-full reload leaves out the charging handle: at `skipFrom` (the hand back from the magazine) it cross-fades over
     * `skipFade` to `skipTo` (the hand back from the handle) and plays on to the end.
     */
    skipFrom: 2.6,
    skipTo: 4.0,
    skipFade: 0.15,
  },
} as const;

type V3 = [number, number, number];
interface Pose {
  p: V3;
  r: V3;
}
interface PoseSet {
  hip: Pose;
  aim: Pose;
  sprint: Pose;
  lowered: Pose;
}
/** Per-weapon motion character. The pistol's values reproduce the original stiff-ish behaviour; the shotgun is heavier and looser. */
interface Feel {
  /** Gain on the fast sway layer's position / rotation (negative position gain flips it to trail the view). */
  swayPos: number;
  swayRot: number;
  /** Slow, heavy inertia layer: the gun lags the view and dips on footsteps and shots. 0 = off. */
  weight: number;
  /** Breathing / idle drift gain. */
  idle: number;
  /** Walk-bob gain. */
  bob: number;
  /** Strafe lean gain. */
  strafe: number;
  /** Random roll twist kicked on each shot. */
  twist: number;
  /** Aim and sprint blends settle with a small overshoot instead of a hard ease. */
  soft: boolean;
}
interface Spec {
  feel: Feel;
  /** Fires for as long as the trigger is held, every `interval` (the rifle). The others fire once per press. */
  auto?: boolean;
  /** Automatic fire: each of the first six shots of a burst kicks the view this much more than the last (share of `kick`). */
  climb?: number;
  /** Muzzle flash: how long it shows (s), its size and its light. */
  flash: { time: number; scale: number; light: number };
  mag: number;
  startReserve: number;
  interval: number;
  recoilZ: number;
  recoilRx: number;
  kick: number;
  poses: PoseSet;
}

export const SPECS: Readonly<Record<WeaponId, Spec>> = {
  // Pose positions place the model's reference point (glbWeapons.ts: the grip) in camera space, metres; rotations pivot about it.
  // The hip pose is the authored framing seen from a forward eye (design D2); aim puts the sights (WEAPON_MODELS rearSight and
  // frontSight) on the view axis, pitched and turned to the sight line with the rear sight about 0.104 m from the eye, and
  // sights.test.ts holds it there (shotgun-ads-alignment-and-focus D2). Sprint and
  // lowered pitch the muzzle DOWN (negative x): the old poses pitched it up, which swings a 1 m shotgun barrel across the view.
  pistol: {
    feel: { swayPos: 1, swayRot: 1, weight: 0, idle: 1, bob: 1, strafe: 0, twist: 0, soft: false },
    mag: 12,
    startReserve: 36,
    interval: 0.24,
    // The Shoot clip moves the gun a few millimetres (the old Fire clip threw it a third of a metre), so these springs carry the recoil.
    recoilZ: 1.6,
    recoilRx: 24,
    kick: 1.4,
    flash: { time: 0.055, scale: 0.7, light: 6 },
    poses: {
      hip: { p: [0.012, -0.095, -0.126], r: [0, 0, 0] },
      aim: { p: [0.003, -0.0609, -0.1273], r: [0.0207, 0.0056, 0] },
      sprint: { p: [0, -0.1, -0.1], r: [-0.3, 0.45, -0.2] },
      lowered: { p: [-0.018, -0.3, -0.1], r: [-0.7, 0.3, 0] },
    },
  },
  shotgun: {
    // The Idle clip breathes, so the procedural breathing is off (idle: 0).
    feel: { swayPos: -1.2, swayRot: 1.2, weight: 0.5, idle: 0, bob: 1.3, strafe: 0.6, twist: 3, soft: true },
    mag: 6,
    startReserve: 18,
    // Shoot is the recoil and the bolt cycling; the next shot waits for it to settle.
    interval: CUES.shotgun.ready,
    recoilZ: 2.1,
    recoilRx: 38,
    kick: 3.6,
    flash: { time: 0.085, scale: 1.5, light: 14 },
    poses: {
      hip: { p: [0.0528, -0.096, -0.06], r: [0, 0, 0] },
      aim: { p: [0.0012, -0.0557, -0.0551], r: [-0.0153, -0.0004, 0] },
      sprint: { p: [0.104, -0.12, -0.095], r: [-0.3, 0.55, -0.2] },
      lowered: { p: [0.063, -0.47, -0.095], r: [-0.9, 0.3, 0] },
    },
  },
  // The SCAR (ep04-scar-rifle D3, D9): automatic, 600 rounds a minute. Its Idle clip is one frame, so the procedural breathing is
  // on. The hip pose is framed like the shotgun's: the rear sight 4 cm right of and below the eye, 0.12 m out, both hands on the
  // gun. At aim the sights are on the view axis with the aperture 0.104 m from the eye.
  rifle: {
    feel: { swayPos: -1, swayRot: 1.1, weight: 0.4, idle: 1, bob: 1.2, strafe: 0.5, twist: 1.2, soft: true },
    auto: true,
    climb: 0.12,
    mag: 30,
    startReserve: 60,
    interval: 0.1,
    recoilZ: 0.9,
    recoilRx: 14,
    kick: 0.9,
    flash: { time: 0.04, scale: 1.1, light: 9 },
    poses: {
      hip: { p: [0.04, -0.088, -0.336], r: [0, 0, 0] },
      aim: { p: [-0.0008, -0.048, -0.32], r: [0, 0.0035, 0] },
      sprint: { p: [-0.02, -0.15, -0.28], r: [-0.25, 0.55, -0.25] },
      lowered: { p: [0.05, -0.46, -0.37], r: [-0.9, 0.3, 0] },
    },
  },
};

/** A weapon's authored aim pose (camera space, about the grip), read by the sight alignment test. */
export function aimPose(id: WeaponId): Readonly<Pose> {
  return SPECS[id].poses.aim;
}

/** The ADS focus input: which weapon's profile, and how strongly (0 to 1). */
export interface AimFocus {
  weapon: WeaponId;
  amount: number;
}

/** Seconds for the shotgun's focus to leave and return around a reload (about how long its clips take to tilt the gun away and back). */
const ON_SIGHTS_TIME = 0.35;

/** A weapon without draw and holster clips (the shotgun) is raised and lowered by the `lowered` pose over these seconds. */
const DRAW_TIME = 0.5;
const HIDE_TIME = 0.3;

type ShotgunOneClip = keyof typeof CUES.shotgun.loops;
type ShotgunReloadClip = ShotgunOneClip | 'ReloadOneLoop' | 'ReloadOne2Loop' | 'ReloadFull' | 'ReloadFullEnd';
const shellCues = (clip: ShotgunReloadClip): readonly number[] => {
  switch (clip) {
    case 'ReloadOne':
      return [CUES.shotgun.shellOne];
    case 'ReloadOne2':
      return [CUES.shotgun.shellOne2];
    case 'ReloadOneLoop':
      return [CUES.shotgun.loops.ReloadOne.shell];
    case 'ReloadOne2Loop':
      return [CUES.shotgun.loops.ReloadOne2.shell];
    case 'ReloadFull':
      return CUES.shotgun.shellFull;
    default:
      return [];
  }
};
/** The one-shell clip a loop was cut from. */
const loopSource = (clip: ShotgunReloadClip): ShotgunOneClip | null =>
  clip === 'ReloadOneLoop' ? 'ReloadOne' : clip === 'ReloadOne2Loop' ? 'ReloadOne2' : null;

export interface ViewmodelDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  input: Input;
  player: Player;
  events: EventBus;
  /** The loaded GLB weapon rigs (loadWeaponModels in glbWeapons.ts); the rifle only where it can be held. */
  models: WeaponModels;
  /** Weapons can be used right now (playing, alive, control allows). */
  enabled: () => boolean;
  /** The viewmodel should be drawn at all (hidden on the title screen and in fly mode). */
  visible: () => boolean;
  /** Jay has a pistol in hand. While false no gun is shown; it is drawn when this turns true. Default: true. */
  armed?: () => boolean;
  reducedMotion: () => boolean;
  /** Weapons Jay carries (ADR-0005: the shotgun comes from the R07a armory). Default: all. */
  owns?: (id: WeaponId) => boolean;
}

/** A full-strength hit throws the weapon this far towards the blow, down and back (metres), and rolls and turns it (radians). */
const KNOCK = { x: 0.03, y: -0.018, z: 0.022, roll: 0.14, yaw: 0.06 };
const KNOCK_RATE = 18;

/** The hands' soft fill light (see the constructor). */
const FILL_INTENSITY = 0.55;

/** Breathing: one slow cycle every 4.2 s (the pistol has no idle clip). */
const BREATH_RATE = (Math.PI * 2) / 4.2;

const ease = (t: number): number => t * t * (3 - 2 * t);
const approach = (v: number, goal: number, step: number): number => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Damped spring state. */
class Spring {
  x = 0;
  v = 0;
  private readonly k: number;
  private readonly c: number;
  constructor(k: number, c: number) {
    this.k = k;
    this.c = c;
  }
  step(dt: number): void {
    this.v += (-this.k * this.x - this.c * this.v) * dt;
    this.x += this.v * dt;
  }
  kick(v: number): void {
    this.v += v;
  }
}

type Phase = 'idle' | 'lowering' | 'raising';
type Reload =
  | { kind: 'pistol'; t: number; total: number; empty: boolean }
  /** The rifle's Reload clip; a part-full one jumps past the charging handle at `jumpAt` (CUES.rifle). */
  | { kind: 'rifle'; t: number; total: number; empty: boolean; jumpAt: number }
  /** `next`: the clip's next shell cue; `last`: no more shells, this clip ends the reload. */
  | { kind: 'shotgun'; clip: ShotgunReloadClip; t: number; next: number; last: boolean }
  | null;

interface PendingCue {
  at: number;
  weapon: WeaponId;
  cue: WeaponCue;
}

export class Viewmodel {
  readonly group = new THREE.Group();
  private readonly d: ViewmodelDeps;
  private readonly rigs: WeaponModels;
  private readonly ammo: Record<WeaponId, { loaded: number; reserve: number }>;
  private current: WeaponId = 'pistol';
  private pending: WeaponId | null = null;
  private phase: Phase = 'idle';
  private phaseT = 0;
  private holster = 1;
  /** The gun is shown (see `ViewmodelDeps.armed`). */
  private gunOut = true;
  private sprintBlend = 0;
  private aimBlend = 0;
  private cooldown = 0;
  private reload: Reload = null;
  /** Part-full shotgun reloads take ReloadOne and ReloadOne2 in turn: this one plays ReloadOne2. */
  private shotgunAltReload = false;
  private prevFire = false;
  private prevR = false;
  private prev1 = false;
  private prev2 = false;
  private prev3 = false;
  /** Shots in the current burst (automatic fire), and how long the trigger has been let go. */
  private burst = 0;
  private triggerOff = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private bobPhase = 0;
  private breathPhase = 0;
  private bobAmp = 0;
  private time = 0;
  private wasVisible = false;
  /** Actions are held off until this time (the draw clip). */
  private busyUntil = 0;
  /** After a one-shot clip, go back to the rest pose at this time. */
  private restAt = Infinity;
  /** The pistol's draw goes on into the slide rack at this time. */
  private rackAt = Infinity;
  private cues: PendingCue[] = [];
  private readonly recZ = new Spring(420, 26);
  private readonly recRx = new Spring(380, 24);
  private readonly recRy = new Spring(380, 24);
  private readonly swayX = new Spring(90, 12);
  private readonly swayY = new Spring(90, 12);
  /** Heavy-weapon inertia: slower and looser than the sway layer. */
  private readonly wX = new Spring(34, 6);
  private readonly wY = new Spring(34, 6);
  private readonly recRz = new Spring(300, 20);
  /** A hit's knock: towards the blow (x), and its share of down, back and twist. */
  private readonly knockSide = new CriticalSpring(KNOCK_RATE);
  private readonly knockHard = new CriticalSpring(KNOCK_RATE);
  private lean = 0;
  private stepSide = 1;
  private aimSm = 0;
  private aimV = 0;
  private sprSm = 0;
  private sprV = 0;
  private readonly flash: THREE.Group;
  private readonly flashLight: THREE.PointLight;
  private flashT = 0;
  private readonly fill: THREE.PointLight;
  private readonly heldGroup: THREE.Group;
  private heldKind: HeldPropKind | null = null;
  /** The kind on screen: the one held, or the one being put away until it is out of view. */
  private heldShown: HeldPropKind = 'power_cell';
  private readonly heldModels = {} as Record<HeldPropKind, THREE.Object3D>;
  private heldBlend = 0;
  /** The examined object held (examine-objects D1), the one on screen (held or going down), and how far up it is. */
  private examineHeld: HeldExamine | null = null;
  private examineShown: HeldExamine | null = null;
  private examineBlend = 0;
  private examineBreath = 0;
  private readonly examineGroup = new THREE.Group();
  private readonly tmp = new THREE.Vector3();
  private readonly offFootstep: () => void;
  private readonly focus: AimFocus = { weapon: 'pistol', amount: 0 };
  /** 1 while the weapon is on its sight line, easing to 0 through a shotgun reload and back as its last clip ends. */
  private onSights = 1;

  constructor(deps: ViewmodelDeps) {
    this.d = deps;
    this.rigs = deps.models;
    this.ammo = {
      pistol: { loaded: SPECS.pistol.mag, reserve: SPECS.pistol.startReserve },
      shotgun: { loaded: SPECS.shotgun.mag, reserve: SPECS.shotgun.startReserve },
      rifle: { loaded: SPECS.rifle.mag, reserve: SPECS.rifle.startReserve },
    };
    this.group.name = 'viewmodel';
    // Each footfall thumps the heavy layer: a small dip, alternating side to side.
    this.offFootstep = deps.events.on('player:footstep', (f) => {
      const w = SPECS[this.current].feel.weight;
      if (w === 0 || this.d.reducedMotion()) return;
      this.stepSide = -this.stepSide;
      this.wY.kick(-0.45 * w * (f.sprint ? 1.5 : 1));
      this.wX.kick(0.07 * w * this.stepSide);
    });
    this.group.frustumCulled = false;
    for (const id of WEAPON_IDS) {
      const rig = this.rigs[id];
      if (!rig) continue;
      rig.root.visible = id === this.current;
      this.group.add(rig.root);
    }

    // Muzzle flash: crossed additive quads plus a short-lived point light. Camera-aligned, placed at the muzzle each frame.
    this.flash = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffc47a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), flashMat);
      q.rotation.z = (i * Math.PI) / 3;
      this.flash.add(q);
    }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.12, 12, 1, true), flashMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = -0.06;
    this.flash.add(cone);
    this.flash.visible = false;
    this.flash.traverse((o) => {
      o.frustumCulled = false;
      o.renderOrder = 11;
    });
    this.group.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffb060, 0, 7, 2);
    this.flashLight.castShadow = false;
    this.group.add(this.flashLight);

    // Soft fill so hands read in dark rooms (the flashlight cone rarely reaches them). It sits about 0.45 m from the grip, behind
    // and above the camera: the new models are held ~0.13 m from the eye, and with the light as close as it used to be (10 cm
    // from the gun) inverse-square falloff blew the gloves out and exaggerated their normal maps into streaks.
    this.fill = new THREE.PointLight(0xffe2cc, FILL_INTENSITY, 1.6, 2);
    this.fill.position.set(0.05, 0.22, 0.2);
    this.group.add(this.fill);

    // Camera-space held prop rig (power-cell-dock spec): rises from bottom into lower-mid view without hand meshes.
    this.heldGroup = new THREE.Group();
    this.heldGroup.name = 'viewmodel_held_prop';
    const cellMesh = buildPowerCellMesh({ live: true, name: 'viewmodel_power_cell' });
    // Clone materials so Viewmodel.dispose() never disposes shared kit-cache materials,
    // and tame emissive intensity in close camera space so the 3 charge bars stay crisp without bloom blowout.
    cellMesh.traverse((o) => {
      o.frustumCulled = false;
      if (o instanceof THREE.Mesh) {
        const cloneMat = (mat: THREE.Material): THREE.Material => {
          const c = mat.clone();
          if (c instanceof THREE.MeshStandardMaterial && c.emissiveIntensity > 1.2) {
            c.emissiveIntensity = 1.05;
          }
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
      }
    });
    this.heldGroup.add(cellMesh);
    this.heldModels.power_cell = cellMesh;
    // The radio, with its display (-Z) turned to the eye; its own materials, as the cell's.
    const radio = makeStationRadio();
    radio.name = 'viewmodel_station_radio';
    radio.rotation.y = Math.PI;
    radio.traverse((o) => {
      o.frustumCulled = false;
      if (o instanceof THREE.Mesh) {
        o.castShadow = false;
        o.material = (o.material as THREE.Material).clone();
      }
    });
    radio.visible = false;
    this.heldGroup.add(radio);
    this.heldModels.station_radio = radio;
    this.heldGroup.visible = false;
    this.heldGroup.position.set(0.08, -0.74, -0.58);
    this.group.add(this.heldGroup);
    this.examineGroup.name = 'viewmodel_examine';
    this.examineGroup.visible = false;
    this.group.add(this.examineGroup);

    this.limitSpotNearField();
    deps.scene.add(this.group);
    this.lastYaw = deps.player.yaw;
    this.lastPitch = deps.player.pitch;
  }

  /**
   * The flashlight is carried at the chest, a hand's width from the gun, so inverse-square falloff blows the viewmodel out.
   * Clamp spot-light distance in the viewmodel materials' shaders to a "typical wall" distance.
   */
  private limitSpotNearField(root: THREE.Object3D = this.group): void {
    const seen = new Set<THREE.Material>();
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        if (seen.has(mat)) continue;
        seen.add(mat);
        const prior = mat.onBeforeCompile;
        mat.onBeforeCompile = (shader, renderer) => {
          prior.call(mat, shader, renderer);
          if (!shader.fragmentShader.includes('#include <lights_pars_begin>')) return;
          const chunk = THREE.ShaderChunk.lights_pars_begin;
          const at = chunk.indexOf('void getSpotLightInfo');
          if (at < 0) return;
          const head = chunk.slice(0, at);
          const tail = chunk.slice(at).replace('float lightDistance = length( lVector );', 'float lightDistance = max( length( lVector ), 1.8 );');
          shader.fragmentShader = shader.fragmentShader.replace('#include <lights_pars_begin>', head + tail);
        };
        mat.customProgramCacheKey = () => 'vm-spot-clamp';
        mat.needsUpdate = true;
      }
    });
  }

  get weapon(): WeaponId {
    return this.current;
  }

  /**
   * What the ADS focus pass draws (shotgun-ads-alignment-and-focus D5): the current weapon, and how far into the sight picture it
   * visibly is. The amount is the eased aim (never the shotgun's sprung overshoot), scaled down by the holster, by a switch (to
   * zero as the old weapon finishes lowering, back up as the new one rises, so neither weapon shows the other's profile) and by a
   * shotgun reload taking the gun off the sight line. Zero while the weapon is hidden. The object is reused; read it, don't keep it.
   */
  get aimFocus(): Readonly<AimFocus> {
    const f = this.focus;
    f.weapon = this.current;
    f.amount = !this.group.visible || !this.rigOf(this.current).root.visible
      ? 0
      : ease(this.aimBlend) * (1 - this.lowerAmount()) * this.switchShown() * ease(this.onSights);
    return f;
  }

  /**
   * How far a switch has a weapon without draw and holster clips lowered out of view: 0 - 1 while it lowers, 1 - 0 as it
   * rises. Weapons with the clips (the pistol) are moved by them instead.
   */
  private switchDrop(): number {
    const t = THREE.MathUtils.clamp(this.phaseT, 0, 1);
    const rig = this.rigOf(this.current);
    if (this.phase === 'lowering' && !rig.has('Hide')) return ease(t);
    if (this.phase === 'raising' && !rig.has('Take')) return 1 - ease(t);
    return 0;
  }

  /** How much of the current weapon a switch has in view: 1 - 0 while it lowers, 0 - 1 as the next one rises. */
  private switchShown(): number {
    const t = THREE.MathUtils.clamp(this.phaseT, 0, 1);
    if (this.phase === 'lowering') return 1 - ease(t);
    if (this.phase === 'raising') return ease(t);
    return 1;
  }

  /**
   * The viewmodel shows its own arms: it is on screen with the gun or a held prop out. The player's body hides its arms
   * meanwhile and draws them otherwise (first-person-body spec, player-body-in-game D5). As of the last `update`.
   */
  get armsShown(): boolean {
    return this.group.visible && (this.rigOf(this.current).root.visible || (this.heldGroup.visible && HELD_POSES[this.heldShown].hidesArms) || this.examineGroup.visible);
  }

  /** Currently carried camera-space prop (`power_cell`, `station_radio`) or `null` when carrying a weapon. */
  get heldProp(): HeldPropKind | null {
    return this.heldKind;
  }

  /**
   * Show or stow a camera-space held prop: lowers the weapon and raises the item from the bottom of the screen into view
   * without hand meshes (the glowing battery, power-cell-dock spec; the station radio, research-wing spec). Switching to
   * another kind swaps it at once; null lowers it out of view.
   */
  setHeldProp(kind: HeldPropKind | null, instant = false): void {
    this.heldKind = kind;
    if (kind) this.showHeld(kind);
    if (instant) {
      this.heldBlend = kind ? 1 : 0;
      this.updateHeldProp();
    }
  }

  /** The examined object held, or null (examine-objects D1). */
  get heldExamine(): HeldExamine | null {
    return this.examineHeld;
  }

  /** 0 with no examined object in view, 1 once it is up in front of the eye. */
  get examineRaised(): number {
    return this.examineShown !== null ? this.examineBlend : 0;
  }

  /**
   * Hold an examined object, or put it away (examine-objects D1, task 5.1): the weapon lowers and the object rises from
   * below the screen to the centre of the view, without hands, with breath but no bob or sway; null lowers it and the
   * weapon comes back up through its draw. A different object replaces the one on screen at once. `instant`: no motion
   * either way and no draw (a death, a restore).
   */
  setHeldExamine(hold: HeldExamine | null, instant = false): void {
    const had = this.examineHeld;
    if (hold !== null && hold !== this.examineShown) {
      this.dropExamine();
      this.examineShown = hold;
      this.prepareExamine(hold.root);
      this.examineGroup.add(hold.root);
    }
    this.examineHeld = hold;
    if (instant) {
      this.examineBlend = hold ? 1 : 0;
      this.updateExamine(0);
    } else if (had !== null && hold === null && this.gunOut && this.phase === 'idle' && this.heldKind === null) {
      // The weapon comes back through its normal draw (the pistol's Take clip) as the object goes down.
      this.startDraw(this.current);
    }
  }

  /** Viewmodel treatment for an examined object, as the guns': drawn after AO, never culled, no shadows, and the
   *  flashlight's near-field clamp so the beam from the chest does not blow it out. */
  private prepareExamine(root: THREE.Object3D): void {
    root.traverse((o) => {
      o.frustumCulled = false;
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = false;
      o.receiveShadow = false;
      o.userData['skipGtao'] = true;
    });
    this.limitSpotNearField(root);
  }

  /** Take the object on screen off the slot and tell its owner. */
  private dropExamine(): void {
    const shown = this.examineShown;
    if (shown === null) return;
    this.fill.intensity = FILL_INTENSITY;
    this.examineShown = null;
    this.examineGroup.remove(shown.root);
    this.examineGroup.visible = false;
    this.examineBlend = 0;
    shown.onLowered?.();
  }

  private showHeld(kind: HeldPropKind): void {
    this.heldShown = kind;
    for (const k of Object.keys(this.heldModels) as HeldPropKind[]) this.heldModels[k].visible = k === kind;
  }

  /** True while a pistol or shotgun reload animation is in progress. */
  get reloading(): boolean {
    return this.reload !== null;
  }

  /** Is this weapon carried? (switching skips the others) A weapon whose model is not loaded never is (ep04-scar-rifle D2). */
  owns(id: WeaponId): boolean {
    return id === 'pistol' || (this.rigs[id] !== undefined && (this.d.owns?.(id) ?? true));
  }

  /** The rig of a weapon; the pistol's for one not loaded, which `owns` keeps from ever being current. */
  private rigOf(id: WeaponId): GlbWeapon {
    return this.rigs[id] ?? this.rigs.pistol;
  }

  /** The loaded rigs. */
  private loadedRigs(): GlbWeapon[] {
    return WEAPON_IDS.flatMap((id) => {
      const rig = this.rigs[id];
      return rig ? [rig] : [];
    });
  }

  /** The next carried weapon after the current one in `ids` (wrapping), or null. */
  private nextOwned(ids: readonly WeaponId[], step = 1): WeaponId | null {
    const from = Math.max(-1, ids.indexOf(this.current));
    for (let k = 1; k <= ids.length; k++) {
      const id = ids[(((from + k * step) % ids.length) + ids.length) % ids.length]!;
      if (id !== this.current && this.owns(id)) return id;
    }
    return null;
  }

  /** Switch to a weapon now (picked up, or a restart took the current one away). */
  equip(id: WeaponId): void {
    if (!this.owns(id)) return;
    this.requestSwitch(id);
  }

  /** Current loaded / reserve for HUD or saves. */
  ammoOf(id: WeaponId): { loaded: number; reserve: number } {
    return this.ammo[id];
  }

  /** Set a weapon's magazine and reserve (a loaded save, or a loadout carried into an episode; episode-progression spec). */
  setAmmo(id: WeaponId, loaded: number, reserve: number): void {
    const st = this.ammo[id];
    st.loaded = Math.max(0, Math.min(SPECS[id].mag, Math.round(loaded)));
    st.reserve = Math.max(0, Math.round(reserve));
  }

  /** Ammo pickup (ADR-0005 step 6): add to a weapon's reserve. */
  addReserve(id: WeaponId, n: number): void {
    const st = this.ammo[id];
    st.reserve = Math.max(0, st.reserve + Math.round(n));
  }

  /** Magazine size of a weapon. */
  magSize(id: WeaponId): number {
    return SPECS[id].mag;
  }

  /** A hit lands on the player: knock the weapon off its pose towards the blow; it settles within about 0.4 s. */
  knock(hit: Pick<HitInfo, 'side' | 'dir'>, severity: number): void {
    const k = hitStrength(severity, this.d.reducedMotion());
    this.knockSide.kick(struckFrom(hit).x * k);
    this.knockHard.kick(k);
  }

  // ---- per frame -----------------------------------------------------------------------

  splashBlood(strength: number, dark: boolean): void {
    if (this.group.visible && this.gunOut && !this.heldKind && this.d.enabled()) this.rigOf(this.current).splash(strength, dark);
  }

  clearBlood(): void {
    for (const rig of this.loadedRigs()) rig.ageBlood(14);
  }

  update(frameDt: number): void {
    for (const rig of this.loadedRigs()) rig.ageBlood(frameDt);
    const dt = Math.min(frameDt, 1 / 20);
    const { camera, player, input } = this.d;
    this.group.visible = this.d.visible();
    if (!this.group.visible) {
      this.prevFire = input.isDown('fire');
      this.wasVisible = false;
      return;
    }
    this.time += dt;
    this.group.position.copy(camera.position);
    this.group.quaternion.copy(camera.quaternion);
    // Unarmed (holster-until-the-drop): the gun is out of view, and drawn the moment Jay is armed.
    let drew = false;
    const armed = this.d.armed?.() ?? true;
    if (armed !== this.gunOut) {
      this.gunOut = armed;
      this.rigOf(this.current).root.visible = armed;
      if (armed && this.phase === 'idle') {
        this.startDraw(this.current);
        drew = true;
      }
    }
    // First frame on screen (new game, back from the title or fly mode): the weapon is drawn.
    if (!this.wasVisible) {
      this.wasVisible = true;
      if (this.phase === 'idle' && this.gunOut && !drew) this.startDraw(this.current);
    }

    const active = this.d.enabled() && this.heldKind === null && this.examineHeld === null;
    this.holster = approach(this.holster, active ? 0 : 1, dt / 0.25);
    this.heldBlend = approach(this.heldBlend, this.heldKind ? 1 : 0, dt / 0.32);
    this.aimBlend = player.aimBlend;
    this.sprintBlend = approach(this.sprintBlend, player.sprinting ? 1 : 0, dt / 0.18);
    // May dip one frame below zero, so held automatic fire keeps its rate between frames (tryFire carries the remainder).
    this.cooldown = Math.max(-0.05, this.cooldown - dt);

    const fireDown = input.isDown('fire') && (input.locked || input.controllerActive);
    const rDown = input.isDown('reload');
    const d1 = input.isDown('weapon1');
    const d2 = input.isDown('weapon2');
    const d3 = input.isDown('weapon3');
    if (active && this.holster < 0.4) {
      const wheel = input.consumeWheel();
      if ((d1 && !this.prev1) || (input.controllerActive && input.controllerWasPressed('weapon1'))) this.requestSwitch('pistol');
      if (d2 && !this.prev2) this.requestSwitch('shotgun');
      if (d3 && !this.prev3) this.requestSwitch('rifle');
      // D-pad Right goes through the long guns carried, in turn (ep04-scar-rifle D6).
      if (input.controllerActive && input.controllerWasPressed('weapon2')) {
        const next = this.nextOwned(['shotgun', 'rifle']);
        if (next) this.requestSwitch(next);
      }
      if (wheel !== 0) {
        const next = this.nextOwned(WEAPON_IDS, wheel > 0 ? 1 : -1);
        if (next) this.requestSwitch(next);
      }
    }
    // A restart to before the armory takes the shotgun back out of Jay's hands.
    if (!this.owns(this.current) && this.pending === null) this.requestSwitch('pistol');
    // A burst ends once the trigger has been let go a moment (automatic fire's climb starts again).
    this.triggerOff = fireDown ? 0 : this.triggerOff + dt;
    if (this.triggerOff > 0.25) this.burst = 0;
    if (active && this.holster < 0.4) {
      if ((rDown && !this.prevR) || (input.controllerActive && input.controllerWasPressed('reload'))) this.startReload();
      const pressed = (fireDown && !this.prevFire) || (input.controllerActive && input.controllerWasPressed('fire'));
      if (pressed) this.tryFire(true);
      else if (fireDown && SPECS[this.current].auto) this.tryFire(false);
    }
    this.prevFire = fireDown;
    this.prevR = rDown;
    this.prev1 = d1;
    this.prev2 = d2;
    this.prev3 = d3;

    this.updateSwitch(dt);
    this.updateReload(dt);
    const r = this.reload;
    const offSights = r?.kind === 'shotgun' && !(r.last && r.t > this.rigs.shotgun.duration(r.clip) - ON_SIGHTS_TIME);
    this.onSights = approach(this.onSights, offSights ? 0 : 1, dt / ON_SIGHTS_TIME);
    this.updateTimeline();
    const rig = this.rigOf(this.current);
    rig.setStill(this.d.reducedMotion());
    rig.aim = ease(this.aimBlend) * ease(this.onSights);
    rig.update(dt);
    this.updatePose(dt);
    this.updateHeldProp();
    this.updateExamine(dt);
    this.updateFlash(dt);
  }

  /** The examined object's pose (EXAMINE_POSE): fitted to the live FOV, centred, breathing, no bob or sway. */
  private updateExamine(dt: number): void {
    this.examineBlend = approach(this.examineBlend, this.examineHeld ? 1 : 0, dt / EXAMINE_POSE.raise);
    const shown = this.examineShown;
    if (shown === null) return;
    if (this.examineHeld === null && this.examineBlend <= 0.001) {
      this.dropExamine();
      return;
    }
    this.examineGroup.visible = true;
    const P = EXAMINE_POSE;
    // The hands' fill gives way to the object's own light (D1), so the room around it stays as dark as it is.
    this.fill.intensity = FILL_INTENSITY * (1 - ease(this.examineBlend));
    const half = Math.tan(THREE.MathUtils.degToRad(this.d.camera.fov) / 2);
    const dist = THREE.MathUtils.clamp(Math.max(shown.radius / P.fill, shown.reach / P.edge) / half, P.near, P.far);
    const t = ease(this.examineBlend);
    // Breath stays while it is held still, a quarter of it with reduced motion; its own phase, as the weapon's stops then.
    const motion = this.d.reducedMotion() ? 0.25 : 1;
    this.examineBreath += dt * BREATH_RATE;
    const b = this.examineBreath;
    const up = -P.drop * dist * half;
    const down = -(dist * half + shown.reach * 1.2);
    this.examineGroup.position.set(Math.sin(b * 0.7) * 0.0006 * motion, lerp(down, up, t) + Math.sin(b) * 0.0015 * motion, -dist);
    this.examineGroup.rotation.set(lerp(P.pitch, 0, t) + Math.sin(b + 0.8) * 0.004 * motion, Math.sin(b * 0.6) * 0.002 * motion, 0);
  }

  private updateHeldProp(): void {
    const show = this.heldBlend > 0.001;
    this.heldGroup.visible = show;
    if (!show) return;
    const t = ease(this.heldBlend);
    const motion = this.d.reducedMotion() ? 0.25 : 1;
    const bobX = Math.cos(this.bobPhase) * 0.008 * this.bobAmp * motion;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * 0.011 * this.bobAmp * motion;
    const breath = Math.sin(this.breathPhase) * 0.004 * motion;
    const p = HELD_POSES[this.heldShown];
    const y = lerp(p.down, p.up, t) + bobY + breath;
    const x = p.x + bobX + this.swayX.x * 0.012 * motion;
    const z = lerp(p.zDown, p.zUp, t);
    this.heldGroup.position.set(x, y, z);
    this.heldGroup.rotation.set(
      lerp(p.pitchDown, p.pitchUp, t) + this.swayY.x * 0.06 * motion,
      p.yaw - this.swayX.x * 0.08 * motion,
      -bobX * 1.4,
    );
  }

  // ---- clip timeline (cues, pump, return to rest) ----------------------------------------

  private schedule(delay: number, weapon: WeaponId, cue: WeaponCue): void {
    this.cues.push({ at: this.time + delay, weapon, cue });
  }

  private clearTimeline(): void {
    this.cues.length = 0;
    this.restAt = Infinity;
    this.rackAt = Infinity;
  }

  /** Play a one-shot clip on the current weapon; afterwards it settles back to the rest pose. */
  private playOnce(clip: ClipName, opts: PlayOptions & { thenRest?: boolean } = {}): number {
    const rig = this.rigOf(this.current);
    rig.play(clip, opts);
    const len = rig.duration(clip) / (opts.speed ?? 1);
    this.restAt = opts.thenRest === false ? Infinity : this.time + len;
    return len;
  }

  private updateTimeline(): void {
    const rig = this.rigOf(this.current);
    for (let i = this.cues.length - 1; i >= 0; i--) {
      const c = this.cues[i]!;
      if (this.time < c.at) continue;
      this.cues.splice(i, 1);
      this.d.events.emit('weapon:cue', { weapon: c.weapon, cue: c.cue });
    }
    if (this.time >= this.rackAt) {
      this.rackAt = Infinity;
      const { rackFrom, rackFade, slide } = CUES.pistol;
      rig.play('Reload', { fade: rackFade, from: rackFrom });
      this.restAt = this.time + rig.duration('Reload') - rackFrom;
      this.schedule(slide - rackFrom, 'pistol', 'slide');
    }
    if (this.time >= this.restAt && !this.reload && this.phase === 'idle') {
      this.restAt = Infinity;
      rig.playRest(0.12);
    }
  }

  // ---- switching -----------------------------------------------------------------------

  private requestSwitch(to: WeaponId): void {
    if (to === this.current && this.pending === null) return;
    if (this.phase !== 'idle' && this.pending !== null) return;
    if (to === this.current) return;
    if (!this.owns(to)) return;
    this.pending = to;
    if (this.phase === 'idle') {
      this.phase = 'lowering';
      this.phaseT = 0;
      this.cancelReload();
      this.clearTimeline();
      this.playOnce('Hide', { fade: 0.04, thenRest: false });
    }
  }

  /** Seconds a switch takes to lower or raise a weapon: its Hide or Take clip, or the procedural drop. */
  private hideLen(id: WeaponId): number {
    return this.rigOf(id).has('Hide') ? this.rigOf(id).duration('Hide') : HIDE_TIME;
  }

  private drawLen(id: WeaponId): number {
    return this.rigOf(id).has('Take') ? this.rigOf(id).duration('Take') : DRAW_TIME;
  }

  /**
   * Bring a weapon up: the pistol with its Take clip, going on to rack its slide, which like any rest-bound clip a shot, a
   * reload or a switch cuts short. The shotgun has no draw clip: it rises from the `lowered` pose already at rest.
   */
  private startDraw(id: WeaponId): void {
    this.cancelReload();
    this.clearTimeline();
    const rig = this.rigOf(id);
    const len = this.drawLen(id);
    if (rig.has('Take')) {
      rig.play('Take', { fade: 0 });
      if (id === 'pistol') this.rackAt = this.time + len;
      else this.restAt = this.time + len;
    } else {
      rig.playRest(0);
    }
    this.busyUntil = this.time + Math.min(len, 0.5);
  }

  private updateSwitch(dt: number): void {
    if (this.phase === 'idle') return;
    if (this.phase === 'lowering') {
      this.phaseT += dt / this.hideLen(this.current);
      if (this.phaseT >= 1) {
        if (this.pending) {
          this.rigOf(this.current).root.visible = false;
          this.current = this.pending;
          this.pending = null;
          this.rigOf(this.current).root.visible = true;
          this.startDraw(this.current);
          this.d.events.emit('weapon:equipped', { weapon: this.current });
          this.phaseT = 0;
          this.phase = 'raising';
          this.raiseLen = this.drawLen(this.current);
        } else {
          this.phase = 'idle';
        }
      }
    } else {
      this.phaseT += dt / Math.max(this.raiseLen, 0.05);
      if (this.phaseT >= 1) {
        this.phase = 'idle';
        this.phaseT = 0;
        this.wY.kick(-0.5 * SPECS[this.current].feel.weight);
      }
    }
  }

  private raiseLen = 0.3;

  // ---- fire / reload -------------------------------------------------------------------

  private canAct(): boolean {
    return this.phase === 'idle' && this.sprintBlend < 0.35 && this.holster < 0.2 && this.time >= this.busyUntil;
  }

  /** `fresh`: a new press of the trigger, not automatic fire going on (only a fresh press dry fires). */
  private tryFire(fresh = true): void {
    if (!this.canAct() || this.cooldown > 0) return;
    const id = this.current;
    const st = this.ammo[id];
    const rig = this.rigOf(id);
    if (this.reload) {
      // Shotgun reloads are interruptible by firing (ADR-0005): drop out of the reload and shoot.
      if (this.reload.kind === 'shotgun' && st.loaded > 0) this.endReload();
      else return;
    }
    if (st.loaded <= 0) {
      if (!fresh) return;
      this.cooldown = 0.25;
      this.dryTrigger = 0.12;
      this.recZ.kick(0.05);
      this.d.events.emit('weapon:dryFire', { weapon: id });
      return;
    }
    const spec = SPECS[id];
    st.loaded--;
    this.cooldown = spec.auto && !fresh ? Math.max(0, this.cooldown + spec.interval) : spec.interval;
    this.dryTrigger = 0.1;
    this.clearTimeline();
    // The shotgun's last shell: the bolt locks back and the hand checks the empty gun, which stays open until the reload.
    const last = st.loaded === 0 && rig.has('ShootLast');
    rig.play(last ? 'ShootLast' : 'Shoot', { fade: 0.02 });
    this.restAt = last ? Infinity : this.time + rig.duration('Shoot');
    // The bolt cycles as the gun recoils: the spent hull leaves with it.
    if (id === 'shotgun') this.schedule(CUES.shotgun.eject, 'shotgun', 'eject');
    const aimDamp = 1 - 0.45 * this.aimBlend;
    this.recZ.kick(spec.recoilZ * aimDamp);
    this.recRx.kick(spec.recoilRx * aimDamp);
    this.recRy.kick((Math.random() - 0.5) * spec.recoilRx * 0.5);
    // Automatic fire climbs: each of a burst's first shots kicks the view a little more (ep04-scar-rifle D3).
    const climb = 1 + (spec.climb ?? 0) * Math.min(this.burst, 6);
    this.burst++;
    this.d.player.addKick(spec.kick * climb * (this.d.reducedMotion() ? 0.3 : 1));
    if (spec.feel.twist > 0 && !this.d.reducedMotion()) {
      this.recRz.kick((Math.random() - 0.5) * spec.feel.twist);
      this.wY.kick(-0.6 * spec.feel.weight);
      this.wX.kick((Math.random() - 0.5) * 0.5 * spec.feel.weight);
    }
    this.flashT = spec.flash.time;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flash.scale.setScalar(spec.flash.scale);
    this.d.events.emit('weapon:fired', { weapon: id });
  }

  private dryTrigger = 0;

  private startReload(): void {
    if (!this.canAct() || this.reload) return;
    const id = this.current;
    const st = this.ammo[id];
    const spec = SPECS[id];
    if (st.loaded >= spec.mag || st.reserve <= 0) return;
    const rig = this.rigOf(id);
    this.clearTimeline();
    if (id === 'pistol') {
      // One reload for a part-full and an empty magazine, at its authored speed.
      const empty = st.loaded === 0;
      this.reload = { kind: 'pistol', t: 0, total: rig.duration('Reload'), empty };
      rig.play('Reload', { fade: 0.08 });
      this.schedule(CUES.pistol.magOut, 'pistol', 'magOut');
      this.schedule(CUES.pistol.magIn, 'pistol', 'magIn');
      this.schedule(CUES.pistol.slide, 'pistol', 'slide');
      this.d.events.emit('weapon:reloadStart', { weapon: id, duration: this.reload.total, empty });
    } else if (id === 'rifle') {
      // The whole clip from empty, ending on the charging handle; part-full, the clip without the handle (ep04-scar-rifle D4).
      const empty = st.loaded === 0;
      const c = CUES.rifle;
      const len = rig.duration('Reload');
      const total = empty ? len : c.skipFrom + (len - c.skipTo);
      this.reload = { kind: 'rifle', t: 0, total, empty, jumpAt: empty ? Infinity : c.skipFrom };
      rig.play('Reload', { fade: 0.08 });
      this.schedule(c.magOut, 'rifle', 'magOut');
      this.schedule(c.magIn, 'rifle', 'magIn');
      if (empty) this.schedule(c.charge, 'rifle', 'charge');
      this.d.events.emit('weapon:reloadStart', { weapon: id, duration: total, empty });
    } else {
      // From empty (bolt locked back) the full reload; otherwise one shell at a time, ReloadOne and ReloadOne2 by turns.
      if (st.loaded === 0 && rig.has('ReloadFull')) this.startShotgunClip('ReloadFull', 0.1);
      else {
        const alt = this.shotgunAltReload && rig.has('ReloadOne2');
        this.shotgunAltReload = !this.shotgunAltReload;
        this.startShotgunClip(alt ? 'ReloadOne2' : 'ReloadOne', 0.1);
      }
      this.d.events.emit('weapon:reloadStart', { weapon: id });
    }
  }

  private startShotgunClip(clip: ShotgunReloadClip, fade: number, from = 0, last = false): void {
    // Joining a clip part-way: its shells before that point are not this pass's.
    const next = shellCues(clip).filter((c) => c < from).length;
    this.reload = { kind: 'shotgun', clip, t: from, next, last };
    this.rigs.shotgun.play(clip, { fade, from });
  }

  /** Leave a reload in progress (fired mid-reload): what has been loaded so far stays. */
  private endReload(): void {
    const r = this.reload;
    if (!r) return;
    this.reload = null;
    const st = this.ammo[this.current];
    this.d.events.emit('weapon:reloaded', { weapon: this.current, loaded: st.loaded, reserve: st.reserve });
  }

  private cancelReload(): void {
    this.reload = null;
    this.cues = this.cues.filter((c) => c.cue === 'eject');
  }

  private updateReload(dt: number): void {
    const r = this.reload;
    if (!r) return;
    r.t += dt;
    if (r.kind === 'pistol') {
      if (r.t >= r.total) this.finishMagReload('pistol');
    } else if (r.kind === 'rifle') {
      if (r.t >= r.jumpAt) {
        r.jumpAt = Infinity;
        this.rigOf('rifle').play('Reload', { fade: CUES.rifle.skipFade, from: CUES.rifle.skipTo + (r.t - CUES.rifle.skipFrom) });
      }
      if (r.t >= r.total) this.finishMagReload('rifle');
    } else {
      this.updateShotgunReload(r);
    }
  }

  /** A magazine reload ends: the rounds go in, up to a full magazine and no more than the reserve holds. */
  private finishMagReload(id: 'pistol' | 'rifle'): void {
    const st = this.ammo[id];
    const spec = SPECS[id];
    const take = Math.min(spec.mag - st.loaded, st.reserve);
    st.loaded += take;
    st.reserve -= take;
    this.reload = null;
    this.rigOf(id).playRest(0.1);
    this.d.events.emit('weapon:reloaded', { weapon: id, loaded: st.loaded, reserve: st.reserve });
  }

  /**
   * A shotgun reload: ReloadFull from empty (up to seven shells, then the bolt drops), otherwise ReloadOne (or ReloadOne2,
   * every other reload) for the first shell and its loop for each one after, until the gun is full or the reserve is out
   * (CUES.shotgun.loops). A shell goes in at each of the clip's shell cues; once no more will fit, ReloadFull cross-fades on
   * to its end (ReloadFullEnd), a loop hands back to its clip once the hand rests after that shell, and the reload ends with
   * the clip. A loop is the clip's own pose at the hand-overs, so they need no fade.
   */
  private updateShotgunReload(r: Extract<NonNullable<Reload>, { kind: 'shotgun' }>): void {
    const st = this.ammo.shotgun;
    const rig = this.rigs.shotgun;
    const cues = shellCues(r.clip);
    const fits = (): boolean => st.loaded < SPECS.shotgun.mag && st.reserve > 0;
    if (!r.last && r.next < cues.length && r.t >= cues[r.next]!) {
      r.next++;
      st.loaded++;
      st.reserve--;
      this.d.events.emit('weapon:shellInsert', { weapon: 'shotgun' });
      if (!fits()) {
        r.last = true;
        if (r.clip === 'ReloadFull' && r.t < CUES.shotgun.fullEnd) {
          this.startShotgunClip('ReloadFullEnd', 0.2, CUES.shotgun.fullEnd, true);
          return;
        }
      }
    }
    const one = r.clip === 'ReloadOne' || r.clip === 'ReloadOne2' ? CUES.shotgun.loops[r.clip] : null;
    if (one && !r.last && r.t >= one.at && rig.has(one.loop)) {
      this.startShotgunClip(one.loop, 0, one.enter + r.t - one.at);
      return;
    }
    const source = loopSource(r.clip);
    if (source) {
      const loop = CUES.shotgun.loops[source];
      // The last shell is in and the hand rests: back to the clip, to the grip and the gun rolled out.
      if (r.last && r.t >= loop.enter) this.startShotgunClip(source, 0, loop.at + r.t - loop.enter, true);
      // Round again for the next shell.
      else if (r.t >= rig.duration(r.clip)) this.startShotgunClip(r.clip, 0, r.t - rig.duration(r.clip));
      return;
    }
    if (r.t < rig.duration(r.clip)) return;
    if (!r.last && fits()) {
      // A rig without the loops: the whole clip again.
      this.startShotgunClip(r.clip === 'ReloadOne2' ? 'ReloadOne2' : 'ReloadOne', 0.05);
      return;
    }
    this.reload = null;
    rig.playRest(0.1);
    this.d.events.emit('weapon:reloaded', { weapon: 'shotgun', loaded: st.loaded, reserve: st.reserve });
  }

  // ---- pose ----------------------------------------------------------------------------

  private lowerAmount(): number {
    return ease(this.holster);
  }

  private updatePose(dt: number): void {
    const { player } = this.d;
    const reduced = this.d.reducedMotion();
    this.dryTrigger = Math.max(0, this.dryTrigger - dt);
    const rig = this.rigOf(this.current);
    const poses = SPECS[this.current].poses;
    const feel = SPECS[this.current].feel;
    let aimE = ease(this.aimBlend);
    let sprintE = ease(this.sprintBlend) * (1 - aimE);
    if (feel.soft) {
      // Settle into aim / sprint on a slightly underdamped spring: a little overshoot, then rest.
      const k = 190;
      const c = 20;
      this.aimV += (k * (aimE - this.aimSm) - c * this.aimV) * dt;
      this.aimSm += this.aimV * dt;
      this.sprV += (k * (sprintE - this.sprSm) - c * this.sprV) * dt;
      this.sprSm += this.sprV * dt;
      aimE = THREE.MathUtils.clamp(this.aimSm, -0.02, 1.06);
      sprintE = THREE.MathUtils.clamp(this.sprSm, -0.02, 1.06);
    } else {
      this.aimSm = aimE;
      this.sprSm = sprintE;
      this.aimV = this.sprV = 0;
    }
    const lower = Math.max(this.lowerAmount(), this.switchDrop());

    let pos = mix3(poses.hip.p, poses.aim.p, aimE);
    let rot = mix3(poses.hip.r, poses.aim.r, aimE);
    pos = mix3(pos, poses.sprint.p, sprintE);
    rot = mix3(rot, poses.sprint.r, sprintE);
    pos = mix3(pos, poses.lowered.p, lower);
    rot = mix3(rot, poses.lowered.r, lower);

    // Sway: the gun trails the view slightly.
    const dyaw = ((player.yaw - this.lastYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const dpitch = player.pitch - this.lastPitch;
    this.lastYaw = player.yaw;
    this.lastPitch = player.pitch;
    const swayScale = reduced ? 0.25 : 1 - 0.6 * aimE;
    this.swayX.kick(THREE.MathUtils.clamp(-dyaw / Math.max(dt, 1e-3), -6, 6) * 0.035 * swayScale);
    this.swayY.kick(THREE.MathUtils.clamp(dpitch / Math.max(dt, 1e-3), -6, 6) * 0.03 * swayScale);
    if (feel.weight > 0) {
      // The gun lags the view: turn right and it trails left, look up and it dips.
      this.wX.kick(THREE.MathUtils.clamp(dyaw / Math.max(dt, 1e-3), -8, 8) * 0.05 * feel.weight * swayScale);
      this.wY.kick(THREE.MathUtils.clamp(-dpitch / Math.max(dt, 1e-3), -8, 8) * 0.04 * feel.weight * swayScale);
    }
    this.swayX.step(dt);
    this.swayY.step(dt);
    this.wX.step(dt);
    this.wY.step(dt);
    this.recRz.step(dt);
    this.recZ.step(dt);
    this.recRx.step(dt);
    this.recRy.step(dt);

    // Bob and strafe lean (the clips carry their own breathing).
    const speed = Math.hypot(player.velocity.x, player.velocity.y);
    const ampGoal = reduced ? 0 : Math.min(1, speed / PLAYER_TUNING.walkSpeed) * (player.sprinting ? 1.5 : 1);
    this.bobAmp = approach(this.bobAmp, ampGoal, dt * 4);
    this.bobPhase += speed * dt * (player.sprinting ? 2.6 : 2.2);
    const bob = this.bobAmp * (1 - 0.7 * aimE);
    const m = reduced ? 0 : 1;
    const lateral = player.velocity.x * Math.cos(player.yaw) - player.velocity.y * Math.sin(player.yaw);
    const leanGoal = THREE.MathUtils.clamp(lateral / PLAYER_TUNING.walkSpeed, -1.4, 1.4) * feel.strafe * m;
    this.lean += (leanGoal - this.lean) * (1 - Math.exp(-dt * 7));
    const B = feel.bob;
    const W = feel.weight;
    pos = [
      pos[0] + Math.sin(this.bobPhase) * 0.004 * bob * B + this.swayX.x * 0.06 * feel.swayPos + this.wX.x * 0.1 * W - this.lean * 0.005,
      pos[1] + Math.abs(Math.cos(this.bobPhase)) * -0.004 * bob * B + this.swayY.x * 0.05 * feel.swayPos + this.wY.x * 0.1 * W,
      pos[2] + this.recZ.x * 1.0,
    ];
    rot = [
      rot[0] + this.recRx.x * 0.1 + this.swayY.x * 0.5 * feel.swayRot + Math.sin(this.bobPhase * 2) * 0.006 * bob * B + this.wY.x * 0.9 * W,
      rot[1] + this.recRy.x * 0.05 + this.swayX.x * 0.5 * feel.swayRot + Math.cos(this.bobPhase) * 0.01 * bob * B - this.wX.x * 1.0 * W,
      rot[2] + this.swayX.x * -0.2 * feel.swayRot + this.recRz.x * 0.08 + Math.sin(this.bobPhase) * 0.006 * bob * (B - 1) - this.lean * 0.045,
    ];

    // Breathing (weapon-viewmodels, "The rest pose is never frozen"): the whole weapon drifts about 1.6 mm and 0.15 degrees, calmer
    // when aimed, and not at all with reduced motion.
    if (!reduced) {
      this.breathPhase += dt * BREATH_RATE;
      const b = this.breathPhase;
      const k = feel.idle * (1 - 0.6 * aimE);
      pos = [pos[0] + Math.sin(b * 0.7) * 0.0008 * k, pos[1] + Math.sin(b) * 0.0016 * k, pos[2]];
      rot = [rot[0] + Math.sin(b + 0.8) * 0.0025 * k, rot[1] + Math.sin(b * 0.6) * 0.0012 * k, rot[2] + Math.sin(b * 0.8 + 1.7) * 0.0016 * k];
    }

    this.knockSide.step(dt);
    this.knockHard.step(dt);
    const side = this.knockSide.x;
    const hard = this.knockHard.x;
    rig.root.position.set(pos[0] + side * KNOCK.x, pos[1] + hard * KNOCK.y, pos[2] + hard * KNOCK.z);
    // Roll and turn follow the side: a blow from the left tips the gun's top and muzzle left.
    rig.root.rotation.set(rot[0], rot[1] - side * KNOCK.yaw, rot[2] - side * KNOCK.roll);
  }

  private updateFlash(dt: number): void {
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.flash.visible = this.flashT > 0;
      // The muzzle follows the recoil animation; the flash itself stays camera-aligned (forward = -Z).
      const rig = this.rigOf(this.current);
      rig.root.updateWorldMatrix(true, true);
      rig.muzzle.getWorldPosition(this.tmp);
      this.group.worldToLocal(this.tmp);
      this.flash.position.copy(this.tmp);
      this.flashLight.position.copy(this.tmp);
      // Reduced flashing keeps the flash but drops the rifle's light, which would strobe the room at 10 a second.
      const light = this.current === 'rifle' && flashingState.reduced ? 0 : SPECS[this.current].flash.light;
      this.flashLight.intensity = this.flashT > 0 ? light : 0;
    } else {
      this.flash.visible = false;
      this.flashLight.intensity = 0;
    }
  }

  /** Detach listeners, remove from scene, and dispose weapon/muzzle GPU resources. */
  dispose(): void {
    this.offFootstep();
    // The examined object is its owner's to free (its photo textures are shared).
    this.examineHeld = null;
    this.dropExamine();
    this.group.removeFromParent();
    const geoms = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'] as const;
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      geoms.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!(m instanceof THREE.Material)) continue;
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const slot of texSlots) {
          const t = rec[slot];
          if (t instanceof THREE.Texture) textures.add(t);
        }
      }
    });
    for (const g of geoms) g.dispose();
    for (const t of textures) disposeTexture(t);
    for (const m of mats) m.dispose();
    this.flashLight.dispose();
    this.fill.dispose();
    this.group.clear();
  }
}
