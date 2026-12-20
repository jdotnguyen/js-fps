import * as THREE from 'three';
import { brassTrim, doorFinishes, doorPlate, fixing, nickel } from './doorHardware.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { gasket } from './wallDisplay.ts';

/** A non-travelling lift entrance. The scene supplies the nameplate, power state and interactions. */
export function liftEntrance(b: PieceBuilder) {
  doorFinishes();
  const front = (x: number, y: number, z: number) => at(x, y, -z, 0, Math.PI);
  b.add(rounded(1.02, 2.36, 0.08, 0.012, 1), gasket, front(0, 1.18, 0.04));
  for (const s of [-1, 1]) {
    const x = s * 0.224;
    b.add(rounded(0.441, 2.18, 0.05, 0.008, 1), nickel, front(x, 1.1, 0.085));
    b.add(doorPlate(0.355, 1.893, 0.008, 0.039), brassTrim, front(x, 1.137, 0.111));
    b.add(doorPlate(0.334, 1.87, 0.008, 0.036), gasket, front(x, 1.137, 0.117));
    b.add(doorPlate(0.315, 1.851, 0.008, 0.033), nickel, front(x, 1.137, 0.122));
    b.add(doorPlate(0.408, 0.103, 0.015, 0.009), brassTrim, front(x, 0.103, 0.113));
    b.add(slab(0.016, 2.132, 0.008), brassTrim, front(s * 0.019, 1.111, 0.112));
    // Stepped inlay across the two leaves, with the break at the centre seam.
    for (const [i, length] of [0.4, 0.31, 0.22].entries()) {
      b.add(slab(length, 0.009, 0.006), brassTrim, front(s * (0.015 + length / 2), 1.31 - i * 0.035, 0.129));
    }
    const post = s * 0.56;
    b.add(rounded(0.105, 2.37, 0.14, 0.012, 1), brassTrim, front(post, 1.185, 0.07));
    b.add(rounded(0.064, 2.08, 0.016, 0.006, 1), gasket, front(post, 1.204, 0.139));
    for (const dx of [-0.017, 0, 0.017]) b.add(slab(0.008, 2.06, 0.009), brassTrim, front(post + dx, 1.204, 0.148));
    for (const y of [0.12, 2.264]) {
      b.add(doorPlate(0.116, 0.07, 0.016, 0.012), brassTrim, front(post, y, 0.145));
      fixing(b, front(post, y, 0.154), brassTrim, gasket);
    }
    b.add(slab(0.043, 2.18, 0.051), gasket, front(s * 0.469, 1.1, 0.081));
  }
  b.add(rounded(1.22, 0.14, 0.16, 0.015, 1), brassTrim, front(0, 2.42, 0.08));
  b.add(doorPlate(1.14, 0.087, 0.009, 0.019), gasket, front(0, 2.42, 0.161));
  for (const y of [2.409, 2.431]) b.add(slab(1.067, 0.007, 0.008), brassTrim, front(0, y, 0.167));
  b.add(slab(1.04, 0.023, 0.159), nickel, front(0, 0.012, 0.082));
  for (const z of [0.121, 0.142]) b.add(slab(1.029, 0.004, 0.008), gasket, front(0, 0.024, z));
}

export function liftCallPlate(b: PieceBuilder, x: number, y: number) {
  doorFinishes();
  const face = (dx: number, dy: number, depth: number) => at(x + dx, y + dy, -depth, 0, Math.PI);
  b.add(doorPlate(0.137, 0.271, 0.03, 0.019), gasket, face(0, 0, 0.017));
  b.add(doorPlate(0.124, 0.258, 0.012, 0.017), brassTrim, face(0, 0, 0.036));
  b.add(doorPlate(0.099, 0.209, 0.006, 0.018, 0.002), gasket, face(0, 0, 0.043));
  for (const s of [-1, 1]) {
    fixing(b, face(0, s * 0.115, 0.043), nickel, gasket, 0.006);
    b.add(slab(0.035, 0.006, 0.005), brassTrim, at(x + s * 0.014, y + 0.071, -0.049, 0, 0, -s * 0.61));
  }
  b.add(new THREE.TorusGeometry(0.035, 0.006, 8, 32), brassTrim, face(0, 0, 0.05));
  b.add(new THREE.CylinderGeometry(0.025, 0.027, 0.014, 24), nickel, at(x, y, -0.051, -Math.PI / 2));
  b.add(new THREE.CircleGeometry(0.019, 24), brassTrim, face(0, 0, 0.059));
  b.add(new THREE.RingGeometry(0.011, 0.016, 20), brassTrim, face(0, -0.07, 0.047));
  b.add(slab(0.003, 0.015, 0.004), nickel, face(0, -0.07, 0.047));
}

export const liftEntranceProp: PieceDef = {
  id: 'lift_entrance', family: 'prop', footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    liftEntrance(b);
    liftCallPlate(b, -0.78, 1.2);
    return b.build();
  },
};
