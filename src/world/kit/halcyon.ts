import * as THREE from 'three';
import { exteriorize } from '../../render/fx/exteriorLight.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { at, pipe, rounded } from './geom.ts';
import { AoMergeBuilder } from './merge.ts';
import { slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const PI = Math.PI;
const steel = (color: number) => new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.48 });
const navy = steel(0x263c49),
  yellow = steel(0xc5872b),
  black = steel(0x16212e);
const amber = fixtureMaterial(0xffbd73, 0.78);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const disc = (r: number, d: number) => new THREE.CylinderGeometry(r, r, d, 32).rotateX(PI / 2);

export const HALCYON_PLATING = 0.05;

export function addPassengerBerth(
  m: Materials,
  root: THREE.Group,
  hull: THREE.Group,
  berthPortX: number,
  radius: number,
  length: number,
  scale: number,
): (clamp: number) => void {
  const b = new AoMergeBuilder();
  const half = length / 2;
  const portX = berthPortX / scale;
  hull.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && o.material.emissive.getHex() === 0) o.material = navy;
  });
  // Both hull variants are framed on their centreline. Their parent supplies
  // the standoff, leaving the bare near flank at z=1.35 in berth space.
  const R = radius + HALCYON_PLATING;
  const plating = m.hullPlate.clone();
  plating.color.setHex(0x638397);
  plating.metalness = 0.38;
  plating.roughness = 0.9;
  const profile: [number, number][] = [
    [R * 0.62, -half + 0.1],
    [R, Math.min(-half + 1.9, portX)],
    [R, half - 1.5],
    [R * 0.94, half - 1.0],
    [R * 0.72, half - 0.4],
    [0.3, half - 0.1],
  ];
  const skin = (lift: number, phi: number, span: number) =>
    new THREE.LatheGeometry(
      profile.map(([r, x]) => new THREE.Vector2(r + lift, x)),
      40,
      phi,
      span,
    ).rotateZ(-PI / 2);
  b.add(skin(0, 0, PI * 2), plating);
  const stripe = yellow.clone();
  stripe.color.setHex(0xd5942d);
  stripe.normalMap = m.steelScratched.normalMap;
  stripe.roughnessMap = m.steelScratched.roughnessMap;
  stripe.metalness = 0.21;
  stripe.roughness = 0.84;
  b.add(skin(0.02, -0.16, 0.32), stripe);
  for (let x = -half + 2.1; x < half - 1.5; x += 1.3) {
    if (Math.abs(x - portX) < 1.02) continue;
    b.add(new THREE.TorusGeometry(R, 0.02, 6, 32), black, at(x, 0, 0, 0, PI / 2));
    const z = Math.sqrt(R * R - 0.16),
      tilt = -Math.asin(0.4 / R);
    const vent = at(x + 0.45, 0.4, z, tilt);
    b.add(rounded(0.54, 0.15, 0.055, 0.018, 1), black, vent);
    for (let i = -3; i <= 3; i++) b.add(slab(0.024, 0.115, 0.028), plating, vent.clone().multiply(at(i * 0.065, 0, 0.034)));
    for (let i = -3; i <= 3; i++)
      b.add(disc(0.016, 0.025), m.steelBrushed, at(x + 0.047, R * Math.sin(i * 0.25), R * Math.cos(i * 0.25), -i * 0.25));
  }
  // Deck rail and raised wheelhouse. The vents and cabin lights face the station.
  const railEnd = half - 1.35;
  for (let x = -1.6; x < railEnd; x += 0.49) b.add(slab(0.023, 0.37, 0.023), black, at(x, R - 0.02, 0.52));
  b.add(slab(railEnd + 1.6, 0.025, 0.025), plating, at((railEnd - 1.6) / 2, R + 0.16, 0.52));
  b.add(rounded(2.7, 0.96, 1.44, 0.22), navy, at(0.25, R + 0.12, 0));
  b.add(rounded(2.48, 0.13, 1.46, 0.06), black, at(0.25, R + 0.6, 0));
  for (let x = -0.73; x < 1.36; x += 0.33) {
    b.add(rounded(0.32, 0.236, 0.064, 0.028, 1), black, at(x, R + 0.32, 0.72));
    b.add(rounded(0.255, 0.174, 0.038, 0.019, 1), amber, at(x, R + 0.32, 0.75));
  }
  for (let s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.17, 0.22, 0.53, 24), black, at(half - 1.19, 0.15, s * 0.94, 0, 0, -PI / 2));
    b.add(new THREE.TorusGeometry(0.165, 0.024, 8, 24), plating, at(half - 0.92, 0.15, s * 0.94, 0, PI / 2));
  }
  hull.add(b.build('halcyon-plating', null));
  // The lock is human sized. Its socket clears the stripe regardless of hull scale.
  const socket = new AoMergeBuilder();
  const rim = (HALCYON_PLATING + 0.02) * scale;
  socket.add(disc(0.96, 0.18), yellow, at(0, 0, radius * scale + rim));
  socket.add(disc(0.87, 0.84), black, at(0, 0, radius * scale + rim - 0.43));
  const port = socket.build('passenger-port', null);
  port.scale.setScalar(1 / scale);
  port.position.x = portX;
  hull.add(port);
  // Guide struts extend from the outside edge of the lock alongside the
  // central passage. They are visible from the booth past the outer wall.
  const c = new AoMergeBuilder();
  const wallZ = 3,
    lengthZ = wallZ - (1.35 + rim + 0.09);
  c.add(disc(0.85, lengthZ), black, at(0, 0, lengthZ / 2));
  for (let i = 0; i < 9; i++) c.add(disc(0.93, 0.086), i < 2 ? yellow : m.steelBrushed, at(0, 0, 0.043 + (i * (lengthZ - 0.086)) / 8));
  for (const s of [-1, 1]) {
    c.add(rounded(1.22, 0.18, 0.18, 0.035, 1), yellow, at(1.35, s * 0.48, 0.1));
    c.add(disc(0.11, lengthZ), m.steelBrushed, at(1.84, s * 0.48, lengthZ / 2));
    c.add(disc(0.17, 0.55), yellow, at(1.84, s * 0.48, lengthZ - 0.275));
  }
  const sleeve = c.build('passenger-collar', null);
  sleeve.position.x = berthPortX;
  exteriorize(sleeve);
  root.add(sleeve);
  return (clamp) => {
    const reach = THREE.MathUtils.lerp(0.24, lengthZ, THREE.MathUtils.smoothstep(clamp, 0.25, 1));
    sleeve.scale.z = reach / lengthZ;
    sleeve.position.z = wallZ - reach;
  };
}

export function addArrivalPassage(pb: PieceBuilder, m: Materials): void {
  const y = 1.42;
  for (const [r, d, z, mat] of [
    [1.3, 0.1, -1.69, m.steelDark],
    [1.19, 0.12, -1.6, m.steelBrushed],
    [1.02, 0.08, -1.5, navy],
    [0.35, 0.04, -1.44, m.steelBrushed],
    [0.3, 0.03, -1.405, m.black],
  ] as const)
    pb.add(disc(r, d), mat, at(0, y, z));
  pb.add(new THREE.TorusGeometry(0.98, 0.025, 8, 40), black, at(0, y, -1.45));
  for (let i = 0; i < 24; i++) {
    const a = (PI * i) / 12,
      x = Math.cos(a),
      h = Math.sin(a);
    pb.add(disc(0.035, 0.06), m.steelDark, at(x * 1.12, y + h * 1.12, -1.525));
    if (i % 3 === 0) pb.add(rounded(0.28, 0.12, 0.09, 0.02, 1), yellow, at(x * 0.98, y + h * 0.98, -1.41, 0, 0, a));
  }
  for (const z of [-1.2, -0.35, 0.5, 1.4]) {
    pb.add(
      pipe([v(-1.61, 0.03, z), v(-1.61, 2.43, z), v(-1.26, 2.9, z), v(1.26, 2.9, z), v(1.61, 2.43, z), v(1.61, 0.03, z)], 0.103),
      m.steelBrushed,
    );
    pb.add(rounded(1.52, 0.16, 0.36, 0.04), m.steelDark, at(0, 2.86, z));
    pb.add(slab(1.32, 0.045, 0.25), amber, at(0, 2.765, z));
    for (const s of [-1, 1]) {
      pb.add(rounded(0.109, 0.55, 0.16, 0.028), yellow, at(s * 1.52, 1.9, z));
      pb.add(rounded(0.03, 0.41, 0.09, 0.01), amber, at(s * 1.455, 1.9, z));
    }
  }
  for (const s of [-1, 1]) pb.add(pipe([v(1.68 * s, 1, -1.22), v(1.38 * s, 1, -1.08), v(1.38 * s, 1, 1.34), v(1.68 * s, 1, 1.5)], 0.04), yellow);
}
