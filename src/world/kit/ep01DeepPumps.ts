import * as THREE from 'three';
import { at, pipe } from './geom.ts';
import { plate } from './shapes.ts';
import { brass, enamel, fitting, ink, oxide, pilot, sides, v, yellow } from './ep01DeepParts.ts';
import { numParam } from './types.ts';

export const pumpFittings = [
  fitting('sump_rib', (b, m) => {
    // The frame is 4.4 m high from the sunken deck. Leave a chase in each
    // shoulder for the existing cable trays and pipe runs.
    for (const s of sides) {
      const x = s * 1.624;
      b.bar(m.rustDrip, 0.215, 3.42, 0.184, x, 1.71, 0);
      b.bar(m.steelDark, 0.262, 1.14, 0.21, x, 0.57, 0);
      b.bar(m.steelScratched, 0.047, 3.36, 0.251, s * 1.514, 1.68, 0);
      b.bar(m.rustDrip, 0.231, 1.047, 0.184, s * 1.295, 3.659, 0, s * Math.PI / 4);
      b.bar(m.steelScratched, 0.05, 0.93, 0.249, s * 1.197, 3.578, 0, s * Math.PI / 4);
      b.bar(m.steelDark, 0.203, 0.327, 0.2, s * 1.619, 3.207, 0);
      for (const y of [1.25, 1.93, 2.51, 3.125, 3.285]) b.disc(m.steelDark, 0.037, 0.248, x, y, 0, 6);
      b.disc(m.steelDark, 0.037, 0.24, s * 1.295, 3.661, 0, 6);
    }
    b.bar(m.rustDrip, 2.07, 0.24, 0.19, 0, 3.987, 0);
    b.bar(m.steelScratched, 1.946, 0.045, 0.249, 0, 3.867, 0);
    for (const x of [-0.85, -0.37, 0.37, 0.85]) b.disc(m.steelDark, 0.03, 0.24, x, 3.988, 0, 6);
  }),

  fitting('sump_wall', (b, m, p) => {
    const length = numParam(p, 'length', 7);
    b.bar(yellow, length, 0.219, 0.018, 0, 1.652, 0);
    b.bar(m.rustDrip, length, 0.026, 0.021, 0, 1.526, 0);
    // The existing two-metre service stencil occupies deck heights 1.1 to 2.1.
    for (const y of [1.426, 3.46]) {
      b.rod(oxide, 0.066, v(-length / 2, y, -0.08), v(length / 2, y, -0.08));
      for (const s of sides) {
        const x = s * length * 0.312;
        b.rod(m.rustHeavy, 0.108, v(x - 0.047, y, -0.08), v(x + 0.047, y, -0.08));
        b.bar(m.steelDark, 0.067, 0.29, 0.112, x, y, -0.003);
      }
    }
    // Gauge against the fixed datum. The tide and the flood move past it.
    const x = numParam(p, 'staff', 0);
    b.bar(m.paintBone, 0.161, 2.011, 0.041, x, 1.067, -0.028);
    for (let i = 0; i < 20; i++)
      b.bar(i % 5 ? ink : oxide, i % 5 ? 0.065 : 0.141, 0.027, 0.012, x + (i % 5 ? 0.037 : 0), 0.111 + i * 0.1, -0.053);
  }),

  fitting('pump_intake', (b, m) => {
    // Sleeves over the existing pump unit. Leave its ticking gauge and sound in place.
    b.bar(m.concrete, 1.51, 0.208, 0.886, 0, 0.104, 0);
    b.bar(m.steelDark, 1.49, 0.033, 0.881, 0, 0.211, 0);
    b.rod(enamel, 0.355, v(-0.592, 0.565, 0), v(0.066, 0.565, 0), 24);
    for (let i = 0; i < 7; i++) {
      const x = -0.52 + i * 0.089;
      b.rod(m.paintTeal, 0.385, v(x, 0.565, 0), v(x + 0.031, 0.565, 0), 24);
    }
    b.rod(enamel, 0.403, v(-0.693, 0.565, 0), v(-0.542, 0.565, 0), 24);
    b.rod(ink, 0.321, v(-0.71, 0.565, 0), v(-0.69, 0.565, 0), 24);
    for (let i = -5; i <= 5; i++) {
      const z = Math.sqrt(0.32 ** 2 - (i * 0.055) ** 2);
      b.bar(m.paintTeal, 0.029, 0.022, z * 2, -0.722, 0.565 + i * 0.055, 0);
    }
    b.rod(brass, 0.082, v(-0.755, 0.565, 0), v(-0.701, 0.565, 0));
    b.bar(m.steelDark, 0.021, 0.634, 0.027, -0.738, 0.565, 0);
    b.add(new THREE.SphereGeometry(0.369, 18, 12), enamel, at(0.342, 0.563, 0));
    b.add(pipe([v(0.35, 0.66, 0), v(0.35, 1.27, 0), v(0.35, 1.745, 0),
      v(0.414, 1.965, 0), v(0.614, 2.146, 0), v(0.918, 2.188, 0), v(2.15, 2.188, 0)], 0.218, 1, 20), m.steelScratched);
    for (const y of [0.95, 1.336, 1.468]) {
      b.rod(m.paintTeal, 0.312, v(0.35, y, 0), v(0.35, y + 0.091, 0), 24);
      for (let i = 0; i < 10; i++) {
        const x = 0.35 + 0.272 * Math.sin(i * Math.PI / 5);
        const z = 0.272 * Math.cos(i * Math.PI / 5);
        b.rod(m.steelDark, 0.023, v(x, y - 0.034, z), v(x, y + 0.127, z), 6);
      }
    }
    for (const x of [1.19, 2.04]) b.rod(m.rustHeavy, 0.292, v(x, 2.188, 0), v(x + 0.114, 2.188, 0), 18);
    b.rod(brass, 0.039, v(0.093, 1.273, 0), v(0.273, 1.273, 0));
    b.rod(brass, 0.032, v(0.093, 1.25, 0), v(0.093, 1.621, 0));
    b.disc(m.steelDark, 0.168, 0.03, 0.35, 1.4, 0.41, 18);
    b.dial(0.35, 1.4, -0.22, 0.175, -0.74);
  }),

  fitting('pump_meter', (b, m, p) => {
    b.dial(0, 1.624, 0, 0.313, numParam(p, 'angle', -0.3));
    b.rod(brass, 0.038, v(0, 0.91, 0), v(0, 1.34, 0));
    b.bar(m.steelDark, 0.152, 0.081, 0.14, 0, 1.245, 0);
  }),

  fitting('sump_isolator', (b, m) => {
    b.add(plate(1.03, 1.24, 0.047, 0.07), yellow, at(0, 1.3, 0));
    for (const s of sides) for (const t of sides)
      b.disc(m.steelDark, 0.034, 0.043, s * 0.433, 1.3 + t * 0.54, -0.034, 6);
    b.add(pipe([v(-0.23, 2.39, 0), v(-0.23, 2.49, -0.25), v(-0.23, 2.45, -0.47),
      v(-0.23, 2.322, -0.52)], 0.034), m.steelDark);
    b.add(new THREE.CylinderGeometry(0.065, 0.218, 0.132, 18), m.paintDark, at(-0.23, 2.26, -0.52));
    b.add(new THREE.CylinderGeometry(0.194, 0.194, 0.022, 18), pilot, at(-0.23, 2.195, -0.52));
    for (const x of [-0.742, 0.754]) {
      b.rod(m.paintTeal, 0.084, v(x, 0, -0.091), v(x, 3.19, -0.091));
      for (const y of [0.36, 1.94, 2.69]) b.rod(m.rustHeavy, 0.137, v(x, y, -0.091), v(x, y + 0.097, -0.091));
    }
  }),
];
