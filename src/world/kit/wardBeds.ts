import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, numParam, type PieceDef } from './types.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

function paint(color: number, roughness = 0.35) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness });
  mat.userData.flat = true;
  return mat;
}

const enamel = paint(0xece7d5);
const insert = paint(0xb5beb4, 0.5);
const sockets = [paint(0x4c8792), paint(0xe3bb64), paint(0xdcd7b7)];

// Borrow only the fibre relief. The cloth is a thin sheet, visible from either side.
function fabric(m: Materials, color: number) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.95, side: THREE.DoubleSide,
    normalMap: m.carpet.normalMap, normalScale: new THREE.Vector2(0.4, 0.4),
  });
}

const cloth = new WeakMap<Materials, { cotton: THREE.Material; blanket: THREE.Material; curtain: THREE.Material }>();
function fabrics(m: Materials) {
  let set = cloth.get(m);
  if (!set) {
    set = { cotton: fabric(m, 0xfff9ed), blanket: fabric(m, 0x85a5b2), curtain: fabric(m, 0xb2c7c8) };
    cloth.set(m, set);
  }
  return set;
}

function sheet(cols: number, rows: number, point: (u: number, v: number) => THREE.Vector3) {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const p = point(pos.getX(i) + 0.5, 0.5 - pos.getY(i));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// One continuous bent tube at each end. Two straight legs below its quarter-circle bends.
function bedEnd(pb: PieceBuilder, m: Materials, z: number) {
  const top = z < 0 ? 1.01 : 0.91;
  const steel = m.steelBrushed;
  const radius = 0.019;
  pb.add(cylinderBetween(V(-0.34, top, z), V(0.34, top, z), radius), enamel);
  for (const s of [-1, 1]) {
    const x = s * 0.41;
    pb.add(new THREE.TorusGeometry(0.07, radius, 10, 5, PI / 2), enamel, at(s * 0.34, top - 0.07, z, 0, 0, s < 0 ? PI / 2 : 0));
    pb.add(cylinderBetween(V(x, 0.124, z), V(x, top - 0.07, z), radius), enamel);
    pb.add(cylinderBetween(V(s * 0.255, top - 0.135, z), V(s * 0.255, top, z), 0.012), enamel);
    for (const y of [0.53, top - 0.17]) {
      pb.add(slab(0.076, 0.034, 0.051), steel, at(s * 0.38, y, z));
    }
    // Swivel ferrule, offset fork, tyre and hub.
    pb.add(new THREE.CylinderGeometry(0.025, 0.025, 0.057, 10), steel, at(x, 0.128, z));
    const wheelZ = z * 0.965;
    for (const side of [-1, 1]) {
      pb.add(slab(0.009, 0.079, 0.022), steel, at(x + side * 0.023, 0.091, (wheelZ + z) / 2, 0.46 * z));
    }
    pb.add(new THREE.CylinderGeometry(0.056, 0.056, 0.035, 16), m.rubber, at(x, 0.056, wheelZ, 0, 0, PI / 2));
    pb.add(new THREE.CylinderGeometry(0.029, 0.029, 0.059, 10), steel, at(x, 0.056, wheelZ, 0, 0, PI / 2));
  }
  const h = top - 0.595;
  pb.add(rounded(0.743, h, 0.036, 0.018, 1), enamel, at(0, 0.48 + h / 2, z));
  pb.add(rounded(0.697, h - 0.045, 0.014, 0.007, 1), insert, at(0, 0.48 + h / 2, z + 0.017));
  pb.add(slab(0.83, 0.049, 0.043), enamel, at(0, 0.276, z));
}

function bedding(pb: PieceBuilder, m: Materials, rng: Rng) {
  const { cotton, blanket } = fabrics(m);
  pb.add(rounded(0.864, 0.134, 1.884, 0.046), cotton, at(0, 0.584, 0));
  const pillow = new THREE.SphereGeometry(1, 24, 14);
  const pos = pillow.getAttribute('position');
  const puff = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.52);
  for (let i = 0; i < pos.count; i++) {
    const x = puff(pos.getX(i));
    const z = puff(pos.getZ(i));
    const loft = 0.11 - 0.028 * Math.cos(PI * x) * Math.cos(PI * z);
    pos.setXYZ(i, x * 0.354, pos.getY(i) * loft, z * 0.194);
  }
  pillow.computeVertexNormals();
  pb.add(pillow, cotton, at(0, 0.719, -0.725, 0.15, rng.range(-0.09, 0.09)));

  // Keep the top at the existing 0.67 m blood decal support. Pleats deepen below the edge.
  const phase = rng.range(0, 2 * PI);
  const profile = [[0, 0.67], [0.31, 0.67], [0.405, 0.666], [0.436, 0.65], [0.448, 0.611],
    [0.45, 0.537], [0.455, 0.452], [0.46, 0.398], [0.458, 0.384]] as const;
  pb.add(sheet(32, 16, (u, v) => {
    const side = Math.round(v * 16) - 8;
    const [x, y] = profile[Math.abs(side)]!;
    const drop = (0.67 - y) / 0.286;
    const fold = 35 * u + phase + 1.25 * drop + 0.3 * side;
    const wave = Math.sin(fold) + 0.6 * Math.sin(2.1 * fold);
    return V(Math.sign(side) * (x + drop * 0.018 * wave), y + drop * 0.011 * wave, -0.4 + 1.31 * u);
  }), blanket);
  pb.add(rounded(0.891, 0.043, 0.107, 0.019), cotton, at(0, 0.673, -0.422));
}

function serviceHead(pb: PieceBuilder, m: Materials) {
  pb.add(rounded(1.15, 0.246, 0.084, 0.012, 1), m.cleanWall, at(0, 1.54, -0.992));
  pb.add(slab(1.115, 0.169, 0.023), m.steelBrushed, at(0, 1.54, -0.947));
  // Articulated support for the live patient monitor.
  pb.add(cylinderBetween(V(-0.32, 1.56, -0.941), V(-0.23, 1.56, -0.78), 0.037), m.steelDark);
  for (const [i, color] of sockets.entries()) {
    const x = 0.114 + 0.16 * i;
    pb.add(slab(0.147, 0.14, 0.018), enamel, at(x, 1.54, -0.93));
    pb.add(new THREE.CylinderGeometry(0.048, 0.048, 0.029, 12), color, at(x, 1.54, -0.91, PI / 2));
    pb.add(new THREE.CylinderGeometry(0.022, 0.022, 0.034, 10), m.steelDark, at(x, 1.54, -0.904, PI / 2));
  }
  pb.add(pipe([V(0.114, 1.54, -0.89), V(0.114, 1.5, -0.826), V(0.142, 1.129, -0.839),
    V(0.258, 1.045, -0.811), V(0.407, 1.164, -0.83), V(0.434, 1.485, -0.839), V(0.434, 1.54, -0.89)], 0.009, 1, 6), m.cable);
}

/** Ward variant of med_bed, with the same pivot, dynamic monitor and solid as the standard bed. */
export function wardBed(pb: PieceBuilder, m: Materials, rng: Rng) {
  for (const s of [-1, 1]) {
    bedEnd(pb, m, 0.972 * s);
    pb.add(slab(0.043, 0.061, 1.944), enamel, at(0.394 * s, 0.476, 0));
  }
  pb.add(slab(0.779, 0.037, 1.916), m.steelDark, at(0, 0.5, 0));
  pb.add(slab(0.063, 0.051, 1.93), enamel, at(0, 0.276, 0));
  bedding(pb, m, rng);
  serviceHead(pb, m);
}

function drape(pb: PieceBuilder, m: Materials, x: number, width: number) {
  const { curtain, cotton } = fabrics(m);
  const folds = Math.round(width / 0.1);
  const start = -0.933;
  const top = 3.006;
  for (let i = 0; i <= folds; i++) {
    const z = start + width * i / folds;
    pb.add(slab(0.031, 0.034, 0.041), m.steelDark, at(x, 3.075, z));
    pb.add(new THREE.CylinderGeometry(0.007, 0.007, 0.075, 6), m.steelBrushed, at(x, 3.03, z));
  }
  // Each runner holds a pinch at the tape. The pleats fan out toward the weighted hem.
  function panel(from: number, to: number, rows: number) {
    return sheet(folds * 8, rows, (u, v) => {
      const t = from + (to - from) * v;
      const angle = u * folds * 2 * PI;
      const phase = angle + Math.sin(4 * t + 8 * u) * t * 0.63;
      const ripple = Math.sin(phase) + 0.14 * Math.sin(phase * 2 + 4 * t);
      const sag = 0.011 * (Math.cos(angle) - 1) + 0.012 * t * Math.sin(9 * u);
      return V(x + (0.041 + t * 0.018) * ripple, top - 2.76 * t + sag, start + u * (width + t * 0.092));
    });
  }
  pb.add(panel(0, 0.079, 2), cotton);
  pb.add(panel(0.079, 0.986, 7), curtain);
  pb.add(panel(0.986, 1, 1), cotton);
}

/** Ceiling rail open at the head wall, with both curtains parked clear of the aisle. */
const wardTrack: PieceDef = {
  id: 'ward_track', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const y = 3.111;
    const steel = m.steelBrushed;
    pb.add(cylinderBetween(V(-0.493, y, 1.29), V(0.493, y, 1.29), 0.022), steel);
    for (const s of [-1, 1]) {
      const x = s * 0.643;
      pb.add(new THREE.TorusGeometry(0.15, 0.022, 10, 8, PI / 2), steel, at(0.493 * s, y, 1.14, PI / 2, 0, s < 0 ? PI / 2 : 0));
      pb.add(cylinderBetween(V(x, y, -0.991), V(x, y, 1.14), 0.022), steel);
      pb.add(slab(0.014, 0.008, 2.12), m.steelDark, at(x, y - 0.022, 0.074));
      for (const z of [-0.88, 1.095]) {
        pb.add(slab(0.107, 0.018, 0.107), steel, at(x, 3.191, z));
        pb.add(new THREE.CylinderGeometry(0.017, 0.017, 0.078, 8), steel, at(x, 3.15, z));
      }
      drape(pb, m, x, s > 0 ? THREE.MathUtils.clamp(numParam(p, 'draw', 0.48), 0.25, 1.9) : 0.76);
    }
    return pb.build();
  },
};

export const WARD_BED_PROPS: readonly PieceDef[] = [wardTrack];
