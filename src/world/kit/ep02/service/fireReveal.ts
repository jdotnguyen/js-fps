import * as THREE from 'three';
import { rounded } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';
import { type Finish, unwrap } from './finish.ts';

// A pressure reveal on the inside of the service wall. W1 still supplies the
// only pane, acoustic seal and fire. The opening is directly opposite Comms.
// Local X increases south along the glass, local Z points into the corridor.
export function fireReveal(pb: PieceBuilder, f: Finish) {
  const frame = new THREE.Group();
  frame.name = 'W6-lobby-reveal';
  frame.position.set(74, 0, 52);
  frame.rotation.y = -Math.PI / 2;
  function cast(mat: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number, bevel = 0) {
    const g = bevel ? rounded(width, height, depth, bevel, 1) : new THREE.BoxGeometry(width, height, depth);
    if (mat === f.rail || mat === f.hatch || mat === f.enamel) unwrap(g, 2 + x, y);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    frame.add(m);
    return m;
  }
  function stud(x: number, y: number, z: number) {
    const g = new THREE.CylinderGeometry(0.014, 0.014, 0.016, 6).rotateX(Math.PI / 2);
    frame.add(new THREE.Mesh(g.translate(x, y, z), f.edge));
  }

  // A sloping sill, deep lintel and folded copper drip edge finish the bare
  // ends of the wall without masking the low fires, smoke or the central view.
  cast(f.rail, 0, 0.188, 0.236, 2.38, 0.376, 0.316, 0.012);
  cast(f.iron, 0, 0.409, 0.265, 2.36, 0.051, 0.404, 0.012).rotation.x = 0.15;
  cast(f.edge, 0, 0.374, 0.468, 2.36, 0.024, 0.025);
  cast(f.iron, 0, 0.067, 0.411, 2.36, 0.128, 0.055);
  cast(f.enamel, 0.29, 2.91, 0.167, 3.91, 0.98, 0.265);
  cast(f.iron, 0, 2.366, 0.273, 2.48, 0.162, 0.417, 0.019);
  cast(f.copper, 0, 2.438, 0.491, 2.56, 0.021, 0.032);
  cast(f.edge, 0, 2.303, 0.488, 2.42, 0.025, 0.022);
  for (const u of [-1.03, -0.57, 0, 0.57, 1.03]) {
    stud(u, 2.37, 0.486);
    stud(u, 0.064, 0.441);
  }

  for (const s of [-1, 1]) {
    const width = s < 0 ? 0.44 : 1.035;
    const x = s * (1.18 + width / 2);
    // Pocket for the closing rib. Align the south face and drip cap with
    // the end of the actual switchboard. The corner by W0 stays shallow.
    const depth = s < 0 ? 0.464 : 0.641;
    cast(f.iron, x, 1.216, depth / 2 + 0.037, width, 2.432, depth - 0.074);
    cast(f.hatch, x, 1.054, depth + 0.011, width - 0.029, 1.878, 0.027, 0.009);
    cast(f.edge, x, 2.024, depth + 0.017, width, 0.04, 0.045);
    cast(f.rail, x, 2.228, depth + 0.008, width - 0.026, 0.36, 0.015);
    cast(f.iron, 1.154 * s, 1.346, 0.292, 0.092, 1.955, 0.422, 0.017);
    cast(f.edge, 1.127 * s, 1.346, 0.506, 0.026, 1.89, 0.029);
    for (const y of [0.502, 0.943, 1.351, 1.778, 2.193]) stud(1.17 * s, y, 0.51);
    for (const y of [0.474, 2.239]) {
      cast(f.iron, s * 1.088, y, 0.336, 0.076, 0.268, 0.346, 0.006)
        .rotation.z = (y > 1 ? -s : s) * Math.PI / 4;
    }
    for (const y of [0.249, 1.812]) {
      cast(f.iron, s * 1.231, y, depth + 0.041, 0.045, 0.124, 0.034);
      stud(s * 1.231, y, depth + 0.065);
    }
    cast(f.rubber, x, 0.406, depth + 0.031, width * 0.62, 0.336, 0.018);
    for (let i = 0; i < 8; i++) {
      cast(f.edge, x, 0.263 + i * 0.04, depth + 0.049, width * 0.59, 0.014, 0.037).rotation.x = 0.45;
    }
    // Solid coordinates are relative to the centre of the W6 plant piece.
    pb.solid(2 - depth - (s > 0 ? 0.117 : 0.067), 0, -4 + x - width / 2, 1.94, 2.432, -4 + x + width / 2);
  }
  pb.solid(1.53, 0, -5.18, 1.94, 0.442, -2.82);
  pb.solid(1.5, 2.285, -5.18, 1.94, 3.4, -2.82);
  // A group of knife-switch housings and four breakers wraps around the turn.
  for (let i = 0; i < 4; i++) {
    const x = 1.45 + 0.163 * i;
    cast(f.iron, x, 1.462, 0.679, 0.128, 0.323, 0.025, 0.01);
    cast(f.rubber, x, 1.444, 0.695, 0.064, 0.17, 0.023);
    cast(f.edge, x, i === 2 ? 1.397 : 1.49, 0.728, 0.081, 0.026, 0.054, 0.007).rotation.x = i === 2 ? 0.41 : -0.41;
    cast(f.brass, x, 1.572, 0.695, 0.093, 0.037, 0.008);
  }
  cast(f.iron, 2.121, 1.071, 0.692, 0.074, 0.225, 0.035, 0.012);
  cast(f.edge, 2.121, 1.071, 0.73, 0.021, 0.158, 0.044, 0.006);
  return frame;
}
