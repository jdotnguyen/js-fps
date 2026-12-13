import { piece } from '../../researchStudy.ts';
import type { PropData } from '../../../../types/level.ts';
import { SYNTH_BENCH_TOP } from '../../../../../world/kit/chemSynth.ts';

// Campaign coordinates. Keep both apertures and the entire operating end fixed.
export const entrance = piece('glass_slide', 88, 76, 270);
export const neil = { bench: [94.5, 76.4], greet: [92.6, 76.3], machine: [100.2, 76.5] } as const;
const item = (x: number, z: number, type: string, liquid = 'amber', y = SYNTH_BENCH_TOP) =>
  piece('lab_item', x, z, 0, { type, liquid, fixed: true }, y);
export const lab: PropData[] = [
  piece('wall_glass_partition', 92, 80, 90, { height: 3.6, acoustic: 'sealed', palette: 'dock' }),
  piece('synthesis_reveal', 90, 80, -90),
  piece('door_sign', 90.32, 76, 270, { title: 'RESEARCH WING', sub: 'RESEARCH SPINE', height: 0.48, y: 2.74 }),
  piece('door_sign', 89.68, 76, 90, { title: 'SYNTHESIS LAB', width: 3.03, height: 0.48, y: 2.74 }),
  piece('synthesis_chart', 94.02, 74.105, 180),
  piece('synthesis_island', 94.5, 75.45, 180),
  item(93.45, 75.6, 'rack', 'teal'),
  item(93.68, 75.25, 'flask'),
  item(93.96, 75.38, 'beaker', 'teal'),
  item(94.2, 75.22, 'bottle'),
  item(95.42, 75.52, 'scope'),
  item(95.12, 75.67, 'tray'),
  piece('synthesis_freezer', 96.98, 74.6, 180),
  piece('synthesis_hood', 99.04, 74.6, 180),
  piece('bay_fern', 98.22, 74.63, 180, {}, 2.36),
  item(98.62, 74.7, 'flask', 'teal'),
  item(98.89, 74.83, 'bottle'),
  item(99.46, 74.78, 'rack'),
  item(99.27, 74.61, 'beaker'),
  piece('bio_wash_station', 100.51, 74.39, 180),
  piece('wall_clock', 100.51, 74.14, 180, { y: 2.44 }),
  piece('synthesis_alcove', 101.25, 78, 90),
  piece('chem_synthesizer', 101.25, 78, 90, {
    id: 'bs03', bench: false, variant: 0, readyFlag: 'wing_lab_met', doneFlag: 'wing_batch47_done',
  }),
  piece('radio', 101, 77.16, 75, {}, SYNTH_BENCH_TOP),
  piece('notice_board', 101.85, 75.92, 90, { text: 'BATCH 47', detail: 'CALIBRATE BEFORE EVERY RUN' }),
  piece('sample_cart', 100.95, 80.95, 90),
  piece('tag_poster', 101.82, 80.66, 90, { slogan: 'CLEAN HANDS. CLEAN DATA.' }),
  piece('lab_cabinet', 93.3, 81.49),
  piece('console', 95.16, 81.35, 0, { screen: 'log' }),
  piece('chair', 95.3, 80.48, 190, { fixed: true }),
  piece('storage_shelf', 97.12, 81.58, 0, { width: 1.6 }),
  piece('incubator_stack', 98.89, 81.82),
  piece('potted_plant', 91.05, 74.73, 0, { kind: 'fern', pot: 'white' }),
  piece('ceiling_vent', 96, 76.6, 0, { id: 'w3_vent', ceiling: 2.98, size: 0.8 }),
  piece('synthesis_drain', 99.65, 78),
];
for (const x of [92, 96, 100]) {
  for (const z of [76, 80]) lab.push(
    piece('floor', x, z, 0, { material: 'concreteFloor' }),
    piece('bay_services', x, z, 90),
  );
  lab.push(piece('bay_wall', x, 74, 180, { kind: 'office' }), piece('bay_wall', x, 82));
}
for (const z of [76, 80]) lab.push(piece('bay_wall', 102, z, 90, { kind: 'office' }));
for (const [x, z] of [[92.45, 76], [94.8, 75.6], [97.82, 76.8], [100.2, 75.55], [95.2, 80.7], [100, 79.4]] as const) {
  lab.push(piece('bay_strip', x, z, 90, { office: true }, 2.91));
}

// Full width of W2. The two end walls are temporary study limits.
export const spine: PropData[] = [
  piece('tag_poster', 82.16, 77.11, -90, { slogan: 'THALASSA DEEP' }),
  piece('bay_trolley', 83.08, 79.9, -90), piece('bay_riser', 82.09, 75.7, -90, { feed: true }),
  piece('service_panel', 82.09, 78.38, -90, { warped: false }),
  piece('corridor_fixture', 82.09, 79.4, -90, { y: 2.5 }),
  piece('corridor_fixture', 82.09, 73.6, -90, { y: 2.5 }),
];
for (const x of [84, 88]) {
  spine.push(piece('bay_wall', x, 70, 180), piece('bay_wall', x, 86),
    piece('corridor_lane', x, 78, 0, { run: 'w3-spine-' + x, length: 16, width: 0.08, wear: 0.84 }));
  for (const z of [72, 76, 80, 84]) {
    spine.push(piece('corridor_deck', x, z, 0, { material: 'concreteFloor' }), piece('bay_services', x, z),
      piece('bay_strip', x, z, 0, {}, 2.93));
    if (x === 84) spine.push(piece('bay_wall', 82, z, -90));
    else if (z !== 76 && z !== 80) spine.push(piece('bay_wall', 90, z, 90));
  }
}