import * as THREE from 'three';
import { paint, type PartGeometry } from './bodyGeometry.ts';
import type { SurfaceDef } from './bodyMaterial.ts';
import type { ModelPart } from './bodyModel.ts';
import { BLOOD } from './bloodPalette.ts';
import { mixInto, Piece, weightsOf, writeWeights, type Weights } from './graftSeam.ts';
import { fbm3, noise3 } from './noise3.ts';
import type { JointName, Vec3T } from './skeleton.ts';

/**
 * Stab wounds right through a clothed body (openspec ep04-priya-blade-arm, design D8): a torn hole in the cloth in front and
 * behind, flesh inside it, and the blood that ran from them, painted into copies of the stained surfaces' textures. The blood is
 * worked out from each texel's place on the body, so a run crosses from one garment to the next unbroken. Everything here is in
 * body space at the reference height: feet on y 0, facing -Z.
 */

export interface StabDef {
  /** Where the blade came out of her front (m): to her right is +X. */
  x: number;
  y: number;
  /** The slit's lean from upright (degrees). */
  tilt: number;
}

export interface StabsDef {
  stabs: readonly StabDef[];
  seed: number;
}

type Face = 'front' | 'back';
interface Wound {
  face: Face;
  at: THREE.Vector3;
  /** Round the body from the middle of its face, as a length, so runs follow a flared skirt. */
  round: number;
  cos: number;
  sin: number;
}

/** Half the slit's length and width (m). */
const SLIT_LONG = 0.027;
const SLIT_WIDE = 0.0075;
/** The radius the way round the body is measured at (m). */
const ROUND = 0.14;
/** Side of the painted blood; the copy of the garment's own texture keeps its size. */
const PAINT = 512;
const PLAIN = 1024;
/** A surface with less of itself stained than this keeps its texture. */
const LEAST = 0.002;
/** Where the skirt ends: some of the runs get that far, and go on down the legs. */
const HEM = 0.56;

const smooth = THREE.MathUtils.smoothstep;
const faceOf = (z: number): Face => (z < 0 ? 'front' : 'back');
const roundOf = (x: number, z: number): number => Math.atan2(x, Math.abs(z)) * ROUND;

// ---------------------------------------------------------------- the blood, as a function of place

/** A line of blood running down: where round the body, from and to what height (m), how wide, and its own wander. */
export interface Trickle {
  round: number;
  top: number;
  end: number;
  width: number;
  phase: number;
}

interface Run extends Trickle {
  face: Face;
}

/** One run's cover at `s` round and height `y`: a wandering line, uneven in width, ending in a drop. */
export function runCover(r: Trickle, s: number, y: number, seed: number): number {
  if (y > r.top || y < r.end - 0.01 || Math.abs(s - r.round) > 0.04) return 0;
  const path = r.round + 0.011 * noise3(y * 7, r.phase, 0, seed);
  const drop = 1 + 0.7 * (1 - smooth(Math.abs(y - r.end - 0.006), 0, 0.012));
  const width = r.width * (0.75 + 0.45 * noise3(y * 16, r.phase, 3, seed)) * drop * smooth(y, r.end - 0.008, r.end + 0.004);
  return 1 - smooth(Math.abs(s - path), width * 0.6, width * 1.05);
}

export class StabBlood {
  readonly wounds: Wound[] = [];
  private readonly runs: Run[] = [];
  private readonly legRuns: Array<Run & { side: 1 | -1 }> = [];
  private readonly seed: number;
  private readonly legs: (side: 1 | -1, y: number) => readonly [number, number];

  /** `surface` finds the cloth over a wound; `legs` the middle of a leg (x, z) at a height. */
  constructor(def: StabsDef, surface: (x: number, y: number, face: Face) => number | null, legs: StabBlood['legs']) {
    this.seed = def.seed;
    this.legs = legs;
    const rnd = (k: number): number => 0.5 + 0.5 * noise3(k * 3.71, 1.3, 0.7, def.seed + 3);
    let k = 0;
    for (const s of def.stabs) {
      const a = THREE.MathUtils.degToRad(s.tilt);
      for (const face of ['front', 'back'] as const) {
        const z = surface(s.x, s.y, face);
        if (z === null) continue;
        const w: Wound = { face, at: new THREE.Vector3(s.x, s.y, z), round: roundOf(s.x, z), cos: Math.cos(a), sin: Math.sin(a) };
        this.wounds.push(w);
        for (let i = 0; i < 5; i++) {
          k++;
// The long ones go down over the thigh on the wound's side. The middle of the skirt belongs to both legs, and
          // a stride would break a long run there into steps.
          const out = Math.sign(w.round) || 1;
          const long = i >= 3;
          const round = long ? out * (Math.max(Math.abs(w.round), 0.034) + 0.016 + (i - 3) * 0.03 + 0.012 * rnd(k)) : w.round + (i - 1) * 0.022 + (rnd(k) - 0.5) * 0.02;
          const end = long ? (face === 'front' && i === 3 ? HEM - 0.1 : HEM + 0.02 + 0.16 * rnd(k + 40)) : s.y - 0.24 - 0.16 * rnd(k + 40);
          this.runs.push({ face, round, top: s.y, end, width: 0.0035 + 0.0055 * rnd(k + 80), phase: k * 5.3 });
        }
      }
    }
    for (const side of [1, -1] as const) {
      for (let i = 0; i < 5; i++) {
        k++;
        // Round each shin from its front: most on the front and the inside, where the skirt let it through.
        this.legRuns.push({ side, face: 'front', round: (-side * 0.3 + (i - 2) * 0.5 + (rnd(k) - 0.5) * 0.7) * 0.05, top: 1, end: i === 1 || i === 2 ? 0.02 : 0.12 + 0.36 * rnd(k + 120), width: 0.0024 + 0.0045 * rnd(k + 80), phase: k * 5.3 });
      }
    }
  }

  /** 1 inside the torn hole of a wound, fading over its frayed edge; only for cloth. */
  hole(p: THREE.Vector3): number {
    let k = 0;
    for (const w of this.wounds) {
      if (w.face !== faceOf(p.z)) continue;
      const dx = p.x - w.at.x;
      const dy = p.y - w.at.y;
      if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) continue;
      const long = (dy * w.cos + dx * w.sin) / SLIT_LONG;
      const wide = (dx * w.cos - dy * w.sin) / SLIT_WIDE;
      const open = Math.max(0, 1 - long * long) ** 0.7 * (1 + 0.5 * noise3(long * 6, Math.sign(wide) * 4, w.at.x * 90, this.seed));
      k = Math.max(k, 1 - smooth(Math.abs(wide) - open, -0.2, 0.1));
    }
    return k;
  }

  /** How thick the blood lies on clothes round the body (0..1). */
  cloth(p: THREE.Vector3): number {
    if (p.y > 1.45 || p.y < 0.45) return 0;
    const face = faceOf(p.z);
    const s = roundOf(p.x, p.z);
    let near = Infinity;
    for (const w of this.wounds) {
      if (w.face !== face) continue;
      const up = p.y - w.at.y;
      const across = (s - w.round) / (0.05 + 0.035 * smooth(-up, 0, 0.12));
      near = Math.min(near, Math.hypot(across, up > 0 ? up / 0.05 : up / (face === 'front' ? 0.34 : 0.24)));
    }
    let k = 0;
    if (near < 1.7) {
      // Blood sinks into cloth along the weave and down: long grain, and finer fingers at the edge.
      const grain = fbm3(s * 26, p.y * 5, 2, this.seed, 3) * 0.6 + fbm3(s * 70, p.y * 22, 5, this.seed, 2) * 0.3;
      k = smooth(1 - near + grain * 0.75, 0.02, 0.3);
    }
    for (const r of this.runs) if (r.face === face) k = Math.max(k, 0.85 * runCover(r, s, p.y, this.seed));
    return k;
  }

  /** The same on legs and shoes. */
  leg(p: THREE.Vector3): number {
    const side = p.x >= 0 ? 1 : -1;
    const [x, z] = this.legs(side, p.y);
    const s = Math.atan2(p.x - x, z - p.z) * 0.05;
    let k = 0;
    for (const r of this.legRuns) if (r.side === side) k = Math.max(k, runCover(r, s, p.y, this.seed));
    // Smeared by the wet hem against the knees.
    if (p.y < 0.2) return k;
    const smear = fbm3(p.x * 24, p.y * 9, p.z * 24, this.seed + 9, 3);
    return Math.max(k, 0.7 * smooth(smear + smooth(p.y, 0.38, 0.66) * 0.5, 0.42, 0.6));
  }
}

// ---------------------------------------------------------------- painting it into textures

/** Thin blood on cloth, and thick: dark and half dried (sRGB). */
const THIN = [112, 20, 22] as const;
const THICK = [52, 9, 13] as const;

export interface PaintedBlood {
  /** PAINT x PAINT, straight alpha. */
  blood: Uint8ClampedArray;
  holes: Uint8ClampedArray | null;
  /** Share of the surface's texels with blood on them. */
  stained: number;
}

/** How thick the blood lies at a place on the body (0..1), and how far a hole is torn there (0..1). */
export interface BloodCover {
  cover(p: THREE.Vector3): number;
  hole?(p: THREE.Vector3): number;
}

/** Paint one surface's blood over its UV layout. */
export function paintBlood(pieces: readonly Piece[], blood: BloodCover, size = PAINT): PaintedBlood {
  const out = new Uint8ClampedArray(size * size * 4);
  const holes = new Uint8ClampedArray(size * size * 4);
  /** 2 = a triangle covers the texel, 1 = its margin does (so no seam shows at a UV island's edge). */
  const done = new Uint8Array(size * size);
  let covered = 0;
  let stained = 0;
  let torn = false;
  const p = new THREE.Vector3();
  const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  for (const piece of pieces) {
    const uv = piece.geometry.getAttribute('uv');
    const index = piece.geometry.getIndex()!;
    if (!uv) continue;
    for (let t = 0; t < index.count; t += 3) {
      const u: number[] = [];
      const v: number[] = [];
      for (let k = 0; k < 3; k++) {
        const i = index.getX(t + k);
        piece.at(i, P[k]!);
        u.push(uv.getX(i) * size - 0.5);
        v.push(uv.getY(i) * size - 0.5);
      }
      const area = (u[1]! - u[0]!) * (v[2]! - v[0]!) - (u[2]! - u[0]!) * (v[1]! - v[0]!);
      if (Math.abs(area) < 1e-9) continue;
      // A texel's width as a share of each corner's height over the side across from it.
      const edge = [0, 1, 2].map((k) => Math.hypot(u[(k + 1) % 3]! - u[(k + 2) % 3]!, v[(k + 1) % 3]! - v[(k + 2) % 3]!) / Math.abs(area));
      const x0 = Math.max(0, Math.floor(Math.min(...u) - 1));
      const x1 = Math.min(size - 1, Math.ceil(Math.max(...u) + 1));
      const y0 = Math.max(0, Math.floor(Math.min(...v) - 1));
      const y1 = Math.min(size - 1, Math.ceil(Math.max(...v) + 1));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const b1 = ((x - u[0]!) * (v[2]! - v[0]!) - (u[2]! - u[0]!) * (y - v[0]!)) / area;
          const b2 = ((u[1]! - u[0]!) * (y - v[0]!) - (x - u[0]!) * (v[1]! - v[0]!)) / area;
          const b0 = 1 - b1 - b2;
          if (b0 < -edge[0]! || b1 < -edge[1]! || b2 < -edge[2]!) continue;
          const at = y * size + x;
          const level = b0 >= 0 && b1 >= 0 && b2 >= 0 ? 2 : 1;
          if (done[at]! >= level) continue;
          if (done[at] === 0) covered++;
          done[at] = level;
          p.set(0, 0, 0).addScaledVector(P[0], b0).addScaledVector(P[1], b1).addScaledVector(P[2], b2);
          const k = blood.cover(p);
          if (k > 0.02) {
            stained++;
            // Uneven in the cloth: thick where it pooled, thin enough elsewhere for the weave to show.
            const thick = THREE.MathUtils.clamp(smooth(k, 0.35, 1) * 0.75 + 0.45 * fbm3(p.x * 34, p.y * 18, p.z * 34, 71, 3), 0, 1);
            for (let c = 0; c < 3; c++) out[at * 4 + c] = THREE.MathUtils.lerp(THIN[c]!, THICK[c]!, thick);
            out[at * 4 + 3] = (205 + 40 * thick) * Math.min(1, k * 1.15);
          }
          if (!blood.hole) continue;
          const h = blood.hole(p);
          if (h > 0) torn = true;
          holes[at * 4 + 3] = 255 * h;
        }
      }
    }
  }
  return { blood: out, holes: torn ? holes : null, stained: covered > 0 ? stained / covered : 0 };
}

/**
 * A copy of the surface with the blood on it and the holes cut through (browsers only). A surface stained for an earlier stage
 * keeps its own blood under the new, and its holes.
 */
function stainedSurface(def: SurfaceDef, painted: PaintedBlood): SurfaceDef {
  const image = def.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  const layer = (data: Uint8ClampedArray): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = c.height = PAINT;
    c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), PAINT, PAINT), 0, 0);
    return c;
  };
  const canvas = document.createElement('canvas');
  canvas.width = image?.width ?? PLAIN;
  canvas.height = image?.height ?? PLAIN;
  const g = canvas.getContext('2d')!;
  const again = def.map?.userData['joined'] === true;
  if (!again) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (image) g.drawImage(image, 0, 0, canvas.width, canvas.height);
  if (again) g.globalCompositeOperation = 'source-atop';
  g.drawImage(layer(painted.blood), 0, 0, canvas.width, canvas.height);
  if (painted.holes) {
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(layer(painted.holes), 0, 0, canvas.width, canvas.height);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  if (def.map) {
    map.wrapS = def.map.wrapS;
    map.wrapT = def.map.wrapT;
    map.anisotropy = def.map.anisotropy;
  }
  // This copy belongs to the joined body alone, which frees it (bodyModelLibrary.ts).
  map.userData['joined'] = true;
  return { ...def, map, alphaTest: painted.holes ? 0.5 : def.alphaTest };
}

/** The surfaces `blood` reaches, painted: each to lay over the body's own. Nothing outside a browser, where there is no canvas. */
export function stainSurfaces(pieces: ReadonlyMap<string, readonly Piece[]>, surfaces: Readonly<Record<string, SurfaceDef>>, blood: (pieces: readonly Piece[]) => BloodCover): Record<string, SurfaceDef> {
  const changed: Record<string, SurfaceDef> = {};
  if (typeof document === 'undefined') return changed;
  for (const [key, list] of pieces) {
    const painted = paintBlood(list, blood(list));
    if (painted.stained >= LEAST || painted.holes) changed[key] = stainedSurface(surfaces[key]!, painted);
  }
  return changed;
}

// ---------------------------------------------------------------- the wounds themselves

/** The flesh seen through one hole: a raw hollow just behind the cloth, following it and bending with it. */
function hollow(w: Wound, depthAt: (x: number, y: number) => number | null, weights: (p: THREE.Vector3) => Weights, seed: number): THREE.BufferGeometry {
  const AROUND = 24;
  const RINGS = [0, 0.3, 0.6, 1, 1.6] as const;
  const DEEP = [0.016, 0.013, 0.007, 0.004, 0.005] as const;
  const into = w.face === 'front' ? 1 : -1;
  const pos: number[] = [];
  const index: number[] = [];
  RINGS.forEach((r, j) => {
    for (let i = 0; i < AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2;
      const long = Math.cos(a) * r * SLIT_LONG * 1.1;
      const wide = Math.sin(a) * r * SLIT_WIDE * 2.1;
      const x = w.at.x + wide * w.cos + long * w.sin;
      const y = w.at.y + long * w.cos - wide * w.sin;
      const lump = noise3(x * 160, y * 160, j, seed) * 0.0012;
      pos.push(x, y, (depthAt(x, y) ?? w.at.z) + into * (DEEP[j]! + lump));
    }
  });
  for (let j = 0; j + 1 < RINGS.length; j++) {
    for (let i = 0; i < AROUND; i++) {
      const a = j * AROUND + i;
      const b = j * AROUND + ((i + 1) % AROUND);
      const c = a + AROUND;
      const d = b + AROUND;
      if (into > 0) index.push(a, c, b, b, c, d);
      else index.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const from = new THREE.Vector3();
  paint(g, (q, out) => {
    const n = noise3(q.x * 140, q.y * 140, q.z * 60, seed + 4);
    const open = smooth(from.copy(q).sub(w.at).setZ(0).length(), 0.002, 0.02);
    out.copy(BLOOD.DEEP).lerp(BLOOD.MEAT, 0.25 + 0.6 * open + 0.5 * n).multiplyScalar(0.8 + 0.5 * open + 0.4 * n);
    return 0;
  });
  const n = g.getAttribute('position').count;
  const si = new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4);
  const sw = new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4);
  for (let v = 0; v < n; v++) writeWeights(si, sw, v, weights(from.fromBufferAttribute(g.getAttribute('position'), v)));
  g.setAttribute('skinIndex', si);
  g.setAttribute('skinWeight', sw);
  return g;
}

export interface Stabbed {
  /** The surfaces that changed, to lay over the body's own. */
  surfaces: Record<string, SurfaceDef>;
  flesh: PartGeometry[];
}

const TRUNK: readonly JointName[] = ['pelvis', 'spine', 'chest'];

/** The wounds and their blood on a body: `parts` are its own pieces, `at` each joint's rest place in body space. */
export function stabBody(parts: readonly ModelPart[], surfaces: Readonly<Record<string, SurfaceDef>>, at: Readonly<Record<JointName, Vec3T>>, def: StabsDef): Stabbed {
  const pieces = new Map<string, Piece[]>();
  for (const p of parts) {
    const s = surfaces[p.surface];
    // Hair is never stained, no blood reaches above the chest or down the arms, and the skin under the shirt is out of sight.
    if (!s || s.alphaTest > 0 || /skin_body/i.test(p.surface) || /head|neck|jaw|arm|hand/i.test(p.joint)) continue;
    const piece = new Piece(p, at[p.joint]);
    const list = pieces.get(p.surface);
    if (list) list.push(piece);
    else pieces.set(p.surface, [piece]);
  }
  // The outermost surface of the trunk in front of or behind a point.
  const trunk = [...pieces.values()].flat().filter((p) => TRUNK.includes(p.part.joint));
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const cloth: Array<readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
  for (const p of trunk) {
    const index = p.geometry.getIndex()!;
    for (let t = 0; t < index.count; t += 3) {
      const tri = [p.at(index.getX(t)), p.at(index.getX(t + 1)), p.at(index.getX(t + 2))] as const;
      if (def.stabs.some((s) => tri.some((q) => Math.hypot(q.x - s.x, q.y - s.y) < 0.09))) cloth.push(tri);
    }
  }
  const surface = (x: number, y: number, face: Face): number | null => {
    const d = face === 'front' ? 1 : -1;
    ray.origin.set(x, y, -d);
    ray.direction.set(0, 0, d);
    let best: number | null = null;
    for (const [a, b, c] of cloth) {
      if (y < Math.min(a.y, b.y, c.y) || y > Math.max(a.y, b.y, c.y)) continue;
      if (ray.intersectTriangle(a, b, c, false, hit) && (best === null || hit.z * d < best * d)) best = hit.z;
    }
    return best;
  };
  const legs = (side: 1 | -1, y: number): readonly [number, number] => {
    const s = side > 0 ? 'R' : 'L';
    const [a, b] = y > at[`shin_${s}`][1] ? [at[`thigh_${s}`], at[`shin_${s}`]] : [at[`shin_${s}`], at[`foot_${s}`]];
    const t = THREE.MathUtils.clamp((y - a[1]) / (b[1] - a[1]), 0, 1);
    return [THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[2], b[2], t)];
  };
  const blood = new StabBlood(def, surface, legs);

  const changed = stainSurfaces(pieces, surfaces, (list) =>
    list.some((p) => TRUNK.includes(p.part.joint)) ? { cover: (p) => blood.cloth(p), hole: (p) => blood.hole(p) } : { cover: (p) => blood.leg(p) });

  const near: Array<{ p: THREE.Vector3; w: Weights }> = [];
  for (const p of trunk) {
    for (let v = 0; v < p.count; v++) {
      const q = p.at(v);
      if (blood.wounds.some((w) => w.at.distanceTo(q) < 0.08)) near.push({ p: q, w: weightsOf(p.geometry, v) });
    }
  }
  const weights = (q: THREE.Vector3): Weights => {
    const close = near.map((n) => ({ w: n.w, d: n.p.distanceTo(q) })).sort((a, b) => a.d - b.d).slice(0, 4);
    const out: Weights = new Map();
    const sum = close.reduce((s, n) => s + 1 / (n.d + 0.004), 0);
    for (const n of close) mixInto(out, n.w, 1 / (n.d + 0.004) / sum);
    return out;
  };
  const o = at.spine;
  const flesh = blood.wounds.map((w, i): PartGeometry => ({
    bone: 'spine',
    layer: 'wet',
    geometry: hollow(w, (x, y) => surface(x, y, w.face), weights, def.seed + 50 + i).translate(-o[0], -o[1], -o[2]),
  }));
  return { surfaces: changed, flesh };
}
