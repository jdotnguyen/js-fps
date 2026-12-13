import * as THREE from 'three';
import { at, cylinderBetween, rounded } from '../../geom.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from '../../types.ts';
import { finishes, unwrap } from './finish.ts';

const deck: PieceDef = {
  family: 'structure', id: 'floor_service_resin', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const f = finishes(m);
    const run = numParam(p, 'run', 2);
    const slab = unwrap(new THREE.BoxGeometry(4, 0.2, 4), run, 2, true);
    pb.add(slab, f.deck, at(0, -0.1, 0, 0, -Math.PI / 2));
    pb.solid(-2, -0.2, -2, 2, 0, 2, 'metal');
    pb.nav(0, 0, 0);
    // Narrow flush expansion cuts and inset brass anchors at the perimeter.
    for (const side of [-1, 1]) {
      const x = side * 1.49;
      pb.add(new THREE.BoxGeometry(0.009, 0.002, 3.99), f.rubber, at(x, 0, 0));
      for (const z of [-1.72, -0.45, 0.45, 1.72]) {
        pb.add(new THREE.CylinderGeometry(0.016, 0.016, 0.003, 8), f.brass, at(x + side * 0.053, 0, z));
      }
    }
    return pb.build();
  },
};

const bulkhead: PieceDef = {
  family: 'structure', id: 'wall_service_cast', footprint: [1, 1],
  generate(p, rng, m) {
    const pb = new PieceBuilder();
    const h = numParam(p, 'height', 3.4);
    const f = finishes(m);
    const run = numParam(p, 'run', 2);
    const joint = numParam(p, 'joint', 0);
    pb.solid(-2, 0, -2, 2, h, -1.75);
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    pb.add(new THREE.BoxGeometry(4, h, 0.173), f.iron, at(0, h / 2, -1.9135));
    const segments = [-2, joint, 2];
    for (let i = 0; i < 2; i++) {
      const a = segments[i]!, b = segments[i + 1]!;
      const x = (a + b) / 2;
      for (const [bottom, top, mat] of [[0.08, 0.765, f.rail], [0.77, h, f.enamel]] as const) {
        const y = (top + bottom) / 2;
        const panel = unwrap(rounded(b - a - 0.012, top - bottom, 0.077, 0.012, 1), run + x, y);
        pb.add(panel, mat, at(x, y, -1.7885));
      }
      pb.add(new THREE.BoxGeometry(b - a, 0.085, 0.082), f.iron, at(x, 0.0425, -1.786));
      pb.add(new THREE.BoxGeometry(b - a - 0.016, 0.013, 0.034), f.iron, at(x, 0.767, -1.754));
      pb.add(new THREE.BoxGeometry(b - a, 0.013, 0.051), f.edge, at(x, 0.089, -1.745));
      // Unpaired chips along the enamel break. Each cell gets its own seeded scars.
      for (let j = 0; j < 21; j++) {
        pb.add(new THREE.BoxGeometry(rng.range(0.003, 0.037), rng.range(0.002, 0.009), 0.002),
          j % 3 ? f.edge : f.brass, at(rng.range(a + 0.02, b - 0.02), rng.range(0.762, 0.772), -1.736, 0, 0, rng.range(-0.28, 0.28)));
      }
      // Rolled stiffener with a cast shoe and keeper bolts.
      const post = b - 0.046;
      pb.add(rounded(0.092, h - 0.04, 0.055, 0.012, 1), f.iron, at(post, h / 2, -1.734));
      pb.add(new THREE.BoxGeometry(0.012, h - 0.216, 0.025), f.edge, at(post - 0.036, h / 2 + 0.08, -1.71));
      pb.add(new THREE.BoxGeometry(0.016, h - 0.17, 0.024), f.rubber, at(post - 0.049, h / 2 + 0.08, -1.727));
      pb.add(rounded(0.102, 0.476, 0.067, 0.013, 1), f.iron, at(post - 0.085, h - 0.331, -1.699, 0, 0, 0.36));
      pb.add(new THREE.BoxGeometry(0.128, 0.17, 0.067), f.rail, at(post, 0.085, -1.73));
      for (const y of [0.22, 0.71, 1.26, 1.81, 2.36, 2.91]) {
        pb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.013, 6), f.edge, at(post, y, -1.699, Math.PI / 2));
      }
    }
    return pb.build();
  },
};

const overhead: PieceDef = {
  family: 'structure', id: 'ceiling_service_web', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const f = finishes(m);
    const h = numParam(p, 'height', 3.4);
    const run = numParam(p, 'run', 2);
    pb.solid(-2, h, -2, 2, h + 0.12, 2);
    pb.add(unwrap(new THREE.BoxGeometry(4, 0.12, 4), run, 2, true), f.rail, at(0, h + 0.06, 0, 0, -Math.PI / 2));
    for (const x of [-1.37, -0.62, 0.18, 1.02, 1.48]) {
      pb.add(new THREE.BoxGeometry(0.045, 0.087, 4), f.iron, at(x, h - 0.044, 0));
    }
    for (const z of [-1.58, 0.42]) {
      pb.add(new THREE.BoxGeometry(3.52, 0.182, 0.052), f.iron, at(0, h - 0.09, z));
      pb.add(new THREE.BoxGeometry(3.52, 0.026, 0.155), f.edge, at(0, h - 0.195, z));
      for (const side of [-1, 1]) {
        const x = side * 1.56;
        pb.add(rounded(0.58, 0.095, 0.15, 0.009, 1), f.iron, at(x, h - 0.32, z, 0, 0, -side * 0.79));
        for (const dz of [-0.055, 0.055]) {
          pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 6), f.iron, at(x * 0.82, h - 0.216, z + dz));
        }
      }
    }
    // Suspended vitreous twin tubes with individual ceramic sockets. The small tile at
    // the turn stays unpowered, and the alarm never turns a whole diffuser red.
    const y = h - 0.34;
    const x = -0.14;
    for (const z of [-0.51, 0.51]) {
      pb.add(new THREE.CylinderGeometry(0.016, 0.016, 0.29, 8), f.edge, at(x, h - 0.145, z));
      pb.add(rounded(0.254, 0.112, 0.084, 0.025, 1), f.iron, at(x, y - 0.028, z));
    }
    pb.add(rounded(0.274, 0.062, 1.16, 0.022, 1), f.iron, at(x, y, 0));
    pb.add(new THREE.BoxGeometry(0.221, 0.012, 1.03), f.edge, at(x, y - 0.034, 0));
    const lit = boolParam(p, 'fixture', true);
    const glass = new THREE.MeshBasicMaterial({ color: lit ? 0x9f927b : 0x514c40 });
    for (const offset of [-0.062, 0.062]) {
      const a = x + offset;
      pb.add(cylinderBetween(new THREE.Vector3(a, y - 0.072, -0.47), new THREE.Vector3(a, y - 0.072, 0.47), 0.027), glass);
      for (const z of [-0.45, 0.45]) {
        pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.047, 10), f.iron, at(a, y - 0.072, z, Math.PI / 2));
      }
    }
    if (lit) pb.light([x, y - 0.36, 0], 'ceiling', 0, undefined, { embedded: true });
    return pb.build();
  },
};

export const serviceShell = [deck, bulkhead, overhead];
