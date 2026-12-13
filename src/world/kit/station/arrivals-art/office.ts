import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { fittings, prop } from './fittings.ts';
import { dampFloor } from './patina.ts';

// A service hatch to the relay enclosure at the blind end of the room.
// The real release to decon is at the opposite end. Keep the drag path clear.
export const officeFor = (passage: boolean) => prop('ep02_signal_office', (pb, m) => {
  const { box, cage, bronze, brass, iron, ivory, enamel, yellow, hide, tube } = fittings(pb, m);
  box(dampFloor(), 0, 0.0004, 0, 7.574, 0.004, 3.592);
  box(iron, 0, 3.469, 0, 7.565, 0.123, 3.641);
  for (let i = 0; i < 10; i++) {
    const x = i * 0.779 - 3.57;
    box(bronze, x, 3.398, 0, 0.042, 0.063, 3.445);
    for (const z of [-0.962, 0.962]) {
      box(brass, x, 3.359, z, 0.037, 0.025, 0.032);
    }
  }
  for (const x of [-3.33, -1.424, 0.326, 2.664]) {
    box(bronze, x, 3.331, 0, 0.082, 0.171, 3.531);
    for (const z of [-0.84, 0.84]) {
      pb.add(slab(0.088, 0.533, 0.063), iron, at(x, 3.228, z, -Math.sign(z) * 0.737));
    }
  }
  for (const x of [-1.97, 2]) {
    box(bronze, x, 3.137, 0, 0.508, 0.235, 1.411, 0.041);
    for (const dx of [-0.082, 0.082]) {
      pb.add(new THREE.CylinderGeometry(0.05, 0.05, 1.27, 12), tube, at(x + dx, 2.979, 0, Math.PI / 2));
    }
    for (const z of [-0.593, -0.296, 0, 0.296, 0.593]) box(iron, x, 2.92, z, 0.459, 0.023, 0.021);
    for (const dx of [-0.212, 0.212]) box(brass, x + dx, 2.93, 0, 0.026, 0.055, 1.38);
  }

  // Cable ladder descending from the tray onto the instrument wall.
  for (const z of [0.538, 0.896]) box(bronze, -1.753, 2.873, z, 3.685, 0.203, 0.039);
  for (let i = 0; i < 27; i++) box(iron, -3.536 + 0.139 * i, 2.789, 0.717, 0.021, 0.035, 0.399);
  for (const [z, mat] of [[0.591, iron], [0.666, hide], [0.733, m.cable], [0.821, brass]] as const) {
    pb.add(new THREE.CylinderGeometry(0.034, 0.034, 3.649, 8), mat, at(-1.747, 2.825, z, 0, 0, Math.PI / 2));
  }

  // Wall courses terminate at the two live thresholds.
  box(ivory, -1.893, 2.361, -1.723, 3.741, 2.078, 0.065);
  box(enamel, -1.893, 0.69, -1.695, 3.741, 1.34, 0.088);
  box(yellow, -1.893, 1.345, -1.661, 3.741, 0.058, 0.051);
  pb.add(new THREE.CylinderGeometry(0.031, 0.031, 3.548, 10), brass, at(-1.879, 0.915, -1.554, 0, 0, Math.PI / 2));
  for (const x of [-3.59, -1.86, -0.167]) box(bronze, x, 0.915, -1.614, 0.067, 0.085, 0.13);

  // One continuous course behind both the console and Josh. The two faces
  // sit 2 mm proud of wall_plain's plate (z=49.71), within the native
  // 4 mm decal standoff. Blood and the reduced-gore setting stay native.
  const width = passage ? 4.4 : 7.46;
  const centreX = width / 2 - 3.73;
  box(ivory, centreX, 2.413, 1.737, width, 2.024, 0.058);
  box(enamel, centreX, 0.693, 1.737, width, 1.365, 0.058);
  box(yellow, centreX, 1.387, 1.737, width, 0.051, 0.06);
  box(bronze, centreX, 0.074, 1.68, width, 0.134, 0.071);
  for (const x of [-3.39, -1.78, -0.127, 1.511, 3.621]) {
    if (passage && x > 0) continue;
    box(bronze, x, 2.399, 1.707, 0.017, 1.962, 0.011);
    box(brass, x, 0.754, 1.707, 0.021, 1.21, 0.011);
    for (let i = 0; i < 12; i++) {
      pb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 6), brass, at(x + 0.029, 0.201 + i * 0.28, 1.702, Math.PI / 2));
    }
  }
  for (const x of [-0.308, 1.621, 2.379, 3.558]) {
    box(bronze, x, 2.984, -1.666, 0.048, 0.789, 0.076);
  }
  for (const x of [-3.494, -2.653, -1.409, -0.186]) {
    box(iron, x, 2.317, -1.678, 0.017, 1.983, 0.028);
    for (let i = 0; i < 8; i++) {
      pb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.017, 6), brass, at(x + 0.037, 1.448 + i * 0.227, -1.682, Math.PI / 2));
    }
  }
  for (const z of [-1.631, 0.403, 1.297]) {
    box(iron, -3.611, 1.816, z, 0.038, 3.213, 0.016);
    for (let i = 0; i < 14; i++) {
      pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.027, 6), brass,
        at(-3.62, 0.286 + i * 0.211, z - 0.055, 0, 0, Math.PI / 2));
    }
  }
  for (const s of [-1, 1]) {
    const x = 2 + s * 1.35;
    box(ivory, x, 2.287, -1.721, 0.652, 2.083, 0.093);
    box(enamel, x, 0.598, -1.706, 0.648, 1.186, 0.114);
    box(yellow, x, 1.225, -1.705, 0.662, 0.081, 0.123);
    box(iron, x - s * 0.326, 1.598, -1.623, 0.066, 3.132, 0.091);
  }

  // Raised coaming, compression bars, six-spoke dog wheel and inspection seal.
  const centre = -0.772;
  box(ivory, -3.688, 2.273, 0, 0.123, 2.32, 3.51);
  box(enamel, -3.688, 0.552, 0, 0.136, 1.103, 3.51);
  box(yellow, -3.679, 1.102, 0, 0.151, 0.059, 3.51);
  box(bronze, -3.569, 1.253, centre, 0.146, 2.484, 1.483, 0.071);
  box(m.black, -3.48, 1.209, centre, 0.084, 2.324, 1.348, 0.041);
  box(iron, -3.435, 1.19, centre, 0.113, 2.247, 1.278, 0.054);
  box(bronze, -3.37, 1.191, centre, 0.038, 2.059, 1.134, 0.017);
  box(iron, -3.348, 1.191, centre, 0.039, 1.996, 1.075, 0.014);
  for (const side of [-1, 1]) {
    for (const y of [0.411, 1.164, 1.941]) {
      box(bronze, -3.359, y, centre + side * 0.611, 0.167, 0.092, 0.287, 0.022);
      pb.add(new THREE.CylinderGeometry(0.039, 0.039, 0.176, 10), brass, at(-3.292, y, centre + side * 0.669));
    }
    for (let i = 0; i < 11; i++) {
      pb.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.023, 6), brass,
        at(-3.488, 0.128 + i * 0.219, centre + side * 0.698, 0, 0, Math.PI / 2));
    }
  }
  pb.add(new THREE.CylinderGeometry(0.069, 0.069, 0.19, 14), brass, at(-3.234, 1.205, centre, 0, 0, Math.PI / 2));
  pb.add(new THREE.TorusGeometry(0.213, 0.025, 8, 28), brass, at(-3.182, 1.205, centre, 0, Math.PI / 2));
  pb.add(new THREE.CylinderGeometry(0.039, 0.039, 0.077, 6), iron, at(-3.13, 1.205, centre, 0, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) pb.add(slab(0.024, 0.421, 0.02), bronze, at(-3.18, 1.205, centre, i * Math.PI / 3));
  pb.solid(-3.733, 0, -1.527, -3.357, 2.491, 0.001, 'metal');
  cage(-3.566, 3.057, centre, -Math.PI / 2);
  box(iron, -3.602, 0.112, 0.873, 0.134, 0.204, 1.731);
  pb.add(new THREE.CylinderGeometry(0.034, 0.034, 1.413, 12), brass, at(-3.389, 0.927, 0.802, Math.PI / 2));
  for (const z of [0.156, 1.338]) box(bronze, -3.475, 0.927, z, 0.248, 0.078, 0.077);
  for (const z of [0.151, 0.266, 1.476]) {
    pb.add(new THREE.CylinderGeometry(0.037, 0.037, 3.277, 10), iron, at(-3.545, 1.676, z));
    for (const y of [0.451, 1.288, 2.596]) box(brass, -3.542, y, z, 0.127, 0.043, 0.111);
  }
  box(enamel, -3.503, 1.678, 0.202, 0.154, 0.487, 0.322, 0.033);
  for (const z of [0.571, 1.038]) {
    box(bronze, -3.55, 1.846, z, 0.063, 0.683, 0.444);
    box(ivory, -3.504, 1.839, z, 0.036, 0.613, 0.407);
    box(brass, -3.483, 2.131, z, 0.043, 0.083, 0.166);
    for (let i = 0; i < 12; i++) box(bronze, -3.48, 1.579 + 0.041 * i, z, 0.004, 0.004, i % 3 ? 0.31 : 0.217);
  }

  // Swivel chair pulled up to the relay console outside the evidence trail.
  const x = -1.244, z = 0.57;
  pb.add(new THREE.CylinderGeometry(0.185, 0.291, 0.065, 16), bronze, at(x, 0.049, z));
  pb.add(new THREE.CylinderGeometry(0.047, 0.063, 0.397, 12), iron, at(x, 0.251, z));
  box(bronze, x, 0.422, z, 0.509, 0.071, 0.486, 0.033);
  box(hide, x, 0.486, z, 0.506, 0.104, 0.482, 0.049);
  for (const dx of [-0.169, 0.169]) pb.add(slab(0.021, 0.604, 0.032), brass,
    at(x + dx, 0.681, z - 0.291, -0.196));
  pb.add(rounded(0.478, 0.311, 0.078, 0.036, 2), hide, at(x, 0.857, z - 0.289, -0.196));
  pb.solid(x - 0.261, 0, z - 0.35, x + 0.261, 1.019, z + 0.25, 'metal');
});
