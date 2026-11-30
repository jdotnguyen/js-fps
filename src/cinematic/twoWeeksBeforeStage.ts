import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { CAST } from '../actors/castLooks.ts';
import type { GoreSystem } from '../actors/gore.ts';
import { Humanoid, type HumanoidContext } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { FINGER_NAMES } from '../actors/handPhysics.ts';
import type { CinematicScene } from '../data/types/cinematic.ts';
import type { Emote } from '../data/types/dialogue.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { dequantizeForTransform } from '../render/gltf.ts';
import type { SceneAssets } from './twoWeeksBeforeAssets.ts';
import type { CameraSample, ShotView, TopsideMove } from './twoWeeksBeforeTimeline.ts';

/**
 * The post-credits scene's set (openspec post-credits-two-weeks-before D5, D6): the loft, its light rig and the two men.
 * No renderer of its own, except to bake the shoji's lattice maps once (`bakeLattice`).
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

/**
 * Hale's face (eyes to nose bridge) in his head bone's own frame: forward is -z. Measured on his model as the nearest
 * fifth of the head's skin to the reverse shot's camera, through all four cuts to it (task 4.5).
 */
const HALE_FACE = new THREE.Vector3(0, 0.04, -0.124);

/** A lifted hand's fingers are fully spread from this high, metres. */
const SPREAD_LIFT = 0.06;
/** How far each finger swings from the others fully spread, radians about its splay axis (+ toward the thumb), thumb first. */
const SPREAD = [0.18, 0.14, 0, -0.12, -0.22] as const;

/** The renderer calls the lattice maps need. */
export type LatticeRenderer = Pick<THREE.WebGLRenderer, 'setRenderTarget' | 'render'>;

export class TwoWeeksStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.03, 30);
  readonly topside: Humanoid;
  readonly hale: Humanoid;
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
  move: Readonly<TopsideMove> = { turn: 0, tilt: 0, nod: 0, lift: 0 };
  private readonly headAt = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly reach = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly parentTurn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  /** Topside's left fingers at their base, each with the axis it spreads about. */
  private readonly fingers: Array<{ bone: THREE.Object3D; axis: THREE.Vector3; spread: number }> = [];
  /** Bones moved on top of the pose in the last step, as the body left them. */
  private readonly moved: Array<{ bone: THREE.Object3D; was: THREE.Quaternion }> = [];
  private disposed = false;

  constructor(assets: Pick<SceneAssets, 'loft' | 'bodies' | 'mocap'>, staging: CinematicScene['staging'], firstPose: string) {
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
    if (!glow) throw new Error(`two weeks before: the loft has no "${GLOW_MATERIAL}" mesh`);
    if (!wall) throw new Error(`two weeks before: the loft has no "${WALL_MATERIAL}" material`);
    this.glow = glow;
    this.glow.castShadow = false; // the paper passes light; the lanterns' own lights sit inside them
    this.scene.add(assets.loft);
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

    const ctx: HumanoidContext = { poses: this.poses, gore: NO_GORE, bodyModels: assets.bodies, mocap: assets.mocap };
    this.pose = firstPose;
    // His motion profile turns his speech arm gestures off: they would lift his arms off the couch (D7).
    this.topside = new Humanoid({ seed: 'topside', outfit: 'crew', model: 'topside', profile: 'topside', height: 1.83, role: 'npc', pose: firstPose }, ctx);
    this.hale = new Humanoid({ ...CAST['hale']!, role: 'npc', pose: 'idle' }, ctx);
    for (const [body, mark] of [[this.topside, staging.topside], [this.hale, staging.hale]] as const) {
      body.group.position.fromArray(mark.position);
      body.setHeading(THREE.MathUtils.degToRad(mark.yaw));
      this.scene.add(body.group);
    }
    for (const def of assets.bodies.get('topside')!.handBones) {
      if (def.kind !== 'finger' || def.side !== 'L' || def.phalanx !== 1) continue;
      const bone = this.topside.group.getObjectByName(def.name);
      if (bone) this.fingers.push({ bone, axis: new THREE.Vector3().fromArray(def.splayAxis).normalize(), spread: SPREAD[FINGER_NAMES.indexOf(def.finger)]! });
    }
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
        if (kept.length === 0) throw new Error(`two weeks before: shoji ${i} has no triangles in the loft`);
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
   * Topside as a shot has him: its pose, switched with no blend (the cut hides it, and the body settles before it is
   * seen), and the point his head turns to. With none he faces the way he sits.
   */
  cut(topside: ShotView['topside']): void {
    const changed = topside.pose !== this.pose;
    if (changed) {
      this.pose = topside.pose;
      this.topside.setPose(topside.pose, 0);
    }
    // A cleared look target alone leaves an NPC's idle gaze wandering up to 10 degrees, so "none" is a point far ahead.
    this.topside.lookTarget = topside.look ? new THREE.Vector3().fromArray(topside.look) : this.ahead();
    if (changed) for (let i = 0; i < SETTLE_STEPS; i++) this.stepTopside(STEP);
  }

  /** A point level with Topside's eyes, 20 m the way he faces. */
  private ahead(): THREE.Vector3 {
    const { position } = this.topside.group;
    const heading = this.topside.heading;
    const eye = EYE_HEIGHT + Math.min(0, this.poses.get(this.pose).pelvis.y);
    return new THREE.Vector3(position.x - Math.sin(heading) * 20, position.y + eye, position.z - Math.cos(heading) * 20);
  }

  /** Both bodies, settled into their poses and looks. */
  settle(): void {
    for (let i = 0; i < SETTLE_STEPS; i++) this.update(STEP);
  }

  private stepTopside(dt: number): void {
    // Handed back as they were first, so what is laid on top never adds up (a body need not rewrite every bone).
    for (const { bone, was } of this.moved) bone.quaternion.copy(was);
    this.moved.length = 0;
    this.topside.update(dt, this.camera.position);
    this.moveHead();
    if (this.move.lift > 0) this.liftHand(this.move.lift);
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

  /** Raise the left hand about `lift` metres off the armrest, pivoting at the elbow, and spread its fingers. */
  private liftHand(lift: number): void {
    const forearm = this.topside.bones.foreArm_L;
    forearm.updateWorldMatrix(true, true);
    this.elbow.setFromMatrixPosition(forearm.matrixWorld);
    this.reach.setFromMatrixPosition(this.topside.bones.hand_L.matrixWorld).sub(this.elbow);
    const angle = lift / Math.max(0.1, Math.hypot(this.reach.x, this.reach.z));
    // The axis that swings the forearm up, in the room; then the same swing in the upper arm's frame.
    this.turn.setFromAxisAngle(this.reach.cross(TwoWeeksStage.UP).normalize(), angle);
    forearm.parent!.getWorldQuaternion(this.parentTurn);
    this.turn.multiply(this.parentTurn).premultiply(this.parentTurn.invert());
    this.remember(forearm).quaternion.premultiply(this.turn);
    const open = Math.min(1, lift / SPREAD_LIFT);
    for (const f of this.fingers) this.remember(f.bone).quaternion.premultiply(this.turn.setFromAxisAngle(f.axis, f.spread * open));
  }

  /** Advance the bodies `dt` seconds (at most a frame's worth). Hale watches the mask. */
  update(dt: number): void {
    this.stepTopside(dt);
    this.hale.lookTarget = this.topside.jointWorld('head', this.headAt);
    this.hale.update(dt, this.camera.position);
  }

  /** Where Hale's face is now: the focus follows it, not the point he stands at (his head moves with his idle and lines). */
  haleFace(out = new THREE.Vector3()): THREE.Vector3 {
    const head = this.hale.bones.head;
    head.updateWorldMatrix(true, false);
    return head.localToWorld(out.copy(HALE_FACE));
  }

  /** A line starts: the speaker's jaw and gestures act it for `seconds` (speech-acting). */
  speak(speaker: string, text: string, emote: Emote | null, seconds: number, id: string): void {
    const body = speaker === 'director' ? this.hale : speaker === 'topside' ? this.topside : null;
    body?.speak(text, emote, seconds, id);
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
    this.hale.dispose();
    this.fourthWall.geometry.dispose();
    (this.fourthWall.material as THREE.Material).dispose();
    for (const light of this.lights) light.dispose();
    for (const target of this.lattice) target.dispose();
    this.scene.clear();
  }
}
