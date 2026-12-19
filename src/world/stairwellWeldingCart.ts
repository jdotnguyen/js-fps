import * as THREE from 'three';
import { lathe, slab } from './kit/shapes.ts';

/** The welding set stands against the north wall, clear of the lift maintenance panel. */
export const WELDING_CART_BOX = { min: [1.36, 0, -5.93], max: [2.14, 1.60, -5.31] } as const;

interface Finishes {
  steel: THREE.Material;
  dark: THREE.Material;
  ivory: THREE.MeshStandardMaterial;
  teal: THREE.Material;
  own: (mat: THREE.Material) => THREE.Material;
}

/** Weld cart from Eight Decks to Go. Static parts share the lobby's material batches and disposal. */
export function dressWeldingCart(m: Finishes, batches: Map<THREE.Material, THREE.BufferGeometry[]>): void {
  const { min, max } = WELDING_CART_BOX;
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(geo.translate(cx + x, y, cz + z));
  };
  const rod = (mat: THREE.Material, r: number, h: number, x: number, y: number, z: number, axis = 'y', sides = 12) => {
    const g = new THREE.CylinderGeometry(r, r, h, sides);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    add(mat, g, x, y, z);
  };
  const tube = (points: [number, number, number][], r: number) => {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(m.dark, new THREE.TubeGeometry(path, 28, r, 7), 0, 0, 0);
  };
  const red = m.own(new THREE.MeshStandardMaterial({ color: 0xb63723, map: m.ivory.map, roughness: 0.34, metalness: 0.24 }));
  const brass = m.own(new THREE.MeshStandardMaterial({ color: 0xd49954, map: m.ivory.map, roughness: 0.29, metalness: 0.54 }));

  // Axle, rubber tyres with pressed hubs, rolled tray and a bent tube push handle.
  rod(m.steel, 0.024, 0.72, 0, 0.153, -0.12, 'x');
  add(m.dark, slab(0.58, 0.068, 0.415), 0, 0.142, 0.015);
  add(m.steel, slab(0.58, 0.039, 0.028), 0, 0.184, 0.21);
  tube([[-0.22, 0.16, -0.14], [-0.22, 1.24, -0.14], [-0.22, 1.44, -0.21], [-0.18, 1.50, -0.23],
    [0.18, 1.50, -0.23], [0.22, 1.44, -0.21], [0.22, 1.24, -0.14], [0.22, 0.16, -0.14]], 0.021);
  for (const side of [-1, 1]) {
    const wx = 0.33 * side;
    add(m.dark, new THREE.TorusGeometry(0.116, 0.037, 8, 24).rotateY(Math.PI / 2), wx, 0.153, -0.12);
    rod(m.steel, 0.099, 0.048, wx, 0.153, -0.12, 'x', 20);
    rod(m.dark, 0.064, 0.058, wx, 0.153, -0.12, 'x');
    rod(brass, 0.029, 0.077, wx, 0.153, -0.12, 'x', 6);
    rod(m.dark, 0.058, 0.042, 0.21 * side, 0.058, 0.156, 'x');
    add(m.steel, slab(0.068, 0.065, 0.059), 0.21 * side, 0.096, 0.156);

    // Different bottle heights, rolled shoulders and regulator with twin needle gauges.
    const x = side * 0.128, y = side < 0 ? 1.21 : 1.32;
    add(side < 0 ? red : m.teal, lathe([[0.103, 0.18], [0.117, 0.22], [0.117, y - 0.12],
      [0.112, y - 0.087], [0.093, y - 0.057], [0.041, y - 0.026], [0.036, y], [0, y]], 20), x, 0, 0.035);
    for (const h of [0.2, 0.82]) rod(m.dark, 0.122, 0.045, x, h, 0.035, 'y', 20);
    rod(brass, 0.031, 0.096, x, y + 0.03, 0.035, 'y', 6);
    rod(m.dark, 0.04, 0.018, x, y + 0.084, 0.035);
    rod(brass, 0.025, 0.126, x, y + 0.047, 0.113, 'z', 6);
    rod(brass, 0.042, 0.058, x, y + 0.047, 0.18, 'z');
    rod(brass, 0.014, 0.135, x, y + 0.048, 0.175, 'x');
    for (const dx of [-0.051, 0.051]) {
      const gy = y + 0.149;
      rod(brass, 0.012, 0.072, x + dx, gy - 0.076, 0.175);
      rod(m.dark, 0.048, 0.04, x + dx, gy, 0.175, 'z', 16);
      rod(m.ivory, 0.04, 0.012, x + dx, gy, 0.195, 'z', 16);
      add(m.dark, slab(0.004, 0.038, 0.005).rotateZ(dx * 12), x + dx * 0.86, gy + 0.011, 0.205);
    }
    tube([[x, y + 0.04, 0.202], [x, y - 0.04, 0.247], [x, 0.94, 0.2],
      [0.214, 0.79 + side * 0.07, 0.221], [0.28, 0.89, 0.13], [0.287, 1.06, 0]], 0.012);
  }
  add(m.dark, slab(0.474, 0.065, 0.047), 0, 0.82, -0.097);
  rod(m.steel, 0.013, 0.17, 0.282, 1.024, -0.128, 'x');
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.TorusGeometry(0.189, 0.013, 6, 32).scale(1, 1.84, 1).rotateY(Math.PI / 2);
    add(m.dark, loop, 0.267 + i * 0.027, 0.776 - i * 0.009, 0.002);
  }
}
