import * as THREE from 'three';
import { at, cylinderBetween, type MergeBuilder, pipe, rounded } from './geom.ts';
import { cushion, wovenSeat } from './upholstery.ts';

type Parts = Pick<MergeBuilder, 'add'>;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

/** Five-star base with a telescoping lift, tilt plate, paddle and rubber castors. */
export function swivelBase(parts: Parts, metal: THREE.Material, dark: THREE.Material, underside: number,
  radius: number, frame = new THREE.Matrix4()): void {
  const place = (local: THREE.Matrix4) => frame.clone().multiply(local);
  parts.add(new THREE.CylinderGeometry(0.038, 0.044, 0.183, 12), dark, place(at(0, 0.189, 0)));
  parts.add(new THREE.CylinderGeometry(0.024, 0.024, underside - 0.27, 12), metal, place(at(0, (underside + 0.27) / 2, 0)));
  parts.add(new THREE.CylinderGeometry(0.051, 0.058, 0.05, 12), metal, place(at(0, 0.132, 0)));
  parts.add(rounded(0.185, 0.05, 0.222, 0.016, 1), dark, place(at(0, underside - 0.016, 0)));
  parts.add(cylinderBetween(V(0.06, underside - 0.018, 0), V(0.19, underside - 0.057, -0.037), 0.007, 6), metal, frame);
  parts.add(rounded(0.071, 0.017, 0.043, 0.008, 1), dark, place(at(0.2, underside - 0.059, -0.04)));
  for (let i = 0; i < 5; i++) {
    const spoke = place(at(0, 0, 0, 0, PI * (2 * i + 1) / 5));
    const fork = spoke.clone().multiply(at(0, 0, radius, 0, 0.48 * Math.sin(i * 7 + 1)));
    parts.add(cylinderBetween(V(0, 0.139, 0), V(0, 0.083, radius), 0.019, 8), metal, spoke);
    parts.add(new THREE.CylinderGeometry(0.021, 0.021, 0.045, 8), metal, fork.clone().multiply(at(0, 0.07, 0)));
    parts.add(new THREE.CylinderGeometry(0.035, 0.035, 0.044, 10), dark, fork.clone().multiply(at(0, 0.035, 0, 0, 0, PI / 2)));
    parts.add(new THREE.CylinderGeometry(0.015, 0.015, 0.047, 8), metal, fork.clone().multiply(at(0, 0.035, 0, 0, 0, PI / 2)));
  }
}

const charcoal = wovenSeat(0x343736);

/** The same shell for static and pushable chairs. Conference seats have lower cushions and arm loops. */
export function swivelChair(parts: Parts, metal: THREE.Material, frame: THREE.Matrix4, conferenceFabric?: THREE.Material) {
  const fabric = conferenceFabric ?? charcoal;
  const seat = conferenceFabric ? 0.49 : 0.54;
  const backY = conferenceFabric ? 0.78 : 0.82;
  const place = (local: THREE.Matrix4) => frame.clone().multiply(local);
  swivelBase(parts, metal, fabric, seat - 0.08, 0.247, frame);
  cushion(parts, fabric, fabric, place(at(0, seat - 0.04, 0)), 0.48, 0.08, 0.46, 'seat');
  cushion(parts, fabric, fabric, place(at(0, backY, 0.22, 0.12)), 0.46, conferenceFabric ? 0.52 : 0.5, 0.06, 'panel');
  for (const s of [-1, 1]) {
    const x = 0.122 * s;
    parts.add(pipe([V(0.059 * s, seat - 0.09, 0.056), V(x, seat - 0.091, 0.18),
      V(x, seat - 0.053, 0.221), V(x, backY - 0.08, 0.244), V(x, backY, 0.253)], 0.012, 1, 8), metal, frame);
    parts.add(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 10), metal, place(at(x, backY, 0.254, PI / 2 + 0.12)));
    if (conferenceFabric) {
      const side = s * 0.244;
      parts.add(pipe([V(x, 0.41, -0.077), V(side, 0.417, -0.077), V(side, 0.597, -0.077),
        V(side, 0.612, 0.12), V(side, 0.444, 0.132), V(x, 0.41, 0.132)], 0.012, 1, 8), metal, frame);
      parts.add(rounded(0.047, 0.03, 0.334, 0.013, 1), fabric, place(at(side, 0.63, 0.03)));
    }
  }
}
