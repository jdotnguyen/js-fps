import * as THREE from 'three';
import { at, cylinderBetween } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { face, fittings, prop } from './fittings.ts';
import { dampFloor } from './patina.ts';

// Datum at the centre of the concourse. Each transverse roof bay is carried
// between the pairs of piers. Light wells sit behind the triangulated chords.
export const exchange = prop('ep02_exchange', (pb, m) => {
  const { box, iron, bronze, enamel, ivory, brass, skylight, tube, cage } = fittings(pb, m);
  box(dampFloor(), 0.03, 0.0004, 0, 23.86, 0.004, 19.76);
  box(iron, 0, 7.88, 0, 23.68, 0.12, 19.66);
  for (const x of [-7.5, -2.5, 2.5, 7.5]) {
    // Flanged elliptical ribs rise between the springers of the nave.
    // The central opening preserves the sightline to the departures board.
    const radius = 4.52;
    for (let i = 0; i < 20; i++) {
      const a = Math.PI * i / 20, b = Math.PI * (i + 1) / 20;
      const y = (theta: number) => 5.63 + 1.55 * Math.sin(theta);
      const z = (theta: number) => radius * Math.cos(theta);
      const dy = y(b) - y(a), dz = z(b) - z(a);
      const l = Math.hypot(dy, dz);
      const f = at(x, (y(a) + y(b)) / 2, (z(a) + z(b)) / 2, Math.atan2(dy, -dz));
      pb.add(slab(0.177, 0.251, l + 0.023), iron, f);
      pb.add(slab(0.259, 0.045, l + 0.021), bronze, f.clone().multiply(at(0, -0.124, 0)));
      if (i % 4 === 1) pb.add(slab(0.274, 0.281, 0.049), brass, f);
    }
    for (const y of [6.51, 7.52]) {
      box(iron, x, y, 0, 0.28, 0.17, 19.38);
      box(bronze, x, y - 0.084, 0, 0.37, 0.028, 19.38);
    }
    for (let j = 0; j < 18; j++) {
      const z = (j - 8.5) * 1.06;
      pb.add(slab(0.15, 1.43, 0.165), iron, at(x, 7.02, z, j % 2 ? -0.8 : 0.8));
      if (j % 2 !== 0) continue;
      box(bronze, x, 6.61, z + 0.53, 0.34, 0.27, 0.35);
      for (const dz of [-0.092, 0.092]) {
        box(brass, x + 0.177, 6.62, z + 0.53 + dz, 0.027, 0.045, 0.045);
      }
    }
    for (const side of [-1, 1]) {
      box(iron, x, 6.12, side * 3.48, 0.38, 0.16, 0.76);
      box(tube, x, 6.026, side * 3.48, 0.23, 0.038, 0.65);
      for (const dz of [-0.24, 0, 0.24]) box(bronze, x, 6, side * 3.48 + dz, 0.39, 0.025, 0.026);
    }
  }
  for (const side of [-1, 1]) {
    box(skylight, 0, 7.77, side * 1.06, 22.97, 0.043, 1.94);
    for (let i = -13; i <= 13; i++) {
      box(iron, i * 0.842, 7.648, side * 1.02, 0.043, 0.067, 2.061);
      if (i % 4 === 0) pb.add(slab(0.073, 1.99, 0.131), iron, at(i * 0.842, 7.412, side * 1.025, Math.PI / 2, 0, 0.084));
    }
    for (const z of [0.05, 1.05, 2.08, 4.8, 7.92]) {
      box(iron, 0, 7.66, z * side, 23.33, 0.18, 0.12);
      box(bronze, 0, 7.56, z * side, 23.33, 0.026, 0.17);
    }
    for (let i = -11; i <= 11; i++) box(iron, i, 7.7, side * 1.04, 0.068, 0.11, 2.08);
    for (const y of [5.88, 6.04, 6.29]) {
      pb.add(new THREE.CylinderGeometry(0.071, 0.071, 23.3, 10), bronze,
        at(0, y, side * 9.21, 0, 0, Math.PI / 2));
    }

    // Door bay in the south wall and deeply set return walls on both sides.
    for (let i = 0; i < 12; i++) {
      const x = -11 + 2 * i;
      const opening = side === 1 && (x === 1 || x === 3);
      box(ivory, x, 5.4, side * 9.57, 1.984, 4.54, 0.105);
      if (!opening) {
        box(ivory, x, 2.24, side * 9.57, 1.984, 1.76, 0.105);
        box(enamel, x, 0.74, side * 9.55, 1.984, 1.37, 0.12);
        box(brass, x, 1.4, side * 9.47, 1.984, 0.052, 0.086);
        box(iron, x - 0.96, 3.03, side * 9.49, 0.064, 5.74, 0.083);
      }
      if (i % 3 === 1) {
        const z = side * 9.49;
        pb.add(new THREE.CylinderGeometry(0.47, 0.47, 0.13, 24), bronze, at(x, 4.64, z, Math.PI / 2));
        pb.add(new THREE.CylinderGeometry(0.414, 0.414, 0.146, 24), m.black, at(x, 4.64, z, Math.PI / 2));
        for (let j = -3; j <= 3; j++) box(iron, x, 4.64 + j * 0.1, z - side * 0.075, 0.78 - j * j * 0.025, 0.039, 0.04);
      }
    }
    box(ivory, -11.59, 4.58, side * 8.14, 0.18, 6.12, 2.58);
    box(iron, -11.35, 3.53, side * 5.36, 0.17, 6.98, 0.16);
    cage(-11.22, 2.57, side * 5.36, -Math.PI / 2);
    // Ward off luggage trolleys around the pier feet.
    for (const x of [-2.5, 2.5, 7.5]) {
      for (const dx of [-0.57, 0.57]) {
        pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.84, 10), brass, at(x + dx, 0.42, side * 3.866));
        box(bronze, x + dx, 0.061, side * 3.866, 0.116, 0.121, 0.116);
      }
      pb.add(new THREE.CylinderGeometry(0.036, 0.036, 1.15, 10), brass, at(x, 0.83, side * 3.866, 0, 0, Math.PI / 2));
    }
    for (const z of [1.52, 4.44]) {
      for (const dz of [-0.34, 0.34]) {
        const pz = side * (z + dz);
        pb.add(new THREE.CylinderGeometry(0.038, 0.038, 0.93, 10), brass, at(-11.01, 0.47, pz));
        pb.add(cylinderBetween(new THREE.Vector3(-11.01, 0.92, pz), new THREE.Vector3(-11.42, 0.92, pz), 0.038), brass);
      }
      box(brass, -11.01, 0.92, z * side, 0.081, 0.076, 0.72);
    }
  }
  for (const z of [-3, 0, 3]) {
    box(bronze, -11.32, 3.08, z, 0.31, 0.18, 2.62, 0.03);
    box(tube, -11.27, 2.98, z, 0.12, 0.03, 0.67);
    for (const s of [-1, 1]) {
      const leaf = z + s * 0.55;
      box(iron, -11.346, 1.39, leaf, 0.049, 2.62, 1.08, 0.021);
      box(bronze, -11.303, 1.17, leaf, 0.045, 0.084, 0.88);
      for (const [r, depth, mat] of [[0.253, 0.063, brass], [0.211, 0.07, bronze], [0.175, 0.08, m.black]] as const) {
        pb.add(new THREE.CylinderGeometry(r, r, depth, 24), mat, at(-11.324, 1.8, leaf, 0, 0, Math.PI / 2));
      }
    }
  }
});

// Teller window in the clear bay between columns. Negative Z faces the aisle.
// South cross aisle from Dispatch. Its station clock is fixed to the
// existing pier. Keep the entire walking surface and the door throw free.
export const southArcade = prop('ep02_south_arcade', (pb, m) => {
  const { box, bronze, ivory, brass, iron, enamel, tube, cage } = fittings(pb, m);
  const hub = at(0.5, 2.767, -2.232);
  const disc = (r: number, d: number, z: number, mat: THREE.Material) =>
    pb.add(new THREE.CylinderGeometry(r, r, d, 48), mat, hub.clone().multiply(at(0, 0, z, Math.PI / 2)));
  box(bronze, 0.5, 2.767, -2.357, 1.237, 1.165, 0.252, 0.12);
  disc(0.694, 0.123, 0, enamel);
  disc(0.601, 0.047, 0.071, ivory);
  for (const r of [0.613, 0.672]) {
    pb.add(new THREE.TorusGeometry(r, 0.022, 6, 48), brass, hub.clone().multiply(at(0, 0, 0.098)));
  }
  for (let i = 0; i < 48; i++) {
    const f = hub.clone().multiply(at(0, 0, 0, 0, 0, Math.PI * i / 24));
    const l = i % 4 === 0 ? 0.256 : 0.122;
    pb.add(slab(i % 4 === 0 ? 0.055 : 0.029, l, 0.058), brass, f.clone().multiply(at(0, 0.67 + l / 2, 0)));
  }
  for (let i = 0; i < 60; i++) {
    const f = hub.clone().multiply(at(0, 0, 0, 0, 0, Math.PI * i / 30));
    const major = i % 5 === 0;
    pb.add(slab(major ? 0.04 : 0.009, major ? 0.112 : 0.037, 0.011), m.black,
      f.multiply(at(0, major ? 0.496 : 0.533, 0.1)));
  }
  for (const [angle, length, z] of [[2.62, 0.456, 0.113], [-2.31, 0.333, 0.133]] as const) {
    pb.add(slab(0.037, length + 0.069, 0.018), m.black, hub.clone().multiply(at(0, 0, z, 0, 0, angle)).multiply(at(0, length / 2 - 0.034, 0)));
  }
  disc(0.056, 0.061, 0.137, brass);

  // Twin caged side lamps and a suspended double fluorescent over the
  // spill at the threshold. The actual light source sits below the grille.
  for (const s of [-1, 1]) {
    const x = 0.5 + s * 1.228;
    box(bronze, x, 3.272, -2.53, 0.103, 2.128, 0.145);
    box(iron, 0.5 + s * 0.93, 4.354, -2.53, 0.72, 0.136, 0.195);
    pb.add(slab(0.093, 0.693, 0.089), brass, at(0.5 + s * 0.987, 4.109, -2.53, 0, 0, s * 0.785));
    cage(x, 2.454, -2.41, Math.PI);
    box(iron, s * 0.637, 6.717, 0, 0.042, 2.148, 0.044);
    box(brass, s * 0.637, 5.832, 0, 0.07, 0.187, 0.07);
    pb.add(new THREE.CylinderGeometry(0.056, 0.056, 1.419, 12), tube, at(0, 5.672, s * 0.091, 0, 0, Math.PI / 2));
    box(brass, 0, 5.588, s * 0.227, 1.536, 0.032, 0.031);
  }
  box(iron, 0, 5.817, 0, 1.623, 0.183, 0.527, 0.043);
  for (let i = -3; i <= 3; i++) box(bronze, i * 0.243, 5.592, 0, 0.031, 0.032, 0.458);
});

export const kiosk = prop('ep02_ticket_window', (pb, m) => {
  const { box, bronze, iron, brass, ivory, enamel, amber, tube, hide } = fittings(pb, m);
  pb.solid(-1.44, 0, -0.63, 1.44, 2.88, 0.63, 'metal');
  box(iron, 0, 0.11, 0, 2.94, 0.2, 1.23, 0.054);
  box(bronze, 0, 0.62, 0, 2.82, 0.91, 1.14);
  box(enamel, 0, 1.86, 0.53, 2.79, 1.66, 0.095);
  box(bronze, 0, 2.71, 0, 2.94, 0.26, 1.36, 0.085);
  for (const y of [0.18, 1.04, 2.58, 2.79]) box(brass, 0, y, 0, 2.974, 0.048, 1.382, 0.021);
  box(hide, 0, 1.097, 0, 2.9, 0.066, 1.34, 0.025);
  for (let i = -13; i <= 13; i++) box(iron, i * 0.102, 0.604, -0.573, 0.042, 0.79, 0.048);
  const timetable = face(0.52, 0.74, (c, w, h) => {
    c.fillStyle = '#d8c6a0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#392a1d';
    c.font = 'bold 26px monospace';
    c.fillText('SOUTH LINE', 23, 44);
    for (let i = 0; i < 13; i++) {
      c.fillRect(22, 62 + i * 22, 129 + 9 * (i % 4), 4);
      c.fillRect(w - 55, 62 + i * 22, 32, 4);
    }
  });
  box(bronze, 0.63, 1.58, -0.35, 0.598, 0.859, 0.053);
  pb.add(new THREE.PlaneGeometry(0.52, 0.74), timetable, at(0.63, 1.58, -0.38, 0, Math.PI));
  for (const s of [-1, 1]) {
    for (const x of [-1.35, -0.16, 1.35]) {
      box(brass, x, 1.82, s * 0.54, 0.058, 1.49, 0.066);
      for (const y of [1.19, 2.49]) box(bronze, x, y, s * 0.54, 0.098, 0.13, 0.092);
    }
    box(brass, s * 1.38, 1.79, 0, 0.044, 0.05, 1.08);
    pb.add(new THREE.CylinderGeometry(0.25, 0.25, 0.068, 18), bronze, at(s * 0.82, 2.534, 0));
    pb.add(new THREE.CylinderGeometry(0.165, 0.203, 0.073, 18), tube, at(s * 0.82, 2.47, 0));
    pb.add(new THREE.PlaneGeometry(1.31, 1.39), m.glass, at(s * 0.672, 1.85, -0.52, 0, Math.PI));
  }
  box(bronze, -0.73, 1.156, -0.146, 0.226, 0.057, 0.22, 0.025);
  box(brass, -0.73, 1.356, -0.146, 0.034, 0.39, 0.034);
  pb.add(new THREE.CylinderGeometry(0.095, 0.196, 0.149, 16), brass, at(-0.73, 1.58, -0.146));
  pb.add(new THREE.CylinderGeometry(0.18, 0.18, 0.038, 16), amber, at(-0.73, 1.49, -0.146));
  for (let i = 0; i < 4; i++) box(i === 2 ? hide : ivory, -0.35, 1.135 + 0.025 * i, -0.29, 0.3, 0.024, 0.26);
  for (const x of [-1.11, 0, 1.11]) box(iron, x, 1.83, 0.46, 0.057, 1.5, 0.058);
});

export const luggage = prop('ep02_steamer_cases', (pb, m) => {
  const { box, hide, enamel, brass, bronze, ivory } = fittings(pb, m);
  for (const [x, w, h, mat] of [[-0.25, 0.49, 0.64, hide], [0.266, 0.41, 0.43, enamel]] as const) {
    box(mat, x, h / 2, 0, w, h, 0.33, 0.047);
    box(bronze, x, h / 2, 0, w + 0.009, h + 0.01, 0.058, 0.021);
    for (const s of [-1, 1]) {
      box(bronze, x + s * w * 0.34, h / 2, 0, 0.041, h + 0.015, 0.344);
      box(brass, x + s * w * 0.34, h * 0.75, -0.175, 0.059, 0.069, 0.018);
      box(brass, x + s * w * 0.15, h + 0.036, 0, 0.027, 0.052, 0.034);
      for (const y of [0.047, h - 0.047]) box(brass, x + s * (w / 2 - 0.046), y, 0, 0.093, 0.089, 0.339, 0.021);
    }
    box(bronze, x, h + 0.064, 0, w * 0.34, 0.035, 0.035);
    box(ivory, x + 0.04, h * 0.57, -0.17, 0.083, 0.132, 0.008);
  }
  pb.solid(-0.49, 0, -0.17, 0.47, 0.645, 0.17, 'metal');
});
