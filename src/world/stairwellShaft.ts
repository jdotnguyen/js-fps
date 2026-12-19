import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { lobbyPaint } from './stairwellDetail.ts';
import type { Vec3 } from './kit/types.ts';
import { slab } from './kit/shapes.ts';
import { beamMaterial } from './stairwellAir.ts';

type Finish = ReturnType<typeof lobbyPaint> & {
  dark: THREE.Material;
  steel: THREE.Material;
  rust: THREE.Material;
  own: Parameters<typeof lobbyPaint>[1];
};

export const workLamp: { pos: Vec3; target: Vec3 } = {
  pos: [-1.23, 27.19, 1.31], target: [2.18, 21.58, -1.4],
};

/**
 * Keep a single draw per finish, but order the fixed parts by height. Each
 * shadow spot sees only a few landings. Clip its draw to the first and last
 * intersecting bands, using the full bounds of every part (including pipes
 * crossing several decks). The colour pass always gets the whole mesh.
 */
export function shaftBatch(parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh {
  if (parts.length < 8 || material.transparent) return new THREE.Mesh(mergeGeometries(parts), material);
  const bands = new Map<number, { box: THREE.Box3; parts: THREE.BufferGeometry[]; start: number; end: number }>();
  for (const part of parts) {
    part.computeBoundingBox();
    const box = part.boundingBox!;
    const key = Math.floor(box.min.y / 2);
    let band = bands.get(key);
    if (!band) {
      band = { box: new THREE.Box3(), parts: [], start: 0, end: 0 };
      bands.set(key, band);
    }
    band.box.union(box);
    band.parts.push(part);
  }
  const ordered = [...bands.values()].sort((a, b) => a.box.min.y - b.box.min.y);
  let count = 0;
  const geometry = mergeGeometries(ordered.flatMap(band => {
    band.start = count;
    for (const g of band.parts) count += g.index?.count ?? g.getAttribute('position').count;
    band.end = count;
    return band.parts;
  }));
  const mesh = new THREE.Mesh(geometry, material);
  if (ordered.length < 3) return mesh;
  const ranges = ordered.map(({ box, start, end }) => ({ box, start, end }));
  const clip = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  mesh.onBeforeShadow = (_renderer, _object, _camera, lightCamera) => {
    clip.multiplyMatrices(lightCamera.projectionMatrix, lightCamera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(clip, lightCamera.coordinateSystem, lightCamera.reversedDepth);
    let start = count, end = 0;
    for (const range of ranges) {
      if (!frustum.intersectsBox(range.box)) continue;
      start = Math.min(start, range.start);
      end = range.end;
    }
    geometry.setDrawRange(start, Math.max(0, end - start));
  };
  mesh.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
  return mesh;
}

/** Merge only the fixed steel in one section. The four breakaway flights each keep
 * their own local frame and the lamp lenses keep their individual circuits. */
export function batchStructure(group: THREE.Group): void {
  const batches = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh ||
        !child.geometry.index || child.material.transparent || child.name) continue;
    const batch = batches.get(child.material) ?? [];
    batch.push(child);
    batches.set(child.material, batch);
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map(mesh => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const merged = shaftBatch(pieces, material);
    merged.castShadow = meshes.some(mesh => mesh.castShadow);
    merged.receiveShadow = true;
    group.remove(...meshes);
    group.add(merged);
    for (const g of new Set(meshes.map(mesh => mesh.geometry))) g.dispose();
    for (const g of pieces) g.dispose();
  }
}

/** Wall engineering and the two inspection galleries. Keep the centre of the
 * west face of the stair open, especially across the line of the work light. */
export function dressShaft(root: THREE.Group, m: Finish, posts: THREE.Matrix4[], lens: THREE.MeshStandardMaterial) {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function add(mat: THREE.Material, g: THREE.BufferGeometry) {
    const pieces = batches.get(mat) ?? [];
    pieces.push(g);
    batches.set(mat, pieces);
  }
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(mat, slab(w, h, d, 1, 5).translate(x, y, z));
  function rod(mat: THREE.Material, x: number, y: number, z: number, r: number, length: number, axis = 'y', sides = 10) {
    const g = new THREE.CylinderGeometry(r, r, length, sides);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    add(mat, g.translate(x, y, z));
  }
  function tube(mat: THREE.Material, r: number, points: Vec3[]) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(mat, new THREE.TubeGeometry(curve, points.length * 3, r, 8));
  }

  // Paired insulated supply / return trunks. Stagger the joints so the seams
  // run into the service bands, outside the viewing slots on 04 and 07.
  for (const [x, z, radius, offset] of [[-4.52,-4.36,0.32,0], [-4.96,-3.84,0.2,1.2],
    [-4.53,5.45,0.33,0.8], [5.57,5.46,0.26,0.4], [-5.51,3.25,0.22,1.6]] as const) {
    rod(m.ivory, x, 20, z, radius, 32, 'y', 24);
    for (let y = 4.48 + offset; y < 36; y += 4) {
      rod(m.rust, x, y, z, radius + 0.048, 0.12, 'y', 20);
      for (const sign of [-1, 1]) rod(m.ivory, x, y + sign * 0.05, z, radius + 0.065, 0.072, 'y', 20);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        rod(m.dark, x + Math.cos(a) * (radius + 0.037), y, z + Math.sin(a) * (radius + 0.037), 0.022, 0.228, 'y', 6);
      }
    }
  }
  const copper = m.own(m.rail.clone());
  copper.color.setHex(0xb9683e);
  copper.roughness = 0.33;
  copper.metalness = 0.55;
  for (let level = 1; level <= 7; level++) {
    const base = level * 4;
    // Riveted diagonal webs against the blind walls. The spans nearest the player
    // run below the walking surface, clear of the bay approaches.
    for (const x of [-2, 2]) {
      const sign = (level + (x > 0 ? 1 : 0)) % 2 ? 1 : -1;
      if (level === 7 && x > 0) continue;
      add(m.dark, slab(5.48, 0.234, 0.15).rotateZ(sign * Math.PI / 4).translate(x, base + 2, 5.715));
      for (const side of [-1, 1]) {
        add(m.steel, slab(5.44, 0.026, 0.204).translate(0, side * 0.111, 0)
          .rotateZ(sign * Math.PI / 4).translate(x, base + 2, 5.715));
        const px = x + side * 1.824, py = base + 2 + side * sign * 1.81;
        box(m.dark, px, py, 5.593, 0.35, 0.35, 0.072);
        for (const dx of [-0.1, 0.1]) for (const dy of [-0.1, 0.1]) {
          rod(m.steel, px + dx, py + dy, 5.541, 0.029, 0.043, 'z', 6);
        }
      }
    }
    add(m.dark, slab(0.17, 0.244, 5.52).rotateX((level % 2 ? 1 : -1) * Math.PI / 4)
      .translate(-5.59, base + 2, 2));
    box(m.dark, -5.81, base + 0.07, 0, 0.21, 0.24, 11.96);
    box(m.dark, 0, base + 0.065, 5.83, 11.94, 0.22, 0.18);
    for (const dy of [-0.128, 0, 0.128]) {
      rod(copper, 0.15, base + 3.31 + dy, -5.87, 0.038, 5.8, 'x');
      rod(copper, 5.897, base + 1.1 + dy, -0.8, 0.035, 4.8, 'z');
    }
    for (const z of [-2.82, -1.56, -0.3, 1.02]) {
      box(m.dark, 5.895, base + 1.1, z, 0.109, 0.456, 0.074);
      for (const dy of [-0.192, 0.192]) rod(m.steel, 5.825, base + 1.1 + dy, z, 0.018, 0.04, 'x', 6);
    }
    // The upper service decks get green collars as the Conservatory draws nearer.
    for (const x of [-3.47, -0.52]) {
      box(level > 5 ? m.enamel : m.blue, x, base + 1.33, -5.8, 0.173, 2.66, 0.19);
      for (let n = 0; n < 6; n++) rod(m.steel, x, base + 0.19 + n * 0.45, -5.69, 0.024, 0.042, 'z', 6);
    }
    box(m.dark, -2, base + 2.66, -5.77, 3.12, 0.185, 0.19);
    // Bolted triangular knees beneath each landing.
    for (const z of [-3.39, 1.68]) {
      const y = base + (z > 0 ? 2 : 0);
      const side = z > 0 ? 1 : -1;
      add(m.dark, slab(0.152, 0.16, 1.52).rotateX(-side * 0.71).translate(1.02, y - 0.61, z + side * 0.55));
      box(m.steel, 0.89, y - 0.19, z, 0.055, 0.43, 0.37);
      for (const dy of [-0.31, -0.07]) for (const dz of [-0.105, 0.105]) {
        rod(m.dark, 0.844, y + dy, z + dz, 0.029, 0.06, 'x', 6);
      }
    }
  }
  // Slack service cables drape below the galleries, always outside the runner's lane.
  for (const [y, z] of [[12, -1.44], [26, 1.66]] as const) {
    for (const dz of [-0.035, 0.035]) {
      tube(m.dark, 0.028, [[-1.46,y-0.1,z+dz],[-1.32,y-0.44,z+dz],[-0.75,y-0.62+dz*3,z+dz],
        [0.39,y-0.42,z+dz],[0.95,y-0.09,z+dz]]);
    }
    box(m.dark, -0.28, y - 0.17, z, 2.67, 0.235, 0.146);
    box(m.rail, -0.28, y - 0.077, z, 2.68, 0.051, 0.161);
    for (const x of [-1.33, 0.68]) {
      add(m.dark, slab(0.15, 0.148, 2.2).rotateX(z > 0 ? 0.6 : -0.6).translate(x, y - 0.76, z + (z > 0 ? 1 : -1)));
    }
  }
  // Clamp shoes under the tubular handrails. Shared batch, including the stair posts.
  for (const transform of posts) {
    const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(transform);
    const foot = y - 0.51 * transform.elements[5];
    box(m.dark, x, foot + 0.02, z, 0.121, 0.04, 0.147);
    rod(m.rail, x, foot + 0.068, z, 0.043, 0.084);
  }
  // Return the tubes around the centre of each switchback. Both returns remain
  // anchored to the landing when the flight on the east side breaks loose.
  for (let i = 1; i < 16; i++) {
    const south = i % 2 === 1;
    const z = south ? 1.6 : -3.2;
    for (const [h, r] of [[1.02, 0.036], [0.52, 0.019]] as const) {
      add(m.rail, new THREE.TorusGeometry(0.26, r, 8, 14, Math.PI)
        .rotateX((south ? 1 : -1) * Math.PI / 2).translate(3.5, i * 2 + h, z));
    }
  }

  // Mains work lamp clamped to the upper gallery. Its beam cuts across 6A.
  const at = new THREE.Vector3(...workLamp.pos);
  const axis = new THREE.Vector3(...workLamp.target).sub(at).normalize();
  const align = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  function barrel(mat: THREE.Material, radius: number, length: number, offset: number) {
    add(mat, new THREE.CylinderGeometry(radius, radius, length, 24).translate(0, offset, 0)
      .applyQuaternion(align).translate(at.x, at.y, at.z));
  }
  barrel(m.dark, 0.21, 0.39, -0.215);
  barrel(m.rail, 0.222, 0.23, -0.214);
  barrel(m.steel, 0.235, 0.078, -0.05);
  barrel(lens, 0.193, 0.035, -0.005);
  for (const dx of [-0.098, 0, 0.098]) {
    add(m.dark, new THREE.BoxGeometry(0.014, 0.016, 0.4).translate(dx, 0.033, 0)
      .applyQuaternion(align).translate(at.x, at.y, at.z));
  }
  box(m.dark, -1.38, 27.14, 1.64, 0.16, 0.42, 0.132);
  tube(m.dark, 0.019, [[-1.45,27.46,1.48],[-1.62,27.42,1.57],[-1.68,26.69,1.63],[-1.54,26.2,1.77]]);
  for (const [mat, parts] of batches) {
    const mesh = shaftBatch(parts, mat);
    mesh.receiveShadow = true;
    root.add(mesh);
    for (const g of parts) g.dispose();
  }
  const haze = m.own(beamMaterial(0xb4d9f6));
  const cone = new THREE.CylinderGeometry(0.17, 1.76, 6.6, 32, 1, true);
  const beam = new THREE.Mesh(cone.rotateX(Math.PI).translate(0, 3.33, 0), haze);
  beam.position.copy(at);
  beam.quaternion.copy(align);
  beam.userData.noShadow = true;
  root.add(beam);
  return haze.uniforms.power!;
}
