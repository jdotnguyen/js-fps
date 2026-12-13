import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { commonsFinish } from './commonsHall.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { resolvePalette } from './palettes.ts';
import { PieceBuilder, WALL_INSET, WALL_T, boolParam, numParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';
import { Rng } from '../../core/rng.ts';
import { slab } from './shapes.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** The high window in world terms (the Commons floor is y = 0; the shared wall edge is z = 10). */
export const UD_COMMONS_WINDOW = { x: 31.85, z: 10, sill: 2.88, head: 3.72, width: 1.32 } as const;
/** Half width of the opening, and the frame band around it (m). */
const HOLE_HALF = UD_COMMONS_WINDOW.width / 2;
const BAND = 0.08;

type Rect = [x0: number, x1: number, y0: number, y1: number];

/** The parts of rectangle `r` outside rectangle `hole` (both [x0, x1, y0, y1]). */
function around(r: Rect, hole: Rect): Rect[] {
  const [x0, x1, y0, y1] = r;
  const [hx0, hx1, hy0, hy1] = hole;
  if (hx1 <= x0 || hx0 >= x1 || hy1 <= y0 || hy0 >= y1) return [r];
  const out: Rect[] = [];
  if (hy0 > y0) out.push([x0, x1, y0, hy0]);
  if (hy1 < y1) out.push([x0, x1, hy1, y1]);
  const ly0 = Math.max(y0, hy0);
  const ly1 = Math.min(y1, hy1);
  if (hx0 > x0) out.push([x0, hx0, ly0, ly1]);
  if (hx1 < x1) out.push([hx1, x1, ly0, ly1]);
  return out.filter(([a, b, c, d]) => b - a > 1e-3 && d - c > 1e-3);
}

/** A slab filling rect `r` in the wall plane, `depth` thick, centred at `z`. */
function rectSlab(pb: PieceBuilder, mat: THREE.Material, r: Rect, z: number, depth: number): void {
  const [x0, x1, y0, y1] = r;
  pb.add(slab(x1 - x0, y1 - y0, depth), mat, at((x0 + x1) / 2, (y0 + y1) / 2, z));
}

function roundedRect(path: THREE.Path, hw: number, hh: number, r: number): void {
  path.moveTo(-hw + r, -hh);
  path.lineTo(hw - r, -hh);
  path.quadraticCurveTo(hw, -hh, hw, -hh + r);
  path.lineTo(hw, hh - r);
  path.quadraticCurveTo(hw, hh, hw - r, hh);
  path.lineTo(-hw + r, hh);
  path.quadraticCurveTo(-hw, hh, -hw, hh - r);
  path.lineTo(-hw, -hh + r);
  path.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
}

/** A rounded-rectangle ring (window frame), `depth` thick from z = 0 toward +z. */
function frameRing(hw: number, hh: number, band: number, radius: number, depth: number): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  roundedRect(outer, hw + band, hh + band, radius + band);
  const inner = new THREE.Path();
  roundedRect(inner, hw, hh, radius);
  outer.holes.push(inner);
  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 5 });
}

/** Line the opening's sides through the wall, from z0 to z1. */
function reveal(pb: PieceBuilder, mat: THREE.Material, hole: Rect, z0: number, z1: number): void {
  const [x0, x1, y0, y1] = hole;
  const d = z1 - z0;
  const z = (z0 + z1) / 2;
  const t = 0.02;
  pb.add(slab(x1 - x0 + 2 * t, t, d), mat, at((x0 + x1) / 2, y0 - t / 2, z));
  pb.add(slab(x1 - x0 + 2 * t, t, d), mat, at((x0 + x1) / 2, y1 + t / 2, z));
  pb.add(slab(t, y1 - y0, d), mat, at(x0 - t / 2, (y0 + y1) / 2, z));
  pb.add(slab(t, y1 - y0, d), mat, at(x1 + t / 2, (y0 + y1) / 2, z));
}

/** Colliders for a wall tile with a pane: solid around the opening, a glass box across it. */
function paneWallSolids(pb: PieceBuilder, h: number, hole: Rect): void {
  for (const [x0, x1, y0, y1] of around([-2, 2, 0, h], hole)) pb.solid(x0, y0, -2, x1, y1, -2 + WALL_T);
  pb.solid(hole[0], hole[2], -2, hole[1], hole[3], -2 + WALL_T, undefined, 'glass');
}

function windowGlass(pb: PieceBuilder, mat: THREE.Material, hole: Rect, z: number, name: string): THREE.Mesh {
  const [x0, x1, y0, y1] = hole;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat);
  glass.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  glass.renderOrder = 3;
  glass.name = name;
  pb.dynamic(glass);
  return glass;
}

// ------------------------------------------------------------------ grime on the landing's pane

let grimeMat: THREE.MeshStandardMaterial | null = null;

/** Condensation and handling grime, heavy at the rounded edges and clear in the middle (the window-seat painting). */
function grimeMaterial(): THREE.MeshStandardMaterial {
  if (grimeMat) return grimeMat;
  const w = 256;
  const h = 160;
  const rng = new Rng('ud-window-grime');
  const px = new Uint8Array(w * h * 4);
  const alpha = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Distance in from the rounded edge, 0 at the edge, 1 well inside.
      const u = Math.min(x, w - 1 - x) / (w * 0.16);
      const v = Math.min(y, h - 1 - y) / (h * 0.2);
      const cx = Math.max(0, 1 - u);
      const cy = Math.max(0, 1 - v);
      const edge = Math.min(1, Math.hypot(cx, cy));
      // The lower edge gathers more: condensation runs down and dries there.
      const low = y > h * 0.72 ? ((y - h * 0.72) / (h * 0.28)) * 0.35 : 0;
      alpha[y * w + x] = Math.min(1, edge * edge * 0.85 + low) * 0.78;
    }
  }
  // Fine speckle over the whole pane, denser near the edges.
  for (let k = 0; k < 2600; k++) {
    const x = rng.int(0, w - 1);
    const y = rng.int(0, h - 1);
    const i = y * w + x;
    alpha[i] = Math.min(0.85, alpha[i]! + rng.range(0.06, 0.22));
  }
  // Drip runs from the top edge and smears from hands at the sill.
  for (let k = 0; k < 34; k++) {
    const x0 = rng.int(4, w - 5);
    const len = rng.int(8, Math.round(h * 0.55));
    const top = rng.chance(0.7) ? rng.int(0, 10) : rng.int(0, h - len - 1);
    let x = x0;
    for (let y = top; y < Math.min(h, top + len); y++) {
      if (rng.chance(0.1)) x += rng.chance(0.5) ? 1 : -1;
      x = Math.max(0, Math.min(w - 1, x));
      const fade = 1 - (y - top) / len;
      alpha[y * w + x] = Math.min(0.8, alpha[y * w + x]! + 0.28 * fade);
      if (x + 1 < w) alpha[y * w + x + 1] = Math.min(0.8, alpha[y * w + x + 1]! + 0.12 * fade);
    }
  }
  for (let i = 0; i < w * h; i++) {
    const a = Math.round(alpha[i]! * 255);
    px[i * 4] = a;
    px[i * 4 + 1] = a;
    px[i * 4 + 2] = a;
    px[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(px, w, h);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  grimeMat = new THREE.MeshStandardMaterial({
    name: 'ud-window-grime', color: 0x8f8574, roughness: 0.92, metalness: 0,
    alphaMap: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  return grimeMat;
}

let recessMat: THREE.MeshStandardMaterial | null = null;
/** What Episode 1 sees through the window: an unlit stair landing, too dark to read. */
function recessMaterial(): THREE.MeshStandardMaterial {
  recessMat ??= new THREE.MeshStandardMaterial({ name: 'ud-window-recess', color: 0x0b0d0e, roughness: 0.82, metalness: 0.1 });
  return recessMat;
}

// ------------------------------------------------------------------ the Commons side of the window

/**
 * The Commons' north wall tile (`wall_commons`) with the high window cut into it. `x` is the opening's centre along the
 * tile (default -0.15 on `8,3,n`), `backed` closes the far side with a dark recess where the level has no `U10`.
 */
function commonsWindowWall(p: PieceParams, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const h = numParam(p, 'height', 4);
  const cx = numParam(p, 'x', UD_COMMONS_WINDOW.x - 32);
  const sill = numParam(p, 'sill', UD_COMMONS_WINDOW.sill);
  const head = numParam(p, 'head', UD_COMMONS_WINDOW.head);
  const hole: Rect = [cx - HOLE_HALF, cx + HOLE_HALF, sill, head];
  const outer: Rect = [hole[0] - BAND, hole[1] + BAND, sill - BAND, head + BAND];
  const { cream, green } = commonsFinish(m);
  const screw = new THREE.CylinderGeometry(0.016, 0.018, 0.008, 6);

  for (const r of around([-2, 2, -0.05, h + 0.05], hole)) rectSlab(pb, m.steelDark, r, -1.89, 0.22);
  for (const s of [-1, 1]) {
    const x = s;
    const w = 1.992;
    const face = -1.75;
    pb.add(rounded(w, 2.396, 0.036, 0.009, 1), cream, at(x, 1.198, face - 0.018));
    const upper: Rect = [x - w / 2, x + w / 2, 2.404, h];
    const cut = around(upper, hole);
    if (cut.length === 1 && cut[0] === upper) pb.add(rounded(w, h - 2.404, 0.036, 0.009, 1), cream, at(x, (h + 2.404) / 2, face - 0.018));
    else for (const r of cut) rectSlab(pb, cream, r, face - 0.018, 0.036);
    pb.add(slab(w, 0.55, 0.02), green, at(x, 0.28, face + 0.009));
    pb.add(slab(w, 0.11, 0.028), m.steelDark, at(x, 0.055, face + 0.012));
    pb.add(slab(w, 0.018, 0.027), m.steelBrushed, at(x, 0.556, face + 0.012));
    for (const edge of [-1, 1]) for (const y of [0.617, 1.48, 2.34, 2.46, h - 0.11]) {
      const sx = x + edge * (w / 2 - 0.056);
      if (sx > outer[0] - 0.03 && sx < outer[1] + 0.03 && y > outer[2] - 0.03 && y < outer[3] + 0.03) continue;
      pb.add(screw, m.steelDark, at(sx, y, face + 0.004, PI / 2));
    }
  }
  pb.add(slab(4, 0.085, 0.074), m.woodPanel, at(0, h - 0.043, -1.715));

  // The opening: a dark steel reveal through the tile, a green enamel frame with a brushed bead, and an oak sill.
  reveal(pb, m.steelDark, hole, -2 + WALL_INSET, -1.75);
  const hw = HOLE_HALF;
  const hh = (head - sill) / 2;
  pb.add(frameRing(hw, hh, BAND, 0.06, 0.045), green, at(cx, (sill + head) / 2, -1.752));
  pb.add(frameRing(hw - 0.012, hh - 0.012, 0.016, 0.05, 0.012), m.steelBrushed, at(cx, (sill + head) / 2, -1.71));
  pb.add(rounded(hw * 2 + 2 * BAND + 0.06, 0.04, 0.075, 0.012, 1), m.woodPanel, at(cx, sill - BAND - 0.02, -1.715));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    pb.add(screw, m.steelBrushed, at(cx + sx * (hw + BAND / 2), (sill + head) / 2 + sy * (hh + BAND / 2), -1.705, PI / 2));
  }
  windowGlass(pb, m.glass, hole, -1.9, 'commons_high_window_glass');
  if (boolParam(p, 'backed', false)) {
    // Nothing is built behind it in this level: close it with a dark landing wall just inside the edge.
    pb.add(new THREE.PlaneGeometry(hole[1] - hole[0], hole[3] - hole[2]), recessMaterial(), at(cx, (sill + head) / 2, -1.996));
    // A handrail's dull line across the dark, as from the landing beyond.
    pb.add(cylinderBetween(V(hole[0], sill + 0.22, -1.99), V(hole[1], sill + 0.05, -1.99), 0.012, 6), m.steelDark);
  }

  paneWallSolids(pb, h, hole);
  pb.keepout({ min: [outer[0], outer[2] - 0.06, -1.75], max: [outer[1], outer[3], -1.69] });
  pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
  return pb.build();
}

// ------------------------------------------------------------------ U10's side of the window

/**
 * The landing's south wall (`8,2,s` of `U10`, a sunken room whose pieces start 2 m below deck): the palette's wall
 * with the same opening, seen from behind. `x` is the opening's centre along this tile (it is turned 180 degrees, so
 * +0.15 here is world x 31.85); `sill` and `head` are from the piece's floor (0.88 and 1.72 above the landing).
 */
export function landingWindowWall(p: PieceParams, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const pal = resolvePalette(p, m);
  const h = numParam(p, 'height', 5.2);
  const cx = numParam(p, 'x', 32 - UD_COMMONS_WINDOW.x);
  const sill = numParam(p, 'sill', 0.88);
  const head = numParam(p, 'head', 1.72);
  const hole: Rect = [cx - HOLE_HALF, cx + HOLE_HALF, sill, head];
  const band = 0.12;
  const outer: Rect = [hole[0] - band, hole[1] + band, sill - band, head + band];
  const face = -2 + WALL_T;
  const depth = WALL_T - WALL_INSET;
  const bodyZ = -2 + WALL_INSET + depth / 2;

  // Body: upper paint and a darker wainscot below a rail, both cut by the opening.
  const dado = 0.55;
  for (const r of around([-2, 2, dado, h + 0.05], hole)) rectSlab(pb, pal.wallMain, r, bodyZ, depth);
  rectSlab(pb, pal.wallAlt, [-2, 2, -0.05, dado], bodyZ, depth);
  pb.add(rounded(4, 0.06, 0.05, 0.012, 1), pal.trim, at(0, dado, face + 0.02));
  pb.add(slab(4, 0.12, 0.03), m.steelDark, at(0, 0.06, face + 0.015));
  // Seams on the plating, and the deck line where the upper flight lands.
  for (const x of [-1.33, 1.33]) {
    for (const r of around([x - 0.006, x + 0.006, dado + 0.03, h], [outer[0], outer[1], outer[2], outer[3]])) rectSlab(pb, m.steelDark, r, face + 0.003, 0.006);
  }
  pb.add(rounded(4, 0.05, 0.04, 0.01, 1), pal.trim, at(0, 2.0, face + 0.015));

  // The opening: a deep gunmetal reveal, a bolted dark frame with rounded corners, and a sill to lean on.
  reveal(pb, m.steelDark, hole, -2 + WALL_INSET, face);
  const hw = HOLE_HALF;
  const hh = (head - sill) / 2;
  const cy = (sill + head) / 2;
  pb.add(frameRing(hw, hh, band, 0.09, 0.055), m.steelDark, at(cx, cy, face - 0.002));
  pb.add(frameRing(hw, hh, 0.018, 0.09, 0.07), m.black, at(cx, cy, face - 0.01));
  const bolt = new THREE.CylinderGeometry(0.014, 0.014, 0.016, 6);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = cx - hw - band / 2 + ((2 * hw + band) * i) / (n - 1);
    for (const y of [sill - band / 2, head + band / 2]) pb.add(bolt, m.steelBrushed, at(x, y, face + 0.06, PI / 2));
  }
  for (const s of [-1, 1]) for (const y of [cy - 0.2, cy + 0.2]) pb.add(bolt, m.steelBrushed, at(cx + s * (hw + band / 2), y, face + 0.06, PI / 2));
  pb.add(rounded(2 * hw + 0.3, 0.05, 0.16, 0.012, 1), m.steelBrushed, at(cx, sill - band - 0.025, face + 0.08));
  for (const s of [-1, 1]) pb.add(slab(0.03, 0.12, 0.12), m.steelDark, at(cx + s * (hw - 0.05), sill - band - 0.11, face + 0.06));
  pb.solid(cx - hw - 0.15, sill - band - 0.05, face, cx + hw + 0.15, sill - band, face + 0.16);
  // A small plate under the sill, as the station marks its viewing ports.
  pb.add(rounded(0.36, 0.09, 0.012, 0.006, 1), m.steelBrushed, at(cx, sill - band - 0.22, face + 0.006));
  pb.add(slab(0.3, 0.03, 0.004), m.black, at(cx, sill - band - 0.22, face + 0.013));
  windowGlass(pb, grimeMaterial(), hole, face - 0.03, 'landing_window_grime');

  paneWallSolids(pb, h, hole);
  pb.keepout({ min: [outer[0], outer[2] - 0.3, face], max: [outer[1], outer[3], face + 0.16] });
  pb.socket('wall_center', [-1.2, 1.4, face], [0, 0, 1], 'wall');
  return pb.build();
}

/** Episode 1 looks into a recess. Episode 4 uses the same opening with the landing behind it. */
export const COMMONS_WINDOW: PieceDef = {
  id: 'wall_commons_window', family: 'structure', footprint: [1, 1],
  generate: (p, _rng, m) => commonsWindowWall(p, m),
};
