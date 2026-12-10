import * as THREE from 'three';
import { paint, taperedCapsule, type PartGeometry } from './bodyGeometry.ts';
import { BLOOD } from './bloodPalette.ts';
import type { ModelPart } from './bodyModel.ts';
import { clip, foldSegments, mixInto, Piece, weightsOf, writeWeights, type SegmentOf, type Weights } from './graftSeam.ts';
import { fbm3, noise3 } from './noise3.ts';
import type { SurfaceDef } from './bodyMaterial.ts';
import { runCover, stainSurfaces, type Trickle } from './stabWounds.ts';
import { JOINT_INDEX, JOINTS, type JointName, type Vec3T } from './skeleton.ts';

/**
 * A shirt torn open over the left chest with another body's ribs inside it (openspec ep04-priya-torn-chest, design D3 to D5).
 * One function of place, `Tear`, says where the opening is; the cloth is cut along it, the ribs stand in it, and one sheet of
 * torn flesh rolls out from under the cloth's edge and sinks in behind them, so it is closed from every side. Everything is in
 * body space at the reference height: feet on y 0, facing -Z, her left at -X.
 */

export interface OpeningDef {
  /** The middle: degrees round from her front toward her left, and height (m). */
  angle: number;
  y: number;
  /** Half its width along the body and half its height (m). */
  wide: number;
  high: number;
  /** How far its middle falls per metre toward her side (m). */
  fall: number;
  /** How far the edge strays, either way (m). */
  jag: number;
  /** Seeds the tear, so it is the same in every scene. */
  seed: number;
  /** How far the donor's ribs are moved to fit in it (m). */
  ribs: Vec3T;
}

/** The radius the way round the body is measured at (m). */
const ROUND = 0.13;
/** Cloth this near the line is split to triangles this small before it is cut (m). */
const NEAR = 0.012;
const FINE = 0.009;
/** The ribs go on this far under the cloth (m), never stand more than `PROUD` out of where it was, and are this finely split. */
const UNDER = 0.008;
const PROUD = 0.018;
const RIB = 0.018;
/** How far the lining lies behind where the cloth was (m). */
const DEEP = 0.068;
/** Cloth off these joints is torn: the sleeve is not. */
const TRUNK: ReadonlySet<JointName> = new Set(['pelvis', 'spine', 'chest', 'neck', 'shoulder_L']);

/** Fat and sinew in the torn flesh (linear). */
const SINEW = new THREE.Color(0.36, 0.13, 0.1);

/** The flesh sheet is this many strips round. */
export const AROUND = 112;

const smooth = THREE.MathUtils.smoothstep;

/** The size of a torn hole and how ragged it is: see `OpeningDef`. */
export interface RaggedDef {
  wide: number;
  high: number;
  jag: number;
  seed: number;
}

/** A torn line round a hole at `phi`, as a share of the plain ellipse: ragged, with a few longer rips. */
export function raggedLine({ jag, seed, wide, high }: RaggedDef, phi: number): number {
  const x = Math.cos(phi);
  const z = Math.sin(phi);
  const ragged = fbm3(x * 4.3, 0.5, z * 4.3, seed, 4);
  const rip = Math.max(0, noise3(x * 3.4, 7.5, z * 3.4, seed + 5)) ** 2;
  return 1 + (jag / Math.sqrt(wide * high)) * THREE.MathUtils.clamp(ragged * 1.3 + rip * 1.5 - 0.2, -1, 1);
}

/** Where the opening is. */
export class Tear {
  readonly def: OpeningDef;

  constructor(def: OpeningDef) {
    this.def = def;
  }

  private line(phi: number): number {
    return raggedLine(this.def, phi);
  }

  /** Metres inside the torn line (negative outside it), measured along the body from the opening's middle. */
  at(p: THREE.Vector3): number {
    const { wide, high } = this.def;
    const [u, v] = this.from(p);
    const phi = Math.atan2(v / high, u / wide);
    return (this.line(phi) - Math.hypot(u / wide, v / high)) * this.reach(phi);
  }

  /** The place `inside` metres in from the torn line at `phi`: the way round the body (rad from her front) and the height. */
  place(phi: number, inside: number): { angle: number; y: number } {
    return this.spot(phi, this.line(phi) - inside / this.reach(phi));
  }

  /** The place `share` of the way to the middle from `inside` metres in, where the line's rags smooth out. */
  within(phi: number, inside: number, share: number): { angle: number; y: number } {
    const line = THREE.MathUtils.lerp(this.line(phi), 0.95, smooth(share, 0, 0.35));
    return this.spot(phi, (line - inside / this.reach(phi)) * (1 - share));
  }

  /** Where a point is from the opening's middle: round the body toward her side, and up (m). */
  from(p: THREE.Vector3): readonly [number, number] {
    return this.local(Math.atan2(-p.x, -p.z), p.y);
  }

  private spot(phi: number, share: number): { angle: number; y: number } {
    const { wide, high } = this.def;
    const r = Math.max(0, share);
    const u = r * Math.cos(phi) * wide;
    return { angle: THREE.MathUtils.degToRad(this.def.angle) + u / ROUND, y: this.def.y - this.def.fall * u + r * Math.sin(phi) * high };
  }

  private local(angle: number, y: number): readonly [number, number] {
    const d = angle - THREE.MathUtils.degToRad(this.def.angle);
    const u = Math.atan2(Math.sin(d), Math.cos(d)) * ROUND;
    return [u, y - (this.def.y - this.def.fall * u)];
  }

  private reach(phi: number): number {
    return Math.hypot(this.def.wide * Math.cos(phi), this.def.high * Math.sin(phi));
  }
}

interface Spot {
  /** On the cloth. */
  at: THREE.Vector3;
  /** Its distance from the body's axis. */
  radius: number;
  weights: Weights;
}

/** The whole cloth round the opening, before it was torn: rays out from the body's axis find it. */
class Cloth {
  private readonly tris: Array<{ p: readonly THREE.Vector3[]; piece: Piece; v: readonly number[]; low: number; high: number }> = [];
  private readonly ray = new THREE.Ray();
  private readonly hit = new THREE.Vector3();
  private readonly bary = new THREE.Vector3();

  constructor(pieces: readonly Piece[], tear: Tear) {
    for (const piece of pieces) {
      const index = piece.geometry.getIndex()!;
      for (let t = 0; t < index.count; t += 3) {
        const v = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
        const p = v.map((i) => piece.at(i));
        if (!p.some((q) => tear.at(q) > -0.07)) continue;
        this.tris.push({ p, piece, v, low: Math.min(...p.map((q) => q.y)), high: Math.max(...p.map((q) => q.y)) });
      }
    }
  }

  /** The outermost cloth toward `angle` at height `y`, or null where there is none. */
  spot(angle: number, y: number): Spot | null {
    this.ray.origin.set(0, y, 0);
    this.ray.direction.set(-Math.sin(angle), 0, -Math.cos(angle));
    let radius = 0;
    let best: (typeof this.tris)[number] | null = null;
    for (const t of this.tris) {
      if (y < t.low || y > t.high || !this.ray.intersectTriangle(t.p[0]!, t.p[1]!, t.p[2]!, false, this.hit)) continue;
      const d = Math.hypot(this.hit.x, this.hit.z);
      if (d > radius) [radius, best] = [d, t];
    }
    if (!best) return null;
    const at = this.ray.at(radius, new THREE.Vector3());
    THREE.Triangle.getBarycoord(at, best.p[0]!, best.p[1]!, best.p[2]!, this.bary);
    const weights: Weights = new Map();
    best.v.forEach((v, k) => mixInto(weights, weightsOf(best.piece.geometry, v), Math.max(0, this.bary.getComponent(k))));
    return { at, radius, weights };
  }

  /** The same, or the nearest there is toward the opening's middle. */
  near(angle: number, y: number, middle: { angle: number; y: number }): Spot {
    for (let k = 0; k <= 20; k++) {
      const s = this.spot(THREE.MathUtils.lerp(angle, middle.angle, k / 20), THREE.MathUtils.lerp(y, middle.y, k / 20));
      if (s) return s;
    }
    throw new Error('chest opening: there is no cloth at its middle');
  }
}

/** Skin weights for something that moves with the trunk alone: ribs must not swing with the arm. */
export function trunkOnly(w: Weights, segmentOf: SegmentOf = () => null): Weights {
  const spine = JOINT_INDEX['spine'];
  const chest = JOINT_INDEX['chest'];
  const out: Weights = new Map();
  const add = (j: number, x: number): void => void out.set(j, (out.get(j) ?? 0) + x);
  for (const [j, x] of foldSegments(w, segmentOf)) add(j === spine || j === JOINT_INDEX['pelvis'] ? spine : chest, x);
  return out;
}

/** The piece with every edge `split` asks for halved, again and again; edges are judged alone, so neighbouring pieces still meet. */
export function refine(piece: Piece, split: (a: THREE.Vector3, b: THREE.Vector3) => boolean, origin: Vec3T): Piece {
  const g = piece.geometry;
  const names = Object.keys(g.attributes).filter((n) => n !== 'skinIndex' && n !== 'skinWeight');
  const data = names.map((n) => {
    const a = g.getAttribute(n);
    return { name: n, size: a.itemSize, values: Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)) };
  });
  const at: THREE.Vector3[] = Array.from({ length: piece.count }, (_, v) => piece.at(v));
  const weights: Weights[] = at.map((_, v) => weightsOf(g, v));
  let index = Array.from(g.getIndex()!.array);
  const before = at.length;
  for (let pass = 0; pass < 5; pass++) {
    const middles = new Map<string, number>();
    const middle = (a: number, b: number): number | null => {
      if (!split(at[a]!, at[b]!)) return null;
      const id = a < b ? `${a},${b}` : `${b},${a}`;
      let m = middles.get(id);
      if (m === undefined) {
        m = at.length;
        at.push(at[a]!.clone().lerp(at[b]!, 0.5));
        const w: Weights = new Map();
        mixInto(w, weights[a]!, 0.5);
        mixInto(w, weights[b]!, 0.5);
        weights.push(w);
        for (const d of data) for (let k = 0; k < d.size; k++) d.values.push((d.values[a * d.size + k]! + d.values[b * d.size + k]!) / 2);
        middles.set(id, m);
      }
      return m;
    };
    const next: number[] = [];
    for (let t = 0; t < index.length; t += 3) {
      const tri = [index[t]!, index[t + 1]!, index[t + 2]!];
      const mid = tri.map((a, k) => middle(a, tri[(k + 1) % 3]!));
      const count = mid.filter((m) => m !== null).length;
      if (count === 0) next.push(...tri);
      else if (count === 3) next.push(tri[0]!, mid[0]!, mid[2]!, mid[0]!, tri[1]!, mid[1]!, mid[2]!, mid[1]!, tri[2]!, mid[0]!, mid[1]!, mid[2]!);
      else {
        // Walk the corners and the middles round, and fan from a middle: every triangle keeps its area.
        const ring: number[] = [];
        tri.forEach((a, k) => ring.push(a, ...(mid[k] === null ? [] : [mid[k]!])));
        const start = ring.indexOf(mid.find((m) => m !== null)!);
        for (let k = 1; k + 1 < ring.length; k++) next.push(ring[start]!, ring[(start + k) % ring.length]!, ring[(start + k + 1) % ring.length]!);
      }
    }
    index = next;
    if (middles.size === 0) break;
  }
  if (at.length === before) return piece;
  const out = new THREE.BufferGeometry();
  for (const d of data) out.setAttribute(d.name, new THREE.Float32BufferAttribute(d.values, d.size));
  const si = new THREE.Uint16BufferAttribute(new Uint16Array(at.length * 4), 4);
  const sw = new THREE.Float32BufferAttribute(new Float32Array(at.length * 4), 4);
  weights.forEach((w, v) => writeWeights(si, sw, v, w));
  out.setAttribute('skinIndex', si);
  out.setAttribute('skinWeight', sw);
  out.setIndex(index);
  const fine = new Piece({ ...piece.part, geometry: out }, origin);
  return fine;
}

export interface OpeningInput {
  /** The body's own pieces: those of its trunk are torn, the rest handed back as they are. */
  parts: readonly ModelPart[];
  /** Each joint's rest place in body space. */
  at: Readonly<Record<JointName, Vec3T>>;
  donor: {
    parts: readonly ModelPart[];
    at: Readonly<Record<JointName, Vec3T>>;
    segmentOf: SegmentOf;
  };
}

export interface Opened {
  parts: ModelPart[];
  /** The donor's ribs, on its own surface keys. */
  ribs: ModelPart[];
  flesh: PartGeometry[];
}

export function openChest(input: OpeningInput, def: OpeningDef): Opened {
  const tear = new Tear(def);
  const wrap = (p: ModelPart): Piece => new Piece(p, input.at[p.joint]);
  const touched = (p: Piece, by: number): boolean => {
    const q = new THREE.Vector3();
    for (let v = 0; v < p.count; v++) if (tear.at(p.at(v, q)) > by) return true;
    return false;
  };

  const trunk = new Map<ModelPart, Piece>();
  for (const p of input.parts) {
    if (!TRUNK.has(p.joint)) continue;
    const piece = wrap(p);
    if (touched(piece, -0.07)) trunk.set(p, piece);
  }
  const cloth = new Cloth([...trunk.values()], tear);
  const middle = tear.within(0, 0, 1);

  // --- tear the cloth
  const nearLine = (a: THREE.Vector3, b: THREE.Vector3): boolean => a.distanceTo(b) > FINE && Math.min(Math.abs(tear.at(a)), Math.abs(tear.at(b))) < NEAR;
  const parts: ModelPart[] = [];
  for (const p of input.parts) {
    const piece = trunk.get(p);
    if (!piece || !touched(piece, -NEAR)) {
      parts.push(p);
      continue;
    }
    const o = input.at[p.joint];
    const left = clip(refine(piece, nearLine, o), (q) => -tear.at(q));
    if (left) parts.push({ ...p, geometry: left.translate(-o[0], -o[1], -o[2]) });
  }

  return { parts, ribs: ribs(input, tear, cloth, middle), flesh: torn(input.at, tear, cloth, middle) };
}

/** The donor's ribs on that side, moved in behind the opening. */
function ribs(input: OpeningInput, tear: Tear, cloth: Cloth, middle: { angle: number; y: number }): ModelPart[] {
  const out: ModelPart[] = [];
  const o = input.at.chest;
  const q = new THREE.Vector3();
  for (const p of input.donor.parts) {
    if (p.joint !== 'chest' && p.joint !== 'spine') continue;
    const from = input.donor.at[p.joint];
    const origin: Vec3T = [from[0] + tear.def.ribs[0], from[1] + tear.def.ribs[1], from[2] + tear.def.ribs[2]];
    const whole = new Piece(p, origin);
    // Its belly arms grow from here too: none of them comes along.
    const limb = (v: number): boolean => [...weightsOf(p.geometry, v).keys()].some((j) => j >= JOINTS.length && input.donor.segmentOf(j) === null);
    const index = p.geometry.getIndex()!;
    const keep: number[] = [];
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (tri.some(limb) || !tri.some((v) => tear.at(whole.at(v, q)) > -UNDER - 0.04)) continue;
      keep.push(...tri);
    }
    if (keep.length === 0) continue;
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(p.geometry.attributes)) g.setAttribute(name, a);
    g.setIndex(keep);
    const fine = refine(new Piece({ ...p, geometry: g }, origin), (a, b) => a.distanceTo(b) > RIB, origin);
    const cut = clip(fine, (r) => tear.at(r) + UNDER);
    if (!cut) continue;
    const pos = cut.getAttribute('position');
    const si = cut.getAttribute('skinIndex');
    const sw = cut.getAttribute('skinWeight');
    for (let v = 0; v < pos.count; v++) {
      q.fromBufferAttribute(pos, v);
      const spot = cloth.near(Math.atan2(-q.x, -q.z), q.y, middle);
      const most = spot.radius + THREE.MathUtils.lerp(-0.014, PROUD, smooth(tear.at(q), 0.002, 0.04));
      const r = Math.hypot(q.x, q.z);
      if (r > most) pos.setXYZ(v, (q.x * most) / r, q.y, (q.z * most) / r);
      writeWeights(si, sw, v, trunkOnly(weightsOf(cut, v), input.donor.segmentOf));
    }
    cut.translate(-o[0], -o[1], -o[2]);
    out.push({ joint: 'chest', surface: p.surface, geometry: cut });
  }
  return out;
}

/** Raw torn flesh: a shape in body space, painted and skinned, as a piece of `bone`, which rests at `o`. */
export function fleshPart(bone: JointName, o: Vec3T, g: THREE.BufferGeometry, seed: number, weightAt: (v: number) => Weights): PartGeometry {
  paint(g, (q, out) => {
    const n = noise3(q.x * 95, q.y * 95, q.z * 95, seed + 41);
    out.copy(BLOOD.DEEP).lerp(BLOOD.MEAT, 0.6 + 0.6 * n).multiplyScalar(1.1 + 0.5 * n);
    // Streaks of fat and sinew in it, as in the ribs' own texture.
    out.lerp(SINEW, 0.55 * smooth(fbm3(q.x * 40, q.y * 95, q.z * 40, seed + 42, 3), 0.12, 0.5));
    return 0;
  });
  const count = g.getAttribute('position').count;
  const si = new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4);
  const sw = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
  for (let v = 0; v < count; v++) writeWeights(si, sw, v, weightAt(v));
  g.setAttribute('skinIndex', si);
  g.setAttribute('skinWeight', sw);
  return { bone, layer: 'wet', geometry: g.translate(-o[0], -o[1], -o[2]) };
}

/** The rim and the lining in one sheet, from under the cloth's edge to the bottom of the hole, and strips hanging from the rim. */
function torn(at: OpeningInput['at'], tear: Tear, cloth: Cloth, middle: { angle: number; y: number }): PartGeometry[] {
  const seed = tear.def.seed;
  /** Metres in from the line, and metres behind the cloth: under its edge, swelling out past it, then down into the hole. */
  const RIM: ReadonlyArray<readonly [number, number]> = [[-0.012, 0.006], [-0.004, 0.004], [0.001, -0.001], [0.005, -0.0035], [0.01, -0.001], [0.015, 0.007], [0.02, 0.018]];
  /** The lining, as a share of the way from the rim to the middle. */
  const LINING = [0.06, 0.14, 0.24, 0.36, 0.5, 0.64, 0.78, 0.9] as const;
  const last = RIM[RIM.length - 1]!;
  const pos: number[] = [];
  const weights: Weights[] = [];
  const index: number[] = [];
  const push = (angle: number, y: number, behind: number): void => {
    const s = cloth.near(angle, y, middle);
    const k = Math.max(0.02, s.radius - behind) / s.radius;
    pos.push(s.at.x * k, s.at.y, s.at.z * k);
    const deep = smooth(behind, 0.004, DEEP);
    const w: Weights = new Map();
    mixInto(w, s.weights, 1 - deep);
    mixInto(w, trunkOnly(s.weights), deep);
    weights.push(w);
  };
  /** The bottom is lumps of meat, the same from every way round. */
  const floor = (c: { angle: number; y: number }): number => fbm3(c.angle * ROUND * 52, c.y * 52, 3, seed + 22, 3) * 0.012;
  for (let i = 0; i < AROUND; i++) {
    const phi = (i / AROUND) * Math.PI * 2;
    for (const [inside, behind] of RIM) {
      const flat = tear.place(phi, inside);
      const lump = fbm3(flat.angle * ROUND * 85, flat.y * 85, 1, seed + 21, 3);
      const c = tear.place(phi, inside + lump * 0.004);
      push(c.angle, c.y, behind - (inside > -0.002 ? lump * 0.005 : 0));
    }
    for (const share of LINING) {
      const c = tear.within(phi, last[0], share);
      push(c.angle, c.y, THREE.MathUtils.lerp(last[1], DEEP, smooth(share, 0, 0.26)) + floor(c));
    }
  }
  const rows = RIM.length + LINING.length;
  const bottom = pos.length / 3;
  push(middle.angle, middle.y, DEEP + floor(middle));
  for (let i = 0; i < AROUND; i++) {
    const n = ((i + 1) % AROUND) * rows;
    for (let k = 0; k + 1 < rows; k++) {
      const a = i * rows + k;
      const b = n + k;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    index.push(i * rows + rows - 1, n + rows - 1, bottom);
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sheet.setIndex(index);
  sheet.computeVertexNormals();

  const finish = (g: THREE.BufferGeometry, weightAt: (v: number) => Weights): PartGeometry => fleshPart('chest', at.chest, g, seed, weightAt);
  const out = [finish(sheet, (v) => weights[v]!)];
  // Strips of tissue from the upper edge, down over the hole.
  for (let i = 0; i < 4; i++) {
    const phi = Math.PI * (0.32 + 0.15 * (i + 0.8 * noise3(i * 1.7, 0, 0, seed + 31)));
    const c = tear.place(phi, 0.008);
    const s = cloth.near(c.angle, c.y, middle);
    const long = 0.026 + 0.022 * noise3(i * 2.3, 4, 0, seed + 32);
    const strip = taperedCapsule({ y0: 0, y1: -long, r0: 0.0028, r1: 0.0012, sx: 1.8, sz: 0.8 }, 5, 4, 1);
    strip.rotateY(c.angle);
    const k = 1 - 0.005 / s.radius;
    strip.translate(s.at.x * k, s.at.y, s.at.z * k);
    out.push(finish(strip, () => s.weights));
  }
  return out;
}

// ---------------------------------------------------------------- its blood

/** The blood from the opening: the cloth soaked round it, most below, and runs on down to the skirt (design D6). */
export class OpeningBlood {
  private readonly tear: Tear;
  private readonly runs: Trickle[] = [];

  constructor(tear: Tear) {
    this.tear = tear;
    const { wide, high, seed } = tear.def;
    const rnd = (k: number): number => 0.5 + 0.5 * noise3(k * 3.71, 1.3, 0.7, seed + 3);
    const N = 7;
    for (let i = 0; i < N; i++) {
      const u = THREE.MathUtils.lerp(-0.85, 0.8, (i + 0.7 * (rnd(i) - 0.5)) / (N - 1)) * wide;
      const under = tear.def.y - tear.def.fall * u - high * Math.sqrt(Math.max(0, 1 - (u / wide) ** 2));
      this.runs.push({ round: u, top: under + 0.02, end: (i % 2 === 0 ? 0.66 : 0.92) + 0.16 * rnd(i + 40), width: 0.003 + 0.005 * rnd(i + 80), phase: i * 5.3 });
    }
  }

  /** How thick it lies on the cloth (0..1). */
  cover(p: THREE.Vector3): number {
    const [u, v] = this.tear.from(p);
    if (p.y > 1.48 || p.y < 0.55 || Math.abs(u) > 0.2) return 0;
    const seed = this.tear.def.seed;
    const reach = THREE.MathUtils.lerp(0.011, 0.05, smooth(-v, 0, this.tear.def.high));
    const grain = fbm3(u * 26, p.y * 5, 2, seed, 3) * 0.6 + fbm3(u * 70, p.y * 22, 5, seed, 2) * 0.3;
    let k = smooth(1 + this.tear.at(p) / reach + grain * 0.8, 0.02, 0.3);
    for (const r of this.runs) k = Math.max(k, 0.85 * runCover(r, u, p.y, seed));
    return k;
  }
}

/** The surfaces the opening bleeds on, painted over the body's own: `parts` are its pieces before they are torn. */
export function bleed(parts: readonly ModelPart[], surfaces: Readonly<Record<string, SurfaceDef>>, at: OpeningInput['at'], def: OpeningDef): Record<string, SurfaceDef> {
  const pieces = new Map<string, Piece[]>();
  for (const p of parts) {
    if (!TRUNK.has(p.joint) || /skin|hair|scalp/i.test(p.surface)) continue;
    const list = pieces.get(p.surface);
    if (list) list.push(new Piece(p, at[p.joint]));
    else pieces.set(p.surface, [new Piece(p, at[p.joint])]);
  }
  const blood = new OpeningBlood(new Tear(def));
  return stainSurfaces(pieces, surfaces, () => blood);
}
