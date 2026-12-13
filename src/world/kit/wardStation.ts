import * as THREE from 'three';
import { fixtureMaterial } from '../../render/materials.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

function finish(color: number, roughness = 0.5, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}
const ivory = finish(0xe3e5d9);
const slate = finish(0x43595b);
const vinyl = finish(0x305957, 0.35);
const nickel = finish(0xd5dedb, 0.35, 0.5);
const paper = finish(0xfff4db, 0.8);
const label = finish(0x44769c);
const amber = finish(0xa56932);
const knit = finish(0x95a878, 0.95);
const rib = finish(0x657752, 0.95);
const celadon = finish(0x77b698, 0.2);
const coffee = finish(0x301a0f, 0.2);
const tube = fixtureMaterial(0x4fd6d0, 2.6);
tube.userData.glow = true;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function fittings(pb: PieceBuilder) {
  function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
    pb.add(slab(w, h, d), mat, at(x, y, z));
  }
  function drawers(x: number, width: number, front: number, depth: number) {
    box(slate, width, 0.86, depth - 0.04, x, 0.43, front + depth / 2 + 0.02);
    for (let i = 0; i < 4; i++) {
      const y = 0.195 + 0.19 * i;
      box(ivory, width - 0.009, 0.18, 0.044, x, y, front + 0.022);
      box(slate, 0.226, 0.044, 0.009, x, y + 0.032, front - 0.004);
      box(nickel, 0.21, 0.016, 0.036, x, y + 0.047, front - 0.018);
    }
  }
  function carton(x: number, y: number, z: number, stripe = label) {
    box(paper, 0.302, 0.112, 0.206, x, y + 0.056, z);
    box(stripe, 0.302, 0.024, 0.209, x, y + 0.021, z);
    box(stripe, 0.037, 0.037, 0.004, x + 0.114, y + 0.072, z - 0.104);
    for (const h of [0.061, 0.083]) box(slate, h * 2, 0.009, 0.004, x - 0.026, y + h, z - 0.104);
  }
  function tin(x: number, y: number, z: number, h: number) {
    pb.add(lathe([[0.091, 0], [0.091, h], [0.095, h], [0.095, h + 0.018], [0.083, h + 0.027],
      [0.025, h + 0.027], [0.025, h + 0.043], [0, h + 0.043]], 14), nickel, at(x, y, z));
    pb.add(new THREE.CylinderGeometry(0.092, 0.092, 0.045, 14), ivory, at(x, y + h / 2, z));
  }
  return { box, drawers, carton, tin };
}

// Dress the existing counter_strip slots. The tubes are the visible front of the
// light housings. Their pooled lights still come from the two strips underneath.
const worktop: PieceDef['generate'] = (_p, _rng, m) => {
  const pb = new PieceBuilder();
  const { box, drawers, carton, tin } = fittings(pb);
  for (const x of [-0.885, -0.295, 0.295, 0.885]) drawers(x, 0.59, -0.32, 0.67);
  pb.add(rounded(2.4, 0.065, 0.75, 0.011, 1), ivory, at(0, 0.8925, 0));
  box(m.steelBrushed, 2.39, 0.031, 0.009, 0, 0.885, -0.376);
  box(m.cleanWall, 2.39, 1.47, 0.032, 0, 1.66, 0.358);
  for (const x of [-1.176, -0.404, 0.404, 1.176]) {
    box(nickel, 0.032, 0.64, 0.044, x, 1.25, 0.312);
    box(ivory, 0.032, 0.83, 0.38, x, 1.98, 0.148);
  }
  for (const y of [1.6, 1.96, 2.38]) {
    box(m.steelBrushed, 2.4, 0.03, 0.394, 0, y, 0.148);
    box(nickel, 2.4, 0.051, 0.017, 0, y + 0.009, -0.056);
  }
  for (const x of [-0.79, 0.79]) {
    box(ivory, 0.757, 0.377, 0.028, x, 2.178, -0.048);
    box(nickel, 0.24, 0.022, 0.047, x, 2.041, -0.08);
  }
  for (const [i, x] of [-1.006, -0.67, 0.593, 0.933].entries()) {
    carton(x, 1.615, 0.112);
    if (i !== 2) carton(x + 0.022, 1.727, 0.09, vinyl);
  }
  for (const x of [-0.23, 0, 0.23]) tin(x, 1.615, 0.11, x === 0 ? 0.247 : 0.164);
  for (const x of [-0.177, 0.159]) {
    for (let i = 0; i < 3; i++) carton(x, 1.975 + 0.112 * i, 0.105, i === 2 ? amber : label);
  }
  // Leave the central work surface exposed for the existing smear and drip.
  for (const x of [-1, -0.77]) tin(x, 0.925, 0.064, x === -1 ? 0.23 : 0.161);
  for (let i = 0; i < 2; i++) carton(0.92, 0.925 + 0.112 * i, 0.046);
  // The return shelf above the gurney belongs to the eastern strip.
  for (const x of [2.94, 3.16, 3.39]) tin(x, 1.615, 0.196, 0.17 + (x - 2.94) * 0.2);
  carton(3.806, 1.615, 0.21);
  for (const [x, w] of [[0, 1.98], [3.45, 1.35]] as const) {
    box(nickel, w + 0.086, 0.047, 0.064, x, 1.562, 0.087);
    pb.add(new THREE.CylinderGeometry(0.024, 0.024, w, 10), tube, at(x, 1.538, 0.06, 0, 0, Math.PI / 2));
  }
  pb.spot('work_bench', 0, 0, -0.94, Math.PI);
  pb.spot('work_bench', 0, 0, 0.94, 0);
  pb.solid(-1.2, 0, -0.38, 1.2, 0.93, 0.38, 'metal');
  return pb.build();
};

// A continuous folded panel over the chair. Its loose front hangs lower than
// the side on the cushion. The folds flare and deepen toward the hem.
function cardigan(pb: PieceBuilder, x: number) {
  const cloth = new THREE.PlaneGeometry(1, 1, 40, 20);
  const pos = cloth.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const t = -pos.getY(i) * 2;
    const fold = Math.sin(u * 15 + t * 1.1) + 0.48 * Math.sin(u * 28 - t);
    const fall = Math.max(0, Math.abs(t) - 0.2);
    const arc = THREE.MathUtils.clamp(t * 2.5, -1, 1) * Math.PI / 2;
    const z = -0.256 + (0.074 + fold * (0.007 + fall * 0.014)) * Math.sin(arc);
    const y = 1.055 + 0.078 * Math.cos(arc) - fall * (t < 0 ? 0.74 : 0.54) - 0.037 * u * u;
    pos.setXYZ(i, x + u * (0.222 + fall * 0.032), y + fold * 0.008, z);
  }
  cloth.computeVertexNormals();
  pb.add(cloth, knit);
  for (const s of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([v(x + s * 0.165, 1.079, -0.278), v(x + s * 0.212, 1.009, -0.339),
      v(x + s * 0.19, 0.821, -0.378), v(x + s * 0.153, 0.668 + 0.037 * s, -0.385)]);
    pb.add(new THREE.TubeGeometry(path, 15, 0.054, 10), knit);
    pb.add(new THREE.CylinderGeometry(0.055, 0.046, 0.081, 12), rib, at(x + s * 0.153, 0.638 + 0.037 * s, -0.385));
  }
  pb.add(rounded(0.048, 0.55, 0.027, 0.01, 1), rib, at(x, 0.758, -0.342));
  for (let i = 0; i < 5; i++) {
    pb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 10), amber, at(x, 0.54 + i * 0.112, -0.36, Math.PI / 2));
  }
}

const chartDesk: PieceDef['generate'] = (_p, _rng, m) => {
  const pb = new PieceBuilder();
  const { box, drawers } = fittings(pb);
  drawers(0.29, 0.484, -0.366, 0.769);
  box(m.steelBrushed, 0.04, 0.86, 0.31, -0.511, 0.43, 0.26);
  box(ivory, 1.048, 0.694, 0.028, 0, 0.502, 0.386);
  for (const [x, z, w, d] of [[0.29, 0, 0.52, 0.854], [-0.26, 0.26, 0.58, 0.334]] as const) {
    pb.add(rounded(w, 0.065, d, 0.012, 1), ivory, at(x, 0.8925, z));
    box(nickel, w - 0.014, 0.035, 0.009, x, 0.89, z - d / 2);
  }
  pb.add(slab(0.285, 0.025, 0.201), amber, at(0.296, 0.938, 0.176, 0, -0.1));
  pb.add(slab(0.261, 0.008, 0.187), paper, at(0.302, 0.954, 0.176, 0, -0.1));
  pb.add(new THREE.CylinderGeometry(0.007, 0.007, 0.161, 8), slate, at(0.347, 0.966, 0.176, 0, 0.55, Math.PI / 2));
  const mug = at(0.253, 0.925, -0.234);
  pb.add(lathe([[0, 0], [0.057, 0], [0.065, 0.012], [0.073, 0.137], [0.07, 0.144], [0.064, 0.144],
    [0.063, 0.119], [0, 0.119]]), celadon, mug);
  pb.add(lathe([[0.073, 0.135], [0.074, 0.144], [0.064, 0.145], [0.063, 0.136]]), paper, mug);
  pb.add(new THREE.CylinderGeometry(0.063, 0.063, 0.009, 24), coffee, at(0.253, 1.049, -0.234));
  pb.add(new THREE.TorusGeometry(0.043, 0.011, 7, 18, Math.PI), celadon, at(0.19, 0.998, -0.234, 0, 0, Math.PI / 2));
  const seat = -0.26;
  for (const x of [seat - 0.186, seat + 0.186]) {
    for (const z of [-0.24, 0.095]) pb.add(cylinderBetween(v(x, 0, z), v(x, z < 0 ? 1 : 0.44, z), 0.018), nickel);
  }
  pb.add(rounded(0.456, 0.088, 0.427, 0.039), vinyl, at(seat, 0.442, -0.07));
  pb.add(rounded(0.436, 0.47, 0.074, 0.032), vinyl, at(seat, 0.819, -0.256));
  cardigan(pb, seat);
  pb.solid(0.03, 0, -0.427, 0.55, 0.925, 0.427, 'metal');
  pb.solid(-0.55, 0, -0.33, 0.03, 1.09, 0.427, 'metal');
  return pb.build();
};

export const WARD_STATION_PROPS: readonly PieceDef[] = [
  { id: 'ward_chart_desk', family: 'prop', footprint: [0, 0], generate: chartDesk },
  { id: 'ward_worktop', family: 'prop', footprint: [0, 0], generate: worktop },
];
