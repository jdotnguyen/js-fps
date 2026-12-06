import * as THREE from 'three';
import { trackAsset } from '../core/pendingAssets.ts';
import type { Rng } from '../core/rng.ts';
import type { Aabb } from './motor.ts';

/**
 * Photographic blood decals made during play (openspec gore-wall-spray, spec blood-decals): spatter sprayed onto a wall
 * behind a body the player shoots, and the puddle and spatter a severed piece leaves where it lands.
 *
 * One instanced mesh (one draw call) over one atlas of the CC0 blood textures in `public/assets/textures/blood/`
 * (design D1), ring-buffered at `MAX_BLOOD_DECALS` (D2). Each instance picks its atlas cell and whether it is drawn
 * in reduced gore: the texture's alpha only, a neutral dark colour with no red (D4).
 */

/** Decals made during play at once; the next replaces the oldest (design D2). */
export const MAX_BLOOD_DECALS = 48;
/** Decals one shot may add, however many pellets hit bodies in front of walls (design D8). */
export const WALL_SPRAY_PER_SHOT = 6;
/**
 * How far a wall decal stands off a wall's collider face: the frontmost relief of the wall finish (panels and trim,
 * 0.06 m; `WALL_RELIEF` in kit/detail.ts) plus the kit's 0.004 m decal standoff (level-kit "Wall decals sit in front of
 * the wall's relief"; design D9).
 */
export const WALL_DECAL_STANDOFF = 0.064;
/** A shorter box (a prop) has no relief: its decal sits just off the face. */
export const PROP_DECAL_STANDOFF = 0.006;
/** A box at least this tall (m) is taken for a wall, with relief in front of its collider face. */
export const WALL_BOX_HEIGHT = 2;
/** Grey a reduced-gore decal is drawn in: the same in red, green and blue (design D4). */
export const REDUCED_SHADE = 0.045;

/** The atlas: 4 x 2 cells of `CELL` px. Spatters first, then the fresh puddles. */
const CELL = 384;
const COLS = 4;
const ROWS = 2;
export const DECAL_TEXTURES = ['spatter_01', 'spatter_02', 'spatter_03', 'spatter_04', 'spatter_05', 'drop_01', 'drop_02', 'drop_03'] as const;
const SPATTER_CELLS = [0, 1, 2, 3, 4] as const;
const PUDDLE_CELLS = [5, 6, 7] as const;
/** Texels kept clear at each cell edge so mip levels do not bleed a neighbour in. */
const INSET = 2;

export type DecalKind = 'spatter' | 'puddle';

export interface DecalStamp {
  /** Centre of the decal, already stood off the surface. */
  at: THREE.Vector3;
  /** Unit normal of the surface, out of it. */
  normal: THREE.Vector3;
  kind: DecalKind;
  /** Width and height (m) once grown. */
  size: number;
  dark: boolean;
  /** Seconds before it shows, then seconds it takes to grow to full size. */
  delay?: number;
  grow?: number;
}

/** A wall face behind a body hit (from `fireShot`'s `ShotReport.sprays`). */
export interface SprayTarget {
  /** Where the shot's line meets the face. */
  point: THREE.Vector3;
  /** Unit normal of the face, toward the shooter. */
  normal: THREE.Vector3;
  /** Metres from the body hit to the face. */
  gap: number;
  /** The collider box the face belongs to. */
  box: Aabb;
}

/**
 * Keep a square decal of `size` centred near `center` wholly on the face of `box` whose normal is `normal` (a unit axis):
 * the centre is moved in from the edges by half the size, and the size shrinks to the face where the face is smaller.
 * Writes the clamped centre into `out` and returns the size (design D9).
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

/** How far a decal on `box` stands off its face (design D9). */
export function decalStandoff(box: Aabb): number {
  return box.max[1] - box.min[1] >= WALL_BOX_HEIGHT ? WALL_DECAL_STANDOFF : PROP_DECAL_STANDOFF;
}

const VERTEX_HEAD = /* glsl */ `#include <common>
attribute vec4 aCell;
attribute float aDark;
varying float vDark;`;
const VERTEX_UV = /* glsl */ `#include <uv_vertex>
#ifdef USE_MAP
vMapUv = vMapUv * aCell.zw + aCell.xy;
#endif
vDark = aDark;`;
const FRAGMENT_HEAD = /* glsl */ `#include <common>
varying float vDark;`;
/** After the texel is applied: in reduced gore keep its alpha but replace its colour with a neutral grey (no red). */
const FRAGMENT_MAP = /* glsl */ `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${REDUCED_SHADE.toFixed(3)}), vDark);`;

/** Patch a standard material's shaders for the atlas cell and the reduced flag (tests read the result). */
export function patchDecalShader(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <uv_vertex>', VERTEX_UV);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', FRAGMENT_HEAD).replace('#include <map_fragment>', FRAGMENT_MAP);
}

const _q = new THREE.Quaternion();
const _roll = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _t1 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _c = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

export class BloodDecals {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly atlas: THREE.Texture;
  private readonly rng: Rng;
  private readonly cell: THREE.InstancedBufferAttribute;
  private readonly dark: THREE.InstancedBufferAttribute;
  // Per slot: where, how turned, full size, age, delay and grow time (Infinity age: not placed).
  private readonly pos = new Float32Array(MAX_BLOOD_DECALS * 3);
  private readonly rot = new Float32Array(MAX_BLOOD_DECALS * 4);
  private readonly size = new Float32Array(MAX_BLOOD_DECALS);
  private readonly age = new Float32Array(MAX_BLOOD_DECALS);
  private readonly delay = new Float32Array(MAX_BLOOD_DECALS);
  private readonly grow = new Float32Array(MAX_BLOOD_DECALS);
  private readonly placed = new Uint8Array(MAX_BLOOD_DECALS);
  private cursor = 0;
  private growing = 0;
  private disposed = false;

  constructor(rng: Rng) {
    this.rng = rng;
    this.atlas = buildAtlas(() => this.disposed);
    const geo = new THREE.PlaneGeometry(1, 1);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BLOOD_DECALS * 4), 4);
    this.dark = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BLOOD_DECALS), 1);
    geo.setAttribute('aCell', this.cell);
    geo.setAttribute('aDark', this.dark);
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
    mat.onBeforeCompile = patchDecalShader;
    mat.customProgramCacheKey = () => 'gore-blood-decal';
    // Like the authored blood decals: drawn before the volumetric floor mist, which veils it (medbay-volumetric-fog D1).
    mat.userData['beforeFog'] = true;
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_BLOOD_DECALS);
    this.mesh.name = 'gore-blood-decals';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) this.mesh.setMatrixAt(i, HIDE);
    this.age.fill(Infinity);
  }

  /** Decals placed now (at most `MAX_BLOOD_DECALS`). */
  get count(): number {
    let n = 0;
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) n += this.placed[i]!;
    return n;
  }

  /** The placed decals' centres, normals, full sizes, kinds and reduced flags (tests). */
  list(): Array<{ at: THREE.Vector3; normal: THREE.Vector3; size: number; kind: DecalKind; dark: boolean }> {
    const out: Array<{ at: THREE.Vector3; normal: THREE.Vector3; size: number; kind: DecalKind; dark: boolean }> = [];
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
        size: this.size[i]!,
        kind: row * COLS + col >= PUDDLE_CELLS[0] ? 'puddle' : 'spatter',
        dark: this.dark.getX(i) > 0.5,
      });
    }
    return out;
  }

  /** Place a decal, replacing the oldest when the ring is full. Returns its slot. */
  stamp(s: DecalStamp): number {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_BLOOD_DECALS;
    const cells = s.kind === 'puddle' ? PUDDLE_CELLS : SPATTER_CELLS;
    const cell = cells[this.rng.int(0, cells.length - 1)]!;
    const col = cell % COLS;
    const row = Math.floor(cell / COLS);
    const W = CELL * COLS;
    const H = CELL * ROWS;
    // Canvas row 0 is the top; with the texture's flipY it is the top of v.
    this.cell.setXYZW(i, (col * CELL + INSET) / W, ((ROWS - 1 - row) * CELL + INSET) / H, (CELL - 2 * INSET) / W, (CELL - 2 * INSET) / H);
    this.dark.setX(i, s.dark ? 1 : 0);
    this.cell.needsUpdate = true;
    this.dark.needsUpdate = true;
    // Overlapping decals stand a little apart so they never z-fight.
    _p.copy(s.at).addScaledVector(s.normal, (i % 8) * 0.0008);
    this.pos.set([_p.x, _p.y, _p.z], i * 3);
    _q.setFromUnitVectors(Z, s.normal).multiply(_roll.setFromAxisAngle(Z, this.rng.range(0, Math.PI * 2)));
    this.rot.set([_q.x, _q.y, _q.z, _q.w], i * 4);
    this.size[i] = s.size;
    this.delay[i] = Math.max(0, s.delay ?? 0);
    this.grow[i] = Math.max(0, s.grow ?? 0);
    this.age[i] = 0;
    this.placed[i] = 1;
    this.growing++;
    this.write(i);
    return i;
  }

  /**
   * Spray blood onto the wall faces behind a shot's body hits: 2 or 3 decals for the first face and 1 for each further
   * pellet, at most `WALL_SPRAY_PER_SHOT` in all, bigger and wider the further the face is behind the hit, each kept on
   * its face and stood in front of the wall's relief (design D8, D9). Returns how many were placed.
   */
  spray(targets: readonly SprayTarget[], dark: boolean, reach: number): number {
    let left = WALL_SPRAY_PER_SHOT;
    let placed = 0;
    for (let i = 0; i < targets.length && left > 0; i++) {
      const t = targets[i]!;
      const k = Math.min(1, Math.max(0, t.gap / reach));
      const n = Math.min(left, i === 0 ? this.rng.int(2, 3) : 1);
      // Two directions along the face.
      if (Math.abs(t.normal.y) > 0.5) _t1.set(1, 0, 0);
      else _t1.set(0, 1, 0);
      _t2.crossVectors(t.normal, _t1).normalize();
      _t1.crossVectors(_t2, t.normal).normalize();
      const standoff = decalStandoff(t.box);
      for (let j = 0; j < n; j++) {
        const want = (0.28 + 0.3 * k) * this.rng.range(0.8, 1.25);
        const r = (0.05 + 0.2 * k) * Math.sqrt(this.rng.next());
        const a = this.rng.range(0, Math.PI * 2);
        _c.copy(t.point).addScaledVector(_t1, Math.cos(a) * r).addScaledVector(_t2, Math.sin(a) * r);
        const size = clampToFace(_c, t.normal, t.box, want, _c);
        if (size < 0.05) continue;
        _c.addScaledVector(t.normal, standoff);
        this.stamp({ at: _c, normal: t.normal, kind: 'spatter', size, dark, delay: t.gap / 15, grow: 0.08 });
        placed++;
      }
      left -= n;
    }
    return placed;
  }

  update(dt: number): void {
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

  private write(i: number): void {
    const age = this.age[i]!;
    const delay = this.delay[i]!;
    const grow = this.grow[i]!;
    if (age < delay) {
      this.mesh.setMatrixAt(i, HIDE);
    } else {
      const t = grow > 0 ? Math.min(1, (age - delay) / grow) : 1;
      // Spreads quickly, then slowly.
      const s = this.size[i]! * (0.25 + 0.75 * (1 - (1 - t) ** 3));
      _p.set(this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!);
      _q.set(this.rot[i * 4]!, this.rot[i * 4 + 1]!, this.rot[i * 4 + 2]!, this.rot[i * 4 + 3]!);
      _m.compose(_p, _q, _s.set(s, s, 1));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Remove every decal (gore cleared). */
  clear(): void {
    for (let i = 0; i < MAX_BLOOD_DECALS; i++) this.mesh.setMatrixAt(i, HIDE);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.placed.fill(0);
    this.age.fill(Infinity);
    this.cursor = 0;
    this.growing = 0;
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
 * The atlas canvas, filled in as the blood images arrive (each load is reported to the loading screen, design D3). In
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
