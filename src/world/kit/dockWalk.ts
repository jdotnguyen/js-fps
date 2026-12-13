import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { doorSignLayout, doorSignMaterial } from './signage.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

/** From the arrivals threshold, follow the continuous deck stripe around the elbow. */
export const dockWalk: PieceDef = {
  id: 'dock_walk', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    const paint = new THREE.MeshStandardMaterial({ color: 0xeaa940, roughness: 0.7 });
    const teak = new THREE.MeshStandardMaterial({ color: 0x834628, roughness: 0.38 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xbd9051, metalness: 0.65, roughness: 0.39 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x865520, emissive: 0xffb255, emissiveIntensity: 1.3 });
    const green = new THREE.MeshStandardMaterial({ color: 0x235643, roughness: 0.42, metalness: 0.16 });
    const enamel = new THREE.MeshStandardMaterial({ color: 0xd7c1a1, roughness: 0.55 });
    // The service mains run across the dock ceiling grid, behind the hanging sign.
    for (const side of [-1, 1]) {
      for (const n of [0, 1, 2]) {
        const z = side * (0.95 + n * 0.143);
        pb.add(new THREE.CylinderGeometry(0.061, 0.061, 11.72, 12), n === 1 ? brass : enamel, at(5.86, 2.97, z, 0, 0, Math.PI / 2));
        for (const x of [1, 3, 5, 7, 9, 11]) {
          pb.add(new THREE.CylinderGeometry(0.073, 0.073, 0.062, 12), m.steelDark, at(x, 2.97, z, 0, 0, Math.PI / 2));
        }
      }
    }
    for (const x of [0.09, 4, 7.92, 11.61]) {
      pb.add(rounded(0.148, 0.14, 3.46, 0.03), enamel, at(x, 2.821, 0));
      for (const side of [-1, 1]) {
        pb.add(rounded(0.14, 0.145, 0.54, 0.025), enamel, at(x, 2.66, side * 1.53, side * Math.PI / 4));
        pb.add(rounded(0.14, 0.72, 0.1, 0.022), enamel, at(x, 2.825, side * 1.71));
      }
    }
    for (let i = 0; i < 4; i++) {
      pb.add(slab(1.99, 0.43, 0.035), green, at(i * 2 + 1, 0.76, 1.729));
      pb.add(slab(1.99, 0.024, 0.054), brass, at(i * 2 + 1, 0.946, 1.718));
    }
    pb.add(slab(9, 0.003, 0.12), paint, at(4.5, 0.002, 0));
    pb.add(new THREE.RingGeometry(0.94, 1.06, 24, 1, 0, Math.PI / 2), paint, at(9, 0.0035, 1, -Math.PI / 2));
    pb.add(slab(0.12, 0.003, 8.75), paint, at(10, 0.002, 5.375));
    pb.add(rounded(7.48, 0.086, 0.095, 0.035), teak, at(4, 1.02, 1.593));
    for (let i = 0; i < 8; i++) {
      pb.add(slab(0.052, 0.065, 0.16), brass, at(i + 0.5, 0.99, 1.676));
      pb.add(slab(0.085, 0.17, 0.045), m.steelDark, at(i + 0.5, 0.99, 1.734));
    }
    for (const x of [1.2, 3.65, 5.9, 7.6]) {
      pb.add(rounded(0.29, 0.49, 0.072, 0.032), m.steelDark, at(x, 2.07, 1.723));
      pb.add(new THREE.CylinderGeometry(0.09, 0.09, 0.31, 16), glass, at(x, 2.07, 1.615));
      for (const s of [-1, 1]) {
        pb.add(new THREE.CylinderGeometry(0.115, 0.115, 0.055, 16), brass, at(x, 2.07 + s * 0.179, 1.615));
      }
      for (let i = -2; i <= 2; i++) {
        const angle = i * Math.PI / 4;
        pb.add(slab(0.012, 0.32, 0.012), m.steelDark, at(x + Math.sin(angle) * 0.105, 2.07, 1.615 - Math.cos(angle) * 0.105));
      }
      pb.add(new THREE.TorusGeometry(0.105, 0.009, 5, 16), brass, at(x, 2.07, 1.615, Math.PI / 2));
    }
    const title = 'COMMONS';
    const label = doorSignLayout(title, '', 2.12, 0.4);
    const signX = 7.59;
    for (const z of [-0.82, 0.82]) pb.add(slab(0.045, 0.38, 0.045), brass, at(signX, 3.01, z));
    pb.add(rounded(0.1, 0.48, label.width + 0.52, 0.03), m.steelDark, at(signX, 2.72, 0));
    const arrow = label.width / 2;
    pb.add(slab(0.012, 0.045, 0.3), glass, at(signX - 0.054, 2.72, arrow));
    for (const side of [-1, 1]) {
      pb.add(slab(0.012, 0.045, 0.17), glass, at(signX - 0.054, 2.72 + side * 0.05, arrow + 0.1, side * Math.PI / 4));
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(label.width, 0.4), doorSignMaterial(title, '', 'light', label, 0.4));
    sign.position.set(signX - 0.052, 2.72, -0.22);
    sign.rotation.y = -Math.PI / 2;
    pb.dynamic(sign);
    return pb.build();
  },
};
