import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { GoreSystem } from '../actors/gore.ts';
import { Humanoid, type HumanoidContext } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { FINGER_NAMES } from '../actors/handPhysics.ts';
import { solveTwoBone } from '../actors/ik.ts';
import type { CinematicBody, TopsideCallScene } from '../data/types/cinematic.ts';
import type { Emote } from '../data/types/dialogue.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { dequantizeForTransform } from '../render/gltf.ts';
import type { CinematicStage } from './player.ts';
import type { SceneAssets } from './topsideCallAssets.ts';
import { PhoneProp, TabletProp } from './topsideCallProps.ts';
import type { ActorMove, ActorView, CameraSample } from './timeline.ts';
import type { FeedSample, PhoneSample } from './topsideCallTimeline.ts';

/**
 * The post-credits scene's set (openspec post-credits-two-weeks-before D5, D6; post-credits-topside-call D2, D3): the loft,
 * its light rig, the masked man, and the phone and tablet on the coffee table. No renderer of its own, except to bake the
 * shoji's lattice maps once (`bakeLattice`).
 */

/** The loft's glowing surfaces (paper, lanterns, ceiling strip) share this material. */
const GLOW_MATERIAL = 'Material.005';
/**
 * The dark walls' material. Their faces point out of the room, and shot B's camera stands just behind the painting wall
 * (design D6), so they are drawn only from the side the room sees. The file marks every material double-sided, which
 * would put that wall in front of the lens.
 */
const WALL_MATERIAL = 'Material.003';

const PAPER = 0xffe2bf;
const WARM = 0xffd2a0;
const LANTERN = 0xffa95a;

type Point = readonly [number, number, number];

/** The paper's own soft glow, facing into the room, in nits. */
const AREA_LIGHTS: ReadonlyArray<{ colour: number; nits: number; width: number; height: number; at: Point; facing: Point }> = [
  { colour: PAPER, nits: 1, width: 5.5, height: 3.1, at: [0.03, 1.86, 2.53], facing: [0.03, 1.86, 0] }, // the shoji wall
  { colour: PAPER, nits: 1, width: 1.1, height: 3.1, at: [-2.76, 1.86, -2.4], facing: [0, 1.86, -2.4] }, // the tall shoji
  { colour: WARM, nits: 4, width: 5.7, height: 1.05, at: [0, 3.42, -2.65], facing: [0, 0, -2.65] }, // the ceiling strip
];

/**
 * Light from outside, in through each shoji: a spot behind it whose light is patterned by the shoji itself (its paper lets
 * light through, its lattice does not). `panel` picks the shoji's triangles out of the glowing mesh by their vertices.
 */
const SHOJI_SPOTS: ReadonlyArray<{ candela: number; angle: number; at: Point; aim: Point; panel: (x: number, y: number, z: number) => boolean }> = [
  { candela: 320, angle: 0.78, at: [0, 2.9, 5.95], aim: [-0.3, 0.9, -1], panel: (_x, _y, z) => Math.abs(z - 2.55) < 0.03 },
  { candela: 200, angle: 0.62, at: [-5.38, 2.6, -2.35], aim: [-0.4, 0.7, -2.35], panel: (x) => Math.abs(x + 2.78) < 0.03 },
];

const LANTERNS: ReadonlyArray<{ candela: number; at: Point }> = [
  { candela: 1.6, at: [0.94, 0.72, -2.41] },
  { candela: 1.2, at: [-2.5, 0.92, 1.8] },
];

/**
 * The wall the source loft leaves open at +X (design D4, D6), closing the room for shot B. Its own copy of the wall
 * material faces into the room, and it covers the other walls' height (0.26-3.45) and the room's depth.
 */
const FOURTH_WALL = { width: 6.4, height: 3.2, at: [2.86, 1.857, 0] as Point };

/**
 * The coffee table (topside-call D3, D6): the loft puts it 0.84 m in front of the seat, beyond the reach of a man on the
 * couch, so the stage brings it this far toward him (+z to -z), with what stands on it: the pot and plate (picked out of
 * the shared dressing mesh by where they are) and the plant. Its top is at y 0.42; its near edge ends up at z -1.58, its base (0.19 m in from the edge) just clear of his toes.
 */
export const TABLE = { material: 'Material.009', plant: 'Material.012', dressing: 'Material.006', shift: -0.45, top: 0.4215, near: -1.13 } as const;
/** Where the dressing on the table is, before the move: over its top, below head height. */
const ON_TABLE = (x: number, y: number, z: number): boolean => x > -1.1 && x < 0.21 && z > -1.14 && z < 0.75 && y > 0.41 && y < 1.1;

/** Area lights cast no shadows: a soft spot under the strip puts the bodies on the couch and floor. */
const STRIP_SHADOW = { candela: 6, at: [-0.2, 3.35, -2.3] as Point, aim: [-0.2, 0, -1.6] as Point };

/** Nobody is hurt here, and an unhurt body never calls on its gore: the two are given none (no blood textures made). */
const NO_GORE = {} as GoreSystem;

const LATTICE_SIZE = 1024;
const STEP = 1 / 30;
/** Steps that settle a pose, its look and its hands before anything is seen (at the start, and on a cut that changes a pose). */
const SETTLE_STEPS = 90;
/** Eye height of the look layer standing (animator.ts), before a pose's pelvis drop. */
const EYE_HEIGHT = 1.55;

/** A lifted hand's fingers are fully spread from this high, metres. */
const SPREAD_LIFT = 0.06;
/** How far each finger swings from the others fully spread, radians about its splay axis (+ toward the thumb), thumb first. */
const SPREAD = [0.18, 0.14, 0, -0.12, -0.22] as const;
/**
 * The right index finger in the reach to the phone (topside-call D6, D7; fix-topside-body D4): the pointing hand shape
 * holds it straight over the phone (raised by `raise` degrees at its knuckle on top of that), and a tap curls it down by
 * the move's degrees, shared over its three joints.
 */
const TAP = { pose: 'sitLeanReach', raise: 0, share: [0.55, 0.3, 0.15] } as const;

/** Where a hand's fingers run in its own frame (fix-topside-body D2). */
const FINGERS = new THREE.Vector3(0, -1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

/** A hand's place in the room (fix-topside-body D2): see `staging.cast.<actor>.body.hands` in data/types/cinematic.ts. */
interface HandPlace {
  at: THREE.Vector3;
  pole: THREE.Vector3;
  aim: THREE.Vector3 | null;
  palm: THREE.Vector3;
}

/** The renderer calls the lattice maps need. */
export type LatticeRenderer = Pick<THREE.WebGLRenderer, 'setRenderTarget' | 'render'>;

export class TopsideCallStage implements CinematicStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.03, 30);
  readonly topside: Humanoid;
  /** On the coffee table (design D3). */
  readonly phone: PhoneProp;
  readonly tablet: TabletProp;
  private readonly poses = new PoseLibrary(loadPoseFile(posesJson));
  private readonly glow: THREE.Mesh;
  private readonly fourthWall: THREE.Mesh;
  private readonly lights: THREE.Light[] = [];
  private readonly shojiSpots: THREE.SpotLight[] = [];
  private readonly lattice: THREE.WebGLRenderTarget[] = [];
  private pose: string;
  /** Topside's head leans forward this many degrees on top of his pose. */
  headTilt = 0;
  /** Topside's set movement now (design D7), on top of his pose and look. */
  move: Readonly<ActorMove> = { turn: 0, tilt: 0, nod: 0, lift: 0, tap: 0 };
  private readonly elbow = new THREE.Vector3();
  private readonly reach = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly parentTurn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  /** Topside's left fingers at their base, each with the axis it spreads about. */
  private readonly fingers: Array<{ bone: THREE.Object3D; axis: THREE.Vector3; spread: number }> = [];
  /** His right index finger, knuckle first, each with the axis it curls about. */
  private readonly tapper: Array<{ bone: THREE.Object3D; axis: THREE.Vector3 }> = [];
  /** Bones moved on top of the pose in the last step, as the body left them. */
  private readonly moved: Array<{ bone: THREE.Object3D; was: THREE.Quaternion }> = [];
  private disposed = false;
  /** His look's limit and his hands' places (fix-topside-body D2, D3), or null to leave his pose and look alone. */
  private readonly body: CinematicBody | null;
  private readonly hands: Record<'L' | 'R', HandPlace | null> = { L: null, R: null };
  /**
   * Each hand's palm normal in its own frame: the way its index finger curls (curl axis x fingers). A hand's fingers run
   * along its -y, the way an arm hangs at rest.
   */
  private readonly palm: Record<'L' | 'R', THREE.Vector3 | null> = { L: null, R: null };
  private readonly wantBasis = new THREE.Matrix4();
  private readonly ownBasis = new THREE.Matrix4();
  /** The head's facing and up in the room, and the up it would have held level. */
  private readonly facing = new THREE.Vector3();
  private readonly headUp = new THREE.Vector3();
  private readonly levelUp = new THREE.Vector3();
  private readonly roll = new THREE.Quaternion();
  private readonly parentInverse = new THREE.Quaternion();
  /** The pot and plate, moved with the table (`moveTable`). */
  private tableDressing: THREE.Mesh | null = null;

  constructor(assets: Pick<SceneAssets, 'loft' | 'bodies' | 'mocap' | 'video'>, staging: TopsideCallScene['staging'], firstPose: string) {
    RectAreaLightUniformsLib.init();
    this.scene.background = new THREE.Color(0x020202);
    let glow: THREE.Mesh | null = null;
    let wall: THREE.Material | null = null;
    assets.loft.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const material = mesh.material as THREE.Material;
      if (material.name === GLOW_MATERIAL) glow = mesh;
      if (material.name === WALL_MATERIAL) {
        wall = material;
        material.side = THREE.BackSide;
        material.shadowSide = THREE.DoubleSide; // light is stopped as before
      }
    });
    if (!glow) throw new Error(`topside call: the loft has no "${GLOW_MATERIAL}" mesh`);
    if (!wall) throw new Error(`topside call: the loft has no "${WALL_MATERIAL}" material`);
    this.glow = glow;
    this.glow.castShadow = false; // the paper passes light; the lanterns' own lights sit inside them
    this.scene.add(assets.loft);
    this.moveTable(assets.loft);
    // A plane faces +z: turned to face -x, into the room. It shares the loft's textures, which the assets free.
    const inward = (wall as THREE.Material).clone();
    inward.name = 'fourth wall';
    inward.side = THREE.FrontSide;
    this.fourthWall = new THREE.Mesh(new THREE.PlaneGeometry(FOURTH_WALL.width, FOURTH_WALL.height), inward);
    this.fourthWall.position.fromArray(FOURTH_WALL.at);
    this.fourthWall.rotation.y = -Math.PI / 2;
    this.fourthWall.castShadow = true;
    this.fourthWall.receiveShadow = true;
    this.scene.add(this.fourthWall);
    this.addLights();
    this.phone = new PhoneProp(staging.props.phone);
    this.tablet = new TabletProp(staging.props.tablet, assets.video);
    this.scene.add(this.phone.group, this.tablet.group);

    const ctx: HumanoidContext = { poses: this.poses, gore: NO_GORE, bodyModels: assets.bodies, mocap: assets.mocap };
    this.pose = firstPose;
    // His motion profile turns his speech arm gestures off: they would lift his arms off the couch (D7).
    this.topside = new Humanoid({ seed: 'topside', outfit: 'crew', model: 'topside', profile: 'topside', height: 1.83, role: 'npc', pose: firstPose }, ctx);
    const mark = staging.cast.topside;
    if (!mark) throw new Error('topside call: the staging has no "topside"');
    this.topside.group.position.fromArray(mark.position);
    this.topside.setHeading(THREE.MathUtils.degToRad(mark.yaw));
    this.scene.add(this.topside.group);
    this.body = mark.body ?? null;
    if (this.body) this.topside.lookDownMax = THREE.MathUtils.degToRad(this.body.lookDown);
    this.placeHandsFor(firstPose);
    for (const def of assets.bodies.get('topside')!.handBones) {
      if (def.kind === 'finger' && def.side === 'R' && def.finger === 'index') {
        const bone = this.topside.group.getObjectByName(def.name);
        if (bone) this.tapper[def.phalanx - 1] = { bone, axis: new THREE.Vector3().fromArray(def.curlAxis).normalize() };
      }
      if (def.kind === 'finger' && def.finger === 'index' && def.phalanx === 1) {
        this.palm[def.side] = new THREE.Vector3().fromArray(def.curlAxis).normalize().cross(FINGERS).normalize();
      }
      if (def.kind !== 'finger' || def.side !== 'L' || def.phalanx !== 1) continue;
      const bone = this.topside.group.getObjectByName(def.name);
      if (bone) this.fingers.push({ bone, axis: new THREE.Vector3().fromArray(def.splayAxis).normalize(), spread: SPREAD[FINGER_NAMES.indexOf(def.finger)]! });
    }
  }

  /**
   * Bring the coffee table and what stands on it toward the couch (`TABLE`). The pot and plate share a mesh with the
   * rest of the room's dressing, so their triangles move to a mesh of their own (freed with the stage).
   */
  private moveTable(loft: THREE.Object3D): void {
    const meshes: THREE.Mesh[] = [];
    loft.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
    const named = (name: string): THREE.Mesh | undefined => meshes.find((m) => (m.material as THREE.Material).name === name);
    const table = named(TABLE.material);
    if (!table) throw new Error(`topside call: the loft has no "${TABLE.material}" table`);
    const shift = (o: THREE.Object3D): void => {
      o.updateWorldMatrix(true, false);
      const at = o.getWorldPosition(new THREE.Vector3());
      at.z += TABLE.shift;
      o.position.copy(o.parent!.worldToLocal(at));
    };
    shift(table);
    const plant = named(TABLE.plant);
    if (plant) shift(plant);
    const dressing = named(TABLE.dressing);
    if (!dressing) return;
    dressing.updateWorldMatrix(true, false);
    const geometry = dressing.geometry;
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const corners = index ? index.count : position.count;
    const vertex = (k: number): number => (index ? index.getX(k) : k);
    const v = new THREE.Vector3();
    const on: number[] = [];
    const off: number[] = [];
    for (let k = 0; k + 2 < corners; k += 3) {
      const triangle = [vertex(k), vertex(k + 1), vertex(k + 2)];
      const all = triangle.every((i) => {
        v.fromBufferAttribute(position, i).applyMatrix4(dressing.matrixWorld);
        return ON_TABLE(v.x, v.y, v.z);
      });
      (all ? on : off).push(...triangle);
    }
    if (on.length === 0) return;
    const moved = new THREE.Mesh(geometry.clone().setIndex(on), dressing.material);
    moved.name = 'table dressing';
    moved.castShadow = true;
    moved.receiveShadow = true;
    moved.position.copy(dressing.position);
    moved.quaternion.copy(dressing.quaternion);
    moved.scale.copy(dressing.scale);
    dressing.parent!.add(moved);
    shift(moved);
    geometry.setIndex(off);
    this.tableDressing = moved;
  }

  private add<T extends THREE.Light>(light: T, at: Point): T {
    light.position.fromArray(at);
    this.lights.push(light);
    this.scene.add(light);
    return light;
  }

  private spot(colour: number, candela: number, angle: number, penumbra: number, at: Point, aim: Point, mapSize: number, radius: number, bias: number): THREE.SpotLight {
    const spot = this.add(new THREE.SpotLight(colour, candela, 0, angle, penumbra, 2), at);
    spot.target.position.fromArray(aim);
    this.scene.add(spot.target);
    spot.castShadow = true;
    spot.shadow.mapSize.set(mapSize, mapSize);
    spot.shadow.radius = radius;
    spot.shadow.bias = bias;
    return spot;
  }

  private addLights(): void {
    // Night: almost nothing but what the room's own lights give.
    this.add(new THREE.HemisphereLight(0x8090a0, 0x100c08, 0.06), [0, 1, 0]);
    for (const a of AREA_LIGHTS) this.add(new THREE.RectAreaLight(a.colour, a.nits, a.width, a.height), a.at).lookAt(...a.facing);
    for (const s of SHOJI_SPOTS) {
      const spot = this.spot(PAPER, s.candela, s.angle, 0.25, s.at, s.aim, 2048, 3, -0.0004);
      spot.shadow.camera.near = 0.5;
      spot.shadow.camera.far = 20;
      this.shojiSpots.push(spot);
    }
    for (const l of LANTERNS) {
      const light = this.add(new THREE.PointLight(LANTERN, l.candela, 0, 2), l.at);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.radius = 4;
      light.shadow.bias = -0.002;
      light.shadow.camera.near = 0.14; // outside the lantern's own box
    }
    this.spot(WARM, STRIP_SHADOW.candela, 1, 0.9, STRIP_SHADOW.at, STRIP_SHADOW.aim, 2048, 6, -0.0005);
  }

  /** Render each shoji's paper, as seen from its spot through the spot's shadow projection, into the spot's light map. */
  bakeLattice(renderer: LatticeRenderer): void {
    const paper = (this.glow.material as THREE.MeshStandardMaterial).map;
    this.glow.updateWorldMatrix(true, false);
    const room = dequantizeForTransform(this.glow.geometry.clone()).applyMatrix4(this.glow.matrixWorld);
    const position = room.getAttribute('position');
    const index = room.getIndex();
    const corners = index ? index.count : position.count;
    const vertex = (k: number): number => (index ? index.getX(k) : k);
    const material = new THREE.MeshBasicMaterial({ map: paper, side: THREE.DoubleSide });
    try {
      SHOJI_SPOTS.forEach((s, i) => {
        const kept: number[] = [];
        for (let k = 0; k + 2 < corners; k += 3) {
          const triangle = [vertex(k), vertex(k + 1), vertex(k + 2)];
          if (triangle.every((v) => s.panel(position.getX(v), position.getY(v), position.getZ(v)))) kept.push(...triangle);
        }
        if (kept.length === 0) throw new Error(`topside call: shoji ${i} has no triangles in the loft`);
        const panel = room.clone().setIndex(kept);
        const only = new THREE.Scene();
        only.background = new THREE.Color(0x000000);
        only.add(new THREE.Mesh(panel, material));
        const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(s.angle) * 2, 1, 0.5, 20);
        camera.position.fromArray(s.at);
        camera.lookAt(...s.aim);
        const target = new THREE.WebGLRenderTarget(LATTICE_SIZE, LATTICE_SIZE, { colorSpace: THREE.SRGBColorSpace });
        this.lattice.push(target);
        renderer.setRenderTarget(target);
        renderer.render(only, camera);
        renderer.setRenderTarget(null);
        this.shojiSpots[i]!.map = target.texture;
        panel.dispose();
      });
    } finally {
      renderer.setRenderTarget(null);
      room.dispose();
      material.dispose();
    }
  }

  /**
   * Topside as a shot has him: its pose, switched with no blend, and the point his head turns to (with none he faces the
   * way he sits). The cut hides both: the body settles into them before it is seen.
   */
  cut(topside: ActorView): void {
    const posed = topside.pose !== this.pose;
    if (posed) {
      this.pose = topside.pose;
      this.topside.setPose(topside.pose, 0);
      this.placeHandsFor(topside.pose);
    }
    // A cleared look target alone leaves an NPC's idle gaze wandering up to 10 degrees, so "none" is a point far ahead.
    const look = topside.look ? new THREE.Vector3().fromArray(topside.look) : this.ahead();
    // A new look target turns his head and shoulders, which carries a hand resting on the table along: that happens across
    // the cut too (topside-call D6).
    const looked = !this.topside.lookTarget || !look.equals(this.topside.lookTarget);
    this.topside.lookTarget = look;
    if (posed || looked) for (let i = 0; i < SETTLE_STEPS; i++) this.stepTopside(STEP);
  }

  /** A point level with Topside's eyes, 20 m the way he faces. */
  private ahead(): THREE.Vector3 {
    const { position } = this.topside.group;
    const heading = this.topside.heading;
    const eye = EYE_HEIGHT + Math.min(0, this.poses.get(this.pose).pelvis.y);
    return new THREE.Vector3(position.x - Math.sin(heading) * 20, position.y + eye, position.z - Math.cos(heading) * 20);
  }

  /** The body, settled into its pose and look. */
  settle(): void {
    for (let i = 0; i < SETTLE_STEPS; i++) this.update(STEP);
  }

  private stepTopside(dt: number): void {
    // Handed back as they were first, so what is laid on top never adds up (a body need not rewrite every bone).
    // Last first: a bone moved twice (levelled, then nodded) goes back to the pose's own turn.
    for (let i = this.moved.length - 1; i >= 0; i--) this.moved[i]!.bone.quaternion.copy(this.moved[i]!.was);
    this.moved.length = 0;
    this.topside.update(dt, this.camera.position);
    this.placeHands();
    this.levelHead();
    this.moveHead();
    if (this.move.lift > 0) this.liftHand(this.move.lift);
    if (this.pose === TAP.pose) this.tapFinger(this.move.tap);
  }

  /** The hand places the data gives `pose` (fix-topside-body D2). */
  private placeHandsFor(pose: string): void {
    for (const side of ['L', 'R'] as const) {
      const place = this.body?.hands[pose]?.[side];
      const vec = (v: readonly number[] | undefined): THREE.Vector3 | null => (v ? new THREE.Vector3().fromArray(v) : null);
      this.hands[side] = place ? { at: vec(place.at)!, pole: vec(place.pole)!, aim: vec(place.aim), palm: vec(place.palm)?.normalize() ?? DOWN } : null;
    }
  }

  /**
   * Each placed hand's wrist onto its place, the arm bending at the elbow toward its pole (fix-topside-body D2). A hand
   * with an aim is then laid along it; one without keeps its turn against the forearm from the pose and the hand solver.
   * The fingers keep the hand solver's shape either way.
   */
  private placeHands(): void {
    const bones = this.topside.bones;
    for (const side of ['L', 'R'] as const) {
      const place = this.hands[side];
      if (!place) continue;
      this.remember(bones[`upperArm_${side}`]);
      this.remember(bones[`foreArm_${side}`]);
      solveTwoBone(bones[`upperArm_${side}`], bones[`foreArm_${side}`], bones[`hand_${side}`], place.at, place.pole);
      if (place.aim) this.aimHand(side, place.aim, place.palm);
    }
  }

  /** Turn a hand so its fingers reach toward `aim` with its palm facing `palm`, as a hand laid on what is under it. */
  private aimHand(side: 'L' | 'R', aim: THREE.Vector3, palmWant: THREE.Vector3): void {
    const palm = this.palm[side];
    if (!palm) return;
    const hand = this.topside.bones[`hand_${side}`];
    hand.getWorldPosition(this.elbow);
    const fingers = this.reach.subVectors(aim, this.elbow).normalize();
    // The palm's facing, less what of it runs along the fingers.
    const down = this.facing.copy(palmWant).addScaledVector(fingers, -fingers.dot(palmWant)).normalize();
    this.wantBasis.makeBasis(fingers, down, this.headUp.crossVectors(fingers, down));
    const across = this.levelUp.crossVectors(FINGERS, palm);
    this.ownBasis.makeBasis(FINGERS, palm, across).transpose();
    // The hand's turn in the room, then in its parent's frame.
    this.turn.setFromRotationMatrix(this.wantBasis.multiply(this.ownBasis));
    hand.parent!.getWorldQuaternion(this.parentTurn);
    this.remember(hand).quaternion.copy(this.parentTurn.invert().multiply(this.turn));
  }

  /**
   * Turn the head about its own facing until it sits level (fix-topside-body D3): a look that turns a head bowed over a
   * leaning trunk would otherwise cant it toward a shoulder. The set movements' tilt comes after, on top.
   */
  private levelHead(): void {
    const head = this.topside.bones.head;
    head.updateWorldMatrix(true, false);
    head.getWorldQuaternion(this.turn);
    this.facing.set(0, 0, -1).applyQuaternion(this.turn);
    this.headUp.set(0, 1, 0).applyQuaternion(this.turn);
    this.levelUp.copy(TopsideCallStage.UP).addScaledVector(this.facing, -this.facing.dot(TopsideCallStage.UP));
    if (this.levelUp.lengthSq() < 1e-4) return; // facing straight up or down: no level to find
    this.levelUp.normalize();
    const cos = this.headUp.dot(this.levelUp);
    const angle = Math.atan2(this.headUp.cross(this.levelUp).dot(this.facing), cos);
    if (Math.abs(angle) < 1e-4) return;
    // The same turn in the head's parent's frame: parent⁻¹ · roll · parent · head.
    head.parent!.getWorldQuaternion(this.parentTurn);
    this.roll.setFromAxisAngle(this.facing, angle).premultiply(this.parentInverse.copy(this.parentTurn).invert()).multiply(this.parentTurn);
    this.remember(head).quaternion.premultiply(this.roll);
  }

  /** `bone`, about to be moved on top of the pose. */
  private remember<T extends THREE.Object3D>(bone: T): T {
    this.moved.push({ bone, was: bone.quaternion.clone() });
    return bone;
  }

  /** The close-up's lean and the set movements' turn, cock and nod. Forward (toward the lens) is -x, left is +y and +z. */
  private moveHead(): void {
    const { turn, tilt, nod } = this.move;
    const forward = this.headTilt + nod;
    if (forward === 0 && turn === 0 && tilt === 0) return;
    const rad = THREE.MathUtils.degToRad;
    this.euler.set(rad(-forward), rad(turn), rad(tilt));
    this.remember(this.topside.bones.head).quaternion.multiply(this.turn.setFromEuler(this.euler));
  }

  /** Hold the right index finger up off the phone, and curl it down by `tap` degrees onto it. */
  private tapFinger(tap: number): void {
    TAP.share.forEach((share, i) => {
      const joint = this.tapper[i];
      if (!joint) return;
      const degrees = (i === 0 ? TAP.raise : 0) + tap * share;
      this.remember(joint.bone).quaternion.multiply(this.turn.setFromAxisAngle(joint.axis, THREE.MathUtils.degToRad(degrees)));
    });
  }

  /** Raise the left hand about `lift` metres off the armrest, pivoting at the elbow, and spread its fingers. */
  private liftHand(lift: number): void {
    const forearm = this.topside.bones.foreArm_L;
    forearm.updateWorldMatrix(true, true);
    this.elbow.setFromMatrixPosition(forearm.matrixWorld);
    this.reach.setFromMatrixPosition(this.topside.bones.hand_L.matrixWorld).sub(this.elbow);
    const angle = lift / Math.max(0.1, Math.hypot(this.reach.x, this.reach.z));
    // The axis that swings the forearm up, in the room; then the same swing in the upper arm's frame.
    this.turn.setFromAxisAngle(this.reach.cross(TopsideCallStage.UP).normalize(), angle);
    forearm.parent!.getWorldQuaternion(this.parentTurn);
    this.turn.multiply(this.parentTurn).premultiply(this.parentTurn.invert());
    this.remember(forearm).quaternion.premultiply(this.turn);
    const open = Math.min(1, lift / SPREAD_LIFT);
    for (const f of this.fingers) this.remember(f.bone).quaternion.premultiply(this.turn.setFromAxisAngle(f.axis, f.spread * open));
  }

  /** Advance the body `dt` seconds (at most a frame's worth). */
  update(dt: number): void {
    this.stepTopside(dt);
  }


  /** A line starts: the speaker's jaw and gestures act it for `seconds` (speech-acting). */
  speak(speaker: string, text: string, emote: Emote | null, seconds: number, id: string): void {
    // Hale is a voice on the phone (topside-call D2): only the masked man has a body to act a line.
    if (speaker === 'topside') this.topside.speak(text, emote, seconds, id);
  }

  /** The phone and the tablet at scene time `t`, as the timeline has them. */
  props(phone: PhoneSample, feed: FeedSample | null, t: number): void {
    this.phone.update(phone, t);
    this.tablet.update(feed, t);
  }

  setCamera(sample: CameraSample, aspect: number): void {
    const camera = this.camera;
    camera.position.fromArray(sample.position);
    camera.lookAt(...sample.target);
    camera.fov = sample.fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  /**
   * Free the bodies, the fourth wall, the lights' shadow maps and the lattice maps. The loft and body models belong to
   * the assets.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.topside.dispose();
    this.phone.dispose();
    this.tablet.dispose();
    this.tableDressing?.geometry.dispose();
    this.tableDressing?.removeFromParent();
    this.fourthWall.geometry.dispose();
    (this.fourthWall.material as THREE.Material).dispose();
    for (const light of this.lights) light.dispose();
    for (const target of this.lattice) target.dispose();
    this.scene.clear();
  }
}
