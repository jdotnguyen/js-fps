import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { face, fittings, prop } from './fittings.ts';

export const pier = prop('ep02_terminal_pier', (pb, m) => {
  const { box, enamel, ivory, brass, yellow, amber, iron, bronze } = fittings(pb, m);
  // Match the original 1.50 m shaft and 0.14 m plinth allowance.
  pb.solid(-0.89, 0, -0.89, 0.89, 8, 0.89);
  box(iron, 0, 0.14, 0, 1.78, 0.28, 1.78, 0.06);
  box(enamel, 0, 1.5, 0, 1.5, 2.52, 1.5, 0.085);
  box(ivory, 0, 4.86, 0, 1.5, 4.22, 1.5, 0.085);
  box(yellow, 0, 1.35, 0, 1.514, 0.097, 1.514);
  for (const y of [0.295, 2.69, 2.82, 6.18]) box(brass, 0, y, 0, 1.59, 0.048, 1.59, 0.015);
  box(bronze, 0, 2.75, 0, 1.64, 0.088, 1.64);
  box(iron, 0, 7.4, 0, 1.78, 1.2, 1.78);
  pb.add(new THREE.CylinderGeometry(1.47, 0.89, 0.72, 8), ivory, at(0, 6.36, 0, 0, Math.PI / 8));
  for (const [y, radius] of [[6.04, 0.99], [6.63, 1.46], [6.74, 1.5]] as const) {
    pb.add(new THREE.CylinderGeometry(radius, radius, 0.062, 8), bronze, at(0, y, 0, 0, Math.PI / 8));
  }
  for (let i = 0; i < 4; i++) {
    const f = at(0, 0, 0, 0, i * Math.PI / 2);
    const place = (x: number, y: number, z: number, rx = 0) => f.clone().multiply(at(x, y, z, rx));
    pb.add(rounded(0.88, 2.95, 0.08, 0.04, 1), m.steelDark, place(0, 4.49, -0.753));
    for (const x of [-0.25, 0, 0.25]) {
      pb.add(rounded(0.191, 2.79, 0.08, 0.04, 1), brass, place(x, 4.49, -0.799));
      pb.add(rounded(0.125, 2.71, 0.1, 0.05, 1), amber, place(x, 4.49, -0.815));
    }
    for (const x of [-0.615, 0.615]) {
      pb.add(slab(0.034, 5.83, 0.033), bronze, place(x, 3.22, -0.751));
      for (const y of [0.46, 2.53, 3.04, 5.93]) {
        pb.add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 6), brass, place(x, y, -0.778, Math.PI / 2));
      }
    }
  }
});

// 5.6 m split-flap board hung from the second truss. Use a single atlas for
// the flaps so the tiny glyphs and flap seams share mip levels at distance.
export const board = prop('ep02_terminal_board', (pb, m) => {
  const { box, brass, amber, tube, bronze, iron } = fittings(pb, m);
  const mat = face(5.24, 1.56, (c, width, height) => {
    const lines = [
      'TIME   SERVICE         LINE  STATUS',
      '04.10  CREW TRANSFER    A    HOLD',
      '04.25  ARRIVALS         B    DOCKED',
      '04.40  FREIGHT          C    HOLD',
      '05.00  DEPARTURE        B    STANDBY',
      '05.15  CREW TRANSFER    A    HOLD',
    ];
    c.fillStyle = '#0b0d0d';
    c.fillRect(0, 0, width, height);
    const w = width / 36, h = height / lines.length;
    c.font = 'bold ' + (w * 1.38) + 'px monospace';
    c.textAlign = 'center';
    lines.forEach((line, row) => {
      for (let i = 0; i < 36; i++) {
        c.fillStyle = (row * 7 + i) % 11 ? '#282728' : '#312f2c';
        c.fillRect(i * w + 2, h * row + 3, w - 4, h - 6);
        c.fillStyle = row === 2 ? '#ffbd5a' : row === 0 ? '#cb975a' : '#e4c9a4';
        c.fillText(line[i] ?? '', (i + 0.5) * w, (row + 0.78) * h);
      }
      c.fillStyle = '#050302aa';
      c.fillRect(0, (row + 0.5) * h, width, 4);
    });
  });
  mat.emissiveIntensity = 0.29;
  box(bronze, 0, 4.76, 0, 5.68, 2.08, 0.42, 0.15);
  box(brass, 0, 4.76, 0, 5.5, 1.81, 0.45, 0.07);
  box(m.black, 0, 4.76, 0, 5.34, 1.65, 0.48, 0.03);
  for (const s of [-1, 1]) {
    pb.add(new THREE.PlaneGeometry(5.24, 1.56), mat, at(0, 4.76, s * 0.246, 0, s > 0 ? 0 : Math.PI));
    for (let i = 0; i < 9; i++) pb.add(new THREE.TorusGeometry(0.104, 0.024, 6, 12), brass, at(s * 1.88, 5.88 + i * 0.15, 0, 0, i % 2 ? 1.27 : 0));
    for (const y of [5.83, 6.74, 6.92]) box(iron, s * 1.88, y, 0, 0.22, 0.12, 0.24);
    for (let i = -2; i <= 2; i++) box(bronze, 0, 4.76 + i * 0.26, s * 0.256, 5.27, 0.021, 0.033);
    for (const x of [-2.66, -1.78, 0.63, 1.46, 2.66]) box(bronze, x, 4.76, s * 0.267, 0.038, 1.603, 0.036);
    for (const x of [-1.62, 0, 1.62]) {
      box(m.steelDark, x, 5.68, s * 0.285, 1.04, 0.17, 0.28, 0.035);
      box(amber, x, 5.625, s * 0.421, 0.86, 0.043, 0.04);
      box(tube, x, 5.58, s * 0.345, 0.87, 0.028, 0.085);
    }
  }
});

export const arcade = prop('ep02_terminal_arcade', (pb, m) => {
  const { box, brass, enamel, ivory, cage } = fittings(pb, m);
  // Centred on the aisle. The west wall and clockwork ventilators frame the nameplate.
  for (const side of [-1, 1]) {
    const z = side * 5.88;
    box(ivory, -11.64, 3.91, z, 0.23, 7.82, 1.94);
    pb.add(new THREE.CylinderGeometry(0.69, 0.69, 0.13, 24), brass, at(-11.51, 5.14, z, 0, 0, Math.PI / 2));
    pb.add(new THREE.CylinderGeometry(0.61, 0.61, 0.13, 24), m.black, at(-11.47, 5.14, z, 0, 0, Math.PI / 2));
    for (let i = -4; i <= 4; i++) {
      box(m.steelBrushed, -11.39, 5.14 + i * 0.12, z, 0.045, 0.04, 2 * Math.sqrt(0.36 - (i * 0.12) ** 2));
    }
    for (const x of [-7.5, -2.5, 2.5, 7.5]) {
      pb.add(slab(0.28, 2.16, 0.28), m.steelDark, at(x, 6.28, side * 3.53, -side * 0.77));
      pb.add(slab(0.31, 2.17, 0.055), brass, at(x, 6.22, side * 3.48, -side * 0.77));
    }
    box(m.steelDark, 0, 6.96, side * 4.8, 23.5, 0.41, 0.52);
    box(brass, 0, 6.74, side * 4.8, 23.5, 0.05, 0.62);
    box(m.grating, 0, 0.005, side * 3.43, 23.32, 0.009, 0.18);
    box(brass, 0, 0.006, side * 3.29, 23.32, 0.01, 0.033);
    // Pilots along the north and south side bays.
    for (const x of [-8, -3, 5.9, 10]) {
      box(enamel, x, 2.12, side * 9.64, 0.5, 4.24, 0.16);
      cage(x, 2.52, side * 9.36, side < 0 ? Math.PI : 0);
    }
  }
  box(enamel, -11.655, 3.85, 0, 0.25, 7.7, 9.79);
  for (const y of [0.2, 2.95, 3.47, 6.3, 7.1]) box(brass, -11.51, y, 0, 0.1, 0.09, 9.76);
  for (const z of [-3, 0, 3]) {
    box(m.steelDark, -11.49, 1.48, z, 0.17, 2.91, 2.45, 0.07);
    for (const side of [-1, 1]) {
      const centre = z + side * 0.55;
      box(m.hullPlate, -11.405, 1.37, centre, 0.08, 2.65, 1.085);
      pb.add(new THREE.CylinderGeometry(0.249, 0.249, 0.075, 24), brass, at(-11.355, 1.8, centre, 0, 0, Math.PI / 2));
      pb.add(new THREE.CylinderGeometry(0.21, 0.21, 0.045, 24), m.black, at(-11.331, 1.8, centre, 0, 0, Math.PI / 2));
    }
    pb.solid(-11.75, 0, z - 1.225, -11.36, 2.94, z + 1.225);
  }
});
