import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { bronze, half, ivory, jewel, olive, safety } from './fittings.ts';

const V = THREE.Vector3;

// A sealed inner hatch against the end wall, beyond both Heins marks.
// Local +X is the left return when seen through the outer pressure door.
export const perimeter = piece('rail_inner_hatch', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const paint = m.servicePaint.clone();
  paint.color.setHex(0x777b4e);
  function press(w: number, h: number, depth: number, z: number, mat: THREE.Material) {
    const shape = new THREE.Shape();
    shape.moveTo(-w, 0.012);
    shape.lineTo(w, 0.012);
    shape.lineTo(w, h - 0.17);
    shape.lineTo(w - 0.17, h);
    shape.lineTo(-w + 0.17, h);
    shape.lineTo(-w, h - 0.17);
    shape.closePath();
    pb.add(new THREE.ExtrudeGeometry(shape, { depth, bevelSegments: 2, bevelSize: 0.012, bevelThickness: 0.012 }), mat, at(0, 0, z));
  }
  press(0.785, 2.32, 0.123, -0.13, m.steelScratched);
  press(0.65, 2.19, 0.042, -0.174, m.rubber);
  press(0.62, 2.16, 0.028, -0.202, paint);
  box(safety, 1.24, 0.09, 0.12, 0, 0.052, -0.23);
  for (const s of [-1, 1]) {
    for (const y of [0.15, 0.55, 0.95, 1.35, 1.75, 2.1]) {
      pb.add(new THREE.CylinderGeometry(0.036, 0.036, 0.055, 6), m.steel, at(s * 0.728, y, -0.156, half));
    }
    for (const x of [0.18, 0.51]) bolt(s * x, 2.26, -0.147);
    const y = 1.09 + s * 0.64;
    box(m.steelDark, 0.25, 0.16, 0.056, -0.59, y, -0.23);
    rod(-0.65, y - 0.11, -0.263, -0.65, y + 0.11, -0.263, 0.044, bronze);
    for (const dy of [-0.05, 0.05]) bolt(-0.5, y + dy, -0.263);
  }
  pb.add(rounded(0.59, 0.36, 0.071, 0.031, 1), m.steelBrushed, at(0, 1.66, -0.225));
  pb.add(rounded(0.48, 0.25, 0.035, 0.016, 1), m.black, at(0, 1.66, -0.254));
  for (const s of [-1, 1]) {
    for (const x of [-0.26, 0, 0.26]) bolt(x, 1.66 + s * 0.15, -0.265);
    for (let i = -7; i <= 7; i++) {
      const x = i * 0.045;
      const a = Math.max(-0.12, -0.23 - x), b = Math.min(0.12, 0.23 - x);
      rod(x + a, 1.66 + s * a, -0.276, x + b, 1.66 + s * b, -0.276, 0.003, m.steel);
    }
  }
  rod(0, 1.04, -0.19, 0, 1.04, -0.392, 0.069, m.steelDark);
  pb.add(new THREE.TorusGeometry(0.245, 0.024, 8, 36), bronze, at(0, 1.04, -0.35));
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    rod(0, 1.04, -0.37, 0.24 * Math.sin(a), 1.04 + 0.24 * Math.cos(a), -0.35, 0.016, bronze);
  }
  pb.add(new THREE.CylinderGeometry(0.045, 0.05, 0.04, 6), bronze, at(0, 1.04, -0.405, half));

  // Bakelite relays and analog meter. Copper bends back up to the pipe rack.
  pb.add(rounded(0.61, 0.93, 0.18, 0.03, 1), olive, at(1.22, 1.49, -0.1));
  for (const s of [-1, 1]) {
    const x = 1.22 + 0.065 * s;
    pb.add(pipe([new V(x, 1.91, -0.09), new V(x, 2.72, -0.09), new V(x - 0.08, 2.83, -0.09),
      new V(x - 0.39, 2.93, -0.09), new V(x - 0.47, 3.39, -0.09)], 0.036), bronze);
    rod(x, 1.95, -0.09, x, 2.044, -0.09, 0.048, m.steel);
    rod(-x, 0, -0.082, -x, 3.55, -0.082, 0.027);
    for (const y of [0.25, 0.81, 2.19, 2.89]) rod(-x, y, -0.082, -x, y + 0.04, -0.082, 0.04, m.steelDark);
    for (const y of [1.07, 1.91]) bolt(1.22 + 0.26 * s, y, -0.195);
  }
  rod(1.29, 0, -0.09, 1.29, 1.03, -0.09, 0.033);
  box(m.black, 0.27, 0.18, 0.031, 1.24, 1.78, -0.201);
  box(ivory, 0.222, 0.124, 0.014, 1.24, 1.78, -0.22);
  for (let i = -4; i <= 4; i++) box(m.rubber, 0.006, 0.021, 0.006, 1.24 + i * 0.021, 1.815 - i * i * 0.001, -0.23);
  box(m.black, 0.007, 0.082, 0.009, 1.26, 1.764, -0.235, -0.51);
  pb.add(new THREE.SphereGeometry(0.035, 10, 8), jewel(0xff2508), at(1.044, 1.8, -0.203));
  for (const y of [1.24, 1.505]) for (const x of [1.02, 1.15, 1.28, 1.41]) {
    box(m.rubber, 0.111, 0.223, 0.084, x, y, -0.23);
    box(bronze, 0.035, 0.133, 0.032, x, y, -0.282);
    for (const s of [-1, 1]) bolt(x, y + s * 0.079, -0.279);
  }

  // Hotline and hanging spiral cord.
  pb.add(rounded(0.28, 0.41, 0.148, 0.038), safety, at(-1.436, 1.41, -0.103));
  for (let i = 0; i < 6; i++) box(m.black, 0.078, 0.008, 0.01, -1.375, 1.36 + i * 0.019, -0.18);
  pb.add(rounded(0.068, 0.315, 0.074, 0.032), safety, at(-1.485, 1.41, -0.246));
  for (const y of [1.27, 1.55]) pb.add(rounded(0.099, 0.1, 0.11, 0.032), safety, at(-1.485, y, -0.212));
  const cord = Array.from({ length: 181 }, (_, i) => {
    const a = i * Math.PI / 180;
    return new V(-1.435 - 0.06 * Math.cos(a) + 0.011 * Math.cos(56 * a), 1.25 - 0.36 * Math.sin(a), -0.17 - 0.056 * Math.cos(a) + 0.011 * Math.sin(56 * a));
  });
  pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cord), 180, 5e-3, 5), m.cable);
  pb.solid(-1.6, 0, -0.28, 1.6, 2.32, 0, 'metal');
});
