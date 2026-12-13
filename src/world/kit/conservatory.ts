import * as THREE from 'three';
import { createBeamConeGeometry, createExteriorBeamMaterial } from '../../render/fx/exterior.ts';
import { createSeabed, vnoise } from '../../render/fx/seabed.ts';
import { liftShaftHeadPiece, natureSpeakerPiece } from './conservatoryDressing.ts';
import { dressGardenPath, gardenSection } from './conservatoryGarden.ts';
import { buildCrown, GROW_BANK, liftFaultBeacon } from './conservatoryCrown.ts';
import { buildDomeLight, setGlassReflections } from './conservatoryLight.ts';
import { crownShoal } from './conservatoryShoal.ts';
import { at, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { BREAKER_AT, BREAKER_SHIELD, CONSOLE_AT, CONSOLE_PAD, ESCAPE_HOUSE, FLIGHTS, FOREST_KEEPOUTS, GALLERY_ARC, LOWER_Y, VESSEL, VESTIBULE_ARC } from './rootworksLayout.ts';
import { lathe } from './shapes.ts';
import { PieceBuilder, numParam, strParam, type PieceDef, type SurfaceMaterial, type Vec3 } from './types.ts';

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
 * - raised concrete pads for the machinery, each joined to the east-west path by a stone spur (D15); the machines
 *   themselves are pieces of their own (`conservatoryMachines.ts`), their colliders are here;
 * - a glass ring: a 4.5 m knee wall of clear panes over solid waist panels, with a solid band where it meets the glass cap
 *   (crown at 28 m). The bays beside the doorways are solid, and `LIFT 01`'s closed doors fill the lobby's bay (D15);
 * - outside it, a rock shelf a few metres below the deck, lit by 10 `exterior-lamp` floodlights with built beams, and 8
 *   `ocean-zone` markers around the ring (fish).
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
/** The knee wall is solid below this height and glass above it, up to the band across its join with the cap. */
export const WAIST_PANEL_HEIGHT = 1.0;
const BAND_HEIGHT = 0.7;
/** Knee-wall bays (degrees) built solid up to the band: the wall the lift and the stairwell door stand in. */
const SOLID_BAYS: readonly number[] = [337.5, 352.5, 7.5];
/**
 * The rock shelf outside the glass: its level from the deck at the dome's foot (m), how far it climbs to its ridge some
 * 12 m out (so it shows over the waist panels from the walkway, not only with your face to the glass), and the ring of
 * radii it covers.
 */
export const SHELF_Y = -3.6;
const SHELF_RISE = 3.0;
const SHELF_INNER = 27;
const SHELF_OUTER = 71;
/**
 * The largest boulder of the seabed model (`ocean_floor_scene.glb`) at scale 1, as `seabed.ts` re-centres it: the radius
 * of the circle its footprint fits in, and its height from its lowest point (m). Measured from the GLB on 2026-12-11.
 */
export const SHELF_ROCK = { radius: 4.15, height: 4.29 } as const;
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
export const rampWidth = (r: DomeRamp): number => r.id === 'south' ? 4.8 : RAMP_WIDTH;
const RAMP_STEPS = 8;
/** Kept for the existing encounter: the old ring count of glass segments. */
export const DOME_SEGMENTS = 48;
/** Radius of the clearing's stone floor around the dome centre. */
export const CLEARING_RADIUS = 5.5;
/**
 * The grow-light sun (D3): its disc's centre (piece space), over the canopy and under the cap, and its radius. It hangs
 * well off the dome's middle, so its light crosses the forest: trunks get a lit and a dark side, and the trees' shadows
 * fall across the paths instead of under their own crowns.
 */
export const SUN_AT: Vec3 = [-10.5, 21.5, 8.5];
export const SUN_RADIUS = 1.8;
/** The floor point the sun looks at, and the half-angle (degrees) of its shadow cone: the whole forest floor from there. */
export const SUN_AIM: Vec3 = [-2, FOREST_FLOOR_Y, 2];
export const SUN_CONE = 55;
/**
 * The dome's shadowed lamps hang 7-25 m from what they light. Nothing stands within `near` of them, and from there the
 * shadow bias is centimetres, so a bench or a fern shadows the floor. Their reflectors throw light across the whole
 * floor: it falls off with plain distance, or the far side would be in gloom.
 */
export const SUN_OPTICS = { near: 3, decay: 1, penumbra: 0.2 } as const;
export const SPOT_OPTICS = { near: 1.5, decay: 1 } as const;
/** On Low the sun shines every way: from this far behind its disc (m), so it does not burn out the crowns beside it. */
const SUN_FILL = { share: 1.5, ahead: -18 } as const;
/** The ring fills (D3): each bay supplies a shadowless lamp. The southern one
 * feeds the gantry over the entrance path instead of a wall bracket. */
const GANTRY_BAY = 330;
export const RING_FILL_ANGLES: readonly number[] = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, GANTRY_BAY];
export const RING_FILL_Y = 6.4;
/**
 * The two emergency spotlights (ep03-conservatory-blackout D2), over the north and south doors, aimed down the centre
 * path at each other: dark until the grow lights are cut. `at` is the lamp, `aim` the point of the path it looks at.
 */
export const DOME_SPOTS: ReadonlyArray<{ id: 'north' | 'south'; at: Vec3; aim: Vec3 }> = [
  { id: 'north', at: [0, 6.2, -28.4], aim: [0, FOREST_FLOOR_Y, -9] },
  { id: 'south', at: [0, 6.2, 28.4], aim: [0, FOREST_FLOOR_Y, 9] },
];
/** Half-angle (degrees) of an emergency spot's beam. */
export const SPOT_CONE = 24;
/** On Low a spot shines every way: this far out along its beam (m), over the path, and at this share of its strength. */
const SPOT_FILL = { share: 0.16, ahead: 9 } as const;
/**
 * Light slots the dome offers: the sun first, then one per ring fill and the two emergency spots. The burning vessel's
 * light is the Rootworks' now (`rootworks.ts`, ep03-rootworks-to-relay).
 */
export const DOME_LIGHT_SLOTS = 1 + RING_FILL_ANGLES.length + DOME_SPOTS.length;
export { GLASS_SHEEN_FRAGMENT } from './conservatoryLight.ts';

export interface ConservatoryColliderSpec {
  readonly min: Vec3;
  readonly max: Vec3;
  readonly surface: SurfaceMaterial;
  /** `conservatory:<kind>[...]`; kinds: floor, path, walkway, wall, kerb, ramp, doorway, pad, console, o2_tank, valve, breaker. */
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
  // C00_lift_lobby (world x -6..-2 at z -10), the head of LIFT 01's shaft: the lift's closed doors stand in this bay.
  { id: 'lobby', angle: 345, gap: { minX: -9.75, maxX: -6.25, minZ: 27, maxZ: 31 }, landing: { minX: -10, maxX: -6, minZ: 27.5, maxZ: 30 } },
];

/** A ramp from the walkway down to the forest: `top` on the walkway's inner edge, `dir` the inward run (axis-aligned). */
export interface DomeRamp {
  readonly id: 'south' | 'lobby' | 'east' | 'west' | 'north';
  readonly top: readonly [number, number];
  readonly dir: readonly [number, number];
}

/**
 * The north ramp is gone (ep03-rootworks-to-relay D1): the north door's landing is the escape stairs' head, walled off
 * the garden, and the east ramp climbs to the shutter of Giles's service gallery (`rootworks.ts`).
 */
export const DOME_RAMPS: readonly DomeRamp[] = [
  { id: 'south', top: [0, 26], dir: [0, -1] },
  { id: 'lobby', top: [-8, Math.sqrt(26 * 26 - 64)], dir: [0, -1] },
  { id: 'east', top: [26, 0], dir: [-1, 0] },
  { id: 'west', top: [-26, 0], dir: [1, 0] },
];
/** Where the escape stairs come up through the rail line onto the walkway: no kerb and no rail across it. */
export const ESCAPE_MOUTH = { minX: ESCAPE_HOUSE.minX - 0.1, maxX: ESCAPE_HOUSE.maxX + 0.1, minZ: -27.0, maxZ: -25.0 } as const;
/** The holes through the forest floor (piece space): the three flights' (`rootworksLayout.ts`). */
export const FOREST_HOLES = FLIGHTS.map((f) => f.hole);

/**
 * `LIFT 01`'s doors in the dome wall (D15): flush with the lobby's bay and centred on its ramp and path, so they face
 * straight down the walk to the clearing. `x` is their middle (piece space). The encounter slides the two leaves
 * (`lift01_door_l` / `_r` in the group `lift01_doors`) apart along the group's own X.
 */
export const LIFT_DOORS = { x: -8, width: 2.0, height: 2.5, angle: 345 } as const;

/** How high a machinery pad stands above the soil: a step, not a climb. */
export const PAD_HEIGHT = 0.15;
const PAD_Y = FOREST_FLOOR_Y + PAD_HEIGHT;
/**
 * The machinery (piece space, feet on its floor), and the way each faces (yaw, radians, 0 = -Z). Since
 * ep03-rootworks-to-relay D1 only the grow-light console stands in the garden, at the nursery's far end; the oxygen
 * vessel and the breaker stand one deck down in the Rootworks (`rootworksLayout.ts`), the vessel's front to the south
 * and the breaker's to the east, its operator behind the shield with the vessel in view across the room.
 */
export const DOME_CONSOLE: { pos: Vec3; yaw: number } = { pos: [...CONSOLE_AT], yaw: Math.PI / 2 };
export const DOME_O2_MANIFOLD: { pos: Vec3; yaw: number } = { pos: [VESSEL.x, LOWER_Y, VESSEL.z], yaw: Math.PI };
export const DOME_BREAKER: { pos: Vec3; yaw: number } = { pos: [...BREAKER_AT], yaw: -Math.PI / 2 };
/** Where the player stands to throw the breaker. */
export const BREAKER_STAND: Vec3 = [BREAKER_AT[0] + 0.85, LOWER_Y, BREAKER_AT[2]];
/** How high the breaker's blast shield stands above its floor: cover to the chest, with the vessel in view over it. */
export const BREAKER_COVER_HEIGHT = BREAKER_SHIELD.max[1] - BREAKER_SHIELD.min[1];
/** The conduit from the breaker to the vessel's heater (piece space), on saddles across the oxygen room's floor. */
export const BREAKER_CONDUIT: readonly Vec3[] = [
  [BREAKER_AT[0] - 0.05, LOWER_Y + 0.5, BREAKER_AT[2] - 0.3],
  [BREAKER_AT[0] - 0.3, LOWER_Y + 0.12, BREAKER_AT[2] - 0.6],
  [BREAKER_AT[0] - 1.0, LOWER_Y + 0.12, -16.9],
  [1.8, LOWER_Y + 0.12, -16.9],
  [-1.8, LOWER_Y + 0.12, -16.9],
  [VESSEL.x + VESSEL.length / 2 + 0.5, LOWER_Y + 0.12, -16.0],
  [VESSEL.x + VESSEL.length / 2 + 0.1, LOWER_Y + 0.6, VESSEL.z - 0.6],
];

/** A machinery pad's footprint (piece space); `spur`, where one has it, the x of its stone spur from the east-west path. */
export interface DomePad extends Rect {
  readonly id: 'console' | 'tank' | 'valve' | 'breaker';
  readonly spur?: number;
}

/** The raised concrete pads the machinery stands on in the garden (D15): the console's, in the nursery. */
export const DOME_PADS: readonly DomePad[] = [{ id: 'console', ...CONSOLE_PAD }];

/** The breaker's blast shield (piece space): one plate on the vessel's side, open at both ends. */
export function breakerCoverBoxes(): Array<{ min: Vec3; max: Vec3 }> {
  return [{ min: [...BREAKER_SHIELD.min], max: [...BREAKER_SHIELD.max] }];
}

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
  // The centre path north stops at the escape stairs' sealed house (the old way north).
  { from: [0, 5.2], to: [0, ESCAPE_HOUSE.maxZ + 0.3], width: 2.2 },
  { from: [22.8, 0], to: [-22.8, 0], width: 2.0 },
  { from: [-8, 21.5], to: [-3.2, 4.4], width: 1.6 },
  // Spurs from the east-west path to the machinery pads that have one.
  ...DOME_PADS.flatMap((p) => (p.spur === undefined ? [] : [p.minZ > 0 ? { from: [p.spur, 1.0] as const, to: [p.spur, p.minZ] as const, width: 1.4 } : { from: [p.spur, -1.0] as const, to: [p.spur, p.maxZ] as const, width: 1.4 }])),
];

/** Inside a hole through the forest floor (piece space). */
const inHole = (x: number, z: number): boolean => FOREST_HOLES.some((h) => x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ);

const onPad = (x: number, z: number, margin = 0): boolean => DOME_PADS.some((p) => x > p.minX - margin && x < p.maxX + margin && z > p.minZ - margin && z < p.maxZ + margin);

const onGardenWalk = (x: number, z: number): boolean => {
  if (z < 5.2 || z > 22.8) return false;
  const section = gardenSection(z);
  return Math.abs(x - section.x) <= section.half;
};

const onPath = (x: number, z: number): boolean => Math.hypot(x, z) <= CLEARING_RADIUS || onGardenWalk(x, z) || DOME_PATHS.some((p) => segDist(x, z, p.from[0], p.from[1], p.to[0], p.to[1]) <= p.width / 2);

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
    const [ax, az] = toPiece(-0.3, -rampWidth(r) / 2);
    const [bx, bz] = toPiece(tread * (i + 1), rampWidth(r) / 2);
    out.push({ min: [Math.min(ax, bx), FOREST_FLOOR_Y, Math.min(az, bz)], max: [Math.max(ax, bx), WALKWAY_Y - rise * (i + 1), Math.max(az, bz)] });
  }
  return out;
}

function rampGap(r: DomeRamp): Rect {
  const { toPiece } = rampFrame(r);
  const [ax, az] = toPiece(-0.6, -rampWidth(r) / 2 - 0.1);
  const [bx, bz] = toPiece(0.6, rampWidth(r) / 2 + 0.1);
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
    // The horizontal vessel on its saddles, its axis east-west (front to the south).
    place(DOME_O2_MANIFOLD, VESSEL.length + 0.4, VESSEL.axisY - LOWER_Y + VESSEL.r + 0.05, VESSEL.r * 2 + 0.3, 'conservatory:o2_tank'),
    place(DOME_BREAKER, 0.62, 1.1, 0.46, 'conservatory:breaker'),
    ...breakerCoverBoxes().map((c, i) => ({ min: c.min, max: c.max, surface: 'metal' as const, tag: `conservatory:breaker_cover_${i}` })),
  ];
}

/** The wall line of the lobby's bay: its angle, its middle, and how its depth changes along x (it stands 15 degrees off). */
const LIFT_BAY = (() => {
  const a = (LIFT_DOORS.angle * Math.PI) / 180;
  const r = (DOME_RADIUS - 0.08) * Math.cos(Math.PI / DOME_SEGMENTS);
  return { a, x: Math.sin(a) * r, z: Math.cos(a) * r, slope: -Math.tan(a) };
})();

/** Stepped boxes along the lobby's bay from x0 to x1, so the collider follows the slanted wall. */
function bayBoxes(x0: number, x1: number, y0: number, y1: number): Box[] {
  const n = Math.max(1, Math.ceil((x1 - x0) / 0.35));
  return Array.from({ length: n }, (_, i) => {
    const a = x0 + ((x1 - x0) * i) / n;
    const b = x0 + ((x1 - x0) * (i + 1)) / n;
    const z = LIFT_BAY.z + ((a + b) / 2 - LIFT_BAY.x) * LIFT_BAY.slope;
    return { min: [a, y0, z - 0.2], max: [b, y1, z + 0.3] };
  });
}

const LIFT_DOOR_L = LIFT_DOORS.x - LIFT_DOORS.width / 2;
const LIFT_DOOR_R = LIFT_DOORS.x + LIFT_DOORS.width / 2;

/** `LIFT 01`'s closed doors' colliders: the piece turns them off while the doors stand forced open. */
export function liftDoorCollision(): Box[] {
  return bayBoxes(LIFT_DOOR_L, LIFT_DOOR_R, WALKWAY_Y, WALKWAY_Y + LIFT_DOORS.height);
}

/** Every collider of the dome but the lift's doors (piece space). Pure, for tests. */
export function conservatoryDomeCollision(): ConservatoryColliderSpec[] {
  const out: ConservatoryColliderSpec[] = [];
  const push = (boxes: Box[], surface: SurfaceMaterial, tag: string): void => {
    boxes.forEach((b, i) => out.push({ min: b.min, max: b.max, surface, tag: `${tag}_${i}` }));
  };
  // Forest floor: soil over the whole disc (the walkway block sits on it beyond 26 m), stone paths and clearing 1 cm proud.
  // The three flights down to the Rootworks go through it (ep03-rootworks-to-relay D1).
  push(annulusBoxes(0, DOME_RADIUS, 1.0, FOREST_FLOOR_Y - 0.4, FOREST_FLOOR_Y, FOREST_HOLES), 'soil', 'conservatory:floor');
  push(rasterBoxes({ minX: -24, maxX: 24, minZ: -24, maxZ: 24 }, 0.5, FOREST_FLOOR_Y - 0.1, FOREST_FLOOR_Y + 0.01, (x, z) => Math.hypot(x, z) < WALKWAY_INNER_RADIUS - 2.8 && onPath(x, z) && !inHole(x, z)), 'concrete', 'conservatory:path');
  // Walkway: a solid grate block from the forest floor to deck level, its inner face just under the retaining wall.
  push(annulusBoxes(25.7, DOME_RADIUS, 0.4, FOREST_FLOOR_Y, WALKWAY_Y), 'grate', 'conservatory:walkway');
  // Doorway landings at deck level (the only floor past the circle).
  for (const d of DOME_DOORWAYS) out.push({ min: [d.landing.minX, FOREST_FLOOR_Y, d.landing.minZ], max: [d.landing.maxX, WALKWAY_Y, d.landing.maxZ], surface: 'grate', tag: `conservatory:doorway_${d.id}` });
  // The lobby arch's jambs carry its side walls in to the glass.
  out.push({ min: [-10, WALKWAY_Y, 28.0], max: [-9.75, WALL_COLLIDER_HEIGHT, 30], surface: 'metal', tag: 'conservatory:doorway_lobby_jamb_w' });
  out.push({ min: [-6.25, WALKWAY_Y, 28.9], max: [-6, WALL_COLLIDER_HEIGHT, 30], surface: 'metal', tag: 'conservatory:doorway_lobby_jamb_e' });
  // Glass wall ring.
  push(annulusBoxes(WALL_INNER_RADIUS, DOME_RADIUS, 0.5, WALKWAY_Y, WALL_COLLIDER_HEIGHT, DOME_DOORWAYS.map((d) => d.gap)), 'metal', 'conservatory:wall');
  // Handrail kerb along the walkway's inner edge, open at each ramp and at the escape stairs' mouth.
  push(annulusBoxes(WALKWAY_INNER_RADIUS, KERB_OUTER_RADIUS, 0.4, WALKWAY_Y, WALKWAY_Y + KERB_HEIGHT, [...DOME_RAMPS.map(rampGap), ESCAPE_MOUTH]), 'metal', 'conservatory:kerb');
  // The lobby's bay is wall on both sides of the lift doors, and over them.
  push([...bayBoxes(-9.75, LIFT_DOOR_L, WALKWAY_Y, WALL_COLLIDER_HEIGHT), ...bayBoxes(LIFT_DOOR_R, -6.25, WALKWAY_Y, WALL_COLLIDER_HEIGHT)], 'metal', 'conservatory:doorway_lobby_wall');
  push(bayBoxes(LIFT_DOOR_L, LIFT_DOOR_R, WALKWAY_Y + LIFT_DOORS.height, WALL_COLLIDER_HEIGHT), 'metal', 'conservatory:doorway_lobby_lintel');
  // Ramps down to the forest and the console's pad. The machinery's boxes stay the dome's, though the vessel, the
  // breaker and its shield stand one deck down in the Rootworks (the lower piece has no boxes of its own for them).
  for (const r of DOME_RAMPS) push(rampBoxes(r), 'grate', `conservatory:ramp_${r.id}`);
  for (const p of DOME_PADS) out.push({ min: [p.minX, FOREST_FLOOR_Y, p.minZ], max: [p.maxX, PAD_Y, p.maxZ], surface: 'concrete', tag: `conservatory:pad_${p.id}` });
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
    { id: 'console_front', ring: 'forest', pos: [DOME_CONSOLE.pos[0] - 1.5, f, DOME_CONSOLE.pos[2]] },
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
  for (const d of DOME_DOORWAYS) if (d.id !== 'lobby') out.push([(d.landing.minX + d.landing.maxX) / 2, WALKWAY_Y, (d.landing.minZ + d.landing.maxZ) / 2]);
  const machines = machineryBoxes();
  for (let x = -24; x <= 24; x += 3) {
    for (let z = -24; z <= 24; z += 3) {
      if (Math.hypot(x, z) > WALKWAY_INNER_RADIUS - 1.0) continue;
      if (machines.some((m) => x > m.min[0] - 0.8 && x < m.max[0] + 0.8 && z > m.min[2] - 0.8 && z < m.max[2] + 0.8)) continue;
      // The nursery, the holes, the escape house and the root collar have their own points (`rootworks.ts`).
      if (FOREST_KEEPOUTS.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)) continue;
      out.push([x, onPad(x, z) ? PAD_Y : FOREST_FLOOR_Y + (onPath(x, z) ? 0.01 : 0), z]);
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

export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, fallback: [number, number, number] = [42, 64, 42]): THREE.Texture {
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
export function hash(i: number): number {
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
    ctx.fillStyle = '#211f1e';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 7;
    let seed = 0;
    for (let r = 0; r < rows; r++) {
      const y0 = (r * 512) / rows;
      let x = -hash(r + 40) * 90;
      while (x < 512) {
        const w = 170 + hash(seed++) * 145;
        const shade = 104 + Math.floor(hash(seed++) * 31);
        ctx.fillStyle = `rgb(${shade + 14},${shade + 6},${shade - 12})`;
        ctx.fillRect(x + 1, y0 + 1, w - 2, 512 / rows - 2);
        ctx.fillStyle = 'rgba(235,225,208,0.25)';
        ctx.fillRect(x + 2, y0 + 1, w - 4, 1);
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
    // Small quartz inclusions break up the reflection of each lamp across the damp slabs.
    for (let n = 0; n < 18000; n++) {
      ctx.fillStyle = hash(n) < 0.48 ? 'rgba(10,15,18,0.18)' : 'rgba(230,225,208,0.2)';
      ctx.fillRect(hash(2 * n + 1) * 512, hash(2 * n + 2) * 512, 1 + 3 * hash(n + 77), 1);
    }
  }, [114, 108, 96]);
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Poured concrete for the machinery pads: cold grey with stains and pits. One tile is 3 m. */
function makePadTexture(): THREE.Texture {
  const tex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#7d7c76';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      const x = hash(i + 11) * 256;
      const y = hash(i + 211) * 256;
      const r = 8 + hash(i + 411) * 34;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hash(i + 611) < 0.55 ? 'rgba(52,50,45,0.16)' : 'rgba(168,166,156,0.14)');
      g.addColorStop(1, 'rgba(125,124,118,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = hash(i + 811) < 0.6 ? 'rgba(48,46,42,0.4)' : 'rgba(190,188,178,0.35)';
      ctx.fillRect(hash(i + 1011) * 256, hash(i + 2011) * 256, 1 + hash(i + 3011) * 2, 1);
    }
  }, [125, 124, 118]);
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

/** Painted stencil plate: dark text on a coloured field. */
export function makeLabelTexture(text: string, sub: string, field: string, ink: string): THREE.Texture {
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

/**
 * Ring angles (radians) where the rail stops: each ramp mouth, and the whole run of the Rootworks' partition (the service
 * gallery and the north vestibule, `rootworks.ts`), which stands in the rail's place and has the escape stairs' mouth.
 */
function rampAngles(): Array<{ a: number; half: number }> {
  const ramps = DOME_RAMPS.map((r) => ({ a: Math.atan2(r.top[0], r.top[1]), half: (rampWidth(r) / 2 + 0.15) / WALKWAY_INNER_RADIUS }));
  const from = GALLERY_ARC.from * DEG;
  const to = VESTIBULE_ARC.to * DEG;
  return [...ramps, { a: (from + to) / 2, half: (to - from) / 2 }];
}

/** The rail's arcs between the gaps: [a0, a1] pairs in radians, increasing. Overlapping gaps merge. */
function railArcs(): Array<[number, number]> {
  const sorted = rampAngles()
    .map(({ a, half }) => {
      const c = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return [c - half, c + half] as [number, number];
    })
    .sort((p, q) => p[0] - q[0]);
  const gaps: Array<[number, number]> = [];
  for (const g of sorted) {
    const last = gaps.at(-1);
    if (last && g[0] <= last[1]) last[1] = Math.max(last[1], g[1]);
    else gaps.push([g[0], g[1]]);
  }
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
    const railGlow = new THREE.MeshStandardMaterial({ name: 'cons_rail_glow', color: 0x111111, emissive: 0xffb860, emissiveIntensity: 0.32, roughness: 0.4 });
    const grateTex = makeGrateTexture();
    const grateMat = new THREE.MeshStandardMaterial({ name: 'cons_grate', map: grateTex, roughness: 0.55, metalness: 0.7 });
    const soilMat = new THREE.MeshStandardMaterial({ name: 'cons_soil', map: makeSoilTexture(), roughness: 0.95, metalness: 0 });
    // Break up the reflection of the emergency spots at crouching eye height.
    // A smooth wet plane turns the entire south approach into a white streak.
    const flags = makeFlagstoneTexture();
    const stoneMat = new THREE.MeshStandardMaterial({
      name: 'cons_stone', map: flags, bumpMap: flags, bumpScale: 0.032,
      color: 0xc2bcb1, roughness: 0.74, metalness: 0,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      name: 'cons_glass',
      // Near-black and almost clear: the pane adds no colour of its own, so the water beyond stays black (D15).
      color: 0x0a0d0e,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const panelMat = new THREE.MeshStandardMaterial({ name: 'cons_panel', color: 0x59655f, roughness: 0.58, metalness: 0.35 });
    // The band is darker than the waist panels: the dome's lamps hang beside it and burn a pale one out.
    const bandMat = new THREE.MeshStandardMaterial({ name: 'cons_band', color: 0x272d2b, roughness: 0.75, metalness: 0.2 });
    const padMat = new THREE.MeshStandardMaterial({ name: 'cons_pad', map: makePadTexture(), roughness: 0.9, metalness: 0 });
    // The sun disc: its emissive strength follows the claimed light (its data's `emissive`, D3).
    const sunMat = new THREE.MeshStandardMaterial({ name: 'cons_sun', color: 0x000000, emissive: 0x573511, emissiveIntensity: 8, roughness: 1, metalness: 0 });
    // 1. Forest floor: soil disc, stone paths and the clearing.
    {
      // The soil, with the three flights' holes cut through it (shape y is -z once laid flat).
      const soil = new THREE.Shape();
      soil.absarc(0, 0, WALKWAY_INNER_RADIUS + 0.05, 0, Math.PI * 2, false);
      for (const h of FOREST_HOLES) {
        // Kept inside the disc's edge (the escape stairs' hole runs under the retaining wall), so the outline stays simple.
        const minZ = Math.max(h.minZ, -(WALKWAY_INNER_RADIUS - 0.2));
        const hole = new THREE.Path();
        hole.moveTo(h.minX, -minZ);
        hole.lineTo(h.minX, -h.maxZ);
        hole.lineTo(h.maxX, -h.maxZ);
        hole.lineTo(h.maxX, -minZ);
        hole.closePath();
        soil.holes.push(hole);
      }
      mb.add(planarUv(new THREE.ShapeGeometry(soil, 96), 4), soilMat, at(0, FOREST_FLOOR_Y, 0, -Math.PI / 2));
    }
    mb.add(planarUv(new THREE.CircleGeometry(CLEARING_RADIUS, 48), 2), stoneMat, at(0, FOREST_FLOOR_Y + 0.012, 0, -Math.PI / 2));
    for (const p of DOME_PATHS) {
      const len = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]);
      const yaw = Math.atan2(p.to[0] - p.from[0], p.to[1] - p.from[1]);
      const plane = planarUv(new THREE.PlaneGeometry(p.width, len), 2);
      mb.add(plane, stoneMat, at((p.from[0] + p.to[0]) / 2, FOREST_FLOOR_Y + 0.01, (p.from[1] + p.to[1]) / 2, -Math.PI / 2, yaw));
      // Kerb stones along both edges, broken where another path, the clearing or a pad meets this one.
      for (const s of [-1, 1]) {
        const off = s * (p.width / 2 + 0.08);
        const point = (u: number): [number, number] => [p.from[0] + Math.sin(yaw) * u + Math.cos(yaw) * off, p.from[1] + Math.cos(yaw) * u - Math.sin(yaw) * off];
        const step = 0.2;
        let start: number | null = null;
        for (let i = 0; i <= Math.ceil(len / step); i++) {
          const u = Math.min(len, i * step);
          const [x, z] = point(u);
          const open = u < len && !onPath(x, z) && !onPad(x, z, 0.05);
          if (open && start === null) start = u;
          if (!open && start !== null && u - start < 0.5) start = null;
          if (!open && start !== null) {
            const [kx, kz] = point((start + u) / 2);
            mb.add(new THREE.BoxGeometry(0.16, 0.08, u - start), stoneMat, at(kx, FOREST_FLOOR_Y + 0.03, kz, 0, yaw));
            start = null;
          }
        }
      }
    }
    // The machinery pads: a poured slab in a steel angle frame, with a hazard line round its top edge.
    for (const p of DOME_PADS) {
      const w = p.maxX - p.minX;
      const d = p.maxZ - p.minZ;
      const cx = (p.minX + p.maxX) / 2;
      const cz = (p.minZ + p.maxZ) / 2;
      mb.add(planarUv(new THREE.PlaneGeometry(w - 0.1, d - 0.1), 3), padMat, at(cx, PAD_Y, cz, -Math.PI / 2));
      for (const s of [-1, 1]) {
        mb.add(new THREE.BoxGeometry(w, PAD_HEIGHT + 0.01, 0.06), darkSteel, at(cx, FOREST_FLOOR_Y + (PAD_HEIGHT + 0.01) / 2, cz + s * (d / 2 - 0.03)));
        mb.add(new THREE.BoxGeometry(0.06, PAD_HEIGHT + 0.01, d), darkSteel, at(cx + s * (w / 2 - 0.03), FOREST_FLOOR_Y + (PAD_HEIGHT + 0.01) / 2, cz));
        mb.add(new THREE.PlaneGeometry(w - 0.34, 0.07), safety, at(cx, PAD_Y + 0.006, cz + s * (d / 2 - 0.2), -Math.PI / 2));
        mb.add(new THREE.PlaneGeometry(0.07, d - 0.47), safety, at(cx + s * (w / 2 - 0.2), PAD_Y + 0.006, cz, -Math.PI / 2));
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
      const slab = planarUv(new THREE.PlaneGeometry(rampWidth(r), len), 1);
      // The plane lies on local X (across) and Y (along); laid flat it runs along -Z, then tilts down toward the foot.
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(mx, (WALKWAY_Y + FOREST_FLOOR_Y) / 2 + 0.03, mz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 - tilt, yaw, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      mb.add(slab, grateMat, m);
      for (const s of [-1, 1]) {
        const [tx, tz] = toPiece(-0.1, s * (rampWidth(r) / 2 + 0.05));
        const [fx, fz] = toPiece(RAMP_RUN, s * (rampWidth(r) / 2 + 0.05));
        mb.add(cylinderBetween(new THREE.Vector3(tx, WALKWAY_Y - 0.08, tz), new THREE.Vector3(fx, FOREST_FLOOR_Y + 0.02, fz), 0.08, 6), paintSteel);
        mb.add(cylinderBetween(new THREE.Vector3(tx, WALKWAY_Y + RAIL_HEIGHT, tz), new THREE.Vector3(fx, FOREST_FLOOR_Y + RAIL_HEIGHT, fz), 0.035, 8), paintSteel);
        for (const u of [0, RAMP_RUN / 2, RAMP_RUN]) {
          const [px, pz] = toPiece(u, s * (rampWidth(r) / 2 + 0.05));
          const y = WALKWAY_Y - (drop * u) / RAMP_RUN;
          mb.add(cylinderBetween(new THREE.Vector3(px, y, pz), new THREE.Vector3(px, y + RAIL_HEIGHT, pz), 0.03, 8), paintSteel);
        }
      }
    }

    // 4. Glass ring: solid waist panels, clear panes over them, ribs, and a solid band where the wall meets the cap.
    const segDeg = 360 / DOME_SEGMENTS;
    const near = (deg: number, a: number): boolean => Math.abs((((deg - a) % 360) + 540) % 360 - 180) < segDeg / 2 - 0.01;
    const isDoor = (deg: number): boolean => DOME_DOORWAYS.some((d) => near(deg, d.angle));
    const chord = 2 * DOME_RADIUS * Math.sin((segDeg * DEG) / 2);
    const bandLow = KNEE_WALL_HEIGHT - BAND_HEIGHT / 2 + 0.05;
    const bandHigh = bandLow + BAND_HEIGHT;
    // A solid panel of a bay (its own frame: +X along the wall, +Z out), u0..u1 wide and y0..y1 high, with a raised field.
    const panel = (bay: THREE.Matrix4, u0: number, u1: number, y0: number, y1: number): void => {
      const w = u1 - u0;
      const h = y1 - y0;
      mb.add(new THREE.BoxGeometry(w, h, 0.12), panelMat, bay.clone().multiply(at((u0 + u1) / 2, (y0 + y1) / 2, 0)));
      if (w > 0.6 && h > 0.5) mb.add(rounded(w - 0.5, h - 0.36, 0.04, 0.015), panelMat, bay.clone().multiply(at((u0 + u1) / 2, (y0 + y1) / 2 + 0.03, -0.065)));
    };
    for (let i = 0; i < DOME_SEGMENTS; i++) {
      const deg = i * segDeg;
      const a = deg * DEG;
      const r = DOME_RADIUS - 0.08;
      const cx = Math.sin(a) * r * Math.cos((segDeg * DEG) / 2);
      const cz = Math.cos(a) * r * Math.cos((segDeg * DEG) / 2);
      // The band: a plate between two dark flanges, all the way round.
      mb.add(new THREE.BoxGeometry(chord + 0.02, BAND_HEIGHT, 0.2), bandMat, at(cx, (bandLow + bandHigh) / 2, cz, 0, a));
      for (const y of [bandLow, bandHigh]) mb.add(new THREE.BoxGeometry(chord + 0.04, 0.09, 0.3), ribSteel, at(cx, y, cz, 0, a));
      if (isDoor(deg)) {
        // Lintel over the doorway between the door frame (4 m) and the band.
        mb.add(new THREE.BoxGeometry(chord, bandLow - 3.9, 0.3), ribSteel, at(cx, (3.9 + bandLow) / 2, cz, 0, a));
        continue;
      }
      const bay = at(cx, 0, cz, 0, a);
      panel(bay, -chord / 2, chord / 2, 0, WAIST_PANEL_HEIGHT);
      if (SOLID_BAYS.some((s) => near(deg, s))) panel(bay, -chord / 2, chord / 2, WAIST_PANEL_HEIGHT, bandLow);
      else mb.add(new THREE.PlaneGeometry(chord, bandLow - WAIST_PANEL_HEIGHT), glassMat, at(cx, (WAIST_PANEL_HEIGHT + bandLow) / 2, cz, 0, a));
      mb.add(new THREE.BoxGeometry(chord, 0.12, 0.2), ribSteel, at(cx, WAIST_PANEL_HEIGHT, cz, 0, a));
      mb.add(new THREE.BoxGeometry(chord, 0.14, 0.16), ribSteel, at(cx, 0.07, cz, 0, a));
    }
    for (let i = 0; i < DOME_SEGMENTS; i++) {
      const a = (i + 0.5) * segDeg * DEG;
      const x = Math.sin(a) * (DOME_RADIUS - 0.05);
      const z = Math.cos(a) * (DOME_RADIUS - 0.05);
      mb.add(rounded(0.16, KNEE_WALL_HEIGHT, 0.34, 0.03), ribSteel, at(x, KNEE_WALL_HEIGHT / 2, z, 0, a));
    }
    // Elliptical cap and inspection window in the central hub.
    const capPts: Array<[number, number]> = [];
    const capSteps = 22;
    const tMax = Math.acos(2.4 / DOME_RADIUS);
    for (let k = 0; k <= capSteps; k++) {
      const t = (k / capSteps) * tMax;
      capPts.push([DOME_RADIUS * Math.cos(t) - 0.08, KNEE_WALL_HEIGHT + (DOME_HEIGHT - KNEE_WALL_HEIGHT) * Math.sin(t)]);
    }
    const capY = (t: number): number => KNEE_WALL_HEIGHT + (DOME_HEIGHT - KNEE_WALL_HEIGHT) * Math.sin(t);
    mb.add(lathe(capPts, 96), glassMat);
    mb.add(new THREE.CircleGeometry(2.4, 48), glassMat, at(0, capY(tMax), 0, Math.PI / 2));
    const crown = buildCrown({ radius: DOME_RADIUS, height: DOME_HEIGHT, knee: KNEE_WALL_HEIGHT, aperture: 2.4, sun: sunMat });
    g.add(crown.root);

    // The lobby's bay: wall on both sides of LIFT 01's doors and over them, and the doors, shut (D15). All of it belongs to
    // the bay's slanted frame: +X along the wall, +Z out of the dome.
    {
      const bay = at(LIFT_BAY.x, 0, LIFT_BAY.z, 0, LIFT_BAY.a);
      const inBay = (x: number, y: number, z: number): THREE.Matrix4 => bay.clone().multiply(at(x, y, z));
      const mid = (LIFT_DOORS.x - LIFT_BAY.x) / Math.cos(LIFT_BAY.a);
      const half = LIFT_DOORS.width / 2;
      const top = LIFT_DOORS.height;
      panel(bay, -chord / 2, mid - half, 0, 4.0);
      panel(bay, mid + half, chord / 2, 0, 4.0);
      panel(bay, mid - half, mid + half, top, 4.0);
      // Frame: jambs and a header proud of the wall, a hazard sill and a plate naming the lift.
      for (const s of [-1, 1]) mb.add(rounded(0.2, top + 0.2, 0.42, 0.03), ribSteel, inBay(mid + s * (half + 0.1), (top + 0.2) / 2, -0.02));
      mb.add(rounded(LIFT_DOORS.width + 0.4, 0.2, 0.42, 0.03), ribSteel, inBay(mid, top + 0.1, -0.02));
      mb.add(new THREE.BoxGeometry(LIFT_DOORS.width, 0.025, 0.4), safety, inBay(mid, 0.0125, 0));
      const plate = new THREE.MeshStandardMaterial({ name: 'cons_lift_plate', map: makeLabelTexture('LIFT 01', 'OUT OF SERVICE', '#c9cfc4', '#1d2326'), roughness: 0.6 });
      mb.add(new THREE.PlaneGeometry(1.2, 0.45), plate, inBay(mid, top + 0.72, -0.1).multiply(at(0, 0, 0, 0, Math.PI)));
      g.add(liftFaultBeacon(mb, inBay(mid - half - 0.43, 2.35, 0), ribSteel, darkSteel));
      // Behind the wall the shaft head's cell starts at z 30: the wedge between them is closed, so no sea shows past the doors.
      for (const [x0, x1, z0] of [[-10.05, -9.7, 28.4], [-6.3, -5.95, 29.35]] as const) mb.add(new THREE.BoxGeometry(x1 - x0, 4.2, 30.2 - z0), darkSteel, at((x0 + x1) / 2, 2.1, (z0 + 30.2) / 2));
      mb.add(new THREE.BoxGeometry(chord, 0.1, 2.5), darkSteel, inBay(0, 3.95, 1.33));
      mb.add(new THREE.BoxGeometry(4.0, 0.1, 1.75), darkSteel, at(-8, -0.052, 29.2));

      const doors = new THREE.Group();
      doors.name = 'lift01_doors';
      doors.applyMatrix4(inBay(mid, 0, 0.13));
      const leafMat = new THREE.MeshStandardMaterial({ name: 'cons_lift_leaf', color: 0x6d7674, roughness: 0.42, metalness: 0.7 });
      for (const s of [-1, 1]) {
        const leaf = new THREE.Group();
        leaf.name = s < 0 ? 'lift01_door_l' : 'lift01_door_r';
        leaf.position.x = (s * half) / 2;
        const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(x, y, z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          leaf.add(mesh);
        };
        add(new THREE.BoxGeometry(half - 0.008, top - 0.02, 0.06), leafMat, 0, top / 2, 0);
        // Two pressed ribs, a kick plate and a rubber meeting edge.
        for (const x of [-0.2, 0.2]) add(rounded(0.1, top - 0.8, 0.025, 0.01), leafMat, x, top / 2 + 0.15, -0.035);
        add(new THREE.BoxGeometry(half - 0.1, 0.28, 0.012), ribSteel, 0, 0.2, -0.034);
        add(new THREE.BoxGeometry(0.03, top - 0.02, 0.075), darkSteel, (-s * (half - 0.03)) / 2, top / 2, 0);
        doors.add(leaf);
      }
      g.add(doors);
    }

    // 5. The grow-light sun (light slot 0, D3), the ring fills (slots 1-8) and the emergency spots (9-10).
    // The sun: a 3.6 m emissive disc in a reflector hung on four struts from the cap's ribs, above the canopy. Its slot
    // is the room's shadow light (a wide cone across the floor that falls back to a fill light on Low); bloom sells the source.
    const sunDir = new THREE.Vector3(...SUN_AIM).sub(new THREE.Vector3(...SUN_AT)).normalize();
    const sunFrame = new THREE.Matrix4().makeTranslation(...SUN_AT).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), sunDir)));
    const onSun = (x: number, y: number, z: number, rx = 0): THREE.Matrix4 => sunFrame.clone().multiply(at(x, y, z, rx));
    // Reflector bowl: the profile runs from the crown out and down, so its faces show from below.
    mb.add(lathe([[0, 1.22], [0.5, 1.2], [1.1, 1.05], [SUN_RADIUS + 0.2, 0.45], [SUN_RADIUS + 0.35, -0.05]], 48), paintSteel, onSun(0, 0, 0));
    mb.add(new THREE.TorusGeometry(SUN_RADIUS + 0.3, 0.09, 6, 64), paintSteel, onSun(0, -0.02, 0, Math.PI / 2));
    // A segmented, guarded lens reads from the floor as well as from directly beneath.
    for (const r of [0.57, 1.26, SUN_RADIUS]) {
      mb.add(new THREE.TorusGeometry(r, 0.045, 5, 32), darkSteel, onSun(0, -0.095, 0, Math.PI / 2));
    }
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 6;
      mb.add(new THREE.BoxGeometry(0.052, 0.065, SUN_RADIUS * 2 + 0.56), darkSteel, onSun(0, -0.105, 0).multiply(at(0, 0, 0, 0, a)));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const foot = new THREE.Vector3(Math.sin(a) * (SUN_RADIUS + 0.2), 0.4, Math.cos(a) * (SUN_RADIUS + 0.2)).applyMatrix4(sunFrame);
      const head = new THREE.Vector3(SUN_AT[0] + Math.sin(a) * 2.3, 0, SUN_AT[2] + Math.cos(a) * 2.3);
      head.y = capY(Math.acos(Math.min(1, Math.hypot(head.x, head.z) / DOME_RADIUS)));
      mb.add(cylinderBetween(foot, head, 0.05, 6), darkSteel);
    }
    sunMat.emissiveIntensity = 8;
    const sun = new THREE.Mesh(new THREE.CircleGeometry(SUN_RADIUS, 48), sunMat);
    sun.name = 'conservatory_dome:sun';
    sun.applyMatrix4(onSun(0, -0.03, 0, Math.PI / 2)); // faces along the beam
    g.add(sun);
    const sunLamp = new THREE.Vector3(0, -0.3, 0).applyMatrix4(sunFrame);
    b.light([sunLamp.x, sunLamp.y, sunLamp.z], 'ceiling', 0, undefined, { embedded: true, aim: [sunDir.x, sunDir.y, sunDir.z], cone: SUN_CONE, emissive: sunMat, fill: SUN_FILL, optics: SUN_OPTICS });
    // Ring fills: shadowless lamps on brackets off the knee-wall ribs, over the walkway, so its edge never goes dark.
    for (const deg of RING_FILL_ANGLES) {
      if (deg === GANTRY_BAY) {
        const [x, y, z] = GROW_BANK;
        // Move the shared fill into the beam so it lights the foliage rather than
        // reflecting back off the cage a few centimetres from the pooled point.
        b.light([x + 1.1, y - 1.2, z - 0.64], 'ceiling', 0, undefined, { embedded: true, emissive: crown.lamp });
        continue;
      }
      const a = deg * DEG;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const lampR = DOME_RADIUS - 2.4;
      mb.add(cylinderBetween(new THREE.Vector3(s * (DOME_RADIUS - 0.1), KNEE_WALL_HEIGHT, c * (DOME_RADIUS - 0.1)), new THREE.Vector3(s * lampR, RING_FILL_Y + 0.12, c * lampR), 0.05, 6), darkSteel);
      const bracket = at(s * lampR, RING_FILL_Y, c * lampR, 0, a + Math.PI / 2);
      mb.add(rounded(1.5, 0.12, 0.42, 0.03), darkSteel, bracket.clone().multiply(at(0, 0.08, 0)));
      for (const side of [-1, 1]) {
        mb.add(new THREE.BoxGeometry(1.38, 0.1, 0.04), ribSteel, bracket.clone().multiply(at(0, 0, side * 0.17)));
        mb.add(new THREE.BoxGeometry(0.11, 0.18, 0.44), safety, bracket.clone().multiply(at(0.65 * side, 0.04, 0)));
      }
      for (let i = -2; i <= 2; i++) {
        mb.add(new THREE.BoxGeometry(0.026, 0.035, 0.36), darkSteel, bracket.clone().multiply(at(i * 0.22, -0.037, 0)));
      }
      b.light([s * lampR, RING_FILL_Y, c * lampR], 'ceiling', a + Math.PI / 2);
    }

    // The emergency spots over the two doors: a hooded lamp on a bracket off the band, its lens lit by its slot.
    const emergency: THREE.MeshStandardMaterial[] = [];
    for (const s of DOME_SPOTS) {
      const pos = new THREE.Vector3(...s.at);
      const dir = new THREE.Vector3(...s.aim).sub(pos).normalize();
      const out = Math.sign(s.at[2]);
      const facing = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
      const on = (x: number, y: number, z: number, rx = 0): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(pos).multiply(facing).multiply(at(x, y, z, rx));
      mb.add(rounded(0.5, 0.44, 0.5, 0.04), darkSteel, on(0, 0, -0.26));
      mb.add(new THREE.CylinderGeometry(0.25, 0.19, 0.22, 20, 1, true), darkSteel, on(0, 0, 0.08, Math.PI / 2));
      mb.add(cylinderBetween(new THREE.Vector3(pos.x, pos.y + 0.1, pos.z + out * 0.2), new THREE.Vector3(pos.x, pos.y + 0.5, out * (DOME_RADIUS - 0.15)), 0.06, 8), darkSteel);
      const lensSpot = new THREE.MeshStandardMaterial({ name: `cons_spot_${s.id}`, color: 0x15181a, emissive: 0xdfeaff, emissiveIntensity: 0, roughness: 0.25 });
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), lensSpot);
      lens.name = `conservatory_dome:spot_${s.id}`;
      lens.applyMatrix4(on(0, 0, 0.02));
      g.add(lens);
      emergency.push(lensSpot);
      b.light([pos.x + dir.x * 0.3, pos.y + dir.y * 0.3, pos.z + dir.z * 0.3], 'ceiling', 0, undefined, { embedded: true, aim: [dir.x, dir.y, dir.z], cone: SPOT_CONE, emissive: lensSpot, fill: SPOT_FILL, optics: SPOT_OPTICS });
    }

    // 7. Floodlights outside the glass: housings, beams and `exterior-lamp` markers (nearest 8 light the sea), aimed down
    // at the shelf as the station's own are (D15). No snow in the beams: this close, its flecks read as big flakes.
    const beamMat = createExteriorBeamMaterial(1, 0.06, 0);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xbfe9ff, emissiveIntensity: 3, roughness: 0.3 });
    const beams: THREE.BufferGeometry[] = [];
    const LAMP_TILT = 0.76;
    const LAMP_OUTER = 0.52;
    const BEAM_LENGTH = 12;
    // Evenly round the ring, but for the stairwell and the lift behind the south wall.
    const LAMP_ANGLES = [24, 58, 92, 126, 160, 200, 234, 268, 302, 331];
    for (const deg of LAMP_ANGLES) {
      const a = deg * DEG;
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const pos = new THREE.Vector3(out.x * (DOME_RADIUS + 1.0), 5.7, out.z * (DOME_RADIUS + 1.0));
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
      marker.userData['exteriorLamp'] = { dir: [dir.x, dir.y, dir.z], color: 0xe9f2ea, intensity: 30, range: 27, inner: 0.26, outer: LAMP_OUTER };
      g.add(marker);
    }
    const beamGeo = beams.length > 1 ? mergeBeams(beams) : beams[0]!;
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.name = 'conservatory_dome:beams';
    beamMesh.renderOrder = 2;
    beamMesh.userData['skipGtao'] = true;
    g.add(beamMesh);
    const overhead = buildDomeLight({
      sun: { from: sunLamp, to: new THREE.Vector3(...SUN_AIM) },
      spots: DOME_SPOTS.map(s => ({ from: new THREE.Vector3(...s.at), to: new THREE.Vector3(...s.aim) })),
      ocean: crown.beams,
      circuits: [sunMat, crown.lamp, emergency[0]!, emergency[1]!],
    });
    setGlassReflections(glassMat, overhead.power);
    const shoal = crownShoal(DOME_RADIUS, DOME_HEIGHT, KNEE_WALL_HEIGHT);
    g.add(overhead.beams, overhead.motes, shoal.fish);
    g.add(buildShelf());

    dressGardenPath(mb, FOREST_FLOOR_Y, stoneMat, darkSteel, paintSteel, canvasTex);
    const built = mb.build('conservatory_dome');
    built.traverse((o) => {
      if (o instanceof THREE.Mesh && (o.material === glassMat || o.material === railGlow || o.material === lensMat)) o.castShadow = false;
      if (o instanceof THREE.Mesh && o.material === glassMat) o.renderOrder = 3;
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
      zone.userData['oceanZone'] = { width: 22, depth: 18, flicker: false, floodlights: false };
      zone.position.set(Math.sin(a) * (DOME_RADIUS + 0.3), 6, Math.cos(a) * (DOME_RADIUS + 0.3));
      zone.rotation.y = a + Math.PI;
      b.dynamic(zone);
    }

    // Colliders and nav points.
    for (const c of conservatoryDomeCollision()) b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface);
    for (const n of conservatoryDomeNavPoints()) b.nav(n[0], n[1], n[2]);
    // The lift's doors block their doorway until they are forced (the encounter slides the leaves).
    const doorSolids = liftDoorCollision().map((c) => b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], 'metal'));
    b.on('conservatory:lift_doors', (payload) => {
      const open = (payload as { open?: boolean } | undefined)?.open === true;
      for (const s of doorSolids) s.setEnabled(!open);
    });

    const beamTime = (beamMat.uniforms['uTime'] as { value: number } | undefined) ?? { value: 0 };
    b.tick((time) => {
      beamTime.value = time;
      crown.update();
      overhead.update(time);
      shoal.update(time);
      railGlow.emissiveIntensity = 0.04 * sunMat.emissiveIntensity;
    });

    return b.build();
  },
};

/**
 * The rock shelf the dome stands on (D15): the station's sea floor is 36 m below this deck, past any lamp, so the ground
 * the floodlights show here is the dome's own. It lies a few metres below the deck at the dome's foot, climbs to a broken
 * ridge where the lamps reach, and falls away into the dark before it ends. To the north it drops off a cliff, so the Skybridge still crosses open
 * water.
 */
export function shelfHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const smooth = (a: number, b: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const broad = vnoise(x * 0.09 + 40, z * 0.09 + 40, 31) - 0.5;
  const mid = vnoise(x * 0.23, z * 0.23, 37) - 0.5;
  const fine = vnoise(x * 0.8, z * 0.8, 41) - 0.5;
  const cliff = smooth(33, 43, -z) * (1 - smooth(16, 30, Math.abs(x)));
  const ground = SHELF_Y + SHELF_RISE * smooth(31, 41, r) + (broad * 2.6 + mid * 0.9) * smooth(30, 36, r) + fine * 0.16 - 12 * smooth(44, 72, r) - 24 * cliff;
  // Under and beside the rooms round the dome the shelf sinks below their floors, then rises back to its own height.
  let cap = Infinity;
  for (const room of SHELF_ROOMS) {
    const d = Math.hypot(Math.max(room.minX - x, 0, x - room.maxX), Math.max(room.minZ - z, 0, z - room.maxZ));
    cap = Math.min(cap, room.floor - SHELF_ROOM_CLEAR + Math.max(0, d - 1) * 0.8);
  }
  return Math.min(ground, cap);
}

/**
 * The rooms round the dome that stand over its shelf (ep03-left-outside D14), in piece space (the level's x and z less
 * the dome's [4, -40], floors less its deck 8): the Signals wing (E01-E04), the Skybridge with its entry, and the relay
 * (H01, H02). The shelf stays SHELF_ROOM_CLEAR under their floors and no boulder stands in them; a level test
 * (conservatory.test.ts) checks every room of the level against the shelf as built, so a new room here fails it.
 */
const SHELF_ROOMS: ReadonlyArray<{ minX: number; maxX: number; minZ: number; maxZ: number; floor: number }> = [
  { minX: -6, maxX: -2, minZ: -34, maxZ: -30, floor: 0 }, // E01_signals_hall
  { minX: -18, maxX: -6, minZ: -42, maxZ: -30, floor: 0 }, // E02_signals_exchange
  { minX: -6, maxX: 2, minZ: -38, maxZ: -34, floor: 0 }, // E03_front_office (ep03-rootworks-to-relay: before the bridge)
  { minX: -18, maxX: -10, minZ: -38, maxZ: -30, floor: 0 }, // E04_waiting_room (south of the board aisle)
  { minX: -2, maxX: 2, minZ: -58, maxZ: -30, floor: 0 }, // B01_entry, E03's bridge door, B01_skybridge
  { minX: -6, maxX: 14, minZ: -70, maxZ: -58, floor: 0 }, // H01_relay_gallery, H02_hale_booth
];
const SHELF_ROOM_CLEAR = 0.6;

// All but the dome's own footprint, and the stairwell tower, vestibule and lift shaft behind its south wall.
function shelfKeep(x: number, z: number): boolean {
  const r = Math.hypot(x, z);
  return r > SHELF_INNER && r < SHELF_OUTER && !(x > -11.5 && x < 3.5 && z > 28);
}

/** Whether a boulder of this reach (m) at (x, z), its top at `top`, would show in one of the rooms round the dome (0.5 m to spare). */
function rockInRoom(x: number, z: number, reach: number, top: number): boolean {
  return SHELF_ROOMS.some((room) => top > room.floor - SHELF_ROOM_CLEAR && Math.hypot(Math.max(room.minX - x, 0, x - room.maxX), Math.max(room.minZ - z, 0, z - room.maxZ)) < reach + 0.5);
}

/** The boulders on the shelf (piece space): each stands at the shelf's height, sunk by `sink` of its scale. */
export function shelfRocks(): Array<{ x: number; z: number; yaw: number; scale: number; sink: number }> {
  const COUNT = 70;
  const rocks: Array<{ x: number; z: number; yaw: number; scale: number; sink: number }> = [];
  for (let i = 0; i < COUNT; i++) {
    const a = ((i + hash(i + 71) * 0.8) / COUNT) * Math.PI * 2;
    const r = 35 + hash(i + 171) ** 1.3 * 18;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const scale = 0.5 + hash(i + 371) * 0.9;
    if (rockInRoom(x, z, SHELF_ROCK.radius * scale, shelfHeight(x, z) + (SHELF_ROCK.height - 0.5) * scale)) continue;
    if (shelfKeep(x, z) && shelfKeep(x - 3, z) && shelfKeep(x + 3, z)) rocks.push({ x, z, yaw: hash(i + 271) * Math.PI * 2, scale, sink: 0.5 });
  }
  return rocks;
}

function buildShelf(): THREE.Group {
  const shelf = createSeabed({ minX: -SHELF_OUTER, maxX: SHELF_OUTER, minZ: -SHELF_OUTER, maxZ: SHELF_OUTER, distance: () => 0, step: 1.25, height: shelfHeight, keep: shelfKeep });
  shelf.group.name = 'conservatory_dome:shelf';
  shelf.addRocks(shelfRocks());
  return shelf.group;
}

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

export const CONSERVATORY_PROPS: readonly PieceDef[] = [conservatoryDomePiece, liftDeckIndicatorPiece, pressureLockPiece, natureSpeakerPiece, liftShaftHeadPiece, voidTile];
