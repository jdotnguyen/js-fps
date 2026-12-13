import * as THREE from 'three';
import type { Materials } from '../../../../render/materials.ts';
import { at, cylinderBetween, pipe } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';
import { amber, bronze as brass, half as HALF, safety } from './fittings.ts';

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const up = V(0, 1, 0);

export function benchTools(pb: PieceBuilder, m: Materials) {
  const { steelBrushed: steel, steelDark: dark, black, cable } = m;
  const s = {
    put: pb.add.bind(pb),
    rod(mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, radius: number, segments = 8) {
      pb.add(cylinderBetween(a, b, radius, segments), mat);
    },
    aim(geo: THREE.BufferGeometry, mat: THREE.Material, axis: THREE.Vector3, centre: THREE.Vector3) {
      const turn = new THREE.Quaternion().setFromUnitVectors(up, axis);
      pb.add(geo, mat, new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(centre));
    },
    post(mat: THREE.Material, r: number, x: number, z: number, start: number, end: number, count: number, top = r) {
      pb.add(new THREE.CylinderGeometry(top, r, end - start, count), mat, at(x, (start + end) / 2, z));
    },
  };
  // Soldering iron resting in its coil stand, sponge in the base.
  const t1 = V(0.6, 0.95, -0.2), t2 = V(0.6, 1.1, -0.36), dirI = t2.clone().sub(t1).normalize();
  s.post(dark, 0.055, 0.6, -0.24, 0.904, 0.931, 18, 0.05);
  s.put(new THREE.BoxGeometry(0.05, 0.008, 0.035), safety, at(0.6, 0.933, -0.265));
  s.aim(new THREE.CylinderGeometry(0.016, 0.012, 0.07, 10, 1, true), steel, dirI, t1.clone().addScaledVector(dirI, 0.02));
  s.rod(steel, V(0.6, 0.931, -0.24), t1.clone().addScaledVector(dirI, -0.012), 0.004);
  s.rod(steel, t1.clone().addScaledVector(dirI, -0.03), t1.clone().addScaledVector(dirI, 0.1), 0.005);
  s.aim(new THREE.CylinderGeometry(0.011, 0.013, 0.12, 12), black, dirI, t1.clone().addScaledVector(dirI, 0.16));
  s.aim(new THREE.ConeGeometry(0.005, 0.025, 8), steel, dirI.clone().negate(), t1.clone().addScaledVector(dirI, -0.0425));
  s.put(pipe([t2.clone().addScaledVector(dirI, 0.01), V(0.66, 1.0, -0.372), V(0.8, 0.935, -0.366), V(1.0, 0.928, -0.36), V(1.066, 0.912, -0.355), V(1.07, 0.85, -0.357)], 0.0035, 10, 6), cable);

  // Anglepoise lamp: weighted base, twin-rod arms with balance springs, brass shade over the relay, glowing bulb.
  const S0 = V(0.95, 1.025, -0.22), E = V(0.78, 1.86, -0.25), H = V(0.211, 1.631, -0.284), target = V(-0.18, 0.96, -0.192);
  s.post(dark, 0.095, 0.95, -0.22, 0.904, 0.947, 24, 0.085);
  s.post(brass, 0.06, 0.95, -0.22, 0.946, 0.976, 20, 0.04);
  s.post(brass, 0.013, 0.95, -0.22, 0.975, 1.012, 10);
  s.post(black, 0.011, 1.02, -0.2, 0.946, 0.958, 10);
  const lower = E.clone().sub(S0), upper = H.clone().sub(E);
  const p = V(-lower.z, 0, lower.x).normalize();
  const q = V(-upper.z, 0, upper.x).normalize();
  for (const k of [-1, 1]) {
    s.rod(brass, S0.clone().addScaledVector(p, k * 0.016), E.clone().addScaledVector(p, k * 0.016), 0.0055);
    s.rod(brass, E.clone().addScaledVector(q, k * 0.014), H.clone().addScaledVector(q, k * 0.014), 0.005);
  }
  s.aim(new THREE.CylinderGeometry(0.019, 0.019, 0.056, 14), brass, p, S0);
  s.aim(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 14), brass, p, E);
  s.aim(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 12), black, p, E.clone().addScaledVector(p, 0.034));
  s.aim(new THREE.CylinderGeometry(0.016, 0.016, 0.044, 12), brass, q, H);
  const spring = (a: THREE.Vector3, b: THREE.Vector3, side: THREE.Vector3, r: number, turns: number): void => {
    const axis = b.clone().sub(a), u = side.clone().normalize(), w = axis.clone().normalize().cross(u).normalize();
    const pts: THREE.Vector3[] = [], n = turns * 7;
    for (let i = 0; i <= n; i++) {
      const t = i / n, ang = t * turns * TAU;
      pts.push(a.clone().addScaledVector(axis, t).addScaledVector(u, Math.cos(ang) * r).addScaledVector(w, Math.sin(ang) * r));
    }
    s.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.0014, 4, false), steel);
  };
  const nLow = lower.clone().normalize().cross(p).normalize();
  const nUp = upper.clone().normalize().cross(q).normalize();
  const springLow: [THREE.Vector3, THREE.Vector3] = [S0.clone().addScaledVector(lower, 0.1), S0.clone().addScaledVector(lower, 0.55)];
  const springUp: [THREE.Vector3, THREE.Vector3] = [E.clone().addScaledVector(upper, 0.1), E.clone().addScaledVector(upper, 0.36)];
  for (const [ends, nrm, side, r, turns, off] of [[springLow, nLow, p, 0.0075, 14, 0.03], [springUp, nUp, q, 0.0065, 10, 0.026]] as const) {
    const a = ends[0].clone().addScaledVector(nrm, off), b = ends[1].clone().addScaledVector(nrm, off);
    spring(a, b, side, r, turns);
    s.rod(steel, ends[0], a, 0.0015, 5);
    s.rod(steel, ends[1], b, 0.0015, 5);
  }
  const d = target.clone().sub(H).normalize(), back = d.clone().negate();
  s.aim(new THREE.CylinderGeometry(0.035, 0.131, 0.12, 24, 1, true), brass, back, H.clone().addScaledVector(d, 0.09));
  s.aim(new THREE.SphereGeometry(0.035, 16, 6, 0, TAU, 0, HALF), brass, back, H.clone().addScaledVector(d, 0.03));
  s.aim(new THREE.TorusGeometry(0.131, 0.006, 6, 28).rotateX(HALF), brass, back, H.clone().addScaledVector(d, 0.15));
  s.aim(new THREE.CircleGeometry(0.129, 24).rotateX(-HALF), amber, d, H.clone().addScaledVector(d, 0.149));
  s.aim(new THREE.CylinderGeometry(0.017, 0.017, 0.035, 12), steel, back, H.clone().addScaledVector(d, 0.055));
  s.put(new THREE.SphereGeometry(0.03, 14, 10), amber, new THREE.Matrix4().makeTranslation(H.clone().addScaledVector(d, 0.13)));

  // Lead the lamp flex over the near lip through a rubber grommet.
  s.put(new THREE.TorusGeometry(0.011, 0.0028, 5, 14).rotateX(HALF), black, at(1.068, 0.907, -0.355));
  s.put(new THREE.CircleGeometry(0.009, 12).rotateX(-HALF), black, at(1.068, 0.9095, -0.355));
  s.put(pipe([V(0.97, 0.935, -0.29), V(1.01, 0.926, -0.335), V(1.06, 0.924, -0.353), V(1.07, 0.88, -0.356), V(1.08, 0.6, -0.358),
    V(1.12, 0.12, -0.36), V(1.16, 0.012, -0.362), V(1.29, 0.008, -0.366)], 0.0045, 10, 6), cable);
}
