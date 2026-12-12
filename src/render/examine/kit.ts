/**
 * Shared building blocks for the examinable object models (change `examine-objects` D2, D6): a tracker that frees every
 * geometry, material, texture and canvas an object made, a wear atlas (one colour canvas and one roughness/metalness
 * canvas per object, at most 512 px) whose regions the meshes map into on their second UV set, the game's photo textures
 * drawn into those regions at real-world scale, and geometry helpers (lathe and rounded box) that write both UV sets:
 * `uv` in metres for the tiled photo normal map, `uv1` into the atlas so wear marks land exactly where they are drawn.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/rng.ts';
import type { ExamineObjectDef, ExaminePart } from '../../data/types/examine.ts';
import { PHOTO_SLOTS, type PhotoSlotKey } from '../tex/manifest.ts';
import type { PhotoTextures } from '../textures.ts';

/** The photo slots the examine objects draw from. */
export const EXAMINE_TEXTURE_SLOTS = ['steelBrushed', 'steelScratched', 'aluminiumScratched', 'paintDark', 'rubber'] as const satisfies readonly PhotoSlotKey[];
export type ExamineTextureSlot = (typeof EXAMINE_TEXTURE_SLOTS)[number];
/** Loaded photo textures by slot; a missing slot draws a flat fallback. Owned by the caller, never disposed by a model. */
export type ExamineTextures = Partial<Record<ExamineTextureSlot, PhotoTextures>>;

/**
 * How much finer than on a wall the photo sets are laid on a hand-held object. Their tiles are sized for rooms (1.5-2 m a
 * tile), so at true scale a 14 cm object shows a few magnified blotches of one; at a quarter of that it reads as grain.
 */
export const PHOTO_DETAIL = 4;

/** Largest wear canvas side (D6). */
export const ATLAS_MAX = 512;

type Ctx = CanvasRenderingContext2D;

/** A rectangle of the atlas in canvas pixels; `uv(s, t)` maps a point of it (s right, t down, 0..1) to atlas UVs. */
export class Region {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  private readonly size: number;

  constructor(x: number, y: number, w: number, h: number, size: number) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.size = size;
  }

  /** Atlas UV of a point of the region (the canvas texture keeps flipY, so v counts up from the canvas bottom). */
  uv(s: number, t: number): [number, number] {
    return [(this.x + s * this.w) / this.size, 1 - (this.y + t * this.h) / this.size];
  }

  /** Canvas pixel of a point of the region. */
  px(s: number, t: number): [number, number] {
    return [this.x + s * this.w, this.y + t * this.h];
  }
}

/** One object's wear atlas: colour (sRGB) and roughness/metalness (R 1, G roughness, B metalness, linear). */
export class Atlas {
  readonly size: number;
  readonly color: HTMLCanvasElement;
  readonly rm: HTMLCanvasElement;
  readonly c: Ctx;
  readonly r: Ctx;

  constructor(kit: ExamineKit, size: number) {
    if (size > ATLAS_MAX) throw new Error(`examine wear atlas ${size} px is over ${ATLAS_MAX}`);
    this.size = size;
    this.color = kit.canvas(size, size);
    this.rm = kit.canvas(size, size);
    this.c = this.color.getContext('2d') as Ctx;
    this.r = this.rm.getContext('2d') as Ctx;
    this.c.fillStyle = '#808080';
    this.c.fillRect(0, 0, size, size);
    this.r.fillStyle = rm(0.6, 0);
    this.r.fillRect(0, 0, size, size);
  }

  region(x: number, y: number, w: number, h: number): Region {
    if (x < 0 || y < 0 || x + w > this.size || y + h > this.size) throw new Error(`atlas region ${x},${y} ${w}x${h} is outside ${this.size}`);
    return new Region(x, y, w, h, this.size);
  }
}

/** The roughness/metalness canvas colour for a surface. */
export function rm(roughness: number, metalness: number, alpha = 1): string {
  const g = Math.round(THREE.MathUtils.clamp(roughness, 0, 1) * 255);
  const b = Math.round(THREE.MathUtils.clamp(metalness, 0, 1) * 255);
  return alpha >= 1 ? `rgb(255,${g},${b})` : `rgba(255,${g},${b},${alpha})`;
}

export interface MaterialOptions {
  atlas: Atlas;
  /** Photo slot whose normal map gives the surface its grain (tiled in metres on `uv`). */
  normal?: ExamineTextureSlot;
  normalScale?: number;
  /** Multiplies the atlas roughness. */
  roughness?: number;
  /** Multiplies the atlas metalness. */
  metalness?: number;
  color?: THREE.ColorRepresentation;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
}

/** Makes and keeps everything an object model allocates, so `dispose()` frees it all. */
export class ExamineKit {
  readonly textures: ExamineTextures;
  readonly rng: Rng;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly ownTextures = new Set<THREE.Texture>();
  private readonly canvases = new Set<HTMLCanvasElement>();
  private readonly atlasTextures = new Map<Atlas, { map: THREE.CanvasTexture; rm: THREE.CanvasTexture }>();
  private readonly normals = new Map<string, THREE.Texture>();

  constructor(textures: ExamineTextures, seed: string) {
    this.textures = textures;
    this.rng = new Rng(seed);
  }

  canvas(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    this.canvases.add(c);
    return c;
  }

  /** A canvas used while drawing and freed at once. */
  scratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx; free: () => void } {
    const canvas = this.canvas(w, h);
    return {
      canvas,
      ctx: canvas.getContext('2d') as Ctx,
      free: () => {
        canvas.width = 0;
        canvas.height = 0;
      },
    };
  }

  atlas(size = ATLAS_MAX): Atlas {
    return new Atlas(this, size);
  }

  geometry<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.add(g);
    return g;
  }

  texture<T extends THREE.Texture>(t: T): T {
    this.ownTextures.add(t);
    return t;
  }

  /** A canvas texture of the kit's own (the ID card face, a tag). */
  canvasTexture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
    const t = this.texture(new THREE.CanvasTexture(canvas));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }

  private atlasTex(atlas: Atlas): { map: THREE.CanvasTexture; rm: THREE.CanvasTexture } {
    let t = this.atlasTextures.get(atlas);
    if (t === undefined) {
      const map = this.canvasTexture(atlas.color, true);
      const rmTex = this.canvasTexture(atlas.rm, false);
      map.channel = 1;
      rmTex.channel = 1;
      t = { map, rm: rmTex };
      this.atlasTextures.set(atlas, t);
    }
    return t;
  }

  /** A clone of a photo slot's normal map on UV channel 0 (metres), or null when the slot is not loaded. */
  private normalOf(slot: ExamineTextureSlot): THREE.Texture | null {
    const photo = this.textures[slot];
    if (photo === undefined) return null;
    let t = this.normals.get(slot);
    if (t === undefined) {
      t = this.texture(photo.normalMap.clone());
      t.channel = 0;
      t.repeat.multiplyScalar(PHOTO_DETAIL);
      t.needsUpdate = true;
      this.normals.set(slot, t);
    }
    return t;
  }

  /** A standard material over an atlas; each call is a new instance, so a part's rim can be added to its material alone. */
  material(o: MaterialOptions): THREE.MeshStandardMaterial {
    const tex = this.atlasTex(o.atlas);
    const normalMap = o.normal !== undefined ? this.normalOf(o.normal) : null;
    const m = new THREE.MeshStandardMaterial({
      color: o.color ?? 0xffffff,
      map: tex.map,
      roughnessMap: tex.rm,
      metalnessMap: tex.rm,
      roughness: o.roughness ?? 1,
      metalness: o.metalness ?? 1,
      ...(normalMap !== null ? { normalMap, normalScale: new THREE.Vector2(o.normalScale ?? 0.6, o.normalScale ?? 0.6) } : {}),
      ...(o.emissive !== undefined ? { emissive: o.emissive, emissiveIntensity: o.emissiveIntensity ?? 1 } : {}),
    });
    return this.track(m);
  }

  track<T extends THREE.Material>(m: T): T {
    this.materials.add(m);
    return m;
  }

  mesh(geometry: THREE.BufferGeometry, material: THREE.Material, name?: string): THREE.Mesh {
    this.geometry(geometry);
    this.track(material);
    const mesh = new THREE.Mesh(geometry, material);
    if (name !== undefined) mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  /**
   * Draws a metric patch (`metresW` x `metresH`, shifted by `offset` metres) of a photo slot's colour or ORM image into a
   * canvas rectangle, tiling it. With the slot not loaded it fills `fallback` and a light grain instead.
   */
  drawPhoto(
    ctx: Ctx,
    slot: ExamineTextureSlot,
    which: 'map' | 'orm',
    rect: { x: number; y: number; w: number; h: number },
    metresW: number,
    metresH: number,
    fallback: string,
    offset: [number, number] = [0, 0],
  ): void {
    const photo = this.textures[slot];
    const img = photo?.[which].image as CanvasImageSource & { width: number; height: number } | undefined;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    if (img === undefined || img === null || !img.width || typeof DOMMatrix === 'undefined') {
      ctx.fillStyle = fallback;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
      grain(ctx, rect, this.rng, which === 'map' ? 10 : 6);
      return;
    }
    const tile = PHOTO_SLOTS[slot].metersPerTile / PHOTO_DETAIL;
    const pxPerMetreX = rect.w / metresW;
    const pxPerMetreY = rect.h / metresH;
    const pattern = ctx.createPattern(img, 'repeat');
    if (pattern !== null) {
      pattern.setTransform(
        new DOMMatrix()
          .translate(rect.x - offset[0] * pxPerMetreX, rect.y - offset[1] * pxPerMetreY)
          .scale((tile * pxPerMetreX) / img.width, (tile * pxPerMetreY) / img.height),
      );
      ctx.fillStyle = pattern;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    ctx.restore();
  }

  /**
   * A coat of `color` with a photo slot's colour image laid over it (overlay blend) for its grain: paint over `paintDark`,
   * brushed metal over `steelBrushed`. `alpha` is how strongly the photo shows.
   */
  coat(ctx: Ctx, rect: { x: number; y: number; w: number; h: number }, slot: ExamineTextureSlot, metresW: number, metresH: number, color: string, alpha = 0.6, offset: [number, number] = [0, 0]): void {
    ctx.fillStyle = color;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = alpha;
    this.drawPhoto(ctx, slot, 'map', rect, metresW, metresH, '#808080', offset);
    ctx.restore();
  }

  /** Every geometry, material, texture and canvas the kit made, for tests. */
  owned(): { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures: THREE.Texture[]; canvases: HTMLCanvasElement[] } {
    return { geometries: [...this.geometries], materials: [...this.materials], textures: [...this.ownTextures], canvases: [...this.canvases] };
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.ownTextures) t.dispose();
    for (const c of this.canvases) {
      c.width = 0;
      c.height = 0;
    }
    this.geometries.clear();
    this.materials.clear();
    this.ownTextures.clear();
    this.canvases.clear();
    this.atlasTextures.clear();
    this.normals.clear();
  }
}

/** Light per-pixel grain over a rectangle (for fallbacks and to break up flat paint). */
export function grain(ctx: Ctx, rect: { x: number; y: number; w: number; h: number }, rng: Rng, amount: number): void {
  const x = Math.round(rect.x);
  const y = Math.round(rect.y);
  const w = Math.max(1, Math.round(rect.w));
  const h = Math.max(1, Math.round(rect.h));
  const img = ctx.getImageData(x, y, w, h);
  if (img === undefined || img === null) return;
  const d = img.data;
  const n = Math.min(d.length, w * h * 4);
  for (let i = 0; i < n; i += 4) {
    const j = (rng.next() - 0.5) * 2 * amount;
    d[i] = (d[i] as number) + j;
    d[i + 1] = (d[i + 1] as number) + j;
    d[i + 2] = (d[i + 2] as number) + j;
  }
  ctx.putImageData(img, x, y);
}

/** A soft round blot (radial gradient) in a colour, for rubbed paint, polish and grime. */
export function blot(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, alpha: number, hard = 0.35): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(rx, 1e-6));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(hard, withAlpha(color, alpha));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Short fine scratches inside a rectangle. */
export function scratches(ctx: Ctx, rect: { x: number; y: number; w: number; h: number }, rng: Rng, count: number, color: string, maxLen: number, angle?: number): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rect.x + rng.next() * rect.w;
    const y = rect.y + rng.next() * rect.h;
    const a = angle !== undefined ? angle + rng.range(-0.25, 0.25) : rng.range(0, Math.PI);
    const len = rng.range(maxLen * 0.25, maxLen);
    ctx.lineWidth = rng.range(0.5, 1.2);
    ctx.globalAlpha = rng.range(0.25, 0.7);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** `#rrggbb` or `rgb(...)` with an alpha. */
export function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('#') && color.length === 7) {
    const n = parseInt(color.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  const m = /^rgba?\(([^)]+)\)$/.exec(color);
  if (m !== null) {
    const [r, g, b] = (m[1] as string).split(',').map((v) => v.trim());
    return `rgba(${r},${g},${b},${alpha})`;
  }
  return color;
}

// ---------------------------------------------------------------------------------------------------------------------
// Geometry

/** A profile point of a lathe: radius and height (metres). Repeat a point to make a hard crease there. */
export type ProfilePoint = readonly [number, number];

export interface LatheOptions {
  segments: number;
  /** Where the atlas maps: `wrap` runs s around (0 at +z, rising toward +x) and t down the profile; `top`/`bottom` project
   *  onto the region from above/below (front edge, +z, at the region's bottom/top) over `planarRadius`. */
  region: Region;
  mode?: 'wrap' | 'top' | 'bottom';
  planarRadius?: number;
  /** Radius multiplier by angle and profile index (knurl, grooves). */
  radial?: (phi: number, i: number) => number;
}

/**
 * A surface of revolution about +y (three's convention: angle 0 at +z, x = r sin(phi)). Normals are smooth, with creases
 * at repeated profile points and no seam. `uv` is in metres (around, along); `uv1` maps into the atlas region.
 */
export function lathe(profile: readonly ProfilePoint[], o: LatheOptions): THREE.BufferGeometry {
  const seg = o.segments;
  const n = profile.length;
  const pos: number[] = [];
  const uv0: number[] = [];
  const uv1: number[] = [];
  const along: number[] = [0];
  for (let i = 1; i < n; i++) {
    const a = profile[i - 1] as ProfilePoint;
    const b = profile[i] as ProfilePoint;
    along.push((along[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = Math.max(along[n - 1] as number, 1e-9);
  const rMax = o.planarRadius ?? Math.max(...profile.map((p) => p[0]));
  const mode = o.mode ?? 'wrap';
  for (let j = 0; j <= seg; j++) {
    const phi = (j / seg) * Math.PI * 2;
    const s = Math.sin(phi);
    const c = Math.cos(phi);
    for (let i = 0; i < n; i++) {
      const [r0, y] = profile[i] as ProfilePoint;
      const r = r0 * (o.radial?.(phi, i) ?? 1);
      const x = r * s;
      const z = r * c;
      pos.push(x, y, z);
      const meanR = Math.max(r0, 0.002);
      uv0.push(phi * meanR, along[i] as number);
      if (mode === 'wrap') uv1.push(...o.region.uv(j / seg, (along[i] as number) / total));
      else if (mode === 'top') uv1.push(...o.region.uv(0.5 + x / (2 * rMax), 0.5 + z / (2 * rMax)));
      else uv1.push(...o.region.uv(0.5 + x / (2 * rMax), 0.5 - z / (2 * rMax)));
    }
  }
  const index: number[] = [];
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      const b = (j + 1) * n + i;
      const pa = profile[i] as ProfilePoint;
      const pb = profile[i + 1] as ProfilePoint;
      if (pa[0] === pb[0] && pa[1] === pb[1]) continue; // a crease: no faces between repeated points
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv0, 2));
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // Weld the seam's normals (columns 0 and seg are the same points).
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const a = i;
    const b = seg * n + i;
    const x = nrm.getX(a) + nrm.getX(b);
    const y = nrm.getY(a) + nrm.getY(b);
    const z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l);
    nrm.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** Each profile point's fraction of the way along the profile (the lathe's atlas t). */
export function alongFractions(profile: readonly ProfilePoint[]): number[] {
  const out = [0];
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1] as ProfilePoint;
    const b = profile[i] as ProfilePoint;
    out.push((out[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = Math.max(out[out.length - 1] as number, 1e-9);
  return out.map((v) => v / total);
}

/** A tube along a curve: atlas s runs along the curve, t around it; `uv` in metres. */
export function tube(curve: THREE.Curve<THREE.Vector3>, segments: number, radius: number, radialSegments: number, region: Region): THREE.BufferGeometry {
  const g = new THREE.TubeGeometry(curve, segments, radius, radialSegments, false);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const length = curve.getLength();
  const uv0 = new Float32Array(uv.count * 2);
  const uv1 = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    const s = uv.getX(i);
    const t = uv.getY(i);
    uv0[i * 2] = s * length;
    uv0[i * 2 + 1] = t * Math.PI * 2 * radius;
    const [u, v] = region.uv(s, t);
    uv1[i * 2] = u;
    uv1[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv0, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  return g;
}

/** A path of straight runs and circular arcs through the given points (arcs are given by their centre), even in length. */
export class PathCurve extends THREE.Curve<THREE.Vector3> {
  private readonly pieces: { len: number; at: (f: number, out: THREE.Vector3) => THREE.Vector3 }[] = [];
  private total = 0;

  constructor() {
    super();
  }

  line(a: THREE.Vector3, b: THREE.Vector3): this {
    const len = a.distanceTo(b);
    this.pieces.push({ len, at: (f, out) => out.lerpVectors(a, b, f) });
    this.total += len;
    return this;
  }

  /** An arc about `centre` in the plane of `u` and `v` (unit, perpendicular), from angle a0 to a1 (radians). */
  arc(centre: THREE.Vector3, radius: number, u: THREE.Vector3, v: THREE.Vector3, a0: number, a1: number): this {
    const len = Math.abs(a1 - a0) * radius;
    this.pieces.push({
      len,
      at: (f, out) => {
        const a = a0 + (a1 - a0) * f;
        return out.copy(centre).addScaledVector(u, Math.cos(a) * radius).addScaledVector(v, Math.sin(a) * radius);
      },
    });
    this.total += len;
    return this;
  }

  override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    let d = THREE.MathUtils.clamp(t, 0, 1) * this.total;
    for (const p of this.pieces) {
      if (d <= p.len || p === this.pieces[this.pieces.length - 1]) return p.at(p.len > 0 ? Math.min(1, d / p.len) : 0, out);
      d -= p.len;
    }
    return out;
  }
}

/** Face keys of a box: +x, -x, +y, -y, +z, -z (BoxGeometry's group order). */
export type BoxFace = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';
const BOX_FACES: readonly BoxFace[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

/**
 * A rounded box with each face projected onto its own atlas region, as seen from outside the face with +y up (top: +z at
 * the region's bottom; bottom: +z at the region's top). A face without a region uses `fallback`.
 */
export function roundedBox(w: number, h: number, d: number, radius: number, segments: number, regions: Partial<Record<BoxFace, Region>>, fallback: Region): THREE.BufferGeometry {
  const g = new RoundedBoxGeometry(w, h, d, segments, radius);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const count = pos.count;
  const perFace = count / 6;
  const uv0 = new Float32Array(count * 2);
  const uv1 = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const face = BOX_FACES[Math.min(5, Math.floor(i / perFace))] as BoxFace;
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const [a, b, sa, sb] = faceAxes(face, x, y, z, w, h, d);
    uv0[i * 2] = a * sa;
    uv0[i * 2 + 1] = b * sb;
    const [u, v] = (regions[face] ?? fallback).uv(a, b);
    uv1[i * 2] = u;
    uv1[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv0, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  g.clearGroups();
  return g;
}

/** (s, t) of a point on a face, 0..1, and the face's width and height in metres. */
function faceAxes(face: BoxFace, x: number, y: number, z: number, w: number, h: number, d: number): [number, number, number, number] {
  const sx = (v: number, size: number): number => THREE.MathUtils.clamp(v / size + 0.5, 0, 1);
  switch (face) {
    case 'pz': return [sx(x, w), sx(-y, h), w, h];
    case 'nz': return [sx(-x, w), sx(-y, h), w, h];
    case 'px': return [sx(-z, d), sx(-y, h), d, h];
    case 'nx': return [sx(z, d), sx(-y, h), d, h];
    case 'py': return [sx(x, w), sx(z, d), w, d];
    case 'ny': return [sx(x, w), sx(-z, d), w, d];
  }
}

/**
 * Planar UVs for a flat-ish geometry (an extrusion) seen from +z: `uv` in metres, `uv1` over `region` covering the
 * rectangle `bounds` (x0, y0, x1, y1 in the geometry's xy), with +y at the region's top. Seen from -z it shows mirrored.
 */
export function planarUvs(g: THREE.BufferGeometry, region: Region, bounds: readonly [number, number, number, number]): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const [x0, y0, x1, y1] = bounds;
  const uv0 = new Float32Array(pos.count * 2);
  const uv1 = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv0[i * 2] = x;
    uv0[i * 2 + 1] = y;
    const [u, v] = region.uv((x - x0) / (x1 - x0), (y1 - y) / (y1 - y0));
    uv1[i * 2] = u;
    uv1[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv0, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  return g;
}

/** An extruded 2D shape, depth along +z from 0, with a small bevel; planar atlas UVs over `bounds`. */
export function extrude(shape: THREE.Shape, depth: number, bevel: number, region: Region, bounds: readonly [number, number, number, number], curveSegments = 12): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1e-5, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  g.translate(0, 0, bevel);
  return planarUvs(g, region, bounds);
}

/** Merge geometries that share the same attributes (all lathe, or all box); frees the inputs. */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const indexed = parts.map((p) => (p.index === null ? p : p.toNonIndexed()));
  const out = mergeGeometries(indexed.map((p) => {
    for (const key of Object.keys(p.attributes)) if (!['position', 'normal', 'uv', 'uv1'].includes(key)) p.deleteAttribute(key);
    return p;
  }), false);
  for (const p of parts) p.dispose();
  for (const p of indexed) p.dispose();
  if (out === null) throw new Error('examine model: geometries to merge do not match');
  return out;
}

/** A rounded rectangle path centred on the origin. */
export function roundedRect(shape: THREE.Shape | THREE.Path, w: number, h: number, r: number, cx = 0, cy = 0): void {
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x0 + w - r, y0);
  shape.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  shape.lineTo(x0 + w, y0 + h - r);
  shape.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  shape.lineTo(x0 + r, y0 + h);
  shape.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
}

/** A chamfered cylinder profile from y0 (bottom) to y1 (top), radius r, edge bevel b; top first, closed at both ends. */
export function cylinderProfile(r: number, y0: number, y1: number, b: number): ProfilePoint[] {
  return [
    [0, y1], [r - b, y1], [r - b, y1],
    [r - b * 0.3, y1 - b * 0.3], [r, y1 - b], [r, y1 - b],
    [r, y0 + b], [r, y0 + b], [r - b * 0.3, y0 + b * 0.3], [r - b, y0],
    [r - b, y0], [0, y0],
  ];
}

// ---------------------------------------------------------------------------------------------------------------------
// Object builders

/** A part's node as a builder makes it: placed at its rest pose, with its pivot at the node origin. */
export interface PartRig {
  node: THREE.Object3D;
  /** A take part that stays on the object once taken (the padlock's shackle). */
  stay?: boolean;
}

/** What an object builder returns: its part nodes (named by the build) and, optionally, a point on each notice face. */
export interface ObjectRig {
  parts: Record<string, PartRig>;
  notices?: Record<string, THREE.Vector3>;
}

/** Builds one object's meshes into `root` (object space, metres) from its definition. */
export type ObjectBuilder = (kit: ExamineKit, root: THREE.Group, def: ExamineObjectDef) => ObjectRig;

/** A definition's part by id; throws naming the object when it is missing. */
export function partOf(def: ExamineObjectDef, id: string): ExaminePart {
  const p = def.parts.find((q) => q.id === id);
  if (p === undefined) throw new Error(`examine object "${def.id}" has no part "${id}" for its model`);
  return p;
}

/** The state `part` must read for `of` to act (its `requires`), or null. */
export function requiredState(def: ExamineObjectDef, of: string, part: string): number | null {
  return partOf(def, of).requires?.find((r) => r.part === part)?.state ?? null;
}
