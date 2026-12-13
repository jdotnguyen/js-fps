import * as THREE from 'three';
import { fixtureMaterial } from '../../render/materials.ts';
import { at, pipe, rounded } from './geom.ts';
import { brass, enamel, fitting, ink, ivory, oxide, pilot, sides, v, yellow } from './ep01DeepParts.ts';

export const powerFittings = [
  fitting('turbine_crane', (b, m) => {
    // A travelling bridge between the two generator risers, with side rails
    // anchored on the walls and a winch over the service aisle.
    for (const s of sides) {
      const x = s * 5.378;
      b.bar(m.steelDark, 0.131, 0.332, 11.27, x, 3.617, 0);
      for (const d of sides) b.bar(m.steelScratched, 0.32, 0.065, 11.27, x, 3.617 + d * 0.17, 0);
      for (let i = -2; i <= 2; i++) {
        b.bar(m.steelDark, 0.425, 0.116, 0.24, s * 5.511, 3.358, i * 2.27);
        b.bar(m.steelDark, 0.515, 0.096, 0.14, s * 5.523, 3.188, i * 2.27, -s * 0.78);
      }
      b.bar(yellow, 0.391, 0.538, 1.059, x, 4.104, 0);
      b.bar(ink, 0.321, 0.057, 1.01, x, 3.841, 0);
      const z = s * 0.279;
      for (const y of [3.745, 4.321]) b.bar(yellow, 10.544, 0.093, 0.138, 0, y, z);
      for (let j = 0; j < 16; j++) {
        const cx = (j - 7.5) * 0.65;
        b.bar(yellow, 0.839, 0.083, 0.069, cx, 4.031, z, j % 2 ? -0.706 : 0.706);
        if (j % 2 === 0) {
          b.bar(yellow, 0.071, 0.643, 0.102, cx - 0.325, 4.031, z);
          for (const y of [3.744, 4.323]) b.disc(m.steelDark, 0.025, 0.158, cx - 0.325, y, z, 6);
        }
      }
      b.rod(yellow, 0.018, v(-5.27, 4.667, z), v(5.27, 4.667, z));
      for (let i = -4; i <= 4; i++) b.bar(yellow, 0.033, 0.381, 0.033, i * 1.261, 4.487, z);
    }
    for (let i = -4; i <= 4; i++) b.bar(m.steelDark, 0.058, 0.061, 0.5, i * 1.209, 4.297, 0);
    // Two service floods under the bridge, independent of the six switched banks.
    for (const s of sides) {
      const x = s * 1.86;
      const z = s * 0.293;
      const lens = fixtureMaterial(0xc0e4ef, 1);
      const mount = at(x, 3.479, z, s < 0 ? 1.08 : 0, 0, s > 0 ? 0.62 : 0);
      b.bar(m.steelDark, 0.092, 0.29, 0.069, x, 3.636, z);
      b.add(rounded(0.611, 0.139, 0.273, 0.032, 1), yellow, mount);
      b.add(new THREE.BoxGeometry(0.537, 0.022, 0.197), lens, mount.clone().multiply(at(0, -0.077, 0)));
      for (let i = -3; i <= 3; i++)
        b.add(new THREE.BoxGeometry(0.011, 0.017, 0.243), ink, mount.clone().multiply(at(i * 0.074, -0.097, 0)));
      const front = v(0, -0.166, 0).applyMatrix4(mount);
      const aim = v(0, -1, 0).transformDirection(mount);
      b.light([front.x, front.y, front.z], 'pendant', 0, undefined, {
        embedded: true, emissive: lens, aim: [aim.x, aim.y, aim.z], cone: 64, fill: true,
      });
    }
    const hook = 1.263;
    b.add(rounded(1.036, 0.452, 0.832, 0.051, 1), yellow, at(hook, 4.047, 0));
    b.disc(ink, 0.175, 0.894, hook, 4.039, 0);
    b.disc(m.steelScratched, 0.119, 0.921, hook, 4.039, 0);
    for (const dx of [-0.151, -0.108, 0.108, 0.151]) {
      b.rod(ink, 0.015, v(hook + dx, 3.844, 0), v(hook + dx * 0.8, 3.001, 0));
    }
    b.add(rounded(0.348, 0.327, 0.24, 0.05, 1), yellow, at(hook, 3.103, 0));
    b.disc(m.steelDark, 0.099, 0.255, hook, 3.112, 0);
    b.disc(brass, 0.048, 0.263, hook, 3.112, 0, 6);
    b.add(pipe([v(hook, 2.99, 0), v(hook, 2.867, 0), v(hook - 0.111, 2.745, 0),
      v(hook - 0.041, 2.618, 0), v(hook + 0.106, 2.642, 0), v(hook + 0.15, 2.738, 0)], 0.038), m.steelScratched);
    for (const x of [-1.48, 1.48]) b.bar(yellow, 0.087, 0.01, 10.86, x, 0.009, 0.11);
  }),

  fitting('turbine_sector', (b, m) => {
    b.bar(m.concretePainted, 3.68, 1.934, 0.096, 0, 3.645, 0);
    b.stencil('11', 2.09, 1.57, 0, 3.662, -0.055, '#1a252e');
    for (const s of sides) {
      b.bar(m.steelDark, 0.09, 2.235, 0.129, s * 1.848, 3.652, 0);
      b.bar(m.steelDark, 3.718, 0.072, 0.131, 0, 3.645 + s * 0.977, 0);
      for (const y of [2.964, 3.625, 4.315]) b.disc(m.steelScratched, 0.062, 0.036, s * 1.572, y, -0.058, 6);
    }
  }),

  fitting('turbine_guard', (b, m) => {
    b.add(new THREE.TorusGeometry(0.722, 0.063, 7, 32), enamel, at(0, 1.12, -1.273));
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      b.disc(m.steelScratched, 0.027, 0.064, Math.sin(a) * 0.722, 1.12 + Math.cos(a) * 0.722, -1.317, 6);
    }
    for (const s of sides) {
      b.rod(yellow, 0.03, v(0.747 * s, 0.176, -1.51), v(0.747 * s, 1.101, -1.51));
      b.bar(m.steelDark, 0.127, 0.194, 0.124, 0.747 * s, 0.239, -1.51);
    }
    for (const y of [0.672, 1.091]) b.rod(yellow, 0.026, v(-0.747, y, -1.51), v(0.747, y, -1.51));
  }),

  fitting('turbine_meters', (b, m) => {
    b.bar(m.steelDark, 4.981, 0.723, 0.192, 0, 2.626, 0);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.699;
      b.bar(m.boltPanel, 0.677, 0.685, 0.044, x, 2.626, -0.106);
      b.dial(x, 2.692, -0.163, 0.233, 0.82 * Math.cos(i * 4));
      for (const s of sides) {
        b.disc(ink, 0.042, 0.047, x + s * 0.242, 2.383, -0.145);
        b.disc(s < 0 ? oxide : pilot, 0.026, 0.022, x + s * 0.242, 2.383, -0.171);
      }
      b.bar(ivory, 0.183, 0.055, 0.015, x, 2.38, -0.131);
    }
    for (const y of [3.171, 3.271, 3.371]) b.rod(brass, 0.024, v(-2.462, y, 0), v(2.462, y, 0));
    for (const s of sides) b.bar(m.steelDark, 0.05, 0.407, 0.218, s * 2.311, 3.154, 0);
  }),
];
