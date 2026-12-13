import * as THREE from 'three';
import { at, pipe } from './geom.ts';
import { brass, detail, enamel, ice, orange, paint, slate, teal, warm } from './ep01RoundsParts.ts';

const oxide = paint(0xa3441d);
const ochre = paint(0xe1a138);
const blueGrey = paint(0x829aa0, 0.5);
const railYellow = paint(0xffb234);

// Bolted service cover on the blank southern bulkhead, above the existing tool board.
// The operable launch trunk remains on the deck. Neither the crane nor its beacon is attached here.
const cover = detail('launch_bulkhead', ({ pb, m, bar, disc, dial, box }) => {
  const y = 3.32;
  disc(slate, 1.28, 0.085, 0, y, -0.04, 48);
  disc(m.steelBrushed, 1.235, 0.087, 0, y, -0.113, 48);
  disc(oxide, 1.054, 0.05, 0, y, -0.157, 48);
  disc(enamel, 0.978, 0.065, 0, y, -0.178, 48);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const x = Math.cos(a);
    const dy = Math.sin(a);
    disc(slate, 0.069, 0.026, x * 1.146, y + dy * 1.146, -0.163, 12);
    disc(brass, 0.046, 0.054, x * 1.146, y + dy * 1.146, -0.185, 6);
    if (i % 4 === 2) {
      bar(m.steelBrushed, 0.043, [0, y, -0.335], [x * 0.908, y + dy * 0.908, -0.23]);
      disc(slate, 0.086, 0.08, x * 0.883, y + dy * 0.883, -0.238);
    }
  }
  disc(slate, 0.243, 0.17, 0, y, -0.284);
  disc(brass, 0.114, 0.14, 0, y, -0.354, 8);
  pb.add(new THREE.TorusGeometry(0.24, 0.029, 7, 32), brass, at(0, y, -0.379));
  for (const s of [-1, 1]) {
    const x = s * 1.67;
    box(teal, 0.58, 1.46, 0.157, x, 1.731, -0.079);
    box(slate, 0.5, 0.97, 0.05, x, 1.891, -0.178);
    dial(x, 2.112, -0.235, 0.194, s * 0.6);
    for (let i = -1; i <= 1; i++) {
      disc(m.steelBrushed, 0.047, 0.042, x + i * 0.131, 1.682, -0.224);
      disc(i ? orange : ice, 0.034, 0.038, x + i * 0.131, 1.682, -0.25);
    }
    for (const dx of [-0.182, 0.182]) bar(brass, 0.018, [x + dx, 0.51, -0.127], [x + dx, 1, -0.127]);
    // Porcelain lamps in shaped wire cages.
    box(slate, 0.13, 0.15, 0.37, x, 4.14, -0.19);
    pb.add(new THREE.SphereGeometry(0.162, 12, 9).scale(1, 1.53, 1), warm, at(x, 3.885, -0.34));
    pb.light([x, 3.55, -0.654], 'pendant', 0, undefined,
      { embedded: true, aim: [-s * 0.28, -0.96, 0], cone: 73, fill: true });
    for (let j = -2; j <= 2; j++) {
      const a = j * 0.75;
      const dx = Math.sin(a) * 0.188;
      const dz = Math.cos(a) * 0.188;
      pb.add(pipe([new THREE.Vector3(x + dx, 4.11, -0.34 - dz),
        new THREE.Vector3(x + dx, 3.78, -0.34 - dz), new THREE.Vector3(x, 3.61, -0.34)], 0.012, 1, 5), slate);
    }
    for (const h of [3.8, 3.98]) pb.add(new THREE.TorusGeometry(0.19, 0.011, 4, 16), slate, at(x, h, -0.34, Math.PI / 2));
    for (const dx of [2.29, 2.79]) {
      const u = s * dx;
      bar(orange, 0.177, [u, 0.42, -0.295], [u, 5, -0.295], 16);
      for (const h of [0.69, 1.52, 2.68, 3.86, 4.53]) {
        bar(oxide, 0.236, [u, h - 0.074, -0.295], [u, h + 0.074, -0.295], 16);
        bar(m.steelBrushed, 0.24, [u, h - 0.014, -0.295], [u, h + 0.014, -0.295], 16);
      }
    }
  }
});

// Cantilevered crane runway brackets and trolley power rail. Leave the centre of
// the hall open for the moving hatch, the caustic shaft and the original hoist.
const runway = detail('launch_runway', ({ bar, box, disc, pb, m }) => {
  for (const s of [-1, 1]) {
    const x = 5.516 * s;
    for (const y of [3.16, 3.48]) {
      bar(y < 3.4 ? teal : orange, 0.12, [x, y, -5.68], [x, y, 5.68], 12);
      for (const z of [-4.84, -3.54, -0.98, 0.98, 3.54, 4.84]) {
        bar(m.steelBrushed, 0.157, [x, y, z - 0.051], [x, y, z + 0.051], 12);
      }
    }
    for (const z of [-5.18, -2.28, 0, 2.28, 5.18]) {
      box(teal, 0.188, 2.464, 0.344, s * 5.636, 3.678, z);
      box(enamel, 1.316, 0.228, 0.223, s * 5.031, 4.129, z);
      box(enamel, 1.303, 0.266, 0.193, s * 5.092, 3.609, z, -s * 0.743);
      box(oxide, 0.102, 0.327, 0.37, s * 5.508, 3.04, z);
      box(orange, 1.28, 0.053, 0.339, s * 5.035, 4.264, z);
      for (const u of [4.541, 4.863, 5.185, 5.507]) disc(slate, 0.043, 0.271, s * u, 4.121, z, 6);
    }
    // A wet-rated strip and slatted vent below each return.
    for (const z of [-3.71, -1.19, 1.19, 3.71]) {
      box(slate, 0.338, 0.22, 1.75, s * 5.475, 2.834, z);
      box(warm, 0.109, 0.092, 1.54, s * 5.333, 2.78, z);
      for (let i = -4; i <= 4; i++) box(teal, 0.38, 0.247, 0.027, s * 5.473, 2.831, z + i * 0.187);
    }
  }
  // Lower orange fascia and cable festoons beneath the existing crossbeam.
  box(orange, 9.29, 0.32, 0.194, 0, 4.469, 2.4);
  box(oxide, 9.31, 0.064, 0.28, 0, 4.319, 2.4);
  for (let i = -6; i <= 6; i++) {
    box(railYellow, 0.075, 0.663, 0.243, i * 0.712, 4.61, 2.4);
    disc(slate, 0.021, 0.26, i * 0.712, 4.399, 2.4, 6);
  }
  for (let i = 0; i < 4; i++) {
    const x = 1.33 + 0.716 * i;
    pb.add(pipe([new THREE.Vector3(x, 4.39, 2.321), new THREE.Vector3(x + 0.368, 3.817 + 0.09 * i, 2.232),
      new THREE.Vector3(x + 0.736, 4.39, 2.321)], 0.023, 1, 6), m.cable);
  }
  // East service wall. The dry outboard lane remains unobstructed.
  for (const z of [-3.77, -1.65, 0.47, 2.59]) {
    box(teal, 0.093, 1.039, 2.079, 5.646, 0.708, z);
    box(brass, 0.118, 0.04, 2.082, 5.648, 1.225, z);
    box(blueGrey, 0.078, 1.43, 2.065, 5.646, 1.971, z);
    box(slate, 0.086, 0.814, 1.538, 5.585, 1.987, z);
    for (let j = -4; j <= 4; j++) box(m.steelBrushed, 0.139, 0.038, 1.42, 5.528, 1.987 + j * 0.08, z);
    for (const dz of [-0.94, 0.94]) box(teal, 0.135, 1.45, 0.042, 5.576, 1.981, z + dz);
  }
});

const service = detail('rov_service_rail', ({ pb, bar, box, disc, m }) => {
  box(slate, 2.475, 0.56, 0.16, 0, 2.25, -0.08);
  bar(m.steelBrushed, 0.04, [-1.21, 2.29, -0.358], [1.21, 2.29, -0.358]);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.337;
    for (const s of [-1, 1]) {
      const u = x + s * 0.139;
      bar(m.steelBrushed, 0.195, [u - 0.014, 2.29, -0.358], [u + 0.014, 2.29, -0.358], 16);
    }
    for (let j = -3; j <= 3; j++) pb.add(new THREE.TorusGeometry(0.134, 0.021, 6, 16),
      i % 3 ? i % 2 ? orange : ochre : slate, at(x + j * 0.036, 2.29, -0.358, 0, Math.PI / 2));
  }
  for (const s of [-1, 1]) {
    box(blueGrey, 0.052, 0.46, 0.41, s * 1.202, 2.29, -0.206);
    bar(brass, 0.026, [s * 1.173, 2.153, -0.39], [s * 0.932, 1.824, -0.62]);
    bar(brass, 0.026, [s * 0.932, 1.824, -0.62], [s * 0.64, 1.96, -0.624]);
    disc(slate, 0.06, 0.078, s * 0.932, 1.824, -0.62);
    pb.add(new THREE.CylinderGeometry(0.049, 0.15, 0.14, 16), enamel, at(s * 0.64, 1.898, -0.624));
    pb.add(new THREE.SphereGeometry(0.065, 10, 6), warm, at(s * 0.64, 1.819, -0.624));
  }
});

const freezer = detail('sample_cooling_unit', ({ box, bar, m }) => {
  box(slate, 1.47, 0.51, 0.44, 0, 2.325, -0.25);
  for (let i = -15; i <= 15; i++) box(m.steelBrushed, 0.018, 0.495, 0.32, i * 0.044, 2.32, -0.482);
  for (const x of [-0.749, 0.749]) box(blueGrey, 0.088, 0.575, 0.653, x, 2.33, -0.33);
  box(m.steelBrushed, 1.72, 0.081, 0.775, 0, 2.64, -0.393);
  bar(ice, 0.029, [-0.79, 2.58, -0.718], [0.79, 2.58, -0.718]);
  for (const x of [-0.51, 0.51]) bar(blueGrey, 0.052, [x, 2.63, -0.258], [x, 3.2, -0.258]);
});

// Recesses leave the cable tray and transit signage visible, with a clear deck for the blackout.
const transit = detail('service_crossmembers', ({ bar, box, disc, m }) => {
  box(ochre, 0.075, 0.005, 11.45, 0, 0.006, 0);
  // The north wall carries the long utility lines. On the opposite side the
  // lines break either side of the power bay door. Keep both signs readable.
  for (const s of [-1, 1]) {
    const x = s * 1.553;
    const spans = s > 0 ? [[-5.7, 5.7] as const] : [[-5.7, -1.64] as const, [1.64, 5.7] as const];
    for (const [start, end] of spans) {
      const z = (start + end) / 2;
      box(teal, 0.085, 0.813, end - start, s * 1.663, 0.55, z);
      for (const y of [0.641, 1.005, 1.216]) {
        const r = y > 1.1 ? 0.04 : y > 0.8 ? 0.073 : 0.108;
        bar(y > 0.8 ? m.steelBrushed : orange, r, [x, y, start], [x, y, end], 12);
        for (const endZ of [start + 0.071, end - 0.071]) {
          bar(slate, r + 0.033, [x, y, endZ - 0.047], [x, y, endZ + 0.047], 12);
          box(blueGrey, 0.146, 0.165, 0.046, s * 1.642, y, endZ);
        }
      }
      box(m.steelBrushed, 0.207, 0.114, end - start, s * 1.609, 0.14, z);
    }
    bar(orange, 0.089, [s * 0.987, 2.97, -5.74], [s * 0.987, 2.97, 5.74]);
    for (const z of [-4.653, -2.631, 2.631, 4.653]) {
      box(slate, 0.094, 0.627, 1.261, s * 1.666, 1.821, z);
      for (let i = -3; i <= 3; i++) box(blueGrey, 0.141, 0.04, 1.167, s * 1.606, 1.82 + i * 0.071, z);
    }
  }
  for (const z of [-5.531, -3.55, -1.72, 1.72, 3.55, 5.531]) {
    box(blueGrey, 2.52, 0.157, 0.147, 0, 2.854, z);
    box(m.steelBrushed, 2.6, 0.044, 0.208, 0, 2.768, z);
    for (const s of [-1, 1]) {
      if (s > 0 && z < -5) continue;
      box(blueGrey, 0.585, 0.162, 0.137, s * 1.404, 2.617, z, -s * 0.773);
      box(enamel, 0.334, 2.485, 0.131, s * 1.552, 1.261, z);
      box(blueGrey, 0.057, 2.379, 0.214, s * 1.396, 1.213, z);
      box(enamel, 0.632, 0.179, 0.213, s * 1.282, 2.52, z, -s * 0.817);
      box(ochre, 0.329, 0.277, 0.227, s * 1.522, 0.201, z);
      for (const y of [0.438, 0.849, 1.493, 2.205]) disc(slate, 0.042, 0.178, s * 1.505, y, z, 6);
      for (const end of [-1, 1]) disc(slate, 0.039, 0.028, s * 1.146, 2.848, z + end * 0.082, 6);
    }
  }
});

export const DIVE_FITTINGS = [cover, runway, service, freezer, transit];
