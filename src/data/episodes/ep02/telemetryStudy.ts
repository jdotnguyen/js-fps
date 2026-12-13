import { joinOffset, type Socket } from '../../../world/roomJoin.ts';
import { office, piece, spine, type StudyRoom } from './researchStudy.ts';

// West edge x=0. The common viewer still places the glass in its north bay.
// The private W4 viewer uses the campaign sockets below with the same interior.
export const telemetry: StudyRoom = {
  window: { ...office.window, at: [0, office.window.at[1], -2] },
  people: [], doors: [],
  pieces: [
    piece('telemetry_shell', 4, 0),
    piece('hardware_rack', 1.26, -3.93, 180, { width: 1.86, height: 2.41 }),
    piece('telemetry_archive', 3.44, -3.72, 180, { records: true }),
    piece('telemetry_archive', 6.87, -3.72, 180),
    piece('hardware_rack', 7.91, 2.36, 90, { width: 1.12, height: 2.32 }),
    piece('wall_clock', 5.28, -3.9, 180, { hour: 4, minute: 51, y: 2.31, radius: 0.268 }),
    piece('corridor_fixture', 4.48, -3.9, 180, { y: 2.85 }),
    piece('telemetry_survey', 7.91, -1.43, 90),
    piece('bay_fern', 3.55, 2.56, 0, {}, 2.38),
    piece('office_desk', 3.62, 3.44, 0, { width: 1.8, monitor: false, papers: 0, top: 'panel' }),
    piece('chair', 3.56, 2.65, 164, { fixed: true }),
    piece('console_bank', 6.98, 3.44, 0, { width: 1.4, mode: 'lab', notice: 'STATION LINK|DISTRESS RELAY · HELD|UPLINK TOKYO · ACTIVE' }),
    piece('document', 6.98, 3.665, 0, { doc: 'wing_tokyo_uplink', look: 'screen', prompt: 'Read the screen' }, 1.15),
    piece('telemetry_pod', 4.94, 0),
    piece('corridor_lane', 4, -2.53, 90, { run: 'archive', length: 7.86, width: 0.071, wear: 0.95 }),
    piece('corridor_lane', 4, 2.16, 90, { run: 'console', length: 7.86, width: 0.071, wear: 0.83 }),
  ],
};
for (const x of [2, 6]) for (const z of [-2, 2]) {
  telemetry.pieces.push(
    piece('corridor_deck', x, z, 0, { material: 'concreteFloor' }),
    piece('bay_wall', x, z * 2, z < 0 ? 180 : 0),
  );
  if (x === 6) telemetry.pieces.push(piece('bay_wall', 8, z, 90));
}
export const telemetryOrigin = joinOffset(spine.window, telemetry.window);

export function officeState(breach: boolean): StudyRoom {
  const pieces = [
    piece('bookshelf', 1.79, 3.67, 0, { width: 1.2, height: 2, seed: 21, fallen: breach }),
    piece('ceiling_vent', 5.1, 0, 180, { id: 'w4_vent', size: 1.38, ceiling: 3.49 }),
    piece('telemetry_work', 4.94, 0, 0, { breach }),
    piece('telemetry_work', 3.62, 3.44, 0, { breach, sideDesk: true }),
  ];
  for (const x of [3.98, 6.59]) for (const z of [-1.49, 1.49]) {
    pieces.push(piece('bay_strip', x, z, 90, { office: true, off: breach && (x < 5 || z > 0) }, 3.19));
  }
  if (breach) {
    pieces.push(
      piece('chair', 4.11, -1.5, 121, { tipped: true }),
      piece('chair', 3.54, 1.91, 159, { tipped: true }),
      piece('document', 1.16, 0.48, 51, { look: 'sheet' }, 0.005),
      piece('document', 2.19, 0.41, 9, { look: 'papers' }, 0.005),
      piece('blood_decal', 5.13, -2.97, 19, { width: 1.69, height: 1.04, variant: 'pool', seed: 'w4_north_pool' }),
      piece('blood_decal', 5.69, 1.94, 121, { width: 1.35, height: 1.64, variant: 'pool', seed: 'w4_south_pool' }),
      piece('blood_decal', 4.64, -0.14, 0, { flush: true, count: 17, width: 0.18, height: 0.2, spreadW: 0.88, spreadH: 0.83, seed: 'w4_desk' }, 0.775),
      piece('blood_decal', 5.28, -3.905, 180, { surface: 'wall', count: 23, width: 0.56, height: 0.52, spreadW: 1.35, spreadH: 1.5, y: 1.13, seed: 'w4_north' }),
      piece('blood_decal', 7.895, -0.21, 90, { surface: 'wall', count: 19, width: 0.51, height: 0.49, spreadW: 3.21, spreadH: 1.08, y: 0.79, seed: 'w4_east' }),
    );
  } else {
    pieces.push(piece('chair', 4.89, -1.19, 185, { seat: true }), piece('chair', 4.91, 1.19, -8, { seat: true }));
  }
  return {
    window: telemetry.window, doors: [], pieces,
    people: breach ? [
      { look: 'petrakis', pose: 'corpseWallSlump', gesture: '', start: 0, pos: [5.23, 0, -3.48], rot: 180 },
      { look: 'hartley', pose: 'corpseSprawled', gesture: '', start: 0, pos: [4.98, 0, 2.22], rot: 117 },
    ] : [
      { look: 'petrakis', pose: 'sit_chair_lean', gesture: 'sit_chair', start: 3.8, pos: [4.89, 0, -1.19], rot: 185 },
      { look: 'hartley', pose: 'sit_chair_talk', gesture: 'sit_chair_hands', start: 0.6, pos: [4.91, 0, 1.19], rot: -8 },
    ],
  };
}

// Only Jay can search. These folders sit north of the full seeded book spill.
export const files = [
  piece('document', 1.28, -0.32, 100, { doc: 'wing_b47_acquisition', look: 'folder', prompt: 'Read the folder' }, 0.005),
  piece('document', 2.12, -0.61, 15, { doc: 'wing_vault_transfers', look: 'folder', prompt: 'Read the folder' }, 0.005),
  piece('document', 2.96, -0.29, 250, { doc: 'wing_core_segregation', look: 'folder', prompt: 'Read the folder' }, 0.005),
];

export const offices: StudyRoom = {
  ...telemetry,
  window: { at: [0, 0.35, 2], facing: 'w', kind: 'window', width: 3.9, height: 2.25 },
  pieces: [...telemetry.pieces, piece('wall_glass_partition', 2, 2, 90, { height: 3.6, acoustic: 'sealed', area: 'dock' })],
};
export const slider: Socket = { at: [0, 0, -2], facing: 'w', kind: 'door', width: 2, height: 2.4 };

// Keep both faces of the moving leaves clear. Marks sit on the jamb plates,
// their surrounds and the deck on the office side of the threshold.
export const threshold = [piece('blood_decal', 0.81, -2, 31, {
  variant: 'smear', width: 0.84, height: 0.67, seed: 'w4_threshold',
})];
for (const face of [-1, 1]) for (const side of [-1, 1]) {
  threshold.push(
    piece('blood_decal', face * 0.315, -2 + side * 1.16, -90 * face, {
      surface: 'wall', y: 1.1, width: 0.1, height: 0.14, count: 6, spreadW: 0.04, spreadH: 1.63, seed: 'jamb' + face + side,
    }),
    piece('blood_decal', face * 0.25, -2 + side * 1.61, -90 * face, {
      surface: 'wall', y: 1.18, width: 0.23, height: 0.26, count: 9, spreadW: 0.19, spreadH: 1.63, seed: 'frame' + face + side,
    }),
  );
}

// A short approach on either side of W4. Leave both shared edges open.
export const approach: StudyRoom['pieces'] = [];
for (const z of [-6, -2, 2, 6]) {
  approach.push(
    piece('corridor_deck', -2, z, 0, { material: 'concreteFloor' }),
    piece('bay_wall', -4, z, -90),
    piece('bay_services', -2, z),
    piece('bay_strip', -2, z, 0, {}, 2.935),
  );
  if (Math.abs(z) === 6) {
    approach.push(piece('bay_wall', 0, z, 90), piece('bay_wall', -2, Math.sign(z) * 8, z < 0 ? 180 : 0));
  }
}
for (const side of [-1, 1]) {
  approach.push(piece('corridor_lane', -2 + side, 0, 0, { length: 16, run: 'w4-hall-' + side, width: 0.084, wear: 0.88 }));
}
approach.push(piece('bay_riser', -3.91, -3, -90), piece('corridor_fixture', -3.91, 1.46, -90, { y: 2.63 }));
