import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { ManualCaster, shadowCasters } from '../../render/shadowCasters.ts';
import { CLEARING_RADIUS, DOME_PATHS, DOME_RAMPS, RAMP_RUN, rampWidth } from './conservatory.ts';
import { gardenWalk } from './conservatoryGarden.ts';
import { gardenSun } from './conservatoryLight.ts';
import { canopySprig } from './conservatoryLeaves.ts';
import { matureTrees, matureTrunk, rootTriangles, spreadTriangles, trunkGrowth, trunkLeaves, TRUNK_LEAF_TRIS } from './conservatoryCanopy.ts';
import { IMPORTED_PROPS } from './importedProps.ts';
import { numParam, PieceBuilder, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * `foliage_scatter` (openspec ep03-conservatory-overhaul D5): a dense planting of imported plants, drawn instanced.
 *
 * One placed piece is one layer of a forest (`layer`: `canopy`, `mid` or `undergrowth`). It throws darts from a seed
 * (`seed`) over the ring `rMin`..`rMax` around its origin and keeps those that keep a Poisson-disc spacing from every
 * plant already placed (`spacing`, scaled by the two plants' sizes) and stay clear of the exclusion zones, until it has
 * `count` plants. Canopy trees also keep a walkable gap of at least `TRUNK_GAP` between their trunk colliders. `fixed`
 * places hand-picked plants first (hero trees, a trunk beside a cover spot), which the darts then keep clear of.
 *
 * Zones (`exclude`, piece space, metres, `;`-separated): `c x z r` a circle, `r x0 z0 x1 z1` a rectangle, `s ax az bx bz
 * h` a segment `h` either side (a path). `dome: true` adds the Conservatory dome's own (its paths, clearing, ramps and
 * machinery pads). A plant must keep its footprint (a canopy tree: its trunk collider) out of every zone; the dome's own
 * zones are `clear`, which a canopy tree's whole root flare keeps out of too. `rail` and `rim` keep a canopy tree's low
 * limbs and its crown inside a circle (the walkway's rail, the glass).
 *
 * Fixed plants (`fixed`, `;`-separated): `kind x z rot scale [spread]`, `rot` in degrees.
 *
 * Drawing: each plant kind is split into its separate plants (a fern set is four ferns), and each of those renders as
 * one `InstancedMesh` per material, sharing the loaded model's geometry, so instances add no geometry bytes. Each frame
 * the view decides which plants draw at full detail: canopy trees past `LOD` distance switch to a cheaper copy (thinned,
 * enlarged leaf cards and no branches), and mid and undergrowth plants past their cull distance are not drawn (they
 * shrink away over the last metres rather than pop). Every plant drawn casts into the room's shadow lights, and the light
 * a forest keeps from its floor is baked: each layer lays one soft dark sheet over the ground, painted from where its
 * plants stand (`bakeGroundShade`), and its plants darken toward their roots (`applyRootShade`), on every quality tier,
 * so plants sit in the ground where no shadow light reaches. Only canopy trunks collide; the rest is not solid. Without the
 * models (headless, or a model that failed to load) the plants draw as grey stand-in boxes with the same colliders.
 */

export type ScatterLayerId = 'canopy' | 'mid' | 'undergrowth';

export interface ScatterKind {
  /** Imported prop id (src/data/imported-props.json). */
  id: string;
  weight: number;
  /** Uniform scale range. */
  scale: readonly [number, number];
  /** Footprint radius at scale 1 (m): spacing and zone clearance for plants that do not collide. */
  radius: number;
  /**
   * Canopy: the trunk at scale 1 (m), measured from the model. `half` and `height` size its collider; `foot` is where
   * the trunk stands from the centre of the model's box (these crowns lean metres off their trunks); `sink` buries the
   * model's flat skirt of beach sand; `roots` is how far the trunk's flare reaches at the ground and `limbs` how far its
   * limbs do below head height on the walkway; `crown` is the radius of the crown about the box's centre.
   */
  trunk?: { half: number; height: number; foot: readonly [number, number]; sink: number; roots: number; limbs: number; crown: number };
  /** At most this many of the model's separate plants are used (the most detailed first). */
  variants: number;
  /** The most triangles one of its plants has (from the model), for the budget. */
  variantTris: number;
  /** The far copy (canopy): materials whose name has one of `drop` are left out, `thin` are thinned to `keep`. */
  lod?: { drop: readonly string[]; thin: readonly string[]; keep: number };
}

export interface ScatterLayer {
  kinds: readonly ScatterKind[];
  /** Least distance (m) between two plants of scale 1 (scaled by their mean scale). */
  spacing: number;
  /** Trunks collide (and keep `TRUNK_GAP` between them). */
  solid: boolean;
  /** Full detail within this distance of the view; the far copy past it. Infinity: always full detail. */
  lod: number;
  /** Not drawn past this distance of the view (Infinity: always). */
  cull: number;
  castShadow: boolean;
  /** Baked shade on the ground: leaf dapple under the crown and a dark pool round the foot (radii x the plant's own). */
  shade: { crown: number; crownRadius: number; foot: number; footRadius: number; texels: number };
  /** Plants darken toward the ground: `floor` of their colour at it, all of it `height` metres up. */
  roots: { floor: number; height: number };
}

/** The least walkable gap between two trunk colliders (m): room to walk between trees (D5). */
export const TRUNK_GAP = 1.2;
/** Mid and undergrowth plants shrink away over this many metres before their cull distance. */
const CULL_FADE = 4;
/** The view must move this far (m) before plants are sorted near/far again. */
const RESORT_STEP = 0.75;

const TREE_LOD = { drop: ['branches'], thin: ['leaves'], keep: 0.4 } as const;

export const SCATTER_LAYERS: Readonly<Record<ScatterLayerId, ScatterLayer>> = {
  canopy: {
    kinds: [
      { id: 'island_tree_01', weight: 1, scale: [1.5, 2.4], radius: 3, trunk: { half: 0.34, height: 1.8, foot: [-0.12, -0.22], sink: 0.1, roots: 0.7, limbs: 1.5, crown: 3.1 }, variants: 1, variantTris: IMPORTED_PROPS['island_tree_01']!.triangles, lod: TREE_LOD },
      { id: 'island_tree_02', weight: 1, scale: [1.5, 2.4], radius: 3.4, trunk: { half: 0.42, height: 1.8, foot: [0, -1.62], sink: 0.12, roots: 0.8, limbs: 1.5, crown: 3.4 }, variants: 1, variantTris: IMPORTED_PROPS['island_tree_02']!.triangles, lod: TREE_LOD },
    ],
    spacing: 1.6,
    solid: true,
    lod: 20,
    cull: Infinity,
    castShadow: true,
    shade: { crown: 0.5, crownRadius: 1, foot: 0.65, footRadius: 1.7, texels: 384 },
    roots: { floor: 0.4, height: 1.5 },
  },
  mid: {
    kinds: [
      { id: 'shrub_02', weight: 3, scale: [1.0, 1.5], radius: 0.9, variants: 3, variantTris: 845 },
      { id: 'shrub_03', weight: 2, scale: [1.1, 1.6], radius: 0.5, variants: 3, variantTris: 719 },
      { id: 'pachira_aquatica_01', weight: 2, scale: [1.2, 1.8], radius: 0.5, variants: 3, variantTris: 1046 },
    ],
    spacing: 2.6,
    solid: false,
    lod: Infinity,
    cull: 38,
    castShadow: true,
    shade: { crown: 0, crownRadius: 1, foot: 0.5, footRadius: 1.25, texels: 512 },
    roots: { floor: 0.35, height: 0.7 },
  },
  undergrowth: {
    kinds: [
      { id: 'fern_02', weight: 4, scale: [0.9, 1.4], radius: 1.0, variants: 4, variantTris: 765 },
      { id: 'anthurium_botany_01', weight: 2, scale: [1.0, 1.5], radius: 0.6, variants: 3, variantTris: 437 },
      { id: 'calathea_orbifolia_01', weight: 2, scale: [1.0, 1.5], radius: 0.7, variants: 3, variantTris: 707 },
    ],
    spacing: 1.35,
    solid: false,
    lod: Infinity,
    cull: 24,
    castShadow: true,
    shade: { crown: 0, crownRadius: 1, foot: 0.45, footRadius: 1.05, texels: 512 },
    roots: { floor: 0.35, height: 0.4 },
  },
};

/**
 * Budget (runtime-memory, D5), asserted as a bound by the tests: the most triangles every placed plant at full detail
 * would draw at once, and the bytes of the distinct models the scatter loads. Instances add no geometry bytes.
 */
export const SCATTER_BUDGET = { triangles: 900_000, bytes: 36_000_000 } as const;

/** `clear`: ground that must stay bare (a path, a ramp, a machine's pad), so a tree's root flare keeps out of it too. */
export type ScatterZone = { clear?: boolean } & (
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'rect'; minX: number; minZ: number; maxX: number; maxZ: number }
  | { kind: 'segment'; ax: number; az: number; bx: number; bz: number; h: number }
);

export interface ScatterSpec {
  layer: ScatterLayerId;
  seed: number;
  count: number;
  rMin: number;
  rMax: number;
  /** Overrides the layer's spacing. */
  spacing: number;
  /** Canopy: limbs below head height stay inside this radius (the walkway's rail), and crowns inside this one (the glass). */
  rail: number;
  rim: number;
  zones: ScatterZone[];
  fixed: Array<Omit<ScatterPlacement, 'pick' | 'fixed'>>;
}

export interface ScatterPlacement {
  /** Index into the layer's kinds. */
  kind: number;
  x: number;
  z: number;
  /** Yaw, radians. */
  rot: number;
  scale: number;
  /** Picks one of the kind's plants (stable whatever number of them the model has). */
  pick: number;
  fixed: boolean;
  /** Add spreading limbs to a hand-placed tree over the Conservatory path. */
  spread?: boolean;
}

/** Distance from (x, z) to a zone: 0 inside it. */
export function zoneDistance(zone: ScatterZone, x: number, z: number): number {
  if (zone.kind === 'circle') return Math.max(0, Math.hypot(x - zone.x, z - zone.z) - zone.r);
  if (zone.kind === 'rect') return Math.hypot(Math.max(zone.minX - x, 0, x - zone.maxX), Math.max(zone.minZ - z, 0, z - zone.maxZ));
  const dx = zone.bx - zone.ax;
  const dz = zone.bz - zone.az;
  const t = Math.max(0, Math.min(1, ((x - zone.ax) * dx + (z - zone.az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.max(0, Math.hypot(x - (zone.ax + dx * t), z - (zone.az + dz * t)) - zone.h);
}

/** Parse an `exclude` param: `c x z r; r x0 z0 x1 z1; s ax az bx bz h`. Throws on a malformed zone. */
export function parseZones(spec: string): ScatterZone[] {
  const out: ScatterZone[] = [];
  for (const raw of spec.split(';')) {
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) continue;
    const [tag, ...rest] = parts;
    const n = rest.map(Number);
    if (n.some((v) => !Number.isFinite(v))) throw new Error(`foliage_scatter: bad zone "${raw.trim()}"`);
    if (tag === 'c' && n.length === 3) out.push({ kind: 'circle', x: n[0]!, z: n[1]!, r: n[2]! });
    else if (tag === 'r' && n.length === 4) out.push({ kind: 'rect', minX: Math.min(n[0]!, n[2]!), minZ: Math.min(n[1]!, n[3]!), maxX: Math.max(n[0]!, n[2]!), maxZ: Math.max(n[1]!, n[3]!) });
    else if (tag === 's' && n.length === 5) out.push({ kind: 'segment', ax: n[0]!, az: n[1]!, bx: n[2]!, bz: n[3]!, h: n[4]! });
    else throw new Error(`foliage_scatter: bad zone "${raw.trim()}"`);
  }
  return out;
}

/**
 * The Conservatory dome's own zones (piece space of a scatter placed at the dome centre): its stone paths and clearing,
 * the ramps with room at their feet, and the machinery's pads with room to work it.
 */
export function domeZones(): ScatterZone[] {
  const out: ScatterZone[] = [{ clear: true, kind: 'circle', x: 0, z: 0, r: CLEARING_RADIUS + 0.2 }];
  for (let i = 1; i < gardenWalk.length; i++) {
    const a = gardenWalk[i - 1]!, b = gardenWalk[i]!;
    out.push({ clear: true, kind: 'segment', ax: a.x, az: a.z, bx: b.x, bz: b.z, h: Math.max(a.half, b.half) + 0.2 });
  }
  for (const p of DOME_PATHS) out.push({ clear: true, kind: 'segment', ax: p.from[0], az: p.from[1], bx: p.to[0], bz: p.to[1], h: p.width / 2 + 0.2 });
  for (const r of DOME_RAMPS) {
    const [dx, dz] = r.dir;
    const run = RAMP_RUN + 1.6;
    const half = rampWidth(r) / 2 + 0.5;
    const ex = r.top[0] + dx * run;
    const ez = r.top[1] + dz * run;
    out.push({ clear: true, kind: 'rect', minX: Math.min(r.top[0], ex) - (dx === 0 ? half : 0), maxX: Math.max(r.top[0], ex) + (dx === 0 ? half : 0), minZ: Math.min(r.top[1], ez) - (dz === 0 ? half : 0), maxZ: Math.max(r.top[1], ez) + (dz === 0 ? half : 0) });
  }
  return out;
}

const layerOf = (id: string): ScatterLayerId => (id === 'canopy' || id === 'mid' || id === 'undergrowth' ? id : 'undergrowth');

/** A piece's params as a scatter spec. Throws on a fixed plant naming a kind its layer lacks. */
export function scatterSpec(p: PieceParams): ScatterSpec {
  const layer = layerOf(strParam(p, 'layer', 'undergrowth'));
  const kinds = SCATTER_LAYERS[layer].kinds;
  const zones = [...(p['dome'] === true ? domeZones() : []), ...parseZones(strParam(p, 'exclude', ''))];
  const fixed: ScatterSpec['fixed'] = [];
  for (const raw of strParam(p, 'fixed', '').split(';')) {
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) continue;
    const kind = kinds.findIndex((k) => k.id === parts[0]);
    const spread = parts[5] === 'spread' && p['dome'] === true && spreadTriangles(parts[0]!) > 0;
    const [x, z, rot, scale] = parts.slice(1, 5).map(Number);
    if (kind < 0 || parts.length !== (spread ? 6 : 5) || ![x, z, rot, scale].every((v) => Number.isFinite(v))) throw new Error(`foliage_scatter: bad fixed plant "${raw.trim()}" for layer ${layer}`);
    fixed.push({ kind, x: x!, z: z!, rot: (rot! * Math.PI) / 180, scale: scale!, spread });
  }
  return {
    layer,
    seed: numParam(p, 'seed', 1),
    count: Math.max(0, Math.min(MAX_INSTANCES, Math.round(numParam(p, 'count', 60)))),
    rMin: numParam(p, 'rMin', 0),
    rMax: numParam(p, 'rMax', 20),
    spacing: numParam(p, 'spacing', SCATTER_LAYERS[layer].spacing),
    rail: numParam(p, 'rail', Infinity),
    rim: numParam(p, 'rim', Infinity),
    zones,
    fixed,
  };
}

/** Most plants one piece places. */
export const MAX_INSTANCES = 600;

/** Half-width of a placement's trunk collider (canopy), 0 for a plant that does not collide. */
export function trunkHalf(layer: ScatterLayer, pl: Pick<ScatterPlacement, 'kind' | 'scale' | 'spread'>): number {
  const k = layer.kinds[pl.kind];
  return layer.solid && k?.trunk ? (k.trunk.half + (pl.spread ? trunkGrowth(k.id) : 0)) * pl.scale : 0;
}

/** How far a plant's footprint must stay from a zone (canopy: the trunk collider's half-diagonal, or its root flare). */
export function clearance(layer: ScatterLayer, pl: Pick<ScatterPlacement, 'kind' | 'scale' | 'spread'>, zone?: ScatterZone): number {
  if (!layer.solid) return layer.kinds[pl.kind]!.radius * pl.scale * 0.6;
  const collider = trunkHalf(layer, pl) * Math.SQRT2;
  return zone?.clear ? Math.max(collider, (layer.kinds[pl.kind]!.trunk?.roots ?? 0) * pl.scale) : collider;
}

/** A tree's crown centre from its trunk's foot, turned by the plant's yaw (as Object3D.rotation.y). */
function crownCentre(t: NonNullable<ScatterKind['trunk']>, pl: Pick<ScatterPlacement, 'scale' | 'x' | 'z' | 'rot'>): { x: number; z: number } {
  return {
    x: pl.x + (-t.foot[0] * Math.cos(pl.rot) - t.foot[1] * Math.sin(pl.rot)) * pl.scale,
    z: pl.z + (t.foot[0] * Math.sin(pl.rot) - t.foot[1] * Math.cos(pl.rot)) * pl.scale,
  };
}

/** How far from the scatter's centre a canopy tree reaches: its limbs below head height, and its crown (0 without a trunk). */
export function treeReach(layer: ScatterLayer, pl: Pick<ScatterPlacement, 'kind' | 'scale' | 'x' | 'z' | 'rot'>): { limbs: number; crown: number } {
  const t = layer.kinds[pl.kind]!.trunk;
  if (!layer.solid || !t) return { limbs: 0, crown: 0 };
  const c = crownCentre(t, pl);
  return { limbs: Math.hypot(pl.x, pl.z) + t.limbs * pl.scale, crown: Math.hypot(c.x, c.z) + t.crown * pl.scale };
}

/** True when two plants are far enough apart: the layer's spacing, and for trunks the walkable gap between colliders. */
function apart(layer: ScatterLayer, spacing: number, a: ScatterPlacement, b: ScatterPlacement): boolean {
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  if (d < spacing * (a.scale + b.scale) * 0.5) return false;
  // Axis-aligned trunk boxes: the gap between them is at least the centre distance less both half-diagonals.
  if (layer.solid && d < (trunkHalf(layer, a) + trunkHalf(layer, b)) * Math.SQRT2 + TRUNK_GAP) return false;
  return true;
}

/**
 * Where the plants go: the fixed ones, then darts (Poisson-disc spacing) in a deterministic order from the seed. Pure:
 * the same spec always gives the same plants, whatever models are loaded.
 */
export function scatterPlacements(spec: ScatterSpec): ScatterPlacement[] {
  const layer = SCATTER_LAYERS[spec.layer];
  const rng = new Rng(`foliage:${spec.layer}:${spec.seed}`);
  const out: ScatterPlacement[] = [];
  const cell = Math.max(1, spec.spacing * 2);
  const grid = new Map<string, ScatterPlacement[]>();
  const key = (x: number, z: number): string => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  const cells = Math.ceil((spec.spacing * 3 + 3 + TRUNK_GAP) / cell);
  const fits = (pl: ScatterPlacement): boolean => {
    const cx = Math.floor(pl.x / cell);
    const cz = Math.floor(pl.z / cell);
    for (let i = -cells; i <= cells; i++) {
      for (let j = -cells; j <= cells; j++) {
        for (const o of grid.get(`${cx + i},${cz + j}`) ?? []) if (!apart(layer, spec.spacing, pl, o)) return false;
      }
    }
    return true;
  };
  const add = (pl: ScatterPlacement): void => {
    out.push(pl);
    const k = key(pl.x, pl.z);
    const list = grid.get(k);
    if (list) list.push(pl);
    else grid.set(k, [pl]);
  };
  const pickOf = (i: number): number => new Rng(`foliage:pick:${spec.seed}:${i}`).int(0, 1 << 20);
  for (const f of spec.fixed) add({ ...f, pick: pickOf(out.length), fixed: true });
  const total = layer.kinds.reduce((n, k) => n + k.weight, 0);
  const tries = Math.max(200, spec.count * 40);
  for (let t = 0; t < tries && out.length < spec.count + spec.fixed.length; t++) {
    // A uniform point in the ring, a kind by weight, a scale and a turn: all drawn every try, so the stream is stable.
    const r = Math.sqrt(rng.range(spec.rMin * spec.rMin, spec.rMax * spec.rMax));
    const a = rng.range(0, Math.PI * 2);
    let w = rng.range(0, total);
    let kind = 0;
    while (kind < layer.kinds.length - 1 && w >= layer.kinds[kind]!.weight) w -= layer.kinds[kind++]!.weight;
    const k = layer.kinds[kind]!;
    const scale = rng.range(k.scale[0], k.scale[1]);
    const rot = rng.range(0, Math.PI * 2);
    const pl: ScatterPlacement = { kind, x: Math.sin(a) * r, z: Math.cos(a) * r, rot, scale, pick: 0, fixed: false };
    const c = clearance(layer, pl);
    if (r - c < spec.rMin || r + c > spec.rMax) continue;
    if (spec.zones.some((zn) => zoneDistance(zn, pl.x, pl.z) < clearance(layer, pl, zn))) continue;
    const reach = treeReach(layer, pl);
    if (reach.limbs > spec.rail || reach.crown > spec.rim) continue;
    if (!fits(pl)) continue;
    pl.pick = pickOf(out.length);
    add(pl);
  }
  return out;
}

/** The ground a layer shades, painted from above: `data` is how much light it takes (0-255), row 0 at +z. */
export interface GroundShade {
  /** Half the side of the square it covers, round the scatter's origin (m). */
  half: number;
  texels: number;
  data: Uint8Array;
}

/** Size of a patch of light between leaves in the baked shade (m). */
const DAPPLE = 0.55;

/** Paint a layer's baked shade (its `shade`) from its plants. Overlapping pools multiply, so a thicket never goes black. */
export function bakeGroundShade(spec: Pick<ScatterSpec, 'layer' | 'rMax'>, placements: readonly ScatterPlacement[]): GroundShade {
  const layer = SCATTER_LAYERS[spec.layer];
  const { crown, crownRadius, foot, footRadius, texels } = layer.shade;
  const half = spec.rMax + 1.5;
  const cell = (half * 2) / texels;
  const light = new Float32Array(texels * texels).fill(1);
  // Leaf dapple: smooth noise over `DAPPLE` m cells, pushed toward patches of light and shade.
  const rng = new Rng('foliage:dapple');
  const side = Math.ceil((half * 2) / DAPPLE) + 2;
  const noise = Float32Array.from({ length: side * side }, () => rng.next());
  const dapple = (i: number, j: number): number => {
    const u = (i * cell) / DAPPLE;
    const v = (j * cell) / DAPPLE;
    const a = Math.floor(u);
    const b = Math.floor(v);
    const fu = u - a;
    const fv = v - b;
    const at = (p: number, q: number): number => noise[(b + q) * side + a + p]!;
    return THREE.MathUtils.smoothstep((at(0, 0) * (1 - fu) + at(1, 0) * fu) * (1 - fv) + (at(0, 1) * (1 - fu) + at(1, 1) * fu) * fv, 0.3, 0.7);
  };
  const pool = (x: number, z: number, r: number, strength: number, leaves = false): void => {
    if (strength <= 0 || r <= 0) return;
    const col = (v: number): number => (v + half) / cell - 0.5;
    const row = (v: number): number => (half - v) / cell - 0.5;
    for (let j = Math.max(0, Math.ceil(row(z + r))); j <= Math.min(texels - 1, Math.floor(row(z - r))); j++) {
      for (let i = Math.max(0, Math.ceil(col(x - r))); i <= Math.min(texels - 1, Math.floor(col(x + r))); i++) {
        const k = 1 - ((i - col(x)) ** 2 + (j - row(z)) ** 2) * ((cell * cell) / (r * r));
        if (k > 0) light[j * texels + i]! *= 1 - strength * (leaves ? Math.min(1, k * 1.6) * dapple(i, j) : k * k);
      }
    }
  };
  for (const pl of placements) {
    const kind = layer.kinds[pl.kind]!;
    const t = kind.trunk;
    pool(pl.x, pl.z, (t?.roots ?? kind.radius) * pl.scale * footRadius, foot);
    if (t) {
      const c = crownCentre(t, pl);
      pool(c.x, c.z, t.crown * pl.scale * crownRadius, crown, true);
    }
  }
  return { half, texels, data: Uint8Array.from(light, (v) => Math.round((1 - v) * 255)) };
}

/** The trunk colliders of a canopy layer (piece space; feet at y 0). */
export function scatterTrunks(spec: ScatterSpec, placements: readonly ScatterPlacement[]): Array<{ min: [number, number, number]; max: [number, number, number] }> {
  const layer = SCATTER_LAYERS[spec.layer];
  if (!layer.solid) return [];
  return placements.map((pl) => {
    const h = trunkHalf(layer, pl);
    const top = (layer.kinds[pl.kind]!.trunk?.height ?? 2) * pl.scale;
    return { min: [pl.x - h, 0, pl.z - h], max: [pl.x + h, top, pl.z + h] };
  });
}

/** The budget of one layer's plants: triangles if every plant drew at full detail, and the models' bytes (D5). */
export function scatterCost(spec: ScatterSpec, placements: readonly ScatterPlacement[]): { triangles: number; models: Set<string> } {
  const layer = SCATTER_LAYERS[spec.layer];
  let triangles = 0;
  const models = new Set<string>();
  for (const pl of placements) {
    const k = layer.kinds[pl.kind]!;
    triangles += k.variantTris + (k.trunk ? TRUNK_LEAF_TRIS : 0) + (pl.spread ? spreadTriangles(k.id) + rootTriangles(pl) : 0);
    models.add(k.id);
  }
  return { triangles, models };
}

/** Bytes of a set of imported models, from their records. */
export function modelBytes(ids: Iterable<string>): number {
  let n = 0;
  for (const id of ids) n += IMPORTED_PROPS[id]?.bytes ?? 0;
  return n;
}

// ------------------------------------------------------------------ drawing

interface Part {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Plant space (feet at the origin) from the model's space. */
  offset: THREE.Matrix4;
}

interface Plant {
  parts: Part[];
  far: Part[];
  triangles: number;
}

/** A plant model's separate plants: meshes grouped where their footprints overlap, each with its feet at the origin. */
function splitPlants(template: THREE.Object3D): Array<{ meshes: Array<{ mesh: THREE.Mesh; rel: THREE.Matrix4 }>; box: THREE.Box3; triangles: number }> {
  template.updateWorldMatrix(true, true);
  const rootInv = template.matrixWorld.clone().invert();
  const items: Array<{ mesh: THREE.Mesh; rel: THREE.Matrix4; box: THREE.Box3; triangles: number }> = [];
  template.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const rel = rootInv.clone().multiply(o.matrixWorld);
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const box = g.boundingBox!.clone().applyMatrix4(rel);
    const triangles = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    items.push({ mesh: o, rel, box, triangles });
  });
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!.box;
      const b = items[j]!.box;
      if (a.min.x <= b.max.x + 0.02 && b.min.x <= a.max.x + 0.02 && a.min.z <= b.max.z + 0.02 && b.min.z <= a.max.z + 0.02) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, typeof items>();
  items.forEach((it, i) => {
    const root = find(i);
    const list = groups.get(root);
    if (list) list.push(it);
    else groups.set(root, [it]);
  });
  return [...groups.values()].map((list) => {
    const box = new THREE.Box3();
    for (const it of list) box.union(it.box);
    return { meshes: list.map(({ mesh, rel }) => ({ mesh, rel })), box, triangles: list.reduce((n, it) => n + it.triangles, 0) };
  });
}

/**
 * A far copy of leaf cards: about `keep` of the cards (connected pieces of the mesh), each enlarged about its centre so
 * the crown keeps its cover. Normals and UVs are shared with the source; only positions and the index are new.
 */
export function thinCards(src: THREE.BufferGeometry, keep: number, seed: number, leafScale = 1): THREE.BufferGeometry {
  const pos = src.getAttribute('position') as THREE.BufferAttribute;
  const n = pos.count;
  const index = src.index ? Array.from(src.index.array as ArrayLike<number>) : Array.from({ length: n }, (_, i) => i);
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  for (let t = 0; t < index.length; t += 3) {
    const a = find(index[t]!);
    parent[find(index[t + 1]!)] = a;
    parent[find(index[t + 2]!)] = a;
  }
  // Centre of each card, and whether it stays.
  const sum = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const s = sum.get(r) ?? [0, 0, 0, 0];
    s[0] += pos.getX(i);
    s[1] += pos.getY(i);
    s[2] += pos.getZ(i);
    s[3]++;
    sum.set(r, s);
  }
  const kept = new Set<number>();
  for (const r of sum.keys()) if (new Rng(`thin:${seed}:${r}`).next() < keep) kept.add(r);
  const grow = leafScale * Math.min(1.7, 1 / Math.sqrt(Math.max(0.05, keep)));
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const s = sum.get(r)!;
    const k = kept.has(r) ? grow : 1;
    const cx = s[0] / s[3];
    const cy = s[1] / s[3];
    const cz = s[2] / s[3];
    out[i * 3] = cx + (pos.getX(i) - cx) * k;
    out[i * 3 + 1] = cy + (pos.getY(i) - cy) * k;
    out[i * 3 + 2] = cz + (pos.getZ(i) - cz) * k;
  }
  const idx: number[] = [];
  for (let t = 0; t < index.length; t += 3) if (kept.has(find(index[t]!))) idx.push(index[t]!, index[t + 1]!, index[t + 2]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  for (const name of Object.keys(src.attributes)) if (name !== 'position') g.setAttribute(name, src.getAttribute(name));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.userData['scatterOwned'] = true;
  return g;
}

const matches = (m: THREE.Material, keys: readonly string[]): boolean => keys.some((k) => m.name.toLowerCase().includes(k));

/** One kind's plants from its model: up to `variants` of them, the most detailed first. */
/** Leaves dissolve between these distances from the camera (m), and are not drawn nearer (conservatory spec). */
export const NEAR_DISSOLVE = Object.freeze({ start: 0.8, end: 0.3 });

/**
 * Dissolve a lit, alpha-tested material's fragments near the camera with interleaved-gradient noise between
 * `NEAR_DISSOLVE.start` and `.end`, and discard nearer (conservatory spec "Foliage within reach of the camera dissolves";
 * mac-gpu-performance D8). The discard sits before texturing and lighting, so a dissolved leaf costs almost nothing.
 * The shadow pass draws with its own depth material, so shadows stay whole. Applying it twice does nothing.
 */
export function applyNearDissolve(m: THREE.Material): void {
  if (m.userData['nearDissolve'] === true) return;
  const lit = m as Partial<Record<'isMeshStandardMaterial' | 'isMeshLambertMaterial' | 'isMeshPhongMaterial', boolean>>;
  if (!lit.isMeshStandardMaterial && !lit.isMeshLambertMaterial && !lit.isMeshPhongMaterial) return;
  m.userData['nearDissolve'] = true;
  const prevCompile = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prevCompile.call(m, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
	{
		float nearDissolveNoise = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		if ( vViewPosition.z < mix( ${NEAR_DISSOLVE.end.toFixed(3)}, ${NEAR_DISSOLVE.start.toFixed(3)}, nearDissolveNoise ) ) discard;
	}`,
    );
  };
  const prevKey = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${prevKey()}|near-dissolve`;
  m.needsUpdate = true;
}

/**
 * Darken an instanced plant toward the ground it stands in (the scatter's y 0): `floor` of its colour there, all of it
 * `height` metres up. Applying it twice does nothing.
 */
export function applyRootShade(m: THREE.Material, roots: ScatterLayer['roots']): void {
  if (m.userData['rootShade'] === true) return;
  m.userData['rootShade'] = true;
  const prevCompile = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prevCompile.call(m, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRootHeight;')
      .replace('#include <project_vertex>', `#include <project_vertex>
	#ifdef USE_INSTANCING
	vRootHeight = ( instanceMatrix * vec4( transformed, 1.0 ) ).y;
	#else
	vRootHeight = 1000.0;
	#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRootHeight;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	diffuseColor.rgb *= mix( ${roots.floor.toFixed(3)}, 1.0, smoothstep( 0.0, ${roots.height.toFixed(3)}, vRootHeight ) );`);
  };
  const prevKey = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${prevKey()}|root-shade:${roots.floor}:${roots.height}`;
  m.needsUpdate = true;
}

/**
 * The material a scatter draws a plant part with. Blended leaves (the trees') draw alpha-tested here: instances are
 * never sorted, and the cut-out casts dappled shadow. Every material is the scatter's own copy, darkened toward the
 * ground; cut-outs also dissolve near the camera, but opaque ones (trunks) do not, since a discard would cost them early
 * depth rejection.
 */
export function scatterMaterial(m: THREE.Material, copies: Map<THREE.Material, THREE.Material>, roots: ScatterLayer['roots']): THREE.Material {
  let c = copies.get(m);
  if (!c) {
    c = m.clone();
    c.name = `${m.name}:scatter`;
    if (m.transparent) {
      c.transparent = false;
      c.depthWrite = true;
      c.alphaTest = 0.3;
    }
    if (c.alphaTest > 0) applyNearDissolve(c);
    applyRootShade(c, roots);
    copies.set(m, c);
  }
  return c;
}

// The simplified island trees have lost half of most leaf quads. Dress each
// surviving triangle with a complete spray, including its twig, so a hard cut
// through an atlas leaf never shows against the glass. Both LODs use the same UVs.
function sprigCards(cards: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = cards.toNonIndexed();
  const uv = out.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 3) {
    const u = ((i / 3) % 4) / 4;
    uv.setXY(i, u, .5);
    uv.setXY(i + 1, u + .25, .5);
    uv.setXY(i + 2, u + .125, 1);
  }
  out.userData.scatterOwned = true;
  return out;
}

// Work in metres across the scan's UV seams. Warp long fibres around knots,
// breaking them into shorter plates up in the spreading limbs.
const barkField = /* glsl */ `
  varying vec3 vBark;
  vec4 barkHash(vec4 n) {
    n = fract(n * .1031);
    n *= n + 33.33;
    return fract(n * (n + n));
  }
  float grain(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3. - 2. * f);
    vec4 n = dot(i, vec3(1., 59., 157.)) + vec4(0., 1., 59., 60.);
    vec4 a = mix(barkHash(n), barkHash(n + 157.), f.z);
    vec2 b = mix(a.xy, a.zw, f.y);
    return mix(b.x, b.y, f.x);
  }
`;

const barkRelief = /* glsl */ `
  float range = length(vViewPosition);
  float detail = 1. - smoothstep(4., 14., range);
  float height = 0.;
  if (detail > 0.) {
    vec3 q = vBark;
    q.xz = mat2(.8, .6, -.6, .8) * q.xz;
    float damp = grain(q * 3.6);
    q.y *= mix(.14, .46, smoothstep(1.8, 4.8, vBark.y));
    q.xz += vec2(.061, -.037) * damp + .014 * grain(q * 16.);
    float ridge = grain(q * 23.);
    float chip = grain(q * 66.);
    float grit = grain((vBark + q.zxy * .53) * 174.);
    float plate = ridge + .36 * (chip - .5) + .13 * (grit - .5);
    float crack = 1. - smoothstep(.018, .115, abs(plate - .43));
    // Pool moisture on the shoulders of the roots and follow the grain up
    // the trunk. Use the unperturbed slope so bark detail stays continuous.
    float up = max(0., dot(nonPerturbedNormal, viewMatrix[1].xyz));
    float low = 1. - smoothstep(.37, 1.92, vBark.y + .34 * (ridge - .5));
    float cushion = grain(vBark * 13. + damp);
    float moss = smoothstep(.65, .95, damp + .22 * (grit - .5) + .21 * (chip - .5)
        + low * (.16 + .23 * up + .58 * (cushion - .5)) + .05 * crack);
    float tuft = smoothstep(.24, .91, .59 * grit + .27 * chip + .24 * cushion);
    height = detail * mix(.005 * ridge + .002 * chip + .00065 * grit - .0021 * crack,
        .004 + .007 * cushion + .0025 * tuft, moss);
    vec3 wood = diffuseColor.rgb * (1.10 + .64 * (grit - .5) - .53 * crack);
    vec3 velvet = mix(vec3(.022, .042, .012), vec3(.205, .26, .059), tuft * tuft) * (.51 + .79 * cushion);
    velvet *= mix(.46, 1., smoothstep(.01, .43, vBark.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(wood, velvet, moss * .93), detail);
  }
  // Surface gradient in view space, added to the original scanned normals.
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 rx = cross(dy, normal), ry = cross(normal, dx);
  float det = dot(dx, rx);
  vec3 slope = rx * dFdx(height) + ry * dFdy(height);
  normal = normalize(normal - sign(det) * slope / max(abs(det), 1.e-9));
`;

// Instanced plants need the light pattern in bed coordinates, not model UVs.
// Evaluate it per vertex, so overlapping cutouts do not each pay for another
// texture lookup. Keep the shared models and their other uses untouched.
function canopyLight(m: THREE.MeshStandardMaterial, trunk: boolean): void {
  const compile = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  const bark = trunk && !m.name.includes('branches');
  m.customProgramCacheKey = () => key + (bark ? '|dome-bark' : trunk ? '|dome-branch' : '|dome-leaves');
  m.onBeforeCompile = (shader, renderer) => {
    compile.call(m, shader, renderer);
    const varying = 'varying vec3 vGardenTint;\n';
    shader.vertexShader = varying + gardenSun + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 bed = (instanceMatrix * vec4(transformed, 1.)).xyz;
      ${bark ? 'vBark = bed;' : ''}
      vec2 p = gardenProjection(bed);
      float sun = smoothstep(.2, 1., clearing(p) + .22 * cos(dot(p, vec2(8.21, 5.33))));
      ${trunk ? `
        float moss = 1. - smoothstep(.3, 2.1, bed.y + .3 * sin(8. * p.x));
        vGardenTint = mix(vec3(.51,.46,.43), vec3(1.64,1.07,.52), sun);
        vGardenTint *= mix(vec3(1.), vec3(.63,.94,.53), moss);
      ` : `
        float high = smoothstep(.7, 5.6, bed.y);
        vGardenTint = mix(vec3(.46,.59,.57), vec3(2.08,1.46,.62), sun);
        vGardenTint *= mix(vec3(.87,.86,.84), vec3(1.36,1.14,.87), high);
      `}
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight *= vGardenTint;\n#include <opaque_fragment>');
    if (bark) {
      shader.vertexShader = 'varying vec3 vBark;\n' + shader.vertexShader;
      shader.fragmentShader = barkField + shader.fragmentShader.replace('#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' + barkRelief);
    }
  };
}

function plantsOf(kind: ScatterKind, template: THREE.Object3D, solid: (m: THREE.Material) => THREE.Material, leafScale: number): Plant[] {
  const groups = splitPlants(template)
    .sort((a, b) => b.triangles - a.triangles)
    .slice(0, Math.max(1, kind.variants));
  return groups.map((grp, gi) => {
    // Feet at the origin: the middle of the plant's box, or for a tree its trunk (with the sand skirt under the soil).
    const centre = new THREE.Vector3((grp.box.min.x + grp.box.max.x) / 2 + (kind.trunk?.foot[0] ?? 0), grp.box.min.y + (kind.trunk?.sink ?? 0), (grp.box.min.z + grp.box.max.z) / 2 + (kind.trunk?.foot[1] ?? 0));
    const toFeet = new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z);
    const parts: Part[] = grp.meshes.map(({ mesh, rel }) => ({ geometry: mesh.geometry, material: solid(mesh.material as THREE.Material), offset: toFeet.clone().multiply(rel) }));
    const far: Part[] = [];
    if (kind.lod) {
      for (const p of parts) {
        if (matches(p.material, kind.lod.drop)) continue;
        if (matches(p.material, kind.lod.thin)) {
          // Thicken the actual leaf blades around their centres, preserving the trunk,
          // the branch structure and the same projected coverage across the LOD seam.
          const reduced = thinCards(p.geometry, kind.lod.keep, gi + 1, leafScale);
          far.push({ ...p, geometry: leafScale === 1 ? reduced : sprigCards(reduced) });
          if (leafScale !== 1) p.geometry = sprigCards(thinCards(p.geometry, 1, gi + 1, leafScale));
        } else far.push(p);
      }
    }
    return { parts, far, triangles: grp.triangles };
  });
}

/** One draw list: a plant's parts at full detail or far, each an InstancedMesh, filled with the same placements. */
interface Batch {
  meshes: Array<{ im: THREE.InstancedMesh; offset: THREE.Matrix4 }>;
}

function batch(parts: readonly Part[], capacity: number, castShadow: boolean, name: string, group: THREE.Group): Batch {
  const meshes = parts.map((p, i) => {
    const im = new THREE.InstancedMesh(p.geometry, p.material, Math.max(1, capacity));
    im.name = `${name}:${i}`;
    im.count = 0;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.castShadow = castShadow;
    im.receiveShadow = true;
    im.userData['noShadow'] = !castShadow;
    im.userData.dynamic = true;
    group.add(im);
    return { im, offset: p.offset };
  });
  return { meshes };
}

const foliageScatterPiece: PieceDef = {
  id: 'foliage_scatter',
  family: 'prop',
  footprint: [0, 0],
  models: [...new Set(Object.values(SCATTER_LAYERS).flatMap((l) => l.kinds.map((k) => k.id)))],
  generate(params, _rng, _m, models) {
    const b = new PieceBuilder();
    const spec = scatterSpec(params);
    const layer = SCATTER_LAYERS[spec.layer];
    const placements = scatterPlacements(spec);
    for (const t of scatterTrunks(spec, placements)) b.solid(t.min[0], t.min[1], t.min[2], t.max[0], t.max[1], t.max[2], 'concrete');

    const g = new THREE.Group();
    g.name = `foliage_scatter:${spec.layer}`;
    g.userData.dynamic = true;
    let sprig: THREE.Texture | undefined;
    const solidCopies = new Map<THREE.Material, THREE.Material>();
    const solid = (m: THREE.Material): THREE.Material => {
      const cached = solidCopies.get(m);
      if (cached) return cached;
      const plant = scatterMaterial(m, solidCopies, layer.roots);
      if (params['dome'] === true && plant instanceof THREE.MeshStandardMaterial) {
        canopyLight(plant, layer.solid && plant.alphaTest === 0);
      }
      if (params['dome'] === true && plant instanceof THREE.MeshStandardMaterial && plant.alphaTest > 0) {
        // The undersides of the canopy receive filtered light. Tame the glitter
        // of hundreds of normal-mapped leaves under the hard horticulture lamps.
        plant.color.setRGB(1.24, 1.44, 1.03);
        plant.roughness = 0.91;
        plant.metalness = 0;
        plant.normalScale.setScalar(0.42);
        plant.roughnessMap = null;
        // Transmitted daylight keeps the undersides of the canopy green.
        if (layer.solid && plant.name.includes('leaves')) {
          plant.map = sprig ??= canopySprig(plant.map);
          plant.normalMap = null;
        }
        plant.emissiveMap = plant.map;
        plant.emissive.setHex(0xbdca51);
        plant.emissiveIntensity = layer.solid ? 0.68 : 0.23;
        if (layer.solid) plant.alphaTest = 0.32;
      }
      return plant;
    };

    // Per kind and plant: who draws it, near and far.
    interface Slot { near: Batch; far: Batch | null; list: ScatterPlacement[] }
    const slots: Slot[] = [];
    let standIn: THREE.MeshStandardMaterial | null = null;
    layer.kinds.forEach((kind, ki) => {
      const mine = placements.filter((p) => p.kind === ki);
      if (!mine.length) return;
      const template = models?.(kind.id) ?? null;
      if (!template) {
        // Stand-in: a grey box the plant's size (trunk-sized for a tree).
        standIn ??= new THREE.MeshStandardMaterial({ name: 'foliage-stand-in', color: 0x5f666b, roughness: 0.8 });
        const size = IMPORTED_PROPS[kind.id]?.size ?? [1, 1, 1];
        const w = kind.trunk ? kind.trunk.half * 2 : kind.radius * 2;
        const h = size[1];
        const geo = new THREE.BoxGeometry(w, h, w).translate(0, h / 2, 0);
        geo.userData['scatterOwned'] = true;
        slots.push({ near: batch([{ geometry: geo, material: standIn, offset: new THREE.Matrix4() }], mine.length, layer.castShadow, `${g.name}:${kind.id}:stand-in`, g), far: null, list: mine });
        return;
      }
      const plants = plantsOf(kind, template, solid, params['dome'] === true ? 3.12 : 1);
      plants.forEach((plant, pi) => {
        if (plant.triangles > kind.variantTris) console.warn(`[foliage] ${kind.id} plant ${pi} has ${plant.triangles} triangles, over its budgeted ${kind.variantTris}`);
        const list = mine.filter((p) => p.pick % plants.length === pi);
        if (!list.length) return;
        const name = `${g.name}:${kind.id}:${pi}`;
        const draw = (label: string, near: Part[], far: Part[], trees: ScatterPlacement[]) => {
          if (!trees.length) return;
          slots.push({
            near: batch(near, trees.length, layer.castShadow, label, g),
            far: far.length ? batch(far, trees.length, layer.castShadow, label + ':far', g) : null,
            list: trees,
          });
        };
        const trunk = plant.parts.find(p => p.material.alphaTest === 0 && !matches(p.material, ['branches']));
        const leaves = plant.parts.find(p => matches(p.material, ['leaves']));
        if (!kind.trunk || params['dome'] !== true || !trunk || !leaves) {
          draw(name, plant.parts, plant.far, list);
          return;
        }
        // Share one crown across both trunk sizes. The near trunk also draws
        // the little plants anchored to its bark, which drop out at tree LOD.
        draw(name, plant.parts.filter(p => p !== trunk), plant.far.filter(p => p !== trunk), list);
        for (const mature of [false, true]) {
          const trees = list.filter(p => !!p.spread === mature);
          if (!trees.length) continue;
          const wood = mature ? {
            geometry: matureTrunk(trunk.geometry, trunk.offset, kind.trunk.roots, kind.id),
            material: trunk.material, offset: new THREE.Matrix4(),
          } : trunk;
          const rosettes = {
            geometry: trunkLeaves(wood.geometry, wood.offset, kind.id, mature),
            material: leaves.material, offset: new THREE.Matrix4(),
          };
          draw(name + (mature ? ':mature' : ':trunk'), [wood, rosettes], [wood], trees);
        }
      });
    });

    // These branches keep their silhouette across the tree LOD change. Both
    // batches use the same materials and shadow passes as the scanned trees.
    const spreading = placements.filter(p => p.spread).map(p => ({ ...p, id: layer.kinds[p.kind]!.id }));
    if (spreading.length && models) {
      const materials = [...solidCopies.values()];
      const wood = materials.find(m => m.name === 'island_tree_01:scatter');
      const leaves = materials.find(m => m.name === 'island_tree_01_leaves:scatter');
      if (wood && leaves) {
        const parts = matureTrees(spreading).map((geometry, i) => ({
          geometry, material: i === 0 ? wood : leaves, offset: new THREE.Matrix4(),
        }));
        for (const { im } of batch(parts, 1, layer.castShadow, 'canopy:boughs', g).meshes) {
          im.setMatrixAt(0, new THREE.Matrix4());
          im.count = 1;
        }
      }
    }

    if (placements.length) g.add(groundShadeMesh(bakeGroundShade(spec, placements)));

    // Cached shadow maps redraw when the plants drawn change: each sort swaps near and far copies and drops distant plants.
    const caster = new ManualCaster((out) => {
      if (!g.visible || !g.parent) return false;
      g.getWorldPosition(out.center);
      out.radius = spec.rMax + 8;
      return true;
    });
    g.userData['shadowCaster'] = caster; // The registry holds it weakly.
    if (layer.castShadow) shadowCasters.add(caster);

    // Sort plants near/far for a view point (piece space); null draws everything at full detail.
    const m = new THREE.Matrix4();
    const pm = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    const sort = (eye: THREE.Vector3 | null): void => {
      for (const slot of slots) {
        let near = 0;
        let far = 0;
        for (const pl of slot.list) {
          const d = eye ? Math.hypot(pl.x - eye.x, 1 - eye.y, pl.z - eye.z) : 0;
          if (d > layer.cull) continue;
          const fade = Number.isFinite(layer.cull) ? Math.min(1, (layer.cull - d) / CULL_FADE) : 1;
          const k = pl.scale * Math.max(0.05, fade);
          pm.compose(v.set(pl.x, 0, pl.z), q.setFromAxisAngle(up, pl.rot), s.set(k, k, k));
          const target = slot.far && d > layer.lod ? slot.far : slot.near;
          const i = target === slot.near ? near++ : far++;
          for (const { im, offset } of target.meshes) im.setMatrixAt(i, m.multiplyMatrices(pm, offset));
        }
        for (const { im } of slot.near.meshes) setCount(im, near);
        if (slot.far) for (const { im } of slot.far.meshes) setCount(im, far);
      }
    };
    sort(null);

    const local = new THREE.Vector3();
    const last = new THREE.Vector3(Infinity, 0, 0);
    const toLocal = new THREE.Matrix4();
    let ready = false;
    b.tick((_t, _dt, eye) => {
      if (!eye) return;
      if (!ready) {
        g.updateWorldMatrix(true, false);
        toLocal.copy(g.matrixWorld).invert();
        ready = true;
      }
      local.copy(eye).applyMatrix4(toLocal);
      if (local.distanceToSquared(last) < RESORT_STEP * RESORT_STEP) return;
      last.copy(local);
      sort(local);
      caster.bump();
    });

    b.dynamic(g);
    return b.build();
  },
};

/** Height of the shade sheet over the ground (m): above a path's kerb stones, which would stand out of it as bright lines. */
const SHADE_LIFT = 0.08;

/** A layer's baked shade as one sheet over the ground. Black under fog blends to exactly the fogged floor, darkened. */
function groundShadeMesh(shade: GroundShade): THREE.Mesh {
  const rg = new Uint8Array(shade.data.length * 2);
  shade.data.forEach((v, i) => (rg[i * 2 + 1] = v)); // alphaMap reads green
  const map = new THREE.DataTexture(rg, shade.texels, shade.texels, THREE.RGFormat);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ name: 'foliage_ground_shade', color: 0x000000, alphaMap: map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const geo = new THREE.CircleGeometry(shade.half, 64).rotateX(-Math.PI / 2).translate(0, SHADE_LIFT, 0);
  geo.userData['scatterOwned'] = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'foliage_scatter:ground_shade';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData['noShadow'] = true;
  mesh.userData['skipGtao'] = true;
  mesh.userData.dynamic = true;
  return mesh;
}

function setCount(im: THREE.InstancedMesh, n: number): void {
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  im.boundingSphere = null;
  im.boundingBox = null;
  im.visible = n > 0;
}

/**
 * Free what a built scatter owns (its far leaf copies, stand-in boxes, ground shade and instance buffers); the shared model geometry
 * stays with the registry. `Level.dispose` frees the same through its own sweep.
 */
export function disposeScatter(root: THREE.Object3D): void {
  const sprigs = new Set<THREE.Texture>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.geometry.userData['scatterOwned'] === true) o.geometry.dispose();
    if (o instanceof THREE.InstancedMesh) {
      if (o.material.map?.name === 'dome_sprig') sprigs.add(o.material.map);
      o.dispose();
    } else {
      const mat = o.material as THREE.MeshBasicMaterial;
      mat.alphaMap?.dispose();
      mat.dispose();
    }
  });
  for (const map of sprigs) map.dispose();
}

export const FOLIAGE_SCATTER_PIECES: readonly PieceDef[] = [foliageScatterPiece];
