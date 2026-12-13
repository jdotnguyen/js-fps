/**
 * The Rootworks layout (openspec ep03-rootworks-to-relay D1, D3, D4): where everything below and around the Episode 03
 * garden stands. Pure data shared by the kit pieces (`rootworks.ts`, the dome in `conservatory.ts`), the level tests and
 * the encounter.
 *
 * Piece space, as the dome: the origin is the dome's centre on deck 9 (world (4, 32, -40)), +x east, +z south, y 0 the
 * walkway (world 32). World = piece + DOME_ORIGIN.
 *
 * Upper (C01_conservatory): the garden's forest floor at y -1.2. A service gallery for Giles runs round the walkway from
 * the east ramp (the shutter, with its window) to the north vestibule in front of `D_C01_B01`; the garden cannot reach
 * it. The nursery fills the south-east quarter with racks, the grow-light console at its far end. Three holes go down:
 * the descent stairs beside the nursery, the Stalker's ramp in the north-west and the escape stairs, whose head is the
 * north vestibule (their house seals the old way north).
 *
 * Lower (R01_rootworks): one deck down, its floor at y -4.5 (world 27.5), 2.85 m under the soil slab and 2.55 m under
 * its beams. From the south: the stair foot and the apron; the root basin, with a wet trench west of it and a raised
 * grate east, the pumps beyond the grate; the filter band, a standing bypass at its west end, a crouch tunnel through
 * its middle and the service gate at its east end; the oxygen room with the vessel in the west, the breaker behind its
 * shield in the east and the escape stairs between.
 */

export type Rect = { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number };
export type P3 = readonly [number, number, number];

/** World position of the piece origin. */
export const DOME_ORIGIN: P3 = [4, 32, -40];
export const toWorld = (p: P3): [number, number, number] => [p[0] + DOME_ORIGIN[0], p[1] + DOME_ORIGIN[1], p[2] + DOME_ORIGIN[2]];

/** Heights (piece space). */
export const FOREST_Y = -1.2;
/** The soil slab's underside: the Rootworks ceiling. The dome's soil collider is 0.4 m thick (y -1.6..-1.2). */
export const SLAB_UNDER = -1.62;
/** The lower floor. */
export const LOWER_Y = -4.5;
/** Under the ceiling beams. */
export const BEAM_UNDER = -1.95;
/** Colliders that must stop a jump (its apex reaches 1.00 m) stand this tall. */
export const RAIL_STOP = 1.15;
/** The crouch tunnel's clear height (the crouched body is 1.2 m; standing is not). */
export const CROUCH_CLEAR = 1.32;

// ------------------------------------------------------------------ upper: gallery, shutter, vestibule

/** The partition walling Giles's walkway from the garden: on the rail line, between these radii. */
export const GALLERY_WALL = { rIn: 25.72, rOut: 25.98, height: 3.4 } as const;
/** Angles (degrees, 0 south, 90 east, 180 north) of the gallery and the north vestibule along the walkway. */
export const GALLERY_ARC = { from: 84, to: 166 } as const;
export const VESTIBULE_ARC = { from: 166, to: 194 } as const;
/** The gallery's roof height over the walkway. */
export const GALLERY_ROOF = 3.4;
/** The glass ring's inner face (`WALL_INNER_RADIUS` in conservatory.ts). */
export const GLASS_IN = 29.55;

/** The shutter across the top of the east ramp: closed, it shuts the garden out of the gallery. */
export const SHUTTER = { x: 25.85, minZ: -1.3, maxZ: 1.3, height: 2.6 } as const;
/** The window in the partition beside it, north of the shutter (its sill and head over the walkway). */
export const SHUTTER_WINDOW = { minZ: -3.7, maxZ: -1.75, sill: 0.95, head: 2.15 } as const;
/** The upper door between the gallery and the vestibule (radial, at VESTIBULE_ARC.from): its clear span along the radius. */
export const UPPER_DOOR = { angle: 166, rIn: 26.35, rOut: 28.05, height: 2.3 } as const;

/** Raised planters across the open walkway, so the perimeter is broken into sections (angles, degrees). */
export const WALKWAY_PLANTERS: readonly number[] = [40, 300];

// ------------------------------------------------------------------ upper: nursery

/** Rack runs, partitions and beds of the nursery (forest floor up to `height`). */
export const NURSERY_BLOCKS: ReadonlyArray<Rect & { readonly id: string; readonly height: number; readonly kind: 'rack' | 'partition' | 'planter' }> = [
  { id: 'rack_n_w', kind: 'rack', minX: 7.0, maxX: 14.6, minZ: 2.6, maxZ: 3.4, height: 1.95 },
  { id: 'rack_n_e', kind: 'rack', minX: 17.4, maxX: 20.4, minZ: 2.6, maxZ: 3.4, height: 1.95 },
  { id: 'rack_island', kind: 'rack', minX: 9.0, maxX: 14.0, minZ: 4.8, maxZ: 5.6, height: 1.95 },
  { id: 'rack_w', kind: 'rack', minX: 7.0, maxX: 7.8, minZ: 3.4, maxZ: 8.3, height: 1.95 },
  { id: 'rack_w_stub', kind: 'rack', minX: 7.0, maxX: 7.8, minZ: 11.3, maxZ: 12.0, height: 1.95 },
  { id: 'partition_e', kind: 'partition', minX: 20.4, maxX: 21.2, minZ: 2.6, maxZ: 15.0, height: 2.6 },
  { id: 'bed_s', kind: 'planter', minX: 7.0, maxX: 20.4, minZ: 15.0, maxZ: 15.8, height: RAIL_STOP },
  { id: 'bed_ne', kind: 'planter', minX: 21.2, maxX: 25.4, minZ: 2.6, maxZ: 3.4, height: RAIL_STOP },
];
/** Approach A, the loud one: a grate aisle in from the east-west path. */
export const NURSERY_GRATE: Rect = { minX: 14.6, maxX: 17.4, minZ: 1.0, maxZ: 8.6 };
/** Approach B, the quiet one: the soil aisle's mouth on the nursery's west side. */
export const NURSERY_SOIL_MOUTH: Rect = { minX: 6.6, maxX: 8.2, minZ: 12.0, maxZ: 15.0 };
/** The grow-light console's pad. */
export const CONSOLE_PAD: Rect = { minX: 17.6, maxX: 19.8, minZ: 8.5, maxZ: 11.1 };
export const CONSOLE_AT: P3 = [18.7, FOREST_Y + 0.15, 9.8];

/** The root collar: a steel planter round the big tree whose roots fill the basin below. */
export const COLLAR = { x: 6.5, z: -3.4, r: 1.8, height: 0.55 } as const;

// ------------------------------------------------------------------ the three ways down

/** A straight flight: from its head (`top`, on `topY`) along +x or +z (`dir`) down to its foot on LOWER_Y. */
export interface Flight {
  readonly id: 'descent' | 'ramp' | 'escape';
  readonly top: readonly [number, number];
  readonly topY: number;
  readonly dir: readonly [number, number];
  readonly run: number;
  readonly width: number;
  readonly steps: number;
  /** The hole it needs through the soil (piece space). */
  readonly hole: Rect;
}

/** Player's stairs from the nursery's edge, east, down to the stair foot. */
export const DESCENT: Flight = { id: 'descent', top: [7.6, 9.8], topY: FOREST_Y, dir: [1, 0], run: 5.6, width: 2.4, steps: 18, hole: { minX: 7.6, maxX: 12.0, minZ: 8.5, maxZ: 11.1 } };
/** The Stalker's own ramp (stepped), from the north-west forest east down behind the vessel. */
export const CREATURE_RAMP: Flight = { id: 'ramp', top: [-14.0, -17.0], topY: FOREST_Y, dir: [1, 0], run: 9.0, width: 2.0, steps: 20, hole: { minX: -14.0, maxX: -6.0, minZ: -18.1, maxZ: -15.9 } };
/** Escape stairs from the oxygen room north up to the vestibule (their head on the walkway, y 0). Listed foot first. */
export const ESCAPE: Flight = { id: 'escape', top: [0, -25.6], topY: 0, dir: [0, 1], run: 7.6, width: 2.4, steps: 25, hole: { minX: -1.5, maxX: 1.5, minZ: -25.72, maxZ: -19.1 } };
export const FLIGHTS: readonly Flight[] = [DESCENT, CREATURE_RAMP, ESCAPE];

/** Where a flight's tread stands `u` metres from its head (piece space). */
export function flightPoint(f: Flight, u: number, v = 0): P3 {
  const [dx, dz] = f.dir;
  const t = Math.max(0, Math.min(f.run, u));
  const y = f.topY - ((f.topY - LOWER_Y) * Math.ceil((t / f.run) * f.steps - 1e-9)) / f.steps;
  return [f.top[0] + dx * u - dz * v, y, f.top[1] + dz * u + dx * v];
}

/** The escape stairs' house on the forest floor: walls round the hole, its south face the sealed old way north. */
export const ESCAPE_HOUSE: Rect & { readonly roof: number } = { minX: -1.5, maxX: 1.5, minZ: -25.72, maxZ: -19.1, roof: 2.6 };

/** Gates (piece space boxes, closed). Each opens by `rootworks:gate`. */
export const GATES: Readonly<Record<'descent' | 'ramp' | 'service' | 'escape' | 'upper', { readonly min: P3; readonly max: P3 }>> = {
  descent: { min: [7.38, FOREST_Y, 8.5], max: [7.6, FOREST_Y + 2.2, 11.1] },
  ramp: { min: [-14.22, FOREST_Y, -18.1], max: [-14.0, FOREST_Y + 2.2, -15.9] },
  service: { min: [11.0, LOWER_Y, -9.35], max: [13.2, LOWER_Y + 2.4, -9.05] },
  escape: { min: [-1.3, LOWER_Y, -18.25], max: [1.3, LOWER_Y + 2.5, -18.05] },
  // The upper door: a box round its radial span (see UPPER_DOOR), built by rootworks.ts.
  upper: { min: [0, 0, 0], max: [0, 0, 0] },
};

// ------------------------------------------------------------------ lower

/** The lower floor's zones (all on LOWER_Y unless noted). */
export const LOWER_ZONES: ReadonlyArray<Rect & { readonly id: string; readonly y?: number }> = [
  { id: 'stair_foot', minX: 13.2, maxX: 17.6, minZ: 8.5, maxZ: 12.0 },
  { id: 'apron', minX: -0.4, maxX: 17.6, minZ: -0.2, maxZ: 8.5 },
  { id: 'basin_north', minX: -0.4, maxX: 13.2, minZ: -8.0, maxZ: -6.6 },
  // The bed the basin's rim stands on (under the rim and roots).
  { id: 'basin_bed', minX: 2.8, maxX: 10.2, minZ: -6.6, maxZ: -0.2 },
  { id: 'trench', minX: -0.4, maxX: 2.8, minZ: -6.6, maxZ: -0.2, y: LOWER_Y - 0.25 },
  { id: 'grate', minX: 10.2, maxX: 13.2, minZ: -6.6, maxZ: -0.2, y: LOWER_Y + 0.3 },
  { id: 'pumps', minX: 13.2, maxX: 17.6, minZ: -8.0, maxZ: -0.2 },
  { id: 'bypass', minX: -0.4, maxX: 2.0, minZ: -10.4, maxZ: -8.0 },
  { id: 'tunnel', minX: 6.0, maxX: 7.4, minZ: -10.4, maxZ: -8.0 },
  { id: 'service', minX: 11.0, maxX: 13.2, minZ: -10.4, maxZ: -8.0 },
  { id: 'oxygen', minX: -10.0, maxX: 14.0, minZ: -18.0, maxZ: -10.4 },
  { id: 'ramp_foot', minX: -14.0, maxX: -10.0, minZ: -18.0, maxZ: -16.0 },
];
/** The water in the trench and the basin (surface y). */
export const TRENCH_WATER_Y = LOWER_Y - 0.06;
/** The basin's rim (an octagon in this box) and the water inside it. */
export const BASIN: Rect & { readonly rimHeight: number; readonly cut: number } = { minX: 3.2, maxX: 9.8, minZ: -6.6, maxZ: -0.2, rimHeight: 0.5, cut: 1.3 };
/** The raised grate's height above the floor, and its step-ups at both ends. */
export const GRATE_RISE = 0.3;
/** The pumps on their plinths (centre x, z; along z). */
export const PUMPS: ReadonlyArray<{ readonly id: string; readonly x: number; readonly z: number }> = [
  { id: 'pump_1', x: 15.6, z: -6.2 },
  { id: 'pump_2', x: 15.6, z: -3.2 },
  { id: 'pump_3', x: 15.6, z: -0.7 },
];
export const PUMP_FOOT = { w: 2.6, d: 1.5, h: 1.5 } as const;
/** The filter band: housings across the hall between the basin and the oxygen room. */
export const FILTER_BAND = { minZ: -10.4, maxZ: -8.0, minX: -10.0, maxX: 17.6 } as const;
/** The crouch tunnel through the filter bank: its span (x) and the housing's underside over it. */
export const FILTER_TUNNEL = { minX: 6.0, maxX: 7.4, underside: LOWER_Y + CROUCH_CLEAR } as const;
/** The swinging work lamp over the tunnel's south mouth: its pivot under the beam. */
export const WORK_LAMP: P3 = [6.7, BEAM_UNDER + 0.05, -7.2];

/** The oxygen vessel: a horizontal tank along x on saddles. */
export const VESSEL = { x: -5.0, z: -14.2, r: 1.15, length: 4.4, axisY: LOWER_Y + 1.3 } as const;
/** The breaker and its shield (a plate on its west side, open at both ends). */
export const BREAKER_AT: P3 = [10.0, LOWER_Y, -14.6];
export const BREAKER_SHIELD: { readonly min: P3; readonly max: P3 } = { min: [9.05, LOWER_Y, -15.9], max: [9.3, LOWER_Y + 1.15, -13.3] };

/** The lower room's walls: every solid mass between the zones (floor to slab). */
export const LOWER_SOLIDS: ReadonlyArray<Rect & { readonly id: string }> = [
  // West bulkhead beside the trench, from the filter band to the apron's west end.
  { id: 'west_mass', minX: -6.0, maxX: -0.4, minZ: -10.4, maxZ: 8.5 },
  // Filter housings west of the tunnel, east of it, and the wall beyond the service gate.
  { id: 'filter_w', minX: 2.0, maxX: 6.0, minZ: -10.4, maxZ: -8.0 },
  { id: 'filter_e', minX: 7.4, maxX: 11.0, minZ: -10.4, maxZ: -8.0 },
  { id: 'filter_far', minX: 13.2, maxX: 17.6, minZ: -10.4, maxZ: -8.0 },
  { id: 'west_bypass_wall', minX: -10.0, maxX: -0.4, minZ: -10.4, maxZ: -10.0 },
];

/** The lower hall's outer bounds (walls stand just outside each zone). */
export const LOWER_OUTER: Rect = { minX: -14.0, maxX: 17.6, minZ: -18.0, maxZ: 12.0 };

// ------------------------------------------------------------------ anchors

/**
 * Room anchors (piece space; yaw in degrees, 0 faces -Z, 90 faces -X). The room files hold the same positions in world
 * space; `rootworks.test.ts` checks the two agree.
 */
export const ROOTWORKS_ANCHORS: Readonly<Record<string, { readonly pos: P3; readonly yaw: number }>> = {
  cons_shutter_giles: { pos: [27.4, 0, -2.7], yaw: 90 },
  cons_shutter_view: { pos: [22.2, FOREST_Y, -1.6], yaw: -90 },
  cons_shutter_exit: { pos: [24.1, 0, -14.6], yaw: 30 },
  cons_console: { pos: [17.2, FOREST_Y, 9.8], yaw: -90 },
  cons_descent: { pos: [6.4, FOREST_Y, 9.8], yaw: -90 },
  cons_basin: { pos: [6.5, LOWER_Y, 2.2], yaw: 0 },
  cons_filter: { pos: [6.7, LOWER_Y, -7.0], yaw: 0 },
  cons_filter_listen: { pos: [6.7, LOWER_Y, -11.6], yaw: 180 },
  cons_tank: { pos: [-3.1, LOWER_Y, -11.9], yaw: 0 },
  cons_tank_front: { pos: [-5.0, LOWER_Y, -11.7], yaw: 0 },
  cons_breaker: { pos: [10.9, LOWER_Y, -14.6], yaw: 90 },
  cons_escape: { pos: [0, LOWER_Y, -16.4], yaw: 0 },
  stalker_burn_end: { pos: [-8.7, LOWER_Y, -13.6], yaw: 0 },
  rootworks_ramp_head: { pos: [-15.2, FOREST_Y, -17.0], yaw: -90 },
  rootworks_ramp_foot: { pos: [-4.0, LOWER_Y, -17.0], yaw: -90 },
  rootworks_vestibule: { pos: [0, 0, -27.2], yaw: 0 },
  rootworks_upper_door: { pos: [5.6, 0, -27.0], yaw: -75 },
};

/**
 * Hunter waypoints (piece space) where routes can meet, for the encounter's short crossings (D3). All are on walkable
 * floor with 1 m clearance; each id says where it is.
 */
export const ROOTWORKS_WAYPOINTS: ReadonlyArray<{ readonly id: string; readonly pos: P3 }> = [
  { id: 'nursery_grate_mouth', pos: [16.0, FOREST_Y, 1.6] },
  { id: 'nursery_grate_end', pos: [16.0, FOREST_Y, 7.4] },
  { id: 'nursery_console_front', pos: [16.2, FOREST_Y, 9.8] },
  { id: 'nursery_soil_end', pos: [16.0, FOREST_Y, 13.4] },
  { id: 'nursery_soil_mouth', pos: [6.0, FOREST_Y, 13.4] },
  { id: 'nursery_island_n', pos: [11.5, FOREST_Y, 4.1] },
  { id: 'nursery_island_s', pos: [11.5, FOREST_Y, 7.0] },
  { id: 'descent_head', pos: [6.4, FOREST_Y, 9.8] },
  { id: 'garden_ramp_head', pos: [-15.4, FOREST_Y, -17.0] },
  { id: 'lower_ramp_foot', pos: [-4.0, LOWER_Y, -17.0] },
  { id: 'stair_foot', pos: [15.0, LOWER_Y, 9.8] },
  { id: 'apron_east', pos: [14.6, LOWER_Y, 4.6] },
  { id: 'apron_mid', pos: [6.5, LOWER_Y, 2.2] },
  { id: 'apron_west', pos: [1.2, LOWER_Y, 4.6] },
  { id: 'trench_south', pos: [1.2, LOWER_Y - 0.25, -1.0] },
  { id: 'trench_north', pos: [1.2, LOWER_Y - 0.25, -5.6] },
  { id: 'grate_south', pos: [11.7, LOWER_Y + GRATE_RISE, -1.0] },
  { id: 'grate_north', pos: [11.7, LOWER_Y + GRATE_RISE, -5.6] },
  { id: 'basin_north_mid', pos: [6.5, LOWER_Y, -7.3] },
  { id: 'tunnel_south', pos: [6.7, LOWER_Y, -7.3] },
  { id: 'tunnel_north', pos: [6.7, LOWER_Y, -11.4] },
  { id: 'bypass_south', pos: [0.8, LOWER_Y, -7.3] },
  { id: 'bypass_north', pos: [0.8, LOWER_Y, -11.4] },
  { id: 'service_south', pos: [12.1, LOWER_Y, -7.3] },
  { id: 'service_north', pos: [12.1, LOWER_Y, -11.4] },
  { id: 'oxygen_mid', pos: [3.0, LOWER_Y, -13.6] },
  { id: 'oxygen_east', pos: [12.2, LOWER_Y, -12.0] },
  { id: 'vessel_front', pos: [-5.0, LOWER_Y, -11.7] },
  { id: 'vessel_east', pos: [-1.8, LOWER_Y, -15.0] },
  { id: 'escape_foot', pos: [0, LOWER_Y, -16.4] },
];

/** Every rect a forest plant must keep out of (the room files' foliage `exclude` carries the same as `r` zones). */
export const FOREST_KEEPOUTS: readonly Rect[] = [
  { minX: 6.6, maxX: 25.6, minZ: 2.2, maxZ: 16.2 },
  { ...DESCENT.hole, minX: DESCENT.hole.minX - 1.4, maxX: DESCENT.hole.maxX + 0.4, minZ: DESCENT.hole.minZ - 0.4, maxZ: DESCENT.hole.maxZ + 0.4 },
  { minX: CREATURE_RAMP.hole.minX - 1.6, maxX: CREATURE_RAMP.hole.maxX + 0.4, minZ: CREATURE_RAMP.hole.minZ - 0.4, maxZ: CREATURE_RAMP.hole.maxZ + 0.4 },
  { minX: ESCAPE_HOUSE.minX - 0.5, maxX: ESCAPE_HOUSE.maxX + 0.5, minZ: ESCAPE_HOUSE.minZ - 0.2, maxZ: ESCAPE_HOUSE.maxZ + 0.6 },
  { minX: COLLAR.x - COLLAR.r - 0.3, maxX: COLLAR.x + COLLAR.r + 0.3, minZ: COLLAR.z - COLLAR.r - 0.3, maxZ: COLLAR.z + COLLAR.r + 0.3 },
];

/** A point (piece space) on the walkway ring at `deg` and radius `r`. */
export function ringPoint(deg: number, r: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, Math.cos(a) * r];
}
