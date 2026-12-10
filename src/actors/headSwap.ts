import * as THREE from 'three';
import type { PartGeometry } from './bodyGeometry.ts';
import type { SurfaceDef } from './bodyMaterial.ts';
import type { ModelPart } from './bodyModel.ts';
import { fleshPart, raggedLine, refine, trunkOnly, type RaggedDef } from './chestOpening.ts';
import { clip, mixInto, Piece, weightsOf, writeWeights, type Weights } from './graftSeam.ts';
import { fbm3, noise3 } from './noise3.ts';
import { JOINT_INDEX, JOINTS, type CapsuleDef, type JointName, type Vec3T } from './skeleton.ts';
import { runCover, stainSurfaces, type BloodCover, type Trickle } from './stabWounds.ts';
import { surfaceNets } from './surfaceNets.ts';

/**
 * Another body's head on a clothed one, under her own hair (openspec ep04-priya-head, design D2 to D5). The donor's neck, skull
 * and jaw are moved as one onto her shoulders, with the hump they hang from, which breaks out through a torn patch in the back
 * of her shirt. One mass of flesh closes everything between: it fills the collar, climbs the neck into the skull and swells up
 * under the hump. Her scalp is fitted to the skull and her hair moves with it. Everything is in body space at the reference
 * height: feet on y 0, facing -Z, her left at -X.
 */

export interface HeadDef {
  /** Her surfaces that stay at the taken joints: the collar of her shirt, her hair and her scalp. */
  keep: readonly string[];
  /** How far the donor's neck, skull, jaw and hump are moved, as one (m). */
  shift: Vec3T;
  /** The hump is used on her left of `right` (m, x), and what stands over `over` (m, y) is pressed down to `press` of its height, so it stays under the outline of her head. */
  hump: { right: number; over: number; press: number };
  /**
   * The patch torn out of the back of her shirt, seen from a point inside her upper trunk: the way to its middle (degrees round
   * from her front toward her left, and up), half its width and height (m), how far it leans, clockwise from behind (degrees),
   * how far the edge strays (m), seeded.
   */
  tear: RaggedDef & { turn: number; up: number; lean: number };
  /** Her scalp and hair: their size beside her own, how far they move after their middle is put on the skull's (m), and their tip forward (degrees). */
  hair: { size: number; move: Vec3T; tip: number };
}

export interface HeadInput {
  /** Every piece of the base, with those of the taken joints. */
  parts: readonly ModelPart[];
  /** The base's rest places in body space. */
  at: Readonly<Record<JointName, Vec3T>>;
  taken: ReadonlySet<JointName>;
  /** Its pieces at the taken joints follow shared joints alone; its chest may follow anything. */
  donor: {
    parts: readonly ModelPart[];
    at: Readonly<Record<JointName, Vec3T>>;
    capsules?: Partial<Record<JointName, CapsuleDef>>;
  };
}

export interface HeadSwap {
  /** The base's pieces that are left, cut where they are torn, and her hair. */
  parts: ModelPart[];
  /** The donor's neck, skull, jaw and hump, on its own surface keys. */
  grafts: ModelPart[];
  flesh: PartGeometry[];
  /** Where the taken joints are now, in body space. */
  at: Partial<Record<JointName, Vec3T>>;
  capsules: Partial<Record<JointName, CapsuleDef>>;
  /** More hit shapes on the chest: the hump's own, and one across her shoulders. */
  extra: CapsuleDef[];
}

const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const D2R = Math.PI / 180;
const V = (a: Vec3T): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);

/** The point inside her upper trunk the cloth of her back and collar is seen from. */
const INSIDE: Vec3T = [-0.015, 1.43, 0];
/** The radius the tear is measured at round it (m). */
const ROUND = 0.12;
/** Cloth this near the torn line is split to triangles this small before it is cut (m). */
const NEAR = 0.012;
const FINE = 0.009;
/** The flesh is grown on cells this size (m). */
const CELL = 0.0095;
/** Her shoulders as a hit shape: how far out its ends are, and how thick it is (m). */
const SHOULDERS = 0.1;
const SHOULDER_THICK = 0.07;
/** And nowhere lower than this (m). */
const LOWEST = 1.3;
/** The least cloth over the hump and the flesh under it (m). */
const UNDER = 0.012;
/** The hump stands this far out of the cloth, rising to it over this much of the hole from its edge (m). */
const RISE = 0.17;
const SWELL = 0.095;
/** The skin of her neckline ends this high, give or take its rags (m). */
const NECKLINE = 1.492;
/** The scalp lies this far over the skull, and the flesh under it this far over it (m). */
const SCALP = 0.005;
const UNDERLAY = 0.003;
/** The skull may lift her scalp this far from its own shape (m). */
const CREST = 0.001;
/** And where the skull is smaller than hers, the hair sinks no farther than this, so it keeps its fullness (m). */
const SINK = 0.012;
/** The rim of the tear is this many strips round. */
export const TEAR_AROUND = 112;
/** And its line is worked out at this many places round. */
const LINE = 1440;

/** Where the shirt is torn out over the hump. */
export class BackTear {
  readonly def: HeadDef['tear'];
  private readonly from = V(INSIDE);
  private readonly out: THREE.Vector3;
  private readonly across: THREE.Vector3;
  private readonly up: THREE.Vector3;
  /** The line's share of its mean radius, all the way round: it is asked for thousands of times. */
  private readonly line: Float32Array;

  constructor(def: HeadDef['tear']) {
    this.def = def;
    this.line = Float32Array.from({ length: LINE + 1 }, (_, k) => raggedLine(def, (k / LINE) * Math.PI * 2));
    const [a, u] = [def.turn * D2R, def.up * D2R];
    this.out = new THREE.Vector3(-Math.sin(a) * Math.cos(u), Math.sin(u), -Math.cos(a) * Math.cos(u));
    this.up = new THREE.Vector3(0, 1, 0).addScaledVector(this.out, -this.out.y).normalize().applyAxisAngle(this.out, -def.lean * D2R);
    this.across = this.up.clone().cross(this.out);
  }

  /** Metres inside the torn line (negative outside it), measured along the cloth. */
  at(p: THREE.Vector3): number {
    const d = p.clone().sub(this.from).normalize();
    const c = THREE.MathUtils.clamp(d.dot(this.out), -1, 1);
    const k = (Math.acos(c) / Math.max(1e-6, Math.sqrt(1 - c * c))) * ROUND;
    const [u, v] = [d.dot(this.across) * k, d.dot(this.up) * k];
    const phi = Math.atan2(v / this.def.high, u / this.def.wide);
    return (this.lineAt(phi) - Math.hypot(u / this.def.wide, v / this.def.high)) * this.reach(phi);
  }

  /** The way from inside her to the place `inside` metres in from the line at `phi` round it. */
  way(phi: number, inside: number): THREE.Vector3 {
    const r = Math.max(0, this.lineAt(phi) - inside / this.reach(phi));
    const [u, v] = [(r * Math.cos(phi) * this.def.wide) / ROUND, (r * Math.sin(phi) * this.def.high) / ROUND];
    const angle = Math.hypot(u, v);
    const s = angle < 1e-6 ? 1 : Math.sin(angle) / angle;
    return new THREE.Vector3().addScaledVector(this.out, Math.cos(angle)).addScaledVector(this.across, u * s).addScaledVector(this.up, v * s);
  }

  private lineAt(phi: number): number {
    const t = (phi / (Math.PI * 2) - Math.floor(phi / (Math.PI * 2))) * LINE;
    const k = Math.min(LINE - 1, Math.floor(t));
    return lerp(this.line[k]!, this.line[k + 1]!, t - k);
  }

  private reach(phi: number): number {
    return Math.hypot(this.def.wide * Math.cos(phi), this.def.high * Math.sin(phi));
  }
}

type Tri = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];

function trianglesOf(p: Piece): Tri[] {
  const index = p.geometry.getIndex()!;
  const at = Array.from({ length: p.count }, (_, v) => p.at(v));
  return Array.from({ length: index.count / 3 }, (_, t) => [at[index.getX(t * 3)]!, at[index.getX(t * 3 + 1)]!, at[index.getX(t * 3 + 2)]!] as const);
}

/**
 * How far a surface is from a point, every way but the one straight behind `axis`: a flat map of directions, so one look-up
 * stands in for a ray through thousands of triangles.
 */
class RadialMap {
  static readonly N = 104;
  /** Radians from the axis to the map's edge. */
  static readonly SPAN = 2.4;
  readonly from: THREE.Vector3;
  /** The farthest surface that way (m); 0 where there is none until `spread`. */
  readonly radius = new Float32Array(RadialMap.N * RadialMap.N);
  private readonly axis: THREE.Vector3;
  private readonly e1: THREE.Vector3;
  private readonly e2: THREE.Vector3;
  private readonly d = new THREE.Vector3();

  constructor(from: THREE.Vector3, axis: THREE.Vector3) {
    this.from = from.clone();
    this.axis = axis.clone().normalize();
    this.e2 = new THREE.Vector3(0, Math.abs(this.axis.y) > 0.9 ? 0 : 1, Math.abs(this.axis.y) > 0.9 ? 1 : 0);
    this.e2.addScaledVector(this.axis, -this.e2.dot(this.axis)).normalize();
    this.e1 = this.e2.clone().cross(this.axis);
  }

  /** The map place of the way (x, y, z), not necessarily normalised. */
  private place(x: number, y: number, z: number): readonly [number, number] {
    const l = Math.hypot(x, y, z) || 1;
    const c = THREE.MathUtils.clamp((x * this.axis.x + y * this.axis.y + z * this.axis.z) / l, -1, 1);
    const a = Math.acos(c);
    const k = ((a / Math.max(1e-6, Math.sqrt(1 - c * c)) / l / RadialMap.SPAN) * (RadialMap.N - 1)) / 2;
    const m = (RadialMap.N - 1) / 2;
    return [m + (x * this.e1.x + y * this.e1.y + z * this.e1.z) * k, m + (x * this.e2.x + y * this.e2.y + z * this.e2.z) * k];
  }

  /** The way a map place stands for. */
  way(i: number, j: number, out = new THREE.Vector3()): THREE.Vector3 {
    const m = (RadialMap.N - 1) / 2;
    const u = ((i - m) / m) * RadialMap.SPAN;
    const v = ((j - m) / m) * RadialMap.SPAN;
    const a = Math.hypot(u, v);
    const s = a < 1e-6 ? 1 : Math.sin(a) / a;
    return out.set(0, 0, 0).addScaledVector(this.axis, Math.cos(a)).addScaledVector(this.e1, u * s).addScaledVector(this.e2, v * s);
  }

  add(tris: Iterable<Tri>): this {
    const N = RadialMap.N;
    const v3 = (): THREE.Vector3 => new THREE.Vector3();
    const [a, b, c, n, e, f, g, pa, pb, pc] = [v3(), v3(), v3(), v3(), v3(), v3(), v3(), v3(), v3(), v3()];
    for (const t of tris) {
      a.subVectors(t[0], this.from);
      b.subVectors(t[1], this.from);
      c.subVectors(t[2], this.from);
      const [ai, aj] = this.place(a.x, a.y, a.z);
      const [bi, bj] = this.place(b.x, b.y, b.z);
      const [ci, cj] = this.place(c.x, c.y, c.z);
      const i0 = Math.max(0, Math.floor(Math.min(ai, bi, ci)));
      const i1 = Math.min(N - 1, Math.ceil(Math.max(ai, bi, ci)));
      const j0 = Math.max(0, Math.floor(Math.min(aj, bj, cj)));
      const j1 = Math.min(N - 1, Math.ceil(Math.max(aj, bj, cj)));
      // A triangle behind the point wraps round the whole map.
      if (i1 - i0 > N / 3 || j1 - j0 > N / 3) continue;
      n.crossVectors(e.subVectors(b, a), f.subVectors(c, a));
      const plane = n.dot(a);
      // The way goes through the triangle when it is on the same side of the planes through the point and each edge.
      const s = Math.sign(plane) || 1;
      pa.crossVectors(b, c);
      pb.crossVectors(c, a);
      pc.crossVectors(a, b);
      const slack = -0.03 * Math.abs(plane);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          this.way(i, j, g);
          const down = n.dot(g);
          if (Math.abs(down) < 1e-9) continue;
          const r = plane / down;
          if (r <= 0 || r > 1) continue;
          if (pa.dot(g) * r * s < slack || pb.dot(g) * r * s < slack || pc.dot(g) * r * s < slack) continue;
          if (r > this.radius[j * N + i]!) this.radius[j * N + i] = r;
        }
      }
    }
    return this;
  }

  /** Give every empty place the radius of the nearest filled one. */
  spread(): void {
    const own = this.nearest((n) => this.radius[n]! > 0);
    const r = this.radius.slice();
    for (let n = 0; n < r.length; n++) if (r[n] === 0) this.radius[n] = own[n]! < 0 ? 0 : r[own[n]!]!;
  }

  /** How far (m at `ROUND`) each place is inside the gaps that `open` says count: positive in a gap, negative on the surface. */
  gaps(open: (way: THREE.Vector3) => boolean): Float32Array {
    const N = RadialMap.N;
    const gap = Uint8Array.from(this.radius, (r, n) => (r === 0 && open(this.way(n % N, Math.floor(n / N), this.d)) ? 1 : 0));
    const step = ((2 * RadialMap.SPAN) / (N - 1)) * ROUND;
    const toCloth = this.nearest((n) => gap[n] === 0);
    const toGap = this.nearest((n) => gap[n] === 1);
    const away = (n: number, m: number): number => (m < 0 ? N : Math.hypot((n % N) - (m % N), Math.floor(n / N) - Math.floor(m / N))) * step;
    return Float32Array.from(gap, (g, n) => (g === 1 ? away(n, toCloth[n]!) : -away(n, toGap[n]!)));
  }

  /** The nearest place where `is` holds, for every place; -1 where there is none. */
  private nearest(is: (n: number) => boolean): Int32Array {
    const N = RadialMap.N;
    const near = Int32Array.from({ length: N * N }, (_, n) => (is(n) ? n : -1));
    const pass = (from: number, to: number, by: number): void => {
      for (let n = from; n !== to; n += by) {
        const i = n % N;
        const j = (n - i) / N;
        let best = near[n]!;
        if (best === n) continue;
        let least = best < 0 ? Infinity : ((best % N) - i) ** 2 + (Math.floor(best / N) - j) ** 2;
        for (let k = 0; k < 4; k++) {
          const a = i + (k === 1 ? 0 : k === 3 ? by : -by);
          const b = k === 0 ? j : j - by;
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          const m = near[b * N + a]!;
          if (m < 0) continue;
          const d = ((m % N) - i) ** 2 + (Math.floor(m / N) - j) ** 2;
          if (d < least) [least, best] = [d, m];
        }
        near[n] = best;
      }
    };
    pass(0, N * N, 1);
    pass(N * N - 1, -1, -1);
    pass(0, N * N, 1);
    return near;
  }

  /** Even out a map's values `times` times. */
  blur(values: Float32Array, times: number): Float32Array {
    const N = RadialMap.N;
    let from = values;
    for (let t = 0; t < times; t++) {
      const to = from.slice();
      for (let j = 1; j + 1 < N; j++) {
        for (let i = 1; i + 1 < N; i++) {
          const n = j * N + i;
          to[n] = (from[n]! * 4 + (from[n - 1]! + from[n + 1]! + from[n - N]! + from[n + N]!) * 2 + from[n - N - 1]! + from[n - N + 1]! + from[n + N - 1]! + from[n + N + 1]!) / 16;
        }
      }
      from = to;
    }
    return from;
  }

  /** A map's value the way from the point to (x, y, z). */
  look(values: Float32Array, x: number, y: number, z: number): number {
    const N = RadialMap.N;
    const [u, v] = this.place(x - this.from.x, y - this.from.y, z - this.from.z);
    const i = THREE.MathUtils.clamp(Math.floor(u), 0, N - 2);
    const j = THREE.MathUtils.clamp(Math.floor(v), 0, N - 2);
    const [s, t] = [THREE.MathUtils.clamp(u - i, 0, 1), THREE.MathUtils.clamp(v - j, 0, 1)];
    const n = j * N + i;
    return lerp(lerp(values[n]!, values[n + 1]!, s), lerp(values[n + N]!, values[n + N + 1]!, s), t);
  }
}

/** Two solids joined with a fillet `k` wide. */
function join(a: number, b: number, k: number): number {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/** Metres outside a rod from `a` to `b` whose radius goes from `ra` to `rb`. */
function rod(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number): number {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const t = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t, p.z - a.z - dz * t) - lerp(ra, rb, t);
}

const SKIN = /skin/i;
const SHIRT = /shirt/i;
const SCALP_NAME = /scalp/i;
const HAIR_NAME = /hair/i;

export function swapHead(input: HeadInput, def: HeadDef): HeadSwap {
  for (const name of def.keep) {
    if (!input.parts.some((p) => input.taken.has(p.joint) && p.surface === name)) throw new Error(`body graft: the base has no "${name}" at the joints taken with its head`);
  }
  const { at, donor } = input;
  const shift = V(def.shift);
  const moved = (j: JointName): Vec3T => [donor.at[j][0] + shift.x, donor.at[j][1] + shift.y, donor.at[j][2] + shift.z];
  const tear = new BackTear(def.tear);
  const seed = def.tear.seed;
  const kept = input.parts.filter((p) => !input.taken.has(p.joint) || def.keep.includes(p.surface));
  const isHair = (p: ModelPart): boolean => input.taken.has(p.joint) && (HAIR_NAME.test(p.surface) || SCALP_NAME.test(p.surface));
  const body = kept.filter((p) => !isHair(p));

  // --- her shirt and the skin of her neckline, seen from inside her
  const upper: ReadonlySet<JointName> = new Set(['spine', 'chest', 'neck', 'shoulder_L', 'shoulder_R', 'upperArm_L', 'upperArm_R']);
  const around = body.filter((p) => upper.has(p.joint)).map((p) => new Piece(p, at[p.joint]));
  const neckline = (p: THREE.Vector3): number => necklineAt(p, seed);
  const inside = V(INSIDE);
  const out = tear.way(0, 0).add(tear.way(Math.PI, 0)).normalize();
  const cloth = new RadialMap(inside, out);
  const whole = around.filter((p) => !SKIN.test(p.part.surface)).flatMap(trianglesOf).filter((t) => Math.max(t[0].y, t[1].y, t[2].y) > LOWEST - 0.05);
  cloth.add(whole);
  for (const p of around) {
    const left = SKIN.test(p.part.surface) && p.part.joint === 'chest' ? clip(p, neckline) : null;
    if (left) cloth.add(trianglesOf(new Piece({ ...p.part, geometry: left }, [0, 0, 0])));
  }
  // What is open: the torn patch, and the neck of the shirt. Her waist, her sleeves and the older hole in her chest are not.
  const N = RadialMap.N;
  const q = new THREE.Vector3();
  const before = cloth.radius.slice();
  for (let n = 0; n < before.length; n++) if (before[n]! > 0 && tear.at(cloth.way(n % N, Math.floor(n / N), q).add(inside)) > 0) cloth.radius[n] = 0;
  const hole = cloth.gaps((w) => w.y > Math.cos(52 * D2R) || tear.at(q.copy(w).add(inside)) > 0);
  cloth.spread();
  // Inside the patch, the cloth that was there.
  for (let n = 0; n < before.length; n++) if (before[n]! > 0) cloth.radius[n] = before[n]!;
  const clothAt = (p: THREE.Vector3): number => cloth.look(cloth.radius, p.x, p.y, p.z);
  const holeAt = (p: THREE.Vector3): number => cloth.look(hole, p.x, p.y, p.z);
  /** The least cloth or skin over the flesh. The hollow of her throat slopes along the way out, so there it takes more to stay under it. */
  const under = (p: THREE.Vector3): number => UNDER + 0.026 * smooth(p.y - inside.y, 0.02, 0.045) * smooth(-p.z, 0.01, 0.04);
  /** How far out the hump and the flesh under it may stand: under the cloth that is left, and swelling out of the hole from its edge. */
  const most = (p: THREE.Vector3): number => {
    const h = holeAt(p);
    const k = THREE.MathUtils.clamp((h - 0.006) / SWELL, 0, 1);
    // Up by her neck nothing holds it down: it goes over into the donor's neck.
    const up = (p.y - inside.y) / Math.max(1e-6, p.distanceTo(inside));
    return clothAt(p) - under(p) + lerp(RISE * 0.45, RISE, smooth(up, -0.45, 0.35)) * (1 - (1 - k) ** 2) + 0.4 * smooth(up, 0.2, 0.75) * smooth(h, 0.004, 0.05);
  };

  /** Out past the edge on her shoulder the flesh dives, for the cloth bends there and its straight edges would come through. */
  const dive = (p: THREE.Vector3): number => 0.03 * smooth(-holeAt(p), -0.004, 0.016) * smooth(-p.x, 0.05, 0.085);

  // --- the donor's pieces, moved
  /** Press the hump down, and the back of the neck that runs into it; toward her skull they keep their height. */
  const press = (piece: Piece): void => {
    const p = new THREE.Vector3();
    for (let v = 0; v < piece.count; v++) {
      if (piece.at(v, p).y <= def.hump.over) continue;
      p.y = def.hump.over + (p.y - def.hump.over) * lerp(1, def.hump.press, smooth(p.z, -0.02, 0.09));
      piece.put(v, p);
    }
  };
  const grafts: ModelPart[] = [];
  const headAt = moved('head');
  const jawAt = moved('jaw');
  const placeOf: Partial<Record<JointName, Vec3T>> = { neck: at.neck, head: headAt, jaw: jawAt };
  for (const p of donor.parts) {
    if (!input.taken.has(p.joint)) continue;
    const [o, m] = [placeOf[p.joint]!, moved(p.joint)];
    const g = copyOf(p.geometry);
    g.translate(m[0] - o[0], m[1] - o[1], m[2] - o[2]);
    grafts.push({ joint: p.joint, surface: p.surface, geometry: g });
  }
  const rawHump = donor.parts.filter((p) => p.joint === 'chest').map((p0) => {
    const origin = moved('chest');
    const p = { ...p0, geometry: copyOf(p0.geometry) };
    const piece = new Piece(p, origin);
    press(piece);
    const index = p.geometry.getIndex()!;
    const keep: number[] = [];
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (tri.some((v) => piece.at(v, q).x < def.hump.right) && tri.every((v) => piece.at(v, q).z > -0.02) && tri.some((v) => holeAt(piece.at(v, q)) > -0.05)) keep.push(...tri);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(p.geometry.attributes)) g.setAttribute(name, a);
    g.setIndex(keep);
    return refine(new Piece({ ...p, geometry: g }, origin), (a, b) => a.distanceTo(b) > 0.02, origin);
  });

  // --- the flesh: what fills her shirt up to the neckline and the tear, the neck, and the mound under the hump
  const skull = new THREE.Box3();
  for (const p of grafts) if (p.joint === 'head') skull.union(new THREE.Box3().setFromBufferAttribute(p.geometry.getAttribute('position') as THREE.BufferAttribute));
  skull.translate(V(headAt));
  const skullMiddle = skull.getCenter(new THREE.Vector3()).setY(lerp(skull.min.y, skull.max.y, 0.6));
  const humpTris = rawHump.flatMap(trianglesOf).filter((t) => t.every((p) => p.x < def.hump.right + 0.01));
  const heart = humpTris.reduce((s, t) => s.add(t[0]), new THREE.Vector3()).divideScalar(humpTris.length).lerp(inside, 0.45);
  const mound = new RadialMap(heart, out).add(humpTris);
  mound.spread();
  const moundRadius = mound.blur(mound.radius, 2);
  const neckBase = new THREE.Vector3(0, 1.48, -0.012);
  const neckBend = new THREE.Vector3(0, lerp(1.48, headAt[1], 0.55), lerp(-0.012, headAt[2], 0.38));
  const neckTop = new THREE.Vector3(0, headAt[1] + 0.012, headAt[2] - 0.01);
  // Between the back of the skull and the hump the donor's neck is an empty arch.
  const nape = new THREE.Vector3(0, headAt[1] + 0.012, headAt[2] + 0.02);
  const withers = new THREE.Vector3(-0.025, def.hump.over + 0.015, 0.06);
  const field = (x: number, y: number, z: number): number => {
    q.set(x, y, z);
    const r = Math.hypot(x - inside.x, y - inside.y, z - inside.z);
    const open = holeAt(q);
    const limit = most(q) - dive(q);
    const trunk = Math.max(r - clothAt(q) + under(q), y - (1.5 + (z + 0.05) * 0.25), -(open + 0.035));
    let d = join(trunk, rod(q, neckBase, neckBend, 0.06, 0.05), 0.03);
    d = join(d, rod(q, neckBend, neckTop, 0.05, 0.04), 0.03);
    d = join(d, rod(q, nape, withers, 0.032, 0.05), 0.03);
    const m = Math.hypot(x - heart.x, y - heart.y, z - heart.z);
    d = join(d, Math.max(0.8 * (m - mound.look(moundRadius, x, y, z) + 0.009), x - def.hump.right), 0.03);
    return Math.max(d, 0.6 * (r - limit + (open > 0 ? 0.006 * smooth(open, 0, 0.02) : 0)));
  };
  const box = new THREE.Box3().setFromPoints([...humpTris.flat(), neckTop, new THREE.Vector3(0.11, 1.36, 0.09), new THREE.Vector3(-0.15, 1.36, -0.12)]).expandByScalar(0.06);
  box.min.y = Math.max(box.min.y, LOWEST);
  const mass = surfaceNets(field, box, CELL);
  buried(mass, (p) => p.y < box.min.y + 0.03 || (holeAt(p) < -0.02 && p.y < 1.5));
  const bloody = (p: THREE.Vector3): number => 1 - smooth(holeAt(p), -0.005, 0.035);
  // Even where it lies close under the cloth, so no lump comes through it.
  lumpy(mass, seed, (p) => smooth(holeAt(p), 0, 0.025));

  const up = V(headAt).sub(V(at.neck));
  const alongNeck = (p: THREE.Vector3): Weights => {
    const t = q.copy(p).sub(V(at.neck)).dot(up) / up.lengthSq();
    // The mound behind stays with her back while the neck bends out of it.
    const back = smooth(p.z, 0, 0.07);
    const neck = smooth(t, -0.5, 0.5) * (1 - back);
    const head = smooth(t, 0.55, 1.05) * (1 - back);
    return new Map([[JOINT_INDEX.chest, 1 - neck], [JOINT_INDEX.neck, neck - Math.min(neck, head)], [JOINT_INDEX.head, Math.min(neck, head)]].filter((w) => w[1]! > 1e-3) as Array<[number, number]>);
  };
  grafts.push({ joint: 'chest', surface: donor.parts[0]!.surface, geometry: inMeat(mass, at.chest, seed, alongNeck, bloody) });
  const flesh: PartGeometry[] = [];

  // The cords of the donor's throat ran from its jaw to a chest she does not have: they end in the flesh of her neck.
  for (const g of grafts) {
    if (g.joint !== 'jaw') continue;
    const pos = g.geometry.getAttribute('position');
    const [si, sw] = [g.geometry.getAttribute('skinIndex'), g.geometry.getAttribute('skinWeight')];
    for (let v = 0; v < pos.count; v++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, v).add(V(jawAt));
      const k = p.z < -0.152 ? 0 : 1 - smooth(p.y, 1.485, 1.555);
      if (k <= 0) continue;
      const down = p.clone();
      const root = new THREE.Vector3(p.x * 0.8, 1.515, -0.03);
      for (let n = 0; n < 30 && field(down.x, down.y, down.z) > -0.004; n++) down.lerp(root, 0.08);
      p.lerp(down, k);
      const w: Weights = new Map();
      mixInto(w, weightsOf(g.geometry, v), 1 - k);
      mixInto(w, alongNeck(p), k);
      writeWeights(si, sw, v, w);
      p.sub(V(jawAt));
      pos.setXYZ(v, p.x, p.y, p.z);
    }
    g.geometry.computeVertexNormals();
  }

  // The donor's neck hung from its own chest: the ends that reach below hers go down into the flesh.
  for (const g of grafts) {
    if (g.joint !== 'neck') continue;
    const pos = g.geometry.getAttribute('position');
    press(new Piece(g, at.neck));
    const root = new THREE.Vector3(0, 1.5, -0.01);
    for (let v = 0; v < pos.count; v++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, v).add(V(at.neck));
      const k = 1 - smooth(p.y, 1.5, 1.55);
      if (k <= 0) continue;
      const down = p.clone();
      for (let n = 0; n < 20 && field(down.x, down.y, down.z) > -0.004; n++) down.lerp(root, 0.08);
      p.lerp(down, k).sub(V(at.neck));
      pos.setXYZ(v, p.x, p.y, p.z);
    }
    g.geometry.computeVertexNormals();
    // It bends as the flesh it lies on does.
    const places = positionsOf(g.geometry);
    reweigh(g.geometry, (v) => alongNeck(places[v]!.add(V(at.neck))));
  }

  // --- the hump, drawn in under the cloth and down into the flesh at its cut side
  const humpPoints: THREE.Vector3[] = [];
  for (const piece of rawHump) {
    const cut = clip(piece, (p) => def.hump.right - p.x);
    if (!cut) continue;
    const pos = cut.getAttribute('position');
    const p = new THREE.Vector3();
    const down = new THREE.Vector3();
    for (let v = 0; v < pos.count; v++) {
      p.fromBufferAttribute(pos, v);
      const edge = 1 - smooth(def.hump.right - p.x, 0, 0.035);
      if (edge > 0) {
        down.copy(p);
        for (let k = 0; k < 14 && field(down.x, down.y, down.z) > -0.006; k++) down.lerp(heart, 0.07);
        p.lerp(down, edge);
      }
      const r = p.distanceTo(inside);
      const limit = most(p) - dive(p);
      if (r > limit) p.sub(inside).multiplyScalar(limit / r).add(inside);
      pos.setXYZ(v, p.x, p.y, p.z);
    }
    // What lies wholly under the cloth is not needed.
    const index = cut.getIndex()!;
    const left: number[] = [];
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (tri.some((v) => holeAt(p.fromBufferAttribute(pos, v)) > -0.012)) left.push(...tri);
    }
    if (left.length === 0) continue;
    cut.setIndex(left);
    cut.computeVertexNormals();
    for (const v of new Set(left)) humpPoints.push(new THREE.Vector3().fromBufferAttribute(pos, v));
    const places = positionsOf(cut);
    reweigh(cut, (v) => alongNeck(places[v]!));
    cut.translate(-at.chest[0], -at.chest[1], -at.chest[2]);
    grafts.push({ joint: 'chest', surface: piece.part.surface, geometry: cut });
  }

  // --- tear the cloth, cut the neckline
  const nearLine = (a: THREE.Vector3, b: THREE.Vector3): boolean => a.distanceTo(b) > FINE && Math.min(Math.abs(tear.at(a)), Math.abs(tear.at(b))) < NEAR;
  const nearNeckline = (a: THREE.Vector3, b: THREE.Vector3): boolean => a.distanceTo(b) > FINE && Math.min(neckline(a), neckline(b)) < SKIN_SOAK;
  const parts: ModelPart[] = [];
  for (const p of body) {
    const o = at[p.joint];
    const piece = upper.has(p.joint) && !/Arm/.test(p.joint) ? new Piece(p, o) : null;
    if (!piece) {
      parts.push(p);
      continue;
    }
    const skin = SKIN.test(p.surface);
    const points = Array.from({ length: piece.count }, (_, v) => piece.at(v));
    const keep = skin ? neckline : (r: THREE.Vector3): number => -tear.at(r);
    if (points.every((r) => keep(r) > (skin ? 0 : NEAR))) {
      parts.push(p);
      continue;
    }
    const left = clip(refine(piece, skin ? nearNeckline : nearLine, o), keep);
    if (!left) continue;
    if (skin) soakSkin(left, seed);
    parts.push({ ...p, geometry: left.translate(-o[0], -o[1], -o[2]) });
  }

  flesh.push(rim(around.filter((p) => !SKIN.test(p.part.surface)), tear, cloth, at.chest));
  const hair = fitHair(kept.filter(isHair), input.at.head, grafts.filter((p) => p.joint === 'head'), headAt, skullMiddle, def);
  // The neck runs up the back of the skull: under her scalp, not through it. The donor's skull bends with its neck at the back.
  for (const g of grafts) {
    if (g.joint !== 'neck' && g.joint !== 'head') continue;
    const o = V(placeOf[g.joint]!);
    const pos = g.geometry.getAttribute('position');
    const [si, sw] = [g.geometry.getAttribute('skinIndex'), g.geometry.getAttribute('skinWeight')];
    for (let v = 0; v < pos.count; v++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, v).add(o);
      if (g.joint === 'neck') hair.under(p);
      // What lies under her hair turns with it.
      const k = smooth(p.y, skullMiddle.y - 0.05, skullMiddle.y - 0.01);
      const w: Weights = new Map([[JOINT_INDEX.head, k]]);
      mixInto(w, weightsOf(g.geometry, v), 1 - k);
      writeWeights(si, sw, v, w);
      p.sub(o);
      pos.setXYZ(v, p.x, p.y, p.z);
    }
    if (g.joint === 'neck') g.geometry.computeVertexNormals();
  }
  parts.push(...hair.parts);
  flesh.push(...hair.flesh);

  const capsules: Partial<Record<JointName, CapsuleDef>> = {};
  const drawnHead = new THREE.Box3();
  for (const p of [...hair.parts.filter((q) => !HAIR_NAME.test(q.surface)), ...grafts]) {
    const o = p.joint === 'head' ? headAt : p.joint === 'jaw' ? jawAt : null;
    if (o) for (const v of positionsOf(p.geometry)) drawnHead.expandByPoint(v.add(V(o)));
  }
  for (const j of input.taken) {
    const c = donor.capsules?.[j];
    const o = placeOf[j];
    if (!c || !o) continue;
    const d = V(moved(j)).sub(V(o));
    capsules[j] = { a: [c.a[0] + d.x, c.a[1] + d.y, c.a[2] + d.z], b: [c.b[0] + d.x, c.b[1] + d.y, c.b[2] + d.z], r: c.r };
  }
  // Its head shape, as thick as it was, runs from the muzzle and jaw up to the back of the skull, over all that is drawn.
  const r = capsules.head?.r ?? 0.09;
  const [lo, hi] = [drawnHead.min.clone().addScalar(r), drawnHead.max.clone().subScalar(r)];
  const middleX = (drawnHead.min.x + drawnHead.max.x) / 2;
  capsules.head = { a: lo.setX(middleX).sub(V(headAt)).toArray(), b: hi.setX(middleX).sub(V(headAt)).toArray(), r };
  // The shape of her chest reaches well over her shoulders, where a bent neck now is: it stops under the collar, and one across
  // her shoulders has the rest of the shirt.
  const own = JOINTS[JOINT_INDEX.chest]!.capsule!;
  const collar = NECKLINE - at.chest[1];
  capsules.chest = { a: own.a, b: [own.b[0], collar - own.r, own.b[2]], r: own.r };
  const across: CapsuleDef = { a: [-SHOULDERS, collar - SHOULDER_THICK, -at.chest[2]], b: [SHOULDERS, collar - SHOULDER_THICK, -at.chest[2]], r: SHOULDER_THICK };
  // The creature's own neck shape is as thick as its whole withers, and would take shots at the hump as hits on her head: hers
  // is as thick as her neck is drawn.
  const [low, high] = [V(at.neck), V(headAt)];
  const round = grafts.flatMap((g) => (g.joint === 'chest' || g.joint === 'neck' ? positionsOf(g.geometry).map((p) => p.add(V(at[g.joint]))) : []));
  capsules.neck = { a: [0, 0, 0], b: high.clone().sub(low).toArray(), r: thick(round, low, high) };
  return { parts, grafts, flesh, at: { head: headAt, jaw: jawAt }, capsules, extra: [capsuleRound(humpPoints, at.chest), across] };
}

// ---------------------------------------------------------------- the blood

/** Metres under the line her neckline's skin ends on. Its rags are set by the way round her neck alone, so it never doubles back and cuts a slit under itself. */
function necklineAt(p: THREE.Vector3, seed: number): number {
  const r = Math.hypot(p.x, p.z) / 4.5 || 1;
  return NECKLINE + 0.011 * fbm3(p.x / r, 1.5, p.z / r, seed + 61, 3) - p.y;
}

/** Blood lies this far down the skin under the neckline (m). */
const SKIN_SOAK = 0.07;
/** What it leaves of the colour under it (linear): on skin and on hair. */
const ON_SKIN = new THREE.Color(0.2, 0.018, 0.024);
const ON_HAIR = new THREE.Color(0.2, 0.022, 0.032);

/** Stain each corner of a piece: `k` is how much of its colour goes over to `to`. */
function tint(g: THREE.BufferGeometry, to: THREE.Color, k: (p: THREE.Vector3) => number): void {
  const at = positionsOf(g);
  const own = g.getAttribute('color');
  const col = new Float32Array(at.length * 3);
  const c = new THREE.Color();
  at.forEach((p, v) => {
    if (own) c.setRGB(own.getX(v), own.getY(v), own.getZ(v));
    else c.setRGB(1, 1, 1);
    const by = k(p);
    c.setRGB(c.r * lerp(1, to.r, by), c.g * lerp(1, to.g, by), c.b * lerp(1, to.b, by)).toArray(col, v * 3);
  });
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** What is left of her neckline, in body space: soaked at the torn edge, with runs going down between the lapels. */
function soakSkin(g: THREE.BufferGeometry, seed: number): void {
  tint(g, ON_SKIN, (p) => {
    const down = necklineAt(p, seed);
    const run = 0.5 + 0.5 * noise3(p.x * 85, p.y * 6, 4, seed + 63);
    const reach = lerp(0.012, SKIN_SOAK, run ** 2);
    return 0.95 * (1 - smooth(down + 0.006 * noise3(p.x * 160, p.y * 160, p.z * 160, seed + 64), reach * 0.45, reach));
  });
}

/** The blood on her shirt from the torn collar and the hump, as a function of place. */
class HeadBlood implements BloodCover {
  private readonly tear: BackTear;
  private readonly back: Trickle[] = [];
  private readonly front: Trickle[] = [];

  constructor(tear: BackTear) {
    this.tear = tear;
    const rnd = (k: number): number => 0.5 + 0.5 * noise3(k * 3.71, 1.3, 0.7, tear.def.seed + 3);
    // From under the hump down into the stains of the two stab wounds, and round her left side into the chest's.
    for (let i = 0; i < 9; i++) this.back.push({ round: -0.15 + i * 0.023 + 0.016 * (rnd(i) - 0.5), top: 1.4, end: 1.06 + 0.14 * rnd(i + 20), width: 0.004 + 0.008 * rnd(i + 40) ** 1.5, phase: i * 5.3 + 2 });
    // From the collar down her front: on her left into the torn chest, on her right it dries up sooner.
    for (let i = 0; i < 8; i++) {
      const left = i < 5;
      this.front.push({ round: left ? -0.035 - i * 0.021 + 0.01 * rnd(i + 60) : 0.04 + (i - 5) * 0.024 + 0.01 * rnd(i + 60), top: 1.53, end: left ? 1.37 : 1.3 + 0.1 * rnd(i + 80), width: 0.003 + 0.0055 * rnd(i + 90), phase: i * 7.1 + 40 });
    }
  }

  cover(p: THREE.Vector3): number {
    if (p.y < 1.0) return 0;
    const seed = this.tear.def.seed;
    const s = Math.atan2(p.x, Math.abs(p.z)) * 0.12;
    let k = 0;
    for (const r of p.z > 0 ? this.back : this.front) k = Math.max(k, 0.88 * runCover(r, s, p.y, seed));
    const from = this.tear.at(p);
    const neck = Math.hypot(p.x, p.z + 0.02);
    if (from < -0.12 && neck > 0.15) return k;
    const grain = fbm3(s * 26, p.y * 7, 2, seed, 3) * 0.6 + fbm3(p.x * 70, p.y * 30, p.z * 70, seed, 2) * 0.3;
    // It sinks down from the tear much farther than up or across.
    const below = smooth(-(p.y - 1.44), 0, 0.12) * smooth(p.z, 0, 0.04);
    k = Math.max(k, smooth(1 + from / lerp(0.02, 0.055, below) + grain * 0.9, 0.02, 0.3) * smooth(from, -0.12, -0.07));
    // The collar, soaked from the top.
    const soak = 1 - smooth(neck, 0.075, 0.125) - (1.51 - p.y) / 0.085;
    k = Math.max(k, smooth(soak + 0.35 + grain * 0.8, 0.02, 0.35) * (1 - smooth(neck, 0.1, 0.15)));
    return k;
  }
}

/** Her clothes with the blood from her neck and hump over what they have: `parts` are the base's pieces, before they are torn. */
export function bleedHead(parts: readonly ModelPart[], surfaces: Readonly<Record<string, SurfaceDef>>, at: HeadInput['at'], def: HeadDef): Record<string, SurfaceDef> {
  const pieces = new Map<string, Piece[]>();
  for (const p of parts) {
    if (!/^(pelvis|spine|chest|neck|shoulder_[LR]|upperArm_[LR])$/.test(p.joint) || !SHIRT.test(p.surface)) continue;
    const list = pieces.get(p.surface);
    if (list) list.push(new Piece(p, at[p.joint]));
    else pieces.set(p.surface, [new Piece(p, at[p.joint])]);
  }
  const blood = new HeadBlood(new BackTear(def.tear));
  return stainSurfaces(pieces, surfaces, () => blood);
}

// ---------------------------------------------------------------- shapes

function copyOf(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a.clone());
  out.setIndex(g.getIndex());
  return out;
}

function positionsOf(g: THREE.BufferGeometry): THREE.Vector3[] {
  const a = g.getAttribute('position');
  return Array.from({ length: a.count }, (_, v) => new THREE.Vector3().fromBufferAttribute(a, v));
}

function reweigh(g: THREE.BufferGeometry, weightAt: (v: number) => Weights): void {
  const si = g.getAttribute('skinIndex');
  const sw = g.getAttribute('skinWeight');
  for (let v = 0; v < si.count; v++) writeWeights(si, sw, v, weightAt(v));
}

/** Leave out the triangles whose corners are all out of sight. */
function buried(g: THREE.BufferGeometry, hidden: (p: THREE.Vector3) => boolean): void {
  const gone = positionsOf(g).map(hidden);
  const index = g.getIndex()!;
  const left: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    if (!tri.every((v) => gone[v])) left.push(...tri);
  }
  // Only the corners still in use.
  const to = new Map<number, number>();
  const pos: number[] = [];
  const nor: number[] = [];
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  g.setIndex(left.map((v) => {
    let k = to.get(v);
    if (k === undefined) {
      to.set(v, (k = pos.length / 3));
      pos.push(p.getX(v), p.getY(v), p.getZ(v));
      nor.push(n.getX(v), n.getY(v), n.getZ(v));
    }
    return k;
  }));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
}

/** What blood leaves of the meat's own colour (linear). */
const SOAKED = new THREE.Color(0.46, 0.13, 0.14);
/** Where the donor's texture is nothing but raw meat (uv), and how much of it covers a metre. */
const MEAT = { u: 0.345, v: 0.012, w: 0.31, h: 0.22 } as const;
const MEAT_SCALE = 0.85;

/**
 * The flesh as a piece of the body in the donor's own meat, so it and the hump's skin lying on it are one. The texture is laid
 * on from whichever side each triangle faces; in raw meat the changes between them do not show.
 */
function inMeat(g: THREE.BufferGeometry, o: Vec3T, seed: number, weightAt: (p: THREE.Vector3) => Weights, bloody: (p: THREE.Vector3) => number): THREE.BufferGeometry {
  const at = positionsOf(g);
  const nor = g.getAttribute('normal');
  const from = g.getIndex()!;
  const fold = (x: number, size: number): number => {
    const t = (((x / size) % 2) + 2) % 2;
    return (t > 1 ? 2 - t : t) * size;
  };
  const corner = new Map<string, number>();
  const [pos, normal, uv, col, index]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const weights: Weights[] = [];
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  for (let t = 0; t < from.count; t += 3) {
    const tri = [from.getX(t), from.getX(t + 1), from.getX(t + 2)];
    n.set(0, 0, 0);
    for (const v of tri) n.add(new THREE.Vector3().fromBufferAttribute(nor, v));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const face = y > x && y > z ? 1 : x > z ? 0 : 2;
    for (const v of tri) {
      const id = `${v},${face}`;
      let k = corner.get(id);
      if (k === undefined) {
        corner.set(id, (k = pos.length / 3));
        const p = at[v]!;
        pos.push(p.x - o[0], p.y - o[1], p.z - o[2]);
        normal.push(nor.getX(v), nor.getY(v), nor.getZ(v));
        const wave = 0.012 * noise3(p.x * 30, p.y * 30, p.z * 30, seed + 71);
        const [a, b] = face === 0 ? [p.z, p.y] : face === 1 ? [p.x, p.z] : [p.x + 0.11, p.y];
        uv.push(MEAT.u + fold((a + wave) * MEAT_SCALE, MEAT.w), MEAT.v + fold((b + wave) * MEAT_SCALE, MEAT.h));
        // Bloodier in the hollows and toward the cloth.
        const wet = Math.max(0.85 * bloody(p), smooth(fbm3(p.x * 34, p.y * 34, p.z * 34, seed + 72, 3), -0.35, 0.5));
        c.setRGB(1, 1, 1).lerp(SOAKED, wet);
        col.push(c.r, c.g, c.b);
        weights.push(weightAt(p));
      }
      index.push(k);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const si = new THREE.Uint16BufferAttribute(new Uint16Array(weights.length * 4), 4);
  const sw = new THREE.Float32BufferAttribute(new Float32Array(weights.length * 4), 4);
  weights.forEach((w, v) => writeWeights(si, sw, v, w));
  out.setAttribute('skinIndex', si);
  out.setAttribute('skinWeight', sw);
  out.setIndex(index);
  return out;
}

/** Work lumps and cords into a smooth lump of flesh. */
function lumpy(g: THREE.BufferGeometry, seed: number, share: (p: THREE.Vector3) => number): void {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let v = 0; v < pos.count; v++) {
    p.fromBufferAttribute(pos, v);
    const cord = 1 - Math.abs(noise3(p.x * 70, p.y * 18, p.z * 70, seed + 23));
    p.addScaledVector(n.fromBufferAttribute(nor, v), share(p) * (0.005 * fbm3(p.x * 48, p.y * 48, p.z * 48, seed + 21, 3) + 0.004 * (cord * cord - 0.6)));
    pos.setXYZ(v, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
}

/** How far most of the points beside the line from `a` to `b` are from it. */
function thick(points: readonly THREE.Vector3[], a: THREE.Vector3, b: THREE.Vector3): number {
  const line = new THREE.Line3(a, b);
  const on = new THREE.Vector3();
  const away = points.flatMap((p) => {
    const t = line.closestPointToPointParameter(p, false);
    const d = line.at(t, on).distanceTo(p);
    return t > 0 && t < 1 && d < 0.1 ? [d] : [];
  });
  return away.sort((x, y) => x - y)[Math.floor(away.length * 0.8)] ?? 0.06;
}

/** A capsule along the longest side of the points' box, holding nearly all of them; in the space of a joint at `o`. */
function capsuleRound(points: readonly THREE.Vector3[], o: Vec3T): CapsuleDef {
  const box = new THREE.Box3().setFromPoints([...points]);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  const axis = size.y >= size.x && size.y >= size.z ? 'y' : size.x >= size.z ? 'x' : 'z';
  const r = 0.54 * Math.sqrt((size.x * size.y * size.z) / size[axis]);
  const half = Math.max(0, size[axis] / 2 - r);
  const [a, b] = [mid.clone(), mid.clone()];
  a[axis] -= half;
  b[axis] += half;
  return { a: [a.x - o[0], a.y - o[1], a.z - o[2]], b: [b.x - o[0], b.y - o[1], b.z - o[2]], r };
}

/** The rim of the tear: out from under the cloth's edge, over it, and down into the flesh. It moves with the cloth, and its foot with her back. */
function rim(shirt: readonly Piece[], tear: BackTear, cloth: RadialMap, o: Vec3T): PartGeometry {
  const seed = tear.def.seed;
  const RIM: ReadonlyArray<readonly [number, number]> = [[-0.012, 0.006], [-0.004, 0.004], [0.001, -0.001], [0.005, -0.0035], [0.01, -0.001], [0.015, 0.007], [0.021, 0.02], [0.028, 0.036]];
  const tris: Array<{ p: Tri; piece: Piece; v: readonly number[] }> = [];
  for (const piece of shirt) {
    const index = piece.geometry.getIndex()!;
    for (let t = 0; t < index.count; t += 3) {
      const v = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      const p = [piece.at(v[0]!), piece.at(v[1]!), piece.at(v[2]!)] as const;
      if (p.some((c) => Math.abs(tear.at(c)) < 0.05)) tris.push({ p, piece, v });
    }
  }
  const ray = new THREE.Ray(cloth.from.clone());
  const hit = new THREE.Vector3();
  const bary = new THREE.Vector3();
  /** The cloth that way, or the nearest to it: where the line runs off the top of the collar there is none. */
  const spot = (way: THREE.Vector3): { r: number; w: Weights } => {
    ray.direction.copy(way);
    let r = 0;
    let best: (typeof tris)[number] | null = null;
    for (const t of tris) {
      if (!ray.intersectTriangle(t.p[0], t.p[1], t.p[2], false, hit)) continue;
      const d = hit.distanceTo(ray.origin);
      if (d > r) [r, best] = [d, t];
    }
    const w: Weights = new Map();
    if (best) {
      THREE.Triangle.getBarycoord(ray.at(r, hit), best.p[0], best.p[1], best.p[2], bary);
      best.v.forEach((v, k) => mixInto(w, weightsOf(best!.piece.geometry, v), Math.max(0, bary.getComponent(k))));
      return { r, w };
    }
    r = cloth.look(cloth.radius, ray.origin.x + way.x, ray.origin.y + way.y, ray.origin.z + way.z);
    ray.at(r, hit);
    let near = Infinity;
    for (const t of tris) t.p.forEach((c, k) => {
      const d = c.distanceToSquared(hit);
      if (d < near) [near, best] = [d, { ...t, v: [t.v[k]!] }];
    });
    return { r, w: weightsOf(best!.piece.geometry, best!.v[0]!) };
  };
  const pos: number[] = [];
  const weights: Weights[] = [];
  const index: number[] = [];
  for (let i = 0; i < TEAR_AROUND; i++) {
    const phi = (i / TEAR_AROUND) * Math.PI * 2;
    for (const [within, behind] of RIM) {
      const flat = tear.way(phi, within);
      const lump = fbm3(flat.x * 10, flat.y * 10, flat.z * 10, seed + 21, 3);
      const way = tear.way(phi, within + lump * 0.004);
      const s = spot(way);
      const r = s.r - behind + (within > -0.002 ? lump * 0.005 : 0);
      const p = way.multiplyScalar(r).add(cloth.from);
      pos.push(p.x, p.y, p.z);
      const deep = smooth(behind, 0.004, 0.036);
      const w: Weights = new Map();
      mixInto(w, s.w, 1 - deep);
      mixInto(w, trunkOnly(s.w), deep);
      weights.push(w);
    }
  }
  for (let i = 0; i < TEAR_AROUND; i++) {
    const n = ((i + 1) % TEAR_AROUND) * RIM.length;
    for (let k = 0; k + 1 < RIM.length; k++) {
      const a = i * RIM.length + k;
      const b = n + k;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return fleshPart('chest', o, g, seed, (v) => weights[v]!);
}

// ---------------------------------------------------------------- her hair

/** Her scalp and hair on the skull, and the raw flesh between, which shows through the parting and along the torn hairline. */
function fitHair(pieces: readonly ModelPart[], from: Vec3T, skull: readonly ModelPart[], to: Vec3T, middle: THREE.Vector3, def: HeadDef): { parts: ModelPart[]; flesh: PartGeometry[]; under: (p: THREE.Vector3) => THREE.Vector3 } {
  const seed = def.tear.seed;
  const scalps = pieces.filter((p) => SCALP_NAME.test(p.surface));
  const box = new THREE.Box3();
  for (const p of scalps) for (const v of positionsOf(p.geometry)) box.expandByPoint(v.add(V(from)));
  const own = box.getCenter(new THREE.Vector3());
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -def.hair.tip * D2R);
  const put = (v: THREE.Vector3): THREE.Vector3 => v.add(V(from)).sub(own).multiplyScalar(def.hair.size).applyQuaternion(turn).add(middle).add(V(def.hair.move));
  const up = new THREE.Vector3(0, 1, 0);

  const cap = new RadialMap(middle, up);
  for (const p of scalps) {
    const at = positionsOf(p.geometry).map(put);
    const index = p.geometry.getIndex()!;
    cap.add(Array.from({ length: index.count / 3 }, (_, t) => [at[index.getX(t * 3)]!, at[index.getX(t * 3 + 1)]!, at[index.getX(t * 3 + 2)]!] as const));
  }
  const covered = cap.radius.map((r) => (r > 0 ? 1 : 0));
  const own0 = cap.radius.slice();
  cap.spread();
  // The donor's skull runs up and back into a crest her scalp has no room for: drawn in, so her head keeps the shape of hers.
  const way = new THREE.Vector3();
  const well = cap.blur(covered, 4);
  for (const p of skull) {
    const piece = new Piece(p, to);
    const v = new THREE.Vector3();
    for (let k = 0; k < piece.count; k++) {
      piece.at(k, v);
      const r = way.copy(v).sub(middle).length();
      const most = cap.look(cap.radius, v.x, v.y, v.z) + CREST;
      if (r <= most) continue;
      const by = smooth(cap.look(well, v.x, v.y, v.z), 0.5, 0.95);
      piece.put(k, v.copy(middle).addScaledVector(way, lerp(1, most / r, by)));
    }
    p.geometry.computeVertexNormals();
  }
  const bone = new RadialMap(middle, up).add(skull.flatMap((p) => trianglesOf(new Piece(p, to))));
  // How far each part of the scalp has to come out, or in, to lie on the bone.
  const move = new RadialMap(middle, up);
  for (let n = 0; n < move.radius.length; n++) if (bone.radius[n]! > 0 && own0[n]! > 0) move.radius[n] = 1 + Math.max(-SINK, bone.radius[n]! + SCALP - own0[n]!);
  move.spread();
  // Evened out, but never short of a knob of bone. Scalp and hair move by the same amount, so neither comes through the other.
  let push: Float32Array = move.radius;
  for (let k = 0; k < 6; k++) push = move.blur(push, 1).map((x, n) => Math.max(x, move.radius[n]!));
  push = move.blur(push, 1).map((x) => x - 1);
  const fit = (p: THREE.Vector3, off = 0): THREE.Vector3 => {
    const r = way.copy(p).sub(middle).length();
    const by = move.look(push, p.x, p.y, p.z) + off;
    return p.copy(middle).addScaledVector(way, (r + by) / r);
  };
  const under = (p: THREE.Vector3): THREE.Vector3 => {
    if (cap.look(covered, p.x, p.y, p.z) < 0.5) return p;
    const r = way.copy(p).sub(middle).length();
    const most = cap.look(cap.radius, p.x, p.y, p.z) + move.look(push, p.x, p.y, p.z) - UNDERLAY - 0.002;
    return r > most ? p.copy(middle).addScaledVector(way, most / r) : p;
  };

  const headOnly: Weights = new Map([[JOINT_INDEX.head, 1]]);
  const parts = pieces.map((p): ModelPart => {
    const g = copyOf(p.geometry);
    const pos = g.getAttribute('position');
    positionsOf(g).forEach((v, i) => {
      fit(put(v)).sub(V(to));
      pos.setXYZ(i, v.x, v.y, v.z);
    });
    g.computeVertexNormals();
    reweigh(g, () => headOnly);
    return { joint: 'head', surface: p.surface, geometry: g };
  });

  const flesh: PartGeometry[] = [];
  const hairline: THREE.Vector3[] = [];
  for (const p of scalps) {
    // The scalp again, its corners joined, just under itself; out past its edge it thickens into a torn lip and goes down to the bone.
    const places = positionsOf(p.geometry);
    const same = new Map<string, number>();
    const at: THREE.Vector3[] = [];
    const to1 = places.map((v) => {
      const id = v.toArray().map((x) => Math.round(x * 2e4)).join();
      let k = same.get(id);
      if (k === undefined) {
        same.set(id, (k = at.length));
        at.push(fit(put(v.clone()), -UNDERLAY));
      }
      return k;
    });
    const from = p.geometry.getIndex()!;
    const index: number[] = [];
    const edges = new Map<string, readonly [number, number]>();
    for (let t = 0; t < from.count; t += 3) {
      const tri = [to1[from.getX(t)]!, to1[from.getX(t + 1)]!, to1[from.getX(t + 2)]!] as const;
      if (tri[0] === tri[1] || tri[1] === tri[2] || tri[2] === tri[0]) continue;
      index.push(...tri);
      tri.forEach((a, k) => {
        const b = tri[(k + 1) % 3]!;
        if (!edges.delete(`${b},${a}`)) edges.set(`${a},${b}`, [a, b]);
      });
    }
    // Share of the lip's width, and how high it stands.
    const LIP: ReadonlyArray<readonly [number, number]> = [[-0.1, 0], [0.12, 0.0035], [0.4, 0.004], [0.7, 0.0015], [1, -0.007]];
    const outward = new Map<number, THREE.Vector3>();
    for (const [a, b] of edges.values()) {
      const side = at[b]!.clone().sub(at[a]!).cross(at[a]!.clone().sub(middle)).normalize();
      for (const v of [a, b]) outward.set(v, (outward.get(v) ?? new THREE.Vector3()).add(side));
    }
    /** One strip across the lip: the same for the same place, so neighbouring edges meet. */
    const strip = (p0: THREE.Vector3, d: THREE.Vector3): number[] => {
      const rag = fbm3(p0.x * 95, p0.y * 95, p0.z * 95, seed + 51, 3);
      const tongue = Math.max(0, noise3(p0.x * 60, p0.y * 60, p0.z * 60, seed + 52)) ** 2;
      const wide = Math.max(0.003, 0.009 + 0.01 * rag + 0.008 * tongue);
      return LIP.map(([share, high]) => {
        const c = p0.clone().addScaledVector(d, wide * share);
        const l = c.distanceTo(middle);
        const onBone = bone.look(bone.radius, c.x, c.y, c.z);
        const lump = 0.0025 * noise3(c.x * 160, c.y * 160, c.z * 160, seed + 53);
        const r = (onBone > 0 ? lerp(l, onBone, THREE.MathUtils.clamp(share, 0, 1)) : l) + high + (share > 0 && share < 0.6 ? lump : 0);
        return at.push(c.sub(middle).multiplyScalar(r / l).add(middle)) - 1;
      });
    };
    for (const [a, b] of edges.values()) {
      const [pa, pb] = [at[a]!, at[b]!];
      hairline.push(pa.clone());
      const [da, db] = [outward.get(a)!.clone().normalize(), outward.get(b)!.clone().normalize()];
      const steps = Math.max(1, Math.round(pa.distanceTo(pb) / 0.0045));
      let last = strip(pa, da);
      for (let k = 1; k <= steps; k++) {
        const next = k === steps ? strip(pb, db) : strip(pa.clone().lerp(pb, k / steps), da.clone().lerp(db, k / steps).normalize());
        for (let n = 0; n + 1 < last.length; n++) index.push(last[n]!, last[n + 1]!, next[n]!, next[n]!, last[n + 1]!, next[n + 1]!);
        last = next;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((v) => v.toArray()), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    flesh.push(fleshPart('head', to, g, seed + 7, () => headOnly));
  }
  // Blood from the torn hairline mats the hair: solid at the roots, in strands down the lengths. In the vertex colours, for hair
  // cards share one patch of texture, where a stain would repeat all over her head.
  for (const p of parts) {
    if (!hairline.length) break;
    const strands = HAIR_NAME.test(p.surface);
    const line = hairline.filter((_, k) => k % 3 === 0);
    tint(p.geometry, ON_HAIR, (v) => {
      v.add(V(to));
      let near = Infinity;
      for (const h of line) near = Math.min(near, h.distanceToSquared(v));
      const d = Math.sqrt(near);
      if (!strands) return 0.9 * (1 - smooth(d, 0.01, 0.035));
      // Strands hang: a streak is narrow round her head and long down it.
      const round = Math.atan2(v.x - middle.x, v.z - middle.z) * 9;
      const streak = 0.5 + 0.5 * (0.65 * noise3(round, v.y * 5, 3, seed + 81) + 0.6 * noise3(round * 2.7, v.y * 11, 9, seed + 82));
      const reach = lerp(0.022, 0.15, THREE.MathUtils.clamp(streak, 0, 1) ** 1.6);
      return 0.97 * (1 - smooth(d, reach * 0.35, reach));
    });
  }
  return { parts, flesh, under };
}
