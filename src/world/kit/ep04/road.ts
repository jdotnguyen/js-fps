import * as THREE from 'three';
import { PieceBuilder, type PieceDef, type Vec3 } from '../types.ts';
import { Decor, wall, floor, ceiling } from './roadFinish.ts';
import { flat } from './roadFlat.ts';
import { harbour, flights, street } from './roadQuay.ts';

export { roadCarOffset } from './roadQuay.ts';

/** Keep script targets and the collision/dressing tests in level metres. */
export const ROAD = {
  bench: [0, 1.15, -1.45],
  printer: [0.94, 0.9, -1.36],
  folder: [-0.94, 0.84, -1.35],
  buds: [1.42, 0.8, -1.36],
  whiteboard: [1.72, 1.6, 0.1],
  case: [1.53, 1, 1.26],
  computer: [-0.69, 1.14, -1.47],
  door: [0, 1.2, 6],
  food: [-8.3, 0.96, 5.4],
  pass: [-7.45, 1, 5.4],
  plates: [-8.94, 1.64, 5.5],
  fridge: [-9.26, 1.23, 3.84],
  dinner: [-6.15, 0.8, 4.22],
  seat: [-6.15, 0, 3.22],
  nickSeat: [-6.15, 0, 5.22],
  sofa: [-3.7, 0.6, 0.36],
  phone: [-3.7, 0.61, 0.36],
  stereo: [-5.77, 0.9, -1.5],
  tv: [-4.65, 1.36, -1.61],
  fish: [-3.18, 1.24, -1.5],
  grad: [-2.15, 1.78, 1.5],
  tide: [-2.15, 1.48, 1.1],
  balcony: [-7.6, 1, -2],
  scope: [-8, 1.3, -5.23],
  answer: [-8.96, 1, 2.36],
  darts: [-9.7, 1.73, 0],
  tape: [-7.33, 0, 0],
  bag: [4.94, 0.8, 4.34],
  jumper: [2.92, 1.16, 5.53],
  box: [3.88, 0.66, 5.53],
  mirror: [4, 1.63, -1.67],
  laundry: [5.29, 0.79, 0.38],
  selfie: [-7.43, 1.26, 5.16],
  pose: [-3.72, 0, 2.69],
  nickPose: [-4.4, 0, 2.37],
  latch: [0, -10.7, 34],
  car: [5, -11, 37.68],
  carSeat: [5.4, -11.56, 38.15],
  carStep: [5.4, -12, 37.0],
} satisfies Record<string, Vec3>;

type Build = (d: Decor) => void;
function prop(id: string, build: Build): PieceDef {
  return {
    id,
    family: 'prop',
    footprint: [0, 0],
    generate() {
      const d = new Decor();
      build(d);
      return d.b.build();
    },
  };
}

// Open air and sloping landings use their room cells for visibility only.
const open = (id: string): PieceDef => ({
  id,
  family: 'structure',
  footprint: [1, 1],
  generate: () => new PieceBuilder().build(),
});
export const ROAD_PIECES = [
  floor,
  wall,
  ceiling,
  open('floor_road_void'),
  open('wall_road_void'),
  open('ceiling_road_void'),
  prop('road_flat', (d) => {
    flat(d);
    harbour(d);
  }),
  prop('road_flights', flights),
  prop('road_quay', street),
];

/** Rebuild the same interior without the evening world, weather or listeners. */
export function roadDaylight(champagne: boolean): THREE.Group {
  const d = new Decor();
  flat(d);
  d.state(
    {
      road_champagne: champagne,
      road_fridge: !champagne,
      road_eaten: true,
      road_folder: true,
      road_buds: true,
      road_case: true,
      road_phone: true,
      road_pass: true,
      road_worn: true,
      road_jumper: 'navy',
    },
    30,
  );
  // The bench chair is outside Josh's first-person view during the evening.
  d.box(d.teal, 0, .44, -.46, .52, .094, .52, .04);
  d.box(d.teal, 0, .82, -.19, .51, .58, .095, .04);
  for (const x of [-.2,.2]) {
    d.box(d.wood, x, .41, -.2, .04, .82, .04);
    d.box(d.wood, x, .2, -.65, .04, .4, .04);
  }
  d.box(d.dark, -.38, .797, -1.08, .095, .021, .18, .01);
  d.box(d.glow(0x8bc6bf), -.38, .809, -1.08, .085, .002, .16);
  const room = d.b.object;
  d.box(d.wood, -2, -0.05, 2, 16, 0.1, 8);
  d.box(d.ivory, -2, 3.25, 2, 16, 0.1, 8);
  for (const x of [-9.88, 5.88]) d.box(d.plaster, x, 1.6, 2, 0.24, 3.2, 8);
  d.box(d.plaster, -2, 1.6, 5.88, 16, 3.2, 0.24);
  d.box(d.glow(0xe0ecfb), -2, 1, -8, 28, 14, 0.2);
  d.box(d.plaster, 0, 0.42, -1.88, 4, 0.84, 0.24);
  d.box(d.plaster, 0, 3, -1.88, 4, 0.4, 0.24);
  for (const x of [-1.67, 0, 1.67]) d.box(d.ivory, x, 1.87, -1.88, 0.09, 2.08, 0.2);
  const sun = new THREE.DirectionalLight(0xffe9c8, 2.1);
  sun.position.set(-3, 5, -7);
  room.add(sun, new THREE.HemisphereLight(0xf6f7ff, 0xc4a084, 1.5));
  return room;
}
