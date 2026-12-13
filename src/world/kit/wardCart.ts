import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, MergeBuilder } from './geom.ts';
import { slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

// The shared instrument cart can use this trim without importing the whole ward.
const nickel = new THREE.MeshStandardMaterial({ color: 0xd5dedb, roughness: 0.35, metalness: 0.5 });
nickel.userData.flat = true;

// Moving props bypass the room merge. Batch the frame with its ferrules,
// wheel hubs and grip before the whole thing becomes a single moving group.
export function finishWardCart(pb: PieceBuilder, m: Materials, w: number, d: number, top: number, shelf: number) {
  const batch = new MergeBuilder();
  for (const mesh of pb.object.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    mesh.updateMatrix();
    batch.add(mesh.geometry, mesh.material, mesh.matrix);
  }
  pb.object.clear();
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
    for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) {
      batch.add(new THREE.CylinderGeometry(0.023, 0.023, 0.037, 12), nickel, at(x, 0.04, z, Math.PI / 2));
      for (const y of [0.114, shelf - 0.034, top - 0.043]) {
        batch.add(new THREE.CylinderGeometry(0.024, 0.022, 0.038, 10), nickel, at(x, y, z));
      }
    }
  }
  for (const side of [-1, 1]) {
    batch.add(slab(w, 0.013, 0.004), nickel, at(0, top + 0.016, side * d / 2));
    batch.add(slab(w - 0.05, 0.019, 0.012), nickel, at(0, shelf - 0.022, side * (d / 2 - 0.02)));
  }
  batch.add(new THREE.CylinderGeometry(0.019, 0.019, d - 0.162, 10), m.rubber, at(w / 2 + 0.06, top - 0.02, 0, Math.PI / 2));
  pb.object.add(...batch.build('ward-cart').children.slice());
}
