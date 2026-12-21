import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng.ts';
import { Animator, type GaitStyle } from './animator.ts';
import { planSpeech } from './speechActing.ts';
import type { Emote } from '../data/types/dialogue.ts';
import type { LoudnessEnvelope } from '../audio/loudness.ts';
import { bodyGeometryFromModel } from './bodyModel.ts';
import { bladeCreatureProfile, bodyModelDef, type BodyModelLibrary } from './bodyModelLibrary.ts';
import { buildBodyGeometry, skullFragmentParts, triangleCount, woundCap, type BodyGeometry, type ExtraBone, type ExtraBoneDef, type Look, type Outfit, type PartGeometry } from './bodyGeometry.ts';
import { createBodyMaterials, DRY, isEyeSurface, MAX_BONES, MAX_BULGES, type BodyMaterials, WHITE_EYE } from './bodyMaterial.ts';
import { BodyDrench, BodyWounds, snapToSurface, worldToBindMatrix, type WoundKind } from './bodyWounds.ts';
import { stepWetHeight, wetLine } from './wetness.ts';
import { rayCapsule } from './capsule.ts';
import { BodyDamage, DEFAULT_PROFILE, HERO_BASE_HP, HERO_PROFILE, POISE_WINDOW, SHAMBLER_BASE_HP, type DamageProfile, type HitResult, type LocomotionState } from './damage.ts';
import { BELLY_WOUND } from './heroSculpt.ts';
import { ANKLE_CLEARANCE, FootIkSolver } from './footIk.ts';
import { HandPhysicsSolver, type FingerName, type HandDetailBone } from './handPhysics.ts';
import { LimbContactSolver, type ContactKind } from './limbContact.ts';
import type { ColliderQuery } from './motor.ts';
import { SLAM, SlamState } from './slam.ts';
import type { GoreSystem } from './gore.ts';
import { computeShotIntensity } from './shots.ts';
import { solveTwoBone } from './ik.ts';
import { clipRootSpeed, type MocapLibrary } from './mocap.ts';
import type { TouchPart } from '../data/types/kills.ts';
import { turnedChain } from '../data/types/turnedBody.ts';
import { resolveProfile, sharedMotionProfiles, type Gender, type MotionProfileFile } from './motionProfiles.ts';
import { motionScene } from './motionScene.ts';
import { hasMocapPack, loadMocapPacks } from './mocapPacks.ts';
import type { PoseLibrary } from './poses.ts';
import { footprintOf } from './separation.ts';
import { heldGripFor, type HeldGrip, type SolvedItem } from './heldGrip.ts';
import { ManualCaster, shadowCasters, type ShadowCasterSet } from '../render/shadowCasters.ts';
import { contactBodies, type ContactSample } from '../render/contactShadows.ts';
import { bandageGeometry, bandageMaterial } from './bandage.ts';
import { dressWorkwear } from './workwear.ts';
import { WorkwearMotion } from './workwearMotion.ts';
import { gripFrameFor, HELD_GRIP_RADIUS, heldDuringBlend, heldItemFor, heldTiltFor, levelHeld, makeHeld, MOUTH_IN_HEAD, mouthFromJaw, MUG_RIM, pistolGripFrameFor, TOAST_BITE, wandGripFrameFor, type HeldItem } from './heldProps.ts';
import { curlToastFingers, TOAST_RAISED, TOAST_REST } from './toastGrip.ts';
import { isCarryPose, PistolSupport } from './pistolSupport.ts';
import { AIM_CLAMP, aimSwing, ARM_AIM_CLAMP, ARM_AIM_EASE, MUZZLE_FLASH_TIME, pistolParts, SLIDE_CYCLE, slideOffset, type HeldPistolParts } from './squadPistol.ts';
import { settleUprightTurn, Spring1D, stepUprightTurn, type UprightTurnState } from './springs.ts';
import { CRAWL_TURN, DRAG_TURN, newTurnState, settleTurn, stepTurn, type TurnState } from './turning.ts';
import { JOINT_INDEX, JOINTS, SEVER_JOINT, subtree, type JointName, type Region, type SeverableRegion, type Side, type Vec3T } from './skeleton.ts';
import { BladeArmLayer } from './blade/armLayer.ts';
import { bladeLayerFor, type BladeLayer } from './blade/layer.ts';
import { BladeMotion, legGeometry, type BladeHuntStyle } from './blade/motion.ts';

/**
 * One procedural humanoid (ADR-0006): crew, squadmates, corpses and infected share this.
 *
 * Rendering note: the rigid parts are merged into one skinned mesh per material with
 * weight-1 skinning (each vertex follows exactly one joint). That keeps the body at 2 draw
 * calls instead of ~30, which the 300 draw-call budget (ADR-0015) needs with 10 humanoids
 * on screen. Joints are still Object3Ds (THREE.Bone) with the ADR's names, so pre-split
 * GLB parts can replace the procedural ones later.
 */

/** A leg hit that does not sever the leg staggers the body for this long, at this share of its speed (ADR-0019). */
export const STAGGER_TIME = 0.35;
export const STAGGER_SPEED = 0.3;
/** How far ahead of the body's origin (metres) the planted hands are when a crawler or dragger pivots. */
const PIVOT_REACH_CRAWL = 0.32;
const PIVOT_REACH_DRAG = 0.4;
/** Hero tier (ADR-0021): walk speed share, turn speed (rad/s), and how generous the weak-spot hit area is. */
const HERO_SPEED = 0.78; // x WALK_SPEED.enemy 0.8 = 0.62 m/s: one 1.6 m heavy stride per ~2.5 s
const HERO_TURN = 1.2;
const WEAK_SPOT_SLACK = 1.25;
/**
 * An infected body gets up with the captured rise for how it lies (infected-floor-mocap D2); any other lying pose (a vent
 * emerge, a drop, a kill's pose) rises face down.
 */
export const RISE_CLIPS: Readonly<Record<string, string>> = {
  corpseProne: 'infected_rise_prone',
  corpseSupine: 'infected_rise_supine',
  corpseSupineBent: 'infected_rise_supine',
  corpseSupineLoose: 'infected_rise_supine',
  corpseSupineSplayed: 'infected_rise_supine',
  corpseSide: 'infected_rise_side',
};
export const RISE_CLIP_DEFAULT = 'infected_rise_prone';
/** The ends of the limbs an infected body on the floor keeps out of the deck (`keepHandsOffFloor`). */
const FLOOR_ENDS = ['hand_L', 'hand_R', 'foot_L', 'foot_R'] as const;
type FloorEnd = (typeof FLOOR_ENDS)[number];
/** How long a captured rise takes from its first movement to standing, s, seeded per body (infected-floor-mocap D3). */
export const RISE_SECONDS: readonly [number, number] = [2.2, 3.0];
/** How long the rise takes to blend in from the lying pose, and the walk or idle to blend in after it, s. */
const RISE_BLEND_IN = 0.3;
const RISE_BLEND_OUT = 0.45;

/** A squadmate's hit reactions (squad-hit-reactions D5, D7, D9; `Humanoid.playReaction`). */
export type ReactionName = 'stumble' | 'stomp' | 'shove' | 'collapse';
/** The wounded carriage (squad-hit-reactions D9; `Humanoid.setCarriage`): a limp on one leg, or a guard of one side. */
export type Carriage = 'limpL' | 'limpR' | 'guardL' | 'guardR';
/** The authored pose sequence each posed reaction plays (`src/data/poses/squad.json`). */
const REACTION_SEQUENCES: Readonly<Record<Exclude<ReactionName, 'stumble'>, string>> = { stomp: 'squadStomp', shove: 'squadShove', collapse: 'squadCollapse' };
/** How fast the stumble clip comes in, and the body goes back to its pose after a reaction, s. */
const REACTION_BLEND_IN = 0.08;
const REACTION_BLEND_OUT = 0.3;

/** A pose sequence's length: every step's blend and hold, s. */
export function sequenceLength(steps: readonly { blend: number; hold: number }[]): number {
  return steps.reduce((s, p) => s + p.blend + p.hold, 0);
}

/** When the stomp's foot strikes: the end of its blend into `squad_stomp_1`, s into the sequence. */
export function stompContactAt(steps: readonly { pose: string; blend: number; hold: number }[]): number {
  const strike = steps.findIndex((s) => s.pose === 'squad_stomp_1');
  if (strike < 0) return sequenceLength(steps);
  return sequenceLength(steps.slice(0, strike)) + steps[strike]!.blend;
}

/** Merge group for a piece: its imported surface, else its layer. Surface keys never clash with the layers (bodyModel.ts). */
const materialKey = (p: PartGeometry): string => p.surface ?? p.layer;
const isLegRegion = (r: Region): boolean => r.startsWith('thigh_') || r.startsWith('shin_');

export type Role = 'enemy' | 'npc' | 'corpse';
export type LifeState = 'alive' | 'falling' | 'gettingUp' | 'playingDead' | 'dead';

export interface HumanoidSpec {
  seed: string;
  outfit: Outfit;
  role: Role;
  /** Metres, default 1.78 (seeded ±4% when omitted). */
  height?: number;
  /** Width, default seeded 0.92..1.1. */
  build?: number;
  /** Infection stage 0..3 (fractions allowed). */
  infection?: number;
  /** Build growth geometry even at stage 0, so a scripted transformation can run. */
  transformable?: boolean;
  /** Hero tier: sculpted muscle, torn skin, tattered cloth. Use sparingly (budget). */
  hero?: boolean;
  /** Base HP before part fractions; already difficulty-scaled by the caller (ADR-0008). */
  baseHp?: number;
  /** A damage profile in place of the crowd default (or the hero's): the R06 hunter's tougher body (blade-creature-aggression D10). */
  damageProfile?: DamageProfile;
  /** Pose while standing still (npc) or lying (corpse). */
  pose?: string;
  /** Hand-set appearance for named characters (squad). */
  look?: Look;
  /**
   * Imported body model id (data/bodyModelFiles.ts, ADR-0026) in place of the procedural body. Ignored if the
   * context has no library or the model failed to load; outfit, look and hero sculpting do not apply to it.
   */
  model?: string;
  /**
   * The character's motion profile (src/data/motionFiles.ts, character-motion spec). Named characters have their own;
   * everyone else uses the default for their body's gender.
   */
  profile?: string;
  /** Gender for the default motion profile when the body has no imported model (an imported model's own gender wins). */
  gender?: Gender;
}

export type FootstepKind = 'walk' | 'jog' | 'pivot' | 'shamble' | 'heavy' | 'lift';

export interface FootstepEvent {
  x: number;
  y: number;
  z: number;
  side: Side;
  speed: number;
  kind: FootstepKind;
  actor: string;
  /** Extra water splash amount 0..1 (blade creature stomps and lifts throw large sprays at any depth; design D6c). */
  splash?: number;
}

export interface HumanoidContext {
  poses: PoseLibrary;
  gore: GoreSystem;
  /** Loaded imported body models (ADR-0026); bodies without one are procedural. */
  bodyModels?: BodyModelLibrary;
  /** Retargeted mocap clip library (Tier B); defaults to the shared compiled library. */
  mocap?: MocapLibrary;
  /** Motion profiles (tests); defaults to src/data/motionFiles.ts. */
  motionProfiles?: MotionProfileFile;
  /** Load a character's clip pack into the library (tests); defaults to the bundled packs (mocapPacks.ts). */
  loadMocapPack?: (lib: MocapLibrary, name: string) => Promise<void>;
  /** Moving shadow casters the body joins (tests); defaults to the shared set (shadow-rich-rooms D4). */
  shadowCasters?: ShadowCasterSet;
  /** World static/furniture colliders for general hand-vs-surface contact resolution. */
  colliders?: ColliderQuery | null;
  /** Optional world-space footstep callback fired on foot plants (audio / perception). */
  onFootstep?: (step: FootstepEvent) => void;
  /** Depth of standing water at a body's feet (standing-water spec: Bodies stay wet); absent where a world has none. */
  waterDepth?: (x: number, feetY: number, z: number) => number;
  /** A body moving in standing water this frame (its slosh, in-world-audio spec): world feet position and speed (m/s). */
  onWade?: (actor: string, x: number, y: number, z: number, speed: number, dt: number) => void;
  /** Fired whenever a limb or head severs on a body (combat audio, secondary drenching, close-range visor/weapon blowback). */
  onSever?: (ev: SeverEvent) => void;
}

export interface SeverEvent {
  body: Humanoid;
  region: SeverableRegion;
  point: THREE.Vector3;
  dir: THREE.Vector3;
  intensity: number;
}

/** Collision-safe cap on initial launch speed (m/s) of detached limbs and skull fragments (design D4). */
export const MAX_LIMB_LAUNCH_SPEED = 6.5;

export interface BodyHit {
  humanoid: Humanoid;
  joint: JointName;
  region: Region;
  distance: number;
  point: THREE.Vector3;
}

const LOD_DISTANCE = 15;
const tmpBlow = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(), up: new THREE.Vector3(0, 0.35, 0), m: new THREE.Matrix4(), q: new THREE.Quaternion() };
/** Characters cast shadows within this distance of the camera; the quality tier sets it (render-quality spec). */
let characterShadowDistance = LOD_DISTANCE;

/** Set how far from the camera characters cast shadows (RENDER_TIERS `characterShadowDistance`). */
export function setCharacterShadowDistance(metres: number): void {
  characterShadowDistance = metres;
}

const TINY = 1e-4;
const WALK_SPEED: Record<Role, number> = { enemy: 0.8, npc: 1.4, corpse: 0 };
/** An enemy body's walk speed at `speedScale` 1 (m/s); enemy variants scale it to their own `walk` and lurch speeds. */
export const ENEMY_WALK_SPEED = WALK_SPEED.enemy;

const smooth = (e0: number, e1: number, x: number): number => {
  const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

interface CapsuleBinding {
  joint: JointName;
  bone: THREE.Bone;
  region: Region;
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
}

const tmpClipShift = new THREE.Vector3();

/** Rest ankle height above the sole at REFERENCE_HEIGHT, from a body's joint offsets (procedural bodies sum to ANKLE_CLEARANCE). */
function restAnkleHeightOf(offsets: Partial<Record<JointName, Vec3T>>): number {
  const yOf = (name: JointName): number => (offsets[name] ?? JOINTS[JOINT_INDEX[name]]!.offset)[1];
  const pelvis = yOf('pelvis');
  const yL = pelvis + yOf('thigh_L') + yOf('shin_L') + yOf('foot_L');
  const yR = pelvis + yOf('thigh_R') + yOf('shin_R') + yOf('foot_R');
  const avg = (yL + yR) * 0.5;
  return Number.isFinite(avg) && avg > 0.02 && avg < 0.35 ? avg : ANKLE_CLEARANCE;
}

/** Every blade-creature body that exists, in any scene (src/audio/bladeVoice.ts shrieks from the living ones). */
const bladeBodies = new Set<Humanoid>();
export const BLADE_BODIES: ReadonlySet<Humanoid> = bladeBodies;

export class Humanoid {
  readonly group = new THREE.Group();
  readonly spec: Readonly<HumanoidSpec>;
  readonly damage: BodyDamage;
  readonly triangles: number;
  /** Imported body model in use, or null for a procedural body. */
  readonly modelId: string | null;
  /** The blade creature's layer (jaw, belly arms), or null for every other body (openspec rig-necromorph). */
  readonly blade: BladeLayer | null;
  /** The blade arm of a person part turned into the creature, or null for every other body (openspec ep04-priya-blade-arm D5). */
  readonly bladeArm: BladeArmLayer | null;
  readonly bones: Readonly<Record<JointName, THREE.Bone>>;

  state: LifeState;
  /** Facing angle (radians); 0 faces -Z. */
  heading = 0;
  /** Current ground speed (m/s). */
  speed = 0;
  /** Moving away from where it faces (a backward walk with `steer({ face })`): the walk cycle plays in reverse. */
  backward = false;
  /** Extra speed factor from the AI (lurch bursts, ADR-0007). */
  speedScale = 1;
  /** A downed body being moved by a script (dragged, carried): hold this pose, never a walking gait. */
  carried: string | null = null;
  /** World point the head turns toward, or null. */
  lookTarget: THREE.Vector3 | null = null;
  /** The most the look tips the head down toward `lookTarget`, radians (Animator.lookDownMax). */
  get lookDownMax(): number {
    return this.animator.lookDownMax;
  }
  set lookDownMax(rad: number) {
    this.animator.lookDownMax = rad;
  }
  /** World points the hands reach for (consoles, panels), or null. */
  readonly handTargets: { L: THREE.Vector3 | null; R: THREE.Vector3 | null } = { L: null, R: null };
  /** Optional outward world surface normals for `handTargets` (vertical wall panels/scanners), or null for default tabletop tilt. */
  readonly handTargetNormals: { L: THREE.Vector3 | null; R: THREE.Vector3 | null } = { L: null, R: null };
  /** 0..1 blend weights for `handTargets` two-bone IK (1 = full reach). */
  readonly handTargetWeights: { L: number; R: number } = { L: 1, R: 1 };
  /** Keep feet planted on the floor (crouching, kneeling work poses). */
  plantFeet = false;
  /**
   * While a script slides the standing body (the dock guard's chair pull): hold each planted foot where it landed, up to
   * this far (m) from where the animation puts it, letting a foot go only once its leg would overstretch, as a kill route
   * does. Easing it back down draws the feet in smoothly. At 0 (the default), planted feet settle after the body, never
   * trailing it by more than MAX_PIN_DRIFT.
   */
  holdFeet = 0;
  /** Standing-still pose for npcs; animation picks walk/crawl variants itself. */
  idlePose: string;

  private readonly ctx: HumanoidContext;
  private readonly rng: Rng;
  private readonly geo: BodyGeometry;
  private readonly materials: BodyMaterials;
  /** Claw and bite marks on the skin (squad-hit-reactions D8). */
  private readonly drench: BodyDrench;
  private readonly wounds: BodyWounds;
  private readonly meshes: THREE.SkinnedMesh[] = [];
  /** Geometry made only for a warm-up sample (`toWarmSample`). */
  private readonly sampleGeometries: THREE.BufferGeometry[] = [];
  private readonly boneList: THREE.Bone[] = [];
  private readonly boneIndex = new Map<string, number>();
  private readonly extras = new Map<ExtraBone, THREE.Bone>();
  private readonly animator: Animator;
  private readonly handPhysics: HandPhysicsSolver;
  private readonly pistolSupport: PistolSupport | null;
  private readonly limbContact = new LimbContactSolver();
  private readonly capsules: CapsuleBinding[] = [];
  private readonly detached = new Set<JointName>();
  private readonly stumpsOn = new Set<JointName>();
  private readonly hitboxes: THREE.Object3D[] = [];
  private infectionLevel: number;
  private transformAnim: { from: number; t: number; dur: number } | null = null;
  /** The infection easing to a stage on its own, with no convulsion (`rampInfection`). */
  private infectionRamp: { from: number; to: number; t: number; dur: number } | null = null;
  /** A scripted kill in progress (infection-kills spec): convulsion eases toward `target` at `rate` per second. */
  private kill: { target: number; rate: number; screamJaw: boolean; calm: boolean } | null = null;
  /** A kill route carries the body: feet plant and step (setKillFeet). */
  private killFeet = false;
  private killSupport: Side | 'both' | null = null;
  private bracePlane: THREE.Plane | null = null;
  /** Parts put on world points by a kill's `touch` events, with their weights. */
  /** Parts a kill puts on a mark (`touch`): a fixed point, or (`plane`) the nearest point of a plane to where the pose puts it. */
  private readonly killTouches = new Map<TouchPart, { target: THREE.Vector3; weight: number; plane: THREE.Plane | null }>();
  /** This frame's kill foot contacts, and last frame's posed (FK) feet in world space, for the contacts a take lacks. */
  private readonly killContacts: [number, number] = [1, 1];
  private killFootPrev: [THREE.Vector3, THREE.Vector3] | null = null;
  /** Joint positions in bind-pose body space (the space the body shader's `position` lives in), for lumps and wounds. */
  private readonly bindJoint = new Map<JointName, THREE.Vector3>();
  /** Bind-space z of the body's front surface (its most -Z skin or cloth) at each joint, found on first use. */
  private readonly frontZ = new Map<JointName, number>();
  private stateTimer = 0;
  /** The pose `playDead` laid the body in: it picks the captured rise (infected-floor-mocap D2). */
  private lyingPose = 'corpseProne';
  /**
   * A captured rise in progress (infected-floor-mocap D1, D3): seconds in, how long it takes, and the seeded jolts still to
   * come (time, joint, push).
   */
  private rise: { t: number; dur: number; jolts: Array<{ at: number; joint: JointName; dir: THREE.Vector3; strength: number }> } | null = null;
  /** The feet lock in gently the next time foot IK turns on (after a captured rise). */
  private footEaseIn = false;
  /** Rise clips already reported missing (one warning each). */
  private static readonly warnedRise = new Set<string>();
  private pendingPool = -1;
  private near = true;
  /** Whether the body's meshes cast shadows (within the tier's character shadow distance). */
  private castsShadow = true;
  private readonly velocity = new THREE.Vector3();
  private time = 0;
  private readonly workwearMotion?: WorkwearMotion;
  private trail = 0;
  private readonly glowPhase: number;
  private readonly tendrilRest = new Map<ExtraBone, THREE.Quaternion>();
  /** Rest ankle height above the sole at REFERENCE_HEIGHT, from this body's joint offsets (fix-dock-guard-posture-and-wand D1). */
  private readonly restAnkleHeight: number;

  constructor(spec: HumanoidSpec, ctx: HumanoidContext) {
    this.spec = spec;
    this.ctx = ctx;
    this.rng = new Rng(`humanoid:${spec.seed}`);
    const height = spec.height ?? 1.78 * this.rng.range(0.96, 1.04);
    const build = spec.build ?? this.rng.range(0.92, 1.1);
    this.infectionLevel = THREE.MathUtils.clamp(spec.infection ?? 0, 0, 3);
    this.damage = spec.hero
      ? new BodyDamage(spec.baseHp ?? HERO_BASE_HP, spec.damageProfile ?? HERO_PROFILE)
      : new BodyDamage(spec.baseHp ?? SHAMBLER_BASE_HP, spec.damageProfile ?? DEFAULT_PROFILE);
    this.slam = spec.hero ? new SlamState() : null;
    this.idlePose = spec.pose ?? (spec.role === 'enemy' ? 'shamble' : 'idle');
    this.state = spec.role === 'corpse' ? 'dead' : 'alive';
    this.glowPhase = this.rng.range(0, Math.PI * 2);
    this.group.name = `humanoid:${spec.seed}`;

    const model = spec.model ? ctx.bodyModels?.get(spec.model) : undefined;
    this.modelId = model ? (spec.model ?? null) : null;
    this.geo = model ? bodyGeometryFromModel(model, height, this.rng.int(0, 1e6)) : buildBodyGeometry({
      outfit: spec.outfit,
      height,
      build,
      infectable: this.infectionLevel > 0 || spec.transformable === true,
      hero: spec.hero === true,
      seed: spec.seed,
      ...(spec.look ? { look: spec.look } : {}),
    });
    if (model && spec.look?.workwear) {
      dressWorkwear(this.geo, spec.look.workwear);
      this.workwearMotion = new WorkwearMotion(spec.look.workwear);
    }
    this.triangles = triangleCount(this.geo.parts);
    this.restAnkleHeight = model ? restAnkleHeightOf(this.geo.jointOffsets) : ANKLE_CLEARANCE;
    this.materials = createBodyMaterials(this.geo.surfaces);
    this.drench = new BodyDrench(this.materials.uniforms);
    this.wounds = new BodyWounds(this.materials.uniforms);
    this.bones = this.buildSkeleton();
    this.buildMeshes();
    this.buildCapsules();
    this.animator = new Animator(this.jointBones(), ctx.poses, this.idlePose, this.rng.fork('anim'), ctx.mocap);
    // A creature body's own layer (rig-necromorph): its jaw and belly arms, driven over the animated joints.
    const rig = bodyModelDef(ctx.bodyModels, spec.model)?.rig;
    if (rig === 'blade') {
      const profile = bladeCreatureProfile();
      this.animator.creature = new BladeMotion(spec.seed, legGeometry(this.geo.jointOffsets as Record<JointName, Vec3T>, profile.ankleHeight), this.geo.scale.y);
      this.animator.poseMap = profile.poseMap;
      this.animator.performances = profile.performances ?? null;
      this.animator.setPose(this.idlePose, 0);
    }
    this.blade = rig === 'blade' ? bladeLayerFor(bladeCreatureProfile(), this.geo.creatureBones, (n) => (this.bones as Record<string, THREE.Bone>)[n] ?? this.extras.get(n as ExtraBone), spec.seed) : null;
    if (this.blade) bladeBodies.add(this);
    const armDef = model?.bladeTips?.L ? turnedChain(ctx.bodyModels?.turned, this.modelId ?? undefined).find((t) => t.arm)?.arm : undefined;
    this.bladeArm = armDef ? new BladeArmLayer(this.bones, ctx.poses, armDef) : null;
    this.motionGender = bodyModelDef(ctx.bodyModels, spec.model)?.gender ?? spec.gender ?? 'm';
    this.motionFormal = spec.role === 'npc' && (spec.outfit === 'medic' || spec.seed === 'director-hale');
    this.hasVariants = Boolean(spec.profile && (ctx.motionProfiles ?? sharedMotionProfiles()).profiles[spec.profile]?.variants);
    // A character whose pack was released (its last body went, as on a restart) waits for it quietly; see holdMocapPack.
    const packPending = Boolean(spec.profile && hasMocapPack(spec.profile) && !this.animator.mocapLibrary.hasPack(spec.profile));
    const motion = this.resolveMotion(packPending);
    this.animator.setMotion(motion);
    const ownInitial = motion.poses[this.idlePose];
    if (ownInitial && ctx.poses.has(ownInitial)) {
      this.idlePose = ownInitial;
      this.animator.setPose(ownInitial, 0);
    }
    // Hold the character's clip pack while this body exists (released in dispose).
    if (spec.profile && hasMocapPack(spec.profile)) this.holdMocapPack(spec.profile);
    this.handPhysics = new HandPhysicsSolver(spec.seed, this.geo.handBones ?? [], this.extras, this.animator.motion.hands);
    const palm = spec.profile === 'giles' ? gripFrameFor(this.geo.handBones, 0, 'L') : null;
    this.pistolSupport = palm ? new PistolSupport(palm) : null;
    this.applyBoneScales();
    this.group.updateMatrixWorld(true);
    this.prevWorldPos.copy(this.group.position);
    // A body deforms every animated frame, so cached shadow maps in its reach redraw while it moves (shadow-rich-rooms D4).
    this.shadowCaster = new ManualCaster((out) => {
      if (!this.castsShadow || !this.group.visible || !this.group.parent || this.bodyDisposed) return false;
      const s = this.geo.scale.y;
      out.center.copy(this.group.position);
      out.center.y += 0.9 * s;
      out.radius = 1.3 * s;
      return true;
    });
    this.unregisterCaster = (ctx.shadowCasters ?? shadowCasters).add(this.shadowCaster);
    this.unregisterContact = contactBodies.add(this);
  }

  private readonly shadowCaster: ManualCaster;
  private readonly unregisterCaster: () => void;
  private readonly unregisterContact: () => void;
  private readonly casterPos = new THREE.Vector3(Infinity, 0, 0);
  private readonly casterQuat = new THREE.Quaternion();

  // ---------------------------------------------------------------- queries

  get infection(): number {
    return this.infectionLevel;
  }

  get locomotion(): LocomotionState {
    return this.damage.locomotion();
  }

  get alive(): boolean {
    return this.state !== 'dead';
  }

  /** Ground footprint circle and mass for body-vs-body separation (ADR-0018). */
  get footprint(): { r: number; mass: number } {
    return footprintOf(this.spec.hero === true, this.geo.scale.w);
  }

  /** The soft contact shadow under the body (render-lighting "Characters are grounded", shadow-rich-rooms D8). */
  contactShadow(out: ContactSample): boolean {
    if (this.bodyDisposed || !this.group.visible || !this.group.parent) return false;
    out.at.copy(this.group.position);
    const lying = Humanoid.LYING_POSE.test(this.idlePose) || this.state === 'dead' || this.state === 'playingDead';
    out.radius = lying ? 0.85 * this.geo.scale.y : this.footprint.r * 1.7;
    out.real = this.castsShadow;
    return true;
  }

  /**
   * Turn the body's shadows on or off. An `update` given a camera position sets them again by distance; the player's own
   * body (player-body-in-game D2) never passes one, so it stays shadowless, off the moving shadow casters too.
   */
  setCastsShadow(on: boolean): void {
    this.castsShadow = on;
    for (const m of this.meshes) m.castShadow = on;
  }

  /** Slows (or speeds) the stepping of the locomotion cycle without changing the ground speed. */
  set gaitRate(v: number) {
    this.animator.gaitRate = v;
  }

  get poseName(): string {
    return this.animator.poseName;
  }

  get poseBlend(): number {
    return this.animator.blendProgress;
  }

  /** World position of a joint (e.g. 'head' for AI line of sight). */
  jointWorld(name: JointName, out = new THREE.Vector3()): THREE.Vector3 {
    return this.bones[name].getWorldPosition(out);
  }

  // ---------------------------------------------------------------- control

  /**
   * Rewrites every pose asked of this body before anything else (squad-gun-discipline D1): an unarmed squadmate's gate turns
   * pistol poses into empty-handed ones, whichever path asks (his AI, a scene's `npcAnim`, a rest pose). Null: none.
   */
  poseGate: ((name: string) => string) | null = null;

  /** Is the body in `name`, as `setPose(name)` would have put it (after the pose gate and the character's own version)? */
  poseIs(name: string): boolean {
    const gated = this.poseGate ? this.poseGate(name) : name;
    const own = this.animator.motion?.poses[gated];
    return this.idlePose === gated || (!!own && this.idlePose === own);
  }

  setPose(name: string, blend = 0.4, clipTail = false): void {
    this.animator.clipTail = clipTail;
    if (this.poseGate) name = this.poseGate(name);
    // The character's profile or a scene variant may give it its own version of the pose (character-motion spec). Its own
    // version also blends at the character's tempo (Okafor's slow, steady glance).
    const own = this.animator.motion?.poses[name];
    if (own && this.ctx.poses.has(own)) {
      name = own;
      blend /= Math.max(0.5, this.animator.tempo);
    }
    this.idlePose = name;
    // A hit reaction plays out first (squad-hit-reactions, `playReaction`): the body takes this pose when it ends.
    if (this.reactionLive()) {
      this.reactionBlendOut = blend;
      return;
    }
    this.animator.setPose(name, blend);
  }

  /**
   * Explicitly override what the right hand holds (`'wand'`, `'mug'`, or `null` for empty hand); pass `undefined`
   * to follow the current pose again. Applies synchronously so prop handoffs never show zero or two items.
   */
  setHeldItem(item: HeldItem | null | undefined): void {
    this.heldOverride = item;
    this.syncHeld(true);
  }

  /**
   * Follow the item the pose holds (or the explicit `heldOverride`) while alive. The mug and the wand change with the pose; a
   * pistol appears or goes at the pose blend's midpoint (squad-sidearms D2), unless `now` (an override, or death) says at once.
   */
  private syncHeld(now = false): void {
    this.heldFor = `${this.idlePose}|${this.state}|${String(this.heldOverride)}`;
    const want = this.state === 'alive' ? (this.heldOverride !== undefined ? this.heldOverride : heldItemFor(this.idlePose)) : null;
    this.heldFrom = now || this.state !== 'alive' ? want : this.heldNow;
    this.heldTarget = want;
    this.showHeld(heldDuringBlend(this.heldFrom, want, this.animator.blendProgress));
  }

  /** Show one held item (making it on first use) and hide the rest. */
  private showHeld(item: HeldItem | null): void {
    if (this.heldNow !== item) {
      this.releaseToast?.();
      this.releaseToast = item === 'toast'
        ? curlToastFingers(this.meshes, this.bindJoint.get('hand_R')!, this.geo.scale.y, this.modelId)
        : undefined;
    }
    this.heldNow = item;
    if (item && !this.heldItems.has(item)) {
      // A mug, pistol, or wand in a hand with finger bones: its rig's own grip frame and the wrap solved for it.
      if (item !== 'toast') this.solvedGrips[item] = heldGripFor(this.geo.handBones, item);
      const grip =
        this.solvedGrips[item]?.frame ??
        (item === 'pistol' ? pistolGripFrameFor(this.geo.handBones) : item === 'wand' ? wandGripFrameFor(this.geo.handBones) : null);
      const mesh = makeHeld(item, grip, this.modelId);
      this.heldItems.set(item, mesh);
      this.bones.hand_R.add(mesh);
    }
    for (const [held, mesh] of this.heldItems) mesh.visible = held === item;
  }

  /** The held pistol's muzzle, ejection port and slide while it shows, else null (squad-sidearms D4). */
  get pistol(): HeldPistolParts | null {
    const held = this.heldNow === 'pistol' ? this.heldItems.get('pistol') : undefined;
    return held?.visible ? pistolParts(held) : null;
  }

  /**
   * Something carried in a hand outside the pose-driven held items: an item an NPC holds out or has been handed
   * (`npcOffer`, ai/carriedProps.ts), already placed in that hand's frame. Null puts it away; the old one's geometry is
   * freed (its materials are shared).
   */
  setCarried(object: THREE.Object3D | null, side: 'L' | 'R' = 'R', wrap: SolvedItem | HeldGrip | null = null): void {
    // A carried item can supply its own contact solve or use one of the standard grips.
    if (side === 'R') this.carriedWrapR = !object ? null : typeof wrap === 'string' ? heldGripFor(this.geo.handBones, wrap) : wrap;
    const old = this.handProps[side];
    if (old === object) return;
    if (old) {
      old.removeFromParent();
      old.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    this.handProps[side] = object;
    if (object) this.bones[side === 'R' ? 'hand_R' : 'hand_L'].add(object);
  }

  /** The dressing on the right upper arm (actors/bandage.ts), and whether this body had no sleeve to fit one to. */
  private bandage: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  private bandageFailed = false;

  /** Put the gauze round the right upper arm, or take it off (freeing it). Safe to call every step. */
  setBandage(on: boolean): void {
    if (on === (this.bandage !== null)) return;
    if (this.bandage) {
      this.bandage.removeFromParent();
      this.bandage.geometry.dispose();
      this.bandage.material.map?.dispose();
      this.bandage.material.dispose();
      this.bandage = null;
      return;
    }
    const body = this.meshes[0];
    const joint = this.boneIndex.get('upperArm_R');
    const shoulder = this.bindJoint.get('upperArm_R');
    const elbow = this.bindJoint.get('foreArm_R');
    const chest = this.bindJoint.get('chest');
    if (this.bodyDisposed || this.bandageFailed || !body || joint === undefined || !shoulder || !elbow || !chest) return;
    const outward = new THREE.Vector3(Math.sign(shoulder.x - chest.x) || 1, 0, 0);
    const geometry = bandageGeometry(this.meshes.map((m) => m.geometry), joint, shoulder, elbow, outward);
    if (!geometry) {
      this.bandageFailed = true;
      return;
    }
    const mesh = new THREE.SkinnedMesh(geometry, bandageMaterial(this.ctx.gore.mode !== 'reduced'));
    mesh.name = `${this.group.name}:bandage`;
    mesh.receiveShadow = true;
    mesh.boundingSphere = body.boundingSphere!.clone();
    mesh.layers.mask = body.layers.mask;
    mesh.bind(body.skeleton, body.bindMatrix);
    this.group.add(mesh);
    this.bandage = mesh;
  }

  /** What `setCarried` put in that hand. */
  carrying(side: 'L' | 'R' = 'R'): THREE.Object3D | null {
    return this.handProps[side];
  }

  /** The right hand's calibrated finger bones, for placing a carried object in its grip (undefined: none). */
  get handBones(): readonly HandDetailBone[] | undefined {
    return this.geo.handBones;
  }

  /** The item in the right hand right now, if any (tests). */
  get holding(): HeldItem | null {
    for (const [item, mesh] of this.heldItems) if (mesh.visible) return item;
    return null;
  }

  /** Is the body holding a mug right now (tests)? */
  get holdingMug(): boolean {
    return this.holding === 'mug';
  }

  /**
   * Act out a spoken line (ADR-0027): the jaw follows the text's syllables for `duration` seconds and the emote picks the
   * hand and body gestures. Does nothing for the dead and the infected. A kill victim whose kill screams with her jaw
   * (`setKillScreamJaw`) follows a recorded scream's `loudness` with it instead (voss-death-scene D11); without a
   * recording the line acts as any other.
   */
  speak(text: string, emote: Emote | null, duration: number, seed = text, loudness?: LoudnessEnvelope): void {
    if (this.state !== 'alive' || this.infectionLevel >= 1) return;
    const plan = planSpeech(text, emote, duration, seed);
    // Gesture with the free left hand during meals or while holding the radio.
    const item = heldItemFor(this.idlePose);
    if (item === 'mug' || item === 'toast' || this.carrying()?.userData['item'] === 'station_radio') plan.side = 1;
    this.animator.speak(plan);
    if (this.kill?.screamJaw && emote === 'scream' && loudness) this.animator.screamLine(loudness);
    else this.animator.endScream();
  }

  /** The line ended or was cut off. */
  stopSpeaking(): void {
    this.animator.stopSpeaking();
  }

  get speaking(): boolean {
    return this.animator.speaking;
  }

  setInfection(stage: number): void {
    this.transformAnim = null;
    this.infectionRamp = null;
    this.infectionLevel = THREE.MathUtils.clamp(stage, 0, 3);
  }

  /**
   * Ease the infection from where it is to `stage` over `seconds` (a kill's `infect` with `s`, ep01-priya-slow-rise D4).
   * Unlike `startTransformation` nothing convulses: only the stage moves.
   */
  rampInfection(stage: number, seconds: number): void {
    if (seconds <= 0) return this.setInfection(stage);
    this.transformAnim = null;
    this.infectionRamp = { from: this.infectionLevel, to: THREE.MathUtils.clamp(stage, 0, 3), t: 0, dur: seconds };
  }

  /** Scripted transformation 0 -> 3 (ADR-0006 set pieces): growths, skin, elongation, convulsions. */
  startTransformation(duration = 6): void {
    this.infectionRamp = null;
    this.transformAnim = { from: this.infectionLevel, t: 0, dur: duration };
  }

  get transforming(): boolean {
    return this.transformAnim !== null;
  }

  // ---------------------------------------------------------------- scripted kills (infection-kills spec)

  /** Hand the body to a scripted kill: no mocap, foot IK, hand contact or idle life fight the authored beats. */
  beginKill(): void {
    this.transformAnim = null;
    this.kill = { target: 0, rate: 2, screamJaw: false, calm: false };
  }

  get killing(): boolean {
    return this.kill !== null;
  }

  /** This kill's victim screams with the recording: her jaw follows its loudness (kill style `screamJaw`, D11). */
  setKillScreamJaw(on: boolean): void {
    if (this.kill) this.kill.screamJaw = on;
  }

  /** This kill keeps its victim's infected body calm: crooked and slack, with nothing random in it (kill style `calm`). */
  setKillCalm(on: boolean): void {
    if (this.kill) this.kill.calm = on;
  }

  /**
   * A kill beat's captured clip plays once on this body, blending in over `blend` s (a raised corpse gets up). Any
   * carried pose is dropped so the clip owns the body. Returns the clip's length (s), or null if this body has no
   * such clip in its library or character pack.
   */
  playKillClip(id: string, blend: number, opts: { from?: number; inPlace?: boolean } = {}): number | null {
    const duration = this.animator.playClip(id, blend, opts);
    if (duration === null) return null;
    this.carried = null;
    // The clip starts where the body lies: move the origin under it (the animator already moved the pose back). In place
    // (a route beat), the route keeps the origin and the shift is zero.
    const shift = tmpClipShift.copy(this.animator.clipShift).multiplyScalar(this.geo.scale.y).applyQuaternion(this.group.quaternion);
    this.group.position.add(shift);
    this.prevWorldPos.add(shift);
    return duration;
  }

  /**
   * How fast a kill clip of this body travels across the floor between `from` and `to` s of the take, played at speed
   * 1, in m/s at this body's size (the route speed check, voss-death-scene D3); null when the body has no such clip.
   */
  killClipRootSpeed(id: string, from?: number, to?: number): number | null {
    const lib = this.animator.mocapLibrary;
    if (!lib.has(id)) return null;
    const clip = lib.get(id);
    return clipRootSpeed(clip, from ?? 0, to ?? clip.duration) * this.geo.scale.y;
  }

  /**
   * A kill route carries the body (voss-death-scene D5): while on, its feet plant from the playing clip's foot contacts
   * (or, for a pose or a take without them, wherever a foot is down on the floor), held where they landed until they
   * lift or the leg would overstretch, and each landing plays a footstep through the NPC footstep path. Off, a kill
   * keeps today's free feet and silence.
   */
  setKillFeet(on: boolean): void {
    if (this.killFeet === on) return;
    this.killFeet = on;
    this.footIk.reset();
    this.resetFootsteps();
    this.killFootPrev = null;
  }

  get killFeetOn(): boolean {
    return this.killFeet;
  }

  /** Support can pass continuously from the walk to a silent brace (voss-final-moments D3). */
  setKillSupport(foot: Side | 'both' | null, plane?: THREE.Plane): void {
    this.killSupport = foot;
    this.bracePlane = plane ?? null;
    this.animator.braced = !!plane;
  }

  /**
   * Put one part of the body on a world point during a kill (`touch`, voss-death-scene D4), at `weight` 0..1 (the kill
   * eases it in and out); `null` lets go of that part at once. With `plane`, the part goes onto the plane instead, at the
   * point of it nearest to where the pose puts the part this frame, so it slides along a pane as she moves.
   */
  setKillTouch(part: TouchPart, target: THREE.Vector3 | null, weight = 1, plane: THREE.Plane | null = null): void {
    if (!target || weight <= 0) {
      this.killTouches.delete(part);
      return;
    }
    const t = this.killTouches.get(part);
    if (t) {
      t.target.copy(target);
      t.weight = Math.min(1, weight);
      t.plane = plane;
    } else this.killTouches.set(part, { target: target.clone(), weight: Math.min(1, weight), plane });
  }

  /**
   * Put the hands back on their kill touches after the body was moved later in the frame (a grip places her after her IK
   * ran, and the point a touch follows moved with the attacker: priya-backstab-at-glass D2). A hand on a plane is left as
   * it is: its target came from her pose.
   */
  resolveKillHands(): void {
    if (!this.kill || this.blade || this.killTouches.size === 0) return;
    this.group.updateMatrixWorld(true);
    for (const [part, t] of this.killTouches) if ((part === 'hand_L' || part === 'hand_R') && !t.plane) this.touchLimb(part, t.target, t.weight);
    this.group.updateMatrixWorld(true);
  }

  /** This frame's kill foot contacts [left, right] (0..1) while a route carries the body (tests, debug). */
  get killFootContacts(): readonly [number, number] {
    return this.killContacts;
  }

  /** Progress through the kill clip (0..1). */
  killClipPhase(u: number): void {
    this.animator.clipPhase(u);
  }

  /**
   * A kill beat's pose layer (voss-death-scene D6): `pose` on `joints` only, over the clip or pose the rest of the body
   * plays; `null` eases it off.
   */
  setKillLayer(joints: readonly JointName[] | null, pose: string | null, blend = 0.15): void {
    this.animator.setLayer(joints, pose ?? undefined, blend);
  }

  /** How fast her head turns to what she looks at in this kill beat (1 = normal; the wait's laboured glances are slower). */
  setKillHeadPace(pace: number): void {
    this.animator.lookPace = pace;
  }

  /** How far the kill's pose layer is on (0..1; tests). */
  get killLayerWeight(): number {
    return this.animator.layerWeight;
  }

  /** The convulsion the body eases toward (0..1), at `rate` per second. */
  killConvulse(target: number, rate = 1.5): void {
    if (this.kill) {
      this.kill.target = THREE.MathUtils.clamp(target, 0, 1);
      this.kill.rate = rate;
    }
  }

  /** Current convulsion strength (tests, debug). */
  get convulsion(): number {
    return this.animator.convulse;
  }

  /**
   * An additive jolt through `joint` and its parents; `dir` in body (group) space, the body faces -Z. Kill choreography
   * uses the scripted jolt, not the gunshot reaction, so retuning combat hits leaves staged scenes as authored.
   */
  killKick(joint: JointName, dir: THREE.Vector3, strength: number): void {
    this.animator.scriptedKick(joint, dir, strength);
  }

  /**
   * Lump `i` under the skin, `t` (0..1) of the way along the joint chain `path`, pushed a little to the body's front.
   * `radius` 0 turns it off.
   */
  setBulge(i: number, path: readonly JointName[], t: number, radius: number, amp: number): void {
    if (i < 0 || i >= MAX_BULGES) return;
    const u = this.materials.uniforms;
    const slot = u.uBulge.value[i]!;
    // Each point of the path sits just under the body's own front surface there, so thick torsos, coats and thin limbs
    // all show the lump (on the bone line it can be 10 cm behind a heavy torso's skin).
    const pts = path
      .map((j) => {
        const b = this.bindJoint.get(j);
        return b ? b.clone().setZ(this.frontAt(j) + radius * 0.45) : undefined;
      })
      .filter((p): p is THREE.Vector3 => p !== undefined);
    if (radius <= 0 || pts.length === 0) {
      slot.set(0, 0, 0, 0);
      u.uBulgeAmp.value[i] = 0;
      return;
    }
    const k = THREE.MathUtils.clamp(t, 0, 1) * (pts.length - 1);
    const a = pts[Math.floor(k)]!;
    const b = pts[Math.min(pts.length - 1, Math.floor(k) + 1)]!;
    const f = k - Math.floor(k);
    slot.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, radius);
    u.uBulgeAmp.value[i] = amp;
  }

  /** The front surface's bind-space z near a joint: the most -Z vertex in a small slab round it (the joint's own z if none). */
  private frontAt(j: JointName): number {
    const cached = this.frontZ.get(j);
    if (cached !== undefined) return cached;
    const c = this.bindJoint.get(j);
    if (!c) return 0;
    let front = c.z;
    for (const m of this.meshes) {
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - c.y) > 0.05 || Math.abs(pos.getX(i) - c.x) > 0.06) continue;
        const z = pos.getZ(i);
        if (z < front) front = z;
      }
    }
    this.frontZ.set(j, front);
    return front;
  }

  clearBulges(): void {
    for (let i = 0; i < MAX_BULGES; i++) this.setBulge(i, [], 0, 0, 0);
  }

  /** Tear the chest open (radius in metres; 0 heals it, as a checkpoint reload does). */
  tearChest(radius: number): void {
    const c = this.bindJoint.get('chest');
    const t = this.materials.uniforms.uTear.value;
    if (!c || radius <= 0) t.set(0, 0, 0, 0);
    else t.set(c.x, c.y - 0.02, this.frontAt('chest') + radius * 0.72, radius); // under the front surface: the opening is ~0.7 of the radius
  }

  get chestTorn(): boolean {
    return this.materials.uniforms.uTear.value.w > 0;
  }

  /**
   * Leave a claw or bite mark where a blow landed (squad-hit-reactions D2, D8): `worldPoint` on the skin over `bone`,
   * streaks along `worldSwing`, facing `worldNormal` (default: from the bone out to the point). Carried into bind pose
   * through the bone, so it rides the skin through any pose. A seventh replaces the oldest.
   */
  addWound(bone: JointName, worldPoint: THREE.Vector3, worldSwing: THREE.Vector3, kind: WoundKind, worldNormal?: THREE.Vector3): void {
    const index = this.boneIndex.get(bone);
    const mesh = this.meshes[0];
    const b = this.bones[bone];
    const inv = index === undefined ? undefined : mesh?.skeleton.boneInverses[index];
    if (!mesh || !b || !inv) return;
    b.updateWorldMatrix(true, false);
    const toBind = worldToBindMatrix(b.matrixWorld, inv, mesh.bindMatrix);
    const normal = worldNormal ? worldNormal.clone() : worldPoint.clone().sub(b.getWorldPosition(new THREE.Vector3()));
    const torso = bone === 'pelvis' || bone === 'spine' || bone === 'chest';
    const radius = kind === 'bite' ? 0.06 : torso ? 0.11 : 0.08;
    const centre = worldPoint.clone().applyMatrix4(toBind);
    normal.transformDirection(toBind);
    // Onto the model's own surface: the hit capsules sit inside or outside a bulky coat.
    const surfaces = this.meshes.map((m) => ({ position: m.geometry.getAttribute('position'), normal: m.geometry.getAttribute('normal') }));
    snapToSurface(centre, normal, surfaces, radius * 0.3);
    this.wounds.add({ kind, centre, swing: worldSwing.clone().transformDirection(toBind), normal, radius });
  }

  drenchBody(point: THREE.Vector3, towardSource: THREE.Vector3, strength: number): void {
    const mesh = this.meshes[0];
    const index = this.boneIndex.get('chest');
    if (!mesh || index === undefined) return;
    const bone = this.bones.chest;
    bone.updateWorldMatrix(true, false);
    const toBind = worldToBindMatrix(bone.matrixWorld, mesh.skeleton.boneInverses[index]!, mesh.bindMatrix);
    const height = point.clone().applyMatrix4(toBind).y;
    this.drench.add({ dir: towardSource.clone().transformDirection(toBind), height, spread: 0.65, strength });
    this.setWoundDark(this.ctx.gore.mode === 'reduced');
  }

  clearDrench(): void {
    this.drench.clear();
  }

  /** Heal every wound mark at once (load, restore, restart, title). */
  clearWounds(): void {
    this.wounds.clear();
    this.clearDrench();
  }

  /** Reduced gore draws wounds as dark scuffs. `update` keeps it in step with the gore system's mode. */
  setWoundDark(dark: boolean): void {
    this.wounds.setDark(dark);
  }

  /** Wound marks showing (strength above 0). */
  get woundCount(): number {
    return this.wounds.count;
  }

  /** Die where she stands, into `pose`: no random corpse pose and no long death twitch (the kill twitches her itself). */
  killDie(pose: string, blend = 0.5): void {
    this.state = 'dead';
    this.speed = 0;
    this.transformAnim = null;
    this.animator.endScream();
    this.animator.convulse = 0;
    this.animator.deathTwitch = 0;
    this.idlePose = pose;
    this.animator.setPose(pose, blend);
    this.charge = 0;
    if (this.kill) this.kill.target = 0;
  }

  /** The kill is over (or undone by a reload). */
  endKill(): void {
    this.kill = null;
    this.animator.clipTail = false;
    this.animator.endScream();
    this.animator.convulse = 0;
    this.animator.setLayer(null);
    this.animator.lookPace = 1;
    this.killTouches.clear();
    this.setKillSupport(null);
    this.setKillFeet(false);
  }

  /** Back to a living body after a checkpoint reload rebuilt the scene before the kill. */
  reviveAfterKill(pose: string): void {
    this.endKill();
    this.clearBulges();
    this.tearChest(0);
    this.state = 'alive';
    this.setPose(pose, 0.01);
  }

  /** Transfer the current skeletal pose across a scripted body replacement. */
  inheritPose(other: Humanoid): void {
    this.heading = other.heading;
    this.speed = other.speed;
    this.velocity.copy(other.velocity);
    this.backward = other.backward;
    this.animator.inheritPose(other.animator);
    this.group.quaternion.copy(other.group.quaternion);
    for (const part of Object.keys(this.bones) as JointName[]) {
      const bone = this.bones[part];
      const source = other.bones[part];
      if (!bone || !source) continue;
      bone.quaternion.copy(source.quaternion);
      if (!bone.parent || bone.parent === this.group) bone.position.copy(source.position);
    }
    this.group.updateMatrixWorld(true);
  }

  convulse(joint: JointName, strength: number) {
    this.animator.kick(joint, new THREE.Vector3(0.4, 0.3, -1).normalize(), strength);
  }

  /** A body lying still that gets up when disturbed (ADR-0007 play-dead). */
  playDead(pose = 'corpseProne'): void {
    this.state = 'playingDead';
    this.lyingPose = pose;
    this.rise = null;
    this.animator.setPose(pose, 0.01);
  }

  /** Imported-model surface materials on this body (for corpse blood overlays). */
  surfaceMaterials(): readonly THREE.MeshStandardMaterial[] {
    return Object.values(this.materials.surfaces);
  }

  /**
   * Dead, milky-white eyes (a spawn point's `whiteEyes`, enemy-encounters). A procedural body's eyes turn pale in its
   * shader; an imported model's own eyeball surfaces (`eyeball_l` and the like) lose their iris texture for a clouded
   * white, on this body's materials only. Returns false when the body has no eyes to change (an imported model with the
   * eyes painted into its face texture).
   */
  setWhiteEyes(on: boolean): boolean {
    this.materials.uniforms.uWhiteEyes.value = on ? 1 : 0;
    this.whiteEyesOn = on;
    if (!this.modelId) return true;
    let found = false;
    for (const [key, mat] of Object.entries(this.materials.surfaces)) {
      if (!isEyeSurface(key)) continue;
      found = true;
      const base = (this.eyeBase ??= new Map()).get(mat) ?? { map: mat.map, color: mat.color.clone(), roughness: mat.roughness };
      this.eyeBase.set(mat, base);
      mat.map = on ? null : base.map;
      if (on) mat.color.setRGB(...WHITE_EYE.color);
      else mat.color.copy(base.color);
      mat.roughness = on ? WHITE_EYE.roughness : base.roughness;
      mat.needsUpdate = true;
    }
    return found;
  }

  /** Whether `setWhiteEyes(true)` is in force. */
  private whiteEyesOn = false;

  /** Whether `mat` is one of this body's eyeball surfaces while its eyes are white or clouding (a blood coat must leave it clean). */
  isWhiteEye(mat: THREE.MeshStandardMaterial): boolean {
    if (this.whiteEyesOn && this.eyeBase?.has(mat)) return true;
    return this.clouding.some((c) => this.materials.surfaces[c.key] === mat);
  }

  /** Eyes clouding over, or clouded: how far each is, and how long it takes (s). */
  private clouding: Array<{ key: string; t: number; seconds: number }> = [];

  /**
   * One eye of an imported body turns from its own colour to the clouded white of the infected while she is watched (openspec
   * ep04-priya-head D6), over `seconds`, or at once with 0 (a scene skipped or restored). It changes a uniform, so nothing
   * compiles. False when the body has no such eye. A new body has its own eyes again.
   */
  cloudEye(side: Side, seconds = 0): boolean {
    const keys = Object.keys(this.materials.surfaces).filter((key) => isEyeSurface(key, side));
    for (const key of keys) {
      const now = this.clouding.find((c) => c.key === key);
      // Already on its way: it only finishes sooner.
      if (now) now.seconds = Math.min(now.seconds, seconds <= 0 ? 0 : now.t + seconds);
      else this.clouding.push({ key, t: 0, seconds });
    }
    this.updateClouding(0);
    return keys.length > 0;
  }

  private updateClouding(dt: number): void {
    for (const c of this.clouding) {
      c.t = Math.min(c.t + dt, c.seconds);
      this.materials.cloud[c.key]!.value = c.seconds <= 0 ? 1 : THREE.MathUtils.smoothstep(c.t, 0, c.seconds);
    }
  }

  /** The eyeball surfaces' own look before `setWhiteEyes`, to put back. */
  private eyeBase: Map<THREE.MeshStandardMaterial, { map: THREE.Texture | null; color: THREE.Color; roughness: number }> | null = null;

  /**
   * Get up from lying (or from a fall). `sequence` names a pose sequence to rise with instead, such as the R06 hunter's
   * kneeling landing (`blade_vent_land`, blade-creature-aggression design D6); without it nothing changes.
   */
  getUp(sequence?: string): void {
    if (this.state !== 'playingDead' || this.locomotion.mode !== 'walk') return;
    this.state = 'gettingUp';
    if (sequence === undefined && this.startCapturedRise()) return;
    // The authored rise: the blade creature's unfold (its pose map), and the fallback for a body without the clip (D8).
    this.animator.playSequence(sequence ?? 'getUp', () => {
      if (this.state === 'gettingUp') this.state = 'alive';
    });
  }

  /** The captured rise clip this body would play for how it lies, or null when it keeps the authored rise. */
  get riseClip(): string | null {
    // The blade creature unfolds with its own poses and the squad has its own get-up; only infected crew rise captured.
    if (this.spec.role !== 'enemy' || this.blade || this.animator.creature || this.animator.poseMap) return null;
    return RISE_CLIPS[this.lyingPose] ?? RISE_CLIP_DEFAULT;
  }

  /** How the body lies (or last lay) on the floor: the pose its last `playDead` took. */
  get lyingAs(): string {
    return this.lyingPose;
  }

  /** True while a captured rise plays (infected-floor-mocap D1). */
  get risingCaptured(): boolean {
    return this.rise !== null;
  }

  /**
   * Start the captured rise for how the body lies (infected-floor-mocap D1-D3): the clip blends in from the lying pose, plays
   * at a pace seeded from the body so a rise lasts `RISE_SECONDS`, with a few seeded jolts on the shoulders and neck over the
   * infected twitching. False (with one warning per clip) when the body keeps the authored rise.
   */
  private startCapturedRise(): boolean {
    const id = this.riseClip;
    if (!id) return false;
    if (!this.animator.mocapLibrary.has(id)) {
      if (!Humanoid.warnedRise.has(id)) {
        Humanoid.warnedRise.add(id);
        console.warn(`[humanoid] no "${id}" clip in the library: infected bodies get up with the authored poses`);
      }
      return false;
    }
    if (this.playKillClip(id, RISE_BLEND_IN) === null) return false;
    const rng = new Rng(`rise:${this.spec.seed}`);
    const dur = rng.range(RISE_SECONDS[0], RISE_SECONDS[1]);
    const jolts: Array<{ at: number; joint: JointName; dir: THREE.Vector3; strength: number }> = [];
    const n = rng.int(2, 4);
    for (let i = 0; i < n; i++) {
      const joint = rng.pick(['shoulder_L', 'shoulder_R', 'neck', 'neck'] as const);
      const dir = new THREE.Vector3(rng.range(-1, 1), rng.range(-0.3, 0.5), rng.range(-1, 1)).normalize();
      jolts.push({ at: dur * rng.range(0.12, 0.85), joint, dir, strength: rng.range(0.22, 0.45) });
    }
    jolts.sort((a, b) => a.at - b.at);
    this.rise = { t: 0, dur, jolts };
    return true;
  }

  /** Move a captured rise on; at its end the body stands where the clip left it and blends into its walk or idle. */
  private updateRise(dt: number): void {
    const r = this.rise;
    if (!r) return;
    // A lost leg, death or a script took the body out of the rise (each sets its own pose).
    if (this.state !== 'gettingUp' || !this.animator.clipPlaying) {
      this.rise = null;
      return;
    }
    r.t += dt;
    this.animator.clipPhase(r.t / r.dur);
    while (r.jolts.length && r.jolts[0]!.at <= r.t) {
      const j = r.jolts.shift()!;
      this.animator.scriptedKick(j.joint, j.dir, j.strength);
    }
    if (r.t < r.dur) return;
    this.rise = null;
    this.footEaseIn = true;
    const pose = this.spec.pose ?? 'shamble';
    // Stand where the clip ended: the origin moves under the hips, and the pose moves back by as much, so nothing jumps.
    const shift = tmpClipShift.copy(this.animator.settleClip(pose)).multiplyScalar(this.geo.scale.y).applyQuaternion(this.group.quaternion);
    this.group.position.add(shift);
    this.prevWorldPos.add(shift);
    this.state = 'alive';
    this.animator.setPose(pose, RISE_BLEND_OUT);
  }

  /**
   * Steer toward a world-space direction (xz) at walk speed for the current body state.
   * Stand-in mover until ADR-0007 owns navigation; pass null to stop.
   */
  move(desired: THREE.Vector3 | null, dt: number): void {
    this.steer(desired, dt);
    this.group.position.addScaledVector(this.velocity, dt);
  }

  /**
   * Turn and accelerate toward `desired` without moving; returns this frame's world velocity
   * for a caller that moves the body itself (the squad moves through the collision motor).
   */
  steer(desired: THREE.Vector3 | null, dt: number, opts: { maxSpeed?: number; turnRate?: number; accel?: number; face?: number } = {}): Readonly<THREE.Vector3> {
    const loc = this.locomotion;
    const slamming = this.slam?.busy === true;
    const canMove = this.state === 'alive' && !slamming;
    // A hit to a leg makes the body flinch and nearly stop for a moment (ADR-0019).
    const flinch = this.staggerTimer > 0 ? STAGGER_SPEED : 1;
    const heroMul = this.spec.hero ? HERO_SPEED : 1;
    const max = canMove ? (opts.maxSpeed ?? WALK_SPEED[this.spec.role] * this.speedScale * heroMul) * loc.speedMul * flinch : 0;
    // Winding up a slam: the hero stands its ground but keeps aiming at the target (ADR-0021).
    if (slamming && this.state === 'alive' && desired && this.slam?.phase === 'windup') {
      let diff = Math.atan2(-desired.x, -desired.z) - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const turn = SLAM.windupTurn * dt;
      this.heading += THREE.MathUtils.clamp(diff, -turn, turn);
    }
    let target = 0;
    const heading0 = this.heading;
    const heavy = loc.mode !== 'walk';
    const turnParams = loc.mode === 'crawl' ? CRAWL_TURN : DRAG_TURN;
    this.turnError = 0;
    // `face`: keep turning toward that heading while moving along `desired` (backing away from a target while facing it).
    const facing = opts.face !== undefined && !heavy;
    if (desired && canMove && desired.x * desired.x + desired.z * desired.z > 1e-6) {
      const want = facing ? opts.face! : Math.atan2(-desired.x, -desired.z);
      let diff = want - this.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (heavy) {
        // Crawlers and draggers pivot on the spot until they face the target, then move off (ADR-0020).
        const step = stepTurn(this.turn, diff, dt, turnParams);
        this.heading += step.dHeading;
        this.turnError = diff;
        target = max * step.speedFactor;
      } else {
        const rate = opts.turnRate ?? (this.spec.hero ? HERO_TURN : 2.2);
        this.heading += stepUprightTurn(this.uprightTurn, diff, rate, dt);
        this.turn.vel = 0;
        this.turn.inPlace = false;
        target = facing ? max : max * THREE.MathUtils.clamp(Math.cos(diff), 0, 1);
      }
    } else if (heavy) {
      this.heading += settleTurn(this.turn, dt, turnParams);
    } else {
      this.heading += settleUprightTurn(this.uprightTurn, dt);
      this.turn.vel = 0;
      this.turn.inPlace = false;
    }
    // Pivoting crawlers swing round their planted hands, not their hips: keep a point ahead of the body fixed.
    if (heavy && this.turn.inPlace) {
      const reach = loc.mode === 'crawl' ? PIVOT_REACH_CRAWL : PIVOT_REACH_DRAG;
      this.group.position.x += reach * (Math.sin(this.heading) - Math.sin(heading0));
      this.group.position.z += reach * (Math.cos(this.heading) - Math.cos(heading0));
    }
    // A pivoting body stops at once instead of coasting forward.
    this.speed += (target - this.speed) * Math.min(1, dt * (this.turn.inPlace ? 9 : (opts.accel ?? 4)));
    if (this.speed < 1e-3) this.speed = 0;
    if (facing && desired && desired.x * desired.x + desired.z * desired.z > 1e-6) {
      this.velocity.set(desired.x, 0, desired.z).normalize().multiplyScalar(this.speed);
      this.backward = this.velocity.x * -Math.sin(this.heading) + this.velocity.z * -Math.cos(this.heading) < -0.3 * this.speed;
    } else {
      this.velocity.set(-Math.sin(this.heading), 0, -Math.cos(this.heading)).multiplyScalar(this.speed);
      this.backward = false;
    }
    this.group.rotation.y = this.heading;
    return this.velocity;
  }

  /**
   * Turn to a heading as part of continuous motion (a kill route turning her a little each frame, voss-death-scene D3):
   * unlike `setHeading`, planted feet, contacts and footsteps carry on.
   */
  turnHeading(h: number): void {
    this.heading = h;
    this.uprightTurn.vel = 0;
    this.uprightTurn.error = 0;
    this.group.rotation.y = h;
  }

  /** Face a heading instantly (spawns and teleports). */
  setHeading(h: number): void {
    this.heading = h;
    this.speed = 0;
    this.velocity.set(0, 0, 0);
    this.uprightTurn.vel = 0;
    this.uprightTurn.error = 0;
    this.prevWorldPos.copy(this.group.position);
    this.prevWorldVel.set(0, 0, 0);
    this.smoothAccelX = 0;
    this.smoothAccelZ = 0;
    this.footIk.reset();
    this.limbContact.reset();
    this.handPhysics.reset();
    this.pistolSupport?.reset();
    this.resetFootsteps();
    this.group.rotation.y = h;
  }

  /** Feed an external separation push (world XZ metres) so the torso reacts with a subtle counter-lean. */
  nudgeImpulse(dx: number, dz: number, dt = 1 / 60): void {
    if (this.state !== 'alive' || dt <= 0) return;
    const vx = dx / dt;
    const vz = dz / dt;
    const s = Math.sin(this.heading);
    const c = Math.cos(this.heading);
    // Character right = (+cos, -sin), forward = (-sin, -cos).
    const localX = vx * c - vz * s;
    const localZ = -vx * s - vz * c;
    this.animator.nudgeImpulse(localX, localZ);
  }

  /** World-space foot-locking weight (0..1) for diagnostics and unit tests. */
  footLockWeight(side: Side): number {
    return this.footIk.lockWeight(side);
  }

  /** Whether this body carries preserved individual finger bones. */
  get hasFingerRig(): boolean {
    return this.handPhysics.hasFingerRig;
  }

  /** Whether this body carries preserved forearm twist bones. */
  get hasForeArmTwists(): boolean {
    return this.handPhysics.hasForeArmTwists;
  }

  /** Diagnostic getter for unit tests: current MCP curl (0..1+) of one finger. */
  fingerCurl(side: Side, finger: FingerName): number {
    return this.handPhysics.fingerCurl(side, finger);
  }

  /** Diagnostic getter for unit tests: current phalanx curls [mcp, pip, dip] of one finger. */
  fingerPhalanxCurls(side: Side, finger: FingerName): [number, number, number] {
    return this.handPhysics.fingerPhalanxCurls(side, finger);
  }

  /** Diagnostic getter for unit tests: magnitude of the inertial wrist spring offset (rad). */
  wristSpringMagnitude(side: Side): number {
    return this.handPhysics.wristSpringMagnitude(side);
  }

  /** Diagnostic getter for unit tests: latest extracted forearm pronation/supination twist (rad). */
  foreArmTwist(side: Side): number {
    return this.handPhysics.foreArmTwist(side);
  }

  /** Diagnostic getter for unit tests: smoothed hand contact weight (0..1) from LimbContactSolver. */
  handContactWeight(side: Side): number {
    return this.limbContact.contactOf(side).weight;
  }

  /** Diagnostic getter for unit tests: active hand contact kind ('none' | 'body' | 'world'). */
  handContactKind(side: Side): ContactKind {
    return this.limbContact.contactOf(side).kind;
  }

  // ---------------------------------------------------------------- hits

  private readonly rayTmpA = new THREE.Vector3();
  private readonly rayTmpB = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly scaleTmp = new THREE.Vector3();

  /** Nearest hit capsule along a normalised world ray, or null (ADR-0006 hitboxes). */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = Infinity): BodyHit | null {
    // Broad phase: a sphere around the pelvis big enough for any pose.
    this.bones.pelvis.getWorldPosition(this.center);
    const reach = 1.5 * this.geo.scale.y;
    const oc = this.rayTmpA.subVectors(origin, this.center);
    const b = oc.dot(dir);
    const c = oc.lengthSq() - reach * reach;
    if (c > 0 && (b > 0 || b * b - c < 0)) return null;

    let best: BodyHit | null = null;
    for (const cap of this.capsules) {
      if (this.damage.isSevered(cap.region) || this.detached.has(cap.joint)) continue;
      const m = cap.bone.matrixWorld;
      const a = this.rayTmpA.copy(cap.a).applyMatrix4(m);
      const bb = this.rayTmpB.copy(cap.b).applyMatrix4(m);
      this.scaleTmp.setFromMatrixColumn(m, 0);
      const r = cap.r * this.scaleTmp.length();
      const t = rayCapsule(origin, dir, a, bb, r);
      if (t >= 0 && t <= maxDist && (!best || t < best.distance)) {
        best = { humanoid: this, joint: cap.joint, region: cap.region, distance: t, point: origin.clone().addScaledVector(dir, t) };
      }
    }
    return best;
  }

  /**
   * A player stomp (physical-interaction "Corpses can be stomped"). A living body takes an ordinary hit; a corpse's
   * limb loses HP and comes off as debris once it reaches its sever threshold. `dir` is the way the part is thrown.
   */
  stompHit(hit: BodyHit, amount: number, dir: THREE.Vector3): HitResult {
    if (this.alive) return this.applyHit(hit, amount, dir);
    const result = this.damage.applyToCorpse(hit.region, amount);
    this.ctx.gore.burst(hit.point, dir.clone().multiplyScalar(0.4).add(new THREE.Vector3(0, 0.6, 0)), 26);
    if (result.severed) this.sever(result.severed, dir, result.severed === 'head' ? 1.15 : 0.75);
    return result;
  }

  /** Next simulation time (s) at which a non-sever bullet hit may emit an impact blood mist cloud on this body. */
  private nextImpactMistAt = -1;

  /**
   * Cosmetic bullet impact (no damage, no severing, no death): spurts blood at the struck point and plays a
   * directional flinch. Pass `lockArms: true` for scripted creatures whose arms are anchored (e.g. prying a door).
   */
  applyCosmeticHit(hit: BodyHit, amount: number, dir: THREE.Vector3, opts: { lockArms?: boolean; shotIntensity?: number } = {}): void {
    const effIntensity =
      opts.shotIntensity ??
      computeShotIntensity({ totalDamage: amount, totalCore: amount, pellets: 1, minDistance: hit.distance ?? 4 });
    this.emitShotGore(hit, amount, amount, dir, effIntensity, false, false);

    const invQ = this.group.quaternion.clone().invert();
    const localDir = dir.clone().applyQuaternion(invQ);
    const localHitPos = hit.point.clone().sub(this.group.position).applyQuaternion(invQ);
    const sideBias = hit.joint.endsWith('_L')
      ? -1
      : hit.joint.endsWith('_R')
        ? 1
        : THREE.MathUtils.clamp(localHitPos.x / 0.16, -1, 1);
    const hitKick = Math.min(1.25, 0.55 + (amount / 18) * 0.42);
    this.animator.kick(hit.joint, localDir, hitKick, sideBias, !!opts.lockArms);
  }

  /**
   * An enemy blow on a body that does not take weapon damage here (a squadmate; squad-hit-reactions D3): the cosmetic hit's
   * jolt and bone-anchored spurt, with a claw's or bite's blood: fewer drops than a bullet (12-20 by `amount`), no chunks.
   * `dir` is the blow's travel (attacker to body). `drip` (a grab or latch holding on) bleeds a little without a jolt.
   * Reduced gore halves and darkens the drops in the gore system itself.
   */
  applyBlow(hit: BodyHit, amount: number, dir: THREE.Vector3, opts: { drip?: boolean } = {}): void {
    const gore = this.ctx.gore;
    const out = tmpBlow.a.copy(dir).multiplyScalar(0.9).add(tmpBlow.up);
    if (opts.drip) {
      gore.burst(hit.point, out, 4, undefined, undefined, 0.6, 0.45);
      return;
    }
    const drops = Math.round(THREE.MathUtils.clamp(12 + amount * 0.4, 12, 20));
    gore.burst(hit.point, out, drops, undefined, undefined, 0.75, 0.9);
    const struckBone = this.bones[hit.joint];
    if (struckBone) {
      struckBone.updateWorldMatrix(true, false);
      const invBone = tmpBlow.m.copy(struckBone.matrixWorld).invert();
      const localPt = tmpBlow.b.copy(hit.point).applyMatrix4(invBone);
      const localSpurt = tmpBlow.c.copy(out).transformDirection(invBone);
      gore.woundSpurt?.(struckBone, localPt, localSpurt, 0.16);
    }
    const invQ = tmpBlow.q.copy(this.group.quaternion).invert();
    const localDir = tmpBlow.d.copy(dir).applyQuaternion(invQ);
    const localHitPos = tmpBlow.e.copy(hit.point).sub(this.group.position).applyQuaternion(invQ);
    const sideBias = hit.joint.endsWith('_L') ? -1 : hit.joint.endsWith('_R') ? 1 : THREE.MathUtils.clamp(localHitPos.x / 0.16, -1, 1);
    this.animator.kick(hit.joint, localDir, Math.min(1.2, 0.6 + (amount / 18) * 0.45), sideBias);
  }

  /**
   * A jolt through `joint` along world direction `dir` (`strength` radians), with no blood: a squadmate's leg tugged by a
   * latcher, or his body lurching as it takes hold (squad-hit-reactions D13). The feet stay where they are.
   */
  jolt(joint: JointName, dir: THREE.Vector3, strength: number): void {
    const invQ = tmpBlow.q.copy(this.group.quaternion).invert();
    this.animator.kick(joint, tmpBlow.d.copy(dir).applyQuaternion(invQ), strength, 0);
  }

  /** Emit intensity-scaled entry/exit blood bursts, meat chunks, arterial wound spurt, and heavy-hit blood mist (design D1). */
  private emitShotGore(
    hit: BodyHit,
    amount: number,
    coreAmount: number,
    dir: THREE.Vector3,
    intensity: number,
    weak: boolean,
    killedByTorso: boolean,
  ): void {
    const gore = this.ctx.gore;
    const pelletPower = THREE.MathUtils.clamp((amount + coreAmount * 0.35) / 24, 0.22, 1.9);
    const entryCount = Math.max(10, Math.round((16 + 26 * pelletPower) * (0.65 + 0.55 * intensity)));
    const exitCount = Math.max(5, Math.round((7 + 15 * pelletPower) * (0.65 + 0.6 * intensity)));
    const entrySpeed = 0.88 + 0.78 * intensity;
    const exitSpeed = 0.78 + 0.72 * intensity;
    const spread = 0.72 + 0.32 * Math.min(1.2, intensity);

    const entryDir = dir.clone().multiplyScalar(-1.15).add(new THREE.Vector3(0, 0.45, 0));
    gore.burst(hit.point, entryDir, entryCount, undefined, undefined, spread, entrySpeed);
    gore.burst(hit.point, dir.clone().multiplyScalar(0.85).add(new THREE.Vector3(0, 0.35, 0)), exitCount, undefined, undefined, spread * 1.15, exitSpeed);

    const chunkCount =
      intensity < 0.28 ? (this.rng.chance(0.35) ? 1 : 0)
      : Math.max(1, Math.round(1 + 2.4 * pelletPower * intensity));
    if (chunkCount > 0) {
      gore.chunks(hit.point, dir.clone().multiplyScalar(-0.35), chunkCount, undefined, 0.85 + 0.5 * intensity);
    }

    const struckBone = this.bones[hit.joint];
    if (struckBone) {
      struckBone.updateWorldMatrix(true, false);
      const invBone = struckBone.matrixWorld.clone().invert();
      const localPt = hit.point.clone().applyMatrix4(invBone);
      const localSpurt = entryDir.clone().transformDirection(invBone);
      gore.woundSpurt?.(struckBone, localPt, localSpurt, 0.16 + 0.22 * intensity, undefined, {
        rate: Math.round(115 + 190 * intensity),
        speed: 2.3 + 1.9 * intensity,
      });
    }

    if (intensity >= 0.65 && this.time >= this.nextImpactMistAt) {
      this.nextImpactMistAt = this.time + 0.06;
      gore.mist?.(hit.point, 0.42 + 0.3 * Math.min(1.4, intensity), dir);
    }
    if (weak) gore.burst(hit.point, dir.clone().multiplyScalar(-0.9).add(new THREE.Vector3(0, 0.2, 0)), Math.round(32 + 24 * intensity), undefined, undefined, 0.95, entrySpeed);
    if (killedByTorso) {
      gore.burst(hit.point, dir.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.8, 0)), Math.round(75 + 45 * intensity), undefined, undefined, 1.1, exitSpeed);
      gore.chunks(hit.point, dir.clone().multiplyScalar(0.6), Math.round(7 + 5 * intensity), undefined, 1 + 0.35 * intensity);
    }
  }

  /** Apply weapon damage at a hit (ADR-0005 calls this). `dir` is the shot direction. */
  applyHit(hit: BodyHit, amount: number, dir: THREE.Vector3, coreDamage?: number, shotIntensity?: number, sprayRoom = true): HitResult {
    const wasWalking = this.locomotion.mode === 'walk';
    const weak = this.isWeakSpot(hit);
    const result = this.damage.apply(hit.region, amount, weak, coreDamage);
    const effIntensity =
      shotIntensity !== undefined
        ? Math.max(
            shotIntensity,
            result.severed === 'head' ? 1.1 : result.severed ? 0.85 : result.killed ? shotIntensity + 0.2 : shotIntensity,
          )
        : computeShotIntensity({
            totalDamage: amount,
            totalCore: coreDamage ?? amount,
            pellets: 1,
            minDistance: hit.distance ?? 4,
            weakSpot: weak,
            killed: result.killed,
            severed: result.severed,
          });
    this.emitShotGore(hit, amount, coreDamage ?? amount, dir, Math.min(1.5, effIntensity), weak, result.killedBy === 'torso');

    const invQ = this.group.quaternion.clone().invert();
    const localDir = dir.clone().applyQuaternion(invQ);
    const localHitPos = hit.point.clone().sub(this.group.position).applyQuaternion(invQ);
    const sideBias = hit.joint.endsWith('_L')
      ? -1
      : hit.joint.endsWith('_R')
        ? 1
        : THREE.MathUtils.clamp(localHitPos.x / 0.16, -1, 1);
    const hitKick = Math.min(1.35, 0.55 + (amount / 18) * 0.45);
    this.animator.kick(hit.joint, localDir, hitKick, sideBias);
    this.animator.nudgeImpulse(localDir.x * 1.4, localDir.z * 1.8);
    if (hit.joint.endsWith('_L') || hit.joint.endsWith('_R')) {
      const side: Side = hit.joint.endsWith('_L') ? 'L' : 'R';
      this.handPhysics.impulseWrist(side, -localDir.z * hitKick * 8, 0, localDir.x * hitKick * 6);
    } else {
      this.handPhysics.impulseWrist('L', -localDir.z * hitKick * 4, 0, localDir.x * hitKick * 3);
      this.handPhysics.impulseWrist('R', -localDir.z * hitKick * 4, 0, localDir.x * hitKick * 3);
    }
    // Stagger (ADR-0019, ADR-0021): crowd bodies on every leg hit; tough bodies only when enough damage lands
    // close together, or on any weak-spot hit, which also cancels a slam.
    if (result.applied > 0 && !result.severed && this.state === 'alive') {
      const poise = this.damage.profile.poise;
      this.poiseDamage += result.applied;
      this.poiseTimer = POISE_WINDOW;
      if (weak) {
        this.staggerTimer = STAGGER_TIME * 2;
        this.animator.kick('spine', localDir, 0.9);
        this.slam?.cancel();
      } else if (poise === 0 ? isLegRegion(hit.region) : this.poiseDamage >= poise) {
        this.staggerTimer = STAGGER_TIME;
        this.poiseDamage = 0;
      }
    }
    if (result.applied > 0) this.huntFlinch();

    if (result.severed) this.sever(result.severed, dir, Math.min(1.5, effIntensity), sprayRoom);
    if (this.state === 'playingDead') this.getUp();

    if (result.severed || result.killed) this.slam?.cancel();
    if (result.killed) {
      this.die(result.killedBy === 'limbs' && !wasWalking);
    } else if (wasWalking && this.locomotion.mode !== 'walk' && (this.state === 'alive' || this.state === 'gettingUp')) {
      // Lost a leg: fall, then crawl/drag.
      this.state = 'falling';
      this.stateTimer = 0.75;
      this.animator.setPose(this.locomotion.mode === 'crawl' ? 'crawl' : 'dragging', 0.65);
    }
    return result;
  }

  // ---------------------------------------------------------------- per frame

  /**
   * Ask a hero to slam a target (world position). Starts only in range, roughly facing it, off cooldown
   * and walking (ADR-0021). Returns whether it started.
   */
  tryAttack(target: THREE.Vector3): boolean {
    if (!this.slam || this.state !== 'alive' || this.locomotion.mode !== 'walk' || this.staggerTimer > 0) return false;
    const dx = target.x - this.group.position.x;
    const dz = target.z - this.group.position.z;
    let diff = Math.atan2(-dx, -dz) - this.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    return this.slam.start(Math.hypot(dx, dz), diff);
  }

  /** Inside a hit flinch (ADR-0019) or an AI stagger: the AI starts no new attack (ADR-0007). */
  get staggered(): boolean {
    return this.staggerTimer > 0;
  }

  /** Flinch for at least `seconds` (shove, shotgun blast, lost limb: ADR-0007). Cancels a hero's windup. */
  stagger(seconds: number): void {
    if (this.state !== 'alive') return;
    this.staggerTimer = Math.max(this.staggerTimer, seconds);
    if (this.slam?.phase === 'windup') this.slam.cancel();
  }

  /** Damage without a ray hit (shove, scripts, debug kill): no gore burst, but death still applies. Use torso or head. */
  hurt(region: Region, amount: number): HitResult {
    const wasWalking = this.locomotion.mode === 'walk';
    const result = this.damage.apply(region, amount);
    if (result.killed) this.die(result.killedBy === 'limbs' && !wasWalking);
    return result;
  }

  /**
   * Scripted cut (a closing door shears an arm off): lose `region` and everything below it, with the
   * severed piece thrown along `dir` (world) and blood at the cut. Kills only by the usual limb rule.
   */
  cut(region: SeverableRegion, dir: THREE.Vector3): HitResult {
    const wasWalking = this.locomotion.mode === 'walk';
    const result = this.damage.apply(region, 1e6);
    if (!result.severed) return result;
    this.group.updateMatrixWorld(true);
    const at = this.bones[SEVER_JOINT[region]].getWorldPosition(new THREE.Vector3());
    this.ctx.gore.burst(at, dir.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.3, 0)), 60);
    // Scripted door chops use low limb launch intensity (~2.5 m/s), while a head cut still bursts.
    this.sever(result.severed, dir, region === 'head' ? 1.15 : 0.25);
    this.slam?.cancel();
    if (result.killed) this.die(result.killedBy === 'limbs' && !wasWalking);
    return result;
  }

  /** Whether this body supports a named creature performance (`scream`, design D8). */
  hasPerformance(name: string): boolean {
    return this.animator.hasPerformance(name);
  }

  /** True while a creature performance (`scream`) is running. */
  get performancePlaying(): boolean {
    return this.animator.performancePlaying;
  }

  /** Play a named creature performance (design D8). Warns once and returns false on a body without it. */
  playPerformance(name: string, opts: { hold?: number; onDone?: () => void } = {}): boolean {
    return this.animator.playPerformance(name, opts);
  }

  /** End any active creature performance cleanly (skip, move or death). */
  stopPerformance(): void {
    this.animator.stopPerformance();
  }

  /**
   * World point along a creature's blade on `side`: `fraction = 0` is the hand joint (blade root), `1` is the blade tip
   * (rig-necromorph design D9). Bodies without blades return the hand joint's world position.
   */
  bladePoint(side: Side, fraction: number, out = new THREE.Vector3()): THREE.Vector3 {
    const hand = this.bones[`hand_${side}`];
    const tip = this.modelId ? this.ctx.bodyModels?.get(this.modelId)?.bladeTips?.[side] : undefined;
    this.group.updateMatrixWorld(true);
    if (!tip || fraction <= 0) return hand.getWorldPosition(out);
    const f = THREE.MathUtils.clamp(fraction, 0, 1);
    return hand.localToWorld(out.set(tip[0] * f, tip[1] * f, tip[2] * f));
  }

  /** Swipe animation for a crowd attack (ADR-0007): the arm on `side` lashes forward and the chest follows. */
  strike(side: Side, strength = 0.8): void {
    if (side === 'L' && this.bladeArm) {
      this.bladeArm.slash();
      return;
    }
    this.animator.creature?.triggerSlash(side);
    this.strikeDir.set(0, 0.2, -1);
    // An authored attack gesture, not a hit reaction: the scripted jolt it was tuned on.
    this.animator.scriptedKick(`foreArm_${side}`, this.strikeDir, strength);
    this.animator.scriptedKick(`upperArm_${side}`, this.strikeDir, strength * 0.8);
    this.animator.scriptedKick('chest', this.strikeDir, strength * 0.4);
    this.handPhysics.impulseWrist(side, strength * 7.5, (side === 'R' ? 1 : -1) * strength * 3, 0);
  }
  private readonly strikeDir = new THREE.Vector3();

  /** World point where a slam landed this frame (y = 0), once; null otherwise. Callers apply `slamFalloff`. */
  consumeSlamImpact(): THREE.Vector3 | null {
    const p = this.slamImpact;
    this.slamImpact = null;
    return p;
  }

  /**
   * The R06 hunter's motion style (blade-creature-aggression design D5), or null. Only a blade creature body has a motion
   * layer to take it; on every other body this does nothing.
   */
  setHuntStyle(style: BladeHuntStyle | null): void {
    if (this.animator.creature) this.animator.creature.style = style;
  }

  /** The hunting style this body moves with, or null (always null on a body that was never given one). */
  get huntStyle(): BladeHuntStyle | null {
    return this.animator.creature?.style ?? null;
  }

  /** A hit under the hunting style: it goes wilder for a while and its belly arms jolt (blade-creature-aggression D5; no effect without the style). */
  huntFlinch(): void {
    const creature = this.animator.creature;
    if (!creature?.style) return;
    creature.onHit();
    this.blade?.bump(0.9);
  }

  /** A hitch step under the hunting style: the trunk jolts (no effect without the style). */
  huntHitch(): void {
    this.animator.creature?.hitch();
  }

  /** A heavy foot came down this frame (hero stomp: the caller can shake the camera). */
  get footfall(): boolean {
    return this.animator.footfall;
  }

  /** Is a torso hit on the hero's belly wound? The hit point is tested in spine space against the painted wound (heroSculpt). */
  private isWeakSpot(hit: BodyHit): boolean {
    // Any torso capsule counts: in the hunch the chest capsule covers the belly from the front.
    if (!this.spec.hero || hit.region !== 'torso') return false;
    const local = this.bones.spine.worldToLocal(this.rayTmpA.copy(hit.point));
    if (local.z > -0.02) return false;
    const x = (local.x - BELLY_WOUND.x) / (BELLY_WOUND.rx * WEAK_SPOT_SLACK);
    const y = (local.y - BELLY_WOUND.y) / (BELLY_WOUND.ry * WEAK_SPOT_SLACK);
    return x * x + y * y <= 1;
  }

  /** 0..1 lunge (AI lurch bursts and attacks, ADR-0007): lean in, arms out, jaw wide. */
  charge = 0;
  /**
   * An upright enemy runs on the captured human walk-to-jog cycle instead of the shamble (an opening charge,
   * enemy-encounters): its stride, contacts and footsteps match the speed; the infected twitches still layer on.
   */
  run = false;
  /** Which arm is winding up for a swipe (AI windup phase), or null. */
  windupSide: Side | null = null;
  /** True while holding a grab on the player (keeps blades clear of the camera). */
  grabbing = false;
  /**
   * A crawler's or dragger's hand reaching for or holding a leg (squad-hit-reactions D13): the hand on `side` is solved onto
   * `at` (world, set every step by the AI) at weight `w` (0..1, the reach). Null lets go: the hand eases back to the crawl
   * over LATCH_RELEASE s. That hand plants on the deck no more while it reaches.
   */
  latchReach: { side: Side; at: THREE.Vector3; w: number } | null = null;
  /** The latch hand's eased weight, side and last target (world), kept through the release. */
  private latchW = 0;
  private latchSide: Side = 'R';
  private readonly latchAt = new THREE.Vector3();
  private readonly latchTmp = { pole: new THREE.Vector3(), want: new THREE.Vector3(), sh: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion() };
  private static readonly LATCH_RELEASE = 0.25;

  /** The latch reach, after the crawl's own hand plants (D13). */
  private updateLatchReach(dt: number): void {
    const r = this.latchReach;
    if (r) {
      this.latchSide = r.side;
      this.latchAt.copy(r.at);
    }
    const want = r ? THREE.MathUtils.clamp(r.w, 0, 1) : 0;
    // Reaching follows the AI's own ramp; letting go eases out over the release.
    this.latchW = want >= this.latchW ? want : Math.max(want, this.latchW - dt / Humanoid.LATCH_RELEASE);
    if (this.latchW <= 0 || this.state !== 'alive' || !this.limbAttached(this.latchSide, true)) {
      if (!r) this.latchW = 0;
      return;
    }
    const s = this.latchSide;
    const upper = this.bones[`upperArm_${s}`];
    const fore = this.bones[`foreArm_${s}`];
    const hand = this.bones[`hand_${s}`];
    this.group.updateMatrixWorld(true);
    const t = this.latchTmp;
    fore.getWorldPosition(t.pole);
    // Lift the elbow a little off the deck, so the arm reaches over rather than through the floor.
    t.pole.y += 0.12 * this.geo.scale.y;
    hand.getWorldPosition(t.want).lerp(this.latchAt, this.latchW);
    // Past the arm's length the shoulder girdle reaches too: the clavicle swings the shoulder up to ~8 cm toward the hold.
    const clav = this.bones[`shoulder_${s}`];
    upper.getWorldPosition(t.sh);
    const arm = upper.getWorldPosition(t.a).distanceTo(fore.getWorldPosition(t.b)) + t.b.distanceTo(hand.getWorldPosition(t.c));
    const short = t.sh.distanceTo(t.want) - arm * 0.96;
    if (short > 0 && clav) {
      clav.getWorldPosition(t.a);
      const lever = t.a.distanceTo(t.sh);
      if (lever > 1e-3) {
        const from = t.b.subVectors(t.sh, t.a).normalize();
        const to = t.c.subVectors(t.want, t.a).normalize();
        const full = from.angleTo(to);
        const angle = Math.min(full, Math.min(short, 0.08 * this.geo.scale.y) / lever, 0.6) * this.latchW;
        if (full > 1e-4 && angle > 1e-4) {
          const axis = t.a.crossVectors(from, to).normalize();
          const q = t.q.setFromAxisAngle(axis, angle);
          // World rotation onto the clavicle's local frame.
          clav.parent!.getWorldQuaternion(t.pq);
          clav.quaternion.premultiply(t.pq.clone().invert().multiply(q).multiply(t.pq));
          clav.updateMatrixWorld(true);
        }
      }
    }
    fore.getWorldPosition(t.pole);
    t.pole.y += 0.12 * this.geo.scale.y;
    solveTwoBone(upper, fore, hand, t.want, t.pole);
    hand.updateMatrixWorld(true);
  }

  /** Height (m above the feet) standing water has wetted this body to; dries slowly (standing-water spec). */
  private wetHeight = 0;

  private readonly lastWadePos = new THREE.Vector3(NaN, 0, 0);

  private updateWetness(dt: number): void {
    const depth = this.ctx.waterDepth;
    if (!depth && this.wetHeight === 0) return;
    const p = this.group.position;
    const d = depth ? depth(p.x, p.y, p.z) : 0;
    if (this.ctx.onWade && (d > 0 || this.wetHeight > 0) && dt > 0) {
      const speed = Number.isNaN(this.lastWadePos.x) ? 0 : Math.hypot(p.x - this.lastWadePos.x, p.z - this.lastWadePos.z) / dt;
      this.ctx.onWade(this.spec.seed, p.x, p.y, p.z, this.state === 'dead' ? 0 : speed, dt);
    }
    this.lastWadePos.copy(p);
    this.wetHeight = stepWetHeight(this.wetHeight, d, dt);
    this.materials.uniforms.uWetLine.value = wetLine(p.y, this.wetHeight, DRY);
  }

  update(dt: number, cameraPosition: THREE.Vector3 | null = null): void {
    this.time += dt;
    // Wounds dry and fade on game time; a frozen game does not update bodies, so pause holds them.
    this.drench.update(dt);
    this.wounds.update(dt);
    this.wounds.setDark(this.ctx.gore?.mode === 'reduced');
    if (this.heldFor !== `${this.idlePose}|${this.state}|${String(this.heldOverride)}`) this.syncHeld();
    else if (this.heldNow !== this.heldTarget) this.showHeld(heldDuringBlend(this.heldFrom, this.heldTarget, this.animator.blendProgress));
    this.updateTimers(dt);
    this.updateRise(dt);
    if (this.slam) {
      if (this.state !== 'alive' || this.locomotion.mode !== 'walk') this.slam.cancel();
      if (this.slam.update(dt)) {
        this.group.updateMatrixWorld();
        const f = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
        this.slamImpact = this.group.position.clone().addScaledVector(f, SLAM.reach * this.geo.scale.y * 0.9);
        this.slamImpact.y = 0;
        this.animator.scriptedKick('chest', new THREE.Vector3(0, 0, -1), 0.5);
        this.ctx.gore.burst(this.slamImpact.clone().setY(0.1), new THREE.Vector3(0, 1.2, 0), 26);
      }
    }
    this.updateSceneMotion(dt);
    this.updateWetness(dt);
    if (this.clouding.length > 0) this.updateClouding(dt);
    this.updateInfection(dt);
    this.updateKinematics(dt);
    this.chooseAnimation();
    const moving = this.state === 'alive' || this.state === 'falling' || this.state === 'gettingUp';
    const lying = Humanoid.LYING_POSE.test(this.idlePose) || this.carried !== null;
    this.animator.setWound(this.locomotion.limpSide, this.locomotion.limp);
    this.animator.infect = this.infectionLevel / 3;
    // A calm kill's body takes its crooked posture from `infect` alone, so nothing switches over at stage 1.
    this.animator.calm = this.kill?.calm === true;
    this.animator.twitchy = moving && !this.animator.calm && (this.spec.role === 'enemy' || this.infectionLevel >= 1);
    this.animator.idleLife = this.state === 'alive' && this.spec.role === 'npc' && !this.locomotion.blind && !lying && !this.kill && !this.blade ? 1 : 0;
    const uprightAlive = this.state === 'alive' && this.locomotion.mode === 'walk' && !lying && this.spec.role !== 'corpse';
    // An infected crawler plays the captured crawl, its lost leg trailing (infected-floor-mocap D4).
    const crawlCaptured = this.state === 'alive' && this.locomotion.mode === 'crawl' && this.spec.role === 'enemy' && !this.carried && !this.animator.creature;
    const lost = crawlCaptured ? this.damage.limbsLost() : null;
    this.animator.lostLeg = lost?.has('leg_L') ? 'L' : lost?.has('leg_R') ? 'R' : null;
    // The blade creature never plays captured human motion (rig-necromorph).
    this.animator.useMocap = (uprightAlive || crawlCaptured) && !this.blade && !(this.spec.role === 'npc' && this.locomotion.blind) && this.slam?.busy !== true && !this.kill;
    this.animator.charge = this.state === 'alive' && this.locomotion.mode === 'walk' ? Math.max(this.charge, this.speedScale > 1.2 ? 1 : 0) : 0;
    this.animator.bladeWindupSide = this.state === 'alive' && this.locomotion.mode === 'walk' ? this.windupSide : null;
    this.animator.bladeGrabbing = this.state === 'alive' && this.grabbing;
    this.updateBloodTrail(dt);
    // Both palms rest on the bowed head. Turning to watch a passerby or
    // pushing the wrists clear of the torso breaks that contact.
    if (this.lookTarget && this.state === 'alive' && !this.locomotion.blind) {
      this.group.updateMatrixWorld();
      this.animator.lookLocal = this.group.worldToLocal(this.rayTmpA.copy(this.lookTarget)).divideScalar(this.geo.scale.y);
    } else {
      this.animator.lookLocal = null;
    }
    if (this.blade) {
      // The creature's gait keeps its planted feet where they landed from how the body actually moved (design D6a).
      const m = this.animator.moved;
      const dx = this.group.position.x - this.bladeLast.x;
      const dz = this.group.position.z - this.bladeLast.y;
      const c = Math.cos(this.heading);
      const s = Math.sin(this.heading);
      // World to body frame (the body faces -Z and turns by heading about +Y).
      m.x = dx * c - dz * s;
      m.z = dx * s + dz * c;
      m.yaw = Math.atan2(Math.sin(this.heading - this.bladeLast.z), Math.cos(this.heading - this.bladeLast.z));
      if (!(Math.hypot(dx, dz) < 1)) m.x = m.z = m.yaw = 0; // placed (or the first frame), not moved
      this.bladeLast.set(this.group.position.x, this.group.position.z, this.heading);
    }
    this.animator.update(dt);
    this.bladeArm?.apply(dt, { heading: this.heading, speed: this.speed, footfall: this.animator.footfall, up: uprightAlive });
    const cameraDist = cameraPosition ? this.group.position.distanceTo(cameraPosition) : null;
    if (cameraDist !== null) {
      this.near = cameraDist < LOD_DISTANCE;
      const casts = cameraDist < characterShadowDistance;
      if (casts !== this.castsShadow) {
        this.castsShadow = casts;
        for (const m of this.meshes) m.castShadow = casts;
      }
    }
    this.applyBoneScales();
    this.updateTendrils();
    this.updateCloth(dt);
    this.updateSegments();
    // Each heavy footfall jolts the belly arms (rig-necromorph design D6b).
    if (this.blade && this.animator.footfall) this.blade.bump(0.3 + 0.12 * Math.min(4, this.speed));
    if (this.blade) {
      const slamActive = this.slam?.phase === 'windup' || this.slam?.phase === 'strike';
      const motionJaw = Math.max(this.animator.bladeMotionJaw, this.animator.bladePerfJaw, slamActive ? 0.85 : 0);
      const motionFlare = Math.max(this.animator.bladeMotionFlare, this.animator.bladePerfFlare, slamActive ? 0.9 : 0);
      this.blade.apply(this.time, dt, motionJaw, motionFlare);
    }
    // Living, falling or rising bodies animate every frame; a settled corpse only when it is moved.
    const moved = !this.casterPos.equals(this.group.position) || !this.casterQuat.equals(this.group.quaternion);
    if (this.state !== 'dead' || moved || this.animator.clipPlaying) {
      this.shadowCaster.bump();
      this.casterPos.copy(this.group.position);
      this.casterQuat.copy(this.group.quaternion);
    }
    const pulse = 0.7 + 0.3 * Math.sin(this.time * 2.3 + this.glowPhase) * Math.sin(this.time * 0.7 + this.glowPhase);
    this.materials.uniforms.uGlow.value = smooth(0.8, 3, this.infectionLevel) * pulse * (this.state === 'dead' ? 0.3 : 1) * 0.9;
    this.solveIk(dt, cameraDist);
    const ikTargetL = this.speed <= 0.1 && this.limbAttached('L', true) ? this.handTargets.L : null;
    const ikTargetR = this.speed <= 0.1 && this.limbAttached('R', true) ? this.handTargets.R : null;
    const handContactEligible =
      this.state === 'alive' &&
      this.spec.role !== 'corpse' &&
      !lying &&
      !this.transformAnim &&
      !this.kill &&
      this.locomotion.mode === 'walk' &&
      this.near &&
      // The blade creature's 1.1 m forearms and blades are posed clear of its body; the human contact solve would push them
      // off its torso hulls and flatten every raised pose (rig-necromorph design, risks).
      !this.blade;
    const supportBlocked = !!(ikTargetL || ikTargetR || this.reacting || this.latchReach || this.latchW > 0 || this.kill || this.floorFix || this.transformAnim);
    const supportAvailable = !!this.pistolSupport && uprightAlive && !this.armUnavailable('L') && !this.armUnavailable('R');
    const supportLeft = supportAvailable && !supportBlocked && !!this.pistol && isCarryPose(this.poseName);
    const seatedRest = handContactEligible && this.spec.role === 'npc' && this.speed <= 0.1 && !this.reacting
      ? this.animator.seatedRest : 0;
    const gesture = this.animator.speechPrimarySide;
    this.limbContact.solve({
      group: this.group,
      bones: this.bones,
      capsules: this.capsules,
      ...(this.geo.torsoHulls ? { torsoHulls: this.geo.torsoHulls } : {}),
      colliders: this.ctx.colliders ?? null,
      scaleY: this.geo.scale.y,
      attachedL: !this.bladeArm && this.limbAttached('L', true) && !this.animator.limp.has(JOINT_INDEX.hand_L),
      attachedR: this.limbAttached('R', true) && !this.animator.limp.has(JOINT_INDEX.hand_R),
      skipL: ikTargetL !== null || supportLeft,
      skipR: ikTargetR !== null,
      enabled: handContactEligible,
      dt,
      keepElbows: this.animator.armsPlaced,
      parts: this.geo.parts,
      restL: seatedRest && !this.handProps.L && !this.armUnavailable('L')
        ? seatedRest * (gesture === 'L' ? 1 - this.animator.speechWeight : 1) : 0,
      restR: seatedRest && !this.handProps.R && !this.heldNow && !this.armUnavailable('R')
        ? seatedRest * (gesture === 'R' ? 1 - this.animator.speechWeight : 1) : 0,
    });
    this.handPhysics.update({
      supportLeft,
      group: this.group,
      bones: this.bones,
      dt,
      alive: this.state !== 'dead' && this.state !== 'playingDead',
      corpse: this.spec.role === 'corpse',
      poseName: this.animator.poseName,
      speed: this.speed,
      accelFwd: this.animator.accelFwd,
      accelLat: this.animator.accelLat,
      infect: this.infectionLevel / 3,
      twitchy: this.animator.twitchy,
      still: this.animator.calm,
      speechEmote: this.animator.speechEmote,
      speechWeight: this.animator.speechWeight,
      speechPulse: this.animator.speechPulse,
      speechPrimarySide: this.animator.speechPrimarySide,
      limpL: this.bladeArm !== null || !this.limbAttached('L', true) || this.animator.limp.has(JOINT_INDEX.hand_L),
      limpR: !this.limbAttached('R', true) || this.animator.limp.has(JOINT_INDEX.hand_R),
      ikTargetL,
      ikTargetR,
      ikNormalL: this.bracePlane?.normal ?? (ikTargetL ? this.handTargetNormals.L : null),
      ikNormalR: this.bracePlane?.normal ?? (ikTargetR ? this.handTargetNormals.R : null),
      ...(this.bracePlane ? {
        braceL: this.killTouches.get('hand_L')?.weight ?? 0,
        braceR: this.killTouches.get('hand_R')?.weight ?? 0,
      } : {}),
      contactL: this.limbContact.contactOf('L'),
      contactR: this.limbContact.contactOf('R'),
      cameraDist,
      clipFingers: this.animator.clipFingers,
      clipFingerWeight: this.animator.clipFingerW,
      // Solved contact wrap for mug, pistol, and wand when finger bones exist; radius fallback only for hands without solved grip.
      heldRadiusR: this.heldNow === 'toast' ? HELD_GRIP_RADIUS.toast :
        this.heldNow === 'wand' && !this.solvedGrips.wand ? HELD_GRIP_RADIUS.wand : null,
      heldGripR: this.heldNow ? this.solvedGrips[this.heldNow] : this.carriedWrapR,
    });
    this.bladeArm?.keep();
    this.keepHandsOffFloor(dt);
    this.updateLatchReach(dt);
    this.levelHeldMeal(dt);
    this.aimHeldPistol(dt);
    this.pistolSupport?.update({
      profile: this.spec.profile,
      pose: this.animator.poseName,
      available: supportAvailable,
      blocked: supportBlocked,
      grip: this.pistol?.grip ?? null,
      dt,
      upper: this.bones.upperArm_L,
      fore: this.bones.foreArm_L,
      hand: this.bones.hand_L,
    });
    this.updateSlide(dt);
    this.workwearMotion?.update(this.time, this.bones, this.animator, uprightAlive && this.animator.infect < 0.35);
    this.updateFootsteps(dt);
  }

  private armUnavailable(side: Side): boolean {
    const limp = this.animator.limp;
    return !this.limbAttached(side, true) || limp.has(JOINT_INDEX[`hand_${side}`]) ||
      limp.has(JOINT_INDEX[`foreArm_${side}`]) || limp.has(JOINT_INDEX[`upperArm_${side}`]);
  }

  /** Where a held pistol points (world; squad-sidearms D3): the target's aim point, or null to leave the clip's arm alone. */
  aimTarget: THREE.Vector3 | null = null;
  /** The last frame's wrist correction and shoulder swing (radians; tests). */
  aimSwingAngle = 0;
  armSwingAngle = 0;
  /** How far the shoulder swing is eased in (0..1): it grows over about 0.15 s once the pistol shows, so the arm never snaps. */
  private aimWeight = 0;
  private readonly aimTmp = { muzzle: new THREE.Vector3(), barrel: new THREE.Vector3(), want: new THREE.Vector3(), swing: new THREE.Quaternion(), handQ: new THREE.Quaternion(), parentQ: new THREE.Quaternion() };

  /** The bore (the model's -Z through the muzzle) and the line from the muzzle to the target, both unit; false when degenerate. */
  private aimLines(parts: HeldPistolParts, target: THREE.Vector3): boolean {
    const t = this.aimTmp;
    parts.muzzle.getWorldPosition(t.muzzle);
    // The bore, not grip-to-muzzle: the muzzle sits 8 cm above the grip marker, 27° off the barrel line.
    t.barrel.set(0, 0, -1).applyQuaternion(parts.muzzle.getWorldQuaternion(t.handQ)).normalize();
    t.want.subVectors(target, t.muzzle);
    if (t.want.lengthSq() < 1e-4) return false;
    t.want.normalize();
    return true;
  }

  /** Turn `bone` in world space by `swing` (premultiplied), keeping its parent. */
  private swingBone(bone: THREE.Object3D, swing: THREE.Quaternion): void {
    const t = this.aimTmp;
    bone.getWorldQuaternion(t.handQ).premultiply(swing);
    bone.parent!.getWorldQuaternion(t.parentQ).invert();
    bone.quaternion.copy(t.parentQ.multiply(t.handQ));
    bone.updateMatrixWorld(true);
  }

  /**
   * Point a held pistol at `aimTarget` (squad-sidearms D3), after everything else has moved the arm: turn the wrist so the bore lines
   * up with the line from the muzzle to the target (in all at most AIM_CLAMP), and swing the whole right arm rigidly at the shoulder
   * for what the wrist cannot reach (at most ARM_AIM_CLAMP, eased in). The pistol stays rigid in the hand, so it is as steady as the
   * arm.
   */
  private aimHeldPistol(dt: number): void {
    this.aimSwingAngle = 0;
    this.armSwingAngle = 0;
    const parts = this.pistol;
    const limpR = this.armUnavailable('R');
    const target = this.aimTarget;
    if (!parts || !target || this.state !== 'alive' || limpR) {
      this.aimWeight = 0;
      return;
    }
    this.aimWeight = Math.min(1, this.aimWeight + Math.max(0, dt) / ARM_AIM_EASE);
    const t = this.aimTmp;
    const hand = this.bones.hand_R;
    const upper = this.bones.upperArm_R;
    if (!hand.parent || !upper.parent) return;
    upper.updateWorldMatrix(true, true);
    // The wrist first, as far as it goes (a shooter's ulnar deviation); then the shoulder for what is left (a target off to one
    // side), two passes since the swing moves the muzzle too; then the wrist again with what remains of its range.
    if (!this.aimLines(parts, target)) return;
    this.aimSwingAngle = aimSwing(t.barrel, t.want, AIM_CLAMP, t.swing);
    this.swingBone(hand, t.swing);
    for (let pass = 0; pass < 2; pass++) {
      if (!this.aimLines(parts, target)) return;
      const full = 2 * Math.acos(THREE.MathUtils.clamp(Math.abs(t.swing.setFromUnitVectors(t.barrel, t.want).w), 0, 1));
      const left = ARM_AIM_CLAMP - this.armSwingAngle;
      if (left <= 1e-6 || full < 1e-4) break;
      this.armSwingAngle += aimSwing(t.barrel, t.want, Math.min(left, full * this.aimWeight), t.swing);
      this.swingBone(upper, t.swing);
    }
    if (!this.aimLines(parts, target) || AIM_CLAMP - this.aimSwingAngle <= 1e-6) return;
    this.aimSwingAngle += aimSwing(t.barrel, t.want, AIM_CLAMP - this.aimSwingAngle, t.swing);
    this.swingBone(hand, t.swing);
  }

  /** Seconds since the held pistol last fired (the slide kick; Infinity at rest). */
  private sinceShot = Infinity;

  /** Kick the held pistol's slide back (one squad shot, squad-sidearms D4). */
  kickSlide(): void {
    this.sinceShot = 0;
    // The muzzle flash (D7): a fresh roll and size each shot, shown until MUZZLE_FLASH_TIME.
    const flash = this.pistol?.flash;
    if (flash) {
      flash.rotation.z = Math.random() * Math.PI;
      flash.scale.setScalar(0.8 + Math.random() * 0.4);
      flash.visible = true;
    }
  }

  /** Is the held pistol's muzzle flash showing (tests)? */
  get muzzleFlashing(): boolean {
    return this.pistol?.flash.visible ?? false;
  }

  /** The slide's back-travel right now (m; tests). */
  get slideTravel(): number {
    return this.pistol?.slide.position.z ?? 0;
  }

  private updateSlide(dt: number): void {
    if (this.sinceShot === Infinity) return;
    this.sinceShot += dt;
    // The pistol's parts even while it is hidden, so a flash cut short by lowering the gun never shows again when it comes back.
    const held = this.heldItems.get('pistol');
    const parts = held ? pistolParts(held) : null;
    const off = slideOffset(this.sinceShot);
    if (parts) {
      parts.slide.position.z = off;
      parts.flash.visible = this.sinceShot < MUZZLE_FLASH_TIME;
    }
    if (off === 0 && this.sinceShot > Math.max(SLIDE_CYCLE, MUZZLE_FLASH_TIME)) this.sinceShot = Infinity;
  }

  /** How far the held mug leans from vertical (radians), eased toward the pose's tilt so a sip never snaps. */
  private readonly heldTilt = new Spring1D({ f: 2.2, z: 1 });
  private heldTiltReady = false;
  private readonly towardFace = new THREE.Vector3();

  /**
   * Seated meals follow the arm blend so an interrupted
   * lift can reverse partway through. Other mug poses use the leveling spring (upright-mug-grip D3).
   */
  private levelHeldMeal(dt: number): void {
    const item = this.heldNow;
    const toast = item === 'toast';
    const prop = toast || item === 'mug' ? this.heldItems.get(item) : undefined;
    const limpR = !this.limbAttached('R', true) || this.animator.limp.has(JOINT_INDEX.hand_R) || this.animator.limp.has(JOINT_INDEX.foreArm_R);
    if (!prop?.visible || this.state !== 'alive' || limpR) {
      this.heldTiltReady = false;
      return;
    }
    if (toast) {
      this.heldTiltReady = false;
      this.reachToMouth(prop, 0, this.animator.mealReach, true);
      return;
    }
    const seated = /^sit_.*_mug(?:_drink)?$/.test(this.animator.poseName);
    const lift = seated ? this.animator.mealReach : 0;
    const want = seated ? lift * heldTiltFor('drink') : heldTiltFor(this.animator.poseName);
    if (!this.heldTiltReady || seated) {
      this.heldTilt.reset(want);
      this.heldTiltReady = true;
    } else if (dt > 0) {
      this.heldTilt.step(want, Math.min(dt, 0.05));
    }
    // From in front of the body back toward the face (the body faces -Z).
    this.towardFace.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    const tilt = Math.max(0, this.heldTilt.value);
    this.heldSwing = levelHeld(this.bones.hand_R, prop, tilt, this.towardFace);
    const reach = seated ? lift : THREE.MathUtils.clamp(tilt / heldTiltFor('drink'), 0, 1);
    if (reach > 0.01) this.reachToMouth(prop, tilt, reach, false);
  }

  /** This body's mouth in its head bone's frame (measured from its jaw mesh once, on first use). */
  private mouth: { y: number; z: number } | null = null;

  /** This body's mouth (the front of its lower lip) in its head bone's frame: where a mug rim goes, or blood runs out. */
  mouthInHead(out: THREE.Vector3): THREE.Vector3 {
    this.mouth ??= mouthFromJaw(this.geo.parts, this.geo.jointOffsets.jaw) ?? MOUTH_IN_HEAD;
    return out.set(0, this.mouth.y, this.mouth.z);
  }
  private readonly reachTmp = { mouth: new THREE.Vector3(), rim: new THREE.Vector3(), up: new THREE.Vector3(), side: new THREE.Vector3(), target: new THREE.Vector3(), elbow: new THREE.Vector3(), handQ: new THREE.Quaternion(), parentQ: new THREE.Quaternion() };

  /**
   * Bring the rim or crust to the lips with two-bone IK.
   * `weight` blends the mug's arm pose or advances the toast along its arc.
   */
  private reachToMouth(prop: THREE.Object3D, tilt: number, weight: number, toast: boolean): void {
    const t = this.reachTmp;
    const hand = this.bones.hand_R;
    const upper = this.bones.upperArm_R;
    const lower = this.bones.foreArm_R;
    this.group.updateMatrixWorld(true);
    // The mouth, a little in front of the lips.
    this.bones.head.localToWorld(this.mouthInHead(t.mouth));
    if (toast) {
      // Work back from the bite to the wrist in seat space. Levelling the
      // slice like a mug would fold the wrist back as the forearm rises.
      t.rim.copy(TOAST_BITE).applyMatrix4(prop.matrix).applyQuaternion(TOAST_RAISED).multiplyScalar(this.geo.scale.y);
      this.group.worldToLocal(t.target.copy(t.mouth)).sub(t.rim);
      t.target.y -= 0.006;
      t.target.z -= 0.005;
      t.target.lerp(t.side.set(0.186, 0.847, -0.355), 1 - weight);
      t.target.z -= 0.18 * weight * (1 - weight);
      this.group.localToWorld(t.target);
      this.group.localToWorld(t.elbow.set(0.38, 0.45, -0.32));
      this.group.getWorldQuaternion(t.handQ).multiply(t.parentQ.slerpQuaternions(TOAST_REST, TOAST_RAISED, weight));
    } else {
      t.mouth.addScaledVector(this.towardFace, -0.015);
      // The point on the mug rim nearest the face.
      const e = prop.matrixWorld.elements;
      t.up.set(e[4]!, e[5]!, e[6]!);
      const worldScale = t.up.length();
      t.up.divideScalar(worldScale);
      t.side.copy(this.towardFace).addScaledVector(t.up, -this.towardFace.dot(t.up));
      if (t.side.lengthSq() < 1e-8) return;
      t.side.normalize();
      prop.localToWorld(t.rim.set(0, MUG_RIM.y, 0)).addScaledVector(t.side, MUG_RIM.r * worldScale);
      hand.getWorldPosition(t.target).add(t.mouth).sub(t.rim);
      hand.getWorldQuaternion(t.handQ);
      if (this.animator.poseName.startsWith('sit_')) {
        this.group.localToWorld(t.elbow.set(0.35, 0.55, -0.32));
      } else {
        lower.getWorldPosition(t.elbow).addScaledVector(this.towardFace, 0.1);
      }
    }
    solveTwoBone(upper, lower, hand, t.target, t.elbow, toast ? 1 : weight);
    // Preserve the intended hand orientation through the arm's new angles.
    hand.parent!.getWorldQuaternion(t.parentQ).invert();
    hand.quaternion.copy(t.parentQ.multiply(t.handQ));
    hand.updateMatrixWorld(true);
    if (!toast) levelHeld(hand, prop, tilt, this.towardFace);
  }

  /** How far (radians) the last frame's leveling had to swing the right hand to keep the held mug at its tilt (tests). */
  heldSwing = 0;

  private static readonly LYING_POSE = /^(corpse|squad_downed|squad_getUp|writhing|crawl|dragging|getUp)/;
  private static readonly SEATED_POSE = /^sit_/;
  private readonly uprightTurn: UprightTurnState = { vel: 0, error: 0 };
  private readonly prevWorldPos = new THREE.Vector3();
  /** The blade creature's last-frame position x, position z and heading (as x, y, z). */
  private readonly bladeLast = new THREE.Vector3(Number.NaN, 0, 0);
  private readonly prevWorldVel = new THREE.Vector3();
  private readonly curWorldVel = new THREE.Vector3();
  private smoothAccelX = 0;
  private smoothAccelZ = 0;
  private readonly footIk = new FootIkSolver();
  private readonly handProps: Record<'L' | 'R', THREE.Object3D | null> = { L: null, R: null };
  private carriedWrapR: HeldGrip | null = null;
  /** ADR-0029: a mug in the right hand while the pose is a mug or drink pose (made on first use). */
  private readonly heldItems = new Map<HeldItem, THREE.Object3D>();
  /** The solved item wrap for this body's hand, or null for a hand without finger bones. */
  private readonly solvedGrips: Record<HeldItem, HeldGrip | null> = { mug: null, pistol: null, wand: null, toast: null };
  /** What showed when the held item last changed target, and the target: a pistol swaps between them at the blend's midpoint. */
  private heldFrom: HeldItem | null = null;
  private heldTarget: HeldItem | null = null;
  private heldFor = '';
  /** Explicit held-item override (`undefined` follows pose; `null` forces empty hand). */
  private heldOverride: HeldItem | null | undefined = undefined;
  /** What the right hand holds now (for the hand solver's grip). */
  private heldNow: HeldItem | null = null;
  private releaseToast: (() => void) | undefined;
  private readonly footPlanted: [boolean, boolean] = [true, true];
  private readonly footCooldown: [number, number] = [0, 0];
  private readonly footPosTmp = new THREE.Vector3();
  private footReady = false;
  private fallbackStride = 0;
  private fallbackSide: Side = 'L';

  private resetFootsteps(): void {
    this.footPlanted[0] = true;
    this.footPlanted[1] = true;
    this.footCooldown[0] = 0;
    this.footCooldown[1] = 0;
    this.footReady = false;
    this.fallbackStride = 0;
  }

  /**
   * Fire footstep events synced to actual foot-plant contacts from mocap/pivot curves
   * (plus hero stomp `footfall` and a stride-distance fallback for non-mocap upright gaits).
   */
  private updateFootsteps(dt: number): void {
    this.footCooldown[0] = Math.max(0, this.footCooldown[0] - dt);
    this.footCooldown[1] = Math.max(0, this.footCooldown[1] - dt);

    const onFootstep = this.ctx.onFootstep;
    if (!onFootstep || !this.group.visible || this.state !== 'alive' || this.carried !== null || this.spec.role === 'corpse') {
      this.footReady = false;
      return;
    }
    const lying = Humanoid.LYING_POSE.test(this.idlePose);
    // Use the original contact signal for sound. Holding both feet down is silent.
    const killSteps = this.kill !== null && this.killFeet && this.killSupport !== 'both' && !this.blade;
    if (this.locomotion.mode !== 'walk' || lying || this.transformAnim || (this.kill && !killSteps)) {
      this.footReady = false;
      return;
    }

    const contacts = killSteps ? this.killContacts : this.animator.footContacts;
    if (!this.footReady) {
      this.footPlanted[0] = contacts[0] >= 0.5;
      this.footPlanted[1] = contacts[1] >= 0.5;
      this.footReady = true;
      return;
    }

    const emitStep = (side: Side, kind: FootstepKind, splash?: number, cooldown = true): void => {
      const idx = side === 'L' ? 0 : 1;
      this.bones[`foot_${side}`].getWorldPosition(this.footPosTmp);
      onFootstep({
        x: this.footPosTmp.x,
        y: this.group.position.y + 0.05,
        z: this.footPosTmp.z,
        side,
        speed: this.speed,
        kind,
        actor: this.spec.seed,
        ...(splash !== undefined ? { splash } : {}),
      });
      if (cooldown) this.footCooldown[idx] = 0.22;
    };

    // Blade creature footsteps (rig-necromorph design D6c): driven directly from its foot contacts — a heavy stomp
    // on each landing and a lift on each foot leaving the ground, each with a splash amount that grows with speed.
    if (this.blade) {
      const splash = THREE.MathUtils.clamp(0.25 + this.speed / 3.5, 0.25, 1);
      for (let idx = 0; idx < 2; idx++) {
        const side: Side = idx === 0 ? 'L' : 'R';
        if (!this.limbAttached(side, false)) {
          this.footPlanted[idx] = false;
          continue;
        }
        const down = contacts[idx]! >= 0.5;
        if (down === this.footPlanted[idx]) continue;
        this.footPlanted[idx] = down;
        const stepping = this.speed > 0.15 || Math.abs(this.animator.turnRate) > 0.35;
        if (!stepping) continue;
        if (down) {
          if (this.footCooldown[idx]! <= 0) emitStep(side, 'heavy', splash);
        } else {
          emitStep(side, 'lift', splash, false);
        }
      }
      return;
    }

    // A kill route: one step on each landing, at the frame its contact comes down, from where the foot is planted.
    if (killSteps) {
      const speed = this.curWorldVel.length();
      for (let idx = 0; idx < 2; idx++) {
        const side: Side = idx === 0 ? 'L' : 'R';
        if (!this.limbAttached(side, false)) {
          this.footPlanted[idx] = false;
          continue;
        }
        const c = contacts[idx]!;
        if (this.footPlanted[idx]) {
          if (c < 0.42) this.footPlanted[idx] = false;
        } else if (c >= 0.58) {
          this.footPlanted[idx] = true;
          if (this.footCooldown[idx]! <= 0) {
            this.bones[`foot_${side}`].getWorldPosition(this.footPosTmp);
            onFootstep({
              x: this.footPosTmp.x,
              y: this.group.position.y + 0.05,
              z: this.footPosTmp.z,
              side,
              speed,
              kind: speed > 2.4 ? 'jog' : speed > 0.2 ? 'walk' : 'pivot',
              actor: this.spec.seed,
            });
            this.footCooldown[idx] = 0.22;
          }
        }
      }
      return;
    }

    // Hero heavy gait drives its own stomp timing via `animator.footfall`.
    if (this.animator.gait === 'heavy') {
      if (this.animator.footfall) {
        const side = this.fallbackSide;
        this.fallbackSide = side === 'L' ? 'R' : 'L';
        emitStep(side, 'heavy');
      }
      return;
    }

    // Contact-synced footsteps for mocap walks/jogs/shambles and turn-in-place pivot steps.
    if (this.animator.useMocap || this.animator.pivotWeight > 0.2) {
      for (let idx = 0; idx < 2; idx++) {
        const side: Side = idx === 0 ? 'L' : 'R';
        if (!this.limbAttached(side, false)) {
          this.footPlanted[idx] = false;
          continue;
        }
        const c = contacts[idx]!;
        if (this.footPlanted[idx]) {
          if (c < 0.42) this.footPlanted[idx] = false;
        } else if (c >= 0.58) {
          this.footPlanted[idx] = true;
          const stepping = this.speed > 0.15 || this.animator.pivotWeight > 0.25;
          if (stepping && this.footCooldown[idx]! <= 0) {
            const kind: FootstepKind =
              this.speed <= 0.2
                ? 'pivot'
                : this.animator.gait === 'shamble' || this.animator.gait === 'flail'
                  ? 'shamble'
                  : this.animator.jogWeight > 0.45
                    ? 'jog'
                    : 'walk';
            emitStep(side, kind);
          }
        }
      }
      return;
    }

    // Stride-distance fallback for non-mocap upright gaits (e.g. blind flailing NPCs).
    if (this.speed > 0.15) {
      this.fallbackStride += this.speed * dt;
      if (this.fallbackStride >= 0.68) {
        this.fallbackStride -= 0.68;
        const side = this.fallbackSide;
        this.fallbackSide = side === 'L' ? 'R' : 'L';
        if (this.limbAttached(side, false)) {
          emitStep(side, this.animator.gait === 'shamble' || this.animator.gait === 'flail' ? 'shamble' : 'walk');
        }
      }
    }
  }

  /** Derive character-local forward/lateral acceleration from actual world movement for inertial lean/bank. */
  private updateKinematics(dt: number): void {
    const pos = this.group.position;
    if (dt <= 1e-5) return;
    const dx = pos.x - this.prevWorldPos.x;
    const dz = pos.z - this.prevWorldPos.z;
    const dist = Math.hypot(dx, dz);
    this.prevWorldPos.copy(pos);
    if (dist > 2.5) {
      // Teleport: reset velocity & foot pins cleanly without a lean spike.
      this.prevWorldVel.set(0, 0, 0);
      this.smoothAccelX = 0;
      this.smoothAccelZ = 0;
      this.animator.accelFwd = 0;
      this.animator.accelLat = 0;
      this.footIk.reset();
      this.resetFootsteps();
      return;
    }
    // Fall back to commanded steering velocity when caller updates `steer()` without moving `group.position`.
    const vx = dist > 1e-5 ? dx / dt : this.velocity.x;
    const vz = dist > 1e-5 ? dz / dt : this.velocity.z;
    this.curWorldVel.set(vx, 0, vz);
    // Compute true per-frame acceleration, then smooth the acceleration (not velocity) so high-FPS frames don't amplify lean.
    const rawAx = THREE.MathUtils.clamp((vx - this.prevWorldVel.x) / dt, -10, 10);
    const rawAz = THREE.MathUtils.clamp((vz - this.prevWorldVel.z) / dt, -10, 10);
    this.prevWorldVel.copy(this.curWorldVel);
    const alpha = 1 - Math.exp(-12 * dt);
    this.smoothAccelX += (rawAx - this.smoothAccelX) * alpha;
    this.smoothAccelZ += (rawAz - this.smoothAccelZ) * alpha;
    const s = Math.sin(this.heading);
    const c = Math.cos(this.heading);
    this.animator.accelFwd = -this.smoothAccelX * s - this.smoothAccelZ * c;
    this.animator.accelLat = this.smoothAccelX * c - this.smoothAccelZ * s;
  }

  private readonly swayQ = new THREE.Quaternion();
  private readonly swayE = new THREE.Euler();

  /** Tendrils writhe constantly; harder when the body lunges or convulses. */
  private updateTendrils(): void {
    if (!this.near) return;
    const t = this.time;
    const agitation = 1 + 1.5 * Math.max(this.charge, this.animator.convulse) + (this.state === 'dead' ? -0.7 : 0);
    for (const e of this.geo.extraBones) {
      if (e.kind !== 'tendril') continue;
      const bone = this.extras.get(e.name);
      if (!bone) continue;
      const [, ti, si] = e.name.split('_');
      const k = Number(si) + 1;
      const ph = Number(ti) * 2.1 + this.glowPhase;
      this.swayE.set(
        0.45 * agitation * Math.sin(t * (1.6 + 0.3 * k) + ph + k * 0.9) * (0.4 + 0.25 * k),
        0.3 * Math.sin(t * 1.1 + ph * 1.7),
        0.5 * agitation * Math.sin(t * (2.1 + 0.4 * k) + ph * 1.3 + k * 1.2) * (0.4 + 0.25 * k),
      );
      this.swayQ.setFromEuler(this.swayE);
      const rest = this.tendrilRest.get(e.name);
      if (rest) bone.quaternion.copy(rest).multiply(this.swayQ);
      else bone.quaternion.copy(this.swayQ);
    }
  }

  private static readonly NO_TURN = new THREE.Quaternion();

  /**
   * A creature's segment bones (rig-necromorph design D3) take their share of their joint's rotation, so a neck or back
   * made of several bones curves instead of kinking at one joint. Each sits at its joint's pivot under the joint's parent.
   */
  private updateSegments(): void {
    const segs = this.geo.creatureBones;
    if (!segs) return;
    for (const d of segs) {
      if (d.kind !== 'segment') continue;
      const bone = this.extras.get(d.name);
      if (bone) bone.quaternion.slerpQuaternions(Humanoid.NO_TURN, this.bones[d.joint].quaternion, d.fraction);
    }
  }

  private readonly clothQ = new THREE.Quaternion();
  private readonly clothE = new THREE.Euler();
  private readonly clothWorld = new THREE.Quaternion();
  private readonly clothUp = new THREE.Quaternion();
  private clothLag = 0;
  private staggerTimer = 0;
  private poiseDamage = 0;
  private poiseTimer = 0;
  /** Hero slam attack (ADR-0021); null for crowd bodies. */
  readonly slam: SlamState | null;
  private slamImpact: THREE.Vector3 | null = null;
  private slamPhaseShown: string = 'idle';
  private readonly turn: TurnState = newTurnState();
  /** Heading error to the target (rad, + = left) while a crawler or dragger is steering, else 0. */
  private turnError = 0;

  /**
   * Coat tails: each chain bone sways on its own phase, trails behind the walk, and is eased toward
   * hanging straight down so the hunched spine does not hold the cloth out at an angle.
   */
  private updateCloth(dt: number): void {
    const t = this.time;
    const dead = this.state === 'dead';
    // Lag follows speed with a delay, so the tails swing out when the body lurches and fall back after.
    this.clothLag += (this.speed - this.clothLag) * Math.min(1, dt * 3);
    const trail = THREE.MathUtils.clamp(this.clothLag / 1.3, 0, 2);
    const amp = dead ? 0.25 : 1 + 0.8 * Math.max(this.charge, this.animator.convulse);
    this.group.getWorldQuaternion(this.clothUp);
    for (const e of this.geo.extraBones) {
      if (e.kind !== 'cloth') continue;
      const bone = this.extras.get(e.name);
      if (!bone || !bone.parent) continue;
      const [, ci, si] = e.name.split('_');
      const k = Number(si) + 1;
      const ph = Number(ci) * 1.9 + this.glowPhase;
      this.clothE.set(
        // Trailing back (+Z) is a negative turn about X.
        -0.1 * trail * k + 0.07 * amp * Math.sin(t * (1.1 + 0.25 * k) + ph + k),
        0.05 * amp * Math.sin(t * 0.8 + ph * 1.4),
        0.08 * amp * Math.sin(t * (1.4 + 0.3 * k) + ph * 1.3 + k * 1.1),
      );
      this.clothQ.setFromEuler(this.clothE);
      // Gravity: the rotation that would bring this bone back to the body's upright, blended in.
      bone.parent.getWorldQuaternion(this.clothWorld).invert().multiply(this.clothUp);
      bone.quaternion.identity().slerp(this.clothWorld, k === 1 ? 0.55 : 0.3).multiply(this.clothQ);
    }
  }

  /** Crawlers and draggers smear blood behind them. */
  private updateBloodTrail(dt: number): void {
    if (this.state !== 'alive' || this.locomotion.mode === 'walk' || this.speed < 0.05) return;
    this.trail += this.speed * dt;
    if (this.trail < 0.45) return;
    this.trail = 0;
    this.ctx.gore.pool(this.jointWorld('pelvis'), 0.28);
  }

  showHitboxes(on: boolean): void {
    for (const h of this.hitboxes) h.visible = on;
  }

  private motionGender: Gender = 'm';
  /** This body's pick among pooled takes (crew default walks and runs), 0..1, from its seed: the same every run. */
  private get motionPick(): number {
    // The seeded generator, not the bare string hash: FNV's top bits barely move between ids that differ only in their last
    // character (crew:mess:0 .. :9 all landed on the first take).
    return new Rng(`motion-pick:${this.spec.seed}`).next();
  }
  private motionFormal = false;
  private hasVariants = false;
  private sceneVersion = -1;
  private sceneCheck = 0;

  /**
   * Hold the character's clip pack while this body exists (released in dispose). Packs are loaded at start, and the last body of
   * a character releases its pack; when a body is built again after that (a death restart or checkpoint restore rebuilds the
   * NPCs), the pack is loaded again and the body switches to its own motion when it arrives.
   */
  private holdMocapPack(name: string): void {
    const lib = this.animator.mocapLibrary;
    if (lib.hasPack(name)) {
      this.mocapPack = name;
      lib.retainPack(name);
      return;
    }
    const load = this.ctx.loadMocapPack ?? ((l: MocapLibrary, n: string) => loadMocapPacks(l, [n]));
    void load(lib, name)
      .then(() => {
        if (this.bodyDisposed || !lib.hasPack(name)) return;
        this.mocapPack = name;
        lib.retainPack(name);
        this.animator.setMotion(this.resolveMotion(), 0.3);
      })
      .catch((e: unknown) => console.warn(`mocap: could not load the "${name}" clip pack`, e));
  }

  private bodyDisposed = false;

  /** The body has been disposed (or released for warm-up): late asset work (a blood stain still loading) skips it. */
  get disposed(): boolean {
    return this.bodyDisposed;
  }

  /** This body's motion profile with the scene variants in effect (character-motion spec). */
  private resolveMotion(quiet = false): ReturnType<typeof resolveProfile> {
    const profile = this.spec.profile;
    const scene = profile
      ? { sequences: motionScene.sequences, task: motionScene.tasks.get(profile) ?? null, flag: (n: string) => Boolean(motionScene.flags()[n]) }
      : undefined;
    return resolveProfile(this.animator.mocapLibrary, this.ctx.motionProfiles ?? sharedMotionProfiles(), profile, this.motionGender, this.motionFormal, scene, quiet, this.motionPick);
  }

  /** Re-resolve scene variants when the scene changes (and a few times a second, for story flags); cross-fade over 0.3 s. */
  private updateSceneMotion(dt: number): void {
    if (!this.hasVariants) return;
    this.sceneCheck -= dt;
    if (motionScene.version === this.sceneVersion && this.sceneCheck > 0) return;
    this.sceneVersion = motionScene.version;
    this.sceneCheck = 0.25;
    const next = this.resolveMotion();
    if (next.variants.join('|') === this.animator.motion.variants.join('|')) return;
    this.animator.setMotion(next, 0.3);
  }

  // ---------------------------------------------------------------- squad-hit-reactions: reactions and wounded carriage

  /** The reaction playing (`playReaction`), what it calls at its end, and the blend back to the asked pose after it. */
  private reaction: { name: ReactionName; done: (() => void) | null } | null = null;
  private reactionBlendOut = REACTION_BLEND_OUT;
  private carriageNow: Carriage | null = null;

  /**
   * Play a hit reaction once on game time (squad-hit-reactions D5, D7, D9): `stumble` (the captured trip, the profile's
   * `stumble` clip, in place), `stomp` and `shove` (authored pose sequences), `collapse` (to the floor, ending held in
   * `squad_downed`). `setPose` calls while it plays wait for its end; then the body blends to the last pose asked for (after a
   * collapse that is `squad_downed` unless something else was asked) and `onDone` runs. Another reaction or `stopReaction`
   * cuts it short without `onDone`. Returns its length in seconds (0, with `onDone` run at once, when it can't play).
   */
  playReaction(name: ReactionName, onDone?: () => void): number {
    this.reaction = null;
    const r = { name, done: onDone ?? null };
    const finish = (): void => {
      if (this.reaction !== r) return;
      this.reaction = null;
      this.animator.setPose(this.idlePose, this.reactionBlendOut);
      r.done?.();
    };
    this.reactionBlendOut = REACTION_BLEND_OUT;
    if (name === 'stumble') {
      const length = this.animator.playClipOnce(this.animator.motion.clips.stumble, REACTION_BLEND_IN, finish);
      if (length === null) {
        onDone?.();
        return 0;
      }
      this.reaction = r;
      return length;
    }
    const seq = REACTION_SEQUENCES[name];
    if (name === 'collapse') this.idlePose = 'squad_downed';
    this.reaction = r;
    this.animator.playSequence(seq, finish);
    return sequenceLength(this.ctx.poses.sequence(seq));
  }

  /** The reaction playing now, or null. */
  get reacting(): ReactionName | null {
    return this.reactionLive() ? this.reaction!.name : null;
  }

  /** End the reaction now (no `onDone`): the body blends to the last pose asked for. */
  stopReaction(): void {
    if (!this.reactionLive()) return;
    this.reaction = null;
    this.animator.setPose(this.idlePose, 0.25);
  }

  /** Seconds into `playReaction('stomp')` at which the stomping foot strikes (the end of the blend into `squad_stomp_1`). */
  get stompContactAt(): number {
    return stompContactAt(this.ctx.poses.sequence(REACTION_SEQUENCES.stomp));
  }

  /** Whether the reaction is still what drives the body (a kill or a scripted clip may have taken it over). */
  private reactionLive(): boolean {
    const r = this.reaction;
    if (!r) return false;
    if (r.name === 'stumble' ? this.animator.clipOnClock : this.animator.sequencePlaying) return true;
    this.reaction = null;
    return false;
  }

  /**
   * The wounded carriage (squad-hit-reactions D9): `limpL`/`limpR` walk with the profile's limp on that leg in place of the walk;
   * `guardL`/`guardR` hold that side's arm in over whatever base runs (`squad_guard_L`/`_R`), never over a reaction, a squad or lying pose, or a pistol. Null clears it.
   */
  setCarriage(c: Carriage | null): void {
    this.carriageNow = c;
    this.animator.carriageLimp = c === 'limpL' ? 'L' : c === 'limpR' ? 'R' : null;
    const side = c === 'guardL' ? 'L' : c === 'guardR' ? 'R' : null;
    this.animator.setGuard(side, side ? `squad_guard_${side}` : null);
  }

  get carriage(): Carriage | null {
    return this.carriageNow;
  }

  /** Walk low, hips dropped and knees bent (`Animator.crouchWalk`; ep03-conservatory-overhaul D10, Giles's shadow mode). */
  get crouchWalk(): boolean {
    return this.animator.crouchWalk;
  }

  set crouchWalk(on: boolean) {
    this.animator.crouchWalk = on;
  }

  /** How far the crouched walk is on now (0..1; tests). */
  get crouchWalkWeight(): number {
    return this.animator.crouchWalkWeight;
  }

  /** How far the carriage's guard is on now (0..1; tests). */
  get guardWeight(): number {
    return this.animator.guardWeight;
  }

  /** The clip pack this body holds, if its character has one. */
  private mocapPack: string | null = null;

  dispose(): void {
    for (const m of this.releaseAllButMaterials()) m.dispose();
  }

  /** Everything `dispose` frees except the materials, which are handed back still alive. */
  releaseAllButMaterials(): THREE.MeshStandardMaterial[] {
    this.setBandage(false);
    this.bodyDisposed = true;
    if (this.kill) this.endKill();
    bladeBodies.delete(this);
    this.unregisterCaster();
    this.unregisterContact();
    if (this.mocapPack) {
      this.animator.mocapLibrary.releasePack(this.mocapPack);
      this.mocapPack = null;
    }
    this.group.removeFromParent();
    for (const m of this.meshes) m.geometry.dispose();
    // The bone texture three.js made for the skeleton (one per body); left alone it outlives the body on the GPU.
    const skeletons = new Set<THREE.Skeleton>();
    for (const m of this.meshes) if (m instanceof THREE.SkinnedMesh) skeletons.add(m.skeleton);
    for (const s of skeletons) s.dispose();
    for (const g of this.sampleGeometries) g.dispose();
    for (const p of this.geo.parts) p.geometry.dispose();
    for (const h of this.hitboxes) if (h instanceof THREE.LineSegments) h.geometry.dispose();
    this.setCarried(null, 'L');
    this.setCarried(null, 'R');
    return this.allMaterials();
  }

  /**
   * For the loading screen's warm-up (openspec stop-midgame-shader-stalls D3): this body leaves play for good. It gives
   * up its shadow-caster and contact registrations, and gains one unskinned mesh per material, the form a severed limb
   * is drawn in, beside the skinned meshes it already has.
   */
  toWarmSample(): void {
    this.unregisterCaster();
    this.unregisterContact();
    for (const material of this.allMaterials()) {
      let geometry: THREE.BufferGeometry | undefined = this.meshes.find((m) => m.material === material)?.geometry;
      if (!geometry) {
        // A body with no wound yet still sheds wet cut faces.
        const caps = woundCap(0.05, 1, 0);
        geometry = mergeGeometries(caps, false) ?? undefined;
        for (const g of caps) g.dispose();
        if (!geometry) continue;
        this.sampleGeometries.push(geometry);
      }
      const piece = new THREE.Mesh(geometry, material);
      piece.name = `warm-severed:${material.name}`;
      piece.castShadow = true;
      piece.receiveShadow = true;
      this.group.add(piece);
    }
  }

  private allMaterials(): THREE.MeshStandardMaterial[] {
    return [this.materials.body, this.materials.wet, ...Object.values(this.materials.surfaces)];
  }

  // ---------------------------------------------------------------- internals: build

  private materialFor(key: string): THREE.MeshStandardMaterial {
    if (key === 'body' || key === 'wet') return this.materials[key];
    const m = this.materials.surfaces[key];
    if (!m) throw new Error(`humanoid: no surface material ${key}`);
    return m;
  }

  private jointBones(): THREE.Bone[] {
    return JOINTS.map((j) => this.bones[j.name]);
  }

  private buildSkeleton(): Record<JointName, THREE.Bone> {
    const w = this.geo.scale.w;
    const out = {} as Record<JointName, THREE.Bone>;
    for (const j of JOINTS) {
      const bone = new THREE.Bone();
      bone.name = j.name;
      const at = this.geo.jointOffsets[j.name] ?? j.offset;
      bone.position.set(at[0] * w, at[1], at[2]);
      out[j.name] = bone;
      if (j.parent) out[j.parent].add(bone);
      this.boneIndex.set(j.name, this.boneList.length);
      this.boneList.push(bone);
    }
    for (const e of this.geo.extraBones) {
      const bone = new THREE.Bone();
      bone.name = e.name;
      bone.position.set(e.offset[0], e.offset[1], e.offset[2]);
      if (e.rest) {
        bone.rotation.set(e.rest[0], e.rest[1], e.rest[2]);
        this.tendrilRest.set(e.name, bone.quaternion.clone());
      }
      const parent = (out as Record<string, THREE.Bone | undefined>)[e.parent] ?? this.extras.get(e.parent as ExtraBone);
      if (!parent) throw new Error(`bone ${e.name}: parent ${e.parent} not built yet`);
      parent.add(bone);
      this.extras.set(e.name, bone);
      this.boneIndex.set(e.name, this.boneList.length);
      this.boneList.push(bone);
    }
    if (this.boneList.length > MAX_BONES) throw new Error(`humanoid has ${this.boneList.length} bones (max ${MAX_BONES})`);
    out.root.scale.setScalar(this.geo.scale.y);
    this.group.add(out.root);
    return out;
  }

  private boneOf(name: PartGeometry['bone']): THREE.Bone {
    const i = this.boneIndex.get(name);
    const bone = i === undefined ? undefined : this.boneList[i];
    if (!bone) throw new Error(`no bone ${name}`);
    return bone;
  }

  private buildMeshes(): void {
    this.group.updateMatrixWorld(true);
    // Bind-pose joint positions in the space the merged geometry is built in (bone world at build time).
    for (const j of JOINTS) {
      const bone = this.bones[j.name];
      if (bone) this.bindJoint.set(j.name, bone.getWorldPosition(new THREE.Vector3()));
    }
    const layers = new Map<string, THREE.BufferGeometry[]>();
    for (const part of this.geo.parts) {
      const bone = this.boneOf(part.bone);
      const g = part.geometry.clone().applyMatrix4(bone.matrixWorld);
      const key = materialKey(part);
      if (!layers.has(key)) layers.set(key, []);
      if (g.getAttribute('skinIndex')) {
        // Imported pieces arrive smooth-skinned onto the joints (bodyModel.ts); joint index = bone index.
        layers.get(key)!.push(g);
        continue;
      }
      const count = g.getAttribute('position').count;
      const index = this.boneIndex.get(part.bone) ?? 0;
      const si = new Uint16Array(count * 4);
      const sw = new Float32Array(count * 4);
      const chain = part.chain;
      const pos = part.geometry.getAttribute('position');
      for (let v = 0; v < count; v++) {
        si[v * 4] = index;
        sw[v * 4] = 1;
        if (!chain) continue;
        // Blend the two chain bones whose pivots bracket this vertex's height.
        const y = pos.getY(v);
        let k = 0;
        while (k + 1 < chain.ys.length && y <= (chain.ys[k + 1] as number)) k++;
        const hi = chain.ys[k] as number;
        const lo = chain.ys[k + 1];
        const next = chain.bones[k + 1];
        const cur = this.boneIndex.get(chain.bones[k] as string) ?? index;
        si[v * 4] = cur;
        if (lo !== undefined && next !== undefined && y < hi) {
          const w = THREE.MathUtils.clamp((hi - y) / (hi - lo), 0, 1);
          si[v * 4 + 1] = this.boneIndex.get(next) ?? cur;
          sw[v * 4] = 1 - w;
          sw[v * 4 + 1] = w;
        }
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      layers.get(key)!.push(g);
    }
    const skeleton = new THREE.Skeleton(this.boneList);
    for (const [key, list] of layers) {
      if (list.length === 0) continue;
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) throw new Error('humanoid: geometry merge failed (attribute mismatch)');
      const mesh = new THREE.SkinnedMesh(merged, this.materialFor(key));
      this.workwearMotion?.bind(mesh, key, this.bindJoint, this.geo.scale.y);
      mesh.name = `${this.group.name}:${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Poses reach ~1.9 m from the feet in any direction; a fixed sphere avoids per-frame bounds.
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 2.3);
      mesh.bind(skeleton);
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }

  private buildCapsules(): void {
    const w = this.geo.scale.w;
    const mat = new THREE.LineBasicMaterial({ color: 0x4fd6d0, transparent: true, opacity: 0.7, depthTest: false });
    const own = JOINTS.map((j) => ({ joint: j.name, cap: this.geo.capsules?.[j.name] ?? j.capsule }));
    const extra = (this.geo.extraCapsules ?? []).map((cap) => ({ joint: cap.joint, cap }));
    for (const { joint, cap } of [...own, ...extra]) {
      const region = JOINTS[JOINT_INDEX[joint]]!.region;
      if (!cap || !region) continue;
      const bone = this.bones[joint];
      const a = new THREE.Vector3(...cap.a);
      const b = new THREE.Vector3(...cap.b);
      const r = cap.r * w;
      this.capsules.push({ joint, bone, region, a, b, r });
      // Debug draw (ADR-0006 step 2).
      const len = a.distanceTo(b);
      const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.CapsuleGeometry(r, len, 2, 8)), mat);
      wire.position.addVectors(a, b).multiplyScalar(0.5);
      wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      wire.visible = false;
      wire.renderOrder = 10;
      bone.add(wire);
      this.hitboxes.push(wire);
    }
  }

  // ---------------------------------------------------------------- internals: state

  private updateTimers(dt: number): void {
    if (this.staggerTimer > 0) this.staggerTimer -= dt;
    if (this.poiseTimer > 0) {
      this.poiseTimer -= dt;
      if (this.poiseTimer <= 0) this.poiseDamage = 0;
    }
    if (this.state === 'falling') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) this.state = 'alive';
    }
    if (this.pendingPool >= 0) {
      this.pendingPool -= dt;
      if (this.pendingPool < 0) this.ctx.gore.pool(this.jointWorld('spine'), 1.1);
    }
  }

  private updateInfection(dt: number): void {
    const anim = this.transformAnim;
    if (anim) {
      anim.t += dt;
      const s = Math.min(1, anim.t / anim.dur);
      this.infectionLevel = anim.from + (3 - anim.from) * smooth(0, 1, s);
      this.animator.convulse = s < 1 ? 0.35 + 0.65 * Math.sqrt(Math.sin(Math.PI * Math.min(1, s * 1.15))) : 0;
      if (anim.t >= anim.dur + 0.5) {
        this.transformAnim = null;
        this.animator.convulse = 0;
      }
    }
    const ramp = this.infectionRamp;
    if (ramp) {
      ramp.t = Math.min(ramp.dur, ramp.t + dt);
      this.infectionLevel = ramp.from + (ramp.to - ramp.from) * smooth(0, 1, ramp.t / ramp.dur);
      if (ramp.t >= ramp.dur) this.infectionRamp = null;
    }
    if (this.kill) {
      const c = this.animator.convulse;
      const step = this.kill.rate * dt;
      this.animator.convulse = c + THREE.MathUtils.clamp(this.kill.target - c, -step, step);
    }
    this.materials.uniforms.uInfect.value = this.infectionLevel / 3;
  }

  private chooseAnimation(): void {
    const loc = this.locomotion;
    let gait: GaitStyle = 'none';
    if (this.state === 'alive' && !this.carried) {
      if (loc.mode === 'crawl') gait = 'crawl';
      else if (loc.mode === 'drag') gait = 'drag';
      else if (loc.blind) gait = 'flail';
      else if (this.spec.hero) gait = 'heavy';
      else if (this.speed > 0.05 || this.spec.role === 'enemy') gait = this.spec.role === 'enemy' && !this.run ? 'shamble' : 'walk';
    }
    this.animator.gait = gait;
    this.animator.run = this.run && gait === 'walk';
    this.animator.speed = this.carried ? 0 : this.speed;
    this.animator.reverse = this.backward;
    const crawling = gait === 'crawl' || gait === 'drag';
    this.animator.turnRate = crawling ? this.turn.vel : this.uprightTurn.vel;
    this.animator.turnError = crawling ? this.turnError : this.uprightTurn.error;
    if (this.state !== 'alive' || this.animator.sequencePlaying || this.animator.clipPlaying) return;
    if (this.animator.performancePlaying) {
      if (this.speed <= 0.25) return;
      this.animator.stopPerformance();
    }
    const phase = this.slam?.phase ?? 'idle';
    if (phase !== this.slamPhaseShown) {
      this.slamPhaseShown = phase;
      if (phase === 'windup') this.animator.setPose('slamWindup', SLAM.windup * 0.75);
      else if (phase === 'strike') this.animator.setPose('slamImpact', SLAM.strike);
    }
    if (phase === 'windup' || phase === 'strike') return;
    if (phase === 'recover' && (this.slam?.t ?? 0) < SLAM.recover * 0.45) return; // hold the impact, then heave back up
    let pose = this.idlePose;
    if (loc.mode === 'crawl') pose = 'crawl';
    else if (loc.mode === 'drag') pose = 'dragging';
    else if (loc.blind) pose = 'blindFlail';
    // The drawn poses and reload keep the arm overlay while the legs walk.
    else if (this.spec.role === 'npc' && heldItemFor(this.idlePose) !== 'pistol' && this.speed > (this.idlePose === 'idle' ? 0.05 : 0.35)) pose = 'walk';
    else if (this.spec.role === 'enemy') pose = this.spec.pose ?? 'shamble';
    if (this.carried) pose = this.carried;
    if (this.kill) pose = this.idlePose; // a kill stagger keeps its authored upper body; the legs still step

    this.animator.setPose(pose, 0.45);
  }

  private die(prone: boolean): void {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.speed = 0;
    this.animator.convulse = 0;
    this.animator.stopPerformance();
    this.transformAnim = null;
    const pose = prone || this.locomotion.mode !== 'walk'
      ? 'corpseProne'
      : this.rng.pick(['corpseProne', 'corpseSupine', 'corpseSide']);
    this.animator.setPose(pose, 0.7);
    this.animator.deathTwitch = 3 + this.infectionLevel * 1.5;
    this.charge = 0;
    this.pendingPool = 0.9;
  }

  /**
   * Come without these limbs (a spawn point's `missingLimbs`, a laid-down body's): the parts are gone and the stump caps
   * show, with no debris, spurt, pool or HP spent, and no limb-loss kill counted (enemy-encounters). Locomotion, grip and
   * hit capsules follow the damage model at once. Under reduced gore the limb hangs limp and dark instead, as a cut one does.
   */
  preSever(regions: readonly SeverableRegion[]): void {
    const lost = this.damage.preSever(regions);
    if (lost.length === 0) return;
    for (const region of regions) {
      const jointName = SEVER_JOINT[region];
      if (this.ctx.gore?.mode === 'reduced') {
        const sub = new Set(subtree(jointName));
        for (const j of sub) {
          this.animator.limp.add(JOINT_INDEX[j]);
          const idx = this.boneIndex.get(j);
          if (idx !== undefined) this.materials.uniforms.uDark.value[idx] = 1;
        }
        for (const e of this.geo.extraBones) {
          if (!sub.has(this.rootJointOf(e))) continue;
          const idx = this.boneIndex.get(e.name);
          if (idx !== undefined) this.materials.uniforms.uDark.value[idx] = 1;
        }
        continue;
      }
      for (const j of subtree(jointName)) this.detached.add(j);
      this.stumpsOn.add(jointName);
    }
    this.applyBoneScales();
  }

  // ---------------------------------------------------------------- internals: severing

  private sever(region: SeverableRegion, dirWorld: THREE.Vector3, intensity = 0.85, sprayRoom = true): void {
    const jointName = SEVER_JOINT[region];
    const bone = this.bones[jointName];
    const gore = this.ctx.gore;
    const def = JOINTS[JOINT_INDEX[jointName]];
    const towardChild = new THREE.Vector3(0, jointName === 'head' ? 1 : -1, 0);
    this.group.updateMatrixWorld(true);
    const world = bone.getWorldPosition(new THREE.Vector3());
    const dirNorm = dirWorld.clone();
    if (dirNorm.lengthSq() < 1e-8) dirNorm.set(0, 0, -1);
    else dirNorm.normalize();

    if (gore.mode === 'reduced') {
      // No detached parts or skull explosions: the limb/head goes limp and dark; dark fluid only.
      const sub = new Set(subtree(jointName));
      for (const j of sub) {
        this.animator.limp.add(JOINT_INDEX[j]);
        const idx = this.boneIndex.get(j);
        if (idx !== undefined) this.materials.uniforms.uDark.value[idx] = 1;
      }
      for (const e of this.geo.extraBones) {
        if (sub.has(this.rootJointOf(e))) {
          const idx = this.boneIndex.get(e.name);
          if (idx !== undefined) this.materials.uniforms.uDark.value[idx] = 1;
        }
      }
      gore.spurt(bone, new THREE.Vector3(), towardChild.clone().negate(), 1.0, true);
      gore.pool(world, 0.45, true);
      this.ctx.onSever?.({ body: this, region, point: world.clone(), dir: dirNorm.clone(), intensity });
      return;
    }

    const baseRadius = (this.modelId ? this.ctx.bodyModels?.get(this.modelId)?.stumpRadius[jointName] : undefined) ?? def?.segment?.r0 ?? 0.05;

    if (jointName === 'head') {
      // RE2-style skull rupture (design D4): no intact head mesh; ragged jaw/neck stump + physical skull fragments + carotid geyser.
      for (const j of subtree('head')) this.detached.add(j);
      this.stumpsOn.add('head');
      this.applyBoneScales();

      const headInt = Math.max(1.1, Math.min(1.5, intensity));
      const fragCount = headInt >= 1.25 ? 3 : 2;
      const capR = Math.max(0.048, baseRadius * this.geo.scale.w);
      const side = new THREE.Vector3().crossVectors(dirNorm, new THREE.Vector3(0, 1, 0));
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();

      for (let f = 0; f < fragCount; f++) {
        const rawParts = skullFragmentParts(capR, this.rng.int(0, 1e6));
        const merged = mergeGeometries(rawParts, false);
        for (const g of rawParts) g.dispose();
        if (!merged) continue;
        const fragObj = new THREE.Group();
        fragObj.name = `debris:skull_${f}`;
        const spreadAngle = ((f + 0.35) / fragCount) * Math.PI * 2 + this.rng.range(-0.35, 0.35);
        fragObj.position.copy(world)
          .addScaledVector(side, Math.cos(spreadAngle) * 0.045)
          .add(new THREE.Vector3(0, 0.03 + 0.03 * f, Math.sin(spreadAngle) * 0.045));
        fragObj.quaternion.setFromEuler(new THREE.Euler(this.rng.range(0, 6), this.rng.range(0, 6), this.rng.range(0, 6)));
        const mesh = new THREE.Mesh(merged, this.materialFor('wet'));
        mesh.castShadow = true;
        fragObj.add(mesh);
        fragObj.updateMatrixWorld(true);

        const fragVel = dirNorm.clone()
          .multiplyScalar(this.rng.range(1.8, 3.6) * (0.75 + 0.35 * headInt))
          .addScaledVector(side, Math.cos(spreadAngle) * this.rng.range(1.0, 2.2))
          .add(new THREE.Vector3(0, this.rng.range(1.6, 2.9), Math.sin(spreadAngle) * this.rng.range(0.6, 1.5)))
          .add(this.velocity);
        if (fragVel.length() > MAX_LIMB_LAUNCH_SPEED) fragVel.setLength(MAX_LIMB_LAUNCH_SPEED);
        gore.addDebris(fragObj, fragVel, [new THREE.Vector3()], Math.max(0.032, capR * 0.65), () => merged.dispose());
        gore.spurt(fragObj, new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0.45, false, undefined, { rate: 130, speed: 1.5, dripRate: 6 });
      }

      const chunkCount = Math.round(16 + 8 * THREE.MathUtils.clamp((headInt - 1.1) / 0.4, 0, 1));
      gore.chunks(world, dirNorm.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.45, 0)), chunkCount, undefined, 1.35);
      gore.burst(world, dirNorm.clone().multiplyScalar(0.65).add(new THREE.Vector3(0, 0.75, 0)), Math.round(80 + 45 * headInt), undefined, undefined, 1.35, 1.55);
      gore.mist?.(world, 0.58 + 0.22 * headInt, dirNorm);
      if (sprayRoom) gore.severSpray?.(world, dirNorm, 'headBurst', headInt);

      const stump = this.extras.get('stump_head');
      if (stump) gore.spurt(stump, new THREE.Vector3(), towardChild, 2.2, false, undefined, { rate: 440, speed: 3.6, dripRate: 26 });
      gore.pool(world, 0.85);
      this.ctx.onSever?.({ body: this, region, point: world.clone(), dir: dirNorm.clone(), intensity: headInt });
      return;
    }

    const debris = this.buildDebris(jointName, baseRadius);
    for (const j of subtree(jointName)) this.detached.add(j);
    this.stumpsOn.add(jointName);
    this.applyBoneScales();

    const tForce = THREE.MathUtils.clamp((intensity - 0.2) / 1.3, 0, 1);
    const horizSpeed = 2.1 + 3.4 * tForce;
    const upSpeed = 1.35 + 1.15 * tForce;
    const velocity = dirNorm.clone().multiplyScalar(horizSpeed).add(new THREE.Vector3(0, upSpeed, 0)).add(this.velocity);
    if (velocity.length() > MAX_LIMB_LAUNCH_SPEED) velocity.setLength(MAX_LIMB_LAUNCH_SPEED);

    gore.addDebris(debris.object, velocity, debris.probes, debris.radius, debris.dispose);
    const stump = this.extras.get(`stump_${jointName}`);
    const spurtRate = Math.round(280 + 110 * Math.min(1.4, intensity));
    if (stump) gore.spurt(stump, new THREE.Vector3(), towardChild, 1.65, false, undefined, { rate: spurtRate, speed: 2.9 + 0.7 * Math.min(1.4, intensity), dripRate: 18 });
    gore.spurt(debris.object, new THREE.Vector3(), towardChild.clone().negate(), 0.85, false, undefined, { rate: 210, speed: 2.2 });
    gore.chunks(world, dirNorm.clone().multiplyScalar(0.55), Math.round(5 + 4 * Math.min(1.4, intensity)), undefined, 1.15);
    gore.mist?.(world, 0.44 + 0.18 * Math.min(1.4, intensity), dirNorm);
    const limbOut = bone.getWorldDirection(new THREE.Vector3()).multiplyScalar(-0.35).addScaledVector(dirNorm, 0.65).normalize();
    if (sprayRoom) gore.severSpray?.(world, limbOut, 'limbSever', Math.max(0.85, intensity));
    gore.pool(world, 0.62);
    this.ctx.onSever?.({ body: this, region, point: world.clone(), dir: dirNorm.clone(), intensity });
  }

  private buildDebris(rootJoint: JointName, capRadius: number): {
    object: THREE.Group;
    probes: THREE.Vector3[];
    radius: number;
    dispose: () => void;
  } {
    const root = this.bones[rootJoint];
    const inv = root.matrixWorld.clone().invert();
    const chain = new Set(subtree(rootJoint).filter((j) => !this.detached.has(j)));
    const layers = new Map<string, THREE.BufferGeometry[]>();
    const push = (key: string, g: THREE.BufferGeometry): void => {
      if (!layers.has(key)) layers.set(key, []);
      layers.get(key)!.push(g);
    };
    const m = new THREE.Matrix4();
    for (const part of this.geo.parts) {
      const owner = part.bone;
      let include = chain.has(owner as JointName);
      if (!include) {
        const extra = this.extraDef(owner as ExtraBone);
        if (extra && chain.has(this.rootJointOf(extra))) {
          include = extra.kind !== 'stump' || this.stumpsOn.has(extra.name.slice('stump_'.length) as JointName);
        }
      }
      if (!include) continue;
      m.multiplyMatrices(inv, this.boneOf(owner).matrixWorld);
      const g = part.geometry.clone().applyMatrix4(m);
      // A severed piece is rigid; skinned and unskinned pieces of one layer only merge without these.
      g.deleteAttribute('skinIndex');
      g.deleteAttribute('skinWeight');
      push(materialKey(part), g);
    }
    // Cut face on the severed end, facing back toward the body.
    const dirY: 1 | -1 = rootJoint === 'head' ? -1 : 1;
    for (const g of woundCap(capRadius * this.geo.scale.w, dirY, this.rng.int(0, 1e6))) push('wet', g);

    const object = new THREE.Group();
    object.name = `debris:${rootJoint}`;
    root.matrixWorld.decompose(object.position, object.quaternion, object.scale);
    const geos: THREE.BufferGeometry[] = [];
    for (const [key, list] of layers) {
      if (list.length === 0) continue;
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, this.materialFor(key));
      mesh.castShadow = true;
      object.add(mesh);
      geos.push(merged);
    }
    const probes: THREE.Vector3[] = [];
    let radius = 0.03;
    for (const cap of this.capsules) {
      if (!chain.has(cap.joint)) continue;
      m.multiplyMatrices(inv, cap.bone.matrixWorld);
      probes.push(cap.a.clone().applyMatrix4(m), cap.b.clone().applyMatrix4(m));
      radius = Math.max(radius, cap.r * 0.8);
    }
    if (probes.length === 0) probes.push(new THREE.Vector3());
    return { object, probes, radius, dispose: () => geos.forEach((g) => g.dispose()) };
  }

  private extraDef(name: ExtraBone): ExtraBoneDef | undefined {
    return this.geo.extraBones.find((e) => e.name === name);
  }

  /** The joint an extra bone ultimately hangs from (tendril chains are extras of extras). */
  private rootJointOf(e: ExtraBoneDef): JointName {
    let parent = e.parent;
    for (let guard = 0; guard < 16; guard++) {
      const up = this.extraDef(parent as ExtraBone);
      if (!up) return parent as JointName;
      parent = up.parent;
    }
    return parent as JointName;
  }

  // ---------------------------------------------------------------- internals: scale + IK

  private applyBoneScales(): void {
    const inf = this.infectionLevel;
    const elongHand = 1 + 0.45 * smooth(1.8, 3, inf);
    const elongArm = 1 + 0.12 * smooth(2, 3, inf);
    for (const s of ['L', 'R'] as const) {
      if (s === 'L' && this.bladeArm) continue; // the creature's arm is its full length already
      this.bones[`hand_${s}`].scale.set(1, elongHand, 1);
      this.bones[`foreArm_${s}`].scale.set(1, elongArm, 1);
    }
    for (const j of this.detached) this.bones[j].scale.setScalar(TINY);
    const growth = this.near ? smooth(0.6, 3, inf) : 0;
    const shards = smooth(1.6, 2.6, inf);
    for (const e of this.geo.extraBones) {
      const bone = this.extras.get(e.name);
      if (!bone) continue;
      let s = 1;
      if (e.kind === 'growth') s = growth;
      else if (e.kind === 'shards') s = shards;
      else if (e.kind === 'ribs') s = smooth(1.9, 2.7, inf);
      else if (e.kind === 'tendril') s = e.name.endsWith('_0') ? (this.near ? smooth(1.3, 2.8, inf) : 0) : 1;
      else if (e.kind === 'cloth' || e.kind === 'finger' || e.kind === 'twist' || e.kind === 'segment' || e.kind === 'limb') s = 1;
      else s = this.stumpsOn.has(e.name.slice('stump_'.length) as JointName) ? 1 : 0;
      bone.scale.setScalar(Math.max(TINY, s));
    }
  }

  private readonly ikPole = new THREE.Vector3();

  /**
   * Each hand's outermost skin points in the hand bone's own frame (bind pose), found on first use: the fingertips, knuckles and
   * heel of the hand that can reach the deck.
   */
  private limbTips: Record<FloorEnd, THREE.Vector3[]> | null = null;

  /** Directions (and their opposites) along which a hand's or foot's extreme skin points are kept for the floor check. */
  private static readonly TIP_DIRECTIONS: ReadonlyArray<readonly [number, number, number]> = [
    [1, 0, 0], [0, 1, 0], [0, 0, 1],
  ];

  private limbTipPoints(): Record<FloorEnd, THREE.Vector3[]> {
    if (this.limbTips) return this.limbTips;
    const out: Record<FloorEnd, THREE.Vector3[]> = { hand_L: [], hand_R: [], foot_L: [], foot_R: [] };
    const v = new THREE.Vector3();
    for (const side of FLOOR_ENDS) {
      const index = this.boneIndex.get(side);
      if (index === undefined) continue;
      const found: Array<{ p: THREE.Vector3; d: number }> = [];
      for (const m of this.meshes) {
        if (!(m instanceof THREE.SkinnedMesh)) continue;
        const inv = m.skeleton.boneInverses[index];
        const pos = m.geometry.getAttribute('position');
        const si = m.geometry.getAttribute('skinIndex');
        const sw = m.geometry.getAttribute('skinWeight');
        if (!inv || !pos || !si || !sw) continue;
        for (let i = 0; i < pos.count; i++) {
          let w = 0;
          for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === index) w += sw.getComponent(i, k);
          if (w < 0.5) continue;
          const local = v.fromBufferAttribute(pos, i).applyMatrix4(m.bindMatrix).applyMatrix4(inv).clone();
          found.push({ p: local, d: local.length() });
        }
      }
      found.sort((a, b) => b.d - a.d);
      // The farthest points (fingertips), and the extremes along each axis (knuckles, the heel of the hand). More directions
      // catch more of the palm but make the lift jump from one point to another as a hand comes down.
      const pick = new Set(found.slice(0, 12));
      for (const [x, y, z] of Humanoid.TIP_DIRECTIONS) {
        let lo = found[0];
        let hi = found[0];
        let loD = Infinity;
        let hiD = -Infinity;
        for (const f of found) {
          const d = f.p.x * x + f.p.y * y + f.p.z * z;
          if (d < loD) (loD = d), (lo = f);
          if (d > hiD) (hiD = d), (hi = f);
        }
        if (lo) pick.add(lo);
        if (hi) pick.add(hi);
      }
      out[side] = [...pick].map((f) => f.p);
    }
    this.limbTips = out;
    return out;
  }

  private readonly floorWrist = new THREE.Vector3();
  private readonly floorTip = new THREE.Vector3();
  private readonly floorLow = new THREE.Vector3();
  private readonly floorWant = new THREE.Vector3();
  private readonly floorLimb = new THREE.Vector3();
  /** Each hand's and foot's height as posed last frame, before its floor correction (m). */
  private readonly floorEndY: Record<FloorEnd, number | null> = { hand_L: null, hand_R: null, foot_L: null, foot_R: null };
  private readonly floorQ = new THREE.Quaternion();
  private readonly floorParentQ = new THREE.Quaternion();
  private readonly floorTurn = new THREE.Quaternion();

  /**
   * An infected body on the floor (rising, crawling, dragging) keeps its hands out of the deck (infected-floor-mocap D3, D5):
   * captured takes have no fingers and every body's arms are its own length, so a planted hand can point into the floor. A
   * wrist below the deck lifts onto it through the arm, and a hand whose skin would go under tips up about the wrist. A foot
   * tucked under a kneel tips up about the ankle the same way.
   */
  private keepHandsOffFloor(dt: number): void {
    const floorBody = this.rise !== null || ((this.state === 'alive' || this.state === 'falling') && this.locomotion.mode !== 'walk');
    const on = floorBody && this.spec.role === 'enemy' && !this.blade && !this.animator.creature && this.near;
    if (!on && !this.floorFix) {
      this.crawlPlant.L.on = this.crawlPlant.R.on = false;
      for (const end of FLOOR_ENDS) this.floorEndY[end] = null;
      return;
    }
    this.group.updateMatrixWorld(true);
    const floor = this.group.position.y + 0.008 * this.geo.scale.y;
    const tips = this.limbTipPoints();
    this.floorFix ??= new Map();
    this.trimCrawlTrunk(on, floor, dt);
    let any = false;
    for (const end of FLOOR_ENDS) {
      const s: Side = end.endsWith('_L') ? 'L' : 'R';
      const arm = end.startsWith('hand');
      const chain = [this.bones[(arm ? `upperArm_${s}` : `thigh_${s}`) as JointName], this.bones[(arm ? `foreArm_${s}` : `shin_${s}`) as JointName], this.bones[end]] as const;
      const orig = chain.map((b) => b.quaternion.clone());
      const intact = this.limbAttached(s, arm) && !this.damage.isSevered(end as Region);
      // A hand coming down fast on all fours starts tipping before it reaches the deck (by where it will be in 0.12 s), so
      // the eased correction is under way by the time it lands rather than catching up all at once. (Not in a rise: its
      // clip already lands its hands flat, and leading would hold them off the deck.)
      const endY = this.bones[end].getWorldPosition(this.floorWrist).y;
      const lastY = this.floorEndY[end];
      this.floorEndY[end] = endY;
      const lead = !arm || this.rise !== null || lastY === null || dt <= 0 ? 0 : THREE.MathUtils.clamp(((lastY - endY) / dt) * 0.12, 0, 0.12 * this.geo.scale.y);
      // A hand reaching for a leg (squad-hit-reactions D13) plants on the deck no more.
      const reaching = (this.latchReach !== null || this.latchW > 0) && this.latchSide === s;
      if (arm) this.plantCrawlHand(s, on && intact && !reaching, floor, dt);
      if (on && intact && tips[end].length > 0) this.liftOffFloor(end, arm, s, floor + lead, tips[end]);
      if (arm) {
        // A planted hand keeps the turn it landed with (resting on the deck) until it lifts: no wrist roll under the weight.
        const plant = this.crawlPlant[s];
        if (plant.held && plant.w > 0.95 && !plant.qSet) {
          this.bones[end].getWorldQuaternion(plant.q);
          plant.qSet = true;
        } else if (!plant.held) plant.qSet = false;
      }
      // Ease the correction in and out, so a hand or foot never snaps as its lowest point changes or the body leaves the floor.
      // A foot eases slower: its correction comes as a fall swings it down, where a fast one reads as a kick.
      const step = Humanoid.FLOOR_FIX_RATE * (arm ? 1 : 0.4) * Math.max(dt, 1 / 240);
      chain.forEach((bone, i) => {
        const key = `${end}:${i}`;
        const want = this.floorTurn.copy(orig[i]!).invert().multiply(bone.quaternion);
        const d = this.floorFix!.get(key) ?? new THREE.Quaternion();
        d.rotateTowards(want, step);
        this.floorFix!.set(key, d);
        if (d.angleTo(Humanoid.ID_Q) > 1e-4) any = true;
        bone.quaternion.copy(orig[i]!).multiply(d);
      });
      chain[0].updateMatrixWorld(true);
      // Easing never leaves a hand in the deck: if the eased correction falls short, the full one applies this frame (a
      // foot, swung down by a fall, may dip a moment rather than kick).
      if (arm && on && intact && tips[end].length > 0) this.liftOffFloor(end, arm, s, floor, tips[end]);
      if (arm) {
        // Planted: held, and the hand is on its pin (the eased correction may still be bringing it there).
        const plant = this.crawlPlant[s];
        plant.on = plant.held && plant.w > 0.95 && this.bones[end].getWorldPosition(this.trimWrist).distanceTo(plant.at) < 0.015 * this.geo.scale.y;
      }
    }
    if (!any && !on) this.floorFix = null;
  }

  private readonly trimShoulder = new THREE.Vector3();
  private readonly trimWrist = new THREE.Vector3();

  /**
   * Keep the crawling trunk low and level enough for both planted hands to reach the deck (infected-floor-mocap D4): from where
   * each shoulder ended up over its stance hand this frame, bend the trunk further down (or less) and roll the chest to drop the
   * higher shoulder, a little each frame. A shoulder counts only while its hand is in its stance.
   */
  private trimCrawlTrunk(on: boolean, floor: number, dt: number): void {
    const trim = this.animator.crawlTrim;
    const contacts = this.animator.handContacts;
    if (!on || !this.animator.crawlCaptured || (contacts[0] <= 0 && contacts[1] <= 0)) {
      const k = Math.exp(-3 * dt);
      trim.bend *= k;
      trim.roll *= k;
      return;
    }
    const need = { L: 0, R: 0 };
    let n = 0;
    for (const s of ['L', 'R'] as const) {
      if (contacts[s === 'L' ? 0 : 1] < 0.5 || !this.limbAttached(s, true)) continue;
      const shoulder = this.bones[`upperArm_${s}`].getWorldPosition(this.trimShoulder);
      const wrist = this.bones[`hand_${s}`].getWorldPosition(this.trimWrist);
      const arm = this.bones[`foreArm_${s}`].position.length() + this.bones[`hand_${s}`].position.length();
      const reach = 0.94 * arm * this.group.scale.y;
      const flat = Math.min(0.8 * reach, Math.hypot(wrist.x - shoulder.x, wrist.z - shoulder.z) * 0.6);
      // Too high (positive) or lower than it needs to be (negative), m.
      need[s] = shoulder.y - (floor + 0.03 * this.geo.scale.y + Math.sqrt(reach * reach - flat * flat));
      n++;
    }
    if (n === 0) return;
    const both = contacts[0] >= 0.5 && contacts[1] >= 0.5;
    const drop = both ? Math.max(need.L, need.R) : need.L + need.R;
    trim.bend = THREE.MathUtils.clamp(trim.bend + (dt * 5 * drop) / 0.42, -0.2, 0.55);
    if (both) trim.roll = THREE.MathUtils.clamp(trim.roll + Humanoid.CRAWL_ROLL_SIGN * dt * 5 * (need.L - need.R) / 0.4, -0.3, 0.3);
  }
  /** Which way a positive chest roll (about its own Z) drops the left shoulder: +1 or -1. */
  private static readonly CRAWL_ROLL_SIGN = -1;

  /** Each crawl hand's plant on the deck: where it is held (world), whether it is held, and how far (eased 0..1). */
  private readonly crawlPlant = {
    L: { at: new THREE.Vector3(), held: false, latched: false, on: false, w: 0, q: new THREE.Quaternion(), qSet: false },
    R: { at: new THREE.Vector3(), held: false, latched: false, on: false, w: 0, q: new THREE.Quaternion(), qSet: false },
  };
  /** Whether a captured-crawl hand is planted on the deck now (held there, fully blended in, on its pin). */
  crawlHandPlanted(side: Side): boolean {
    return this.crawlPlant[side].on;
  }
  private readonly plantShoulder = new THREE.Vector3();
  private readonly plantLocal = new THREE.Vector3();
  /** How far ahead of its shoulder a hand plants at most, in arm lengths (body space, along its heading). */
  private static readonly PLANT_AHEAD = 0.35;
  /** Shoulder joint to the deck under a planted hand of the captured crawl, on the shared skeleton (m). */
  private static readonly CRAWL_ARM_SPAN = 0.6;
  /** How much shorter this body's arm is than the shared skeleton's (m, model space), found on first use. */
  private armShort: number | null = null;
  private readonly plantWant = new THREE.Vector3();

  /**
   * A captured-crawl hand that bears weight stays where it landed (infected-floor-mocap D4): the clip's arms are the performer's
   * length, not this body's, and its hands would otherwise skate as the body moves over them. When the clip's hand comes down,
   * the wrist is pinned on the deck under it and the arm reaches it; it lets go as the clip lifts it (or the arm would overstretch).
   */
  private plantCrawlHand(s: Side, allowed: boolean, floor: number, dt: number): void {
    if (this.armShort === null) {
      // Shoulder to wrist in the pose's own units (kept a little bent), against the drop the clip's planted arm spans from
      // shoulder to deck on the shared skeleton (its 0.55 m arm locked straight, the shoulder shrugged up), at this height.
      const arm = this.bones.foreArm_R.position.length() + this.bones.hand_R.position.length();
      this.armShort = arm > 0.05 ? Math.max(0, Humanoid.CRAWL_ARM_SPAN * this.geo.scale.y - 0.95 * arm) : 0;
      this.animator.crawlArmShort = this.armShort;
    }
    const plant = this.crawlPlant[s];
    const c = allowed ? this.animator.handContacts[s === 'L' ? 0 : 1] : 0;
    const hand = this.bones[`hand_${s}`];
    const upper = this.bones[`upperArm_${s}`];
    const fore = this.bones[`foreArm_${s}`];
    const wrist = hand.getWorldPosition(this.floorWrist);
    const wristY = floor + 0.04 * this.geo.scale.y;
    if (c < 0.35) plant.latched = false;
    // Not while the captured crawl is still blending in from the fall: its hands are only on their way to the deck.
    const settled = !this.animator.crawlCaptured || this.animator.crawlBlend > 0.9;
    if (c >= 0.5 && !plant.held && !plant.latched && settled) {
      // Under the clip's wrist along the body, but halfway in under the shoulder across it: the clip's arms are hung for its own
      // frame, and pulling the hand all the way in would swing the arm across in a frame as the plant takes hold.
      const shoulder = this.group.worldToLocal(upper.getWorldPosition(this.plantShoulder));
      const local = this.group.worldToLocal(this.plantLocal.copy(wrist));
      local.x = (local.x + shoulder.x + (s === 'L' ? -1 : 1) * 0.03) / 2;
      // Never planted so far ahead that the arm would have to reach past the head to hold it (the shoulder skin tears).
      const arm = this.bones[`foreArm_${s}`].position.length() + this.bones[`hand_${s}`].position.length();
      local.z = Math.max(local.z, shoulder.z - Humanoid.PLANT_AHEAD * arm);
      this.group.localToWorld(local);
      plant.at.set(local.x, wristY, local.z);
      plant.held = true;
    } else if (c < 0.35) plant.held = false;
    if (plant.held) {
      plant.at.y = wristY;
      // The hand lets go once the body has moved off it far enough to straighten the arm (a shorter arm than the performer's
      // cannot follow the clip's whole stance, and dragging the hand would read as sliding).
      const reach = upper.getWorldPosition(this.plantShoulder).distanceTo(fore.getWorldPosition(this.ikPole)) + this.ikPole.distanceTo(wrist);
      // It stays up until the clip lifts that hand (no planting again further on in the same stance).
      if (this.plantShoulder.distanceTo(plant.at) > reach * 0.985) {
        plant.held = false;
        plant.latched = true;
      }
    }
    const want = plant.held ? Math.min(1, c * 1.4) : 0;
    plant.w += (want - plant.w) * (1 - Math.exp(-(want > plant.w ? 18 : 10) * dt));
    if (plant.w < 0.01) {
      plant.w = 0;
      return;
    }
    fore.getWorldPosition(this.ikPole);
    this.plantWant.copy(wrist).lerp(plant.at, plant.w);
    solveTwoBone(upper, fore, hand, this.plantWant, this.ikPole);
    if (plant.qSet) {
      hand.getWorldQuaternion(this.floorQ).slerp(plant.q, plant.w);
      hand.parent!.getWorldQuaternion(this.floorParentQ);
      hand.quaternion.copy(this.floorParentQ.invert().multiply(this.floorQ));
    }
    hand.updateMatrixWorld(true);
  }

  /** How fast a floor correction may turn a joint, rad/s. */
  private static readonly FLOOR_FIX_RATE = THREE.MathUtils.degToRad(900);
  private static readonly ID_Q = new THREE.Quaternion();
  /** Each limb joint's eased floor correction (local, multiplied after the pose), while any is on. */
  private floorFix: Map<string, THREE.Quaternion> | null = null;

  /** Lift one hand or foot of a body on the floor out of the deck (`keepHandsOffFloor`), posing its limb bones. */
  private liftOffFloor(end: FloorEnd, arm: boolean, s: Side, floor: number, tips: readonly THREE.Vector3[]): void {
    const hand = this.bones[end];
    const wrist = hand.getWorldPosition(this.floorWrist);
    const lift = floor + 0.025 * this.geo.scale.y;
    if (arm && wrist.y < lift) {
      const fore = this.bones[`foreArm_${s}`];
      fore.getWorldPosition(this.ikPole);
      solveTwoBone(this.bones[`upperArm_${s}`], fore, hand, wrist.setY(lift), this.ikPole);
      hand.getWorldPosition(wrist);
    }
    // The limb's own heading along the deck (elbow to wrist, knee to ankle): a hand pointing straight down tips along it.
    this.bones[(arm ? `foreArm_${s}` : `shin_${s}`) as JointName].getWorldPosition(this.floorLimb);
    this.floorLimb.subVectors(wrist, this.floorLimb).setY(0);
    const limbFlat = this.floorLimb.length();
    if (limbFlat > 1e-4) this.floorLimb.divideScalar(limbFlat);
    for (let pass = 0; pass < 3; pass++) {
      let lowY = floor;
      let found = false;
      for (const t of tips) {
        const p = this.floorTip.copy(t).applyMatrix4(hand.matrixWorld);
        if (p.y < lowY) {
          lowY = p.y;
          this.floorLow.copy(p);
          found = true;
        }
      }
      if (!found) break;
      // Tip the hand about the wrist so its lowest point comes up onto the deck, keeping its heading along the floor.
      const r = this.floorLow.sub(wrist);
      const len = r.length();
      if (len < 1e-4) break;
      // Its heading is the point's own, leaning to the limb's as the point comes under the wrist (where the point's own
      // heading swings about from frame to frame).
      const y = THREE.MathUtils.clamp((floor - wrist.y) / len, -1, 1);
      const want = this.floorWant.set(r.x / len, 0, r.z / len);
      if (limbFlat > 1e-4) want.addScaledVector(this.floorLimb, 0.5 * Math.max(0, 1 - want.length() / 0.5));
      const flat = want.length();
      if (flat > 1e-4) want.divideScalar(flat).multiplyScalar(Math.sqrt(1 - y * y)).setY(y);
      else want.set(0, 1, 0);
      this.floorTurn.setFromUnitVectors(r.divideScalar(len), want);
      hand.getWorldQuaternion(this.floorQ).premultiply(this.floorTurn);
      hand.parent!.getWorldQuaternion(this.floorParentQ);
      hand.quaternion.copy(this.floorParentQ.invert().multiply(this.floorQ));
      hand.updateMatrixWorld(true);
    }
    // What tipping could not lift (the heel of a hand or a foot under its own joint) comes up through the limb.
    let lowY = floor;
    for (const t of tips) lowY = Math.min(lowY, this.floorTip.copy(t).applyMatrix4(hand.matrixWorld).y);
    if (lowY < floor - 0.002) {
      const mid = this.bones[(arm ? `foreArm_${s}` : `shin_${s}`) as JointName];
      mid.getWorldPosition(this.ikPole);
      hand.getWorldPosition(wrist);
      solveTwoBone(this.bones[(arm ? `upperArm_${s}` : `thigh_${s}`) as JointName], mid, hand, wrist.setY(wrist.y + floor - lowY), this.ikPole);
    }
  }

  /** The arm (or leg) on `side` is whole: neither its upper nor lower segment severed. */
  limbAttached(side: Side, arm: boolean): boolean {
    const a = arm ? `upperArm_${side}` as const : `thigh_${side}` as const;
    const b = arm ? `foreArm_${side}` as const : `shin_${side}` as const;
    return !this.damage.isSevered(a) && !this.damage.isSevered(b);
  }

  /** A foot counts as down (no take contacts) below this height of its ankle over standing height (m, at reference size). */
  private static readonly KILL_FOOT_DOWN = [0.03, 0.06] as const;
  /** ...and, while a clip plays, slower than this across the floor (m/s): a foot in stance stands still under a matched route. */
  private static readonly KILL_FOOT_STILL = [0.35, 0.7] as const;
  private readonly killTmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(), f: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion() };

  /**
   * A human body in a scripted kill (voss-death-scene D4, D5): feet are free and nothing touches, as before, unless a
   * route carries it (its feet plant from the clip's contacts, released over 0.1 s before a leg overstretches) or a
   * `touch` puts a part on a mark. Order: the contacts from the pose as animated, then the hips and chest (moving the
   * pelvis, bending the spine), then the feet, then the hands and knees.
   */
  private solveKillIk(dt: number, cameraDist: number | null): void {
    const feet = this.killFeet && this.state === 'alive' && this.locomotion.mode === 'walk' && this.near;
    if (!feet) this.footIk.reset();
    if (!feet && this.killTouches.size === 0) return;
    this.group.updateMatrixWorld(true);
    if (feet) this.measureKillContacts(dt);
    // A touch on a plane takes the point of it nearest the part as the pose has it now.
    for (const [part, t] of this.killTouches) if (t.plane) t.plane.projectPoint(this.bones[Humanoid.touchJoint(part)].getWorldPosition(this.killTmp.a), t.target);
    for (const [part, t] of this.killTouches) if (part === 'hip_L' || part === 'hip_R' || part === 'chest' || part === 'knee_L' || part === 'knee_R') this.touchBody(part, t.target, t.weight);
    if (feet) {
      this.footIk.solve({
        group: this.group,
        bones: this.bones,
        scaleY: this.geo.scale.y,
        scaleW: this.geo.scale.w,
        // The imported ankle can sit much higher than the reference rig. Keep
        // measured contacts for sound while the supporting foot carries the load.
        ...(this.killSupport ? { ankleHeight: this.restAnkleHeight } : {}),
        contactL: this.killSupport ? Number(this.killSupport !== 'R') : this.killContacts[0],
        contactR: this.killSupport ? Number(this.killSupport !== 'L') : this.killContacts[1],
        // A knee put on a mark takes its leg off the floor lock.
        attachedL: this.limbAttached('L', false) && !this.killTouches.has('knee_L'),
        attachedR: this.limbAttached('R', false) && !this.killTouches.has('knee_R'),
        enabled: true,
        forcePlant: false,
        dt,
        holdPlanted: 1,
        releaseOverstretch: !this.bracePlane,
      });
    }
    for (const [part, t] of this.killTouches) {
      if (part === 'knee_L' || part === 'knee_R' || (!this.bracePlane && (part === 'hand_L' || part === 'hand_R'))) this.touchLimb(part, t.target, t.weight);
    }
    if (this.bracePlane) {
      // Wrist to skin on the imported hands. At low detail the fingers retain their extra rest curl.
      const curl = this.handPhysics.fingerDetailOn(cameraDist) ? 0 : 0.005;
      this.braceHand('hand_L', this.bracePlane, 0.049 + curl);
      this.braceHand('hand_R', this.bracePlane, 0.051 + curl);
    }
    this.group.updateMatrixWorld(true);
  }

  /** Keep even the recoiling hand behind the pane. Blend in world space so an
   * elbow rotating towards its target cannot swing the wrist through the surface. */
  private braceHand(part: 'hand_L' | 'hand_R', plane: THREE.Plane, pad: number): void {
    const touch = this.killTouches.get(part);
    const w = touch?.weight ?? 0;
    const wrist = this.bones[part].getWorldPosition(this.killTmp.e);
    if (touch) wrist.lerp(touch.target, w);
    // Finger clearance as the hand opens, then the pad's depth from the wrist.
    const gap = pad + (1 - w) * 0.125;
    const correction = gap - plane.distanceToPoint(wrist);
    if (correction > 0) wrist.addScaledVector(plane.normal, correction);
    if (touch || correction > 0) this.touchLimb(part, wrist, 1);
  }

  /**
   * The kill's foot contacts this frame: the playing clip's own, or (a pose, or a take without contact curves) a foot
   * is down when its ankle is near the floor and, under a clip, it is not sweeping across the floor.
   */
  private measureKillContacts(dt: number): void {
    const c = this.killContacts;
    const prev = (this.killFootPrev ??= [this.bones.foot_L.getWorldPosition(new THREE.Vector3()), this.bones.foot_R.getWorldPosition(new THREE.Vector3())]);
    const own = this.animator.clipContacts(c);
    const floor = this.group.position.y + ANKLE_CLEARANCE * this.geo.scale.y;
    const [d0, d1] = Humanoid.KILL_FOOT_DOWN;
    const [s0, s1] = Humanoid.KILL_FOOT_STILL;
    (['L', 'R'] as const).forEach((s, i) => {
      const at = this.bones[`foot_${s}`].getWorldPosition(this.killTmp.a);
      if (!own) {
        const down = 1 - THREE.MathUtils.smoothstep(at.y - floor, d0 * this.geo.scale.y, d1 * this.geo.scale.y);
        const speed = dt > 1e-6 ? Math.hypot(at.x - prev[i]!.x, at.z - prev[i]!.z) / dt : 0;
        c[i] = this.animator.clipPlaying ? down * (1 - THREE.MathUtils.smoothstep(speed, s0, s1)) : down;
      }
      prev[i]!.copy(at);
    });
  }

  /** Move the pelvis bone by a world-space offset (everything above it, and the legs, come with it). */
  private shiftPelvis(delta: THREE.Vector3): void {
    const pelvis = this.bones.pelvis;
    const parent = pelvis.parent;
    if (!parent || delta.lengthSq() < 1e-12) return;
    const at = pelvis.getWorldPosition(this.killTmp.d).add(delta);
    pelvis.position.copy(parent.worldToLocal(at));
    pelvis.updateMatrixWorld(true);
  }

  /** Turn `bone` about its own joint so the world direction `from` swings to `to`, by `weight`. */
  private swingTo(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, weight: number): void {
    if (from.lengthSq() < 1e-10 || to.lengthSq() < 1e-10 || !bone.parent) return;
    const t = this.killTmp;
    t.q.setFromUnitVectors(t.e.copy(from).normalize(), t.f.copy(to).normalize());
    bone.getWorldQuaternion(t.q2).premultiply(t.q);
    const want = bone.parent.getWorldQuaternion(t.q3).invert().multiply(t.q2);
    bone.quaternion.slerp(want, weight);
    bone.updateMatrixWorld(true);
  }

  /** The joint a touch puts on its mark: the wrist, the hip joint, the knee (shin origin) or the chest. */
  static touchJoint(part: TouchPart): JointName {
    switch (part) {
      case 'hip_L':
        return 'thigh_L';
      case 'hip_R':
        return 'thigh_R';
      case 'knee_L':
        return 'shin_L';
      case 'knee_R':
        return 'shin_R';
      default:
        return part;
    }
  }

  /** A hip, the chest, or a knee's reach: move the pelvis (and bend the spine, for the chest) toward the mark. */
  private touchBody(part: TouchPart, target: THREE.Vector3, w: number): void {
    const t = this.killTmp;
    if (part === 'hip_L' || part === 'hip_R') {
      const hip = this.bones[part === 'hip_L' ? 'thigh_L' : 'thigh_R'].getWorldPosition(t.a);
      this.shiftPelvis(t.b.subVectors(target, hip).multiplyScalar(w));
      return;
    }
    if (part === 'chest') {
      const spine = this.bones.spine.getWorldPosition(t.a);
      const chest = this.bones.chest.getWorldPosition(t.b);
      this.swingTo(this.bones.spine, t.c.subVectors(chest, spine), t.d.subVectors(target, spine), w);
      // What the spine's bend cannot reach (the chest's distance from the spine is fixed), the hips make up.
      const moved = this.bones.chest.getWorldPosition(t.b);
      this.shiftPelvis(t.c.subVectors(target, moved).multiplyScalar(w));
      return;
    }
    // A knee: the hip goes to thigh length from the mark (down into a kneel, or up out of one), along the line to it.
    const s = part === 'knee_L' ? 'L' : 'R';
    const hip = this.bones[`thigh_${s}`].getWorldPosition(t.a);
    const knee = this.bones[`shin_${s}`].getWorldPosition(t.b);
    const len = hip.distanceTo(knee);
    const to = t.c.subVectors(target, hip);
    const dist = to.length();
    if (dist < 1e-6) return;
    this.shiftPelvis(to.multiplyScalar(((dist - len) / dist) * w));
  }

  /** A hand (two-bone arm IK, keeping its elbow's side) or a knee (the thigh turned at the hip) onto the mark. */
  private touchLimb(part: TouchPart, target: THREE.Vector3, w: number): void {
    const t = this.killTmp;
    if (part === 'knee_L' || part === 'knee_R') {
      const s = part === 'knee_L' ? 'L' : 'R';
      if (!this.limbAttached(s, false)) return;
      const hip = this.bones[`thigh_${s}`].getWorldPosition(t.a);
      const knee = this.bones[`shin_${s}`].getWorldPosition(t.b);
      this.swingTo(this.bones[`thigh_${s}`], t.c.subVectors(knee, hip), t.d.subVectors(target, hip), w);
      return;
    }
    const s = part === 'hand_L' ? 'L' : 'R';
    if (!this.limbAttached(s, true)) return;
    const shoulder = this.bones[`upperArm_${s}`].getWorldPosition(t.a);
    const elbow = this.bones[`foreArm_${s}`].getWorldPosition(t.b);
    const hand = this.bones[`hand_${s}`].getWorldPosition(t.c);
    // The elbow keeps bending the way it bends now; a straight arm bends out and back.
    const pole = t.d.copy(shoulder).add(hand).multiplyScalar(0.5);
    pole.subVectors(elbow, pole);
    if (pole.lengthSq() < 1e-6) this.group.localToWorld(pole.set((s === 'L' ? -1 : 1) * 0.7, 0.9, 0.8));
    else pole.normalize().multiplyScalar(0.3).add(elbow);
    solveTwoBone(this.bones[`upperArm_${s}`], this.bones[`foreArm_${s}`], this.bones[`hand_${s}`], target, pole, w);
  }

  private solveIk(dt: number, cameraDist: number | null): void {
    if (this.kill && !this.blade) {
      this.solveKillIk(dt, cameraDist);
      return;
    }
    // The blade creature keeps its feet planted through a kill too (rig-necromorph design D6a): its scenes are kills.
    // A body shot off its feet runs on while its planted feet let go (`easeOut`, infected-floor-mocap D4).
    const letGo = this.state === 'falling' && this.footIk.locked;
    if ((this.state !== 'alive' && !letGo) || this.transformAnim) {
      this.footIk.reset();
      return;
    }
    const lying = Humanoid.LYING_POSE.test(this.idlePose) || this.carried !== null;
    const seated = Humanoid.SEATED_POSE.test(this.idlePose);
    // A reaction clip (a squadmate's stumble, `playReaction`) moves its own feet.
    const uprightAlive = this.spec.role !== 'corpse' && this.locomotion.mode === 'walk' && !lying && !seated && !this.animator.sequencePlaying && !this.animator.clipOnClock;
    const forcePlant = this.plantFeet && this.locomotion.mode === 'walk' && this.speed <= 0.1;
    // Continuous world-space foot-locking IK for upright living humanoids (cast, crew, and enemies).
    const footsOn = uprightAlive && (this.near || this.blade !== null);
    let solved = this.footIk.solve({
      group: this.group,
      bones: this.bones,
      scaleY: this.geo.scale.y,
      scaleW: this.geo.scale.w,
      contactL: this.animator.footContacts[0],
      contactR: this.animator.footContacts[1],
      attachedL: this.limbAttached('L', false),
      attachedR: this.limbAttached('R', false),
      // The blade creature plants its feet at any distance: the R10 charge is seen from far down the hall (design D6a).
      enabled: footsOn,
      forcePlant,
      dt,
      // Standing up out of a captured rise, the feet lock in over the plant rate rather than snapping flat (infected-floor-mocap D1).
      ...(this.footEaseIn ? { easeIn: true } : {}),
      // Shot off its feet, the planted feet let go over the release rate as it falls (infected-floor-mocap D4).
      ...(this.state === 'falling' ? { easeOut: true } : {}),
      // The blade creature holds each planted foot where it landed, through corners and changes of speed (design D6a).
      ...(this.blade
        ? { ankleHeight: this.blade.ankleHeight, holdPlanted: 0.45 }
        : { ankleHeight: this.restAnkleHeight, ...(this.holdFeet > 0 ? { holdPlanted: this.holdFeet, releaseOverstretch: true } : {}) }),
    });
    if (footsOn) this.footEaseIn = false;

    if (this.speed <= 0.1) {
      const doHands = (this.handTargets.L !== null && this.limbAttached('L', true)) || (this.handTargets.R !== null && this.limbAttached('R', true));
      if (doHands) {
        if (!solved) this.group.updateMatrixWorld(true);
        for (const s of ['L', 'R'] as const) {
          const target = this.handTargets[s];
          const weight = THREE.MathUtils.clamp(this.handTargetWeights[s], 0, 1);
          if (!target || weight <= 1e-4 || !this.limbAttached(s, true)) continue;
          const x = s === 'L' ? -1 : 1;
          this.group.localToWorld(this.ikPole.set(x * 0.7, 0.9, 0.8));
          solveTwoBone(this.bones[`upperArm_${s}`], this.bones[`foreArm_${s}`], this.bones[`hand_${s}`], target, this.ikPole, weight);
          solved = true;
        }
      }
    }
    if (solved) this.group.updateMatrixWorld(true);
  }
}
