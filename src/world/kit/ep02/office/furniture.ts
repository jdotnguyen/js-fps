import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam, transformBox } from '../../types.ts';
import { batch, brass, coat, dark, half, iron, nickel, paint, wear } from './finishes.ts';

const upholstery = paint(0x513d30, 0.39);
const seam = paint(0x866447, 0.46);
const V = THREE.Vector3;

export const chair = piece('office_swivel', (pb, m, p) => {
  const tipped = boolParam(p, 'tipped', false);
  const { rod } = fittings(pb, m);
  const leather = coat(m.vinylPanel, 0x704f3e);
  pb.add(rounded(0.528, 0.108, 0.496, 0.049), leather, at(0, 0.45, -0.004));
  pb.add(rounded(0.524, 0.04, 0.472, 0.019, 1), upholstery, at(0, 0.399, 0.002));
  pb.add(rounded(0.519, 0.576, 0.105, 0.05), leather, at(0, 0.819, 0.232, 0.115));
  for (const s of [-1, 1]) {
    const x = s * 0.259;
    pb.add(pipe([new V(x, 0.416, 0.1), new V(x, 0.451, 0.218), new V(x, 0.605, 0.239),
      new V(x, 0.676, 0.146), new V(x, 0.68, -0.164)], 0.017, 1, 7), nickel);
    pb.add(rounded(0.062, 0.056, 0.346, 0.023, 1), upholstery, at(x, 0.69, 0.008));
    pb.add(pipe([new V(s * 0.247, 0.567, 0.208), new V(s * 0.25, 0.954, 0.251),
      new V(s * 0.231, 1.083, 0.268), new V(s * 0.106, 1.099, 0.27), new V(0, 1.098, 0.27)], 0.004, 1, 5), seam);
    rod(s * 0.136, 0.423, 0.156, s * 0.136, 0.703, 0.246, 0.024, dark);
    for (const y of [0.673, 0.785, 0.897, 1.009]) {
      rod(s * 0.118, y, 0.151 + (y - 0.59) * 0.12, s * 0.118, y, 0.239, 0.011, upholstery);
    }
  }
  rod(0, 0.076, 0, 0, 0.389, 0, 0.031, nickel);
  rod(0, 0.073, 0, 0, 0.221, 0, 0.058, dark);
  rod(0, 0.202, 0, 0, 0.215, 0, 0.063, brass);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    const x = Math.cos(a) * 0.289, z = Math.sin(a) * 0.289;
    rod(0, 0.139, 0, x, 0.086, z, 0.021, nickel);
    rod(x, 0.057, z, x, 0.099, z, 0.018, iron);
    pb.add(new THREE.CylinderGeometry(0.044, 0.044, 0.055, 10), dark, at(x, 0.045, z, half, -a));
  }
  if (tipped) {
    for (const part of pb.object.children) part.applyMatrix4(at(0, 0.316, -0.04, half));
    pb.solid(-0.3, 0, -0.1, 0.3, 0.5, 1.05, 'rubber');
  } else if (boolParam(p, 'seat', false)) {
    // Their route to cover begins in the seats. Keep the chair footprint
    // solid for the player without displacing the two actors as they rise.
    pb.playerOnlySolid(-0.28, 0, -0.28, 0.28, 1.07, 0.28);
    pb.spot('sit_chair', 0, 0, -0.02, 0, 0.5);
  } else pb.solid(-0.28, 0, -0.28, 0.28, 1.07, 0.28, 'rubber');
  batch(pb, 'swivel');
});

// Paired enamel kneehole desks with inset faces. Drawer pulls and patina
// run around to the reverse, so it also reads from the route to the uplink.
export const desks = piece('office_desks', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const green = coat(m.paintBone, 0x74887a);
  const top = coat(m.concretePainted, 0xb6a584);
  const side = boolParam(p, 'side', false);
  const wrecked = boolParam(p, 'breach', false);
  // Separate the paired desks on impact. Move each solid with its own
  // carcass so the gap between them and the reading aisle stay clear.
  function topple(first: number, transform: THREE.Matrix4, width: number, z: number, depth: number) {
    for (const part of pb.object.children.slice(first)) part.applyMatrix4(transform);
    const bounds = transformBox({ min: [-width, 0, z - depth], max: [width, 0.775, z + depth] }, transform);
    pb.solid(...bounds.min, ...bounds.max, 'metal');
  }
  function drawers(x: number, z: number) {
    const offset = x < 0 ? -1 : 1;
    pb.add(rounded(0.484, 0.661, 0.704, 0.018, 1), green, at(x, 0.377, z));
    box(iron, 0.029, 0.617, 0.657, x + offset * 0.239, 0.377, z);
    for (const i of [-1, 0, 1]) {
      const y = 0.38 + 0.203 * i;
      const face = x + offset * 0.262;
      pb.add(rounded(0.031, 0.197, 0.646, 0.008, 1), green, at(face, y, z));
      for (const d of [-1, 1]) {
        rod(face, y + 0.043, z + d * 0.078, face + offset * 0.06, y + 0.043, z + d * 0.078, 0.009, nickel);
        wear(pb, rng, 0.62, at(face + offset * 0.017, y + d * 0.094, z, 0, offset * half, d < 0 ? 0 : Math.PI));
      }
      rod(face + offset * 0.06, y + 0.043, z - 0.086, face + offset * 0.06, y + 0.043, z + 0.086, 0.011, nickel);
      rod(face, y + 0.045, z + 0.257, face + offset * 0.021, y + 0.045, z + 0.257, 0.015, brass);
    }
    for (const s of [-1, 1]) box(iron, 0.44, 0.059, 0.065, x, 0.029, z + s * 0.298);
  }
  if (boolParam(p, 'bay', false)) {
    // The oblique writing table leaves both ends open for the analysts to
    // stand up. A single rotated box would close off the two corners.
    pb.add(rounded(1.8, 0.059, 0.76, 0.019, 1), m.woodPanel, at(0, 0.7455, 0));
    box(nickel, 1.775, 0.022, 0.746, 0, 0.706, 0);
    box(green, 1.733, 0.471, 0.04, 0, 0.46, 0.325);
    box(iron, 1.66, 0.081, 0.118, 0, 0.641, 0.239);
    for (const s of [-1, 1]) {
      box(green, 0.049, 0.677, 0.666, s * 0.853, 0.359, 0);
      for (const z of [-0.278, 0.278]) box(iron, 0.062, 0.042, 0.071, s * 0.853, 0.021, z);
      wear(pb, rng, 0.729, at(s * 0.901, 0.734, 0, 0, s * half), 0.018);
      pb.add(pipe([new V(s * 0.38, 0.779, 0.25), new V(s * 0.343, 0.773, 0.397),
        new V(s * 0.318, 0.684, 0.4), new V(s * 0.368, 0.627, 0.292)], 0.007, 1, 6), m.cable);
    }
    wear(pb, rng, 1.769, at(0, 0.739, -0.381, 0, Math.PI), 0.023);
    for (let i = 0; i < 6; i++) pb.solid(-0.87 + i * 0.29, 0, -0.38, -0.58 + i * 0.29, 0.775, 0.38, 'metal');
    return;
  }
  if (side) {
    // Local +Z points into the wall.
    for (const s of [-1, 1]) drawers(s * 0.615, 0);
    box(green, 1.64, 0.622, 0.055, 0, 0.393, 0.305);
    pb.add(rounded(1.84, 0.061, 0.778, 0.016, 1), m.woodPanel, at(0, 0.7445, 0));
    if (wrecked) topple(0, at(-0.15, 0.389, -1.28, half, -0.22), 0.92, 0, 0.389);
    else pb.solid(-0.92, 0, -0.389, 0.92, 0.775, 0.389, 'metal');
    batch(pb, 'office-side-desk');
    return;
  }
  for (const s of [-1, 1]) {
    const first = pb.object.children.length;
    const z = s * 0.424;
    drawers(-0.636, z);
    pb.add(rounded(1.92, 0.056, 0.838, 0.017, 1), top, at(0, 0.747, z));
    box(nickel, 1.91, 0.018, 0.83, 0, 0.714, z);
    box(green, 1.765, 0.6, 0.047, 0, 0.404, s * 0.042);
    box(green, 0.062, 0.681, 0.751, 0.861, 0.375, z);
    for (const u of [-1, 1]) box(iron, 0.077, 0.052, 0.075, 0.861, 0.026, z + u * 0.33);
    wear(pb, rng, 0.78, at(-0.961, 0.734, z, 0, -half), 0.023);
    wear(pb, rng, 1.8, at(0, 0.736, s * 0.844, 0, s < 0 ? Math.PI : 0), 0.021);
    for (let i = 0; i < 3; i++) {
      const x = -0.823 + 0.05 * i;
      pb.add(pipe([new V(x, 0.702, s * 0.029), new V(x, 0.164, s * 0.031), new V(x, 0.071, 0),
        new V(x + 0.35, 0.026, s * 0.071), new V(0.72, 0.089, s * 0.073)], 0.009, 1, 6), m.cable);
    }
    if (wrecked) {
      const fall = s < 0 ? at(-0.13, -0.005, -0.45, half, 0.17) : at(0.11, 0.775, 1.71, Math.PI, -0.24);
      topple(first, fall, 0.96, z, 0.419);
    }
  }
  if (!wrecked) pb.solid(-0.96, 0, -0.842, 0.96, 0.775, 0.842, 'metal');
  batch(pb, 'office-paired-desks');
});
