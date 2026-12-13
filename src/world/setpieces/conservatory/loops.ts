import { ROOTWORKS_WAYPOINTS, toWorld } from '../../kit/rootworksLayout.ts';

export interface LoopStop {
  readonly anchor: string;
  readonly listen: number;
  readonly crossing?: boolean;
}

// Patrol coordinates are in world space like the mover. Each point is a destination,
// not a straight segment. The navmesh chooses the route around steel and planting.
function stop(anchor: string, listen = 0, crossing = false) {
  const point = ROOTWORKS_WAYPOINTS.find(p => p.id === anchor);
  if (!point) throw new Error('Missing Rootworks crossing ' + anchor);
  const [x, y, z] = toWorld(point.pos);
  return { anchor, pos: { x, y, z }, listen, crossing };
}

const nursery = [
  stop('nursery_grate_mouth', 0.65, true), stop('nursery_grate_end'),
  stop('nursery_console_front', 0.85), stop('nursery_soil_end'),
  stop('nursery_soil_mouth', 1.45), stop('descent_head', 0.75),
];
const basin = [
  stop('bypass_north', 1.1, true), stop('trench_north', 0.7),
  stop('trench_south'), stop('apron_mid', 0.95),
  stop('grate_south'), stop('grate_north', 1.15), stop('basin_north_mid'),
];
const vessel = [
  stop('service_north', 0.7, true), stop('tunnel_north'),
  stop('oxygen_mid', 1.1), stop('bypass_north', 0.75),
];

export const STALKER_LOOPS = { lights: nursery, tank: basin, breaker: vessel };
// From the upper ramp the hunter crosses the open strip behind the vessel,
// turns before the escape door and comes round the west side of filtration.
export const PUMP_ROUTE = [
  stop('garden_ramp_head').pos, stop('lower_ramp_foot').pos,
  { x: 4.8, y: 27.5, z: -57 }, stop('bypass_north').pos, stop('bypass_south').pos,
];

// A short loop can fit entirely inside the restart safety radius. These
// approach points lead into the loop once, keeping later passes short.
export const RESTART_APPROACH = {
  descent: { anchor: 'cons_shutter_view', pos: { x: 26.2, y: 30.8, z: -41.6 }, listen: 1 },
  basin: stop('service_north', 1),
  filter: stop('apron_west', 1),
};
