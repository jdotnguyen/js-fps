import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import type { AoMergeBuilder } from './merge.ts';
import { slab } from './shapes.ts';

/** A tall inspection port on each leaf. The two centres of its rounded ends are leaf-local. */
function port(r: number) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0.72, r, 0, Math.PI, false);
  shape.lineTo(-r, -0.32);
  shape.absarc(0, -0.32, r, Math.PI, 2 * Math.PI, false);
  shape.closePath();
  return shape;
}

function steelPlate(shape: THREE.Shape, hole: number, depth: number) {
  shape.holes.push(port(hole));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
}

export function observationLeaf(mb: AoMergeBuilder, side: number, m: Materials, back: THREE.Material): void {
  for (const face of [-1, 1]) {
    const plate = new THREE.Shape();
    plate.moveTo(-0.5, -1.2);
    plate.lineTo(0.5, -1.2);
    plate.lineTo(0.5, 1.2);
    plate.lineTo(-0.5, 1.2);
    plate.closePath();
    mb.add(steelPlate(plate, 0.168, 0.07), face > 0 ? m.paintBone : back, at(0, 0, face > 0 ? 0 : -0.07));
    mb.add(steelPlate(port(0.218), 0.161, 0.029), m.steelScratched, at(0, 0, face > 0 ? 0.07 : -0.099));
    mb.add(steelPlate(port(0.164), 0.152, 0.096), m.rubber, at(0, 0, face > 0 ? 0 : -0.096));
    for (const x of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.011, 6), m.steelDark,
          at(x * 0.19, -0.32 + (1.04 * i) / 6, face * 0.103, Math.PI / 2));
      }
      for (const a of [-Math.PI / 4, 0, Math.PI / 4]) {
        mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.011, 6), m.steelDark,
          at(Math.sin(a) * 0.19, (x < 0 ? -0.32 : 0.72) + x * Math.cos(a) * 0.19, face * 0.103, Math.PI / 2));
      }
      if (face > 0) mb.add(slab(0.306, 0.31, 0.009), m.paintTeal, at(x * 0.347, 0.02, 0.073));
    }
    mb.add(rounded(0.04, 2.4, 0.024, 0.007, 1), m.rubber, at(-side * 0.48, 0, face * 0.083));
    mb.add(slab(0.96, 0.085, 0.016), m.steelBrushed, at(side * 0.02, -1.15, face * 0.078));
  }
}

export function observationPane(m: Materials): THREE.Mesh {
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(port(0.16)), m.glass);
  pane.name = 'door-porthole-glass';
  pane.renderOrder = 3;
  return pane;
}
