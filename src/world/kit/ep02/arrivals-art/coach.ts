import * as THREE from 'three';
import { at, MergeBuilder, rounded } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { TRAIN_RIDE_HEIGHT } from '../../transitCommon.ts';
import { finishes, prop } from './fittings.ts';

// The original car remains the authoritative movable prop. Mount one batched
// set of panels on that node after the level has assembled the room's children.
// End the trim 30 mm outside both jambs and keep the entire pocket unobstructed.
export const coach = prop('ep02_car_b_fairing', (pb) => {
  // Separate material instances. The car stays dark until Jay solves W12.
  const { brass, bronze, ivory, enamel, iron, amber, hide, yellow } = finishes();
  // Only exterior panels take the station's salt weathering. Local X stays
  // fixed as the car moves, including the crossing and the arrival glide.
  for (const mat of [brass, bronze, ivory, enamel, iron, hide, yellow]) {
    mat.defines = { ...mat.defines, COACH_FINISH: 1 };
  }
  enamel.color.setHex(0x176875);
  ivory.color.setHex(0xe3d7ae);
  const parts = new MergeBuilder();
  const trim = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0) =>
    parts.add(radius ? rounded(w, h, d, radius, 1) : slab(w, h, d), mat, at(x, y, z));
  for (const side of [1, -1]) {
    const spans = side > 0 ? [[-4.49, -1.08], [1.08, 4.49]] as const : [[-4.49, 4.49]] as const;
    for (const [start, end] of spans) {
      const centre = (start + end) / 2;
      const length = end - start;
      trim(enamel, side * 1.517, 0.51, centre, 0.034, 0.88, length);
      trim(iron, side * 1.538, 0.114, centre, 0.052, 0.068, length);
      trim(brass, side * 1.537, 0.204, centre, 0.021, 0.026, length);
      trim(ivory, side * 1.536, 0.88, centre, 0.018, 0.021, length);
      trim(yellow, side * 1.528, 0.954, centre, 0.038, 0.054, length);
      trim(ivory, side * 1.535, 1.023, centre, 0.057, 0.088, length);
      trim(bronze, side * 1.55, 1.087, centre, 0.055, 0.054, length);
      trim(ivory, side * 1.52, 2.49, centre, 0.051, 0.47, length);
      trim(bronze, side * 1.547, 2.277, centre, 0.062, 0.063, length);
      trim(brass, side * 1.526, 2.68, centre, 0.062, 0.033, length);
      trim(enamel, side * 1.545, 2.622, centre, 0.024, 0.039, length);
      for (const z of [start + 0.147, end - 0.147]) {
        trim(bronze, side * 1.539, 0.525, z, 0.022, 0.627, 0.031);
        trim(brass, side * 1.551, 0.525, z, 0.011, 0.62, 0.013);
      }
      trim(hide, side * 1.268, 0.772, centre, 0.124, 0.511, length - 0.29, 0.06);
      trim(brass, side * 1.273, 1.032, centre, 0.068, 0.044, length - 0.3);
      for (let z = start + 0.077; z < end; z += 0.313) {
        for (const y of [0.18, 0.908, 2.568]) {
          parts.add(new THREE.CylinderGeometry(0.012, 0.015, 0.028, 6), brass,
            at(side * 1.539, y, z, 0, 0, Math.PI / 2));
        }
      }
    }
    // Posts match the glazing bars of the installed 9 m car. The wider
    // solid pocket at the north end carries a recessed ventilation panel.
    const posts = side > 0 ? [-4.36, -2.775, -1.23, 3.34, 4.36] : [-4.36, -2.7, -0.9, 0.9, 2.7, 4.36];
    for (const z of posts) {
      trim(ivory, side * 1.523, 1.68, z, 0.051, 1.21, 0.119);
      for (const sign of [-1, 1]) {
        trim(bronze, side * 1.544, 1.68, z + 0.057 * sign, 0.053, 1.19, 0.029);
        for (const y of [1.131, 2.238]) {
          parts.add(slab(0.047, 0.136, 0.031), bronze,
            at(side * 1.546, y, z + 0.097 * sign, (y > 2 ? -1 : 1) * sign * 0.77));
        }
      }
    }
    trim(enamel, side * 1.494, 2.788, 0, 0.173, 0.187, 8.98, 0.08);
    trim(iron, side * 1.401, 2.881, 0, 0.184, 0.102, 8.98, 0.05);
    trim(brass, side * 1.09, 2.53, 0, 0.052, 0.054, 8.71);
    for (let j = -2; j <= 2; j++) {
      const z = j * 1.75;
      if (side === 1 && j === 0) continue;
      const x = side * 0.943;
      parts.add(new THREE.CylinderGeometry(0.027, 0.047, 0.426, 10), bronze, at(x, 2.442, z));
      parts.add(new THREE.CylinderGeometry(0.149, 0.219, 0.103, 16), bronze, at(x, 2.24, z));
      parts.add(new THREE.CylinderGeometry(0.208, 0.208, 0.035, 16), brass, at(x, 2.181, z));
      parts.add(new THREE.SphereGeometry(0.177, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
        .scale(1, 0.49, 1), amber, at(x, 2.168, z));
      trim(bronze, side * 1.09, 2.6, z, 0.061, 0.174, 0.077);
    }
  }
  trim(ivory, 1.514, 1.678, 2.19, 0.028, 1.21, 2.21);
  trim(iron, -1.328, 1.088, 0, 0.068, 0.098, 8.78);
  trim(brass, -1.295, 1.126, 0, 0.039, 0.034, 8.78);
  trim(iron, -1.331, 2.44, 0, 0.047, 0.308, 8.69);
  for (let j = -2; j <= 2; j++) {
    const z = j * 1.8;
    trim(ivory, -1.326, 1.647, z + 0.81, 0.058, 1.217, 0.13);
    trim(brass, -1.284, 1.644, z + 0.881, 0.051, 1.221, 0.021);
    trim(enamel, -1.262, 0.537, z, 0.083, 0.412, 1.643);
  }
  trim(enamel, 1.536, 1.68, 2.2, 0.028, 0.88, 1.81, 0.012);
  for (const s of [-1, 1]) {
    trim(brass, 1.554, 1.68, 2.2 + s * 0.9, 0.028, 0.93, 0.03);
    trim(brass, 1.554, 1.68 + s * 0.442, 2.2, 0.028, 0.025, 1.8);
    for (let i = 0; i < 8; i++) trim(iron, 1.57, 1.427 + i * 0.071, 2.2 + s * 0.596, 0.056, 0.036, 0.37);
    trim(iron, 1.543, 1.24, s * 1.112, 0.065, 2.37, 0.06);
    trim(brass, 1.577, 1.24, s * 1.112, 0.018, 2.37, 0.021);
  }
  for (const [y, z] of [[1.68, 2.2], [0.553, -3.47]] as const) {
    parts.add(new THREE.TorusGeometry(0.247, 0.009, 6, 32), brass, at(1.56, y, z, 0, Math.PI / 2));
    for (const s of [-1, 0, 1]) {
      trim(brass, 1.56, y + 0.045, z + s * 0.079, 0.013, 0.185, 0.012);
      parts.add(new THREE.ConeGeometry(0.024, 0.055, 6), brass, at(1.56, y + 0.142 - Math.abs(s) * 0.026, z + s * 0.079));
    }
    for (const dy of [-0.048, -0.095, -0.141]) trim(brass, 1.56, y + dy, z, 0.013, 0.012, 0.306);
  }
  const trimGroup = pb.dynamic(parts.build('ep02-coach-enamel'));
  // This kit and the coach use the same origin and rotation at the stop.
  // Lift the geometry locally before registration, then follow the coach.
  trimGroup.position.y = TRAIN_RIDE_HEIGHT;
  let attached = false;
  pb.tick(() => {
    if (attached) return;
    const body = trimGroup.parent?.children.find(c => c.userData.propId === 'r16a_train');
    if (!body) return;
    body.add(trimGroup);
    trimGroup.position.set(0, TRAIN_RIDE_HEIGHT, 0);
    trimGroup.quaternion.identity();
    trimGroup.updateMatrixWorld(true);
    attached = true;
  });
});
