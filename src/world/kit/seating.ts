import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { patina } from './wornFinish.ts';
import { cushion } from './upholstery.ts';

interface SofaFinish {
  leather: THREE.Material;
  timber: THREE.Material;
  seam: THREE.Material;
}

/** One station lounge suite, from the single club chair to the four-place sofa. */
export function loungeSeat(pb: PieceBuilder, w: number, finish: SofaFinish, height = 0.93): void {
  const { leather, timber, seam } = finish;
  const count = Math.max(1, Math.round(w / 0.7));
  const pitch = (w - 0.4) / count;
  const rise = height - 0.46;

  // Recessed timber apron, shadow gap and a padded front rail below the loose cushions.
  pb.add(rounded(w - 0.094, 0.065, 0.756, 0.015, 1), timber, at(0, 0.125, 0));
  pb.add(rounded(w - 0.05, 0.041, 0.792, 0.01, 1), seam, at(0, 0.168, 0));
  pb.add(rounded(w - 0.28, 0.19, 0.797, 0.046), leather, at(0, 0.26, -0.003));
  pb.add(slab(w - 0.37, 0.005, 0.006), seam, at(0, 0.3, -0.401));
  pb.add(rounded(w - 0.1, height - 0.315, 0.131, 0.052), leather, at(0, height / 2 + 0.11, 0.358));
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.1);
    for (const z of [-0.312, 0.312]) {
      const foot = new THREE.CylinderGeometry(0.058, 0.039, 0.11, 8);
      pb.add(foot, timber, at(x - s * 0.04, 0.063, z, -Math.sign(z) * 0.09, 0, s * 0.09));
      pb.add(new THREE.CylinderGeometry(0.041, 0.04, 0.019, 8), seam, at(x - s * 0.035, 0.0095, z * 1.016));
    }
    pb.add(rounded(0.19, 0.431, 0.833, 0.065), leather, at(x, 0.377, 0));
    cushion(pb, leather, seam, at(x, 0.594, 0, 0.054), 0.197, 0.129, 0.839, 'arm');
  }
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + 0.2 + pitch * (i + 0.5);
    cushion(pb, leather, seam, at(x, 0.427, -0.093), pitch - 0.005, 0.166, 0.657, 'seat');
    cushion(pb, leather, seam, at(x, 0.46 + rise / 2, 0.25, 0.165), pitch - 0.004, rise, 0.185, 'back');
    pb.spot('sit_sofa', x, 0, -0.04, 0, 0.51);
  }
  pb.solid(-w / 2, 0, -0.43, w / 2, height, 0.43, 'rubber');
}

/** A stainless bent tube carries the seat and continues around the padded back. */
export function diningChair(pb: PieceBuilder, m: Materials, vinyl: THREE.Material, place: THREE.Matrix4) {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const legs = [];
  for (const s of [-1, 1]) {
    const x = s * 0.191;
    legs.push(cylinderBetween(V(x, 0.02, -0.203), V(x, 0.431, -0.145), 0.014, 7));
    legs.push(cylinderBetween(V(x, 0.02, 0.21), V(x, 0.431, 0.154), 0.014, 7));
    legs.push(cylinderBetween(V(x, 0.421, -0.184), V(x, 0.421, 0.18), 0.014, 7));
  }
  const bend = new THREE.CatmullRomCurve3([
    V(-0.191, 0.42, 0.168), V(-0.221, 0.56, 0.193), V(-0.221, 0.857, 0.24), V(-0.182, 0.91, 0.246),
    V(0.182, 0.91, 0.246), V(0.221, 0.857, 0.24), V(0.221, 0.56, 0.193), V(0.191, 0.42, 0.168),
  ]);
  legs.push(new THREE.TubeGeometry(bend, 20, 0.015, 7));
  for (const tube of legs) pb.add(tube, m.steelBrushed, place);
  const foot = new THREE.CylinderGeometry(0.018, 0.016, 0.033, 7);
  for (const dx of [-0.191, 0.191]) {
    for (const dz of [-0.203, 0.21]) pb.add(foot, m.black, place.clone().multiply(at(dx, 0.017, dz)));
  }
  cushion(pb, vinyl, vinyl, place.clone().multiply(at(0, 0.4565, -0.014)), 0.438, 0.067, 0.413, 'seat');
  cushion(pb, vinyl, vinyl, place.clone().multiply(at(0, 0.755, 0.21, 0.15)), 0.419, 0.284, 0.059, 'panel');
}

const vinyl = new THREE.MeshStandardMaterial({ color: 0x285560, roughness: 0.32, metalness: 0.015 });
const steel = new THREE.MeshStandardMaterial({ color: 0xb3b5ac, roughness: 0.33, metalness: 0.68 });
const walnut = new THREE.MeshStandardMaterial({ color: 0x7c4932, roughness: 0.39, metalness: 0.04 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x13151a, roughness: 0.86 });
const welting = new THREE.MeshStandardMaterial({ color: 0x627774, roughness: 0.48 });
welting.userData.flat = rubber.userData.flat = true;

let chairShadow: THREE.MeshBasicMaterial | undefined;
function chairContact() {
  if (chairShadow) return chairShadow;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + 0.5) / size - 0.5;
    const z = (Math.floor(i / size) + 0.5) / size - 0.5;
    const shade = 0.68 * Math.max(0, 1 - Math.hypot(x, z) / 0.49);
    const foot = Math.hypot(Math.abs(x) - 0.336, Math.abs(z) - 0.216);
    data[i * 4 + 3] = 255 * (shade + (1 - shade) * 0.86 * Math.max(0, 1 - foot / 0.11));
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  chairShadow = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  return chairShadow;
}

/** Freestanding waiting chair. Keep the 54 cm seat and clearance behind the steel frame. */
function waitingSeat() {
  const b = new PieceBuilder();
  b.add(new THREE.PlaneGeometry(1, 1), chairContact(), at(0, 0.004, 0, -Math.PI / 2));
  const fabric = patina(vinyl, 'vinyl');
  const rail = patina(steel, 'trim');
  cushion(b, fabric, welting, at(0, 0.469, -0.022), 0.64, 0.142, 0.537, 'seat');
  cushion(b, fabric, welting, at(0, 0.795, 0.235, 0.12), 0.637, 0.556, 0.147, 'back');
  b.add(rounded(0.629, 0.059, 0.486, 0.029, 1), rail, at(0, 0.388, -0.012));
  for (const s of [-1, 1]) {
    const x = 0.336 * s;
    for (const z of [-0.218, 0.214]) {
      b.add(rounded(0.028, 0.625, 0.03, 0.005, 1), rail, at(x, 0.33, z));
      b.add(slab(0.034, 0.035, 0.035), rubber, at(x, 0.018, z));
    }
    // Capped arm rails and a pair of cranked back supports.
    b.add(rounded(0.037, 0.043, 0.468, 0.017, 1), rail, at(x, 0.639, 0));
    b.add(rounded(0.042, 0.022, 0.37, 0.011, 1), patina(walnut, 'wood'), at(x, 0.662, 0));
    b.add(rounded(0.672, 0.037, 0.022, 0.005, 1), rail, at(0, 0.352, 0.217 * s));
    b.add(rounded(0.026, 0.45, 0.028, 0.009, 1), rail, at(s * 0.215, 0.57, 0.268, 0.24));
    b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 10), rail, at(s * 0.215, 0.79, 0.325, Math.PI / 2));
  }
  b.solid(-0.28, 0, -0.28, 0.28, 1.07, 0.28, 'rubber');
  return b.build();
}

export const waitingChair: PieceDef = { id: 'waiting_chair', family: 'prop', footprint: [0, 0], generate: waitingSeat };
