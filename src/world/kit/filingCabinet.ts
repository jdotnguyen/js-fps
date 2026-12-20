import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { archivePrint, indexCard } from './archivePrint.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { patina } from './wornFinish.ts';

const PI = Math.PI;
function paint(color: number, roughness: number, metalness: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
}
const enamel = paint(0x466965, 0.54, 0.26);
const stamping = paint(0x537570, 0.51, 0.21);
const seam = paint(0x152928, 0.69, 0.28);
const nickel = paint(0xd0cec1, 0.32, 0.64);
const brass = paint(0xc5a46b, 0.38, 0.65);
const oxide = paint(0x755239, 0.8, 0.08);

function disc(b: PieceBuilder, material: THREE.Material, r: number, x: number, y: number, z: number) {
  b.add(new THREE.CylinderGeometry(r, r, 0.003, r < 0.006 ? 8 : 20), material, at(x, y, z, PI / 2));
}

/** Small breaks in the enamel, concentrated on folded steel near the latch and corner. */
function scuffs(b: PieceBuilder, rng: Rng, x: number, y: number, z: number) {
  for (const material of [oxide, nickel]) {
    const points: number[] = [];
    for (let i = 0; i < 13; i++) {
      const u = rng.range(-0.035, 0.035), v = rng.range(-0.002, 0.002);
      points.push(u, v, 0, u + rng.range(0.001, 0.005), v + rng.range(0.001, 0.003), 0,
        u + rng.range(0.005, 0.014), v - 0.0006, 0);
    }
    const chips = new THREE.BufferGeometry();
    chips.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    chips.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(points.length / 3 * 2), 2));
    chips.computeVertexNormals();
    b.add(chips, material, at(x, y, z));
  }
}

function drawer(b: PieceBuilder, y: number, card: number, rng: Rng) {
  b.add(rounded(0.445, 0.381, 0.028, 0.007), patina(enamel, 'vinyl'), at(0, y, -0.274));
  b.add(rounded(0.425, 0.358, 0.009, 0.004, 1), patina(stamping, 'vinyl'), at(0, y, -0.289));
  // A replaceable card slides behind the rim of the brass frame.
  b.add(rounded(0.192, 0.059, 0.009, 0.004), patina(brass, 'trim'), at(0, y + 0.085, -0.297));
  b.add(slab(0.157, 0.045, 0.003), seam, at(0, y + 0.085, -0.302));
  b.add(indexCard(0.151, 0.04, card), archivePrint(), at(0, y + 0.085, -0.304, 0, PI));
  for (const s of [-1, 1]) {
    disc(b, nickel, 0.0035, 0.086 * s, y + 0.085, -0.302);
    // Separate saddle feet leave daylight behind the grip.
    b.add(rounded(0.033, 0.05, 0.008, 0.004, 1), nickel, at(s * 0.074, y - 0.046, -0.297));
    b.add(rounded(0.017, 0.021, 0.038, 0.006), nickel, at(s * 0.074, y - 0.046, -0.316));
    for (const dy of [-0.017, 0.017]) disc(b, seam, 0.003, 0.074 * s, y - 0.046 + dy, -0.301);
  }
  b.add(rounded(0.162, 0.022, 0.017, 0.008), patina(nickel, 'trim'), at(0, y - 0.046, -0.337));
  b.add(rounded(0.039, 0.044, 0.008, 0.004, 1), seam, at(-0.135, y - 0.046, -0.295));
  b.add(rounded(0.027, 0.032, 0.015, 0.005, 1), nickel, at(-0.133, y - 0.046, -0.304));
  for (let i = -1; i <= 1; i++) b.add(slab(0.017, 0.0017, 0.002), seam, at(-0.133, y - 0.046 + i * 0.005, -0.312));
  scuffs(b, rng, rng.range(-0.14, 0.14), y - 0.175, -0.294);
  scuffs(b, rng, 0, y - 0.054, -0.294);
}

export const filingCabinet: PieceDef = {
  id: 'archive_cabinet', family: 'prop', footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const shell = patina(enamel, 'vinyl');
    b.add(rounded(0.49, 1.23, 0.611, 0.014), shell, at(0, 0.691, 0.029));
    b.add(rounded(0.454, 1.172, 0.017, 0.008, 1), seam, at(0, 0.679, -0.274));
    b.add(rounded(0.494, 0.031, 0.626, 0.009), shell, at(0, 1.3045, 0.024));
    b.add(rounded(0.47, 0.084, 0.587, 0.009), seam, at(0, 0.042, 0.036));
    b.add(rounded(0.486, 0.036, 0.621, 0.007), shell, at(0, 0.074, 0.025));
    for (const s of [-1, 1]) {
      b.add(rounded(0.018, 1.21, 0.045, 0.006, 1), shell, at(s * 0.235, 0.693, -0.268));
      for (const z of [-0.209, 0.255]) {
        b.add(rounded(0.009, 1.131, 0.024, 0.004, 1), shell, at(s * 0.245, 0.692, z));
      }
    }
    const first = 3 * rng.int(0, 3);
    for (let i = 0; i < 3; i++) drawer(b, 1.067 - i * 0.388, first + i, rng);
    disc(b, seam, 0.019, 0.187, 1.277, -0.279);
    disc(b, nickel, 0.016, 0.187, 1.277, -0.282);
    disc(b, brass, 0.011, 0.187, 1.277, -0.285);
    b.add(slab(0.003, 0.014, 0.002), seam, at(0.187, 1.277, -0.287, 0, 0, 0.34));
    b.add(rounded(0.111, 0.027, 0.004, 0.002, 1), nickel, at(-0.157, 1.276, -0.278));
    b.add(indexCard(0.101, 0.022, 18), archivePrint(), at(-0.157, 1.276, -0.281, 0, PI));
    scuffs(b, rng, -0.187, 0.073, -0.286);
    scuffs(b, rng, 0.153, 1.304, -0.29);
    // Same floor contact and rounded footprint as the catalogue stand-in.
    if (p.solid !== false) b.solid(-0.25, 0, -0.35, 0.25, 1.3, 0.35, 'metal');
    return b.build();
  },
};
