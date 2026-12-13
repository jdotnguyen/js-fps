import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng.ts';
import type { SubDescentScene } from '../data/types/cinematic.ts';
import { createBeamConeGeometry, createExteriorBeamMaterial } from '../render/fx/exterior.ts';
import { SUB_VOLUME } from '../render/fx/personnelSub.ts';
import { canvasTexture } from './subDescentTextures.ts';
import { applyExterior, createWaterDome, EXTERIOR_GLSL, exteriorUniforms, packLamps, WATER_COLOR, WATER_DENSITY, type ExteriorLamp } from '../render/fx/exteriorLight.ts';
import { createOceanLife, type OceanLife } from '../render/fx/oceanLife.ts';

/**
 * The ocean outside the Sub Descent's viewport (openspec ep02-sub-descent-cinematic D5; sub-descent-scene "It opens over
 * his shoulder", "The sub moves through the water", "The shape at the edge of the light"). The transit ride's logic
 * (`transitSeaTunnelRig` in world/kit/transit.ts): the sub stands still at the cabin's origin with its bow lamps and their
 * beams, and the water scrolls past it, up and back along the descent. The water is a loop of segments, each with the
 * trench wall's rock on one side and, in every other one, a school of fish and their plankton (`oceanLife`). A segment
 * that passes out of sight behind wraps round to the far end ahead, re-seeded, and the water's own fog to black
 * (exteriorLight.ts) hides both ends, so nothing is seen to appear, vanish or repeat. Marine snow fills the water in a
 * wrapping box of its own.
 *
 * The scroll gathers speed, cruises, levels off and slows to a stop under Thalassa's moon pool (`DescentPath`), from the
 * scene's cues. Once, the shape slides along the beams' far fringe, on a path of its own beside the sub. Thalassa itself
 * is armed late, still beyond the water's visible distance, and rides in on the scroll until its moon pool stands over
 * the sub, which then rises into it.
 *
 * Coordinates are the cabin's (subDescentCabin.ts): metres, floor at y 0, the hull's axis along x at y 0.95, the bow at -x.
 */

/** Where the water's fog has all but swallowed a surface (`waterFog` reaches 0.995): nothing may appear or vanish nearer. */
export const VISIBLE_DISTANCE = Math.sqrt(-Math.log(0.005)) / WATER_DENSITY;
/** The descent: its pitch below level while cruising, the seconds it takes to level off before the slow, and the speed it starts at, as a share of the cruise. */
export const DESCENT = { pitch: THREE.MathUtils.degToRad(16), level: 6, startSpeed: 0.55 } as const;
/** The loop of water segments, each `length` metres along the descent. */
export const SEGMENTS = { count: 10, length: 10 } as const;
export const LOOP = SEGMENTS.count * SEGMENTS.length;
/** The trench wall: this far to the sub's left (+z), near enough to be seen through the viewport, and its height. */
export const WALL = { side: 5.5, height: 44 } as const;
/** Marine snow: points in a box that wraps about the sub, `along` metres each way down the descent and `across` to the sides. */
const SNOW = { count: 39000, along: 34, across: 12 } as const;

const LAMP = { colour: 0x88ceff, intensity: 42, range: 16, inner: THREE.MathUtils.degToRad(13), outer: THREE.MathUtils.degToRad(24) } as const;

interface LampSpec {
  at: readonly [number, number, number];
  aim: readonly [number, number, number];
  intensity: number;
  range?: number;
  outer?: number;
}
/** The outer pair sweep in across the bow. The centre lamp picks out the deeper trench. */
export const BOW_LAMPS: readonly LampSpec[] = [
  { at: [-2.05, 2.0, 0], aim: [-11, -8, 0.5], intensity: 18 },
  { at: [-2.05, 0.93, 0.72], aim: [-14, 1.35, 0.25], intensity: LAMP.intensity, outer: 0.26 },
  { at: [-2.05, 0.93, -0.72], aim: [-14, 1.35, -0.25], intensity: LAMP.intensity, outer: 0.26 },
  // Dimmer than the bow's: the shape's flank passes about a metre from it, under a porthole the camera looks out through.
  { at: [-1.2, 0.5, 1.35], aim: [-8, -3, 9], intensity: 10, range: 14, outer: THREE.MathUtils.degToRad(20) },
];

/** Thalassa, in its own frame: the cabin's coordinates once the sub has docked, the moon pool over it. */
export const STATION = {
  pool: { x: 0.5, radius: 3.4, underside: 4.6, surface: 8.6 },
  slab: { from: -44, to: 9, half: 24, thickness: 1.4 },
  /** Two habitat modules under the deck ahead, lying across the approach on either side of it, the way ahead open between them. */
  hab: { x: -24, y: 0.9, radius: 3, inner: 4.5, outer: 19 },
} as const;
const STATION_LAMPS: readonly LampSpec[] = [
  { at: [STATION.pool.x, 8.2, 0], aim: [STATION.pool.x, -10, 0], intensity: 40, range: 18, outer: THREE.MathUtils.degToRad(22) },
  { at: [-8, 4.4, 9], aim: [-6, -6, 12], intensity: 30, range: 18 },
  { at: [-8, 4.4, -9], aim: [-6, -6, -12], intensity: 30, range: 18 },
  { at: [-20, 4.4, 0], aim: [-14, -4, 0], intensity: 26, range: 16 },
];

/**
 * The shape (D5, revised 2026-12-03): about 34 m long, its body narrow across (it passes between the sub and the trench
 * wall) and deep. Its body follows `SHAPE_TRACK` like a train on a track, head first: up the portholes' side from behind
 * and below, close along the hull, then across ahead of the bow through the beams and away into the open dark. The
 * track's ends are below and behind the sub, and beyond the beams' reach ahead, where nothing lights it.
 */
export const SHAPE = { length: 34, girth: 3.4, height: 0.62, width: 0.5 } as const;
export const SHAPE_TRACK: ReadonlyArray<readonly [number, number, number]> = [
  [5, -2.2, 3.7],
  [-1.5, -0.5, 3.45],
  [-4.6, -0.3, 2.5],
  [-6.2, -0.6, 0.2],
  [-7.4, -1.4, -3.6],
  [-9.5, -2.4, -10],
  [-12, -3, -16],
]
/** How much slower than its average the shape moves mid-pass (and faster at its ends), 0-1. */
const SHAPE_GLIDE = 0.6;
/** How much a bow beam dims where the shape's body fills it. */
const BEAM_SHADOW = 0.6;
/** How far around the body the snow is pushed, metres. */
const WAKE = 3.2;
const RINGS = 120;
const RADIAL = 24;

/** The shape's body radius `b` metres back from its head (before it is narrowed and flattened). */
export function shapeRadius(b: number): number {
  const u = Math.min(1, Math.max(0, b / SHAPE.length));
  return Math.max(0.05, SHAPE.girth * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7 * (1 - 0.75 * u ** 2) + 0.05) * (1 + 0.035 * Math.sin(b * 1.3));
}

export type DescentCues = { scroll: SubDescentScene['cues']['scroll']; docking: SubDescentScene['cues']['docking']; cut: number };

export function descentCues(scene: Pick<SubDescentScene, 'cues' | 'cut'>): DescentCues {
  return { scroll: scene.cues.scroll, docking: scene.cues.docking, cut: scene.cut };
}

const smooth = (u: number): number => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
};

/** The scroll's speed at `t`, metres a second: gathering to the cruise, cruising, slowing to a stop at the docking. */
export function scrollSpeed(c: DescentCues, t: number): number {
  const { speed, rampUp, slowFrom } = c.scroll;
  if (t >= c.docking.at) return 0;
  if (t >= slowFrom) return speed * (1 - (t - slowFrom) / (c.docking.at - slowFrom)) ** 2;
  if (t >= rampUp) return speed;
  return speed * (DESCENT.startSpeed + (1 - DESCENT.startSpeed) * smooth(t / rampUp));
}

/** The descent's pitch below level at `t`: levelling off over the seconds before the slow. */
export function descentPitch(c: DescentCues, t: number): number {
  return DESCENT.pitch * (1 - smooth((t - (c.scroll.slowFrom - DESCENT.level)) / DESCENT.level));
}

/** Metres the sub has risen into the moon pool at `t`. */
export function riseAt(c: DescentCues, t: number): number {
  return c.docking.rise * smooth((t - c.docking.at) / (c.cut - c.docking.at));
}

/** The cruise's direction down the descent, and the way across it that points up. */
export const ALONG = new THREE.Vector3(-Math.cos(DESCENT.pitch), -Math.sin(DESCENT.pitch), 0);
export const ACROSS = new THREE.Vector3(-Math.sin(DESCENT.pitch), Math.cos(DESCENT.pitch), 0);

/** The sub's way through the water: how far it has moved since the scene's start, sampled finely and read back by time. */
export class DescentPath {
  static readonly STEP = 1 / 120;
  readonly cues: DescentCues;
  private readonly x: Float64Array;
  private readonly y: Float64Array;

  constructor(cues: DescentCues) {
    this.cues = cues;
    const n = Math.ceil(cues.cut / DescentPath.STEP) + 2;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    for (let i = 1; i < n; i++) {
      const mid = (i - 0.5) * DescentPath.STEP;
      const v = scrollSpeed(cues, mid) * DescentPath.STEP;
      const p = descentPitch(cues, mid);
      this.x[i] = this.x[i - 1]! - v * Math.cos(p);
      this.y[i] = this.y[i - 1]! - v * Math.sin(p);
    }
  }

  /** How far the sub has moved since time 0, in the cabin's axes (forward -x, up +y), its rise into the moon pool included. */
  offset(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    if (t <= 0) {
      const v = scrollSpeed(this.cues, 0) * t;
      return out.set(-v * Math.cos(DESCENT.pitch), -v * Math.sin(DESCENT.pitch), 0);
    }
    const f = Math.min(t / DescentPath.STEP, this.x.length - 1.0001);
    const i = Math.floor(f);
    const u = f - i;
    return out.set(this.x[i]! + (this.x[i + 1]! - this.x[i]!) * u, this.y[i]! + (this.y[i + 1]! - this.y[i]!) * u + riseAt(this.cues, t), 0);
  }
}

/** One wrapping stretch of water: its rock and, in every other one, its fish. */
interface Segment {
  index: number;
  group: THREE.Group;
  /** What re-seeding moves: the rock and the life, shifted and turned. */
  content: THREE.Group;
  life: OceanLife | null;
  lifeHolder: THREE.Group;
  lap: number;
}

/** Where segment `index` is at the sub's displacement `offset`: its lap of the loop and its place along the descent. */
export function segmentPlace(index: number, offset: THREE.Vector3): { lap: number; along: number; across: number } {
  const home = (index + 0.5) * SEGMENTS.length - LOOP / 2;
  const raw = home - offset.dot(ALONG);
  const lap = Math.floor((raw + LOOP / 2) / LOOP);
  return { lap, along: raw - lap * LOOP, across: -offset.dot(ACROSS) };
}

/** A cheap seeded noise on a point: smooth enough for rock. */
function rockNoise(x: number, y: number, z: number, seed: number): number {
  const s = (a: number, b: number, c: number): number => Math.sin(a * 1.7 + seed) * Math.cos(b * 1.3 - seed * 0.7) * Math.sin(c * 1.1 + seed * 1.3);
  return s(x, y, z) * 0.6 + s(x * 2.3, y * 2.1, z * 1.9) * 0.3 + s(x * 5.1, y * 4.7, z * 5.3) * 0.1;
}

function lampFrom(spec: LampSpec, colour: number = LAMP.colour): ExteriorLamp {
  const position = new THREE.Vector3(...spec.at);
  const direction = new THREE.Vector3(...spec.aim).sub(position).normalize();
  return { position, direction, color: new THREE.Color(colour), intensity: spec.intensity, range: spec.range ?? LAMP.range, inner: LAMP.inner, outer: spec.outer ?? LAMP.outer };
}

/** The uniform values the ocean writes over (the session's exterior shares them), as they were. */
function keepExteriorUniforms(): () => void {
  const u = exteriorUniforms;
  const water = u.uWaterColor.value.clone();
  const density = u.uWaterDensity.value;
  const count = u.uLampCount.value;
  const pos = u.uLampPos.value.map((v) => v.clone());
  const dir = u.uLampDir.value.map((v) => v.clone());
  const col = u.uLampCol.value.map((v) => v.clone());
  return () => {
    u.uWaterColor.value.copy(water);
    u.uWaterDensity.value = density;
    u.uLampCount.value = count;
    pos.forEach((v, i) => u.uLampPos.value[i]!.copy(v));
    dir.forEach((v, i) => u.uLampDir.value[i]!.copy(v));
    col.forEach((v, i) => u.uLampCol.value[i]!.copy(v));
  };
}

/** What the ocean shows at one moment, from the timeline. */
export interface OceanState {
  /** The shape's pass, 0 (waiting at the far end) to 1 (gone off the near one). */
  shape: number;
  /** Whether Thalassa has been armed. */
  station: boolean;
}

export class DescentOcean {
  /** Everything outside, in the cabin's coordinates. */
  readonly group = new THREE.Group();
  readonly shape = new THREE.Group();
  readonly station = new THREE.Group();
  readonly path: DescentPath;
  readonly segments: Segment[] = [];
  /** The sub's lamps, fixed to it. */
  readonly lamps: ExteriorLamp[];
  private readonly stationLamps: Array<{ home: ExteriorLamp; now: ExteriorLamp }>;
  private readonly dome: THREE.Mesh;
  private readonly snow: THREE.ShaderMaterial;
  private readonly beams: THREE.ShaderMaterial[] = [];
  private readonly lives: OceanLife[] = [];
  private readonly surface: THREE.ShaderMaterial;
  private readonly rock: THREE.Material;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly dockAt = new THREE.Vector3();
  private readonly now = new THREE.Vector3();
  private readonly lampsNow: ExteriorLamp[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly track = new THREE.CatmullRomCurve3(SHAPE_TRACK.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  private readonly shapeParts: Array<{ mesh: THREE.Mesh; straight: Float32Array }> = [];
  private readonly ringFrames = new Float32Array((RINGS + 1) * 12);
  private shapeAt = Number.NaN;
  private restore: (() => void) | null = null;

  constructor(cues: DescentCues) {
    this.group.name = 'descent-ocean';
    this.path = new DescentPath(cues);
    this.path.offset(cues.docking.at, this.dockAt);

    this.dome = createWaterDome(70);
    this.own(this.dome);
    this.dome.name = 'water-dome';
    this.group.add(this.dome);

    this.lamps = BOW_LAMPS.map((spec) => lampFrom(spec));
    for (const lamp of this.lamps) this.addBeam(lamp, this.group, lamp.intensity === LAMP.intensity ? 0.165 : 0.018);

    const rock = this.standard({ color: 0x3b352f, roughness: 0.95, metalness: 0, flatShading: true });
    this.rock = applyExterior(rock);
    this.materials.push(this.rock);
    for (let k = 0; k < SEGMENTS.count; k++) this.segments.push(this.buildSegment(k));

    this.snow = this.snowMaterial();
    const snow = new THREE.Points(this.geometry(this.snowGeometry(new Rng('sub-snow'))), this.snow);
    snow.name = 'marine-snow';
    snow.frustumCulled = false;
    snow.renderOrder = 2;
    this.group.add(snow);

    this.buildShape();
    this.setShape(0);
    this.group.add(this.shape);

    this.stationLamps = STATION_LAMPS.map((spec) => {
      const home = lampFrom(spec, 0xfff4dc);
      return { home, now: { ...home, position: home.position.clone() } };
    });
    this.surface = this.buildStation();
    this.station.visible = false;
    this.group.add(this.station);
    this.update(0, new THREE.Vector3(), { shape: 0, station: false });
  }

  // ---------------------------------------------------------------- the water's segments

  private buildSegment(index: number): Segment {
    const rng = new Rng(`sub-ocean-${index}`);
    const group = new THREE.Group();
    group.name = `ocean-segment-${index}`;
    group.rotation.z = DESCENT.pitch;
    const content = new THREE.Group();
    group.add(content);

    // The trench wall: a rough face to the left of the descent, a little longer than the segment so that neighbours
    // overlap, and a few outcrops standing off it. Local axes: x back along the descent, y across it (up), z to the left.
    const L = SEGMENTS.length + 3;
    const seed = rng.range(0, 100);
    const wall = new THREE.PlaneGeometry(L, WALL.height, 13, 40).toNonIndexed().rotateY(Math.PI);
    const p = wall.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, WALL.side + 0.6 + rockNoise(x * 0.35, y * 0.3, 0, seed) * 1.4 + rockNoise(x * 1.2, y * 1.1, 3, seed) * 0.35);
    }
    wall.translate(0, -4, 0);
    const parts: THREE.BufferGeometry[] = [wall];
    for (let r = 0; r < 6; r++) {
      const g = new THREE.IcosahedronGeometry(1, 2);
      const q = g.getAttribute('position');
      const s = rng.range(0, 100);
      for (let i = 0; i < q.count; i++) {
        const v = new THREE.Vector3(q.getX(i), q.getY(i), q.getZ(i));
        v.multiplyScalar(0.8 + 0.35 * rockNoise(v.x * 1.4, v.y * 1.4, v.z * 1.4, s));
        q.setXYZ(i, v.x, v.y, v.z);
      }
      g.scale(rng.range(1.0, 2.6), rng.range(0.8, 2.0), rng.range(0.8, 1.6));
      g.rotateY(rng.range(-0.4, 0.4));
      // Standing off the wall, never into the sub's own volume (its girth is at most 1.84 m about its centre).
      g.translate(rng.range(-SEGMENTS.length / 2, SEGMENTS.length / 2), rng.range(-16, 8), WALL.side - rng.range(0.2, 1.2));
      parts.push(g);
    }
    for (const g of parts) {
      g.deleteAttribute('uv');
      g.computeVertexNormals();
    }
    const merged = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    const rocks = new THREE.Mesh(this.geometry(merged), this.rock);
    rocks.name = 'trench-rock';
    rocks.userData['skipGtao'] = true;
    content.add(rocks);

    // Fish and their plankton between the sub and the wall, in every other segment (oceanLife.ts): its zone's -z out to the
    // wall, its x along the descent.
    const lifeHolder = new THREE.Group();
    content.add(lifeHolder);
    let life: OceanLife | null = null;
    if (index % 2 === 0) {
      const matrix = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)).setPosition(0, rng.range(-3, 1), 2.8);
      life = createOceanLife([{ matrix, width: 7, depth: 6 }], rng.fork('life'));
      life.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) this.own(o as THREE.Mesh);
      });
      lifeHolder.add(life.group);
      this.lives.push(life);
    }
    this.group.add(group);
    const segment = { index, group, content, life, lifeHolder, lap: Number.NaN };
    return segment;
  }

  /** Lay a segment out afresh for lap `lap`: the same for the same lap, whenever it is drawn (seeking is repeatable). */
  private reseed(segment: Segment, lap: number): void {
    segment.lap = lap;
    const rng = new Rng(`sub-ocean-${segment.index}-${lap}`);
    // Turned end over end about the wall's normal (the wall stays on the left), and slid along it and up or down.
    segment.content.rotation.z = rng.chance(0.5) ? Math.PI : 0;
    segment.content.position.set(rng.range(-2, 2), rng.range(-3, 3), 0);
    // The fish now and then on the open-water side instead, swimming the other way.
    segment.lifeHolder.rotation.y = rng.chance(0.35) ? Math.PI : 0;
    segment.lifeHolder.position.set(rng.range(-2, 2), rng.range(-2, 2), 0);
  }

  // ---------------------------------------------------------------- the shape

  private buildShape(): void {
    // One skin: the body's rings, a pair of broad fins swept down under it and a fluke, laid out straight (head at x 0,
    // tail at +L) and bent onto the track each frame. Never seen whole, only its flank and back in passing.
    const L = SHAPE.length;
    const body = new THREE.BufferGeometry();
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= RINGS; i++) {
      const bb = (i / RINGS) * L;
      const r = shapeRadius(bb);
      for (let j = 0; j <= RADIAL; j++) {
        const a = (j / RADIAL) * Math.PI * 2;
        position.push(bb, Math.cos(a) * r * SHAPE.height, Math.sin(a) * r * SHAPE.width);
        uv.push((i / RINGS) * 6, j / RADIAL);
      }
    }
    for (let i = 0; i < RINGS; i++) {
      for (let j = 0; j < RADIAL; j++) {
        const p = i * (RADIAL + 1) + j;
        const q = p + RADIAL + 1;
        index.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
    body.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    body.setIndex(index);
    const fin = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.deleteAttribute('normal') && g;
    const fins = mergeGeometries([
      fin(new THREE.SphereGeometry(1, 16, 8).scale(4.5, 0.22, 2.2).rotateX(0.6).translate(L * 0.38, -1.2, 1.9)),
      fin(new THREE.SphereGeometry(1, 16, 8).scale(4.5, 0.22, 2.2).rotateX(-0.6).translate(L * 0.38, -1.2, -1.9)),
      fin(new THREE.SphereGeometry(1, 16, 8).scale(2.2, 0.3, 2.0).translate(L, 0, 0)),
    ])!;
    const skinMap = canvasTexture(512, 256, (g, w, h, rng) => drawShapeSkin(g as unknown as CanvasRenderingContext2D, w, h, rng), 'shape-skin');
    skinMap.wrapS = THREE.RepeatWrapping;
    skinMap.wrapT = THREE.RepeatWrapping;
    this.textures.push(skinMap);
    const skin = applyExterior(this.standard({ color: 0xb4bcbe, map: skinMap, roughness: 1, metalness: 0 }));
    this.materials.push(skin);
    for (const [g, name] of [[body, 'shape-body'], [fins, 'shape-fins']] as const) {
      const mesh = new THREE.Mesh(this.geometry(g), skin);
      mesh.name = name;
      mesh.userData['skipGtao'] = true;
      mesh.frustumCulled = false;
      this.shape.add(mesh);
      this.shapeParts.push({ mesh, straight: Float32Array.from(g.getAttribute('position').array as ArrayLike<number>) });
    }
    this.shape.name = 'the-shape';
  }

  /**
   * Where the shape's head is along its track (metres; 0 at the track's first point) `u` of the way through its pass. It
   * moves fastest at the ends, in the dark where nothing sees it, and slowest in the middle, where it crosses the bow:
   * its speed is (1 + SHAPE_GLIDE cos 2πu) times its average.
   */
  shapeHead(u: number): number {
    const x = Math.min(1, Math.max(0, u));
    return (x + (SHAPE_GLIDE * Math.sin(2 * Math.PI * x)) / (2 * Math.PI)) * (this.track.getLength() + SHAPE.length);
  }

  /** A point `s` metres along the shape's track, and its direction there; beyond either end, straight on. */
  private trackAt(s: number, point: THREE.Vector3, tangent: THREE.Vector3): void {
    const length = this.track.getLength();
    const t = Math.min(1, Math.max(0, s / length));
    this.track.getPointAt(t, point);
    this.track.getTangentAt(t, tangent);
    if (s < 0) point.addScaledVector(tangent, s);
    else if (s > length) point.addScaledVector(tangent, s - length);
  }

  /**
   * The shape `u` of the way through its pass: 0 waiting behind and below the sub, 1 gone ahead into the dark. Its body
   * is bent onto the track, each ring `b` metres behind its head; the snow's wake follows its spine, and the bow beams dim
   * where it fills them.
   */
  setShape(u: number): void {
    const head = this.shapeHead(u);
    if (head === this.shapeAt) return;
    this.shapeAt = head;
    const L = SHAPE.length;
    const p = new THREE.Vector3();
    const t = new THREE.Vector3();
    const up = new THREE.Vector3();
    const side = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);
    // Each ring's place and frame along the track.
    for (let i = 0; i <= RINGS; i++) {
      this.trackAt(head - (i / RINGS) * L, p, t);
      up.copy(Y).addScaledVector(t, -t.dot(Y)).normalize();
      side.crossVectors(t, up);
      this.ringFrames.set([p.x, p.y, p.z, t.x, t.y, t.z, up.x, up.y, up.z, side.x, side.y, side.z], i * 12);
    }
    const f = this.ringFrames;
    for (const { mesh, straight } of this.shapeParts) {
      const attr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const out = attr.array as Float32Array;
      for (let v = 0; v < attr.count; v++) {
        const bb = straight[v * 3]!;
        const y = straight[v * 3 + 1]!;
        const z = straight[v * 3 + 2]!;
        const ri = Math.min(RINGS - 1, Math.max(0, Math.floor((bb / L) * RINGS)));
        const k = Math.min(1, Math.max(0, (bb / L) * RINGS - ri));
        const ahead = bb < 0 ? bb : bb > L ? bb - L : 0;
        for (let c = 0; c < 3; c++) {
          const at = (n: number): number => f[ri * 12 + n]! + (f[(ri + 1) * 12 + n]! - f[ri * 12 + n]!) * k;
          // Head to tail runs back along the track: a fin or fluke past either end is carried on straight.
          out[v * 3 + c] = at(c) - at(3 + c) * ahead + at(6 + c) * y + at(9 + c) * z;
        }
      }
      attr.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    }
    // The wake: the spine at six points, and how strong it is (none while it waits or after it has gone).
    for (let n = 0; n < 6; n++) {
      const i = Math.round((n / 5) * RINGS);
      (this.snow.uniforms['uSpine']!.value as THREE.Vector4[])[n]!.set(f[i * 12]!, f[i * 12 + 1]!, f[i * 12 + 2]!, shapeRadius((i / RINGS) * L) * SHAPE.width + WAKE);
    }
    this.snow.uniforms['uWake']!.value = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
    // The beams: each dims by how much of it the body fills, nearest its lamp counting most.
    const v = new THREE.Vector3();
    this.lamps.forEach((lamp, n) => {
      let fill = 0;
      if (u > 0 && u < 1) {
        for (let i = 0; i <= RINGS; i += 4) {
          v.set(f[i * 12]!, f[i * 12 + 1]!, f[i * 12 + 2]!).sub(lamp.position);
          const along = v.dot(lamp.direction);
          if (along <= 0 || along > lamp.range) continue;
          const off = v.addScaledVector(lamp.direction, -along).length();
          const cone = Math.tan(lamp.outer) * along;
          const r = shapeRadius((i / RINGS) * L) * SHAPE.height;
          fill = Math.max(fill, Math.min(1, Math.max(0, (cone + r - off) / (cone + r))) * (1 - 0.5 * (along / lamp.range)));
        }
      }
      this.beams[n]!.uniforms['uLevel']!.value = 1 - BEAM_SHADOW * Math.min(1, fill * 1.6);
    });
  }

  // ---------------------------------------------------------------- Thalassa

  private buildStation(): THREE.ShaderMaterial {
    const { pool, slab, hab } = STATION;
    const steel = applyExterior(this.standard({ color: 0x4d5256, roughness: 0.7, metalness: 0.4 }));
    const concrete = applyExterior(this.standard({ color: 0x4a4d4c, roughness: 0.9, metalness: 0, side: THREE.BackSide }));
    const windowLit = applyExterior(this.standard({ color: 0x14100a, emissive: 0xffd49a, emissiveIntensity: 1.3, roughness: 0.4, side: THREE.DoubleSide }));
    const red = applyExterior(this.standard({ color: 0x100000, emissive: 0xff2a1a, emissiveIntensity: 3, roughness: 0.4 }));
    const green = applyExterior(this.standard({ color: 0x001000, emissive: 0x2aff6a, emissiveIntensity: 3, roughness: 0.4 }));
    const lens = applyExterior(this.standard({ color: 0x111111, emissive: 0xfff4dc, emissiveIntensity: 4, roughness: 0.3 }));
    this.materials.push(steel, concrete, windowLit, red, green, lens);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(this.geometry(g), m);
      mesh.name = name;
      mesh.userData['skipGtao'] = true;
      this.station.add(mesh);
      return mesh;
    };

    // The underside: a deck of steel with the moon pool's round hole in it, the shaft above, and the pool's lit surface.
    const outline = new THREE.Shape();
    outline.moveTo(slab.from, -slab.half);
    outline.lineTo(slab.to, -slab.half);
    outline.lineTo(slab.to, slab.half);
    outline.lineTo(slab.from, slab.half);
    outline.closePath();
    const hole = new THREE.Path();
    hole.absarc(pool.x, 0, pool.radius, 0, Math.PI * 2, true);
    outline.holes.push(hole);
    add(new THREE.ExtrudeGeometry(outline, { depth: slab.thickness, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(0, pool.underside, 0), steel, 'station-deck');
    add(new THREE.CylinderGeometry(pool.radius, pool.radius, pool.surface - pool.underside + 0.4, 32, 1, true).translate(pool.x, (pool.surface + pool.underside) / 2, 0), concrete, 'moon-pool-shaft');
    // Legs down into the dark, and the habitat block under the deck ahead, its windows lit toward the approach.
    const legs: THREE.BufferGeometry[] = [];
    for (const x of [6, -12, -36]) for (const z of [-16, 16]) legs.push(new THREE.CylinderGeometry(0.9, 1.1, 30, 16, 1, true).translate(x, pool.underside - 15, z));
    add(mergeGeometries(legs)!, steel, 'station-legs');
    legs.forEach((g) => g.dispose());
    const length = hab.outer - hab.inner;
    const modules: THREE.BufferGeometry[] = [];
    const windows: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const z = side * (hab.inner + length / 2);
      modules.push(new THREE.CylinderGeometry(hab.radius, hab.radius, length, 28, 1, false).rotateX(Math.PI / 2).translate(hab.x, hab.y, z));
      // Ribs round the modules, and a strut up to the deck.
      for (let k = 0; k <= 4; k++) modules.push(new THREE.TorusGeometry(hab.radius + 0.08, 0.12, 6, 28).translate(hab.x, hab.y, z - length / 2 + (k * length) / 4));
      modules.push(new THREE.BoxGeometry(1.2, pool.underside - hab.y - hab.radius + 0.2, 1.2).translate(hab.x, (pool.underside + hab.y + hab.radius) / 2, z));
      // A row of small round windows along the side facing the approach, not every one lit.
      for (let w = 0; w < 7; w++) {
        if ((w * 5 + (side > 0 ? 3 : 1)) % 4 === 0) continue;
        const wz = z - length / 2 + 1.6 + (w * (length - 3.2)) / 6;
        // Each faces out along the hull's normal at its place, so none sinks into the curve.
        windows.push(new THREE.CircleGeometry(0.32, 14).rotateY(Math.PI / 2).rotateZ(0.25).translate(hab.x + (hab.radius + 0.04) * Math.cos(0.25), hab.y + (hab.radius + 0.04) * Math.sin(0.25), wz));
      }
    }
    add(mergeGeometries(modules.map((g) => g.toNonIndexed()))!, steel, 'station-hab');
    modules.forEach((g) => g.dispose());
    add(mergeGeometries(windows)!, windowLit, 'station-windows');
    windows.forEach((g) => g.dispose());
    // Floodlight housings and their lenses, and the deck's red and green markers at its corners.
    const housings: THREE.BufferGeometry[] = [];
    const lenses: THREE.BufferGeometry[] = [];
    for (const { home } of this.stationLamps) {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), home.direction);
      housings.push(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 12).translate(0, 0.25, 0).applyQuaternion(q).translate(home.position.x, home.position.y, home.position.z));
      lenses.push(new THREE.CircleGeometry(0.2, 12).rotateX(Math.PI / 2).translate(0, 0.02, 0).applyQuaternion(q).translate(home.position.x, home.position.y, home.position.z));
    }
    add(mergeGeometries(housings)!, steel, 'station-flood-housings');
    add(mergeGeometries(lenses)!, lens, 'station-flood-lenses');
    housings.forEach((g) => g.dispose());
    lenses.forEach((g) => g.dispose());
    add(mergeGeometries([new THREE.SphereGeometry(0.25, 10, 6).translate(slab.to - 0.5, pool.underside - 0.3, slab.half - 0.5), new THREE.SphereGeometry(0.25, 10, 6).translate(slab.from + 0.5, pool.underside - 0.3, slab.half - 0.5)])!, red, 'station-marker-red');
    add(mergeGeometries([new THREE.SphereGeometry(0.25, 10, 6).translate(slab.to - 0.5, pool.underside - 0.3, -slab.half + 0.5), new THREE.SphereGeometry(0.25, 10, 6).translate(slab.from + 0.5, pool.underside - 0.3, -slab.half + 0.5)])!, green, 'station-marker-green');
    for (const { home } of this.stationLamps) this.addBeam(home, this.station, 0.045);

    const surface = new THREE.ShaderMaterial({
      uniforms: { ...exteriorUniforms, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorld;
        ${EXTERIOR_GLSL}
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          // The station's light seen from under the pool's surface: bright, rippling, warm at the floodlights.
          vec2 p = vWorld.xz * 0.9;
          float ripple = n(p + vec2(uTime * 0.6, uTime * 0.4)) * n(p * 1.7 - vec2(uTime * 0.5, -uTime * 0.3));
          vec3 col = vec3(0.32, 0.5, 0.48) + vec3(1.0, 0.95, 0.82) * pow(ripple, 1.5) * 1.6;
          gl_FragColor = vec4(mix(col, uWaterColor, waterFog(length(vWorld - cameraPosition))), 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.materials.push(surface);
    const plane = new THREE.Mesh(this.geometry(new THREE.CircleGeometry(pool.radius, 32).rotateX(Math.PI / 2).translate(pool.x, pool.surface, 0)), surface);
    plane.name = 'moon-pool-surface';
    this.station.add(plane);
    this.station.name = 'thalassa';
    return surface;
  }

  /** Where Thalassa stands at `t`, relative to the sub: ahead and closing until the docking, then sinking past as the sub rises. */
  stationAt(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.dockAt).sub(this.path.offset(t, this.now));
  }

  // ---------------------------------------------------------------- per frame

  /**
   * The water at `t`: each segment in its place along the loop (re-seeded on each new lap), the snow and the shape where
   * they are, Thalassa once armed, the water around the camera at `eye`, and the lamps packed for every exterior material.
   */
  update(t: number, eye: THREE.Vector3, state: OceanState): void {
    this.restore ??= keepExteriorUniforms();
    const offset = this.path.offset(t, this.now);
    for (const segment of this.segments) {
      const place = segmentPlace(segment.index, offset);
      if (place.lap !== segment.lap) this.reseed(segment, place.lap);
      segment.group.position.copy(ALONG).multiplyScalar(place.along).addScaledVector(ACROSS, place.across);
    }
    this.snow.uniforms['uOffset']!.value.copy(offset).negate();
    this.snow.uniforms['uTime']!.value = t;
    this.setShape(state.shape);
    this.station.visible = state.station;
    this.stationAt(t, this.station.position);
    this.dome.position.copy(eye);
    for (const life of this.lives) life.update(t);
    for (const beam of this.beams) beam.uniforms['uTime']!.value = t;
    this.surface.uniforms['uTime']!.value = t;
    const u = exteriorUniforms;
    u.uWaterColor.value.setHex(WATER_COLOR);
    u.uWaterDensity.value = WATER_DENSITY;
    this.lampsNow.length = 0;
    this.lampsNow.push(...this.lamps);
    if (state.station) {
      for (const { home, now } of this.stationLamps) {
        now.position.copy(home.position).add(this.station.position);
        this.lampsNow.push(now);
      }
    }
    packLamps(this.lampsNow, eye);
  }

  /** Give the shared exterior uniforms back as they were before the ocean first drew, and free everything it made. */
  dispose(): void {
    this.restore?.();
    this.restore = null;
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.group.removeFromParent();
    this.group.clear();
  }

  // ---------------------------------------------------------------- helpers

  private addBeam(lamp: ExteriorLamp, parent: THREE.Object3D, body: number): void {
    const material = createExteriorBeamMaterial(1, body, 0);
    if (parent === this.group) {
      // Filter the station's warm additive beam through the blue of the bow lights.
      material.blending = THREE.CustomBlending;
      material.blendSrc = THREE.ConstantColorFactor;
      material.blendDst = THREE.OneFactor;
      material.blendColor.copy(lamp.color);
      material.blendAlpha = 1;
    }
    this.beams.push(material);
    this.materials.push(material);
    const length = lamp.range * 0.85;
    const g = createBeamConeGeometry(Math.tan(lamp.outer * 0.9) * length, length, 48);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), lamp.direction));
    g.translate(lamp.position.x, lamp.position.y, lamp.position.z);
    const mesh = new THREE.Mesh(this.geometry(g), material);
    mesh.name = 'beam';
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    parent.add(mesh);
  }

  private standard(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial(params);
    this.materials.push(m);
    return m;
  }

  private geometry<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private own(mesh: THREE.Mesh): void {
    this.geometries.push(mesh.geometry);
    for (const m of [mesh.material].flat()) this.materials.push(m);
  }

  private snowGeometry(rng: Rng): THREE.BufferGeometry {
    const position = new Float32Array(SNOW.count * 3);
    const phase = new Float32Array(SNOW.count);
    const p = new THREE.Vector3();
    for (let i = 0; i < SNOW.count; i++) {
      p.copy(ALONG).multiplyScalar(rng.range(-SNOW.along, SNOW.along)).addScaledVector(ACROSS, rng.range(-SNOW.across, SNOW.across));
      p.z = rng.range(-SNOW.across, SNOW.across);
      p.toArray(position, i * 3);
      phase[i] = rng.range(0, Math.PI * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return g;
  }

  /**
   * Marine snow carried past with the water and sinking a little through it, wrapped in its box about the sub (both ends
   * far beyond the water's visible distance), kept out of the sub itself, lit only where a lamp reaches it, and fogged.
   */
  private snowMaterial(): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...exteriorUniforms,
        uTime: { value: 0 },
        uOffset: { value: new THREE.Vector3() },
        uAlong: { value: ALONG.clone() },
        uAcross: { value: ACROSS.clone() },
        uSpan: { value: new THREE.Vector2(SNOW.along, SNOW.across) },
        uSub: { value: new THREE.Vector4(SUB_VOLUME.axisY, SUB_VOLUME.radius, SUB_VOLUME.from, SUB_VOLUME.to) },
        uScale: { value: 540 },
        uSpine: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -100, 0, 0)) },
        uWake: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform vec3 uOffset;
        uniform vec3 uAlong;
        uniform vec3 uAcross;
        uniform vec2 uSpan;
        uniform vec4 uSub;
        uniform float uScale;
        uniform vec4 uSpine[6];
        uniform float uWake;
        varying vec3 vWorld;
        // Pushed out from the shape's spine and turned about it, within its wake.
        vec3 wake(vec3 p) {
          if (uWake <= 0.0) return p;
          for (int i = 0; i < 5; i++) {
            vec3 a = uSpine[i].xyz;
            vec3 ab = uSpine[i + 1].xyz - a;
            float h = clamp(dot(p - a, ab) / max(1e-4, dot(ab, ab)), 0.0, 1.0);
            vec3 c = a + ab * h;
            vec3 off = p - c;
            float d = length(off);
            float reach = mix(uSpine[i].w, uSpine[i + 1].w, h);
            if (d < reach && d > 1e-3) {
              float k = (1.0 - d / reach) * uWake;
              vec3 radial = off / d;
              vec3 turn = normalize(cross(normalize(ab), radial));
              p += radial * k * 0.9 + turn * k * 1.4;
            }
          }
          return p;
        }
        float wrap(float v, float span) { return v - 2.0 * span * floor((v + span) / (2.0 * span)); }
        void main() {
          vec3 p = position + uOffset;
          p.y -= uTime * (0.04 + 0.03 * sin(aPhase));
          p.z += sin(uTime * 0.27 + aPhase) * 0.2;
          float a = dot(p, uAlong);
          float n = dot(p, uAcross);
          p += uAlong * (wrap(a, uSpan.x) - a) + uAcross * (wrap(n, uSpan.y) - n);
          p.z = wrap(p.z, uSpan.y);
          p = wake(p);
          vec4 w = modelMatrix * vec4(p, 1.0);
          vWorld = w.xyz;
          vec4 mv = viewMatrix * w;
          bool inSub = p.x > uSub.z && p.x < uSub.w && length(p.yz - vec2(uSub.x, 0.0)) < uSub.y;
          gl_PointSize = inSub ? 0.0 : clamp(0.03 * uScale / max(0.001, -mv.z), 1.0, 5.0);
          gl_Position = inSub ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld;
        ${EXTERIOR_GLSL}
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          vec3 lit = extLamps(vWorld, vec3(0.0)) * 0.065 + vec3(0.019, 0.04, 0.053);
          lit *= 1.0 - waterFog(length(vWorld - cameraPosition));
          gl_FragColor = vec4(lit * smoothstep(0.5, 0.15, d), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(material);
    return material;
  }
}

/** The shape's skin (matte, so a lamp close to the lens leaves no glare on it): near-black, with long pale ridges, scars and blotches, so its motion reads where a beam crosses it. */
function drawShapeSkin(g: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void {
  g.fillStyle = '#1b2023';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    const y = rng.range(0, h);
    g.fillStyle = `rgba(120, 130, 128, ${rng.range(0.06, 0.16)})`;
    g.fillRect(0, y, w, rng.range(2, 7));
  }
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(${rng.range(0, 1) < 0.5 ? '160, 168, 160' : '8, 10, 12'}, ${rng.range(0.08, 0.3)})`;
    g.beginPath();
    g.ellipse(rng.range(0, w), rng.range(0, h), rng.range(3, 22), rng.range(1, 6), rng.range(-0.3, 0.3), 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(190, 196, 188, 0.22)';
  for (let i = 0; i < 12; i++) {
    g.lineWidth = rng.range(1, 2.5);
    g.beginPath();
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    g.moveTo(x, y);
    g.lineTo(x + rng.range(20, 80), y + rng.range(-6, 6));
    g.stroke();
  }
}
