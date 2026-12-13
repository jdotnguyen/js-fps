import * as THREE from 'three';
import { at, cylinderBetween, rounded } from '../../geom.ts';
import { AoMergeBuilder } from '../../merge.ts';
import type { PieceBuilder } from '../../types.ts';
import { surface } from './surfaces.ts';

const V = THREE.Vector3;
const PI = Math.PI;

// Local to the chamber centre (86, 88). The jambs and their moving covers
// share the same pivots, with +Z pointing into the wash on each side.
export const dockDoors: [string, number, number, number][] = [
  ['D_W9_W8', -2, 2, PI],
  ['D_W2_W9', 2, -2, 0],
];

// The shared slide and its collider own travel. A stainless pressing rides on
// each room-facing half. All hardware must fit in the original 30 cm pocket.
function pressing(side: number, dock: boolean, plate: THREE.Material, chrome: THREE.Material) {
  const mb = new AoMergeBuilder();
  const panel = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = .006) =>
    mb.add(rounded(w, h, d, r, 2), mat, at(x, y - 1.2, z));
  const screw = (x: number, y: number, z: number, r: number) =>
    mb.add(new THREE.CylinderGeometry(r, r, .007, 8), chrome, at(x, y - 1.2, z, PI / 2));
  panel(plate, 0, 1.207, .128, .994, 2.394, .048, .013);
  panel(chrome, -side * .472, 1.21, .155, .012, 2.35, .011);
  const brush = new THREE.MeshStandardMaterial({ color: 0x191b19, roughness: .8 });
  panel(brush, -side * .493, 1.21, .155, .013, 2.36, .009);
  if (dock) {
    panel(chrome, 0, .172, .158, .953, .257, .014);
    for (const y of [.08, .262]) for (const x of [-.415, -.12, .12, .415]) screw(x, y, .167, .011);
    // Three cast roller shoes and their pins disappear inside the pocket.
    for (const y of [.54, 1.26, 1.99]) {
      panel(chrome, side * .397, y, .169, .184, .145, .04, .012);
      mb.add(new THREE.CylinderGeometry(.027, .027, .184, 12), plate, at(side * .474, y - 1.2, .196));
      for (const dy of [-.043, .043]) screw(side * .34, y + dy, .192, .012);
    }
    // Centre pull with two feet, bends and hand clearance. Keep z < .3.
    const x = -side * .363;
    for (const dy of [-.248, .248]) {
      panel(chrome, x, 1.27 + dy, .161, .092, .148, .021, .01);
      for (const k of [-1, 1]) screw(x, 1.27 + dy + k * .053, .174, .009);
      mb.add(cylinderBetween(new V(x, .07 + dy, .17), new V(x, .07 + dy, .202), .035, 14), plate);
    }
    const pull = new THREE.CatmullRomCurve3([
      new V(x, -.178, .191), new V(x, -.178, .22), new V(x, -.156, .244),
      new V(x, -.114, .251), new V(x, .254, .251), new V(x, .296, .244),
      new V(x, .318, .22), new V(x, .318, .191),
    ]);
    mb.add(new THREE.TubeGeometry(pull, 26, .021, 14), chrome);
  } else {
    panel(chrome, side * .48, 1.205, .154, .028, 2.39, .012);
    panel(chrome, 0, .048, .155, .98, .029, .011);
    for (const x of [-.426, .426]) for (const y of [.104, 2.313]) screw(x, y, .157, .009);
  }
  return mb.build('wash-pressing', null);
}

export function pressureFaces(b: PieceBuilder, dock: boolean) {
  const plate = surface('pressing', dock ? 0x9e9c96 : 0x837f77, .32, .39);
  const chrome = surface('pressing', 0xe6dfd1, .22, .55);
  const doors: [string, number, number, number][] = dock ? dockDoors : [
    ['D_R16c_W0', -2, 0, PI / 2], ['D_W0_W1', 2, 0, -PI / 2], ['D_W0_W6', 0, 2, PI],
  ];
  for (const [id, x, z, yaw] of doors) {
    const carriage = b.dynamic(new THREE.Group());
    carriage.name = 'wash-face:' + id;
    carriage.position.set(x, 1.2, z);
    carriage.rotation.y = yaw;
    const left = pressing(-1, dock, plate, chrome);
    const right = pressing(1, dock, plate, chrome);
    carriage.add(left, right);
    carriage.visible = false;
    // Dynamic pieces sit directly below room:<id>, a sibling of door:<id>.
    // Read the actual travel after updateDoors, including a partial pry or load.
    // Leave the portal clear if a preview has no matching pressure door.
    let track: THREE.Object3D | undefined;
    b.tick(() => {
      track ??= carriage.parent?.parent?.getObjectByName('door:' + id)?.getObjectByName('slide-leaf-1');
      if (!track) return;
      left.position.x = -track.position.x;
      right.position.x = track.position.x;
      carriage.visible = track.position.x < 1.476;
    });
  }
}
