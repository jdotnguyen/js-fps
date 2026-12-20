import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { normalFromHeight } from '../../render/tex/generators.ts';
import { at, type MergeBuilder } from './geom.ts';

type Parts = Pick<MergeBuilder, 'add'>;

// One small twill repeat for cloth seats. The station's wall and floor textures
// have panel joints or raised studs that read as hard surfaces on a cushion.
let weave: THREE.DataTexture | undefined;
export function wovenSeat(color: number): THREE.MeshStandardMaterial {
  if (!weave) {
    const side = 128;
    const rng = new Rng('seat-twill');
    const height = new Float32Array(side * side);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const warp = ((Math.floor(x / 4) + Math.floor(y / 4)) % 4) < 2;
        height[y * side + x] = 0.28 * Math.cos((warp ? x : y) * Math.PI / 2) + 0.3 * rng.next();
      }
    }
    weave = new THREE.DataTexture(normalFromHeight(height, side, 1.6), side, side);
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
    weave.repeat.setScalar(8);
    weave.generateMipmaps = true;
    weave.magFilter = THREE.LinearFilter;
    weave.minFilter = THREE.LinearMipmapLinearFilter;
    weave.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({ color, roughness: 0.84, normalMap: weave });
}

/**
 * A boxed cushion, built face up. The back uses the same pattern turned towards -Z.
 * The crown stays inside the requested thickness so existing hip marks still sit on it.
 */
export function cushion(parts: Parts, fabric: THREE.Material, welt: THREE.Material, frame: THREE.Matrix4,
  width: number, height: number, depth: number, kind: 'seat' | 'back' | 'arm' | 'panel'): void {
  const tufted = kind === 'back';
  const back = tufted || kind === 'panel';
  const arm = kind === 'arm';
  const place = back ? frame.clone().multiply(at(0, 0, 0, -Math.PI / 2)) : frame;
  const xHalf = width / 2, zHalf = (back ? height : depth) / 2, half = (back ? depth : height) / 2;
  const roll = Math.min(half * 0.63, xHalf * 0.39, zHalf * 0.34);
  const crown = Math.min(half * 0.32, back ? 0.025 : 0.018);
  const nx = tufted ? 16 : arm ? 6 : 10, nz = tufted ? 12 : 10;
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  // Round the corners in plan as well as rolling the edges in section.
  function vertex(u: number, v: number, y: number, inset: number) {
    const x = (xHalf - inset) * u, z = (zHalf - inset) * v;
    const radius = roll * 1.6 - inset;
    const dx = Math.max(0, Math.abs(x) - xHalf + roll * 1.6);
    const dz = Math.max(0, Math.abs(z) - zHalf + roll * 1.6);
    const shrink = 1 - radius / Math.max(radius, Math.hypot(dx, dz));
    pos.push(x - Math.sign(x) * dx * shrink, y, z - Math.sign(z) * dz * shrink);
    uv.push(x, z);
    return pos.length / 3 - 1;
  }

  function surface(u: number, v: number) {
    const arch = (1 - u * u) * (1 - v * v);
    let relief = arch;
    if (tufted) {
      // Two covered pulls. The four short diagonal gathers die out before the border.
      const dx = (Math.abs(u) - 0.5) * (xHalf - roll), dz = v * (zHalf - roll);
      const r2 = dx * dx + dz * dz;
      const crease = Math.abs(dx) - Math.abs(dz);
      relief -= arch * (1.65 * Math.exp(-r2 / 0.0018) + 0.32 * Math.exp(-r2 / 0.009 - crease * crease / 0.00024));
    } else if (kind === 'panel') {
      relief *= 0.72 + 0.48 * Math.exp(-14 * (v + 0.33) ** 2);
    } else if (!arm) {
      // Slight dish under the sitter and a fuller front edge.
      relief *= 1.25 - 0.44 * Math.exp(-3 * u * u - 5 * (v - 0.17) ** 2);
    }
    return half - crown + crown * relief;
  }

  const stride = nx + 1;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = 2 * i / nx - 1, v = 2 * j / nz - 1;
      const k = vertex(u, v, surface(u, v), roll);
      if (i && j) indices.push(k - stride - 1, k - 1, k, k, k - stride, k - stride - 1);
    }
  }

  // Reuse the face boundary for a continuous highlight across the shoulder and boxing.
  let rim: number[] = [];
  for (let i = 0; i < nx; i++) rim.push(i);
  for (let j = 0; j < nz; j++) rim.push(j * stride + nx);
  for (let i = nx; i > 0; i--) rim.push(nz * stride + i);
  for (let j = nz; j > 0; j--) rim.push(j * stride);
  const edge = rim.map(k => [2 * (k % stride) / nx - 1, 2 * Math.floor(k / stride) / nz - 1] as const);
  function band(y: number, inset: number) {
    const next = edge.map(([u, v]) => vertex(u, v, y, inset));
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      indices.push(rim[i]!, rim[j]!, next[i]!, next[i]!, rim[j]!, next[j]!);
    }
    rim = next;
  }
  band(half - crown - roll * 0.23, roll * 0.33);
  band(half * 0.32, 0.002);
  const seam = rim.map(k => new THREE.Vector3().fromArray(pos, k * 3));
  band(-half * 0.32, 0);
  band(-half * 0.82, roll * 0.25);
  band(-half, roll);
  const center = vertex(0, 0, -half, 0);
  for (let i = 0; i < rim.length; i++) indices.push(center, rim[i]!, rim[(i + 1) % rim.length]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  parts.add(g, fabric, place);
  // Follow the actual shoulder vertices, including the tighter corners.
  const path = new THREE.CatmullRomCurve3(seam, true);
  // Sample each knot exactly. Equal arc lengths would cut across the rounded corners.
  path.getPointAt = path.getPoint;
  path.getTangentAt = path.getTangent;
  parts.add(new THREE.TubeGeometry(path, seam.length, 0.0036, 5, true), welt, place);
  if (tufted) {
    for (const u of [-0.5, 0.5]) {
      const button = new THREE.SphereGeometry(0.016, 10, 6).scale(1, 0.58, 1);
      parts.add(button, welt, place.clone().multiply(at(u * (xHalf - roll), surface(u, 0) + 0.008, 0)));
    }
  }
}
