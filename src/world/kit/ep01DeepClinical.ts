import * as THREE from 'three';
import { fixtureMaterial } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { brass, enamel, fitting, half, ink, ivory, paint, sides, v } from './ep01DeepParts.ts';

const canvas = paint(0x646345, 0.95);
const webbing = paint(0x966938, 0.8);
const linen = paint(0xe2a244, 0.95);
const mint = paint(0x86b6a1, 0.35);
const vinyl = paint(0x25585a, 0.35);

export const clinicalFittings = [
  fitting('supply_cubbies', (b, m) => {
    b.bar(m.cleanSlate, 1.6, 2.19, 0.04, 0, 1.095, 0.25);
    for (const x of [-0.78, -0.247, 0.247, 0.78]) b.bar(m.steelDark, 0.035, 2.19, 0.535, x, 1.095, 0);
    for (let i = 0; i < 5; i++) {
      const y = 0.155 + i * 0.5;
      b.bar(m.cleanSlate, 1.59, 0.04, 0.536, 0, y - 0.02, 0);
      b.bar(m.steelBrushed, 1.59, 0.018, 0.014, 0, y - 0.012, -0.267);
      if (i === 4) break;
      // Leave the middle shelf free for the existing pickup.
      for (const x of [-0.51, 0, 0.51]) {
        if (i === 1 && x === 0) continue;
        if (x > 0 && i !== 2) {
          b.add(rounded(0.442, 0.286, 0.423, 0.053, 1), canvas, at(x, y + 0.143, 0));
          b.add(rounded(0.45, 0.14, 0.442, 0.032, 1), canvas, at(x, y + 0.245, 0));
          for (const s of sides) {
            b.bar(webbing, 0.043, 0.24, 0.018, x + s * 0.135, y + 0.167, -0.224);
            b.bar(webbing, 0.043, 0.01, 0.39, x + s * 0.135, y + 0.317, 0);
            b.bar(brass, 0.065, 0.045, 0.012, x + s * 0.135, y + 0.173, -0.239);
            b.bar(ink, 0.041, 0.019, 0.008, x + s * 0.135, y + 0.173, -0.248);
          }
        } else if (x === 0 || i === 2) {
          for (let j = 0; j < 3 + (i % 2); j++) {
            b.add(rounded(0.393, 0.088, 0.423, 0.034, 1), i === 2 ? ivory : linen,
              at(x + Math.sin(j) * 0.014, y + j * 0.088 + 0.044, 0, 0, Math.sin(j * 3.5) * 0.08));
          }
        } else {
          for (const s of sides) {
            const cx = x + s * 0.111;
            b.add(rounded(0.2, 0.31, 0.34, 0.012, 1), m.steelBrushed, at(cx, y + 0.156, -0.022));
            b.bar(m.steelDark, 0.205, 0.029, 0.35, cx, y + 0.307, -0.022);
            b.bar(ivory, 0.13, 0.085, 0.01, cx, y + 0.166, -0.196);
            b.bar(canvas, 0.081, 0.011, 0.006, cx, y + 0.176, -0.202);
          }
        }
      }
    }
    b.solid(-0.8, 0, -0.275, 0.8, 2.1, 0.275, 'metal');
  }),

  fitting('theatre_table', (b, m) => {
    b.add(rounded(0.72, 0.115, 0.94, 0.05, 1), m.steelBrushed, at(0, 0.0575, 0));
    for (const [r, h, y] of [[0.225, 0.32, 0.27], [0.19, 0.36, 0.568], [0.26, 0.09, 0.714]] as const)
      b.add(new THREE.CylinderGeometry(r, r, h, 20), m.steelBrushed, at(0, y, 0));
    for (const [z, len, y, tilt] of [[-0.651, 0.68, 0.87, 0.31], [0, 0.625, 0.77, 0], [0.65, 0.64, 0.77, 0]] as const) {
      b.add(rounded(0.731, 0.078, len, 0.025, 1), m.steelBrushed, at(0, y, z, tilt));
      b.add(rounded(0.689, 0.122, len - 0.023, 0.044, 1), vinyl, at(0, y + 0.099, z + 0.018 * tilt, tilt));
    }
    for (const s of sides) {
      b.rod(m.steelBrushed, 0.018, v(s * 0.406, 0.747, -0.31), v(s * 0.406, 0.747, 0.957));
      for (const z of [-0.27, 0.29, 0.91]) b.bar(ink, 0.095, 0.07, 0.053, s * 0.384, 0.741, z);
    }
    b.add(new THREE.TorusGeometry(0.135, 0.015, 7, 20), ink, at(-0.295, 0.34, 0, 0, half));
    for (let i = 0; i < 3; i++) b.add(new THREE.BoxGeometry(0.26, 0.014, 0.012), m.steelBrushed, at(-0.295, 0.34, 0, i, half));
    b.rod(m.steelDark, 0.033, v(-0.325, 0.34, 0), v(0, 0.34, 0));
    b.solid(-0.45, 0, -1, 0.6, 0.9, 1, 'metal');

    // Articulated yoke and seven mirrored cups. Face the head down towards the open door.
    for (const x of [0.95, 0.15]) b.rod(mint, 0.076, v(x, 2.7, 0.15), v(x, x > 0.5 ? 3.2 : 2.9, 0.15));
    b.bar(mint, 0.84, 0.089, 0.12, 0.55, 2.793, 0.15);
    for (const s of sides) {
      b.bar(m.steelBrushed, 0.038, 0.5, 0.047, 0.15, 2.492, 0.15 + s * 0.448);
      b.disc(mint, 0.063, 0.092, 0.15, 2.264, 0.15 + s * 0.448);
    }
    b.bar(m.steelBrushed, 0.04, 0.045, 0.94, 0.15, 2.73, 0.15);
    const head = at(0.15, 2.264, 0.15, 0, 0, -0.82);
    const lamps = fixtureMaterial(0xffdfaa, 1);
    b.add(lathe([[0, -0.059], [0.411, -0.059], [0.411, 0.036], [0.323, 0.126], [0.185, 0.166], [0, 0.166]], 32), mint, head);
    b.add(new THREE.TorusGeometry(0.41, 0.022, 8, 32), m.steelBrushed, head.clone().multiply(at(0, -0.047, 0, half)));
    for (let i = 0; i <= 6; i++) {
      const x = i ? Math.cos(i * Math.PI / 3) * 0.26 : 0;
      const z = i ? Math.sin(i * Math.PI / 3) * 0.26 : 0;
      b.add(new THREE.CylinderGeometry(0.119, 0.101, 0.048, 18), m.steelBrushed, head.clone().multiply(at(x, -0.071, z)));
      b.add(new THREE.CylinderGeometry(0.094, 0.087, 0.02, 18), lamps, head.clone().multiply(at(x, -0.1, z)));
      b.add(new THREE.TorusGeometry(0.091, 0.007, 5, 16), brass, head.clone().multiply(at(x, -0.11, z, half)));
    }
    b.light([-0.043, 2.09, 0.15], 'pendant', 0, undefined, {
      embedded: true, emissive: lamps, cone: 67, fill: true,
    });
    // The theatre's three tiled walls are centred on the table. Leave the entrance bare.
    for (const s of sides) b.bar(enamel, 3.418, 0.146, 0.019, 0, 1.78, s * 1.714);
    b.bar(enamel, 0.019, 0.146, 3.408, 1.714, 1.78, 0);
    for (let i = -7; i <= 7; i++) {
      for (const s of sides) b.bar(ivory, 0.004, 0.146, 0.008, i * 0.22, 1.78, s * 1.704);
      b.bar(ivory, 0.008, 0.146, 0.004, 1.704, 1.78, i * 0.22);
    }
    b.bar(m.steelBrushed, 0.047, 0.374, 0.607, 1.694, 2.188, 0.873);
    for (let i = 0; i < 7; i++) b.bar(ink, 0.021, 0.022, 0.529, 1.669, 2.056 + i * 0.043, 0.873);
  }),

  fitting('theatre_cabinet', (b, m) => {
    b.bar(mint, 1.58, 0.89, 0.506, 0, 0.445, 0);
    b.bar(m.steelBrushed, 1.6, 0.047, 0.53, 0, 0.907, 0);
    b.bar(m.cleanWall, 1.56, 1.16, 0.063, 0, 1.518, 0.218);
    for (const x of [-0.769, 0, 0.769]) b.bar(mint, 0.038, 1.17, 0.428, x, 1.514, 0.044);
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        b.bar(mint, 0.754, 0.239, 0.038, 0.395 * s, 0.235 + j * 0.255, -0.253);
        b.bar(m.steelBrushed, 0.188, 0.027, 0.042, 0.395 * s, 0.29 + j * 0.255, -0.29);
        const y = 0.944 + j * 0.377;
        b.bar(mint, 0.744, 0.027, 0.392, 0.383 * s, y, 0.039);
        for (let i = 0; i < 4; i++) {
          const x = s * (0.099 + i * 0.169);
          const h = 0.132 + ((i + j) % 3) * 0.046;
          b.add(new THREE.CylinderGeometry(0.055, 0.055, h, 10), j === 1 ? enamel : brass, at(x, y + h / 2 + 0.014, 0));
          b.add(new THREE.CylinderGeometry(0.037, 0.034, 0.044, 10), ivory, at(x, y + h + 0.032, 0));
          b.bar(ivory, 0.075, 0.064, 0.016, x, y + h / 2, -0.052);
        }
      }
    }
    b.bar(mint, 1.594, 0.06, 0.49, 0, 2.082, 0.014);
    b.solid(-0.8, 0, -0.275, 0.8, 2.1, 0.275, 'metal');
  }),
];
