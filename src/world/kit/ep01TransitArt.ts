import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, MergeBuilder } from './geom.ts';
import { withVertexColors } from './merge.ts';
import { PieceBuilder, transformBox, type PieceDef } from './types.ts';

// Take only the static architecture from the return visit. Each room gets
// its own palette cache key so neither the other room nor the return trip
// can switch these lights. World materials still come from the level.
export function stationAssembly(pb: PieceBuilder, rng: Rng, materials: Materials) {
  const m: Materials = Object.create(materials);
  function mount(piece: PieceDef, x = 0, y = 0, z = 0, yaw = 0) {
    const part = piece.generate({}, rng, m);
    const matrix = at(x, y, z, 0, yaw);
    part.object.applyMatrix4(matrix);
    pb.object.add(part.object);
    for (const box of part.colliders) {
      const placed = transformBox(box, matrix);
      pb.solid(...placed.min, ...placed.max, part.surfaces.find(s => s.box === box)?.material);
    }
    return part.object;
  }
  return { m, mount };
}

// The level tints a slot's own diffuser black on the very frame that the
// lights go out. Let the printed faces, wet reflections and indirect light
// read that same diffuser just before drawing, including the room's AO copy.
// Polling on a game tick would leave a bright frame at each cut.
export function wireStation(pb: PieceBuilder, lamp: THREE.MeshStandardMaterial, sky?: THREE.MeshStandardMaterial) {
  const lenses = new MergeBuilder();
  const remove: THREE.Mesh[] = [];
  const linked = new Set<THREE.MeshStandardMaterial>();
  const base = lamp.emissiveIntensity;
  pb.object.updateMatrixWorld(true);
  pb.object.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const mat = mesh.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || !mat.emissive.getHex()) return;
    if (mat === lamp || mat === sky) {
      delete mat.userData.glow;
      lenses.add(mesh.geometry, mat, mesh.matrixWorld);
      remove.push(mesh);
      return;
    }
    if (linked.has(mat)) return;
    linked.add(mat);
    delete mat.userData.glow;
    const intensity = mat.emissiveIntensity;
    for (const paint of [mat, withVertexColors(mat)]) {
      if (!(paint instanceof THREE.MeshStandardMaterial)) continue;
      paint.onBeforeRender = () => {
        paint.emissiveIntensity = lamp.emissive.getHex() ? intensity * lamp.emissiveIntensity / base : 0;
      };
    }
  });
  for (const mesh of remove) mesh.removeFromParent();
  pb.dynamic(lenses.build('terminal-lenses'));
}
