import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, boxUv, cylinderBetween, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { boolParam, PieceBuilder, type PieceDef } from './types.ts';

// Lab B, seen from both ends of the observation wall. Static paint and small
// diffusers share the room's vertex-colour buckets. No extra light slots.
function paint(color: number, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness: metalness ? 0.34 : 0.5 });
  mat.userData['flat'] = true;
  return mat;
}
const pearl = paint(0xf4f5ef);
const satin = paint(0xbcc9cc, 0.55);
const chrome = paint(0xe3eded, 0.7);
const slate = paint(0x54666b, 0.48);
const amber = paint(0xb65e24);
const sediment = paint(0x593625);
const coral = paint(0x9b2322);
const tips = paint(0xe45038);
const diffuser = paint(0xe4f6ff);

function tools(pb: PieceBuilder, m: Materials) {
  function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
    pb.add(boxUv(w, h, d), mat, at(x, y, z));
  }
  function cylinder(mat: THREE.Material, r: number, h: number, x: number, y: number, z: number, n = 10) {
    pb.add(new THREE.CylinderGeometry(r, r, h, n), mat, at(x, y, z));
  }
  function drawers(x: number, width: number, face: number) {
    box(slate, width, 0.72, 0.61, x, 0.48, 0);
    for (let i = 0; i < 3; i++) {
      const y = 0.24 + 0.24 * i;
      box(satin, width - 0.014, 0.229, 0.028, x, y, face * 0.318);
      box(slate, 0.235, 0.035, 0.012, x, y + 0.044, face * 0.337);
      box(chrome, 0.206, 0.014, 0.03, x, y + 0.055, face * 0.353);
    }
  }
  function table(width: number, top: number) {
    pb.add(rounded(width, 0.053, 0.755, 0.012, 1), m.steelBrushed, at(0, top - 0.0265, 0));
    box(chrome, width - 0.008, 0.009, 0.759, 0, top - 0.014, 0);
    box(slate, width - 0.05, 0.044, 0.69, 0, top - 0.074, 0);
    for (const s of [-1, 1]) {
      const x = s * (width / 2 - 0.07);
      for (const z of [-0.31, 0.31]) {
        box(satin, 0.056, top - 0.12, 0.056, x, (top - 0.06) / 2, z);
        cylinder(m.rubber, 0.041, 0.055, x, 0.0275, z);
      }
      box(satin, 0.034, 0.034, 0.62, x, 0.18, 0);
    }
  }
  function rack(x: number, y: number, z: number) {
    for (const h of [0.02, 0.108]) box(chrome, 0.38, 0.012, 0.126, x, y + h, z);
    for (const s of [-1, 1]) box(satin, 0.013, 0.12, 0.13, x + s * 0.187, y + 0.06, z);
    for (let i = -3; i <= 3; i++) {
      const u = x + i * 0.049;
      cylinder(m.glass, 0.018, 0.16, u, y + 0.104, z, 8);
      cylinder(i < 0 ? amber : slate, 0.016, 0.055, u, y + 0.055, z, 8);
      cylinder(pearl, 0.019, 0.031, u, y + 0.188, z, 8);
    }
  }
  return { box, cylinder, drawers, table, rack };
}

// The original lab_bench datum, both work spots and the entire solid stay
// fixed. The loose load and Voss's hand contacts depend on those surfaces.
const bench: PieceDef['generate'] = (p, _rng, m) => {
  const pb = new PieceBuilder();
  const { box, drawers, table } = tools(pb, m);
  const storage = boolParam(p, 'storage', false);
  table(3, 0.925);
  box(m.steelBrushed, 2.78, 0.68, 0.53, 0, 0.48, 0);
  for (const x of [-1.04, 0, 1.04]) drawers(x, 0.695, -1);
  for (const x of [-0.52, 0.52]) box(slate, 0.33, 0.68, 0.57, x, 0.48, 0);
  for (const x of [-0.69, 0.69]) box(satin, 1.363, 0.693, 0.026, x, 0.48, 0.316);
  box(m.steelBrushed, 3, 0.03, 0.3, 0, 1.6, 0.22);
  for (const x of [-1.46, 1.46]) {
    box(satin, 0.035, 0.66, 0.045, x, 1.255, 0.307);
    box(slate, 0.045, 0.036, 0.235, x, 1.567, 0.214);
  }
  // Leave the working side open at the sweep. Only the rear bench has
  // upper lockers, a task light and a row of lidded sample archives.
  if (storage) {
    box(slate, 2.95, 0.49, 0.423, 0, 2.18, 0.148);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.589;
      box(pearl, 0.578, 0.478, 0.029, x, 2.18, -0.077);
      box(satin, 0.193, 0.019, 0.039, x, 1.989, -0.11);
      box(slate, 0.081, 0.044, 0.007, x + 0.191, 2.016, -0.097);
    }
    for (const [i, x] of [-1.18, -0.72, -0.27, 0.63, 1.1].entries()) {
      box(i === 2 ? satin : pearl, 0.412, 0.266, 0.35, x, 2.558, 0.12);
      box(satin, 0.43, 0.037, 0.372, x, 2.689, 0.12);
      box(slate, 0.165, 0.037, 0.01, x, 2.626, -0.06);
      box(i === 2 ? pearl : slate, 0.119, 0.014, 0.01, x, 2.54, -0.06);
    }
    for (const x of [-0.75, 0.75]) {
      box(chrome, 1.28, 0.044, 0.12, x, 1.563, 0.126);
      box(diffuser, 1.21, 0.029, 0.066, x, 1.541, 0.08);
    }
    microscope(pb, m, 0.679, 0.925, -0.089, -0.77);
  }
  pb.spot('work_bench', 0, 0, -0.38 - 0.56, Math.PI);
  pb.spot('work_bench', 0, 0, 0.38 + 0.56, 0);
  pb.solid(-1.5, 0, -0.38, 1.5, 0.93, 0.38, 'metal');
  return pb.build();
};

function microscope(pb: PieceBuilder, m: Materials, x: number, y: number, z: number, yaw: number) {
  const base = at(x, y, z, 0, yaw);
  function part(geo: THREE.BufferGeometry, mat: THREE.Material, pose: THREE.Matrix4) {
    pb.add(geo, mat, base.clone().multiply(pose));
  }
  part(rounded(0.245, 0.063, 0.37, 0.021, 1), pearl, at(0, 0.032, 0));
  part(boxUv(0.202, 0.017, 0.315), m.rubber, at(0, 0.009, 0));
  part(rounded(0.091, 0.35, 0.089, 0.012, 1), pearl, at(0, 0.216, 0.119, -0.14));
  part(rounded(0.112, 0.079, 0.218, 0.019, 1), pearl, at(0, 0.379, 0.028));
  part(boxUv(0.208, 0.024, 0.173), m.black, at(0, 0.169, -0.036));
  part(boxUv(0.114, 0.007, 0.048), chrome, at(0, 0.184, -0.047));
  part(new THREE.CylinderGeometry(0.042, 0.062, 0.059, 12), slate, at(0, 0.096, -0.045));
  part(new THREE.CylinderGeometry(0.054, 0.066, 0.04, 12), m.black, at(0, 0.329, -0.048));
  for (const s of [-1, 0, 1]) {
    part(new THREE.CylinderGeometry(0.018, 0.012, 0.069, 8), chrome, at(0.05 * s, 0.277, -0.05, 0, 0, 0.55 * s));
    if (!s) continue;
    part(new THREE.CylinderGeometry(0.043, 0.043, 0.033, 14), m.rubber, at(s * 0.06, 0.141, 0.128, 0, 0, Math.PI / 2));
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), satin, at(s * 0.083, 0.141, 0.128, 0, 0, Math.PI / 2));
    part(new THREE.CylinderGeometry(0.023, 0.035, 0.144, 10), m.black, at(s * 0.034, 0.45, -0.097, -0.75));
    part(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 10), chrome, at(s * 0.034, 0.483, -0.127, -0.75));
  }
}

const microscopy: PieceDef['generate'] = (_p, _rng, m) => {
  const pb = new PieceBuilder();
  const { table, drawers, rack, cylinder } = tools(pb, m);
  table(2, 0.9);
  drawers(0.5, 0.61, -1);
  rack(-0.24, 0.9, -0.157);
  microscope(pb, m, 0.636, 0.9, 0, 1.12);
  cylinder(satin, 0.056, 0.142, 0.182, 0.971, 0.067);
  for (const i of [-2, -1, 0, 1, 2]) {
    pb.add(new THREE.CylinderGeometry(0.008, 0.003, 0.199, 6), i ? chrome : pearl,
      at(0.182 + i * 0.021, 1.069, 0.067, i * 0.085, 0, -i * 0.174));
  }
  // Exact bounds of the low trolley on the far side of the run.
  pb.solid(-1, 0, -0.38, 1, 0.9, 0.38, 'metal');
  return pb.build();
};

// A fan growing up through the water column. Each pair of side shoots
// forks again in depth, so the specimen keeps its shape from side views.
function seaFan(pb: PieceBuilder, rng: Rng, x: number, y: number, z: number, height: number) {
  const stem = (u: number, v: number, w: number) => new THREE.Vector3(x + u, y + v * height, z + w);
  function shoot(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) {
    const axis = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(radius * 0.52, radius, axis.length() + radius, 5, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    const mid = a.clone().lerp(b, 0.5);
    pb.add(g, mat, at(mid.x, mid.y, mid.z));
  }
  let a = stem(0, 0, 0);
  for (let i = 1; i <= 8; i++) {
    const h = i / 9;
    const b = stem(rng.range(-0.034, 0.034), h, rng.range(-0.038, 0.038));
    shoot(a, b, 0.025 - i * 0.0022, coral);
    const s = i % 2 ? -1 : 1;
    const side = rng.range(-0.064, 0.064);
    const c = stem(s * rng.range(0.049, 0.1), h - 0.027, side);
    const d = stem(s * rng.range(0.1, 0.154), h + 0.063, side * 0.6);
    shoot(a, c, 0.012, coral);
    shoot(c, d, 0.009, coral);
    shoot(d, stem(s * 0.147, h + 0.124, side), 0.005, tips);
    shoot(c, stem(s * 0.052, h + 0.088, -side), 0.006, tips);
    shoot(b, stem(-s * 0.071, h + 0.094, -0.092), 0.005, tips);
    a = b;
  }
}

const specimens: PieceDef['generate'] = (_p, rng, m) => {
  const pb = new PieceBuilder();
  const { box, cylinder, table, rack } = tools(pb, m);
  table(1.5, 0.925);
  box(m.steelBrushed, 1.31, 0.03, 0.58, 0, 0.19, 0);
  rack(0.34, 0.205, -0.136);
  // Independent feed stems terminate at the common return rail.
  box(satin, 1.406, 0.059, 0.092, 0, 2.681, 0.066);
  for (const s of [-1, 1]) cylinder(m.steelBrushed, 0.019, 1.78, s * 0.68, 1.815, 0.066);
  for (const [x, z, top] of [[-0.443, 0.066, 2.199], [0, -0.11, 2.437], [0.443, 0.066, 2.335]] as const) {
    const foot = 1.041;
    const h = top - foot;
    pb.add(lathe([[0.182, foot - 0.016], [0.192, foot + 0.017], [0.192, top - 0.016],
      [0.175, top + 0.02], [0.081, top + 0.044]], 24), m.glass, at(x, 0, z));
    // Meniscus, graduated scale, sediment and small trapped air bubbles.
    cylinder(m.glass, 0.189, 0.009, x, top - 0.135, z, 24);
    for (let j = 1; j <= 10; j++) {
      box(satin, j % 5 ? 0.02 : 0.043, 0.004, 0.006, x + 0.078, foot + j * 0.09, z - 0.174);
    }
    cylinder(sediment, 0.187, 0.075, x, foot + 0.03, z, 20);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = rng.range(0.035, 0.135);
      pb.add(new THREE.IcosahedronGeometry(rng.range(0.031, 0.055), 0), i % 4 ? sediment : amber,
        at(x + Math.cos(a) * r, foot + rng.range(0.055, 0.094), z + Math.sin(a) * r));
      pb.add(new THREE.OctahedronGeometry(rng.range(0.004, 0.012)), chrome,
        at(x + 0.125 * Math.cos(a), foot + rng.range(0.19, h - 0.16), z + 0.123 * Math.sin(a)));
    }
    seaFan(pb, rng, x, foot + 0.061, z, (h - 0.227) * rng.range(0.74, 1));
    for (const y of [foot, top]) {
      cylinder(slate, 0.198, 0.058, x, y, z, 24);
      cylinder(chrome, 0.207, 0.024, x, y, z, 24);
      for (const s of [-1, 1]) cylinder(m.steelBrushed, 0.017, 0.065, x + s * 0.197, y, z, 6);
    }
    cylinder(satin, 0.176, 0.091, x, 0.97, z, 24);
    cylinder(chrome, 0.204, 0.021, x, 0.937, z, 24);
    cylinder(satin, 0.086, 0.066, x, top + 0.069, z, 16);
    cylinder(slate, 0.054, 0.047, x, top + 0.118, z, 12);
    cylinder(chrome, 0.029, 2.68 - top, x, (top + 2.68) / 2, z, 12);
    if (z < 0) pb.add(cylinderBetween(new THREE.Vector3(x, 2.68, z), new THREE.Vector3(x, 2.68, 0.066), 0.03), satin);
  }
  pb.solid(-0.75, 0, -0.38, 0.75, 2.71, 0.38, 'metal');
  return pb.build();
};

// Wall-hung sample storage over the east console. The bottom stays above the
// monitor and the case is shallower than the counter below it.
const archive: PieceDef['generate'] = (_p, rng, m) => {
  const pb = new PieceBuilder();
  const { box } = tools(pb, m);
  box(slate, 2.35, 0.89, 0.034, 0, 2.27, -0.018);
  for (const x of [-1.165, 0, 1.165]) box(pearl, 0.036, 0.94, 0.39, x, 2.27, -0.195);
  for (const y of [1.81, 2.26, 2.73]) {
    box(m.steelBrushed, 2.36, 0.04, 0.401, 0, y, -0.2);
    box(pearl, 2.35, 0.046, 0.018, 0, y, -0.4);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.377;
    const h = rng.range(0.23, 0.34);
    box(i < 3 ? pearl : satin, 0.335, h, 0.312, x, 2.28 + h / 2, -0.207);
    box(slate, 0.116, 0.047, 0.012, x, 2.28 + h * 0.65, -0.367);
    box(pearl, 0.084, 0.018, 0.012, x, 2.28 + h * 0.65, -0.375);
  }
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 0.182;
    const h = rng.range(0.18, 0.309);
    pb.add(lathe([[0.069, 0], [0.069, h * 0.73], [0.042, h * 0.85], [0.042, h]], 12),
      i % 4 === 0 ? amber : satin, at(x, 1.83, -0.224));
    box(pearl, 0.091, 0.069, 0.012, x, 1.83 + h * 0.44, -0.292);
    pb.add(new THREE.CylinderGeometry(0.048, 0.048, 0.041, 12), slate, at(x, 1.83 + h, -0.224));
  }
  box(diffuser, 2.17, 0.023, 0.06, 0, 1.78, -0.344);
  pb.solid(-1.18, 1.78, -0.41, 1.18, 2.76, 0, 'metal');
  return pb.build();
};

const prop = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate });
export const GALLERY_LAB_PROPS: readonly PieceDef[] = [
  prop('gallery_lab_bench', bench),
  prop('gallery_microscopy', microscopy),
  prop('gallery_specimens', specimens),
  prop('gallery_sample_archive', archive),
];
