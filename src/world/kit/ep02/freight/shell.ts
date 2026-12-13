import * as THREE from 'three';
import type { Rng } from '../../../../core/rng.ts';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { at } from '../../geom.ts';
import { PieceBuilder, WALL_T, numParam, type PieceDef } from '../../types.ts';
import { brass, cut, finish, forge, green, iron, ivory, rim, sage, zinc } from './foundry.ts';

const satin = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
const web = finish(0x505753, 0.64, 0.35);
const deck: PieceDef = {
  id: 'floor_ep02_freight', family: 'structure', footprint: [1, 1],
  generate(_p, rng, m) {
    const b = new PieceBuilder();
    const { slab, bar } = forge(b);
    let top = satin.get(m.concretePainted);
    if (!top) {
      top = m.concretePainted.clone();
      top.name = 'freight burnished deck';
      top.userData.keepUvs = true;
      top.color.setHex(0xbbb4a6);
      top.normalScale.multiplyScalar(0.44);
      top.roughness = 0.48;
      top.metalness = 0.18;
      satin.set(m.concretePainted, top);
    }
    // Expansion seams sit over a continuous structural pour. Offset and quarter-turn
    // the cut on each pour to avoid identical large marks along the vanishing point.
    slab(rim, 4, 0.08, 4, 0, -0.046, 0);
    b.add(cut(3.989, 0.085, 3.989, rng.next(), 0, rng.next(), 1),
      top, at(0, -0.0425, 0, 0, rng.int(0, 3) * Math.PI / 2));
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      bar(iron, 0.022, s * 1.934, -0.002, t * 1.934, s * 1.934, 0.001, t * 1.934, 8);
    }
    b.solid(-2, -0.2, -2, 2, 0, 2, 'metal');
    b.nav(0, 0, 0);
    b.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    return b.build();
  },
};

// The corner of the rolled rib is a true curved section. The foot remains
// shallow enough to pass behind the locker banks and dispatch desk.
function knee(b: PieceBuilder, side: number, h: number, material: THREE.Material) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.42, 0);
  shape.lineTo(0.42, -0.088);
  shape.bezierCurveTo(0.18, -0.088, 0.088, -0.18, 0.088, -0.42);
  shape.lineTo(0, -0.42);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.135, bevelEnabled: false, curveSegments: 9 });
  b.add(g, material, at(side * 1.998, h, side === 1 ? -1.611 : -1.746, 0, side === 1 ? Math.PI : 0));
}

function chipBand(b: PieceBuilder, rng: Rng, h: number) {
  const { slab } = forge(b);
  const x = rng.range(-1.62, 1.62), y = rng.range(0.16, h);
  for (let i = 0; i < 18; i++) {
    const dx = rng.range(-0.13, 0.13);
    slab(i % 4 ? brass : iron, rng.range(0.003, 0.023), rng.range(0.003, 0.01), 0.001,
      x + dx, y + dx * 0.3 + rng.range(-0.035, 0.035), -1.742, 0, 0, rng.range(-0.5, 0.54));
  }
}

const wall: PieceDef = {
  id: 'wall_ep02_freight', family: 'structure', footprint: [1, 1],
  generate(p, rng) {
    const b = new PieceBuilder();
    const { slab, bar } = forge(b);
    const h = numParam(p, 'height', 3.4), hall = h > 5;
    const split = hall ? 1.53 : 1.19;
    const lower = hall ? green : sage;
    const upper = hall ? web : ivory;
    const joint = rng.range(-0.7, 0.7);
    slab(rim, 4, h, 0.19, 0, h / 2, -1.899);
    for (const [a, end] of [[-2, joint], [joint, 2]] as const) {
      const x = (end + a) / 2;
      for (const [base, top, paint] of [[0, split, lower], [split, h, upper]] as const) {
        b.add(cut(end - a - 0.005, top - base, 0.079, rng.next(), rng.next(), x, rng.range(2.5, 4.1)),
          paint, at(x, (base + top) / 2, -1.783));
      }
      for (const y of [0.19, split - 0.065, h - 0.2]) {
        bar(iron, 0.012, end - 0.047, y, -1.75, end - 0.047, y, -1.738, 6);
      }
    }
    slab(iron, 4, 0.105, 0.06, 0, 0.052, -1.733);
    slab(zinc, 4, 0.014, 0.024, 0, 0.106, -1.701);
    slab(upper, 4, 0.085, 0.082, 0, h - 0.043, -1.706);
    if (!hall) chipBand(b, rng, split - 0.16);
    for (const side of [-1, 1]) {
      const x = side * 1.948;
      const depth = hall ? 0.159 : 0.086;
      for (const [y0, y1, mat] of [[0, split, lower], [split, h, upper]] as const) {
        slab(mat, 0.102, y1 - y0, depth, x, (y0 + y1) / 2, -1.75 + depth / 2);
      }
      if (hall) {
        slab(iron, 0.11, h, 0.036, x, h / 2, -1.587);
        slab(green, 0.12, 0.76, 0.04, x, 0.38, -1.571);
      } else {
        knee(b, side, h, ivory);
        for (const y of [0.23, 1.05, 2.42, h - 0.5]) bar(zinc, 0.016, x, y, -1.674, x, y, -1.655, 6);
      }
      const left = x - 0.05;
      b.keepout({ min: [left, 0, -1.75], max: [x + 0.05, h, hall ? -1.55 : -1.66] });
    }
    b.socket('wall_center', [0, 1.4, -2 + WALL_T], [0, 0, 1], 'wall');
    b.solid(-2, 0, -2, 2, h, -2 + WALL_T);
    return b.build();
  },
};

const roof: PieceDef = {
  id: 'ceiling_ep02_freight', family: 'structure', footprint: [1, 1],
  generate(p, rng) {
    const b = new PieceBuilder();
    const { slab, bar } = forge(b);
    const h = numParam(p, 'height', 3.4), hall = h > 5;
    b.add(cut(4, 0.12, 4, rng.next(), rng.next(), h, 3.8), hall ? iron : ivory, at(0, h + 0.06, 0));
    b.solid(-2, h, -2, 2, h + 0.12, 2);
    if (hall) {
      // Paired chord trusses, with the lower flange above the travelling crane.
      for (const z of [-1.965, 0]) {
        slab(rim, 4, 0.055, 0.135, 0, h - 0.045, z);
        slab(web, 4, 0.052, 0.138, 0, h - 0.39, z);
        for (let i = -2; i < 2; i++) {
          bar(web, 0.026, i, h - 0.37, z, i + 0.5, h - 0.06, z, 5);
          bar(web, 0.026, i + 0.5, h - 0.06, z, i + 1, h - 0.37, z, 5);
        }
      }
      slab(web, 0.15, 0.19, 4, -1.91, h - 0.13, 0);
    } else {
      for (const x of [-1.98, 0]) {
        slab(sage, 0.029, 0.027, 3.49, x, h - 0.013, 0);
        for (const z of [-1.47, -0.64, 0.64, 1.47]) bar(zinc, 0.018, x, h - 0.024, z, x, h - 0.038, z, 6);
      }
    }
    if (p.fixture !== false) {
      const y = h - 0.52;
      for (const x of [-0.33, 0.33]) bar(iron, 0.019, x, h, 0, x, y, 0);
      slab(iron, 0.92, 0.115, 0.42, 0, y, 0);
      const bulb = fixtureMaterial(0xffcd87, 1.1);
      b.dynamic(b.add(new THREE.BoxGeometry(0.81, 0.024, 0.32), bulb, at(0, y - 0.064, 0)));
      for (const x of [-0.33, 0, 0.33]) slab(iron, 0.017, 0.02, 0.38, x, y - 0.085, 0);
      b.light([0, y - 0.1, 0], 'ceiling', 0, undefined, { embedded: true, emissive: bulb });
    }
    return b.build();
  },
};

export const structure = [deck, wall, roof];
