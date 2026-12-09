import * as THREE from 'three';
import { trackAsset } from '../core/pendingAssets.ts';
import type { Rng } from '../core/rng.ts';
import type { Aabb } from './motor.ts';
import { BLOOD_GLSL } from './bloodPalette.ts';

/**
 * Photographic blood decals made during play (openspec visceral-gore-overhaul, spec blood-decals): spatter, smears and
 * gravity-aligned drips sprayed onto walls, floors and ceilings from gunshots, limb severs and head explosions, plus
 * the puddle and spatter a severed piece leaves where it lands.
 *
 * One instanced mesh (one draw call) over a 4 x 3 atlas of the CC0 blood textures in `public/assets/textures/blood/`
 * (design D2), ring-buffered at `MAX_BLOOD_DECALS = 512`. Each instance picks its atlas cell and whether it is drawn
 * in reduced gore: the texture's alpha only, a neutral dark colour with no red.
 */

/** Decals made during play at once; the next replaces the oldest (design D2). */
export const MAX_BLOOD_DECALS = 512;
/** Decals one player shot may add across all struck bodies and surfaces (spec blood-decals, design D3). */
export const WALL_SPRAY_PER_SHOT = 14;
/** A close heavy blast (a shotgun into the chest) may add this many: about three times a pistol hit's reach for blood. */
export const HEAVY_SPRAY_PER_SHOT = 44;
/** Shot intensity from which a blast counts as heavy: more decals per struck point and the heavy cap. */
export const HEAVY_SPRAY_INTENSITY = 1.0;

/** Decals one player shot may add, from its strongest target's intensity: 14 up to 0.8, rising to 44 at 1.0 and over. */
export function sprayCapForIntensity(intensity: number): number {
  const t = Math.min(1, Math.max(0, (intensity - 0.8) / (HEAVY_SPRAY_INTENSITY - 0.8)));
  return Math.round(WALL_SPRAY_PER_SHOT + (HEAVY_SPRAY_PER_SHOT - WALL_SPRAY_PER_SHOT) * t);
}
/** Decals one limb sever or head explosion may add across surrounding surfaces (spec blood-decals, design D3). */
export const LIMB_SPRAY_CAP = 12;
export const HEAD_BURST_SPRAY_CAP = 16;
/**
 * How far a wall decal stands off a wall's collider face: the frontmost relief of the wall finish (panels and trim,
 * 0.06 m; `WALL_RELIEF` in kit/detail.ts) plus the kit's 0.004 m decal standoff (level-kit "Wall decals sit in front of
 * the wall's relief").
 */
export const WALL_DECAL_STANDOFF = 0.064;
/** A shorter box (a prop) has no relief: its decal sits just off the face. */
export const PROP_DECAL_STANDOFF = 0.006;
/** Ceiling and floor standoffs (m) so runtime spray sits cleanly in front of slabs (design D3). */
export const CEILING_DECAL_STANDOFF = 0.008;
export const FLOOR_DECAL_STANDOFF = 0.005;
/** A box at least this tall (m) is taken for a wall, with relief in front of its collider face. */
export const WALL_BOX_HEIGHT = 2;
/** Minimum ceiling underside height above the floor (m) for ceiling blood spray (design D3). */
export const CEILING_MIN_HEIGHT = 2.1;
/** Grey a reduced-gore decal is drawn in: the same in red, green and blue. */
export const REDUCED_SHADE = 0.045;
/**
 * The mean (linear) red of the opaque texels of the decal photos, measured once over `public/assets/textures/blood/`
 * (pixel-weighted 0.066, per-file 0.077). A texel's red over this is its ink: 1 is a typical photo texel, so the palette
 * colour sets the hue and the photo only the shape and the detail inside it (design D10).
 */
export const DECAL_INK_REF = 0.07;
/** Most ink a texel draws, so a dense texel is never brighter than 1.25 x the palette colour. */
const INK_MAX = 1.25;
/** Seconds of play time a decal stays wet, then takes to dry (design D11): fresh until `DRY_START`, dry by `DRY_END`. */
export const DRY_START = 20;
export const DRY_END = 120;
/** How long a drip takes to run its full length (s, design D12). */
export const DRIP_RUN_MIN = 1.5;
export const DRIP_RUN_MAX = 3;
/** The top of a drip (its impact blob) shows from the first frame: the fraction of the cell height. */
const DRIP_HEAD = 0.14;

/** 0 wet .. 1 dry for a decal `age` seconds old (play time): the CPU twin of the vertex shader's `smoothstep`. */
export function dryness(age: number): number {
  const t = Math.min(1, Math.max(0, (age - DRY_START) / (DRY_END - DRY_START)));
  return t * t * (3 - 2 * t);
}

/** The atlas: 4 x 3 cells of `CELL` px (1536 x 1152). Spatters, puddles, downward wall drips, and a fan smear. */
const CELL = 384;
const COLS = 4;
const ROWS = 3;
export const DECAL_TEXTURES = [
  'spatter_01', 'spatter_02', 'spatter_03', 'spatter_04', 'spatter_05',
  'drop_01', 'drop_02', 'drop_03',
  'leak_01', 'leak_02', 'leak_03',
  'smear_01',
] as const;
const SPATTER_CELLS = [0, 1, 2, 3, 4] as const;
const PUDDLE_CELLS = [5, 6, 7] as const;
const DRIP_CELLS = [8, 9, 10] as const;
const SMEAR_CELLS = [11] as const;
/** Texels kept clear at each cell edge so mip levels do not bleed a neighbour in. */
const INSET = 2;

export type DecalKind = 'spatter' | 'puddle' | 'drip' | 'smear';

export interface DecalStamp {
  /** Centre of the decal, already stood off the surface. */
  at: THREE.Vector3;
  /** Unit normal of the surface, out of it. */
  normal: THREE.Vector3;
  kind: DecalKind;
  /** Base width (m) once grown; height is `size * (stretch ?? 1)`. */
  size: number;
  dark: boolean;
  /** Seconds before it shows, then seconds it takes to grow to full size. */
  delay?: number;
  grow?: number;
  /** Optional elongation along the decal's local Y axis (`>= 1` for directional floor fan smears or long wall drips). */
  stretch?: number;
  /** Optional tangent direction on the surface to align the decal's local +Y axis with (e.g. shot travel on a floor). */
  along?: THREE.Vector3;
}

/** A surface hit behind a body or around a sever/head-burst (`fireShot` / `projectBloodSpray`). */
export interface SprayTarget {
  /** Where the blood ray meets the surface. */
  point: THREE.Vector3;
  /** Unit normal of the surface, out of it toward the source. */
  normal: THREE.Vector3;
  /** Metres from the wound to the surface. */
  gap: number;
  /** The collider box the surface belongs to, or null when projected directly onto `floorY`. */
  box: Aabb | null;
  /** Ray direction from the wound toward `point` (used to orient directional floor fans). */
  dir?: THREE.Vector3;
  /** Normalized gore intensity (`0.15..1.5`) driving decal count, size and close-wall drips. */
  intensity?: number;
}

/**
 * Keep a square decal of `size` centred near `center` wholly on the face of `box` whose normal is `normal` (a unit axis):
 * the centre is moved in from the edges by half the size, and the size shrinks to the face where the face is smaller.
 * Writes the clamped centre into `out` and returns the size.
 */
export function clampToFace(center: THREE.Vector3, normal: THREE.Vector3, box: Aabb, size: number, out: THREE.Vector3): number {
  const axis = Math.abs(normal.x) > 0.5 ? 0 : Math.abs(normal.y) > 0.5 ? 1 : 2;
  const c = [center.x, center.y, center.z];
  let s = size;
  for (let k = 0; k < 3; k++) if (k !== axis) s = Math.min(s, box.max[k]! - box.min[k]!);
  s = Math.max(0, s);
  for (let k = 0; k < 3; k++) {
    if (k === axis) continue;
    const lo = box.min[k]! + s / 2;
    const hi = box.max[k]! - s / 2;
    c[k] = Math.min(hi, Math.max(lo, c[k]!));
  }
  out.set(c[0]!, c[1]!, c[2]!);
  return s;
}

/** How far a decal on `box` stands off its face. */
export function decalStandoff(box: Aabb | null, normal?: THREE.Vector3): number {
  if (normal && normal.y > 0.5) return FLOOR_DECAL_STANDOFF;
  if (normal && normal.y < -0.5) return CEILING_DECAL_STANDOFF;
  if (!box) return WALL_DECAL_STANDOFF;
  return box.max[1] - box.min[1] >= WALL_BOX_HEIGHT ? WALL_DECAL_STANDOFF : PROP_DECAL_STANDOFF;
}

const ATLAS_W = CELL * COLS;
const ATLAS_H = CELL * ROWS;
const VERTEX_HEAD = /* glsl */ `#include <common>
attribute vec4 aCell;
attribute float aDark;
// x: gore clock when stamped, y: how much of a drip has run (1 for the rest), z: wet rim strength (puddle, smear, drip).
attribute vec3 aLife;
uniform float uGoreTime;
varying float vDark;
varying float vDry;
varying float vReveal;
varying float vRim;
varying vec2 vQuadUv;
varying vec4 vCell;`;
const VERTEX_UV = /* glsl */ `#include <uv_vertex>
vQuadUv = uv;
#ifdef USE_MAP
vMapUv = vMapUv * aCell.zw + aCell.xy;
#endif
vDark = aDark;
vDry = smoothstep(${DRY_START.toFixed(1)}, ${DRY_END.toFixed(1)}, uGoreTime - aLife.x);
vReveal = aLife.y;
vRim = aLife.z * (1.0 - vDry);
vCell = aCell;`;
const FRAGMENT_HEAD = /* glsl */ `#include <common>
varying float vDark;
varying float vDry;
varying float vReveal;
varying float vRim;
varying vec2 vQuadUv;
varying vec4 vCell;`;
/**
 * After the texel is applied: a drip is shown from the top down as it runs (design D12); the colour is the palette's,
 * fresh to dried by dryness, inked by the photo's red (D10, D11); in reduced gore the alpha stays and the colour is a
 * neutral grey (no red).
 */
const FRAGMENT_MAP = /* glsl */ `#include <map_fragment>
if (vReveal < 1.0) {
  float edge = 1.0 - (${DRIP_HEAD.toFixed(2)} + ${(1 - DRIP_HEAD).toFixed(2)} * vReveal);
  diffuseColor.a *= smoothstep(edge - 0.03, edge + 0.02, vQuadUv.y);
}
float ink = clamp(diffuseColor.r / ${DECAL_INK_REF.toFixed(3)}, 0.0, ${INK_MAX.toFixed(2)});
diffuseColor.rgb = ink * mix(${BLOOD_GLSL.FRESH}, ${BLOOD_GLSL.DRIED}, vDry);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${REDUCED_SHADE.toFixed(3)}), vDark);`;
/** Wet blood is glossy; dry blood is matte. */
const FRAGMENT_ROUGH = /* glsl */ `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.62, vDry);`;
/**
 * The wet rim (design D12): the atlas alpha one and a half texels either side, inside the cell, is the slope of the
 * liquid's edge; bending the normal by it lets the edge of a puddle, smear or drip catch the room light as a raised
 * meniscus. Flat inside, so only the rim shows; it fades as the blood dries.
 */
const FRAGMENT_RIM = /* glsl */ `#include <normal_fragment_maps>
{
  vec3 q0 = dFdx(-vViewPosition);
  vec3 q1 = dFdy(-vViewPosition);
  vec2 st0 = dFdx(vQuadUv);
  vec2 st1 = dFdy(vQuadUv);
  vec3 q1perp = cross(q1, normal);
  vec3 q0perp = cross(normal, q0);
  vec3 rimT = q1perp * st0.x + q0perp * st1.x;
  vec3 rimB = q1perp * st0.y + q0perp * st1.y;
  float rimDet = max(dot(rimT, rimT), dot(rimB, rimB));
  float rimScale = rimDet == 0.0 ? 0.0 : inversesqrt(rimDet);
#ifdef USE_MAP
  {
    vec2 px = vec2(1.5 / ${ATLAS_W}.0, 1.5 / ${ATLAS_H}.0);
    vec2 lo = vCell.xy;
    vec2 hi = vCell.xy + vCell.zw;
    float aR = texture2D(map, clamp(vMapUv + vec2(px.x, 0.0), lo, hi)).a;
    float aL = texture2D(map, clamp(vMapUv - vec2(px.x, 0.0), lo, hi)).a;
    float aU = texture2D(map, clamp(vMapUv + vec2(0.0, px.y), lo, hi)).a;
    float aD = texture2D(map, clamp(vMapUv - vec2(0.0, px.y), lo, hi)).a;
    vec2 slope = vec2(aR - aL, aU - aD);
    normal = normalize(normal - (rimT * slope.x + rimB * slope.y) * rimScale * 1.4 * vRim);
  }
#endif
}`;

/** Patch a standard material's shaders for the atlas cell, the reduced flag, dryness, drips and the rim (tests read the result). */
export function patchDecalShader(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <uv_vertex>', VERTEX_UV);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', FRAGMENT_HEAD)
    .replace('#include <map_fragment>', FRAGMENT_MAP)
    .replace('#include <roughnessmap_fragment>', FRAGMENT_ROUGH)
    .replace('#include <normal_fragment_maps>', FRAGMENT_RIM);
}

const _q = new THREE.Quaternion();
const _roll = new THREE.Quaternion();
const _rotMat = new THREE.Matrix4();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _t1 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _c = new THREE.Vector3();
const _along = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

function kindForCell(cell: number): DecalKind {
  if (cell >= SMEAR_CELLS[0]) return 'smear';
  if (cell >= DRIP_CELLS[0]) return 'drip';
  if (cell >= PUDDLE_CELLS[0]) return 'puddle';
  return 'spatter';
}

export interface PlacedDecalInfo {
  at: THREE.Vector3;
  normal: THREE.Vector3;
  /** Local +Y axis of the decal quad in world space (for drips, local -Y runs with gravity so `up.y > 0.99`). */
  up: THREE.Vector3;
  size: number;
  stretch: number;
  kind: DecalKind;
  dark: boolean;
  /** How much of a drip has run, 0..1 (1 for every other kind). */
  reveal: number;
  /** 0 wet .. 1 dry, from play time since it was placed. */
  dryness: number;
}

export class BloodDecals {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly atlas: THREE.Texture;
  private readonly rng: Rng;
  private readonly cell: THREE.InstancedBufferAttribute;
  private readonly dark: THREE.InstancedBufferAttribute;
  private readonly life: THREE.InstancedBufferAttribute;
  // Per slot: where, how turned, full size, stretch, age, delay and grow time (Infinity age: not placed).
  private readonly pos = new Float32Array(MAX_BLOOD_DECALS * 3);
  private readonly rot = new Float32Array(MAX_BLOOD_DECALS * 4);
  private readonly size = new Float32Array(MAX_BLOOD_DECALS);
  private readonly stretch = new Float32Array(MAX_BLOOD_DECALS);
  private readonly age = new Float32Array(MAX_BLOOD_DECALS);
  private readonly delay = new Float32Array(MAX_BLOOD_DECALS);
  private readonly grow = new Float32Array(MAX_BLOOD_DECALS);
  private readonly placed = new Uint8Array(MAX_BLOOD_DECALS);
  // Seconds a drip takes to run (0: not a drip, it grows from its centre instead).
  private readonly run = new Float32Array(MAX_BLOOD_DECALS);
  /** The gore clock, play time in seconds: advances only with `update(dt)`, so it stops while paused. Drives drying. */
  readonly time: THREE.IUniform<number> = { value: 0 };
  private cursor = 0;
  private growing = 0;
  private disposed = false;

  constructor(rng: Rng) {
    this.rng = rng;
    this.atlas = buildAtlas(() => this.disposed);
    const geo = new THREE.PlaneGeometry(1, 1);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BLOOD_DECALS * 4), 4);
    this.dark = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BLOOD_DECALS), 1);
    this.life = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BLOOD_DECALS * 3), 3);
    geo.setAttribute('aCell', this.cell);
    geo.setAttribute('aDark', this.dark);
    geo.setAttribute('aLife', this.life);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.atlas,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      roughness: 0.16,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    mat.name = 'gore-blood-decal';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms['uGoreTime'] = this.time;
      patchDecalShader(shader);
    };
    mat.customProgramCacheKey = () => 'gore-blood-decal-v2';
    // Like the authored blood decals: drawn before the volumetric floor mist, which veils it (medbay-volumetric-fog D1).
    mat.userData['beforeFog'] = true;
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_BLOOD_DECALS);
    this.mesh.name = 'gore-blood-decals';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) this.mesh.setMatrixAt(i, HIDE);
    this.stretch.fill(1);
    this.age.fill(Infinity);
    this.life.setUsage(THREE.DynamicDrawUsage);
    this.life.needsUpdate = true;
  }

  /** Decals placed now (at most `MAX_BLOOD_DECALS`). */
  get count(): number {
    let n = 0;
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) n += this.placed[i]!;
    return n;
  }

  /** The placed decals' centres, normals, local +Y axes, sizes, stretches, kinds and reduced flags (tests). */
  list(): PlacedDecalInfo[] {
    const out: PlacedDecalInfo[] = [];
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) {
      if (!this.placed[i]) continue;
      const q = new THREE.Quaternion(this.rot[i * 4]!, this.rot[i * 4 + 1]!, this.rot[i * 4 + 2]!, this.rot[i * 4 + 3]!);
      const u = this.cell.getX(i);
      const v = this.cell.getY(i);
      const col = Math.floor(u * COLS + 1e-3);
      const row = ROWS - 1 - Math.floor(v * ROWS + 1e-3);
      out.push({
        at: new THREE.Vector3(this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!),
        normal: Z.clone().applyQuaternion(q),
        up: Y.clone().applyQuaternion(q),
        size: this.size[i]!,
        stretch: this.stretch[i]!,
        kind: kindForCell(row * COLS + col),
        dark: this.dark.getX(i) > 0.5,
        reveal: this.life.getY(i),
        dryness: this.drynessOf(i),
      });
    }
    return out;
  }

  /** Place a decal, replacing the oldest when the ring is full. Returns its slot. */
  stamp(s: DecalStamp): number {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_BLOOD_DECALS;
    const cells =
      s.kind === 'puddle' ? PUDDLE_CELLS
      : s.kind === 'drip' ? DRIP_CELLS
      : s.kind === 'smear' ? SMEAR_CELLS
      : SPATTER_CELLS;
    const cell = cells[this.rng.int(0, cells.length - 1)]!;
    const col = cell % COLS;
    const row = Math.floor(cell / COLS);
    const W = CELL * COLS;
    const H = CELL * ROWS;
    // Canvas row 0 is the top; with the texture's flipY it is the top of v (local +Y).
    this.cell.setXYZW(i, (col * CELL + INSET) / W, ((ROWS - 1 - row) * CELL + INSET) / H, (CELL - 2 * INSET) / W, (CELL - 2 * INSET) / H);
    this.dark.setX(i, s.dark ? 1 : 0);
    this.cell.needsUpdate = true;
    this.dark.needsUpdate = true;
    // Born now: it dries from here. A drip runs down its length; the rest grow from the centre. Spatter has no rim.
    this.run[i] = s.kind === 'drip' ? this.rng.range(DRIP_RUN_MIN, DRIP_RUN_MAX) : 0;
    this.life.setXYZ(i, this.time.value, this.run[i]! > 0 ? 0 : 1, s.kind === 'spatter' ? 0 : 1);
    this.life.needsUpdate = true;
    // Overlapping decals stand a little apart so they never z-fight.
    _p.copy(s.at).addScaledVector(s.normal, (i % 8) * 0.0008);
    this.pos.set([_p.x, _p.y, _p.z], i * 3);

    _zAxis.copy(s.normal).normalize();
    if (s.kind === 'drip' && Math.abs(_zAxis.y) < 0.85) {
      // `leak_*` textures have their blob at local +Y and streak running down local -Y: keep local +Y upright along the wall.
      _yAxis.copy(Y).addScaledVector(_zAxis, -Y.dot(_zAxis)).normalize();
      _xAxis.crossVectors(_yAxis, _zAxis).normalize();
      _rotMat.makeBasis(_xAxis, _yAxis, _zAxis);
      _q.setFromRotationMatrix(_rotMat).multiply(_roll.setFromAxisAngle(Z, this.rng.range(-0.07, 0.07)));
    } else if (s.along) {
      _yAxis.copy(s.along).addScaledVector(_zAxis, -s.along.dot(_zAxis));
      if (_yAxis.lengthSq() > 1e-6) {
        _yAxis.normalize();
        _xAxis.crossVectors(_yAxis, _zAxis).normalize();
        _rotMat.makeBasis(_xAxis, _yAxis, _zAxis);
        _q.setFromRotationMatrix(_rotMat).multiply(_roll.setFromAxisAngle(Z, this.rng.range(-0.18, 0.18)));
      } else {
        _q.setFromUnitVectors(Z, _zAxis).multiply(_roll.setFromAxisAngle(Z, this.rng.range(0, Math.PI * 2)));
      }
    } else {
      _q.setFromUnitVectors(Z, _zAxis).multiply(_roll.setFromAxisAngle(Z, this.rng.range(0, Math.PI * 2)));
    }

    this.rot.set([_q.x, _q.y, _q.z, _q.w], i * 4);
    this.size[i] = s.size;
    this.stretch[i] = Math.max(0.25, s.stretch ?? 1);
    this.delay[i] = Math.max(0, s.delay ?? 0);
    this.grow[i] = this.run[i]! > 0 ? this.run[i]! : Math.max(0, s.grow ?? 0);
    this.age[i] = 0;
    this.placed[i] = 1;
    this.growing++;
    this.write(i);
    return i;
  }

  /**
   * Spray blood onto surface hits behind a shot or around a limb/head sever (design D3): scales count, size, floor fan
   * stretch, and close-wall downward `drip` stamps by target intensity, clamped to `cap`. Returns how many were placed.
   */
  spray(targets: readonly SprayTarget[], dark: boolean, reach: number, cap = WALL_SPRAY_PER_SHOT): number {
    let left = Math.max(0, cap);
    let placed = 0;
    for (let i = 0; i < targets.length && left > 0; i++) {
      const t = targets[i]!;
      const intensity = Math.max(0.15, Math.min(1.5, t.intensity ?? 0.55));
      const k = Math.min(1, Math.max(0, t.gap / Math.max(0.5, reach)));
      const heavy = intensity >= HEAVY_SPRAY_INTENSITY;
      const baseCount = heavy
        ? (i < 8 ? this.rng.int(3, 5) : 2)
        : i === 0 ? (intensity >= 0.9 ? this.rng.int(3, 4) : this.rng.int(2, 3)) : 1;
      const n = Math.min(left, baseCount);
      if (Math.abs(t.normal.y) > 0.5) _t1.set(1, 0, 0);
      else _t1.set(0, 1, 0);
      _t2.crossVectors(t.normal, _t1).normalize();
      _t1.crossVectors(_t2, t.normal).normalize();
      const standoff = decalStandoff(t.box, t.normal);
      const isWall = Math.abs(t.normal.y) < 0.5;
      const isFloor = t.normal.y > 0.5;
      const wantDrip = isWall && t.gap <= 2.2 && intensity >= 0.75;
      let dripped = false;

      for (let j = 0; j < n; j++) {
        const makeDrip = wantDrip && !dripped && (j === n - 1 || this.rng.chance(0.45));
        const scaleMul = 0.72 + 0.52 * intensity;
        const want = (0.28 + 0.34 * k) * scaleMul * this.rng.range(0.82, 1.28);
        const spread = (0.05 + (0.22 + 0.16 * intensity) * k) * Math.sqrt(this.rng.next());
        const a = this.rng.range(0, Math.PI * 2);
        _c.copy(t.point).addScaledVector(_t1, Math.cos(a) * spread).addScaledVector(_t2, Math.sin(a) * spread);

        let stretch = 1;
        let kind: DecalKind = intensity >= 0.85 && this.rng.chance(0.28) ? 'smear' : 'spatter';
        let along: THREE.Vector3 | undefined;

        if (makeDrip) {
          kind = 'drip';
          stretch = this.rng.range(1.25, 1.65);
          // Shift slightly down so the impact blob sits near the hit height and the trail runs downward.
          _c.y -= want * 0.22;
        } else if (isFloor && t.dir) {
          _along.set(t.dir.x, 0, t.dir.z);
          if (_along.lengthSq() > 1e-4) {
            along = _along.normalize();
            stretch = this.rng.range(1.25, 1.55);
          }
        }

        const maxExtent = want * Math.max(1, stretch);
        const clampedMax = t.box ? clampToFace(_c, t.normal, t.box, maxExtent, _c) : maxExtent;
        const size = clampedMax / Math.max(1, stretch);
        if (size < 0.05) continue;
        _c.addScaledVector(t.normal, standoff);
        const stampOpts: DecalStamp = {
          at: _c,
          normal: t.normal,
          kind,
          size,
          stretch,
          dark,
          delay: t.gap / 16,
          grow: 0.08,
        };
        if (along) stampOpts.along = along;
        this.stamp(stampOpts);
        if (makeDrip) dripped = true;
        placed++;
      }
      left -= n;
    }
    return placed;
  }

  update(dt: number): void {
    this.time.value += Math.max(0, dt);
    if (this.growing === 0) return;
    this.growing = 0;
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) {
      if (!this.placed[i]) continue;
      const done = this.delay[i]! + this.grow[i]!;
      if (this.age[i]! >= done) continue;
      this.age[i] = Math.min(done, this.age[i]! + dt);
      this.write(i);
      if (this.age[i]! < done) this.growing++;
    }
  }

  private drynessOf(i: number): number {
    return dryness(this.time.value - this.life.getX(i));
  }

  /** How dry the decal in `slot` is, 0 wet .. 1 dry (tests). */
  drynessAt(slot: number): number {
    return this.drynessOf(slot);
  }

  private write(i: number): void {
    const age = this.age[i]!;
    const delay = this.delay[i]!;
    const grow = this.grow[i]!;
    if (age < delay) {
      this.mesh.setMatrixAt(i, HIDE);
      this.life.setY(i, this.run[i]! > 0 ? 0 : 1);
      this.life.needsUpdate = true;
    } else {
      const t = grow > 0 ? Math.min(1, (age - delay) / grow) : 1;
      const drip = this.run[i]! > 0;
      // A drip is full size from its first frame and is revealed top-down, easing out as it slows; the rest grow from the centre.
      const ease = drip ? 1 : 0.25 + 0.75 * (1 - (1 - t) ** 3);
      this.life.setY(i, drip ? 1 - (1 - t) ** 2 : 1);
      this.life.needsUpdate = true;
      const sx = this.size[i]! * ease;
      const sy = this.size[i]! * this.stretch[i]! * ease;
      _p.set(this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!);
      _q.set(this.rot[i * 4]!, this.rot[i * 4 + 1]!, this.rot[i * 4 + 2]!, this.rot[i * 4 + 3]!);
      _m.compose(_p, _q, _s.set(sx, sy, 1));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Remove every decal (gore cleared). */
  clear(): void {
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) this.mesh.setMatrixAt(i, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.placed.fill(0);
    this.stretch.fill(1);
    this.age.fill(Infinity);
    this.cursor = 0;
    this.growing = 0;
    this.run.fill(0);
    this.life.array.fill(0);
    this.life.needsUpdate = true;
    this.time.value = 0;
  }

  /** Free the geometry, the material and the atlas. */
  dispose(): void {
    this.disposed = true;
    this.clear();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.atlas.dispose();
    this.mesh.removeFromParent();
  }
}

/**
 * The atlas canvas, filled in as the blood images arrive (each load is reported to the loading screen, design D2). In
 * Node (no images) it stays blank.
 */
function buildAtlas(disposed: () => boolean): THREE.Texture {
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = CELL * COLS;
  canvas.height = CELL * ROWS;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.name = 'gore-blood-atlas';
  if (typeof Image === 'undefined') return tex;
  const ctx = canvas.getContext('2d');
  if (!ctx) return tex;
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  DECAL_TEXTURES.forEach((name, cell) => {
    trackAsset(
      new Promise<void>((done) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (!disposed()) {
            ctx.drawImage(img, (cell % COLS) * CELL, Math.floor(cell / COLS) * CELL, CELL, CELL);
            tex.needsUpdate = true;
          }
          done();
        };
        img.onerror = () => {
          console.warn(`[gore] ${img.src} failed to load; its blood decals stay blank`);
          done();
        };
        img.src = `${base}assets/textures/blood/${name}.webp`;
      }),
    );
  });
  return tex;
}
