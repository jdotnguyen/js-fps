import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { sanityScreen } from './sanityScreen.ts';
import { pressureFrame } from './windowFrames.ts';
import { pressureGlassFinish } from './wornFinish.ts';
import { gasket, SurfaceProfile } from './surfaceProfile.ts';
import { baseboard, chairRail, wallPlate } from './wallFinishes.ts';
import { lightTray } from './lightFixtures.ts';
import { hanger, pipeBands, pipeUnion } from './ceilingServices.ts';
import { at, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { WALL_T, WINDOW_HEAD, WINDOW_SILL, type PieceBuilder } from './types.ts';
import type { ResolvedPalette } from './palettes.ts';

/**
 * Reusable detail for kit pieces. Walls are authored in a canonical frame (running
 * along X, centred on x = 0, inner face on z = 0 facing +Z, built back into -Z) and
 * placed with a matrix, so corridors and room tiles share the same panel language.
 */

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Record a box (centre and size in the wall frame `f`) as a wall keep-out, as its axis-aligned bounds in piece space. */
function keepoutIn(pb: PieceBuilder, f: THREE.Matrix4, cx: number, cy: number, cz: number, w: number, h: number, d: number): void {
  const box = new THREE.Box3();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) box.expandByPoint(V(cx + (sx * w) / 2, cy + (sy * h) / 2, cz + (sz * d) / 2).applyMatrix4(f));
  pb.keepout({ min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] });
}

/** Matrix for a canonical wall whose inner face sits at (x, z) facing `facing` (radians). */
export function wallFrame(x: number, z: number, facing: number): THREE.Matrix4 {
  return at(x, 0, z, 0, facing, 0);
}

/** Compose a local transform inside a frame. */
export function inFrame(frame: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return frame.clone().multiply(at(x, y, z, rx, ry, rz));
}

/**
 * How far each wall finish stands out of the wall face (m), in the canonical wall frame. The meshes below and
 * `wallReliefDepth` read the same numbers, so a decal asking "how proud is the wall here" cannot drift from the walls.
 */
export const WALL_RELIEF = {
  /** Plain wall plates (`plainWall`). */
  plate: 0.04,
  /** Panelled wall panels (`panelWall`). */
  panel: 0.06,
  /** The trim rail across every wall. */
  trim: 0.06,
  /** The skirting at the foot of every wall. */
  skirting: 0.03,
  skirtingTop: 0.24,
  /** Pilasters at tile ends and at the mid-bay rib of a panelled wall. */
  pilaster: 0.16,
  pilasterWidth: 0.22,
  trimThickness: 0.06,
} as const;

/** Where the trim rail runs on a wall of height `h`. */
export const wallTrimY = (h: number): number => Math.min(2.55, h - 0.5);

export type ReliefStyle = 'plain' | 'panel';

/** Pilaster x-spans [from, to] in the tile's wall frame, for a wall of this style and length (tile-end pilaster, mid-bay ribs). */
export function pilasterSpans(style: ReliefStyle, length: number): Array<[number, number]> {
  const w = WALL_RELIEF.pilasterWidth;
  const spans: Array<[number, number]> = [[-length / 2, -length / 2 + w]];
  if (style === 'panel') {
    const bays = Math.max(1, Math.round(length / 2));
    const bayW = length / bays;
    for (let b = 1; b < bays; b++) {
      const x = -length / 2 + bayW * b;
      spans.push([x - w / 2, x + w / 2]);
    }
  }
  return spans;
}

/**
 * The frontmost relief of a wall's panels, plates, trim rail and skirting over the rectangle x0..x1, y0..y1 of its wall
 * frame (pilasters are separate: `pilasterSpans`). Conservative: the gaps between panels count as covered.
 */
export function wallReliefDepth(style: ReliefStyle, height: number, y0: number, y1: number): number {
  let depth: number = style === 'panel' ? WALL_RELIEF.panel : WALL_RELIEF.plate;
  const trimY = wallTrimY(height);
  if (y1 >= trimY - WALL_RELIEF.trimThickness / 2 && y0 <= trimY + WALL_RELIEF.trimThickness / 2) depth = Math.max(depth, WALL_RELIEF.trim);
  if (y0 <= WALL_RELIEF.skirtingTop) depth = Math.max(depth, WALL_RELIEF.skirting);
  return depth;
}

/** A wall tile as a decal sees it: the world-to-tile matrix, its finish and its height. */
export interface DecalWallTile {
  /** World to the tile's own frame (inner face at z = -1.75 facing +Z, x along the wall, centred; a tile is 4 m long). */
  toLocal: THREE.Matrix4;
  style: ReliefStyle;
  height: number;
}

/** One decal quad in the prop's local frame: its centre, its size and its roll. The quad lies at `at(x, y, 0, 0, PI, roll)`. */
export interface DecalStamp {
  x: number;
  y: number;
  width: number;
  height: number;
  roll: number;
}

/**
 * Where a wall decal stands. `offset` is how far in front of the prop's origin plane (along the prop's local -Z, into the
 * room) the quad must sit to be 0.004 m in front of the wall's relief. `shiftX`/`shiftY` slide it sideways along the wall
 * (in the prop's frame) so it clears a pilaster instead of floating over it.
 */
export interface DecalPlacement {
  offset: number;
  shiftX: number;
  shiftY: number;
}

export type WallDecalLookup = (stamp: DecalStamp) => DecalPlacement | null;

/** Clearance a decal keeps in front of the frontmost relief under it (spec level-kit "Wall decals sit in front of the wall's relief"). */
export const DECAL_STANDOFF = 0.004;

const WALL_FACE_Z = -2 + WALL_T;

/**
 * The lookup for wall decals of a prop placed with `propMatrix`, on the wall tiles of its room: each stamp is found on
 * the tile it lies on, stood 0.004 m in front of the frontmost relief under it, and slid clear of pilasters. A stamp on
 * no tile, or facing away from the tile, returns null (the caller keeps its own standoff).
 */
export function wallDecalLookup(tiles: readonly DecalWallTile[], propMatrix: THREE.Matrix4): WallDecalLookup {
  const normal = V(0, 0, -1).transformDirection(propMatrix);
  const inv = propMatrix.clone().invert();
  return (st) => {
    const m = propMatrix.clone().multiply(at(st.x, st.y, 0, 0, Math.PI, st.roll));
    const centre = V(0, 0, 0).applyMatrix4(m);
    for (const t of tiles) {
      const c = centre.clone().applyMatrix4(t.toLocal);
      if (Math.abs(c.x) > 2 || Math.abs(c.z - WALL_FACE_Z) > 0.35) continue;
      if (normal.clone().transformDirection(t.toLocal).z < 0.7) continue;
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const q = V((a * st.width) / 2, (b * st.height) / 2, 0).applyMatrix4(m).applyMatrix4(t.toLocal);
        x0 = Math.min(x0, q.x);
        x1 = Math.max(x1, q.x);
        y0 = Math.min(y0, q.y);
        y1 = Math.max(y1, q.y);
      }
      let depth = wallReliefDepth(t.style, t.height, y0, y1);
      // Pilasters stand at every tile end, and the next tile's ends at x = 2 .. 2.22.
      const spans: Array<[number, number]> = [...pilasterSpans(t.style, 4), [2, 2 + WALL_RELIEF.pilasterWidth]];
      let shift = 0;
      for (let pass = 0; pass < 4; pass++) {
        const hit = spans.find(([a, b]) => x1 + shift > a + 1e-6 && x0 + shift < b - 1e-6);
        if (!hit) break;
        const left = hit[0] - (x1 + shift) - 0.01;
        const right = hit[1] - (x0 + shift) + 0.01;
        // Slide the way that keeps the stamp's centre on this tile, the shorter way when both do.
        const mid = c.x + shift;
        const leftOk = Math.abs(mid + left) <= 2;
        const rightOk = Math.abs(mid + right) <= 2;
        shift += leftOk && (!rightOk || Math.abs(left) <= Math.abs(right)) ? left : right;
      }
      if (spans.some(([a, b]) => x1 + shift > a + 1e-6 && x0 + shift < b - 1e-6)) {
        shift = 0; // no room between the pilasters: the whole stamp stands in front of them
        depth = Math.max(depth, WALL_RELIEF.pilaster);
      }
      // Tile x in the prop's frame.
      const axis = V(1, 0, 0).transformDirection(t.toLocal.clone().invert()).transformDirection(inv);
      return { offset: depth + DECAL_STANDOFF - (c.z - WALL_FACE_Z), shiftX: axis.x * shift, shiftY: axis.y * shift };
    }
    return null;
  };
}

export interface WallOptions {
  length: number;
  breakfast?: boolean;
  /** Real windows: the first floodlight of this run of glass flickers now and then (exterior-ocean spec). */
  flicker?: boolean;
  height: number;
  /** Back slab depth behind the face. */
  depth?: number;
  /** Pilaster at the -X end (rooms put one at every tile's left end). */
  pilaster?: boolean;
  /** Cable tray with sagging cables near the top. */
  cables?: boolean;
  /** Area palette (kit/palettes.ts); omitted = dark panels and steel trim. */
  pal?: ResolvedPalette;
  /** Window head height (m); default `WINDOW_HEAD`. A tall window's runs nearly to the ceiling. */
  head?: number;
}

/** Back slab, skirting and trim common to every wall style. */
function wallBase(pb: PieceBuilder, m: Materials, rng: Rng, f: THREE.Matrix4, o: WallOptions, backing: THREE.Material): void {
  const L = o.length;
  const h = o.height;
  const depth = o.depth ?? 0.12;
  const trim = o.pal?.trim ?? m.steel;
  pb.add(slab(L, h + 0.1, depth), backing, inFrame(f, 0, h / 2 - 0.05, -depth / 2));
  baseboard(pb, f, L, WALL_RELIEF.skirtingTop, WALL_RELIEF.skirting, o.pal?.metal ?? m.steelBrushed);
  pb.add(slab(L, 0.06, WALL_RELIEF.trim), trim, inFrame(f, 0, wallTrimY(h), WALL_RELIEF.trim / 2));
  keepoutIn(pb, f, 0, wallTrimY(h), WALL_RELIEF.trim / 2, L, 0.06, WALL_RELIEF.trim);
  if (o.pilaster) pilaster(pb, trim, f, -L / 2 + 0.11, h);
  if (o.cables) {
    const trayY = Math.min(h, 3.2) - 0.55;
    cableTray(pb, m, rng, f, L, trayY, 0.3);
    keepoutIn(pb, f, 0, trayY - 0.1, 0.15, L, 0.25, 0.3); // tray plus sagging cables
  }
}

function pilaster(pb: PieceBuilder, trim: THREE.Material, f: THREE.Matrix4, x: number, h: number): void {
  const rib = new SurfaceProfile();
  const depth = WALL_RELIEF.pilaster;
  rib.panel(x, h / 2, WALL_RELIEF.pilasterWidth, h, 0, [
    [0, depth - 0.035, trim], [0.02, depth - 0.006, trim], [0.032, depth, trim],
    [0.042, depth, trim], [0.048, depth - 0.008, gasket],
  ], trim);
  keepoutIn(pb, f, x, h / 2, WALL_RELIEF.pilaster / 2, WALL_RELIEF.pilasterWidth, h, WALL_RELIEF.pilaster);
  for (let y = 0.45; y < h - 0.3; y += 0.65) {
    for (const dx of [-0.038, 0.038]) rib.fastener(x + dx, y, depth - 0.007, 0.014);
  }
  rib.build(pb, f);
}

/** Tray with three sagging cables (seeded sag). */
export function cableTray(pb: PieceBuilder, m: Materials, rng: Rng, f: THREE.Matrix4, L: number, y: number, out: number): void {
  pb.add(slab(L, 0.025, out, 0.5), m.grating, inFrame(f, 0, y, out / 2));
  for (let c = 0; c < 3; c++) {
    const z = 0.08 + c * 0.08;
    const sag = 0.08 + rng.range(0, 0.12);
    const a = -L / 2 + 0.1;
    const b = L / 2 - 0.1;
    const pts = [V(a, y + 0.02, z), V(a + L * 0.25, y - sag * 0.75, z), V(0, y - sag, z), V(b - L * 0.25, y - sag * 0.75, z), V(b, y + 0.02, z)];
    pb.add(pipe(pts.map((p) => p.applyMatrix4(f)), 0.012 + c * 0.005, 1, 6), m.cable);
  }
}

/** Plain wall: consistent plates with clean horizontal seams. */
export function plainWall(pb: PieceBuilder, m: Materials, rng: Rng, f: THREE.Matrix4, o: WallOptions): void {
  wallBase(pb, m, rng, f, o, o.pal?.wallMain ?? m.paintDark);
  const L = o.length;
  const h = o.height;
  const mat = o.pal?.wallMain ?? m.paintDark;
  const plates = new SurfaceProfile();
  const high = new SurfaceProfile();
  const rows = h > 3.4 ? [0.3, 1.45, 2.7, 3.7] : [0.3, 1.45, 2.6];
  while (h > 5.0 && rows[rows.length - 1]! + 1.25 < h - 0.3) rows.push(rows[rows.length - 1]! + 1.25);
  for (let i = 0; i < rows.length; i++) {
    const y0 = rows[i]!;
    const y1 = Math.min(rows[i + 1] ?? h - 0.1, h - 0.1);
    if (y1 - y0 < 0.3) continue;
    wallPlate(y0 > 4 ? high : plates, 0, (y0 + y1) / 2, L - 0.3, y1 - y0 - 0.06, WALL_RELIEF.plate, mat);
    if (i === 1) chairRail(plates, L, y0, WALL_RELIEF.plate, o.pal?.trim ?? m.steel, mat.userData?.surface === 'wall');
  }
  plates.build(pb, f);
  high.build(pb, f);
}

/** Panelled wall in ~2 m bays: consistent lower panels, upper accent panels, ribs at bay ends. */
export function panelWall(pb: PieceBuilder, m: Materials, rng: Rng, f: THREE.Matrix4, o: WallOptions): void {
  wallBase(pb, m, rng, f, o, m.black);
  const lower = o.pal?.wallMain ?? m.paintDark;
  const upper = o.pal?.wallAlt ?? m.paintTeal;
  const plates = new SurfaceProfile();
  const high = new SurfaceProfile();
  chairRail(plates, o.length, 1.345, WALL_RELIEF.panel, o.pal?.trim ?? m.steel, false);
  const L = o.length;
  const h = o.height;
  const bays = Math.max(1, Math.round(L / 2));
  const bayW = L / bays;
  for (let b = 0; b < bays; b++) {
    const xc = -L / 2 + bayW * (b + 0.5);
    const pw = bayW / 2 - 0.1;
    for (const dx of [-bayW / 4, bayW / 4]) {
      const x = xc + dx;
      wallPlate(plates, x, 0.815, pw, 0.99, WALL_RELIEF.panel, lower);
      wallPlate(plates, x, 1.925, pw, 1.09, WALL_RELIEF.panel, upper);
      if (h > 3.4) {
        let y = 2.65;
        let band = 0;
        while (y < h - 0.35) {
          const bh = Math.min(1.2, h - 0.15 - y);
          if (bh < 0.3) break;
          wallPlate(y > 4 ? high : plates, x, y + bh / 2, pw, bh, WALL_RELIEF.panel, band % 2 === 0 ? lower : upper);
          y += bh + 0.12;
          band++;
        }
      }
    }
    if (b > 0) pilaster(pb, o.pal?.trim ?? m.steel, f, -L / 2 + bayW * b, h);
  }
  plates.build(pb, f);
  high.build(pb, f);
}

let oceanGlassMat: THREE.MeshPhysicalMaterial | null = null;
/**
 * Thick pressure glass onto black water: barely tinted and only faintly reflective, so the room's
 * lights don't lay a grey film over the ocean (the shared `glass` is for lit interior partitions).
 */
function oceanGlass(): THREE.MeshPhysicalMaterial {
  oceanGlassMat ??= new THREE.MeshPhysicalMaterial({
    name: 'ocean-glass',
    ...pressureGlassFinish(),
    color: 0x0b1418,
    roughness: 0.24,
    metalness: 0,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.35,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return oceanGlassMat;
}

/** What a window wall looks onto: the shared ocean, or a sanity screen mounted over the glass. */
export type WindowView = 'ocean' | 'screen';

/**
 * Window wall: low wall, glass, header, mullions. Nothing is built outside the glass: the ocean,
 * seabed and floodlights belong to the station-wide exterior (render/fx/exterior.ts), which reads
 * the `ocean-zone` marker left here. A `screen` view mounts a sanity screen instead and leaves no
 * marker, so no ocean life or floodlight is placed behind it (openspec change overhaul-exterior-ocean).
 */
export function windowWall(pb: PieceBuilder, m: Materials, f: THREE.Matrix4, o: WallOptions, view: WindowView = 'ocean'): void {
  const L = o.length;
  const h = o.height;
  const sill = WINDOW_SILL;
  const head = o.head ?? WINDOW_HEAD;
  const trim = o.pal?.trim ?? m.steel;
  pb.add(slab(L, sill + 0.1, 0.12), m.black, inFrame(f, 0, sill / 2 - 0.05, -0.06));
  pb.add(slab(L, h - head + 0.1, 0.12), m.black, inFrame(f, 0, (h + head) / 2 + 0.05, -0.06));
  baseboard(pb, f, L, WALL_RELIEF.skirtingTop, WALL_RELIEF.skirting, o.pal?.metal ?? m.steelBrushed);
  const apron = new SurfaceProfile();
  wallPlate(apron, 0, 0.58, L - 0.1, 0.48, WALL_RELIEF.panel, o.pal?.wallMain ?? m.paintDark);
  apron.build(pb, f);
  pb.add(rounded(L, 0.14, 0.3, 0.03), trim, inFrame(f, 0, sill - 0.02, 0.06));
  pb.add(rounded(L, 0.18, 0.3, 0.03), trim, inFrame(f, 0, head + 0.06, 0.06));
  const mullions = Math.max(2, Math.round(L / 2) + 1);
  for (let i = 0; i < mullions; i++) {
    const x = -L / 2 + 0.07 + ((L - 0.14) * i) / (mullions - 1);
    pb.add(rounded(0.14, head - sill, 0.24, 0.03), trim, inFrame(f, x, (head + sill) / 2, 0.02));
  }
  if (view === 'ocean') {
    pressureFrame(pb, m, f, L, sill + 0.05, head - 0.03, mullions, trim);
    oceanPane(pb, f, L, sill, head, o.flicker === true);
  }
  else {
    const glass = pb.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(L, head - sill), m.glass));
    glass.applyMatrix4(inFrame(f, 0, (head + sill) / 2, -0.04));
    glass.renderOrder = 3;
    sanityScreen(pb, m, f, { length: L, sill, head, mullions, breakfast: o.breakfast === true }, inFrame);
  }
}

export function oceanPane(pb: PieceBuilder, f: THREE.Matrix4, width: number, sill: number, head: number, flicker: boolean, recess = 0.04): void {
  const glass = pb.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(width, head - sill), oceanGlass()));
  glass.applyMatrix4(inFrame(f, 0, (head + sill) / 2, -recess));
  glass.renderOrder = 3;
  // Marker consumed by Level.buildRoom: ocean life per room, floodlights and rocks station-wide.
  const zone = new THREE.Object3D();
  zone.name = 'ocean-zone';
  zone.userData['oceanZone'] = { width, depth: 9, flicker };
  zone.applyMatrix4(inFrame(f, 0, (head + sill) / 2, 0));
  pb.dynamic(zone);
}

/** Light housing (the loader adds the glowing diffuser for claimed slots). */
export function ceilingHousing(pb: PieceBuilder, m: Materials, x: number, y: number, z: number, ry = 0, trim: THREE.Material = m.steel): void {
  lightTray(pb, at(x, y, z, 0, ry), 1.2, 0.24, trim, m.steelBrushed, m.steelDark);
}

/** Pipe run between points with flanges every `flangeEvery` m and hangers to `ceilingY`. */
export function pipeRun(pb: PieceBuilder, m: Materials, points: THREE.Vector3[], r: number, mat: THREE.Material, ceilingY: number | null, flangeEvery = 2, trim: THREE.Material = m.steel): void {
  const curve = new THREE.CatmullRomCurve3(points);
  // Keep the ends open where bays meet. A straight run needs only two rings.
  if (points.length === 2) pb.add(new THREE.TubeGeometry(curve, 1, r, 20, false), mat);
  else pb.add(pipe(points, r, 1, 16), mat);
  const len = curve.getLength();
  const n = Math.max(1, Math.floor(len / flangeEvery));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    pipeUnion(pb, p, tan, r, trim);
    if (points.length === 2 && len / n > 5 * r) {
      pipeBands(pb, p.clone().addScaledVector(tan, r * 1.45), tan, r);
    }
    if (ceilingY !== null) {
      const anchor = curve.getPointAt(u - Math.min(0.15 / n, 0.75 * r / len));
      hanger(pb, anchor, ceilingY, r, trim);
    }
  }
}

/** Grid of bolts on a face (merged later, so they cost no draw calls). */
export function bolts(pb: PieceBuilder, m: Materials, f: THREE.Matrix4, xs: number[], ys: number[], z: number, trim: THREE.Material = m.steel): void {
  for (const x of xs) for (const y of ys) pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 6), trim, inFrame(f, x, y, z, Math.PI / 2, 0, 0));
}
