import * as THREE from 'three';
import { createBeamConeGeometry, createExteriorBeamMaterial } from '../../render/fx/exterior.ts';
import { at, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { PieceBuilder, numParam, strParam, type BoxSpec, type PieceDef, type SurfaceMaterial, type Vec3 } from './types.ts';

/**
 * Episode 3 Conservatory: the 60 m ocean-glass arboretum dome (`conservatory_dome`, openspec ep03-conservatory-overhaul
 * D1-D4) and the pieces around it (the lift lobby's deck indicator, D8; the vestibule pressure lock and the Skybridge
 * airlock dressing, task 3.6).
 *
 * Piece space: the origin is the dome's centre at deck level (world (4, 32, -40)); +z is south. The room is sunken
 * (`floorY` -1.2):
 * - a 4 m grate walkway ring (radius 26-30 m) at deck level, so every doorway opens onto it;
 * - the forest floor 1.2 m below (soil, with stone paths and a clearing), reached by five stepped ramps (south entry,
 *   lift lobby, console, tank, north exit). The walkway is higher than a jump reaches, so the ramps are the way back up;
 * - a handrail that looks 1 m tall but collides only as a low kerb a standing jump clears (D4);
 * - a glass ring: a 4.5 m knee wall of glass panes and ribs with three doorways, under a glass cap to the crown at 28 m;
 * - 8 `ocean-zone` markers around the ring (fish), and 10 `exterior-lamp` floodlights outside it with built beams.
 *
 * Colliders are axis-aligned boxes, so the round parts are rasterized into strips that never leave their annulus
 * (`annulusBoxes`): nothing but a doorway extends outside the 30 m circle.
 */

export const DOME_RADIUS = 30;
export const WALKWAY_INNER_RADIUS = 26;
export const WALKWAY_Y = 0;
export const FOREST_FLOOR_Y = -1.2;
export const DOME_HEIGHT = 28;
export const KNEE_WALL_HEIGHT = 4.5;
/** Glass wall collider band: radius WALL_INNER_RADIUS..DOME_RADIUS. */
export const WALL_INNER_RADIUS = 29.55;
const WALL_COLLIDER_HEIGHT = 5;
/** The handrail's collider: a kerb this tall on the walkway, under a standing jump's apex (D4). */
export const KERB_HEIGHT = 0.45;
export const KERB_OUTER_RADIUS = 26.4;
/** What the handrail looks like: top rail height above the walkway. */
export const RAIL_HEIGHT = 1.0;
/** How far a ramp runs inward from the walkway's inner edge, and its width. */
export const RAMP_RUN = 3.2;
export const RAMP_WIDTH = 2.4;
const RAMP_STEPS = 8;
/** Kept for the existing encounter: the old ring count of glass segments. */
export const DOME_SEGMENTS = 48;
/** Radius of the clearing's stone floor around the dome centre. */
export const CLEARING_RADIUS = 5.5;
/** The grow-light sun (D3): its disc's height above the walkway (over the canopy, under the oculus), radius and cone. */
export const SUN_Y = 24;
export const SUN_RADIUS = 1.8;
/** Half-angle (degrees) of the sun's shadow cone: the whole forest floor out to the walkway from SUN_Y. */
export const SUN_CONE = 52;
/** The ring fills (D3): shadowless lamps over the walkway, between the doorways, at this height. */
export const RING_FILL_ANGLES: readonly number[] = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 330];
export const RING_FILL_Y = 6.4;
/** Light slots the dome offers: the sun first, then one per ring fill. */
export const DOME_LIGHT_SLOTS = 1 + RING_FILL_ANGLES.length;
/** Fog for an additive material (the mist spray): it fades to nothing with distance instead of toward the fog colour. */
export const ADDITIVE_FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb *= 1.0 - fogFactor;
#endif`;
/** The dome glass's Fresnel reflection of the lit forest (linear colour), added after the lit colour, and its opacity. */
export const GLASS_SHEEN_FRAGMENT = /* glsl */ `
#include <opaque_fragment>
float glassFresnel = 0.04 + 0.96 * pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 5.0);
gl_FragColor.rgb += vec3(0.55, 0.46, 0.33) * glassFresnel;
gl_FragColor.a = clamp(gl_FragColor.a + 0.6 * glassFresnel, 0.0, 1.0);`;

export interface ConservatoryColliderSpec {
  readonly min: Vec3;
  readonly max: Vec3;
  readonly surface: SurfaceMaterial;
  /** `conservatory:<kind>[...]`; kinds: floor, path, walkway, wall, kerb, ramp, doorway, console, o2_tank, valve. */
  readonly tag: string;
}

export interface ConservatoryWaypoint {
  readonly id: string;
  readonly ring: 'perimeter' | 'forest' | 'clearing';
  readonly pos: Vec3;
}

/** A doorway through the glass ring: the gap in the wall and the deck-level landing joining it to the walkway. */
export interface DomeDoorway {
  readonly id: 'south' | 'north' | 'lobby';
  /** Angle around the ring, degrees: 0 south (+z), 90 east, 180 north, 345 the lift lobby. */
  readonly angle: number;
  /** Where the wall stays open (piece space). */
  readonly gap: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** The walkway's extension out to the room edge at deck level (piece space). */
  readonly landing: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const DOME_DOORWAYS: readonly DomeDoorway[] = [
  // D_S02_C01 (world x 2..6 at z -10): its frame seals the sides between the gap and the opening.
  { id: 'south', angle: 0, gap: { minX: -1.6, maxX: 1.6, minZ: 27, maxZ: 31 }, landing: { minX: -2, maxX: 2, minZ: 28, maxZ: 30 } },
  // D_C01_B01 (world x 2..6 at z -70).
  { id: 'north', angle: 180, gap: { minX: -1.6, maxX: 1.6, minZ: -31, maxZ: -27 }, landing: { minX: -2, maxX: 2, minZ: -30, maxZ: -28 } },
  // C00_lift_lobby's open arch (world x -6..-2 at z -10), inside the lobby's side walls.
  { id: 'lobby', angle: 345, gap: { minX: -9.75, maxX: -6.25, minZ: 27, maxZ: 31 }, landing: { minX: -10, maxX: -6, minZ: 27.5, maxZ: 30 } },
];

/** A ramp from the walkway down to the forest: `top` on the walkway's inner edge, `dir` the inward run (axis-aligned). */
export interface DomeRamp {
  readonly id: 'south' | 'lobby' | 'east' | 'west' | 'north';
  readonly top: readonly [number, number];
  readonly dir: readonly [number, number];
}

export const DOME_RAMPS: readonly DomeRamp[] = [
  { id: 'south', top: [0, 26], dir: [0, -1] },
  { id: 'lobby', top: [-8, Math.sqrt(26 * 26 - 64)], dir: [0, -1] },
  { id: 'east', top: [26, 0], dir: [-1, 0] },
  { id: 'west', top: [-26, 0], dir: [1, 0] },
  { id: 'north', top: [0, -26], dir: [0, 1] },
];

/** The machinery on the forest floor (piece space, feet on the soil), and the way each faces (yaw, radians, 0 = -Z). */
export const DOME_CONSOLE: { pos: Vec3; yaw: number } = { pos: [20.4, FOREST_FLOOR_Y, -3.8], yaw: Math.PI / 2 };
export const DOME_O2_MANIFOLD: { pos: Vec3; yaw: number } = { pos: [-20.4, FOREST_FLOOR_Y, -3.8], yaw: -Math.PI / 2 };
export const DOME_IRRIGATION_VALVE: { pos: Vec3; yaw: number } = { pos: [6.6, FOREST_FLOOR_Y, -3.0], yaw: -Math.PI / 2 };

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Box {
  min: Vec3;
  max: Vec3;
}

/** Subtract intervals [a, b] from a list of intervals. */
function subtract(runs: Array<[number, number]>, a: number, b: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const [u0, u1] of runs) {
    if (b <= u0 || a >= u1) {
      out.push([u0, u1]);
      continue;
    }
    if (a > u0) out.push([u0, a]);
    if (b < u1) out.push([b, u1]);
  }
  return out;
}

/**
 * Axis-aligned boxes inside the annulus rIn..rOut (rIn 0 for a disc) between heights y0..y1, minus `exclude`. Rows
 * (strips along x) cover |z| <= B and columns (strips along z) the rest, so the strips meet the circle at a slope of at
 * most 1. Each strip keeps only what lies inside the annulus over its whole width: no box leaves it.
 */
export function annulusBoxes(rIn: number, rOut: number, step: number, y0: number, y1: number, exclude: readonly Rect[] = [], minRun = 0.02): Box[] {
  const out: Box[] = [];
  const B = step * Math.ceil(rOut / Math.SQRT2 / step);
  const runsFor = (a: number, b: number): Array<[number, number]> => {
    const vmax2 = Math.max(a * a, b * b);
    const vmin2 = a <= 0 && b >= 0 ? 0 : Math.min(a * a, b * b);
    if (rOut * rOut <= vmax2) return [];
    const uo = Math.sqrt(rOut * rOut - vmax2);
    const ui = Math.sqrt(Math.max(0, rIn * rIn - vmin2));
    if (ui >= uo) return [];
    return ui <= 1e-9 ? [[-uo, uo]] : [[-uo, -ui], [ui, uo]];
  };
  // Rows: z in [-B, B].
  for (let a = -B; a < B - 1e-9; a += step) {
    const b = a + step;
    let runs = runsFor(a, b);
    for (const r of exclude) if (r.maxZ > a && r.minZ < b) runs = subtract(runs, r.minX, r.maxX);
    for (const [u0, u1] of runs) if (u1 - u0 >= minRun) out.push({ min: [u0, y0, a], max: [u1, y1, b] });
  }
  // Columns: x in [-B, B], only where |z| >= B.
  for (let a = -B; a < B - 1e-9; a += step) {
    const b = a + step;
    let runs: Array<[number, number]> = [];
    for (const [u0, u1] of runsFor(a, b)) {
      if (u0 < -B) runs.push([u0, Math.min(u1, -B)]);
      if (u1 > B) runs.push([Math.max(u0, B), u1]);
    }
    for (const r of exclude) if (r.maxX > a && r.minX < b) runs = subtract(runs, r.minZ, r.maxZ);
    for (const [u0, u1] of runs) if (u1 - u0 >= minRun) out.push({ min: [a, y0, u0], max: [b, y1, u1] });
  }
  return out;
}

/** Boxes over a grid of `step` cells where `inside(x, z)` holds at the cell centre, merged into runs along x. */
function rasterBoxes(rect: Rect, step: number, y0: number, y1: number, inside: (x: number, z: number) => boolean): Box[] {
  const out: Box[] = [];
  for (let z = rect.minZ; z < rect.maxZ - 1e-9; z += step) {
    let start: number | null = null;
    for (let x = rect.minX; x <= rect.maxX + 1e-9; x += step) {
      const hit = x < rect.maxX - 1e-9 && inside(x + step / 2, z + step / 2);
      if (hit && start === null) start = x;
      if (!hit && start !== null) {
        out.push({ min: [start, y0, z], max: [x, y1, z + step] });
        start = null;
      }
    }
  }
  return out;
}

/** Distance from p to segment a-b in the xz plane. */
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** The stone paths across the forest floor, as centre lines (piece space) and a width. */
export const DOME_PATHS: ReadonlyArray<{ from: readonly [number, number]; to: readonly [number, number]; width: number }> = [
  { from: [0, 22.8], to: [0, -22.8], width: 2.2 },
  { from: [22.8, 0], to: [-22.8, 0], width: 2.0 },
  { from: [-8, 21.5], to: [-3.2, 4.4], width: 1.6 },
];

const onPath = (x: number, z: number): boolean => Math.hypot(x, z) <= CLEARING_RADIUS || DOME_PATHS.some((p) => segDist(x, z, p.from[0], p.from[1], p.to[0], p.to[1]) <= p.width / 2);

/** A ramp's step boxes and its kerb gap (piece space). */
function rampFrame(r: DomeRamp): { toPiece: (lx: number, lz: number) => [number, number]; foot: [number, number] } {
  const [dx, dz] = r.dir;
  // Local frame: u runs inward along `dir` from the walkway edge, v across (right-hand of the run).
  const toPiece = (u: number, v: number): [number, number] => [r.top[0] + dx * u - dz * v, r.top[1] + dz * u + dx * v];
  return { toPiece, foot: toPiece(RAMP_RUN, 0) };
}

function rampBoxes(r: DomeRamp): Box[] {
  const { toPiece } = rampFrame(r);
  const out: Box[] = [];
  const rise = (WALKWAY_Y - FOREST_FLOOR_Y) / RAMP_STEPS;
  const tread = RAMP_RUN / RAMP_STEPS;
  // Step i rises to WALKWAY_Y - rise * (i + 1) and runs from just under the walkway (u = -0.3) to u = tread * (i + 1).
  for (let i = 0; i < RAMP_STEPS - 1; i++) {
    const [ax, az] = toPiece(-0.3, -RAMP_WIDTH / 2);
    const [bx, bz] = toPiece(tread * (i + 1), RAMP_WIDTH / 2);
    out.push({ min: [Math.min(ax, bx), FOREST_FLOOR_Y, Math.min(az, bz)], max: [Math.max(ax, bx), WALKWAY_Y - rise * (i + 1), Math.max(az, bz)] });
  }
  return out;
}

function rampGap(r: DomeRamp): Rect {
  const { toPiece } = rampFrame(r);
  const [ax, az] = toPiece(-0.6, -RAMP_WIDTH / 2 - 0.1);
  const [bx, bz] = toPiece(0.6, RAMP_WIDTH / 2 + 0.1);
  return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) };
}

/** Machinery footprints on the forest floor (piece space). */
function machineryBoxes(): ConservatoryColliderSpec[] {
  const place = (m: { pos: Vec3; yaw: number }, w: number, h: number, d: number, tag: string): ConservatoryColliderSpec => {
    // Footprints are symmetric enough to treat 90-degree yaws by swapping width and depth.
    const swap = Math.abs(Math.sin(m.yaw)) > 0.7;
    const hx = (swap ? d : w) / 2;
    const hz = (swap ? w : d) / 2;
    return { min: [m.pos[0] - hx, m.pos[1], m.pos[2] - hz], max: [m.pos[0] + hx, m.pos[1] + h, m.pos[2] + hz], surface: 'metal', tag };
  };
  return [
    place(DOME_CONSOLE, 2.0, 1.25, 1.0, 'conservatory:console'),
    place(DOME_O2_MANIFOLD, 2.4, 2.5, 1.2, 'conservatory:o2_tank'),
    place(DOME_IRRIGATION_VALVE, 0.7, 1.4, 0.7, 'conservatory:valve'),
  ];
}

/** Every collider of the dome (piece space). Pure, for tests. */
export function conservatoryDomeCollision(): ConservatoryColliderSpec[] {
  const out: ConservatoryColliderSpec[] = [];
  const push = (boxes: Box[], surface: SurfaceMaterial, tag: string): void => {
    boxes.forEach((b, i) => out.push({ min: b.min, max: b.max, surface, tag: `${tag}_${i}` }));
  };
  // Forest floor: soil over the whole disc (the walkway block sits on it beyond 26 m), stone paths and clearing 1 cm proud.
  push(annulusBoxes(0, DOME_RADIUS, 1.0, FOREST_FLOOR_Y - 0.4, FOREST_FLOOR_Y), 'soil', 'conservatory:floor');
  push(rasterBoxes({ minX: -24, maxX: 24, minZ: -24, maxZ: 24 }, 0.5, FOREST_FLOOR_Y - 0.1, FOREST_FLOOR_Y + 0.01, (x, z) => Math.hypot(x, z) < WALKWAY_INNER_RADIUS - 2.8 && onPath(x, z)), 'concrete', 'conservatory:path');
  // Walkway: a solid grate block from the forest floor to deck level, its inner face just under the retaining wall.
  push(annulusBoxes(25.7, DOME_RADIUS, 0.4, FOREST_FLOOR_Y, WALKWAY_Y), 'grate', 'conservatory:walkway');
  // Doorway landings at deck level (the only floor past the circle).
  for (const d of DOME_DOORWAYS) out.push({ min: [d.landing.minX, FOREST_FLOOR_Y, d.landing.minZ], max: [d.landing.maxX, WALKWAY_Y, d.landing.maxZ], surface: 'grate', tag: `conservatory:doorway_${d.id}` });
  // The lobby arch's jambs carry its side walls in to the glass.
  out.push({ min: [-10, WALKWAY_Y, 28.0], max: [-9.75, WALL_COLLIDER_HEIGHT, 30], surface: 'metal', tag: 'conservatory:doorway_lobby_jamb_w' });
  out.push({ min: [-6.25, WALKWAY_Y, 28.9], max: [-6, WALL_COLLIDER_HEIGHT, 30], surface: 'metal', tag: 'conservatory:doorway_lobby_jamb_e' });
  // Glass wall ring.
  push(annulusBoxes(WALL_INNER_RADIUS, DOME_RADIUS, 0.5, WALKWAY_Y, WALL_COLLIDER_HEIGHT, DOME_DOORWAYS.map((d) => d.gap)), 'metal', 'conservatory:wall');
  // Handrail kerb along the walkway's inner edge, open at each ramp.
  push(annulusBoxes(WALKWAY_INNER_RADIUS, KERB_OUTER_RADIUS, 0.4, WALKWAY_Y, WALKWAY_Y + KERB_HEIGHT, DOME_RAMPS.map(rampGap)), 'metal', 'conservatory:kerb');
  // Ramps down to the forest.
  for (const r of DOME_RAMPS) push(rampBoxes(r), 'grate', `conservatory:ramp_${r.id}`);
  out.push(...machineryBoxes());
  return out;
}

/** Patrol and verification waypoints (piece space): the walkway ring, the forest and the clearing. */
export function conservatoryDomeWaypoints(): ConservatoryWaypoint[] {
  const ring = (id: string, deg: number): ConservatoryWaypoint => {
    const a = (deg * Math.PI) / 180;
    return { id, ring: 'perimeter', pos: [Math.sin(a) * 28, WALKWAY_Y, Math.cos(a) * 28] };
  };
  const f = FOREST_FLOOR_Y;
  return [
    ring('entry_south', 0),
    ring('ring_se', 45),
    ring('ring_e', 90),
    ring('ring_ne_console', 135),
    ring('exit_north', 180),
    ring('ring_nw_tank', 225),
    ring('ring_w', 270),
    ring('ring_sw', 315),
    { id: 'forest_south', ring: 'forest', pos: [0, f, 12] },
    { id: 'clearing_center', ring: 'clearing', pos: [0, f, 0] },
    { id: 'forest_east', ring: 'forest', pos: [12, f, 0] },
    { id: 'forest_west', ring: 'forest', pos: [-12, f, 0] },
    { id: 'forest_north', ring: 'forest', pos: [0, f, -12] },
    { id: 'console_front', ring: 'forest', pos: [DOME_CONSOLE.pos[0] - 1.6, f, DOME_CONSOLE.pos[2]] },
    { id: 'tank_lure', ring: 'forest', pos: [DOME_O2_MANIFOLD.pos[0] + 1.8, f, DOME_O2_MANIFOLD.pos[2]] },
  ];
}

/**
 * Nav points for the fallback nav graph (D11; the grid fill stops at the spawn deck): a ring on the walkway, a 3 m grid
 * over the forest clear of the machinery, and a line down each ramp (steps under 0.4 m apart in height).
 */
export function conservatoryDomeNavPoints(): Vec3[] {
  const out: Vec3[] = [];
  for (let deg = 0; deg < 360; deg += 7.5) {
    const a = (deg * Math.PI) / 180;
    out.push([Math.sin(a) * 28, WALKWAY_Y, Math.cos(a) * 28]);
  }
  for (const d of DOME_DOORWAYS) out.push([(d.landing.minX + d.landing.maxX) / 2, WALKWAY_Y, (d.landing.minZ + d.landing.maxZ) / 2]);
  const machines = machineryBoxes();
  for (let x = -24; x <= 24; x += 3) {
    for (let z = -24; z <= 24; z += 3) {
      if (Math.hypot(x, z) > WALKWAY_INNER_RADIUS - 1.0) continue;
      if (machines.some((m) => x > m.min[0] - 0.8 && x < m.max[0] + 0.8 && z > m.min[2] - 0.8 && z < m.max[2] + 0.8)) continue;
      out.push([x, FOREST_FLOOR_Y + (onPath(x, z) ? 0.01 : 0), z]);
    }
  }
  for (const r of DOME_RAMPS) {
    const { toPiece } = rampFrame(r);
    for (const u of [-1.0, 0.8, 1.6, 2.4, RAMP_RUN + 0.8]) {
      const [x, z] = toPiece(u, 0);
      const y = u <= 0 ? WALKWAY_Y : u >= RAMP_RUN ? FOREST_FLOOR_Y : WALKWAY_Y - ((WALKWAY_Y - FOREST_FLOOR_Y) * Math.ceil((u / RAMP_RUN) * RAMP_STEPS)) / RAMP_STEPS;
      out.push([x, y, z]);
    }
  }
  return out;
}

// ------------------------------------------------------------------ textures

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, fallback: [number, number, number] = [42, 64, 42]): THREE.Texture {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }
  const fb = new THREE.DataTexture(new Uint8Array([...fallback, 255]), 1, 1);
  fb.needsUpdate = true;
  return fb;
}

/** Deterministic pseudo-random in [0, 1) for texture painting. */
function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Dark loam with leaf litter and moss patches (art brief: no flat colour). One tile is 4 m. */
function makeSoilTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#3b2a1c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const x = hash(i) * 512;
      const y = hash(i + 1000) * 512;
      const r = 6 + hash(i + 2000) * 30;
      const k = hash(i + 3000);
      const col = k < 0.35 ? 'rgba(74,58,36,0.35)' : k < 0.6 ? 'rgba(28,20,13,0.4)' : k < 0.82 ? 'rgba(63,92,40,0.32)' : 'rgba(104,78,42,0.3)';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(59,42,28,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Leaf litter: small elongated flecks in browns and dull golds.
    for (let i = 0; i < 1400; i++) {
      const x = hash(i + 5000) * 512;
      const y = hash(i + 6000) * 512;
      const k = hash(i + 7000);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(k * Math.PI * 2);
      ctx.fillStyle = k < 0.3 ? '#6b4a26' : k < 0.55 ? '#8a6a32' : k < 0.8 ? '#4a3420' : '#5d6a2c';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(-3, -1, 6 + k * 4, 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }, [59, 42, 28]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Warm grey stone flags with dark joints and wear (art brief: stone-flag paths get edges and joints). One tile is 2 m. */
function makeFlagstoneTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#4a443a';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 4;
    let seed = 0;
    for (let r = 0; r < rows; r++) {
      const y0 = (r * 512) / rows;
      let x = -hash(r + 40) * 90;
      while (x < 512) {
        const w = 90 + hash(seed++) * 110;
        const shade = 150 + Math.floor(hash(seed++) * 30);
        ctx.fillStyle = `rgb(${shade + 14},${shade + 6},${shade - 12})`;
        ctx.fillRect(x + 4, y0 + 4, w - 8, 512 / rows - 8);
        for (let k = 0; k < 18; k++) {
          ctx.fillStyle = hash(seed++) < 0.5 ? 'rgba(80,72,60,0.18)' : 'rgba(210,200,180,0.12)';
          ctx.fillRect(x + 4 + hash(seed++) * (w - 12), y0 + 4 + hash(seed++) * (512 / rows - 12), 3 + hash(seed++) * 10, 2 + hash(seed++) * 6);
        }
        // Moss creeping in at the joints.
        ctx.fillStyle = 'rgba(70,100,48,0.35)';
        ctx.fillRect(x + 2, y0 + 512 / rows - 7, w * hash(seed++) * 0.6, 4);
        x += w;
      }
    }
  }, [164, 154, 136]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Dark bar grating with lighter bearing bars. One tile is 1 m. */
function makeGrateTexture(): THREE.Texture {
  const tex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#15191a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 16) {
      ctx.fillStyle = '#3b4240';
      ctx.fillRect(i, 0, 6, 256);
    }
    for (let j = 0; j < 256; j += 64) {
      ctx.fillStyle = '#2f3533';
      ctx.fillRect(0, j, 256, 5);
    }
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = 'rgba(120,110,90,0.12)';
      ctx.fillRect(hash(i) * 256, hash(i + 9) * 256, 4, 2);
    }
  }, [43, 47, 46]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeMistSprayTexture(): THREE.Texture {
  return canvasTex(128, 256, (ctx) => {
    ctx.clearRect(0, 0, 128, 256);
    const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
    vGrad.addColorStop(0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.18, 'rgba(220,248,255,0.55)');
    vGrad.addColorStop(0.65, 'rgba(205,240,248,0.28)');
    vGrad.addColorStop(1, 'rgba(195,235,245,0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 128, 256);
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0, 'rgba(255,255,255,0.25)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
    hGrad.addColorStop(1, 'rgba(255,255,255,0.25)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 128, 256);
  });
}

/** Painted stencil plate: dark text on a coloured field. */
function makeLabelTexture(text: string, sub: string, field: string, ink: string): THREE.Texture {
  return canvasTex(256, 96, (ctx) => {
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, 246, 86);
    ctx.fillStyle = ink;
    ctx.font = 'bold 30px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, 46);
    ctx.font = 'bold 16px ui-monospace, Consolas, monospace';
    ctx.fillText(sub, 128, 76);
  });
}

function makeConsoleScreenTexture(stateLabel: string, mistOn: boolean, pressurized: boolean, blasted: boolean): THREE.Texture {
  return canvasTex(512, 256, (ctx) => {
    ctx.fillStyle = '#071b16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = mistOn ? '#4ce8d0' : '#3ea870';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = '#b9f5dc';
    ctx.font = 'bold 26px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('CONSERVATORY CLIMATE & BULKHEAD', 24, 44);
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = mistOn ? '#4ef2d8' : '#94b8a8';
    ctx.fillText(`[1] MIST SPRINKLERS: ${mistOn ? 'ACTIVE (WHITE NOISE)' : 'STANDBY'}`, 24, 102);
    ctx.fillStyle = pressurized ? '#62f088' : '#e8b650';
    ctx.fillText(`[2] SKYBRIDGE BULKHEAD: ${pressurized ? 'PRIMED' : 'SEALED'}`, 24, 146);
    ctx.fillStyle = blasted ? '#ff5538' : pressurized ? '#ff9d3b' : '#657a70';
    ctx.fillText(`[3] O2 HEATER MANIFOLD: ${blasted ? 'RUPTURED' : pressurized ? 'PURGE READY' : 'LOCKED'}`, 24, 190);
    ctx.fillStyle = '#d8eee4';
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(stateLabel, 24, 230);
  });
}

/** UVs from the geometry's own x and y (before a flat piece is laid down), `tile` metres per texture repeat. */
function planarUv<T extends THREE.BufferGeometry>(g: T, tile: number): T {
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tile, pos.getY(i) / tile);
  return g;
}

/** A tube along an arc of radius r at height y from angle a0 to a1 (radians, around the ring as DOME_DOORWAYS). */
function arcTube(r: number, y: number, a0: number, a1: number, radius: number, radial = 6): THREE.BufferGeometry {
  const n = Math.max(2, Math.ceil(((a1 - a0) * r) / 1.5));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, radius, radial, false);
}

const DEG = Math.PI / 180;

/** Ring angles (radians) where the rail stops for a ramp mouth. */
function rampAngles(): Array<{ a: number; half: number }> {
  return DOME_RAMPS.map((r) => ({ a: Math.atan2(r.top[0], r.top[1]), half: (RAMP_WIDTH / 2 + 0.15) / WALKWAY_INNER_RADIUS }));
}

/** The rail's arcs between ramp mouths: [a0, a1] pairs in radians, increasing. */
function railArcs(): Array<[number, number]> {
  const gaps = rampAngles()
    .map(({ a, half }) => {
      const c = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return [c - half, c + half] as [number, number];
    })
    .sort((p, q) => p[0] - q[0]);
  const arcs: Array<[number, number]> = [];
  for (let i = 0; i < gaps.length; i++) {
    const end = gaps[i]![1];
    const next = i + 1 < gaps.length ? gaps[i + 1]![0] : gaps[0]![0] + Math.PI * 2;
    arcs.push([end, next]);
  }
  return arcs;
}

// ------------------------------------------------------------------ the dome piece

const conservatoryDomePiece: PieceDef = {
  id: 'conservatory_dome',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'conservatory_dome_root';
    const mb = new MergeBuilder();

    // Material kit (art brief, design.md D2 notes).
    const paintSteel = new THREE.MeshStandardMaterial({ name: 'cons_paint_steel', color: 0xc9cfc4, roughness: 0.5, metalness: 0.55 });
    const ribSteel = new THREE.MeshStandardMaterial({ name: 'cons_rib_steel', color: 0x2c3438, roughness: 0.45, metalness: 0.7 });
    const darkSteel = new THREE.MeshStandardMaterial({ name: 'cons_dark_steel', color: 0x1d2326, roughness: 0.6, metalness: 0.6 });
    const safety = new THREE.MeshStandardMaterial({ name: 'cons_safety', color: 0xd8b02a, roughness: 0.55, metalness: 0.2 });
    const railGlow = new THREE.MeshStandardMaterial({ name: 'cons_rail_glow', color: 0x111111, emissive: 0xffd9a0, emissiveIntensity: 1.4, roughness: 0.4 });
    const grateTex = makeGrateTexture();
    const grateMat = new THREE.MeshStandardMaterial({ name: 'cons_grate', map: grateTex, roughness: 0.55, metalness: 0.7 });
    const soilMat = new THREE.MeshStandardMaterial({ name: 'cons_soil', map: makeSoilTexture(), roughness: 0.95, metalness: 0 });
    const stoneMat = new THREE.MeshStandardMaterial({ name: 'cons_stone', map: makeFlagstoneTexture(), roughness: 0.82, metalness: 0.02 });
    const glassMat = new THREE.MeshStandardMaterial({
      name: 'cons_glass',
      color: 0x5f8c96,
      roughness: 0.06,
      metalness: 0.15,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const frostMat = new THREE.MeshStandardMaterial({ name: 'cons_frost', color: 0xd8ece8, roughness: 0.7, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    // The glass draws before the volumetric mist, so a whiteout veils the panes as it veils the sea behind them (5.4).
    glassMat.userData['beforeFog'] = true;
    frostMat.userData['beforeFog'] = true;
    // Glass against the sea (playtest bug 5): the room has no reflection probe, so the panes add a Fresnel reflection of
    // the warm forest themselves. Seen face-on they stay clear to the sea; at a slant, round the ring and up into the
    // crown, they catch a warm sheen and read as glass.
    glassMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', GLASS_SHEEN_FRAGMENT);
    };
    // The sun disc: its emissive strength follows the claimed light (its data's `emissive`, D3).
    const sunMat = new THREE.MeshStandardMaterial({ name: 'cons_sun', color: 0x000000, emissive: 0xfff1d6, emissiveIntensity: 8, roughness: 1, metalness: 0 });
    const mistConeMat = new THREE.MeshBasicMaterial({
      color: 0xdaf4fa,
      map: makeMistSprayTexture(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // Scene fog would mix the additive spray toward the fog colour and so brighten it with distance: in the whiteout the
    // far cones lit the canopy up as a bright band and showed the trees in front of it as silhouettes (playtest bug 4).
    // Fogged, the spray fades out instead, like everything else beyond 3-4 m.
    mistConeMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', ADDITIVE_FOG_FRAGMENT);
    };

    // 1. Forest floor: soil disc, stone paths and the clearing.
    mb.add(planarUv(new THREE.CircleGeometry(WALKWAY_INNER_RADIUS + 0.05, 96), 4), soilMat, at(0, FOREST_FLOOR_Y, 0, -Math.PI / 2));
    mb.add(planarUv(new THREE.CircleGeometry(CLEARING_RADIUS, 48), 2), stoneMat, at(0, FOREST_FLOOR_Y + 0.012, 0, -Math.PI / 2));
    for (const p of DOME_PATHS) {
      const len = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]);
      const yaw = Math.atan2(p.to[0] - p.from[0], p.to[1] - p.from[1]);
      const plane = planarUv(new THREE.PlaneGeometry(p.width, len), 2);
      mb.add(plane, stoneMat, at((p.from[0] + p.to[0]) / 2, FOREST_FLOOR_Y + 0.01, (p.from[1] + p.to[1]) / 2, -Math.PI / 2, yaw));
      // Kerb stones along both edges.
      for (const s of [-1, 1]) {
        const kerb = new THREE.BoxGeometry(0.16, 0.08, len);
        mb.add(kerb, stoneMat, at((p.from[0] + p.to[0]) / 2 + Math.cos(yaw) * s * (p.width / 2 + 0.08), FOREST_FLOOR_Y + 0.03, (p.from[1] + p.to[1]) / 2 - Math.sin(yaw) * s * (p.width / 2 + 0.08), 0, yaw));
      }
    }

    // 2. Walkway: grate deck, painted retaining wall with an edge beam, yellow toe kick, dark sub-deck under the grate.
    mb.add(planarUv(new THREE.RingGeometry(WALKWAY_INNER_RADIUS, DOME_RADIUS - 0.05, 128, 1), 1), grateMat, at(0, WALKWAY_Y + 0.002, 0, -Math.PI / 2));
    const retain = new THREE.CylinderGeometry(WALKWAY_INNER_RADIUS, WALKWAY_INNER_RADIUS, WALKWAY_Y - FOREST_FLOOR_Y, 128, 1, true);
    mb.add(retain, new THREE.MeshStandardMaterial({ name: 'cons_retain', color: 0xb9beb4, roughness: 0.6, metalness: 0.45, side: THREE.BackSide }), at(0, (WALKWAY_Y + FOREST_FLOOR_Y) / 2, 0));
    mb.add(new THREE.TorusGeometry(WALKWAY_INNER_RADIUS + 0.02, 0.07, 6, 160), paintSteel, at(0, WALKWAY_Y - 0.06, 0, Math.PI / 2));
    for (const [a0, a1] of railArcs()) {
      // Toe kick and the rail: a 1 m look with posts every ~2.5 m, a mid rail and a warm strip under the top rail.
      mb.add(arcTube(WALKWAY_INNER_RADIUS + 0.12, WALKWAY_Y + 0.06, a0, a1, 0.05, 4), safety);
      mb.add(arcTube(WALKWAY_INNER_RADIUS + 0.15, WALKWAY_Y + RAIL_HEIGHT, a0, a1, 0.035, 8), paintSteel);
      mb.add(arcTube(WALKWAY_INNER_RADIUS + 0.15, WALKWAY_Y + RAIL_HEIGHT * 0.52, a0, a1, 0.022, 6), paintSteel);
      mb.add(arcTube(WALKWAY_INNER_RADIUS + 0.19, WALKWAY_Y + RAIL_HEIGHT - 0.06, a0, a1, 0.012, 4), railGlow);
      const posts = Math.max(2, Math.round(((a1 - a0) * WALKWAY_INNER_RADIUS) / 2.5));
      for (let i = 0; i <= posts; i++) {
        const a = a0 + ((a1 - a0) * i) / posts;
        const x = Math.sin(a) * (WALKWAY_INNER_RADIUS + 0.15);
        const z = Math.cos(a) * (WALKWAY_INNER_RADIUS + 0.15);
        mb.add(cylinderBetween(new THREE.Vector3(x, WALKWAY_Y, z), new THREE.Vector3(x, WALKWAY_Y + RAIL_HEIGHT, z), 0.03, 8), paintSteel);
      }
    }

    // 3. Ramps: sloped grate, stringers and side rails.
    for (const r of DOME_RAMPS) {
      const { toPiece } = rampFrame(r);
      const yaw = Math.atan2(-r.dir[0], -r.dir[1]);
      const drop = WALKWAY_Y - FOREST_FLOOR_Y;
      const len = Math.hypot(RAMP_RUN, drop);
      const tilt = Math.atan2(drop, RAMP_RUN);
      const [mx, mz] = toPiece(RAMP_RUN / 2, 0);
      const slab = planarUv(new THREE.PlaneGeometry(RAMP_WIDTH, len), 1);
      // The plane lies on local X (across) and Y (along); laid flat it runs along -Z, then tilts down toward the foot.
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(mx, (WALKWAY_Y + FOREST_FLOOR_Y) / 2 + 0.03, mz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 - tilt, yaw, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      mb.add(slab, grateMat, m);
      for (const s of [-1, 1]) {
        const [tx, tz] = toPiece(-0.1, s * (RAMP_WIDTH / 2 + 0.05));
        const [fx, fz] = toPiece(RAMP_RUN, s * (RAMP_WIDTH / 2 + 0.05));
        mb.add(cylinderBetween(new THREE.Vector3(tx, WALKWAY_Y - 0.08, tz), new THREE.Vector3(fx, FOREST_FLOOR_Y + 0.02, fz), 0.08, 6), paintSteel);
        mb.add(cylinderBetween(new THREE.Vector3(tx, WALKWAY_Y + RAIL_HEIGHT, tz), new THREE.Vector3(fx, FOREST_FLOOR_Y + RAIL_HEIGHT, fz), 0.035, 8), paintSteel);
        for (const u of [0, RAMP_RUN / 2, RAMP_RUN]) {
          const [px, pz] = toPiece(u, s * (RAMP_WIDTH / 2 + 0.05));
          const y = WALKWAY_Y - (drop * u) / RAMP_RUN;
          mb.add(cylinderBetween(new THREE.Vector3(px, y, pz), new THREE.Vector3(px, y + RAIL_HEIGHT, pz), 0.03, 8), paintSteel);
        }
      }
    }

    // 4. Glass ring: knee wall of panes and ribs (open at the doorways), frosted lowest metre, cap to the crown.
    const segDeg = 360 / DOME_SEGMENTS;
    const doorAngles = DOME_DOORWAYS.map((d) => d.angle);
    const isDoor = (deg: number): boolean => doorAngles.some((a) => Math.abs((((deg - a) % 360) + 540) % 360 - 180) < segDeg / 2 - 0.01);
    const chord = 2 * DOME_RADIUS * Math.sin((segDeg * DEG) / 2);
    for (let i = 0; i < DOME_SEGMENTS; i++) {
      const deg = i * segDeg;
      const a = deg * DEG;
      const r = DOME_RADIUS - 0.08;
      const cx = Math.sin(a) * r * Math.cos((segDeg * DEG) / 2);
      const cz = Math.cos(a) * r * Math.cos((segDeg * DEG) / 2);
      if (isDoor(deg)) {
        // Lintel over the doorway between the door frame (4 m) and the cap.
        mb.add(new THREE.BoxGeometry(chord, KNEE_WALL_HEIGHT - 4.0, 0.3), ribSteel, at(cx, 4.0 + (KNEE_WALL_HEIGHT - 4.0) / 2, cz, 0, a));
        continue;
      }
      mb.add(new THREE.PlaneGeometry(chord, KNEE_WALL_HEIGHT - 1.0), glassMat, at(cx, 1.0 + (KNEE_WALL_HEIGHT - 1.0) / 2, cz, 0, a));
      mb.add(new THREE.PlaneGeometry(chord, 1.0), frostMat, at(cx, 0.5, cz, 0, a));
      mb.add(new THREE.BoxGeometry(chord, 0.12, 0.2), ribSteel, at(cx, 1.0, cz, 0, a));
    }
    for (let i = 0; i < DOME_SEGMENTS; i++) {
      const a = (i + 0.5) * segDeg * DEG;
      const x = Math.sin(a) * (DOME_RADIUS - 0.05);
      const z = Math.cos(a) * (DOME_RADIUS - 0.05);
      mb.add(rounded(0.16, KNEE_WALL_HEIGHT, 0.26, 0.03), ribSteel, at(x, KNEE_WALL_HEIGHT / 2, z, 0, a));
    }
    mb.add(new THREE.TorusGeometry(DOME_RADIUS - 0.05, 0.12, 6, 192), ribSteel, at(0, KNEE_WALL_HEIGHT, 0, Math.PI / 2));
    // Cap: an elliptical profile from the knee wall to the crown, open at a 2.4 m oculus.
    const capPts: Array<[number, number]> = [];
    const capSteps = 22;
    const tMax = Math.acos(2.4 / DOME_RADIUS);
    for (let k = 0; k <= capSteps; k++) {
      const t = (k / capSteps) * tMax;
      capPts.push([DOME_RADIUS * Math.cos(t) - 0.08, KNEE_WALL_HEIGHT + (DOME_HEIGHT - KNEE_WALL_HEIGHT) * Math.sin(t)]);
    }
    const capY = (t: number): number => KNEE_WALL_HEIGHT + (DOME_HEIGHT - KNEE_WALL_HEIGHT) * Math.sin(t);
    mb.add(lathe(capPts, 96), glassMat);
    const ribCount = 24;
    for (let i = 0; i < ribCount; i++) {
      const th = ((i + 0.5) / ribCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 14; k++) {
        const t = (k / 14) * tMax;
        const r = DOME_RADIUS * Math.cos(t) - 0.02;
        pts.push(new THREE.Vector3(Math.sin(th) * r, capY(t), Math.cos(th) * r));
      }
      mb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.14, 6, false), ribSteel);
    }
    for (const t of [0.35, 0.7, 1.05, 1.32]) {
      const r = DOME_RADIUS * Math.cos(t) - 0.02;
      mb.add(new THREE.TorusGeometry(r, 0.1, 6, Math.max(48, Math.round(r * 5))), ribSteel, at(0, capY(t), 0, Math.PI / 2));
    }
    mb.add(new THREE.TorusGeometry(2.4, 0.22, 8, 48), ribSteel, at(0, capY(tMax), 0, Math.PI / 2));

    // Lobby arch portal: posts and a header plate around the open segment, inside the glass.
    {
      const lobby = DOME_DOORWAYS.find((d) => d.id === 'lobby')!;
      for (const x of [lobby.gap.minX, lobby.gap.maxX]) {
        const z = Math.sqrt(DOME_RADIUS * DOME_RADIUS - x * x) - 0.2;
        mb.add(rounded(0.3, 4.0, 0.4, 0.04), ribSteel, at(x + (x < -8 ? -0.05 : 0.05), 2.0, Math.min(z, 29.6)));
      }
      mb.add(rounded(lobby.gap.maxX - lobby.gap.minX + 0.6, 0.5, 0.4, 0.04), ribSteel, at((lobby.gap.minX + lobby.gap.maxX) / 2, 3.95, 28.95));
    }

    // 5. The grow-light sun (light slot 0, D3), the ring fills (slots 1-8) and the mist sprinkler ring.
    // The sun: a 3.6 m emissive disc in a reflector hung on four struts from the oculus ring, above the canopy. Its slot
    // is the room's shadow light (a wide downward cone that falls back to a fill light on Low); bloom sells the source.
    const oculusY = capY(tMax);
    // Reflector bowl: the profile runs from the crown out and down, so its faces show from below.
    mb.add(lathe([[0, 1.22], [0.5, 1.2], [1.1, 1.05], [SUN_RADIUS + 0.2, 0.45], [SUN_RADIUS + 0.35, -0.05]], 48), paintSteel, at(0, SUN_Y, 0));
    mb.add(new THREE.TorusGeometry(SUN_RADIUS + 0.3, 0.09, 6, 64), paintSteel, at(0, SUN_Y - 0.02, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const foot = new THREE.Vector3(Math.sin(a) * (SUN_RADIUS + 0.2), SUN_Y + 0.4, Math.cos(a) * (SUN_RADIUS + 0.2));
      const head = new THREE.Vector3(Math.sin(a) * 2.3, oculusY, Math.cos(a) * 2.3);
      mb.add(cylinderBetween(foot, head, 0.05, 6), darkSteel);
    }
    sunMat.emissiveIntensity = 8;
    const sun = new THREE.Mesh(new THREE.CircleGeometry(SUN_RADIUS, 48), sunMat);
    sun.name = 'conservatory_dome:sun';
    sun.rotation.x = Math.PI / 2; // faces down
    sun.position.set(0, SUN_Y - 0.03, 0);
    g.add(sun);
    b.light([0, SUN_Y - 0.3, 0], 'ceiling', 0, undefined, { aim: [0, -1, 0], cone: SUN_CONE, emissive: sunMat, fill: true });
    // Ring fills: shadowless lamps on brackets off the knee-wall ribs, over the walkway, so its edge never goes dark.
    for (const deg of RING_FILL_ANGLES) {
      const a = deg * DEG;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const lampR = DOME_RADIUS - 2.4;
      mb.add(cylinderBetween(new THREE.Vector3(s * (DOME_RADIUS - 0.1), KNEE_WALL_HEIGHT, c * (DOME_RADIUS - 0.1)), new THREE.Vector3(s * lampR, RING_FILL_Y + 0.12, c * lampR), 0.05, 6), darkSteel);
      mb.add(rounded(1.5, 0.12, 0.42, 0.03), darkSteel, at(s * lampR, RING_FILL_Y + 0.08, c * lampR, 0, a + Math.PI / 2));
      b.light([s * lampR, RING_FILL_Y, c * lampR], 'ceiling', a + Math.PI / 2);
    }

    const mistR = 16;
    const mistY = 17.5;
    mb.add(new THREE.TorusGeometry(mistR, 0.06, 6, 96), darkSteel, at(0, mistY, 0, Math.PI / 2));
    const mistCones: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 15, 12, 1, true), mistConeMat);
      cone.position.set(Math.sin(a) * mistR, mistY - 7.5, Math.cos(a) * mistR);
      cone.visible = false;
      mistCones.push(cone);
      g.add(cone);
    }

    // 6. Machinery.
    const tank = buildO2Manifold(mb, ribSteel, darkSteel, paintSteel);
    const consoleScreen = buildClimateConsole(mb, darkSteel, paintSteel, safety);
    buildIrrigationValve(mb, darkSteel, paintSteel, safety);
    g.add(tank.scorch, consoleScreen.screen, consoleScreen.lamps);

    // 7. Floodlights outside the glass: housings, beams and `exterior-lamp` markers (nearest 8 light the sea).
    const beamMat = createExteriorBeamMaterial(1, 0.08);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xbfe9ff, emissiveIntensity: 3, roughness: 0.3 });
    const beams: THREE.BufferGeometry[] = [];
    const LAMP_COUNT = 10;
    const LAMP_TILT = 0.5;
    const LAMP_OUTER = 0.3;
    const BEAM_LENGTH = 18;
    for (let i = 0; i < LAMP_COUNT; i++) {
      const a = (18 + i * 36) * DEG;
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const pos = new THREE.Vector3(out.x * (DOME_RADIUS + 1.0), 6.5 + (i % 2) * 2.5, out.z * (DOME_RADIUS + 1.0));
      const dir = out.clone().multiplyScalar(Math.cos(LAMP_TILT)).add(new THREE.Vector3(0, -Math.sin(LAMP_TILT), 0)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      const housing = new THREE.BoxGeometry(0.5, 0.36, 0.42).translate(0, 0, -0.2);
      housing.applyQuaternion(q).translate(pos.x, pos.y, pos.z);
      mb.add(housing, darkSteel);
      mb.add(cylinderBetween(pos, new THREE.Vector3(out.x * (DOME_RADIUS + 0.1), pos.y + 0.4, out.z * (DOME_RADIUS + 0.1)), 0.06, 6), darkSteel);
      const lens = new THREE.CircleGeometry(0.17, 16).translate(0, 0, 0.02);
      lens.applyQuaternion(q).translate(pos.x, pos.y, pos.z);
      mb.add(lens, lensMat);
      const beam = createBeamConeGeometry(Math.tan(LAMP_OUTER * 0.85) * BEAM_LENGTH, BEAM_LENGTH, 20, 4);
      beam.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir));
      beam.translate(pos.x, pos.y, pos.z);
      beams.push(beam);
      const marker = new THREE.Object3D();
      marker.name = 'exterior-lamp';
      marker.position.copy(pos);
      marker.userData['exteriorLamp'] = { dir: [dir.x, dir.y, dir.z], color: 0xbfe9ff, intensity: 60, range: 26, inner: 0.1, outer: LAMP_OUTER };
      g.add(marker);
    }
    const beamGeo = beams.length > 1 ? mergeBeams(beams) : beams[0]!;
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.name = 'conservatory_dome:beams';
    beamMesh.renderOrder = 2;
    beamMesh.userData['skipGtao'] = true;
    g.add(beamMesh);

    const built = mb.build('conservatory_dome');
    built.traverse((o) => {
      if (o instanceof THREE.Mesh && (o.material === glassMat || o.material === frostMat || o.material === railGlow || o.material === lensMat)) o.castShadow = false;
      if (o instanceof THREE.Mesh && (o.material === glassMat || o.material === frostMat)) o.renderOrder = 3;
    });
    g.add(built);
    g.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(g);

    // 8. Ocean zones: one per 45-degree arc, each a top-level child so the level finds it (exterior-ocean). -Z faces out.
    for (let i = 0; i < 8; i++) {
      const a = (22.5 + i * 45) * DEG;
      const zone = new THREE.Object3D();
      zone.name = 'ocean-zone';
      zone.userData['oceanZone'] = { width: 22, depth: 18, flicker: false };
      zone.position.set(Math.sin(a) * (DOME_RADIUS + 0.3), 6, Math.cos(a) * (DOME_RADIUS + 0.3));
      zone.rotation.y = a + Math.PI;
      b.dynamic(zone);
    }

    // Colliders and nav points.
    for (const c of conservatoryDomeCollision()) b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface);
    for (const n of conservatoryDomeNavPoints()) b.nav(n[0], n[1], n[2]);

    // Console state and the [E] hotspots.
    let mistActive = false;
    let pressurized = false;
    let blasted = false;
    const refreshScreen = (label: string): void => consoleScreen.refresh(label, mistActive, pressurized, blasted);

    const c = DOME_CONSOLE.pos;
    const consoleBox: BoxSpec = { min: [c[0] - 1.4, c[1] + 0.4, c[2] - 1.2], max: [c[0] + 0.4, c[1] + 1.9, c[2] + 1.2] };
    b.interact({
      id: 'conservatory_mist',
      prompt: () => (mistActive ? 'Mist Sprinklers Active (Masking Noise)' : 'Activate Mist Sprinklers (15s Mask)'),
      box: consoleBox,
      enabled: () => !blasted && !mistActive,
      use: (emit) => emit('conservatory:mist_toggle', {}),
    });
    b.interact({
      id: 'conservatory_pressurize',
      prompt: 'Pressurize Skybridge Bulkhead (Loud!)',
      box: { min: [c[0] - 1.4, c[1] + 0.4, c[2] - 0.9], max: [c[0] + 0.4, c[1] + 1.9, c[2] + 0.9] },
      enabled: () => !pressurized && !blasted,
      use: (emit) => emit('conservatory:pressurize', {}),
    });
    const t = DOME_O2_MANIFOLD.pos;
    b.interact({
      id: 'conservatory_ignite',
      prompt: 'Purge & Ignite O2 Manifold',
      box: { min: [t[0] - 0.4, t[1] + 0.4, t[2] - 1.5], max: [t[0] + 1.6, t[1] + 2.2, t[2] + 1.5] },
      enabled: () => pressurized && !blasted,
      use: (emit) => emit('conservatory:ignite_tank', {}),
    });

    b.on('conservatory:mist_state', (payload) => {
      const p = payload as { active?: boolean } | undefined;
      mistActive = Boolean(p?.active);
      for (const cone of mistCones) cone.visible = mistActive;
      consoleScreen.setLamp(0, mistActive);
      refreshScreen(mistActive ? 'MIST ACTIVE · SOUND MASKED (15S)' : 'MIST STANDBY · QUIET WINDOW');
    });
    b.on('conservatory:pressurized', () => {
      pressurized = true;
      consoleScreen.setLamp(1, true);
      refreshScreen('BULKHEAD PRIMED · PURGE O2 TANK');
    });
    b.on('conservatory:tank_blast', (payload) => {
      const p = payload as { instant?: boolean } | undefined;
      blasted = true;
      tank.scorch.visible = true;
      consoleScreen.setLamp(2, true);
      if (!p?.instant) {
        b.sparkAt([t[0] + 0.6, t[1] + 1.4, t[2]], true);
        b.soundAt('concourseMetalTear', [t[0] + 0.6, t[1] + 1.4, t[2]], { gain: 1.0, maxDist: 40 });
      }
      refreshScreen('O2 MANIFOLD RUPTURED · EXIT OPEN');
    });
    b.on('level:reset', () => {
      mistActive = false;
      pressurized = false;
      blasted = false;
      tank.scorch.visible = false;
      for (const cone of mistCones) cone.visible = false;
      mistConeMat.opacity = 0;
      for (let i = 0; i < 3; i++) consoleScreen.setLamp(i, false);
      refreshScreen('READY · PRESS [E] TO OPERATE');
    });

    const beamTime = (beamMat.uniforms['uTime'] as { value: number } | undefined) ?? { value: 0 };
    b.tick((time, dt) => {
      beamTime.value = time;
      const targetOpacity = mistActive ? 0.24 + 0.05 * Math.sin(time * 6.5) : 0;
      mistConeMat.opacity = THREE.MathUtils.lerp(mistConeMat.opacity, targetOpacity, Math.min(1, dt * 6));
      if (!mistActive && mistConeMat.opacity < 0.01) for (const cone of mistCones) cone.visible = false;
    });

    return b.build();
  },
};

function mergeBeams(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Beams carry the extra `aAlong` attribute, so they merge apart from the MergeBuilder (which keeps only pos/normal/uv).
  const merged = new THREE.BufferGeometry();
  const attrs = ['position', 'normal', 'uv', 'aAlong'] as const;
  const indexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const name of attrs) {
    const parts = indexed.map((g) => g.getAttribute(name));
    const size = parts[0]!.itemSize;
    const total = parts.reduce((n, p) => n + p.count * size, 0);
    const arr = new Float32Array(total);
    let o = 0;
    for (const p of parts) {
      arr.set(p.array as Float32Array, o);
      o += p.count * size;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  for (const g of list) g.dispose();
  for (const g of indexed) g.dispose();
  return merged;
}

/** Piece-space matrix for a part of a machine at `m` (local x right, local -z the machine's front). */
function onMachine(m: { pos: Vec3; yaw: number }, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return at(m.pos[0], m.pos[1], m.pos[2], 0, m.yaw).multiply(at(x, y, z, rx, ry, rz));
}

/**
 * The O2 / heater manifold (task 3.5): three upright cylinders in a strapped rack, domed caps and valve heads, a header
 * pipe with handwheels and gauges, a vent stack and a stencilled warning plate. Its scorch disc shows after the blast.
 */
function buildO2Manifold(mb: MergeBuilder, rib: THREE.Material, dark: THREE.Material, paint: THREE.Material): { scorch: THREE.Mesh } {
  const m = DOME_O2_MANIFOLD;
  const tankPaint = new THREE.MeshStandardMaterial({ name: 'cons_o2_paint', color: 0x2f6e4a, roughness: 0.42, metalness: 0.35 });
  const brass = new THREE.MeshStandardMaterial({ name: 'cons_brass', color: 0xb08a3e, roughness: 0.35, metalness: 0.85 });
  const gaugeFace = new THREE.MeshStandardMaterial({ name: 'cons_gauge_face', color: 0xf0ece0, roughness: 0.4, metalness: 0 });
  const warn = new THREE.MeshStandardMaterial({ map: makeLabelTexture('O2 · HIGH PRESSURE', 'NO NAKED FLAME', '#d8b02a', '#1a1a1a'), roughness: 0.6 });
  // Plinth and rack.
  mb.add(rounded(2.4, 0.18, 1.2, 0.04), dark, onMachine(m, 0, 0.09, 0));
  for (const x of [-1.05, 1.05]) mb.add(rounded(0.1, 2.3, 0.1, 0.02), rib, onMachine(m, x, 1.24, 0.42));
  mb.add(rounded(2.3, 0.1, 0.1, 0.02), rib, onMachine(m, 0, 2.38, 0.42));
  const cylProfile: Array<[number, number]> = [[0, 0], [0.3, 0], [0.32, 0.06], [0.32, 1.6], [0.28, 1.78], [0.16, 1.9], [0.08, 1.94], [0, 1.95]];
  for (const x of [-0.7, 0, 0.7]) {
    mb.add(lathe(cylProfile, 24), tankPaint, onMachine(m, x, 0.18, 0));
    mb.add(cylinderBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0), 0.06, 10), brass, onMachine(m, x, 2.13, 0));
    mb.add(new THREE.TorusGeometry(0.12, 0.018, 6, 16), brass, onMachine(m, x, 2.3, 0, Math.PI / 2));
    for (const y of [0.6, 1.4]) mb.add(new THREE.TorusGeometry(0.335, 0.02, 4, 32), dark, onMachine(m, x, 0.18 + y, 0, Math.PI / 2));
  }
  // Header pipe across the valve heads, then down and away into the floor toward the bulkhead line.
  mb.add(pipe([new THREE.Vector3(-0.9, 2.42, 0), new THREE.Vector3(0.9, 2.42, 0), new THREE.Vector3(1.15, 2.3, 0), new THREE.Vector3(1.2, 1.2, 0), new THREE.Vector3(1.25, 0.1, -0.2)], 0.06, 1, 10), paint, onMachine(m, 0, 0, 0));
  for (const x of [-0.7, 0, 0.7]) mb.add(cylinderBetween(new THREE.Vector3(x, 2.15, 0), new THREE.Vector3(x, 2.42, 0), 0.035, 8), brass, onMachine(m, 0, 0, 0));
  // Purge valve handwheel and two gauges on the front.
  mb.add(new THREE.TorusGeometry(0.2, 0.025, 6, 24), safety(), onMachine(m, 0.95, 1.5, -0.25));
  for (let s = 0; s < 4; s++) mb.add(new THREE.BoxGeometry(0.4, 0.02, 0.02), safety(), onMachine(m, 0.95, 1.5, -0.25, 0, 0, (s * Math.PI) / 4));
  for (const [x, y] of [[-0.35, 2.05], [0.35, 2.05]] as const) {
    mb.add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20), brass, onMachine(m, x, y, -0.34, Math.PI / 2));
    mb.add(new THREE.CircleGeometry(0.095, 20), gaugeFace, onMachine(m, x, y, -0.375, Math.PI));
  }
  mb.add(new THREE.PlaneGeometry(1.0, 0.38), warn, onMachine(m, 0, 0.9, -0.38, 0, Math.PI));
  // Vent stack.
  mb.add(cylinderBetween(new THREE.Vector3(-1.15, 0.2, 0.3), new THREE.Vector3(-1.15, 3.1, 0.3), 0.07, 10), paint, onMachine(m, 0, 0, 0));
  mb.add(new THREE.ConeGeometry(0.14, 0.18, 10), dark, onMachine(m, -1.15, 3.2, 0.3));
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), new THREE.MeshStandardMaterial({ color: 0x100d0b, roughness: 0.96, metalness: 0.05, transparent: true, opacity: 0.85, depthWrite: false }));
  scorch.applyMatrix4(onMachine(m, 0, 0.03, -0.8, -Math.PI / 2));
  scorch.visible = false;
  scorch.name = 'conservatory_o2_scorch';
  return { scorch };
}

let safetyMat: THREE.MeshStandardMaterial | null = null;
function safety(): THREE.MeshStandardMaterial {
  return (safetyMat ??= new THREE.MeshStandardMaterial({ name: 'cons_safety_red', color: 0xb8342a, roughness: 0.5, metalness: 0.3 }));
}

/**
 * The Climate & Bulkhead console (task 3.5): a sloped operator desk on a kicked plinth with side cheeks, a hooded
 * screen, three guarded switches with status lamps (mist, bulkhead, manifold), a toggle row, a cable conduit into the
 * soil and a pipe bundle behind.
 */
function buildClimateConsole(
  mb: MergeBuilder,
  dark: THREE.Material,
  paint: THREE.Material,
  yellow: THREE.Material,
): { screen: THREE.Mesh; lamps: THREE.Group; refresh(label: string, mist: boolean, pressurized: boolean, blasted: boolean): void; setLamp(i: number, on: boolean): void } {
  const m = DOME_CONSOLE;
  const panel = new THREE.MeshStandardMaterial({ name: 'cons_console_panel', color: 0x3c4a4c, roughness: 0.5, metalness: 0.5 });
  const black = new THREE.MeshStandardMaterial({ name: 'cons_console_black', color: 0x0b0d0e, roughness: 0.35, metalness: 0.2 });
  const plate = new THREE.MeshStandardMaterial({ map: makeLabelTexture('CLIMATE · BULKHEAD', 'CONSERVATORY DECK 9', '#c9cfc4', '#1d2326'), roughness: 0.5 });
  // Plinth with kick recess, body, sloped desk and cheeks.
  mb.add(rounded(1.9, 0.12, 0.9, 0.03), dark, onMachine(m, 0, 0.06, 0.05));
  mb.add(rounded(1.8, 0.86, 0.72, 0.04), paint, onMachine(m, 0, 0.55, 0.1));
  mb.add(rounded(1.84, 0.08, 0.86, 0.03), dark, onMachine(m, 0, 0.98, -0.02, -0.38));
  for (const x of [-0.96, 0.96]) mb.add(rounded(0.08, 1.3, 0.9, 0.03), dark, onMachine(m, x, 0.68, 0.02));
  // Upstand with the hooded screen.
  mb.add(rounded(1.84, 0.62, 0.18, 0.03), panel, onMachine(m, 0, 1.46, 0.36));
  mb.add(rounded(1.3, 0.08, 0.32, 0.02), dark, onMachine(m, 0, 1.8, 0.24));
  mb.add(new THREE.PlaneGeometry(1.24, 0.6), black, onMachine(m, 0, 1.47, 0.265, 0, Math.PI));
  mb.add(new THREE.PlaneGeometry(0.9, 0.24), plate, onMachine(m, 0, 0.72, -0.255, 0, Math.PI));
  // Toggle row and guarded switches on the desk.
  for (let i = 0; i < 8; i++) {
    mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), paint, onMachine(m, -0.7 + i * 0.07, 1.04, -0.1, -0.38));
  }
  for (let i = 0; i < 3; i++) {
    const x = 0.15 + i * 0.26;
    mb.add(new THREE.BoxGeometry(0.16, 0.05, 0.16), black, onMachine(m, x, 1.03, -0.12, -0.38));
    mb.add(new THREE.BoxGeometry(0.18, 0.012, 0.18), yellow, onMachine(m, x, 1.09, -0.12, -0.38));
  }
  // Conduit into the soil and pipes behind.
  mb.add(pipe([new THREE.Vector3(0.7, 0.4, 0.46), new THREE.Vector3(0.7, 0.1, 0.7), new THREE.Vector3(0.7, -0.2, 1.1)], 0.07, 1, 8), dark, onMachine(m, 0, 0, 0));
  for (const x of [-0.5, -0.3]) mb.add(pipe([new THREE.Vector3(x, 1.4, 0.46), new THREE.Vector3(x, 1.4, 0.7), new THREE.Vector3(x, 0.4, 0.9), new THREE.Vector3(x, -0.2, 1.1)], 0.045, 1, 8), paint, onMachine(m, 0, 0, 0));

  let screenTex = makeConsoleScreenTexture('READY · PRESS [E] TO OPERATE', false, false, false);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.56), screenMat);
  screen.applyMatrix4(onMachine(m, 0, 1.47, 0.26, 0, Math.PI));
  screen.name = 'conservatory_console_screen';
  const lamps = new THREE.Group();
  lamps.name = 'conservatory_console_lamps';
  const lampMats: THREE.MeshStandardMaterial[] = [];
  const lampColors = [0x4ef2d8, 0x62f088, 0xff5538];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: lampColors[i]!, emissiveIntensity: 0.15, roughness: 0.3 });
    lampMats.push(mat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat);
    lamp.applyMatrix4(onMachine(m, 0.15 + i * 0.26, 1.16, 0.0));
    lamps.add(lamp);
  }
  return {
    screen,
    lamps,
    refresh(label, mist, pressurized, blasted) {
      const next = makeConsoleScreenTexture(label, mist, pressurized, blasted);
      screenMat.map = next;
      screenMat.needsUpdate = true;
      screenTex.dispose();
      screenTex = next;
    },
    setLamp(i, on) {
      const mat = lampMats[i];
      if (mat) mat.emissiveIntensity = on ? 3 : 0.15;
    },
  };
}

/** The irrigation valve (task 3.5): a riser out of the soil with flanges, a big handwheel, a gauge and a branch line. */
function buildIrrigationValve(mb: MergeBuilder, dark: THREE.Material, paint: THREE.Material, yellow: THREE.Material): void {
  const m = DOME_IRRIGATION_VALVE;
  const blue = new THREE.MeshStandardMaterial({ name: 'cons_irrigation_blue', color: 0x2f5f8a, roughness: 0.45, metalness: 0.4 });
  mb.add(cylinderBetween(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 1.0, 0), 0.09, 14), blue, onMachine(m, 0, 0, 0));
  for (const y of [0.25, 0.75]) mb.add(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), dark, onMachine(m, 0, y, 0));
  mb.add(rounded(0.3, 0.26, 0.3, 0.05), paint, onMachine(m, 0, 0.98, 0));
  mb.add(cylinderBetween(new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(0, 1.3, 0), 0.025, 8), dark, onMachine(m, 0, 0, 0));
  mb.add(new THREE.TorusGeometry(0.26, 0.022, 6, 28), yellow, onMachine(m, 0, 1.3, 0, Math.PI / 2));
  for (let s = 0; s < 3; s++) mb.add(new THREE.BoxGeometry(0.5, 0.02, 0.02), yellow, onMachine(m, 0, 1.3, 0, 0, (s * Math.PI) / 3));
  mb.add(pipe([new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0.5, 0.5, 0), new THREE.Vector3(0.9, 0.2, 0), new THREE.Vector3(1.4, -0.1, 0)], 0.06, 1, 8), blue, onMachine(m, 0, 0, 0));
  mb.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), dark, onMachine(m, 0, 0.85, -0.16, Math.PI / 2));
}

// ------------------------------------------------------------------ the lift lobby's deck indicator (D8)

export const LIFT_INDICATOR_DECKS = 9;

/**
 * The deck indicator above the lift lobby arch, read from Giles's bench (D8): nine numbered lamps in a steel housing
 * with a `LIFT 01` plate. It listens for `conservatory:lift_deck` `{ deck }` (1-9, 0 for none) and lights that deck's
 * lamp and every one below it dimly; `level:reset` puts it dark. Faces -Z (into the dome).
 *
 * Params for a repeater standing in the forest (playtest bug 6: the arch panel is 22 m from the bench, behind trunks):
 * `post` (m) stands the panel on a pole that high above the prop's origin (the floor), with a slim collider; `scale`
 * sizes the panel.
 */
const liftDeckIndicatorPiece: PieceDef = {
  id: 'lift_deck_indicator',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const root = new THREE.Group();
    root.name = 'lift_deck_indicator';
    const post = Math.max(0, numParam(p, 'post', 0));
    const scale = Math.max(0.2, numParam(p, 'scale', 1));
    const g = new THREE.Group();
    g.position.y = post;
    g.scale.setScalar(scale);
    root.add(g);
    const housing = new THREE.MeshStandardMaterial({ color: 0x2c3438, roughness: 0.45, metalness: 0.7 });
    const face = new THREE.MeshStandardMaterial({ color: 0x0c0f10, roughness: 0.4, metalness: 0.2 });
    const width = 3.2;
    const box = new THREE.Mesh(rounded(width, 0.7, 0.18, 0.04), housing);
    box.position.set(0, 0, 0);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.16, 0.56), face);
    inner.position.set(0, 0, -0.092);
    inner.rotation.y = Math.PI;
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.24),
      new THREE.MeshStandardMaterial({ map: makeLabelTexture('LIFT 01', 'DECK', '#c9cfc4', '#1d2326'), roughness: 0.5 }),
    );
    label.position.set(0, 0.5, -0.06);
    label.rotation.y = Math.PI;
    g.add(box, inner, label);
    const lampMats: THREE.MeshStandardMaterial[] = [];
    for (let d = 1; d <= LIFT_INDICATOR_DECKS; d++) {
      const digit = canvasTex(64, 64, (ctx) => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 48px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(d), 32, 34);
      }, [255, 255, 255]);
      const mat = new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0xffb347, emissiveMap: digit, emissiveIntensity: 0.06, roughness: 0.35 });
      lampMats.push(mat);
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), mat);
      // Read from the front (-Z), deck 1 on the left: that is the panel's +X end.
      lamp.position.set(width / 2 - 0.22 - ((d - 1) * (width - 0.44)) / (LIFT_INDICATOR_DECKS - 1), 0, -0.1);
      lamp.rotation.y = Math.PI;
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 24), housing);
      bezel.position.copy(lamp.position).setZ(-0.1);
      g.add(lamp, bezel);
    }
    if (post > 0) {
      // A pole down to the floor behind the housing, with a slim collider.
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, post, 10), housing);
      pole.position.set(0, post / 2, 0.14 * scale);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 12), housing);
      foot.position.set(0, 0.04, 0.14 * scale);
      root.add(pole, foot);
      b.solid(-0.12, 0, 0.14 * scale - 0.12, 0.12, post, 0.14 * scale + 0.12, 'metal');
    } else {
      // Bracket up to the arch header.
      for (const x of [-1.2, 1.2]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), housing);
        arm.position.set(x, 0.55, 0.05);
        g.add(arm);
      }
    }
    const set = (deck: number): void => {
      lampMats.forEach((mat, i) => {
        mat.emissiveIntensity = i + 1 === deck ? 4 : i + 1 < deck ? 0.35 : 0.06;
      });
    };
    b.on('conservatory:lift_deck', (payload) => set(Number((payload as { deck?: number } | undefined)?.deck ?? 0)));
    b.on('level:reset', () => set(0));
    root.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(root);
    return b.build();
  },
};

// ------------------------------------------------------------------ the pressure lock and the airlock (task 3.6)

/** Beads of condensation running down a pane (transparent), for doors and frames. */
function makeCondensationTexture(seed: number): THREE.Texture {
  // Drawn at 512 px over the 3 m sheet, so each bead is under 1 cm.
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512);
    const fog = ctx.createLinearGradient(0, 0, 0, 512);
    fog.addColorStop(0, 'rgba(230,240,240,0.05)');
    fog.addColorStop(1, 'rgba(230,240,240,0.22)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, 512, 512);
    // Fine beads, under 1 cm across: bigger ones read as discs hanging in the air (D10 of ep03-stairwell-overhaul).
    for (let i = 0; i < 900; i++) {
      const x = hash(i + seed) * 512;
      const y = hash(i + seed + 400) * 512;
      const r = 0.6 + hash(i + seed + 800) * 1.0;
      ctx.fillStyle = 'rgba(240,250,250,0.4)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (hash(i + seed + 1200) < 0.12) {
        // A run: the bead slid down and left a clear trail.
        ctx.fillStyle = 'rgba(240,250,250,0.35)';
        ctx.fillRect(x - r * 0.4, y, r * 0.8, 10 + hash(i + seed + 1600) * 30);
      }
    }
  }, [230, 240, 240]);
  return tex;
}

/**
 * The dressing of a pressure lock (task 3.6): condensation on the door and frame on the warm side, a warm amber bar of
 * light under the door (an emissive strip and the glow spilled across the floor), a pressure gauge and a status lamp.
 * Placed at the floor centre of the door's edge, facing the door (-Z toward it). Params: `warm` (hex, default the
 * art brief's #ffcf8a), `cold` (hex) for the side lamp, `glow` (0..2, strength), `width` (m, default 2.2), `door`
 * (the door's id: while it stands open the bar, spill and condensation fade, since the seal is broken), `condensation`
 * (0..1, default 0.5: how much the film on the door shows). It offers one
 * `wall` light slot low in front of the door for the room's warm under-door light.
 */
const pressureLockPiece: PieceDef = {
  id: 'pressure_lock_dressing',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'pressure_lock_dressing';
    const warm = new THREE.Color(strParam(p, 'warm', '#ffcf8a'));
    const cold = new THREE.Color(strParam(p, 'cold', '#8fd0ea'));
    const glow = numParam(p, 'glow', 1);
    const width = numParam(p, 'width', 2.2);
    // How much the condensation film shows (0..1).
    const condensation = Math.min(1, Math.max(0, numParam(p, 'condensation', 0.5)));
    // The warm bar under the door and its spill on the floor.
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.05), new THREE.MeshBasicMaterial({ color: warm.clone().multiplyScalar(1.6 * glow), toneMapped: false }));
    bar.position.set(0, 0.03, -0.02);
    bar.rotation.y = 0;
    const spillTex = canvasTex(64, 128, (ctx) => {
      const gr = ctx.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.25)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 64, 128);
    }, [255, 255, 255]);
    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.4, 1.4),
      new THREE.MeshBasicMaterial({ color: warm.clone().multiplyScalar(0.55 * glow), map: spillTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.006, 0.7);
    // Condensation sheet on the door leaves and frame (just proud of the door face).
    const cond = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.8, 2.6),
      // A dull film: grey and rough, so the warm light under the door no longer flares off every bead.
      new THREE.MeshStandardMaterial({ map: makeCondensationTexture(numParam(p, 'seed', 7)), color: 0x7c878b, transparent: true, opacity: condensation, depthWrite: false, roughness: 0.6, metalness: 0 }),
    );
    cond.position.set(0, 1.3, 0.035);
    // Gauge and status lamp beside the door.
    const housing = new THREE.MeshStandardMaterial({ color: 0x2c3438, roughness: 0.45, metalness: 0.7 });
    const gaugeFaceTex = canvasTex(128, 128, (ctx) => {
      ctx.fillStyle = '#efeadc';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(64, 64, 52, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();
      ctx.strokeStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(64, 64, 52, Math.PI * 1.9, Math.PI * 2.25);
      ctx.stroke();
      ctx.save();
      ctx.translate(64, 64);
      ctx.rotate(Math.PI * 0.35);
      ctx.fillStyle = '#111';
      ctx.fillRect(-2, -46, 4, 46);
      ctx.restore();
      ctx.fillStyle = '#111';
      ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('kPa Δ', 64, 100);
    }, [239, 234, 220]);
    const gx = width / 2 + 0.75;
    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 24), housing);
    gaugeBody.rotation.x = Math.PI / 2;
    gaugeBody.position.set(gx, 1.5, 0.04);
    const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshStandardMaterial({ map: gaugeFaceTex, roughness: 0.3 }));
    gaugeFace.position.set(gx, 1.5, 0.085);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cold, emissiveIntensity: 2.2, roughness: 0.3 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lampMat);
    lamp.position.set(gx, 1.85, 0.06);
    const lampCage = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8, 1, true), housing);
    lampCage.position.copy(lamp.position);
    g.add(bar, spill, cond, gaugeBody, gaugeFace, lamp, lampCage);
    // The warm under-door light has no fixture to show: it follows a bare marker, which hides the slot's glow plate
    // (drawn on its own, it flared as a bright blob at the door's foot).
    const warmAt = new THREE.Object3D();
    // Waist high and out from the door, so it washes the door and floor warm without a hot spot glaring off the floor.
    warmAt.position.set(0, 0.9, 0.8);
    g.add(warmAt);
    b.light([0, 0.9, 0.8], 'wall', 0, undefined, { aim: [0, -0.2, 1], follow: warmAt });
    // A slow pulse in the warm bar, as if the seals breathe; it fades while the door stands open.
    const barMat = bar.material as THREE.MeshBasicMaterial;
    const spillMat = spill.material as THREE.MeshBasicMaterial;
    const condMat = cond.material as THREE.MeshStandardMaterial;
    const base = barMat.color.clone();
    const spillBase = spillMat.color.clone();
    const door = strParam(p, 'door', '');
    let sealed = 1;
    let seal = 1;
    if (door) {
      b.on('door:move', (payload) => {
        const ev = payload as { id?: string; dir?: string } | undefined;
        if (ev?.id === door) sealed = ev.dir === 'open' ? 0 : 1;
      });
      b.on('level:reset', () => {
        sealed = 1;
      });
    }
    b.tick((t, dt) => {
      seal += (sealed - seal) * Math.min(1, dt * 3);
      barMat.color.copy(base).multiplyScalar((0.85 + 0.15 * Math.sin(t * 1.3)) * seal);
      spillMat.color.copy(spillBase).multiplyScalar(seal);
      condMat.opacity = seal * condensation;
      cond.visible = seal > 0.02;
    });
    g.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(g);
    return b.build();
  },
};

/** A floor-tile-sized void: no mesh and no collider (the dome builds its own floor and ceiling inside its circle). */
const voidTile: PieceDef = { id: 'conservatory_void', family: 'structure', footprint: [1, 1], generate: () => new PieceBuilder().build() };

export const CONSERVATORY_PROPS: readonly PieceDef[] = [conservatoryDomePiece, liftDeckIndicatorPiece, pressureLockPiece, voidTile];
