import * as THREE from 'three';
import { paint, taperedCapsule, type PartGeometry } from './bodyGeometry.ts';
import { BLOOD } from './bloodPalette.ts';
import type { ModelPart } from './bodyModel.ts';
import { fbm3, noise3 } from './noise3.ts';
import { JOINT_INDEX, JOINTS, type JointName, type Vec3T } from './skeleton.ts';

/**
 * Hide the join of a grafted limb (openspec ep04-priya-blade-arm, design D3). The base's own sleeve stays above a jagged torn
 * line as a cuff; the limb is drawn in to fit inside it there, and takes the cloth's skin weights, so cloth and limb bend as
 * one and neither shows through the other; the cuff is pushed out where the limb is still wider; and a ring of torn flesh
 * fills the gap under the hem. Everything is worked out in the graft's root joint's rest space, limb running down -Y.
 */

export interface SleeveDef {
  /** The torn line's mean distance below the joint (m, at the reference height). */
  line: number;
  /** How far the tear strays from it, either way (m). */
  jag: number;
  /** Seeds the tear, so it is the same in every scene. */
  seed: number;
}

export interface SeamInput {
  root: JointName;
  /** The root joint's rest offsets in both directions: where each joint's piece sits in the root joint's space. */
  originOf: (joint: JointName) => Vec3T;
  /** The base's own pieces at the root joint: the sleeve to tear. */
  sleeve: readonly ModelPart[];
  /** The base's remaining pieces; those the sleeve joins are stained, and hold the sleeve's upper edge in place. */
  body: readonly ModelPart[];
  /** The donor's pieces. */
  limb: readonly ModelPart[];
}

export interface Seam {
  cuff: ModelPart[];
  body: ModelPart[];
  limb: ModelPart[];
  flesh: PartGeometry[];
}

/** The limb keeps its own shape again this far below the torn line (m). */
const FADE = 0.11;
/** How much of the sleeve's width the limb keeps inside it. */
const HIDDEN = 0.4;
/** And the flesh that closes over its open end there. */
const DOME = 0.6;
/** Cloth to limb, and how much wider than the sleeve the limb may still be at the hem (m). */
const CLEAR = 0.005;
const BULGE = 0.012;
/** The sleeve's upper edge, sewn to the body, does not move; cloth this far from it moves freely (m). */
const SEWN = 0.03;
/** The least cloth left hanging below the sleeve's sewn edge (m). */
const CUFF = 0.028;
/** Blood soaks the cloth this far up from the tear (m). */
const SOAK = 0.1;

const smooth = THREE.MathUtils.smoothstep;

/** A seam's surface: triangles in the root joint's space, for outward rays from the limb's axis. */
class Shell {
  private readonly tris: Array<readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
  private readonly ray = new THREE.Ray();
  private readonly hit = new THREE.Vector3();

  constructor(pieces: readonly Piece[], lowest: number) {
    for (const p of pieces) {
      const index = p.geometry.getIndex()!;
      for (let t = 0; t < index.count; t += 3) {
        const tri = [0, 1, 2].map((k) => p.at(index.getX(t + k))) as unknown as readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];
        if (Math.max(tri[0].y, tri[1].y, tri[2].y) >= lowest) this.tris.push(tri);
      }
    }
  }

  /** The farthest the surface is from the axis at height `y` toward `angle`, or null where it has no skin. */
  radius(y: number, angle: number): number | null {
    this.ray.origin.set(axisX(y), y, 0);
    this.ray.direction.set(Math.cos(angle), 0, Math.sin(angle));
    let far: number | null = null;
    for (const [a, b, c] of this.tris) {
      if (y < Math.min(a.y, b.y, c.y) || y > Math.max(a.y, b.y, c.y)) continue;
      if (!this.ray.intersectTriangle(a, b, c, false, this.hit)) continue;
      const d = this.hit.distanceTo(this.ray.origin);
      if (far === null || d > far) far = d;
    }
    return far;
  }
}

/** Both bodies hang their arms a little out (bodyModel.ts `armDir`): the axis's x at height y, left side. */
let lean = 0;
const axisX = (y: number): number => lean * y;

/** A piece with its vertices read in another joint's space, `origin` away (the graft's root, or the whole body). */
export class Piece {
  readonly part: ModelPart;
  readonly geometry: THREE.BufferGeometry;
  private readonly origin: Vec3T;

  constructor(part: ModelPart, origin: Vec3T) {
    this.part = part;
    this.geometry = part.geometry;
    this.origin = origin;
  }

  get count(): number {
    return this.geometry.getAttribute('position').count;
  }

  at(v: number, out = new THREE.Vector3()): THREE.Vector3 {
    out.fromBufferAttribute(this.geometry.getAttribute('position'), v);
    return out.set(out.x + this.origin[0], out.y + this.origin[1], out.z + this.origin[2]);
  }

  put(v: number, p: THREE.Vector3): void {
    this.geometry.getAttribute('position').setXYZ(v, p.x - this.origin[0], p.y - this.origin[1], p.z - this.origin[2]);
  }

  /** The same piece with its own copy of the named attributes; the rest stays shared with the source. */
  copy(names: readonly string[]): Piece {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(this.geometry.attributes)) g.setAttribute(name, names.includes(name) ? a.clone() : a);
    g.setIndex(this.geometry.getIndex());
    return new Piece({ ...this.part, geometry: g }, this.origin);
  }
}

export type Weights = Map<number, number>;

export function weightsOf(g: THREE.BufferGeometry, v: number): Weights {
  const si = g.getAttribute('skinIndex');
  const sw = g.getAttribute('skinWeight');
  const out: Weights = new Map();
  for (let k = 0; k < 4; k++) {
    const w = sw.getComponent(v, k);
    if (w > 0) out.set(si.getComponent(v, k), (out.get(si.getComponent(v, k)) ?? 0) + w);
  }
  return out;
}

export function writeWeights(si: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | THREE.GLBufferAttribute, sw: typeof si, v: number, w: Weights): void {
  const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((s, [, x]) => s + x, 0) || 1;
  for (let k = 0; k < 4; k++) {
    (si as THREE.BufferAttribute).setComponent(v, k, top[k]?.[0] ?? 0);
    (sw as THREE.BufferAttribute).setComponent(v, k, (top[k]?.[1] ?? 0) / sum);
  }
}

export const mixInto = (out: Weights, w: Weights, k: number): void => {
  for (const [j, x] of w) out.set(j, (out.get(j) ?? 0) + x * k);
};

/** A creature's extra bone that bends with one of the shared joints: it takes `fraction` of that joint's turn, from its parent's. */
export interface Segment {
  joint: JointName;
  parent: JointName;
  fraction: number;
}

/** What a donor's extra bone is, by skin slot; null for a shared joint, and for a limb's bone. */
export type SegmentOf = (slot: number) => Segment | null;

/** Skin weights on the shared joints alone: a segment bone's share is split between its joint and the one above it (openspec ep04-priya-head D2). */
export function foldSegments(w: Weights, segmentOf: SegmentOf): Weights {
  const out: Weights = new Map();
  const add = (j: number, x: number): void => void out.set(j, (out.get(j) ?? 0) + x);
  for (const [j, x] of w) {
    const s = segmentOf(j);
    if (s) {
      add(JOINT_INDEX[s.parent], x * (1 - s.fraction));
      add(JOINT_INDEX[s.joint], x * s.fraction);
    } else add(j, x);
  }
  return out;
}

/** The torn line's height at `angle` round the limb: a ragged edge with a few longer tongues. */
export function tearHeight(s: SleeveDef, angle: number): number {
  const x = Math.cos(angle);
  const z = Math.sin(angle);
  const ragged = fbm3(x * 3.1, 0.5, z * 3.1, s.seed, 3);
  const tongue = Math.max(0, noise3(x * 2.2, 7.5, z * 2.2, s.seed + 5)) ** 2;
  return -s.line - s.jag * THREE.MathUtils.clamp(ragged * 1.3 + tongue * 1.6 - 0.3, -1, 1);
}

/** The hem all round: the torn line, kept below the sleeve's sewn edge, which hangs lowest under the armpit. */
class Hem {
  private static readonly N = 96;
  private readonly y: number[];

  constructor(def: SleeveDef, sewn: ReadonlyArray<{ angle: number; y: number }>) {
    const step = (Math.PI * 2) / Hem.N;
    const limit = Array.from({ length: Hem.N }, (_, i) => {
      let low = Infinity;
      for (const s of sewn) if (Math.abs(Math.atan2(Math.sin(s.angle - i * step), Math.cos(s.angle - i * step))) < 0.3) low = Math.min(low, s.y - CUFF);
      return low;
    });
    // Ease into the dip, so the hem slopes down to the armpit instead of stepping.
    const eased = limit.map((_, i) => {
      let low = Infinity;
      for (let k = -12; k <= 12; k++) low = Math.min(low, limit[(i + k + Hem.N) % Hem.N]! + Math.abs(k) * 0.005);
      return low;
    });
    this.y = eased.map((low, i) => Math.min(tearHeight(def, i * step), low + 0.3 * (tearHeight(def, i * step) + def.line)));
  }

  at(angle: number): number {
    const t = (angle / (Math.PI * 2) + 1) * Hem.N;
    const i = Math.floor(t);
    return THREE.MathUtils.lerp(this.y[i % Hem.N]!, this.y[(i + 1) % Hem.N]!, t - i);
  }

  get lowest(): number {
    return Math.min(...this.y);
  }
}

export function coverSeam(input: SeamInput, def: SleeveDef): Seam {
  const below = input.limb.find((p) => JOINTS[JOINT_INDEX[p.joint]]!.parent === input.root);
  const bone = below ? input.originOf(below.joint) : ([0, -1, 0] as const);
  lean = bone[0] / bone[1];
  const wrap = (p: ModelPart): Piece => new Piece(p, input.originOf(p.joint));
  const sleeve = input.sleeve.map(wrap);
  const angleAt = (p: THREE.Vector3): number => Math.atan2(p.z, p.x - axisX(p.y));
  const radiusAt = (p: THREE.Vector3): number => Math.hypot(p.x - axisX(p.y), p.z);
  const setRadius = (p: THREE.Vector3, r: number): THREE.Vector3 => {
    const a = angleAt(p);
    return p.set(axisX(p.y) + Math.cos(a) * r, p.y, Math.sin(a) * r);
  };

  // --- where the sleeve is sewn to the body, and the tear below it
  const beside = input.body.map(wrap);
  const near: THREE.Vector3[] = [];
  for (const b of beside) {
    for (let v = 0; v < b.count; v++) {
      const q = b.at(v);
      if (q.length() < 0.2) near.push(q);
    }
  }
  const own: THREE.Vector3[] = [];
  for (const s of sleeve) {
    for (let v = 0; v < s.count; v++) {
      const q = s.at(v);
      if (near.some((n) => n.distanceToSquared(q) < 1e-8)) own.push(q);
    }
  }
  const hem = new Hem(def, own.map((q) => ({ angle: angleAt(q), y: q.y })));
  const bottom = hem.lowest - FADE;
  const cloth = new Shell(sleeve, bottom - 0.02);

  // --- the sleeve's skin weights, for the limb inside it. Her forearm's share goes to the upper arm: its elbow is gone.
  const follow: Array<{ p: THREE.Vector3; w: Weights }> = [];
  const gone = new Set(input.limb.map((p) => JOINT_INDEX[p.joint]).filter((j) => j !== JOINT_INDEX[input.root]));
  const known = (w: Weights): Weights => {
    const out: Weights = new Map();
    for (const [j, x] of w) {
      const to = gone.has(j) || j >= JOINTS.length ? JOINT_INDEX[input.root] : j;
      out.set(to, (out.get(to) ?? 0) + x);
    }
    return out;
  };
  // The armpit's cloth stays with the chest when the arm goes up. The limb must not: that share is the upper arm's too.
  const girdle = new Set([JOINT_INDEX[input.root], JOINT_INDEX[JOINTS[JOINT_INDEX[input.root]]!.parent!]]);
  const limbOnly = (w: Weights): Weights => {
    const out: Weights = new Map();
    for (const [j, x] of w) {
      const to = girdle.has(j) ? j : JOINT_INDEX[input.root];
      out.set(to, (out.get(to) ?? 0) + x);
    }
    return out;
  };
  for (const s of sleeve) for (let v = 0; v < s.count; v++) follow.push({ p: s.at(v), w: limbOnly(known(weightsOf(s.geometry, v))) });
  const clothWeights = (p: THREE.Vector3): Weights => {
    const close = follow.map((f) => ({ f, d: f.p.distanceTo(p) })).sort((a, b) => a.d - b.d).slice(0, 4);
    const out: Weights = new Map();
    let sum = 0;
    for (const n of close) sum += 1 / (n.d + 0.004);
    for (const n of close) mixInto(out, n.f.w, 1 / (n.d + 0.004) / sum);
    return out;
  };

  // --- draw the limb in to fit the sleeve
  const p = new THREE.Vector3();
  const limb = input.limb.map((part) => {
    const src = wrap(part);
    let reaches = false;
    for (let v = 0; v < src.count && !reaches; v++) reaches = src.at(v, p).y > bottom;
    if (!reaches) return src;
    const out = src.copy(['position', 'skinIndex', 'skinWeight']);
    for (let v = 0; v < out.count; v++) {
      out.at(v, p);
      if (p.y <= bottom) continue;
      const angle = angleAt(p);
      const edge = hem.at(angle);
      const own = 1 - smooth(p.y, edge - FADE, edge); // 1 = its own shape and weights
      const r = cloth.radius(p.y, angle) ?? cloth.radius(Math.min(p.y, -0.06), angle) ?? 0.045;
      // Out of sight up the sleeve it is much thinner, so the cloth can fold under a raised arm without meeting it.
      const room = THREE.MathUtils.lerp(r + BULGE, r * HIDDEN, smooth(p.y, edge - 0.006, edge + 0.03));
      out.put(v, setRadius(p, THREE.MathUtils.lerp(Math.min(radiusAt(p), room), radiusAt(p), own)));
      const w: Weights = new Map();
      mixInto(w, weightsOf(src.geometry, v), own);
      mixInto(w, clothWeights(src.at(v, p)), 1 - own);
      writeWeights(out.geometry.getAttribute('skinIndex'), out.geometry.getAttribute('skinWeight'), v, w);
    }
    return out;
  });
  const skin = new Shell(limb, bottom - 0.02);

  // --- tear the sleeve, and push the cuff out over the limb
  const cuff: ModelPart[] = [];
  for (const s of sleeve) {
    const torn = clip(s, (q) => q.y - hem.at(angleAt(q)));
    if (!torn) continue;
    const piece = new Piece({ ...s.part, geometry: torn }, [0, 0, 0]);
    const si = torn.getAttribute('skinIndex');
    const sw = torn.getAttribute('skinWeight');
    for (let v = 0; v < piece.count; v++) {
      writeWeights(si, sw, v, known(weightsOf(torn, v)));
      piece.at(v, p);
      const free = smooth(own.reduce((d, q) => Math.min(d, q.distanceTo(p)), Infinity), 0, SEWN);
      const need = skin.radius(p.y, angleAt(p));
      const r = radiusAt(p);
      if (need !== null && r < need + CLEAR) piece.put(v, setRadius(p, r + (need + CLEAR - r) * free));
    }
    stain(piece, def, hem, angleAt);
    cuff.push(piece.part);
  }

  // --- blood soaks on into the cloth round the shoulder
  const body = beside.map((b) => {
    let soaked = false;
    for (let v = 0; v < b.count && !soaked; v++) soaked = b.at(v, p).length() < def.line + SOAK * 2.5 && p.y < 0.1;
    if (!soaked) return b.part;
    const out = b.copy([]);
    stain(out, def, hem, angleAt);
    return out.part;
  });

  return { cuff, body, limb: limb.map((l) => l.part), flesh: tornFlesh(input.root, def, hem, skin, cloth, clothWeights) };
}

const STAIN = new THREE.Color(0.3, 0.018, 0.03);

/** Colour the cloth: soaked dark at the tear, fading in runs and blotches with distance from it. */
function stain(piece: Piece, def: SleeveDef, hem: Hem, angleAt: (p: THREE.Vector3) => number): void {
  const n = piece.count;
  const col = new Float32Array(n * 3);
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let v = 0; v < n; v++) {
    piece.at(v, p);
    // Down the limb the tear is below; beside it (the chest) it is across.
    const side = Math.max(0, Math.hypot(p.x - axisX(p.y), p.z) - 0.07);
    // It runs farther down than it climbs.
    const up = p.y - hem.at(angleAt(p));
    const d = Math.hypot(up > 0 ? up : up * 0.6, side * 1.6);
    const blotch = fbm3(p.x * 24, p.y * 14, p.z * 24, def.seed + 11, 3);
    const k = 1 - smooth(d + blotch * 0.07, SOAK * 0.25, SOAK * 1.15);
    c.setRGB(1, 1, 1).lerp(STAIN, k);
    col.set([c.r, c.g, c.b], v * 3);
  }
  piece.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** The part of a piece where `keep` is positive, its edge cut through the triangles on the line; in the space `piece` reads in. */
export function clip(piece: Piece, keep: (p: THREE.Vector3) => number): THREE.BufferGeometry | null {
  const g = piece.geometry;
  const uv = g.getAttribute('uv');
  const nor = g.getAttribute('normal');
  const color = g.getAttribute('color');
  const pos: number[] = [];
  const normal: number[] = [];
  const tex: number[] = [];
  const si: number[] = [];
  const sw: number[] = [];
  const col: number[] = [];
  const push = (p: THREE.Vector3, n: THREE.Vector3, u: number, t: number, w: Weights, a: number, b = a, k = 0): number => {
    const v = pos.length / 3;
    if (color) for (let c = 0; c < 3; c++) col.push(THREE.MathUtils.lerp(color.getComponent(a, c), color.getComponent(b, c), k));
    pos.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    tex.push(u, t);
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, [, x]) => s + x, 0);
    for (let k = 0; k < 4; k++) {
      si.push(top[k]?.[0] ?? 0);
      sw.push((top[k]?.[1] ?? 0) / sum);
    }
    return v;
  };
  const at = Array.from({ length: piece.count }, (_, v) => piece.at(v));
  const side = at.map(keep);
  const nAt = (v: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(nor, v);
  const kept = new Map<number, number>();
  const whole = (v: number): number => {
    let i = kept.get(v);
    if (i === undefined) kept.set(v, (i = push(at[v]!, nAt(v), uv.getX(v), uv.getY(v), weightsOf(g, v), v)));
    return i;
  };
  const cuts = new Map<string, number>();
  const cut = (a: number, b: number): number => {
    if (a > b) [a, b] = [b, a];
    const id = `${a},${b}`;
    let i = cuts.get(id);
    if (i === undefined) {
      const t = side[a]! / (side[a]! - side[b]!);
      const w: Weights = new Map();
      mixInto(w, weightsOf(g, a), 1 - t);
      mixInto(w, weightsOf(g, b), t);
      i = push(at[a]!.clone().lerp(at[b]!, t), nAt(a).lerp(nAt(b), t).normalize(), THREE.MathUtils.lerp(uv.getX(a), uv.getX(b), t), THREE.MathUtils.lerp(uv.getY(a), uv.getY(b), t), w, a, b, t);
      cuts.set(id, i);
    }
    return i;
  };
  const index: number[] = [];
  const from = g.getIndex()!;
  for (let t = 0; t < from.count; t += 3) {
    const tri = [from.getX(t), from.getX(t + 1), from.getX(t + 2)];
    const poly: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = tri[k]!;
      const b = tri[(k + 1) % 3]!;
      if (side[a]! >= 0) poly.push(whole(a));
      if (side[a]! >= 0 !== side[b]! >= 0) poly.push(cut(a, b));
    }
    for (let k = 2; k < poly.length; k++) index.push(poly[0]!, poly[k - 1]!, poly[k]!);
  }
  if (index.length === 0) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  if (color) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(index);
  return out;
}

/**
 * The torn flesh: a ring swelling out from under the hem all round the limb, closed above by a dome over the limb's open end,
 * with strips of tissue hanging from it.
 */
function tornFlesh(root: JointName, def: SleeveDef, hem: Hem, skin: Shell, cloth: Shell, weights: (p: THREE.Vector3) => Weights): PartGeometry[] {
  const AROUND = 56;
  // Across the ring: height from the hem, and how far it stands off the limb (m). Its upper edge is up inside the cuff.
  // Up the sleeve, as a share of its width: the dome, whose middle is a single point.
  const INSIDE = [[0.04, DOME * 0.7], [0.026, DOME]] as const;
  const PROFILE = [[0.014, -0.004], [0.008, 0], [0.002, 0.003], [-0.005, 0.008], [-0.014, 0.0095], [-0.024, 0.006], [-0.034, -0.004]] as const;
  const pos: number[] = [];
  const index: number[] = [];
  const radiusOf = (y: number, a: number): number => {
    for (let k = 0; k < 6; k++) {
      const r = skin.radius(y - k * 0.008, a);
      if (r !== null) return r;
    }
    return 0.04;
  };
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2;
    const edge = hem.at(a);
    for (const [up, share] of INSIDE) {
      const y = edge + up;
      const r = (cloth.radius(y, a) ?? 0.045) * share;
      pos.push(axisX(y) + Math.cos(a) * r, y, Math.sin(a) * r);
    }
    for (const [up, off] of PROFILE) {
      const lump = fbm3(Math.cos(a) * 5, up * 60, Math.sin(a) * 5, def.seed + 21, 3);
      const y = edge + up + lump * 0.006;
      const r = radiusOf(y, a) + off + (up < 0 ? lump * 0.008 : 0);
      pos.push(axisX(y) + Math.cos(a) * r, y, Math.sin(a) * r);
    }
  }
  const rows = INSIDE.length + PROFILE.length;
  const top = pos.length / 3;
  const crown = -def.line + 0.05;
  pos.push(axisX(crown), crown, 0);
  for (let i = 0; i < AROUND; i++) {
    index.push(top, ((i + 1) % AROUND) * rows, i * rows);
    for (let k = 0; k + 1 < rows; k++) {
      const a = i * rows + k;
      const b = ((i + 1) % AROUND) * rows + k;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const ring = new THREE.BufferGeometry();
  ring.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ring.setIndex(index);
  ring.computeVertexNormals();
  const geometries = [ring];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + noise3(i * 1.7, 0, 0, def.seed + 31) * 0.4;
    const y = hem.at(a) - 0.008;
    const n = noise3(i * 2.3, 4, 0, def.seed + 32);
    const strand = taperedCapsule({ y0: 0, y1: -(0.035 + 0.02 * n), r0: 0.0042, r1: 0.0018, sx: 1.5, sz: 0.8 }, 5, 4, 1);
    strand.rotateY(-a);
    const r = radiusOf(y, a) + 0.006;
    strand.translate(axisX(y) + Math.cos(a) * r, y, Math.sin(a) * r);
    geometries.push(strand);
  }
  const p = new THREE.Vector3();
  return geometries.map((g) => {
    paint(g, (q, out) => {
      const n = noise3(q.x * 95, q.y * 95, q.z * 95, def.seed + 41);
      out.copy(BLOOD.DEEP).lerp(BLOOD.MEAT, 0.6 + 0.6 * n).multiplyScalar(1.1 + 0.5 * n);
      return 0;
    });
    const count = g.getAttribute('position').count;
    const si = new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4);
    const sw = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
    for (let v = 0; v < count; v++) writeWeights(si, sw, v, weights(p.fromBufferAttribute(g.getAttribute('position'), v)));
    g.setAttribute('skinIndex', si);
    g.setAttribute('skinWeight', sw);
    return { bone: root, layer: 'wet', geometry: g };
  });
}
