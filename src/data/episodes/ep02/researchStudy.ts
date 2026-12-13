import type { PropData } from '../../types/level.ts';
import type { PieceParams, Vec3 } from '../../../world/kit/types.ts';
import { observation } from '../../../world/kit/researchBay.ts';
import { joinOffset, type Socket } from '../../../world/roomJoin.ts';

export interface StudyRoom {
  pieces: PropData[];
  doors: { pos: Vec3; rot: number; label: string }[];
  people: { look: string; pose: string; gesture: string; start: number; pos: Vec3; rot: number }[];
  window: Socket;
}

export function piece(kit: string, x: number, z: number, rot = 0, params: PieceParams = {}, y = 0): PropData {
  return { kit, pos: [x, y, z], rot, params };
}

const { sill, width, head } = observation;
const pane = { kind: 'window', width, height: head - sill } as const;
export const office: StudyRoom = {
  window: { ...pane, at: [-2, sill, 0], facing: 'w' },
  doors: [],
  pieces: [
    piece('floor', 0, 0, 0, { material: 'vinylPanel' }),
    piece('ceiling', 0, 0, 0, { height: 3.2, material: 'officeCeiling', fixture: false }),
    piece('bay_wall', 0, -2, 180, { kind: 'office' }),
    piece('bay_wall', 0, 2, 0, { kind: 'office' }),
    piece('bay_wall', 2, 0, 90, { kind: 'office' }),
    piece('bay_strip', -1, 0, 0, { office: true }, 2.94),
    piece('bay_strip', 0.94, 0, 0, { office: true }, 2.94),
    piece('telemetry_archive', -0.87, -1.734, 180),
    piece('telemetry_archive', 0.87, -1.734, 180, { records: true }),
    piece('telemetry_archive', 1.73, 0, 90, { records: true }),
    piece('office_desk', -0.67, -0.08, 119, { width: 1.8, monitor: false, papers: 0 }),
    piece('telemetry_station', -0.67, -0.08, 119),
    piece('chair', -1.6, -0.69, -145, { seat: true }),
    piece('chair', -1.12, 0.81, 4, { seat: true }),
    piece('bay_fern', -1.47, -0.13, 0, {}, 2.24),
    piece('potted_plant', 1.43, 1.46),
    piece('service_panel', 0.22, 1.93, 0, { warped: false }),
  ],
  people: [
    { look: 'hartley', pose: 'sit_chair_talk', gesture: 'sit_chair_hands', start: 1.8, pos: [-1.6, 0, -0.69], rot: -145 },
    { look: 'petrakis', pose: 'sit_chair', gesture: 'sit_chair_lean', start: 4.35, pos: [-1.12, 0, 0.81], rot: 4 },
  ],
};

export const spine: StudyRoom = {
  window: { ...pane, at: [2, sill, -4], facing: 'e' },
  doors: [
    // Door pivots are the cell centre. buildDoor puts the leaf on its local north edge.
    { pos: [0, 0, -12], rot: 90, label: 'STALKER VAULT' },
    { pos: [0, 0, -12], rot: -90, label: 'SPECIMEN VAULT' },
    { pos: [0, 0, -20], rot: 0, label: '06   CONTAINMENT' }, { pos: [0, 0, 0], rot: 180, label: '01   TRANSFER' },
  ],
  pieces: [
    piece('corridor_fascia', 0, -3.61, 0, { span: 3.49, label: 'RESEARCH WING', y: 2.737, height: 0.464, ceiling: 3.25, weathered: true }),
    piece('corridor_plate', -1.93, -4.48, -90, { y: 1.719 }),
    piece('corridor_fixture', -1.93, -4.52, -90, { y: 2.706 }),
    piece('bay_tracks', 0, -4.4),
    piece('bay_trolley', -1.593, -4.63, -90),
    piece('bay_riser', -1.93, -5.51, -90, { feed: true }),
    piece('bay_riser', -1.93, -9.54, -90),
    piece('service_panel', 1.93, -9.16, 90, { y: 1.72, warped: false }),
    piece('service_panel', -1.93, -14.98, -90, { y: 1.19, warped: false }),
    piece('bay_riser', 1.93, -15.08, 90, { feed: true }),
    piece('pressure_gauge', -1.93, -16.72, -90, { y: 1.52 }),
    piece('bay_riser', -1.93, -19.29, -90, { feed: true }),
    piece('service_panel', 1.93, -20.43, 90, { y: 1.07, warped: false }),
    piece('corridor_fixture', 0, -21.74, 180, { y: 2.95 }),
    piece('bay_portal', 0, -2.61, 0, { openRight: true }),
  ],
  people: [
    // Pruitt leans against the west return. Kerrigan faces the approach from B.
    { look: 'jay', pose: 'lean_wall', gesture: 'lean_wall_glance', start: 6.52, pos: [-1.443, 0, -9.01], rot: -119 },
    { look: 'jay', pose: 'idle_crossed', gesture: 'idle_crossed_glance_other', start: 0.3, pos: [1.45, 0, -9.72], rot: 143 },
  ],
};

// The central pair is the study. The approach and return bays establish depth and scale.
for (const z of [0, -4, -8, -12, -16, -20]) {
  spine.pieces.push(
    piece('corridor_deck', 0, z, 0, { material: 'concreteFloor' }),
    piece('bay_services', 0, z),
    piece('bay_strip', 0, z - 0.85, 0, {}, 2.935),
    piece('bay_strip', 0, z + 1.15, 0, {}, 2.935),
  );
  if (z < 0 && z > -20 && z !== -8) spine.pieces.push(piece('bay_portal', 0, z - 2));
  if (z !== -12) {
    spine.pieces.push(piece('bay_wall', -2, z, -90));
    if (z !== -4) spine.pieces.push(piece('bay_wall', 2, z, 90));
  }
  for (const side of [-1, 1]) {
    if (z === -16 || (z === -20 && side < 0)) {
      spine.pieces.push(piece('corridor_fixture', side * 1.93, z + side * 0.45, side * 90));
    }
  }
}

// Keep the display returns between the office bay and the sealed bulkheads.
// In W2 the B pair lives north of its door. These opposed faces test the approach.
for (const side of [-1, 1]) {
  const rot = side * 90;
  const west = side < 0;
  const specimen = west ? 'stalker' : 'juggernaut';
  const x = side * 1.69;
  spine.pieces.push(
    piece('bay_riser', side * 1.935, west ? -7.24 : -6.78, rot, { feed: !west }),
    // Box in the conduit ends and carry the displays on one steel crossbar.
    piece('half_wall', side * 1.805, -7, rot, { width: 1.78, height: 0.44, material: 'steelBrushed' }),
    piece('half_wall', side * 1.805, -7, rot, { width: 1.78, height: 0.76, material: 'steelScratched' }, 2.84),
    piece('corridor_trim', side * 1.676, -7, rot, { length: 1.78, y: 0.245, band: 0.32, finish: '#45625a' }),
    piece('half_wall', side * 1.81, -7, rot, { width: 1.7, height: 0.18, material: 'steelBrushed' }, 1.46),
    piece('specimen_screen', x, -7 - 0.43 * side, rot, { specimen, page: 'blueprint', width: 0.73, y: 1.55 }),
    piece('specimen_screen', x, -7 + 0.43 * side, rot, {
      specimen, page: 'telemetry', width: 0.73, y: 1.55, id: west ? '' : 'w2_jugg_tele',
    }),
    piece('door_sign', side * 1.664, -7, rot, { title: west ? 'A-09' : 'B-47', width: 1.04, height: 0.33, y: 2.095 }),
    piece('corridor_trim', side * 1.739, -12, rot, { length: 2.22, y: 2.89, band: 0.185, finish: '#45625a' }),
    piece('corridor_lane', side * 1.14, -10, 0, { width: 0.084, length: 24, wear: 0.97, run: west ? 'vault' : 'office' }),
    piece('bay_pendant', side * 1.122, west ? -8.84 : -9.58, 0, {}, 2.56),
    piece('bay_pendant', side * 1.04, -3.61, 0, { alarm: true }, 2.505),
  );

  // Quarter bends from the ceiling bundles into collars above the jambs.
  for (const z of [-10.97, -13.03]) {
    const source = west ? 0.645 : 1.122;
    const path = [[source, 3.12], [1.36, 3.12], [1.475, 3.098], [1.572, 3.032],
      [1.637, 2.934], [1.66, 2.82], [1.66, 2.746]] as const;
    spine.pieces.push(piece('coolant_line', 0, z, 0, {
      radius: west ? 0.085 : 0.061, collars: '0,6',
      path: path.map(([u, y]) => [side * u, y, 0].join(',')).join(';'),
    }));
  }
}

for (const door of spine.doors) {
  spine.pieces.push(piece('bay_jamb', door.pos[0], door.pos[2], door.rot, { label: door.label }));
}

export const officeOrigin = joinOffset(spine.window, office.window);
// Both solo views keep the boundary. Assembly adds it only once.
export const frontage = piece('bay_wall', spine.window.at[0], spine.window.at[2], 90, { kind: 'glass' });
