import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { CRACK_VARIANTS, createCrackMaterial } from '../render/glassCrack.ts';
import { clearOfBand, clipCoord, sameClip, type ClearBand, type GoreClip } from './goreClip.ts';
import { floorDebris, type DebrisBackend, type DebrisImpact, type DebrisPiece } from './debrisBackend.ts';
import { ManualCaster, RigidCaster, shadowCasters } from '../render/shadowCasters.ts';
import {
  BloodDecals,
  clampToFace,
  HEAD_BURST_SPRAY_CAP,
  LIMB_SPRAY_CAP,
  WALL_BOX_HEIGHT,
  WALL_DECAL_STANDOFF,
  DRY_END,
  DRY_START,
  sprayCapForIntensity,
  type SprayTarget,
} from './bloodDecals.ts';
import type { Aabb, ColliderQuery } from './motor.ts';
import { BLOOD, BLOOD_GLSL, REDUCED } from './bloodPalette.ts';
import {
  entryNormal,
  HEAD_BURST_SPRAY_REACH,
  LIMB_SPRAY_REACH,
  projectBloodSpray,
  rayWorldHit,
  SPRAY_REACH_MAX,
} from './shots.ts';

/**
 * Severing effects (ADR-0006): rigid debris, fluid spurts and floor pools. One instance per
 * scene, shared by every humanoid. Budgets from ADR-0015: 24 debris, decals kept well
 * under the 64 total. The photographic blood decals made in play (landing marks, wall spray)
 * are one instanced mesh with a ring of their own (`bloodDecals.ts`, gore-wall-spray D1, D2).
 */

export type GoreMode = 'full' | 'reduced';

export const MAX_DEBRIS = 24;
export const MAX_POOLS = 28;
/** Blood clouds under standing water at once, and how long one takes to spread and fade (s). */
export const MAX_CLOUDS = 12;
export const CLOUD_LIFE = 20;
/** Lit airborne blood mist clouds at once, recycling the oldest first, dissipating within 2 s (design D5). */
export const MAX_MIST = 16;
export const MIST_MAX_LIFE = 1.65;
const MIST_FULL = BLOOD.MIST;
const MIST_REDUCED = REDUCED.MIST;

/** Soft round falloff with a few lobes, so a cloud is not a perfect disc. Built once. */
let cloudTex: THREE.Texture | null | undefined;
function cloudTexture(): THREE.Texture | null {
  if (cloudTex !== undefined) return cloudTex;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n - 0.5;
      const y = (j + 0.5) / n - 0.5;
      const a = Math.atan2(y, x);
      const r = Math.hypot(x, y) / (0.42 + 0.06 * Math.sin(a * 3) + 0.04 * Math.sin(a * 5 + 1.3));
      const v = Math.max(0, 1 - r) ** 1.6;
      data.set([255, 255, 255, Math.round(v * 255)], (j * n + i) * 4);
    }
  }
  cloudTex = new THREE.DataTexture(data, n, n);
  cloudTex.needsUpdate = true;
  return cloudTex;
}
export const MAX_CHUNKS = 64;
/** Marks on glass panes (hand smears, splats, running streaks), ring-buffered. */
export const MAX_GLASS_MARKS = 20;
const MAX_PARTICLES = 1400;
/** Where drops of blood land (floor, prop tops, glass), ring-buffered in one instanced mesh apart from the authored marks. */
export const MAX_DROP_MARKS = 160;
/** One drop in this many leaves a mark where it lands (the rest just stop), so a spray never churns the ring. */
const DROP_MARK_EVERY = 3;
/** Droplet sizes (m, across) and how far a fast one stretches along its path. */
export const DROP_SIZE = { min: 0.009, max: 0.028, stretch: 5.5 } as const;
/** Blood from deep venous dark red to dark crimson (infection-kills "Blood reads as liquid"). */
const DROP_DARK = BLOOD.DEEP;
const DROP_BRIGHT = BLOOD.FRESH;
const GRAVITY = 9.8;
const FADE_TIME = 0.6;
const MAX_CLIPS = 16;
const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;
/** A piece landing at least this fast (m/s) splashes standing water there (its blood mark needs no speed, gore-wall-spray D10). */
const SPLASH_SPEED = 1.5;
/** A piece must strike a wall at least this fast (m/s) to leave a spatter there (gore-wall-spray D10). */
export const WALL_MARK_SPEED = 1;

export interface Emitter {
  /** Object the spurt is attached to (a stump bone or a debris piece). */
  anchor: THREE.Object3D;
  /** Local point and direction on the anchor. */
  point: THREE.Vector3;
  dir: THREE.Vector3;
  duration: number;
  age: number;
  rate: number;
  speed: number;
  dark: boolean;
  /** Index into the clip registry (-1 none): its blood stays on one side of a plane (a glass pane). */
  clip: number;
  /** A drip (`drip`): the same rate to the end, no pulse, and drops that barely scatter. */
  steady?: boolean;
}

interface Pool {
  mesh: THREE.Mesh;
  target: number;
  grow: number;
}

/** Marks on a glass pane: a palm print, a blood splat, a streak that runs, and an impact crack (a star of fractures). */
export type GlassMarkKind = 'print' | 'splat' | 'streak' | 'crack';

/** How far the crack's far-face copy sits behind the near one (m: a laminated pane's thickness). */
const CRACK_DEPTH = 0.012;

interface GlassMark {
  mesh: THREE.Mesh;
  kind: GlassMarkKind;
  /** Streaks: full length (m) and seconds to run down; others grow in quickly. */
  length: number;
  run: number;
  age: number;
}

/** Vertical runs of blood from a top edge (a streak's alpha), generated once. */
function streakTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const rng = new Rng('blood-streak');
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.ellipse(w / 2, 34, w * 0.42, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const x = rng.range(w * 0.12, w * 0.88);
    const len = rng.range(h * 0.35, h * 0.97);
    const rw = rng.range(3, 9);
    const g = ctx.createLinearGradient(0, 30, 0, len);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rw / 2, 30, rw, len - 30);
    ctx.beginPath();
    ctx.arc(x, len - 4, rw * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function poolTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const rng = new Rng('blood-pool');
  for (let i = 0; i < 26; i++) {
    const r = rng.range(14, 54);
    const x = size / 2 + rng.range(-60, 60);
    const y = size / 2 + rng.range(-60, 60);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Splash flecks around the edge.
  for (let i = 0; i < 70; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(70, 120);
    ctx.fillStyle = `rgba(255,255,255,${rng.range(0.4, 0.9)})`;
    ctx.beginPath();
    ctx.arc(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, rng.range(1.5, 5), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Droplets (infection-kills "Blood reads as liquid"): camera-facing quads, one instance per drop slot, with a soft round
 * alpha and a darker rim, stretched along their screen-space velocity up to `DROP_SIZE.stretch`:1, premultiplied. Dead
 * slots have size 0.
 */
function dropletMesh(pos: Float32Array, vel: Float32Array, col: Float32Array, size: Float32Array): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('iVel', new THREE.InstancedBufferAttribute(vel, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('iColor', new THREE.InstancedBufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('iSize', new THREE.InstancedBufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.instanceCount = size.length;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uStretch: { value: DROP_SIZE.stretch } },
    vertexShader: /* glsl */ `
      attribute vec3 iPos;
      attribute vec3 iVel;
      attribute vec3 iColor;
      attribute float iSize;
      uniform float uStretch;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        vec4 ahead = modelViewMatrix * vec4(iPos + iVel * 0.03, 1.0);
        vec2 d = ahead.xy - mv.xy;
        float len = length(d);
        vec2 ax = len > 1e-6 ? d / len : vec2(0.0, 1.0);
        // The perpendicular that keeps (x -> ay, y -> ax) a rotation, not a mirror: a mirrored quad winds backwards and is culled.
        vec2 ay = vec2(ax.y, -ax.x);
        float stretch = clamp(1.0 + length(iVel) * 0.7, 1.0, uStretch);
        mv.xy += (position.x * ay + position.y * ax * stretch) * iSize;
        gl_Position = projectionMatrix * mv;
        vUv = position.xy * 2.0;
        vColor = iColor;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = smoothstep(1.0, 0.50, r) * 0.96;
        vec3 c = vColor * mix(0.42, 0.88, smoothstep(1.0, 0.30, r));
        gl_FragColor = vec4(c * a, a);
      }`,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'gore-droplets';
  mesh.frustumCulled = false;
  return mesh;
}

/** 3-plane crossed volume with radial outward normals so a blood mist puff lights smoothly in 3D from every view angle. */
function buildMistGeometry(): THREE.BufferGeometry {
  const angles = [
    new THREE.Euler(0, 0, 0),
    new THREE.Euler(0, Math.PI / 3, 0),
    new THREE.Euler(0.95, -Math.PI / 3, 0),
  ];
  const positions = new Float32Array(angles.length * 4 * 3);
  const normals = new Float32Array(angles.length * 4 * 3);
  const uvs = new Float32Array(angles.length * 4 * 2);
  const indices: number[] = [];
  const corners = [
    [-0.5, -0.5, 0, 0, 0],
    [0.5, -0.5, 0, 1, 0],
    [0.5, 0.5, 0, 1, 1],
    [-0.5, 0.5, 0, 0, 1],
  ] as const;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const q = new THREE.Quaternion();
  angles.forEach((e, p) => {
    q.setFromEuler(e);
    const base = p * 4;
    corners.forEach(([cx, cy, cz, u, uvY], ci) => {
      v.set(cx, cy, cz).applyQuaternion(q);
      n.copy(v).add(new THREE.Vector3(0, 0.2, 0)).normalize();
      const idx = (base + ci) * 3;
      positions[idx] = v.x;
      positions[idx + 1] = v.y;
      positions[idx + 2] = v.z;
      normals[idx] = n.x;
      normals[idx + 1] = n.y;
      normals[idx + 2] = n.z;
      const ui = (base + ci) * 2;
      uvs[ui] = u;
      uvs[ui + 1] = uvY;
    });
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function patchMistShader(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aMistAlpha;\nvarying float vMistAlpha;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMistAlpha = aMistAlpha;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vMistAlpha;')
    .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vMistAlpha;');
}

/**
 * A drop mark dries like a decal (design D11): from its instance colour to the palette's dried brown over the gore clock,
 * and from glossy to matte. A mark with no red in it (reduced gore) stays the grey it was.
 */
export function patchDropMarkShader(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aBirth;\nuniform float uGoreTime;\nvarying float vDry;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDry = smoothstep(${DRY_START.toFixed(1)}, ${DRY_END.toFixed(1)}, uGoreTime - aBirth);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vDry;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float dropDry = vDry * step(0.0005, diffuseColor.r - diffuseColor.g);
diffuseColor.rgb = mix(diffuseColor.rgb, ${BLOOD_GLSL.DRIED}, dropDry);`,
    )
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, dropDry);');
}

/** The mark a landed drop leaves: a small, irregular splat lit like the pools (instance colour carries Full or Reduced). */
function dropMarkMaterial(time: THREE.IUniform<number>): THREE.MeshStandardMaterial {
  const mat = onFloorUnderMist(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    alphaMap: typeof document !== 'undefined' ? poolTexture() : null,
    transparent: true,
    depthWrite: false,
    roughness: 0.15,
    metalness: 0.05,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  }));
  mat.onBeforeCompile = (shader) => {
    shader.uniforms['uGoreTime'] = time;
    patchDropMarkShader(shader);
  };
  mat.customProgramCacheKey = () => 'gore-drop-mark-v2';
  return mat;
}

/**
 * Blood that lies on the floor is drawn before the volumetric floor mist, so the mist veils it like the room's own floor
 * blood instead of the blood showing on top of it (post-processing `BeforeFogPass`, medbay-volumetric-fog D1). Airborne
 * drops and blood on glass stay after the mist: they are in front of it.
 */
function onFloorUnderMist<T extends THREE.Material>(mat: T): T {
  mat.userData['beforeFog'] = true;
  return mat;
}

const _probe = new THREE.Vector3();
const _scale = new THREE.Vector3();

/** A piece's length (m, world): from its first probe to its last. */
function pieceLength(d: DebrisPiece): number {
  const first = d.probes[0];
  const last = d.probes[d.probes.length - 1];
  if (!first || !last) return 0;
  d.object.getWorldScale(_scale);
  return first.distanceTo(last) * _scale.x;
}

/**
 * The surface point under a piece at rest (gore-wall-spray D11): under its lowest probe, on whichever is higher of the
 * level floor there and the bottom of the piece, so a piece on a bench marks the bench top.
 */
export function restPoint(d: DebrisPiece, floorY: (x: number, z: number) => number, out: THREE.Vector3): THREE.Vector3 {
  const o = d.object;
  o.updateWorldMatrix(true, false);
  o.getWorldScale(_scale);
  let lowest = Infinity;
  out.setFromMatrixPosition(o.matrixWorld);
  for (const p of d.probes) {
    _probe.copy(p).applyMatrix4(o.matrixWorld);
    if (_probe.y < lowest) {
      lowest = _probe.y;
      out.copy(_probe);
    }
  }
  out.y = Math.max(floorY(out.x, out.z), (Number.isFinite(lowest) ? lowest : out.y) - d.radius * _scale.x);
  return out;
}

export class GoreSystem {
  mode: GoreMode = 'full';
  /** Something came down on a floor (a piece, a chunk): standing water splashes there (standing-water spec). */
  onLand: ((x: number, y: number, z: number, size: number) => void) | null = null;
  /** Surface height of standing water over (x, z), or null where it is dry (standing-water spec: Blood clouds in water). */
  waterLevelAt: ((x: number, z: number) => number | null) | null = null;
  private readonly clouds: Array<{ mesh: THREE.Mesh; age: number; size: number }> = [];
  private cloudCursor = 0;
  private cloudMats: { full: THREE.MeshStandardMaterial; reduced: THREE.MeshStandardMaterial } | null = null;
  readonly group = new THREE.Group();
  private readonly rng: Rng;
  private readonly floorY: (x: number, z: number) => number;
  private readonly debris: DebrisPiece[] = [];
  /** The ballistic floor model: physics off, and the fallback until (or unless) the physics world exists. */
  private readonly floorBackend: DebrisBackend;
  private debrisBackend: DebrisBackend;
  private readonly emitters: Emitter[] = [];
  private readonly pools: Pool[] = [];
  private poolCursor = 0;
  private readonly poolMats: { full: THREE.MeshStandardMaterial; reduced: THREE.MeshStandardMaterial };
  private readonly glassMarks: GlassMark[] = [];
  private glassCursor = 0;
  private glassMats: Record<GlassMarkKind | 'reduced' | 'reducedStreak', THREE.MeshStandardMaterial> | null = null;
  private crackMats: THREE.MeshStandardMaterial[] | null = null;
  private readonly glassPlane = new THREE.PlaneGeometry(1, 1);
  /** The same plane with its top edge at the origin, so a streak grows downward. */
  private readonly streakPlane = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0);

  // Droplets: one instanced billboard mesh (one draw call) over the same ring-buffer slots the points used.
  private readonly drops: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly pPos: Float32Array;
  private readonly pCol: Float32Array;
  private readonly pVel: Float32Array;
  private readonly pLife: Float32Array;
  private readonly pSize: Float32Array;
  private dropLanding = 0;
  // Where drops landed: one instanced mesh, its own ring.
  private readonly dropMarks: THREE.InstancedMesh;
  private readonly dropBirth: THREE.InstancedBufferAttribute;
  private dropMarkCursor = 0;
  private dropMarkCount = 0;
  /** Per-particle index into `clips` (-1 none), set by `burst` with a clip. */
  private readonly pClip = new Int8Array(MAX_PARTICLES).fill(-1);
  private readonly clips: GoreClip[] = [];
  private pCursor = 0;

  // Meat chunks: one InstancedMesh (one draw call), ring buffer of slots.
  private readonly chunkMesh: THREE.InstancedMesh;
  private readonly chunkSlots: Array<{ pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Quaternion; spin: THREE.Vector3; scale: number; live: boolean; resting: boolean; clip: number }> = [];
  private chunkCursor = 0;

  // Lit blood mist: one InstancedMesh (one draw call), ring buffer of MAX_MIST slots (design D5).
  private readonly mistMesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly mistAlpha: THREE.InstancedBufferAttribute;
  private readonly mistSlots: Array<{ pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Quaternion; radius: number; age: number; life: number; dark: boolean; live: boolean; id: number }> = [];
  private mistCursor = 0;
  private mistSeq = 0;

  constructor(rng: Rng, floorY: (x: number, z: number) => number = () => 0) {
    this.rng = rng;
    this.floorY = floorY;
    this.floorBackend = floorDebris(floorY);
    this.debrisBackend = this.floorBackend;
    this.group.name = 'gore';

    this.pPos = new Float32Array(MAX_PARTICLES * 3).fill(-999);
    this.pCol = new Float32Array(MAX_PARTICLES * 3);
    this.pVel = new Float32Array(MAX_PARTICLES * 3);
    this.pLife = new Float32Array(MAX_PARTICLES);
    this.pSize = new Float32Array(MAX_PARTICLES);
    this.drops = dropletMesh(this.pPos, this.pVel, this.pCol, this.pSize);
    this.group.add(this.drops);
    // Photographic blood decals (gore-wall-spray D1): their own rng, so they never shift the rest of gore's stream.
    this.decals = new BloodDecals(new Rng('gore-blood-decals'));
    // Every mark and decal dries on the decals' clock, which runs on `update(dt)` only.
    const markGeo = new THREE.PlaneGeometry(1, 1);
    this.dropBirth = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DROP_MARKS), 1);
    this.dropBirth.setUsage(THREE.DynamicDrawUsage);
    markGeo.setAttribute('aBirth', this.dropBirth);
    this.dropMarks = new THREE.InstancedMesh(markGeo, dropMarkMaterial(this.decals.time), MAX_DROP_MARKS);
    this.dropMarks.name = 'gore-drop-marks';
    this.dropMarks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dropMarks.frustumCulled = false;
    this.dropMarks.renderOrder = 1;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_DROP_MARKS; i++) {
      this.dropMarks.setMatrixAt(i, hide);
      this.dropMarks.setColorAt(i, DROP_DARK);
    }
    this.group.add(this.dropMarks);

    const chunkGeo = new THREE.IcosahedronGeometry(0.022, 1);
    const cp = chunkGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const k = 0.65 + 0.7 * rng.next();
      cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * (0.6 + 0.5 * rng.next()), cp.getZ(i) * k);
    }
    chunkGeo.computeVertexNormals();
    this.chunkMesh = new THREE.InstancedMesh(
      chunkGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0, envMapIntensity: 1.6 }),
      MAX_CHUNKS,
    );
    this.chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chunkMesh.frustumCulled = false;
    this.chunkMesh.castShadow = true;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const col = new THREE.Color();
    for (let i = 0; i < MAX_CHUNKS; i++) {
      this.chunkMesh.setMatrixAt(i, zero);
      // Dark muscle, pale fat, the odd bone fragment.
      const r = rng.next();
      (r < 0.65 ? col.copy(BLOOD.DEEP) : col.set(r < 0.88 ? 0x7a3a34 : 0xcfc3a8)).multiplyScalar(0.8 + 0.4 * rng.next());
      this.chunkMesh.setColorAt(i, col);
      this.chunkSlots.push({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Quaternion(), spin: new THREE.Vector3(), scale: 1, live: false, resting: false, clip: -1 });
    }
    this.group.add(this.chunkMesh);
    this.unregisterCaster = shadowCasters.add(this.shadowCaster);
    this.group.add(this.decals.mesh);

    const mistGeo = buildMistGeometry();
    this.mistAlpha = new THREE.InstancedBufferAttribute(new Float32Array(MAX_MIST), 1);
    this.mistAlpha.setUsage(THREE.DynamicDrawUsage);
    mistGeo.setAttribute('aMistAlpha', this.mistAlpha);
    const mistMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cloudTexture(),
      transparent: true,
      depthWrite: false,
      roughness: 0.92,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    mistMat.name = 'gore-blood-mist';
    mistMat.onBeforeCompile = patchMistShader;
    mistMat.customProgramCacheKey = () => 'gore-blood-mist';
    this.mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, MAX_MIST);
    this.mistMesh.name = 'gore-blood-mist';
    this.mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mistMesh.frustumCulled = false;
    this.mistMesh.renderOrder = 3;
    for (let i = 0; i < MAX_MIST; i++) {
      this.mistMesh.setMatrixAt(i, zero);
      this.mistMesh.setColorAt(i, MIST_FULL);
      this.mistSlots.push({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Quaternion(), radius: 0.5, age: 0, life: 1, dark: false, live: false, id: 0 });
    }
    this.group.add(this.mistMesh);

    const tex = poolTexture();
    const pool = (color: THREE.ColorRepresentation): THREE.MeshStandardMaterial =>
      onFloorUnderMist(
        new THREE.MeshStandardMaterial({
          color,
          alphaMap: tex,
          transparent: true,
          depthWrite: false,
          roughness: 0.12,
          metalness: 0.1,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
      );
    this.poolMats = { full: pool(BLOOD.DEEP), reduced: pool(REDUCED.POOL) };
    // Pre-create gore canvas/data textures on construction so the first hit/crack never stalls gameplay.
    if (typeof document !== 'undefined') this.prewarm();
  }

  /** Eagerly build all gore canvas/data textures & materials and return their unique textures for GPU pre-upload. */
  prewarm(): THREE.Texture[] {
    this.glassMaterials();
    this.crackMaterial(0);
    this.ensureCloudMats();
    const textures = new Set<THREE.Texture>();
    const mats: THREE.MeshStandardMaterial[] = [this.poolMats.full, this.poolMats.reduced];
    if (this.cloudMats) mats.push(this.cloudMats.full, this.cloudMats.reduced);
    if (this.glassMats) mats.push(...Object.values(this.glassMats));
    if (this.crackMats) mats.push(...this.crackMats);
    for (const m of mats) {
      if (m.map) textures.add(m.map);
      if (m.alphaMap) textures.add(m.alphaMap);
      if (m.normalMap) textures.add(m.normalMap);
    }
    // The blood decal atlas and mist cloud texture are uploaded with the level's textures.
    textures.add(this.decals.atlas);
    if (this.mistMesh.material.map) textures.add(this.mistMesh.material.map);
    return [...textures];
  }

  /**
   * For the loading screen's warm-up (openspec stop-midgame-shader-stalls D3): a mesh for every gore material that has
   * none in the scene until blood flies (pools, water clouds, glass marks, cracks). Their geometry stays gore's; marks
   * made in play that clone one of these materials share its program.
   */
  warmSamples(): THREE.Group {
    this.crackMaterial(0);
    const materials = [this.poolMats.full, this.poolMats.reduced, ...Object.values(this.ensureCloudMats()), ...Object.values(this.glassMaterials()), ...this.crackMats!];
    const group = new THREE.Group();
    group.name = 'warm-gore';
    for (const material of materials) {
      const mesh = new THREE.Mesh(this.glassPlane, material);
      mesh.name = 'warm-gore-sample';
      group.add(mesh);
    }
    return group;
  }

  private ensureCloudMats(): { full: THREE.MeshStandardMaterial; reduced: THREE.MeshStandardMaterial } {
    if (!this.cloudMats) {
      const tex = cloudTexture();
      // Lit, so the plume shows where the flashlight or a lamp falls on it and stays dark elsewhere, as blood in murky water does.
      const mk = (color: THREE.ColorRepresentation): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, map: tex, transparent: true, depthWrite: false, opacity: 0.8, roughness: 1, metalness: 0 });
      this.cloudMats = { full: mk(BLOOD.MIST), reduced: mk(REDUCED.CLOUD) };
    }
    return this.cloudMats;
  }

  get activeDebris(): number {
    return this.debris.length;
  }

  /** Snapshot of live severed pieces' names, world positions and launch velocities (tests). */
  debrisInfo(): Array<{ name: string; position: THREE.Vector3; velocity: THREE.Vector3 }> {
    return this.debris.map((d) => ({
      name: d.object.name,
      position: d.object.position.clone(),
      velocity: d.velocity.clone(),
    }));
  }

  /** Name of the backend new pieces go to ('floor' or 'physics'). */
  get debrisBackendName(): string {
    return this.debrisBackend.name;
  }

  /**
   * Send new severed pieces to `backend` (the physics world's, once it exists), or back to the floor model with
   * null. Pieces already live keep the backend they started with (adopt-physics-engine D5).
   */
  setDebrisBackend(backend: DebrisBackend | null): void {
    this.debrisBackend = backend ?? this.floorBackend;
  }

  /** Photographic blood decals made in play: landing marks, multi-surface gunshot spray and sever bursts (D2, D3). */
  private readonly decals: BloodDecals;
  /** Optional level colliders for sever/head-burst multi-ray sprays and wall-colliding droplets (D3, D5). */
  private colliderWorld: ColliderQuery | null = null;

  /** Connect level colliders so limb/head severs and airborne droplets find surrounding walls, floors and ceilings. */
  setColliderWorld(world: ColliderQuery | null): void {
    this.colliderWorld = world;
  }

  /**
   * Where a piece strikes something (severed-debris "Marks follow the real landing point", gore-wall-spray D10): on a
   * floor or prop top its landing mark at any speed, once per piece; on a wall a spatter at `WALL_MARK_SPEED` or faster,
   * once per piece; nothing on a ceiling.
   */
  private markImpact(hit: DebrisImpact): void {
    const piece = hit.piece;
    const at = this.tmp.copy(hit.point);
    // The same clip planes as spray and chunks: a mark never lands on the far side of a gore clip's glass.
    for (const clip of this.clips) at[clip.axis] = clipCoord(clip, at[clip.axis], 0)[0];
    if (hit.normal.y > 0.6) {
      if (hit.speed >= SPLASH_SPEED) this.onLand?.(at.x, at.y, at.z, Math.min(0.6, 0.18 + piece.radius * 2 + hit.speed * 0.02));
      if (piece.landMarked) return;
      piece.landMarked = true;
      this.landMark(at, piece);
      return;
    }
    if (hit.normal.y < -0.6) return; // A ceiling: drips would come from the spray, not a mark.
    if (piece.wallMarked || hit.speed < WALL_MARK_SPEED) return;
    piece.wallMarked = true;
    const size = Math.min(0.7, 0.3 + piece.radius * 2 + hit.speed * 0.03);
    // No collider box comes with an impact: a wall is assumed, and the spatter stands in front of its relief (D9).
    at.addScaledVector(hit.normal, WALL_DECAL_STANDOFF);
    this.decals.stamp({ at, normal: hit.normal, kind: 'spatter', size, dark: this.mode === 'reduced', grow: 0.1 });
  }

  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly markAt = new THREE.Vector3();
  private readonly restAt = new THREE.Vector3();

  /**
   * A piece's landing mark on the surface at `at` (a floor or prop top): a puddle that spreads under it and a spatter
   * beside it. Under standing water, a blood cloud instead (gore-wall-spray D10).
   */
  private landMark(at: THREE.Vector3, piece: DebrisPiece): void {
    const length = pieceLength(piece);
    const size = Math.min(0.75, Math.max(0.3, 0.3 + length * 0.45));
    const dark = this.mode === 'reduced';
    const level = this.waterLevelAt?.(at.x, at.z) ?? null;
    if (level !== null && at.y < level - 0.02) {
      this.pool(at, size, dark, at.y);
      return;
    }
    const p = this.markAt.copy(at);
    p.y += 0.004;
    this.decals.stamp({ at: p, normal: this.up, kind: 'puddle', size: size * 0.8, dark, grow: 1.6 });
    const a = this.rng.range(0, Math.PI * 2);
    const d = size * this.rng.range(0.25, 0.5);
    p.x += Math.cos(a) * d;
    p.z += Math.sin(a) * d;
    this.decals.stamp({ at: p, normal: this.up, kind: 'spatter', size: size * this.rng.range(0.9, 1.3), dark, grow: 0.12 });
  }

  /** Blood decals made in play (tests): how many, and each one's centre, normal, size, kind and reduced flag. */
  get bloodDecals(): BloodDecals {
    return this.decals;
  }

  /**
   * Blood sprayed from a player's shot onto eligible wall, floor and ceiling surfaces behind struck bodies
   * (`ShotReport.sprays`, spec blood-decals): at most `sprayCapForIntensity` decals (14, up to 44 for a heavy blast), red-free in reduced gore.
   */
  wallSpray(targets: readonly SprayTarget[], reach = SPRAY_REACH_MAX, cap?: number): number {
    if (targets.length === 0) return 0;
    cap ??= sprayCapForIntensity(targets.reduce((m, t) => Math.max(m, t.intensity ?? 0.55), 0));
    const dryTargets: SprayTarget[] = [];
    const dark = this.mode === 'reduced';
    for (const t of targets) {
      if (t.normal.y > 0.5 && this.waterLevelAt) {
        const level = this.waterLevelAt(t.point.x, t.point.z);
        if (level !== null && t.point.y < level - 0.02) {
          this.pool(t.point, 0.35 + 0.25 * (t.intensity ?? 0.6), dark, t.point.y);
          continue;
        }
      }
      dryTargets.push(t);
    }
    if (dryTargets.length === 0) return 0;
    return this.decals.spray(dryTargets, dark, reach, cap);
  }

  /**
   * Cast a multi-ray blood splatter cone (`limbSever`, up to 4 m, cap 12) or wide burst (`headBurst`, up to 5 m, cap 16)
   * onto nearby walls, floors and ceilings in full gore mode (spec blood-decals, design D3).
   */
  severSpray(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    mode: 'limbSever' | 'headBurst',
    intensity = mode === 'headBurst' ? 1.2 : 0.9,
    world: ColliderQuery | null = this.colliderWorld,
  ): number {
    if (this.mode === 'reduced' || !world) return 0;
    const targets = projectBloodSpray({
      origin,
      dir,
      intensity,
      mode,
      world,
      floorY: this.floorY,
      random: () => this.rng.next(),
    });
    const reach = mode === 'headBurst' ? HEAD_BURST_SPRAY_REACH : LIMB_SPRAY_REACH;
    const cap = mode === 'headBurst' ? HEAD_BURST_SPRAY_CAP : LIMB_SPRAY_CAP;
    return this.wallSpray(targets, reach, cap);
  }

  get activePools(): number {
    return this.pools.length;
  }

  get activeGlassMarks(): number {
    return this.glassMarks.length;
  }

  /** World heights of the glass marks' bottom and top edges once fully grown (tests: the clear band). */
  glassMarkExtents(): Array<{ kind: GlassMarkKind; min: number; max: number }> {
    return this.glassMarks.map((m) => {
      const h = ((m.mesh.userData['full'] as [number, number] | undefined) ?? [1, m.length])[1];
      const top = m.kind === 'streak' ? m.mesh.position.y : m.mesh.position.y + h / 2;
      return { kind: m.kind, min: top - h, max: top };
    });
  }

  private glassMaterials(): Record<GlassMarkKind | 'reduced' | 'reducedStreak', THREE.MeshStandardMaterial> {
    if (this.glassMats) return this.glassMats;
    const blob = poolTexture();
    const runs = streakTexture();
    const mat = (color: THREE.ColorRepresentation, alphaMap: THREE.Texture, opacity: number, roughness: number): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({
        color,
        alphaMap,
        transparent: true,
        opacity,
        depthWrite: false,
        roughness,
        metalness: 0,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
    this.glassMats = {
      // A sweaty, greasy palm smear: pale and faint, not blood.
      print: mat(0xd8dcd6, blob, 0.2, 0.6),
      splat: mat(BLOOD.FRESH, blob, 0.92, 0.15),
      streak: mat(BLOOD.DEEP, runs, 0.95, 0.12),
      reduced: mat(0x0a0808, blob, 0.85, 0.3),
      reducedStreak: mat(0x0a0808, runs, 0.85, 0.3),
      crack: mat(0xeef3f5, blob, 0.9, 0.05),
    };
    return this.glassMats;
  }

  /** The crack decal for variant `i` (the same in Full and Reduced gore: it is glass, not blood). */
  private crackMaterial(i: number): THREE.MeshStandardMaterial {
    this.crackMats ??= Array.from({ length: CRACK_VARIANTS }, (_, v) => createCrackMaterial(v));
    return this.crackMats[i % CRACK_VARIANTS]!;
  }

  /**
   * A mark on a glass pane at `at`, facing along `normal` (toward the side it was made from). `size` is the mark's height
   * (m); a streak is `size` long and runs down over `run` seconds from its top at `at` (or along `along`, a direction on
   * the pane: a hand pulled sideways). A crack is a star of fractures centred on `at`. With a `band`, the mark is moved
   * clear of it so the player can still see through the glass there (infection-kills spec).
   */
  glassMark(at: THREE.Vector3, normal: THREE.Vector3, kind: GlassMarkKind, size: number, opts: { band?: ClearBand; run?: number; dark?: boolean; along?: THREE.Vector3 } = {}): void {
    const mats = this.glassMaterials();
    const dark = opts.dark ?? this.mode === 'reduced';
    let m = this.glassMarks.length < MAX_GLASS_MARKS ? undefined : this.glassMarks[this.glassCursor];
    if (!m) {
      const mesh = new THREE.Mesh(this.glassPlane, mats.splat);
      mesh.renderOrder = 2;
      this.group.add(mesh);
      m = { mesh, kind, length: size, run: 0.2, age: 0 };
      this.glassMarks.push(m);
    } else {
      this.glassCursor = (this.glassCursor + 1) % MAX_GLASS_MARKS;
    }
    m.kind = kind;
    m.age = 0;
    m.length = size;
    m.run = kind === 'streak' ? Math.max(0.2, opts.run ?? 6) : 0.12;
    m.mesh.geometry = kind === 'streak' ? this.streakPlane : this.glassPlane;
    m.mesh.material =
      kind === 'crack' ? this.crackMaterial(Math.floor(this.rng.range(0, CRACK_VARIANTS)))
      : kind === 'print' ? mats.print
      : dark ? (kind === 'streak' ? mats.reducedStreak : mats.reduced)
      : kind === 'streak' ? mats.streak : mats.splat;
    const along = kind === 'streak' && opts.along ? opts.along.clone().addScaledVector(normal, -opts.along.dot(normal)) : null;
    const width = kind === 'streak' ? size * 0.28 : kind === 'print' ? size * 0.8 : size;
    let y = at.y;
    if (kind === 'streak' && !along) {
      // The whole run (top down to top - size) stays out of the band: start it below the band if it would cross.
      if (opts.band && y - size < opts.band.max && y > opts.band.min) y = Math.min(y, opts.band.min - 0.01);
    } else if (kind === 'splat') {
      y = clearOfBand(y, size, opts.band);
    }
    m.mesh.position.set(at.x, y, at.z).addScaledVector(normal, 0.004);
    m.mesh.lookAt(m.mesh.position.x + normal.x, m.mesh.position.y + normal.y, m.mesh.position.z + normal.z);
    if (along && along.lengthSq() > 1e-6) {
      // Run along the pane: the streak's local -Y (its run) turned onto `along`.
      const local = along.normalize().applyQuaternion(m.mesh.quaternion.clone().invert());
      m.mesh.rotateZ(Math.atan2(local.x, -local.y));
    } else m.mesh.rotateZ(kind === 'streak' ? this.rng.range(-0.04, 0.04) : this.rng.range(0, Math.PI * 2));
    m.mesh.scale.set(width, kind === 'streak' ? 0.001 : size, 1);
    if (kind !== 'streak') m.mesh.scale.multiplyScalar(0.3);
    m.mesh.userData['full'] = [width, size];
    // A crack runs through the pane: a second, slightly offset copy on its far face gives it depth.
    let back = m.mesh.userData['back'] as THREE.Mesh | undefined;
    if (kind === 'crack') {
      if (!back) {
        back = new THREE.Mesh(this.glassPlane, m.mesh.material);
        back.name = 'gore-crack-back';
        back.renderOrder = 2;
        m.mesh.add(back);
        m.mesh.userData['back'] = back;
      }
      back.material = m.mesh.material;
      back.position.set(0.006, -0.004, -CRACK_DEPTH);
      back.rotation.set(0, 0, 0.05);
      back.visible = true;
    } else if (back) back.visible = false;
  }

  /**
   * Add a severed chain. The object must already sit at its world transform (it is
   * reparented to the gore group). `probes` are object-local points for floor contact.
   */
  addDebris(object: THREE.Object3D, velocity: THREE.Vector3, probes: THREE.Vector3[], radius: number, dispose: () => void): void {
    this.group.attach(object);
    // Reduced gore never detaches anything (the humanoid keeps the limb), and never makes a physical piece either.
    const backend = this.mode === 'reduced' ? this.floorBackend : this.debrisBackend;
    // A flying limb is a moving shadow caster until it is gone (shadow-rich-rooms D4).
    const unregister = shadowCasters.add(new RigidCaster(object));
    const disposeObject = dispose;
    dispose = () => {
      unregister();
      disposeObject();
    };
    const piece: DebrisPiece = {
      object,
      velocity: velocity.clone(),
      spin: new THREE.Vector3(this.rng.range(-7, 7), this.rng.range(-4, 4), this.rng.range(-7, 7)),
      probes,
      radius,
      age: 0,
      asleep: false,
      fading: -1,
      dispose,
      backend,
    };
    this.debris.push(piece);
    backend.add(piece);
    // Over budget: the oldest piece that isn't already fading sinks away.
    const live = this.debris.filter((d) => d.fading < 0);
    if (live.length > MAX_DEBRIS) {
      const oldest = live[0];
      if (oldest) {
        oldest.fading = 0;
        oldest.backend.release(oldest);
      }
    }
  }

  /** Spurt from `point` along `dir` (both local to `anchor`) for `duration` seconds. */
  spurt(
    anchor: THREE.Object3D,
    point: THREE.Vector3,
    dir: THREE.Vector3,
    duration = 1.5,
    dark = this.mode === 'reduced',
    clip?: GoreClip,
    opts?: { rate?: number; speed?: number; dripRate?: number },
  ): void {
    const ci = this.clipIndex(clip);
    const rate = opts?.rate ?? 290;
    const speed = opts?.speed ?? 3.1;
    const dripRate = opts?.dripRate ?? 16;
    this.emitters.push({ anchor, point: point.clone(), dir: dir.clone().normalize(), duration, age: 0, rate, speed, dark, clip: ci });
    // Then it keeps dripping for a while.
    this.emitters.push({ anchor, point: point.clone(), dir: dir.clone().normalize(), duration: duration * 4, age: 0, rate: dripRate, speed: 0.16, dark, clip: ci });
  }

  /**
   * A steady drip from `point` (local to `anchor`) for `duration` seconds, `rate` drops a second that fall nearly straight
   * down from wherever the anchor is: blood running from a mouth leaves a trail of drops behind someone walking.
   */
  drip(anchor: THREE.Object3D, point: THREE.Vector3, duration: number, rate = 16, dark = this.mode === 'reduced', clip?: GoreClip): void {
    anchor.updateWorldMatrix(true, false);
    const down = new THREE.Vector3(0, -1, 0).transformDirection(anchor.matrixWorld.clone().invert());
    this.emitters.push({ anchor, point: point.clone(), dir: down, duration, age: 0, rate, speed: 0.05, dark, clip: this.clipIndex(clip), steady: true });
  }

  /** Index of `clip` in the registry (added if new, the last slot is reused when full); -1 for none. */
  private clipIndex(clip: GoreClip | undefined): number {
    if (!clip) return -1;
    const i = this.clips.findIndex((c) => sameClip(c, clip));
    if (i >= 0) {
      // Same plane: the latest kill's clear band (or none) applies.
      this.clips[i] = { ...clip };
      return i;
    }
    if (this.clips.length < MAX_CLIPS) return this.clips.push({ ...clip }) - 1;
    this.clips[MAX_CLIPS - 1] = { ...clip };
    return MAX_CLIPS - 1;
  }

  /** Throw torn meat and bone fragments (Full gore only). `clip` keeps them on one side of a plane. */
  chunks(at: THREE.Vector3, dir: THREE.Vector3, count: number, clip?: GoreClip, speedScale = 1): void {
    if (this.mode === 'reduced') return;
    for (let n = 0; n < count; n++) {
      const c = this.chunkSlots[this.chunkCursor];
      this.chunkCursor = (this.chunkCursor + 1) % MAX_CHUNKS;
      if (!c) continue;
      c.live = true;
      c.resting = false;
      c.clip = this.clipIndex(clip);
      c.pos.copy(at);
      c.vel.copy(dir).multiplyScalar(this.rng.range(1, 3.2) * speedScale);
      c.vel.x += this.rng.range(-1.3, 1.3) * speedScale;
      c.vel.y += this.rng.range(0.6, 2.6) * Math.max(1, speedScale * 0.85);
      c.vel.z += this.rng.range(-1.3, 1.3) * speedScale;
      c.rot.setFromEuler(new THREE.Euler(this.rng.range(0, 6), this.rng.range(0, 6), this.rng.range(0, 6)));
      c.spin.set(this.rng.range(-14, 14), this.rng.range(-14, 14), this.rng.range(-14, 14));
      c.scale = this.rng.range(0.5, 1.5);
      this.clipChunk(c);
    }
  }

  /** Live meat/bone chunks currently placed (tests). */
  get liveChunkCount(): number {
    let n = 0;
    for (const c of this.chunkSlots) if (c.live) n++;
    return n;
  }

  /** Active emitter rates and speeds (tests). */
  get activeEmitters(): ReadonlyArray<Pick<Emitter, 'duration' | 'rate' | 'speed' | 'steady'>> {
    return this.emitters;
  }

  /** Short arterial wound spurt from a gunshot impact on `anchor`, scaled by shot intensity and capped. */
  woundSpurt(
    anchor: THREE.Object3D,
    point: THREE.Vector3,
    dir: THREE.Vector3,
    duration = 0.24,
    dark = this.mode === 'reduced',
    opts?: { rate?: number; speed?: number },
  ): void {
    const activeWounds = this.emitters.filter((e) => !e.steady && e.duration <= 0.55).length;
    if (activeWounds >= 10) return;
    const rate = opts?.rate ?? 170;
    const speed = opts?.speed ?? 3.1;
    this.emitters.push({ anchor, point: point.clone(), dir: dir.clone().normalize(), duration, age: 0, rate, speed, dark, clip: -1 });
  }

  /**
   * Single burst at a world point (bullet impact on flesh, ADR-0005). `spread` scales the scatter around `dir` (1: a
   * wide spray; under 1: a tight one, such as blood coughed from a mouth).
   */
  burst(at: THREE.Vector3, dir: THREE.Vector3, count = 30, dark = this.mode === 'reduced', clip?: GoreClip, spread = 1, speedScale = 1): void {
    const d = new THREE.Vector3();
    const ci = this.clipIndex(clip);
    // Reduced gore keeps the shape: dark blood and half the drops.
    if (this.mode === 'reduced') count = Math.ceil(count / 2);
    for (let i = 0; i < count; i++) {
      d.copy(dir).multiplyScalar(this.rng.range(0.8, 2.5) * speedScale);
      d.x += this.rng.range(-0.9, 0.9) * spread;
      d.y += this.rng.range(-0.3, 1.2) * spread;
      d.z += this.rng.range(-0.9, 0.9) * spread;
      this.emit(at, d, dark, ci);
    }
  }

  /**
   * Emit an expanding lit blood mist cloud at `at` (heavy impacts, limb severs, head explosions; spec combat-gore,
   * design D5). Stays within `MAX_MIST`, recycles the oldest slot first, and dissipates within `MIST_MAX_LIFE` (< 2 s).
   */
  mist(at: THREE.Vector3, radius = 0.55, dir?: THREE.Vector3, dark = this.mode === 'reduced'): number {
    const slot = this.mistCursor;
    this.mistCursor = (this.mistCursor + 1) % MAX_MIST;
    const m = this.mistSlots[slot]!;
    m.live = true;
    m.id = ++this.mistSeq;
    m.pos.copy(at);
    if (dir && dir.lengthSq() > 1e-8) {
      m.vel.copy(dir).normalize().multiplyScalar(this.rng.range(0.35, 0.75));
      m.vel.y += this.rng.range(0.08, 0.28);
    } else {
      m.vel.set(this.rng.range(-0.18, 0.18), this.rng.range(0.1, 0.28), this.rng.range(-0.18, 0.18));
    }
    m.rot.setFromEuler(new THREE.Euler(this.rng.range(-0.3, 0.3), this.rng.range(0, Math.PI * 2), this.rng.range(-0.3, 0.3)));
    m.radius = Math.max(0.2, radius);
    m.age = 0;
    m.life = this.rng.range(1.15, MIST_MAX_LIFE);
    m.dark = dark;
    this.mistMesh.setColorAt(slot, dark ? MIST_REDUCED : MIST_FULL);
    if (this.mistMesh.instanceColor) this.mistMesh.instanceColor.needsUpdate = true;
    this.writeMistSlot(slot);
    return slot;
  }

  /** Active live blood mist clouds (at most `MAX_MIST`). */
  get activeMistCount(): number {
    let n = 0;
    for (const m of this.mistSlots) if (m.live) n++;
    return n;
  }

  /** Live mist slot details for rule verification tests. */
  mistInfo(): Array<{ id: number; pos: THREE.Vector3; dark: boolean; color: THREE.Color; alpha: number }> {
    const out: Array<{ id: number; pos: THREE.Vector3; dark: boolean; color: THREE.Color; alpha: number }> = [];
    this.mistSlots.forEach((m, i) => {
      if (!m.live) return;
      const color = new THREE.Color();
      this.mistMesh.getColorAt(i, color);
      out.push({ id: m.id, pos: m.pos.clone(), dark: m.dark, color, alpha: this.mistAlpha.getX(i) });
    });
    return out;
  }

  private writeMistSlot(i: number): void {
    const m = this.mistSlots[i]!;
    if (!m.live) {
      this.mistMesh.setMatrixAt(i, this.mistZero);
      this.mistAlpha.setX(i, 0);
    } else {
      const k = Math.min(1, m.age / m.life);
      const scale = m.radius * (0.28 + 1.05 * (1 - (1 - k) ** 2.6));
      const fadeIn = Math.min(1, (m.age + 0.012) / 0.05);
      const peak = m.dark ? 0.62 : 0.76;
      this.mistAlpha.setX(i, peak * fadeIn * (1 - k) ** 1.65);
      this.cm.compose(m.pos, m.rot, this.cs.setScalar(scale));
      this.mistMesh.setMatrixAt(i, this.cm);
    }
    this.mistMesh.instanceMatrix.needsUpdate = true;
    this.mistAlpha.needsUpdate = true;
  }

  private readonly mistZero = new THREE.Matrix4().makeScale(0, 0, 0);

  private updateMist(dt: number): void {
    for (let i = 0; i < MAX_MIST; i++) {
      const m = this.mistSlots[i]!;
      if (!m.live) continue;
      m.age += dt;
      if (m.age >= m.life) {
        m.live = false;
        this.writeMistSlot(i);
        continue;
      }
      m.vel.multiplyScalar(Math.max(0, 1 - dt * 2.4));
      m.vel.y -= 0.25 * dt;
      m.pos.addScaledVector(m.vel, dt);
      const minY = this.floorY(m.pos.x, m.pos.z) + m.radius * 0.22;
      if (m.pos.y < minY) m.pos.y = minY;
      this.writeMistSlot(i);
    }
  }

  /** Grow a floor pool under a world point (on the floor height there, or at `y`: a prop top a piece landed on). */
  pool(at: THREE.Vector3, size: number, dark = this.mode === 'reduced', y?: number): void {
    // Under standing water blood clouds the water instead of pooling on the floor.
    const level = this.waterLevelAt?.(at.x, at.z) ?? null;
    if (level !== null && (y ?? this.floorY(at.x, at.z)) < level - 0.02) {
      this.cloud(at, level, size, dark);
      return;
    }
    let p = this.pools.length < MAX_POOLS ? undefined : this.pools[this.poolCursor];
    if (!p) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.poolMats.full);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 1;
      this.group.add(mesh);
      p = { mesh, target: size, grow: 0 };
      this.pools.push(p);
    } else {
      this.poolCursor = (this.poolCursor + 1) % MAX_POOLS;
    }
    p.mesh.material = dark ? this.poolMats.reduced : this.poolMats.full;
    p.mesh.position.set(at.x, (y ?? this.floorY(at.x, at.z)) + 0.004, at.z);
    p.mesh.rotation.z = this.rng.range(0, Math.PI * 2);
    p.mesh.scale.setScalar(0.001);
    p.target = size * this.rng.range(0.8, 1.2);
    p.grow = 0;
  }

  /** A spreading blood cloud just under a water surface at `level`. */
  private cloud(at: THREE.Vector3, level: number, size: number, dark: boolean): void {
    const cloudMats = this.ensureCloudMats();
    let c = this.clouds.length < MAX_CLOUDS ? undefined : this.clouds[this.cloudCursor];
    if (!c) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cloudMats.full.clone());
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 1;
      mesh.name = 'gore-blood-cloud';
      this.group.add(mesh);
      c = { mesh, age: 0, size };
      this.clouds.push(c);
    } else this.cloudCursor = (this.cloudCursor + 1) % MAX_CLOUDS;
    const mat = c.mesh.material as THREE.MeshStandardMaterial;
    mat.color.copy((dark ? cloudMats.reduced : cloudMats.full).color);
    mat.opacity = 0.8;
    c.mesh.position.set(at.x, level - 0.03, at.z);
    c.mesh.rotation.z = this.rng.range(0, Math.PI * 2);
    c.mesh.scale.setScalar(size * 0.4);
    c.mesh.visible = true;
    c.age = 0;
    c.size = size;
  }

  /** Blood clouds under water (tests). */
  cloudCount(): number {
    return this.clouds.filter((c) => c.mesh.visible).length;
  }

  update(dt: number): void {
    this.updateDebris(dt);
    this.updateEmitters(dt);
    this.updateParticles(dt);
    this.updateChunks(dt);
    this.updateMist(dt);
    this.decals.update(dt);
    for (const m of this.glassMarks) {
      if (m.age >= m.run) continue;
      m.age = Math.min(m.run, m.age + dt);
      const k = m.age / m.run;
      const [w, h] = (m.mesh.userData['full'] as [number, number] | undefined) ?? [1, 1];
      if (m.kind === 'streak') m.mesh.scale.set(w, Math.max(0.001, h * (1 - (1 - k) ** 2)), 1);
      else m.mesh.scale.set(w * (0.3 + 0.7 * k), h * (0.3 + 0.7 * k), 1);
    }
    for (const c of this.clouds) {
      if (c.age >= CLOUD_LIFE) continue;
      c.age = Math.min(CLOUD_LIFE, c.age + dt);
      const k = c.age / CLOUD_LIFE;
      // Spreads quickly, then slowly, while it thins out.
      c.mesh.scale.setScalar(c.size * (0.4 + 2.6 * (1 - (1 - k) ** 3)));
      (c.mesh.material as THREE.MeshStandardMaterial).opacity = 0.8 * (1 - k) ** 1.5;
      c.mesh.visible = c.age < CLOUD_LIFE;
    }
    for (const p of this.pools) {
      if (p.grow >= 1) continue;
      p.grow = Math.min(1, p.grow + dt / 2.5);
      p.mesh.scale.setScalar(Math.max(0.001, p.target * (1 - (1 - p.grow) ** 3)));
    }
  }

  clear(): void {
    for (const d of this.debris) {
      if (d.fading < 0) d.backend.release(d);
      d.object.removeFromParent();
      d.dispose();
    }
    this.debris.length = 0;
    this.decals.clear();
    this.emitters.length = 0;
    for (const p of this.pools) p.mesh.removeFromParent();
    this.pools.length = 0;
    for (const c of this.clouds) c.mesh.removeFromParent();
    this.clouds.length = 0;
    this.cloudCursor = 0;
    for (const m of this.glassMarks) m.mesh.removeFromParent();
    this.glassMarks.length = 0;
    this.glassCursor = 0;
    this.poolCursor = 0;
    this.pPos.fill(-999);
    this.pLife.fill(0);
    this.pSize.fill(0);
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_DROP_MARKS; i++) this.dropMarks.setMatrixAt(i, hide);
    this.dropMarks.instanceMatrix.needsUpdate = true;
    this.dropMarkCursor = 0;
    this.dropMarkCount = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.chunkSlots.forEach((c, i) => {
      c.live = false;
      this.chunkMesh.setMatrixAt(i, zero);
    });
    this.chunkMesh.instanceMatrix.needsUpdate = true;
    this.mistSlots.forEach((m, i) => {
      m.live = false;
      this.mistMesh.setMatrixAt(i, zero);
      this.mistAlpha.setX(i, 0);
    });
    this.mistMesh.instanceMatrix.needsUpdate = true;
    this.mistAlpha.needsUpdate = true;
    this.mistCursor = 0;
  }

  private readonly cm = new THREE.Matrix4();
  private readonly cs = new THREE.Vector3();
  private readonly cq = new THREE.Quaternion();

  private clipChunk(c: { pos: THREE.Vector3; vel: THREE.Vector3; clip: number }): void {
    const clip = c.clip >= 0 ? this.clips[c.clip] : undefined;
    if (!clip) return;
    const [np, nv] = clipCoord(clip, c.pos[clip.axis], c.vel[clip.axis]);
    c.pos[clip.axis] = np;
    c.vel[clip.axis] = nv;
  }

  /** Flying chunks as one moving shadow caster (shadow-rich-rooms D4): their bounds while any fly, none once all rest. */
  readonly shadowCaster = new ManualCaster((out) => {
    if (this.flying.isEmpty()) return false;
    this.flying.getBoundingSphere(out);
    out.radius += 0.05;
    return true;
  });
  private readonly flying = new THREE.Box3();

  private updateChunks(dt: number): void {
    let dirty = false;
    this.flying.makeEmpty();
    this.chunkSlots.forEach((c, i) => {
      if (!c.live || c.resting) return;
      dirty = true;
      this.flying.expandByPoint(c.pos);
      c.vel.y -= GRAVITY * dt;
      c.pos.addScaledVector(c.vel, dt);
      const a = c.spin.length() * dt;
      if (a > 1e-6) c.rot.premultiply(this.cq.setFromAxisAngle(this.cs.copy(c.spin).normalize(), a));
      this.clipChunk(c);
      const floor = this.floorY(c.pos.x, c.pos.z) + 0.012 * c.scale;
      if (c.pos.y < floor) {
        if (c.vel.y < -1.5) this.onLand?.(c.pos.x, floor, c.pos.z, 0.08 * c.scale);
        c.pos.y = floor;
        c.vel.y *= -0.18;
        c.vel.x *= 0.45;
        c.vel.z *= 0.45;
        c.spin.multiplyScalar(0.4);
        if (c.vel.lengthSq() < 0.01) c.resting = true;
      }
      this.cm.compose(c.pos, c.rot, this.cs.setScalar(c.scale));
      this.chunkMesh.setMatrixAt(i, this.cm);
    });
    if (dirty) {
      this.chunkMesh.instanceMatrix.needsUpdate = true;
      this.shadowCaster.bump();
    }
  }

  // ---------------------------------------------------------------- internals

  private readonly tmp = new THREE.Vector3();
  private readonly onImpact = (hit: DebrisImpact): void => this.markImpact(hit);
  private readonly backendPieces = new Map<DebrisBackend, DebrisPiece[]>();

  /** Age and fade every piece here; each backend moves its own live pieces (adopt-physics-engine D5). */
  private updateDebris(dt: number): void {
    for (const list of this.backendPieces.values()) list.length = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      if (!d) continue;
      d.age += dt;
      const o = d.object;
      if (d.fading >= 0) {
        d.fading += dt;
        o.position.y -= dt * 0.08;
        o.scale.multiplyScalar(Math.max(0, 1 - dt / FADE_TIME));
        if (d.fading > FADE_TIME) {
          o.removeFromParent();
          d.dispose();
          this.debris.splice(i, 1);
        }
        continue;
      }
      let list = this.backendPieces.get(d.backend);
      if (!list) this.backendPieces.set(d.backend, (list = []));
      list.push(d);
    }
    for (const [backend, list] of this.backendPieces) if (list.length) backend.update(list, dt, this.onImpact);
    // A piece at rest that never reported a floor or top contact leaves its landing mark where it lies (D11).
    for (const list of this.backendPieces.values()) {
      for (const d of list) {
        if (!d.asleep || d.landMarked || d.fading >= 0) continue;
        d.landMarked = true;
        const at = restPoint(d, this.floorY, this.restAt);
        for (const clip of this.clips) at[clip.axis] = clipCoord(clip, at[clip.axis], 0)[0];
        this.landMark(at, d);
      }
    }
  }

  private readonly ePos = new THREE.Vector3();
  private readonly eDir = new THREE.Vector3();
  private readonly eVel = new THREE.Vector3();

  private updateEmitters(dt: number): void {
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const e = this.emitters[i];
      if (!e) continue;
      e.age += dt;
      if (e.age > e.duration || !e.anchor.parent) {
        this.emitters.splice(i, 1);
        continue;
      }
      // Pulsing, weakening spurt (a drip keeps its rate).
      const life = e.steady ? 1 : 1 - e.age / e.duration;
      const pulse = e.steady ? 1 : 0.45 + 0.55 * Math.max(0, Math.sin(e.age * 13));
      const scatter = e.steady ? 0.15 : 1;
      const n = e.rate * dt * life * pulse * (this.mode === 'reduced' ? 0.5 : 1);
      const count = Math.floor(n) + (this.rng.chance(n % 1) ? 1 : 0);
      if (count === 0) continue;
      e.anchor.updateWorldMatrix(true, false);
      this.ePos.copy(e.point).applyMatrix4(e.anchor.matrixWorld);
      this.eDir.copy(e.dir).transformDirection(e.anchor.matrixWorld);
      for (let k = 0; k < count; k++) {
        this.eVel.copy(this.eDir).multiplyScalar(e.speed * life * this.rng.range(0.5, 1.1));
        this.eVel.x += this.rng.range(-0.3, 0.3) * scatter;
        this.eVel.y += this.rng.range(-0.2, 0.4) * scatter;
        this.eVel.z += this.rng.range(-0.3, 0.3) * scatter;
        this.emit(this.ePos, this.eVel, e.dark, e.clip);
      }
    }
  }

  private emit(at: THREE.Vector3, vel: THREE.Vector3, dark: boolean, clip = -1): void {
    const i = this.pCursor;
    this.pClip[i] = clip;
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
    const k = i * 3;
    this.pPos[k] = at.x;
    this.pPos[k + 1] = at.y;
    this.pPos[k + 2] = at.z;
    this.pVel[k] = vel.x;
    this.pVel[k + 1] = vel.y;
    this.pVel[k + 2] = vel.z;
    const shade = this.rng.next();
    if (dark) {
      const g = 0.045 + 0.025 * shade;
      this.pCol[k] = g;
      this.pCol[k + 1] = g;
      this.pCol[k + 2] = g;
    } else {
      this.tmpColor.copy(DROP_DARK).lerp(DROP_BRIGHT, shade);
      this.pCol[k] = this.tmpColor.r;
      this.pCol[k + 1] = this.tmpColor.g;
      this.pCol[k + 2] = this.tmpColor.b;
    }
    // Readable arterial drops mixed with finer spray.
    this.pSize[i] = DROP_SIZE.min + (DROP_SIZE.max - DROP_SIZE.min) * this.rng.next() ** 1.4;
    this.pLife[i] = this.rng.range(1.6, 2.6);
  }

  private updateParticles(dt: number): void {
    let any = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const life = this.pLife[i] ?? 0;
      if (life <= 0) continue;
      any = true;
      const k = i * 3;
      const nl = life - dt;
      this.pLife[i] = nl;
      if (nl <= 0) {
        this.pPos[k + 1] = -999;
        this.pSize[i] = 0;
        continue;
      }
      let vy = (this.pVel[k + 1] ?? 0) - GRAVITY * dt;
      let x = (this.pPos[k] ?? 0) + (this.pVel[k] ?? 0) * dt;
      let y = (this.pPos[k + 1] ?? 0) + vy * dt;
      let z = (this.pPos[k + 2] ?? 0) + (this.pVel[k + 2] ?? 0) * dt;
      const ci = this.pClip[i] ?? -1;
      const clip = ci >= 0 ? this.clips[ci] : undefined;
      if (clip) {
        // Blood that reaches the plane (the glass) stops on it and runs down instead of passing through.
        const ax = AXIS_INDEX[clip.axis];
        const cur = ax === 0 ? x : ax === 1 ? y : z;
        const [np] = clipCoord(clip, cur, ax === 1 ? vy : (this.pVel[k + ax] ?? 0));
        if (np !== cur) {
          // Where along this step it reached the plane: a long step can also carry it past the floor.
          const prev = this.pPos[k + ax] ?? cur;
          const f = cur !== prev ? Math.min(1, Math.max(0, (np - prev) / (cur - prev))) : 1;
          const px = this.pPos[k] ?? x;
          const py = this.pPos[k + 1] ?? y;
          const pz = this.pPos[k + 2] ?? z;
          const hx = ax === 0 ? np : px + (x - px) * f;
          const hy = ax === 1 ? np : py + (y - py) * f;
          const hz = ax === 2 ? np : pz + (z - pz) * f;
          if (ax === 1 || hy >= this.floorY(hx, hz)) {
            // A drop reaching the plane (the glass) lands on it: a mark where it struck, and the drop is gone.
            this.landDrop(i, hx, hy, hz, clip);
            continue;
          }
          // It reached the floor before the glass: it lands on the floor below (the check after this), on its own side.
          if (ax === 0) x = np;
          else z = np;
        }
      }
      const fy = this.floorY(x, z) + 0.006;
      if (this.colliderWorld) {
        const px = this.pPos[k] ?? x;
        const py = this.pPos[k + 1] ?? y;
        const pz = this.pPos[k + 2] ?? z;
        const dx = x - px;
        const dy = y - py;
        const dz = z - pz;
        const horiz2 = dx * dx + dz * dz;
        if (horiz2 > 1e-9) {
          const stepLen = Math.sqrt(horiz2 + dy * dy);
          this.stepOrig.set(px, py, pz);
          this.stepDir.set(dx / stepLen, dy / stepLen, dz / stepLen);
          const solid = rayWorldHit(this.colliderWorld, this.stepOrig, this.stepDir, stepLen);
          if (solid && solid.distance <= stepLen) {
            this.stepHit.copy(this.stepOrig).addScaledVector(this.stepDir, solid.distance);
            entryNormal(solid.box, this.stepHit, this.stepDir, this.stepNormal);
            const b = solid.box as Aabb & { tag?: string; acoustic?: string };
            const isSolidWall = Math.abs(this.stepNormal.y) < 0.5 && (solid.box.max[1] - solid.box.min[1] >= WALL_BOX_HEIGHT || Boolean(b.acoustic));
            if (isSolidWall && this.stepHit.y >= this.floorY(this.stepHit.x, this.stepHit.z)) {
              this.landWallDrop(i, this.stepHit, this.stepNormal, solid.box);
              continue;
            }
          }
        }
      }
      if (y < fy) {
        // A drop hitting the floor (or a prop top) splats there and is gone.
        this.landDrop(i, x, fy, z, null);
        continue;
      }
      this.pPos[k] = x;
      this.pPos[k + 1] = y;
      this.pPos[k + 2] = z;
      this.pVel[k + 1] = vy;
    }
    if (any) {
      const g = this.drops.geometry;
      for (const name of ['iPos', 'iVel', 'iColor', 'iSize']) (g.getAttribute(name) as THREE.InstancedBufferAttribute).needsUpdate = true;
    }
  }

  private readonly stepOrig = new THREE.Vector3();
  private readonly stepDir = new THREE.Vector3();
  private readonly stepHit = new THREE.Vector3();
  private readonly stepNormal = new THREE.Vector3();

  /** Retire drop `i` on a solid level wall face, stamping 1 in `DROP_MARK_EVERY` oriented marks (skipping doors). */
  private landWallDrop(i: number, hit: THREE.Vector3, normal: THREE.Vector3, box: Aabb): void {
    const k = i * 3;
    const size = this.pSize[i] ?? DROP_SIZE.min;
    this.pLife[i] = 0;
    this.pPos[k + 1] = -999;
    this.pSize[i] = 0;
    const b = box as Aabb & { tag?: string; acoustic?: string };
    if (b.tag?.startsWith('door:')) return;
    if (++this.dropLanding % DROP_MARK_EVERY !== 0) return;
    const s = clampToFace(hit, normal, box, size * this.rng.range(1.8, 3.6), this.tmp);
    if (s < 0.004) return;
    const standoff = b.acoustic ? 0.004 : WALL_DECAL_STANDOFF;
    this.tmp.addScaledVector(normal, standoff);
    this.dropQ.setFromUnitVectors(this.zAxis, normal).multiply(this.dropSpin.setFromAxisAngle(this.zAxis, this.rng.range(0, Math.PI * 2)));
    this.dropMark.compose(this.tmp, this.dropQ, this.dropScale.set(s, s * this.rng.range(0.85, 1.45), 1));
    const slot = this.dropMarkCursor;
    this.dropMarkCursor = (this.dropMarkCursor + 1) % MAX_DROP_MARKS;
    this.dropMarkCount = Math.min(MAX_DROP_MARKS, this.dropMarkCount + 1);
    this.dropMarks.setMatrixAt(slot, this.dropMark);
    this.dropBirth.setX(slot, this.decals.time.value);
    this.dropBirth.needsUpdate = true;
    this.tmpColor.setRGB(this.pCol[k] ?? 0.3, this.pCol[k + 1] ?? 0, this.pCol[k + 2] ?? 0);
    this.dropMarks.setColorAt(slot, this.tmpColor);
    this.dropMarks.instanceMatrix.needsUpdate = true;
    if (this.dropMarks.instanceColor) this.dropMarks.instanceColor.needsUpdate = true;
  }

  /** Retire drop `i` where it landed at (x, y, z), leaving a mark there for one in `DROP_MARK_EVERY` (on `clip`'s plane, else the floor). */
  private landDrop(i: number, x: number, y: number, z: number, clip: GoreClip | null): void {
    const k = i * 3;
    const size = this.pSize[i] ?? DROP_SIZE.min;
    this.pLife[i] = 0;
    this.pPos[k + 1] = -999;
    this.pSize[i] = 0;
    if (++this.dropLanding % DROP_MARK_EVERY !== 0) return;
    const m = this.dropMark;
    const at = this.tmp.set(x, y, z);
    const s = size * this.rng.range(1.6, 3.2);
    if (clip) {
      // Nothing below the floor, and nothing in the pane's clear view band (infection-kills "Clear view band").
      if (clip.axis !== 'y' && y < this.floorY(x, z)) return;
      if (clip.band && clip.axis !== 'y' && y + s / 2 > clip.band.min && y - s / 2 < clip.band.max) return;
      // On the pane's face, facing back toward the side the blood came from.
      const n = this.dropNormal.set(0, 0, 0);
      n[clip.axis] = clip.keep === 'above' ? 1 : -1;
      at[clip.axis] = clip.at;
      at.addScaledVector(n, 0.003);
      this.dropQ.setFromUnitVectors(this.zAxis, n);
    } else {
      at.y += 0.002;
      this.dropQ.setFromUnitVectors(this.zAxis, this.yAxis);
    }
    this.dropQ.multiply(this.dropSpin.setFromAxisAngle(this.zAxis, this.rng.range(0, Math.PI * 2)));
    m.compose(at, this.dropQ, this.dropScale.set(s, s * this.rng.range(0.7, 1.3), 1));
    const slot = this.dropMarkCursor;
    this.dropMarkCursor = (this.dropMarkCursor + 1) % MAX_DROP_MARKS;
    this.dropMarkCount = Math.min(MAX_DROP_MARKS, this.dropMarkCount + 1);
    this.dropMarks.setMatrixAt(slot, m);
    this.dropBirth.setX(slot, this.decals.time.value);
    this.dropBirth.needsUpdate = true;
    this.tmpColor.setRGB(this.pCol[k] ?? 0.3, this.pCol[k + 1] ?? 0, this.pCol[k + 2] ?? 0);
    this.dropMarks.setColorAt(slot, this.tmpColor);
    this.dropMarks.instanceMatrix.needsUpdate = true;
    if (this.dropMarks.instanceColor) this.dropMarks.instanceColor.needsUpdate = true;
  }

  private readonly dropMark = new THREE.Matrix4();
  private readonly dropQ = new THREE.Quaternion();
  private readonly dropSpin = new THREE.Quaternion();
  private readonly dropScale = new THREE.Vector3();
  private readonly dropNormal = new THREE.Vector3();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);
  private readonly yAxis = new THREE.Vector3(0, 1, 0);
  private readonly tmpColor = new THREE.Color();

  /** Drop marks placed so far (tests), up to MAX_DROP_MARKS. */
  get dropMarkTotal(): number {
    return this.dropMarkCount;
  }

  /** The droplet mesh and how many drops it can hold (tests: one draw call, the old buffer size). */
  get droplets(): { mesh: THREE.Mesh; capacity: number } {
    return { mesh: this.drops, capacity: MAX_PARTICLES };
  }

  /** Dispose all gore geometries, materials, canvas/data textures, and module-level cloudTex. */
  private readonly unregisterCaster: () => void;

  dispose(): void {
    this.unregisterCaster();
    this.clear();
    this.drops.geometry.dispose();
    this.drops.material.dispose();
    this.dropMarks.geometry.dispose();
    const dm = this.dropMarks.material as THREE.MeshStandardMaterial;
    dm.alphaMap?.dispose();
    dm.dispose();
    this.chunkMesh.geometry.dispose();
    (this.chunkMesh.material as THREE.Material).dispose();
    this.mistMesh.geometry.dispose();
    this.mistMesh.material.dispose();
    this.glassPlane.dispose();
    this.streakPlane.dispose();
    this.decals.dispose();
    const mats: THREE.MeshStandardMaterial[] = [this.poolMats.full, this.poolMats.reduced];
    if (this.cloudMats) mats.push(this.cloudMats.full, this.cloudMats.reduced);
    if (this.glassMats) mats.push(...Object.values(this.glassMats));
    if (this.crackMats) mats.push(...this.crackMats);
    const textures = new Set<THREE.Texture>();
    for (const m of mats) {
      if (m.map) textures.add(m.map);
      if (m.alphaMap) textures.add(m.alphaMap);
      if (m.normalMap) textures.add(m.normalMap);
      m.dispose();
    }
    for (const t of textures) t.dispose();
    this.cloudMats = null;
    this.glassMats = null;
    this.crackMats = null;
    if (cloudTex) {
      cloudTex.dispose();
      cloudTex = undefined;
    }
    this.group.clear();
  }
}
