import * as THREE from 'three';
import { clamp01, fbm, hash2, smoothstep } from '../../render/tex/noise.ts';

// Overlapping bare areas in the same centimetre frame as the hair roots.
// The largest one runs from the crown down the exposed temple.
const patches = [
  [7, 30, 8, 7], [10, 15, 9, 14], [17, 24, 7, 9], [6, 1, 7, 7], [17, 8, 5, 6],
  [-26, 12, 6, 10], [-21, 21, 5, 6], [-17, -4, 8, 9], [-6, -14, 9, 6],
] as const;

/** Height, inflammation, raised crust and dark follicle pits share one sample. */
export function scalpTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size + 0.5) / size;
    const v = (Math.floor(i / size) + 0.5) / size;
    const x = (u - 0.5) * 88;
    const z = (v - 0.5) * 88;
    const grain = fbm(u, v, 33, 40, 3, 58);
    const warp = fbm(u, v, 9, 10, 4, 37) - 0.5;
    let distance = Infinity;
    for (const [cx, cz, rx, rz] of patches) {
      const dx = (x - cx + 6 * warp) / rx;
      const dz = (z - cz + 3 * grain) / rz;
      distance = Math.min(distance, dx * dx + dz * dz);
    }
    const edge = Math.sqrt(distance) + warp * 0.52 + (grain - 0.5) * 0.38;
    // Leave islands of bruised skin between the raw patches, especially
    // across the crown that turns towards the player on release.
    const mottling = fbm(u + 0.09 * warp, v, 14, 11, 3, 75);
    const bruise = smoothstep(0.58, 0.28, mottling);
    const flare = smoothstep(1.48, 0.76, edge + 0.24 * bruise);
    const rim = smoothstep(0.32, 0.86, edge) * smoothstep(1.2, 0.95, edge);
    const crust = (rim + 0.25 * flare * bruise) * smoothstep(0.38, 0.69, grain);

    // Jitter individual follicles so the broken roots thin out unevenly.
    let pit = 0, swelling = 0;
    if (flare > 0) {
      const sx = x / 3.6, sz = z / 3.6;
      const cellX = Math.floor(sx), cellZ = Math.floor(sz);
      const dx = sx - cellX - 0.22 - 0.56 * hash2(cellX, cellZ, 18);
      const dz = sz - cellZ - 0.22 - 0.56 * hash2(cellX, cellZ, 89);
      const radius = hash2(cellX, cellZ, 27);
      const d = Math.sqrt(dx * dx + dz * dz) / (0.12 + 0.4 * radius);
      pit = flare * smoothstep(0.8, 0.14, d);
      swelling = flare * smoothstep(1.15, 0.54, d);
    }
    const height = 0.5 + flare * (grain - 0.65) * 0.42 + 0.29 * crust + 0.22 * swelling - 0.52 * pit;
    data[4 * i] = 255 * clamp01(height);
    data[4 * i + 1] = 255 * flare * (0.54 + 0.46 * grain) * (1 - 0.55 * bruise);
    data[4 * i + 2] = 255 * clamp01(crust);
    data[4 * i + 3] = 255 * clamp01(pit + 0.36 * flare * bruise);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Project the fitted mesh into the hair frame before skinning so the damage
 * follows the head without sliding over the surface or splitting at UV seams. */
export function scalpProjection(mesh: THREE.SkinnedMesh, face: THREE.Object3D): THREE.Matrix4 {
  const head = mesh.skeleton.bones.findIndex(bone => bone === face.parent);
  if (head < 0) throw new Error('The stairwell face must be attached to the Stalker head joint');
  face.updateMatrix();
  return face.matrix.clone().invert().multiply(mesh.skeleton.boneInverses[head]!).multiply(mesh.bindMatrix);
}
