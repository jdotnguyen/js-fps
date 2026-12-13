import * as THREE from 'three';
import { fixtureMaterial } from '../../render/materials.ts';
import { at, pipe, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { brass, enamel, fitting, half, ink, ivory, oxide, paint, sides, v, yellow } from './ep01DeepParts.ts';

const oilskin = paint(0xd9b62a, 0.65);

export const hallFittings = [
  fitting('decon_hoop', (b, m) => {
    // The existing eyewash and pull ring sit inside this tubular yellow frame.
    for (const s of sides) {
      const x = s * 0.533;
      b.rod(yellow, 0.039, v(x, 0, 0.42), v(x, 2.36, 0.42));
      b.add(pipe([v(x, 2.36, 0.42), v(x, 2.48, 0.39), v(x, 2.52, 0.25),
        v(x, 2.52, -0.28), v(x, 2.44, -0.44), v(x, 2.36, -0.44)], 0.039), yellow);
      b.rod(yellow, 0.039, v(x, 2.36, -0.44), v(x, 0, -0.44));
      for (const z of [-0.44, 0.42]) {
        b.rod(m.steelBrushed, 0.06, v(x, 0, z), v(x, 0.074, z));
        for (const y of [0.84, 0.95, 2.26]) b.rod(ink, 0.043, v(x, y, z), v(x, y + 0.052, z));
      }
      b.rod(yellow, 0.029, v(x, 1.1, -0.44), v(x, 1.1, 0.42));
      b.bar(m.cleanWall, 0.028, 2.39, 0.85, x, 1.2, 0);
      b.bar(enamel, 0.034, 0.31, 0.86, x, 1.39, 0);
    }
    b.bar(m.cleanWall, 1.06, 2.4, 0.046, 0, 1.2, 0.49);
    b.bar(enamel, 1.04, 0.31, 0.03, 0, 1.39, 0.45);
    b.bar(yellow, 1.16, 0.19, 0.075, 0, 2.396, -0.46);
    b.bar(enamel, 0.255, 0.245, 0.032, 0, 2.395, -0.515);
    for (const a of [0, half]) b.bar(ivory, 0.175, 0.046, 0.012, 0, 2.39, -0.536, a);
  }),

  fitting('decon_locker_surround', (b, m) => {
    for (const s of sides) {
      b.bar(m.cleanTeal, 0.072, 2.22, 0.54, s * 0.945, 1.11, -0.27);
      b.bar(m.steelBrushed, 0.036, 2.22, 0.04, s * 0.945, 1.11, -0.55);
    }
    b.bar(m.steelDark, 1.86, 0.084, 0.53, 0, 0.044, -0.265);
    b.bar(m.cleanTeal, 1.86, 0.22, 0.55, 0, 2.11, -0.275);
    b.bar(yellow, 1.855, 0.026, 0.02, 0, 2.03, -0.56);
    const strip = fixtureMaterial(0xffd492, 1);
    b.bar(m.steelDark, 1.709, 0.072, 0.217, 0, 2.045, -0.614);
    b.bar(strip, 1.523, 0.024, 0.045, 0, 1.998, -0.671);
    b.light([0, 1.959, -0.692], 'pendant', 0, undefined, { embedded: true, emissive: strip, cone: 76, fill: true });
    for (let i = -8; i <= 8; i++) b.bar(ink, 0.064, 0.055, 0.012, i * 0.099, 2.135, -0.55);
    // Boots, coats and visors are part of the existing three-place hazmat rack.
    for (const x of [-0.4, 0, 0.4]) {
      for (const s of sides) {
        const leg = x + 0.081 * s;
        b.add(lathe([[0.055, 0.239], [0.07, 0.296], [0.085, 0.342], [0.068, 0.396],
          [0.079, 0.51], [0.059, 0.552], [0.082, 0.631], [0.076, 0.85]], 9), oilskin, at(leg, 0, -0.233));
        b.rod(ink, 0.075, v(leg, 0.257, -0.229), v(leg, 0.29, -0.229));
        const hand = x + 0.116 * s;
        b.add(pipe([v(x + 0.127 * s, 1.676, -0.28), v(x + 0.146 * s, 1.516, -0.349),
          v(x + 0.138 * s, 1.301, -0.406), v(hand, 1.113, -0.435)], 0.058, 1, 8), oilskin);
        b.rod(ink, 0.055, v(hand, 1.122, -0.435), v(hand, 1.055, -0.435));
        b.add(rounded(0.089, 0.162, 0.061, 0.023, 1), ink, at(hand, 0.992, -0.43, 0, 0, -s * 0.15));
      }
      b.bar(ink, 0.018, 0.729, 0.027, x, 1.312, -0.364);
      b.bar(ink, 0.323, 0.049, 0.03, x, 1.13, -0.361);
      b.bar(brass, 0.052, 0.041, 0.017, x, 1.13, -0.383);
      b.disc(ink, 0.064, 0.06, x, 1.737, -0.392, 12);
      b.disc(m.steelBrushed, 0.044, 0.028, x, 1.737, -0.427, 12);
    }
  }),

  fitting('decon_trunk', (b, m) => {
    b.bar(m.steelDark, 0.7, 0.33, 10.39, 0, 2.95, -0.52);
    for (let i = -2; i <= 2; i++) {
      const z = i * 2.07 - 0.52;
      b.bar(m.cleanSlate, 0.73, 0.36, 2.03, 0, 2.95, z);
      b.bar(m.steelBrushed, 0.78, 0.4, 0.04, 0, 2.94, z + 1.021);
      for (const s of sides) b.bar(m.steelBrushed, 0.038, 0.46, 0.038, s * 0.383, 2.97, z + 1.021);
    }
    b.bar(m.steelDark, 0.707, 0.256, 0.028, 0, 2.967, 4.707);
    for (let j = 0; j < 6; j++) b.bar(m.steelBrushed, 0.662, 0.015, 0.03, 0, 2.856 + j * 0.041, 4.73);
    b.bar(m.grating, 0.21, 0.012, 10.8, 0, 0.009, 0);
    for (const s of sides) b.bar(m.steelDark, 0.021, 0.016, 10.8, s * 0.116, 0.009, 0);
  }),

  fitting('pressure_head', (b, m) => {
    b.bar(oxide, 7.26, 0.6, 0.29, 0, 3.51, 0);
    for (const s of sides) b.bar(m.steelDark, 7.28, 0.069, 0.36, 0, 3.51 + s * 0.32, 0);
    for (let i = -3; i <= 3; i++) {
      b.bar(oxide, 0.082, 0.58, 0.048, i, 3.51, -0.151);
      for (const y of [3.287, 3.74]) b.disc(m.steelDark, 0.028, 0.045, i, y, -0.185, 6);
    }
    b.stencil('06', 0.82, 0.58, -1.5, 3.49, -0.154);
    // Work lamp on an elbow arm above the bypass, aimed back towards the dials.
    const shade = fixtureMaterial(0xffcf91, 1);
    b.add(pipe([v(-2.056, 3.28, -0.11), v(-2.056, 3.252, -0.793),
      v(-2.056, 3.166, -0.884), v(-2.056, 2.907, -0.884)], 0.033), m.steelDark);
    b.add(lathe([[0.247, 2.712], [0.244, 2.754], [0.165, 2.85], [0.084, 2.895], [0.058, 2.935], [0, 2.935]]), m.steelBrushed, at(-2.056, 0, -0.884));
    b.add(new THREE.CylinderGeometry(0.223, 0.223, 0.019, 24), shade, at(-2.056, 2.714, -0.884));
    b.light([-2.056, 2.648, -0.884], 'pendant', 0, undefined, {
      embedded: true, emissive: shade, aim: [0, -0.8, 0.6], cone: 68, fill: true,
    });
    for (const s of sides) b.bar(yellow, 0.092, 0.009, 10.8, 2 + s * 1.15, 0.009, -5.55);
    for (const x of [0.06, 0.48]) {
      // Keep both scripted duct openings clear.
      b.add(pipe([v(x, 4, -6.21), v(x, 3.647, -6.21), v(x, 3.466, -6.134),
        v(x, 3.38, -5.95), v(x, 3.38, -0.1)], 0.144, 1, 16), x > 0.2 ? m.steelDark : oxide);
      for (let i = 0; i < 3; i++) {
        const z = -0.63 - i * 2.45;
        b.rod(m.steelDark, 0.182, v(x, 3.38, z), v(x, 3.38, z + 0.11));
        b.rod(brass, 0.186, v(x, 3.38, z + 0.045), v(x, 3.38, z + 0.061));
        b.bar(m.steelDark, 0.055, 0.51, 0.052, x, 3.745, z + 0.052);
      }
    }
  }),

  fitting('pressure_receiver', (b, m) => {
    b.add(lathe([[0, 0.2], [0.26, 0.24], [0.405, 0.36], [0.47, 0.52], [0.47, 2.15],
      [0.43, 2.31], [0.315, 2.44], [0.12, 2.52], [0, 2.52]]), enamel);
    for (const s of sides) for (const t of sides) {
      b.bar(m.steelDark, 0.105, 0.54, 0.105, 0.25 * s, 0.27, 0.25 * t);
      b.bar(m.steelBrushed, 0.2, 0.044, 0.2, 0.25 * s, 0.022, 0.25 * t);
    }
    for (const y of [0.55, 1.97, 2.16]) b.add(new THREE.CylinderGeometry(0.483, 0.483, 0.044, 24), m.steelDark, at(0, y, 0));
    b.rod(oxide, 0.092, v(0, 2.48, 0), v(0, 4, 0));
    b.rod(m.steelBrushed, 0.15, v(0, 2.52, 0), v(0, 2.63, 0));
    b.add(rounded(0.28, 0.12, 0.04, 0.015, 1), brass, at(0, 0.88, -0.472));
    b.dial(0, 1.56, -0.465, 0.185, 0.45);
    b.solid(-0.44, 0, -0.44, 0.44, 2.52, 0.44, 'metal');
  }),
];
