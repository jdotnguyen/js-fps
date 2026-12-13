import * as THREE from 'three';
import { paintedDecal } from '../../render/decals.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { slab } from './shapes.ts';

export function trainWindowPosts(start: number, end: number): number[] {
  const bays = Math.max(1, Math.round((end - start) / 1.9));
  return Array.from({ length: bays + 1 }, (_, i) => start + (end - start) * i / bays);
}

/** Shared interior and exterior in car coordinates. The station never supplies the paint. */
export function trainCarTrim(len: number, doorSign: number, amber: THREE.MeshStandardMaterial, labelText: string, through = false) {
  const end = len / 2;
  const edge = end - 0.01;
  function paint(color: number, roughness = 0.46, metalness = 0.31) {
    const mat = new THREE.MeshStandardMaterial({
      name: `train-paint-${color.toString(16)}`, color, roughness, metalness, emissive: color, emissiveIntensity: 0.09,
    });
    // A small amount of reflected cabin light disappears on blackout.
    mat.onBeforeRender = () => { mat.emissiveIntensity = amber.emissive.getHex() ? 0.09 : 0; };
    return mat;
  }
  const enamel = paint(0x176875);
  const ivory = paint(0xe3d7ae);
  const brass = paint(0xc18e57, 0.32, 0.63);
  const yellow = paint(0xf5a53d);
  const iron = paint(0x596471, 0.49, 0.56);
  const bronze = paint(0x6a503c, 0.36, 0.52);
  const hide = paint(0x98572e, 0.58, 0.06);
  const parts = new MergeBuilder();
  const trim = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0) =>
    parts.add(radius ? rounded(w, h, d, radius, 1) : slab(w, h, d), mat, at(x, y, z));
  for (const side of [1, -1]) {
    const spans = side > 0 ? [[-edge, -1.08], [1.08, edge]] as const : [[-edge, edge]] as const;
    for (const [start, end] of spans) {
      const centre = (start + end) / 2;
      const length = end - start;
      trim(enamel, side * 1.517, 0.51, centre, 0.034, 0.88, length);
      trim(iron, side * 1.538, 0.114, centre, 0.052, 0.068, length);
      trim(brass, side * 1.537, 0.204, centre, 0.021, 0.026, length);
      trim(ivory, side * 1.536, 0.88, centre, 0.018, 0.021, length);
      trim(yellow, side * 1.528, 0.954, centre, 0.038, 0.054, length);
      trim(ivory, side * 1.535, 1.023, centre, 0.057, 0.088, length);
      trim(bronze, side * 1.55, 1.087, centre, 0.055, 0.054, length);
      trim(ivory, side * 1.52, 2.49, centre, 0.051, 0.47, length);
      trim(bronze, side * 1.547, 2.277, centre, 0.062, 0.063, length);
      trim(brass, side * 1.526, 2.68, centre, 0.062, 0.033, length);
      trim(enamel, side * 1.545, 2.622, centre, 0.024, 0.039, length);
      for (const z of [start + 0.147, end - 0.147]) {
        trim(bronze, side * 1.539, 0.525, z, 0.022, 0.627, 0.031);
        trim(brass, side * 1.551, 0.525, z, 0.011, 0.62, 0.013);
      }
      trim(hide, side * 1.268, 0.772, centre, 0.124, 0.511, length - 0.29, 0.06);
      trim(brass, side * 1.273, 1.032, centre, 0.068, 0.044, length - 0.3);
      for (let z = start + 0.077; z < end; z += 0.313) {
        for (const y of [0.18, 0.908, 2.568]) {
          parts.add(new THREE.CylinderGeometry(0.012, 0.015, 0.028, 6), brass,
            at(side * 1.539, y, z, 0, 0, Math.PI / 2));
        }
      }
    }
    // Match the window spacing on either side of the fixed door pocket.
    const posts = side > 0
      ? [...trainWindowPosts(-end, -1.05), ...trainWindowPosts(3.3, end)]
      : trainWindowPosts(-end, end);
    for (const post of posts) {
      const z = THREE.MathUtils.clamp(post, -end + 0.14, end - 0.14);
      if (side > 0 && Math.abs(z) < 1.2) continue;
      trim(ivory, side * 1.523, 1.68, z, 0.051, 1.21, 0.119);
      for (const sign of [-1, 1]) {
        trim(bronze, side * 1.544, 1.68, z + 0.057 * sign, 0.053, 1.19, 0.029);
        for (const y of [1.131, 2.238]) {
          parts.add(slab(0.047, 0.136, 0.031), bronze,
            at(side * 1.546, y, z + 0.097 * sign, (y > 2 ? -1 : 1) * sign * 0.77));
        }
      }
    }
    trim(enamel, side * 1.494, 2.788, 0, 0.173, 0.187, len - 0.02, 0.08);
    trim(iron, side * 1.401, 2.881, 0, 0.184, 0.102, len - 0.02, 0.05);
    trim(brass, side * 1.09, 2.53, 0, 0.052, 0.054, len - 0.29);
    const pairs = Math.max(1, Math.round((end - 1) / 1.75));
    for (let j = -pairs; j <= pairs; j++) {
      const z = j * (end - 1) / pairs;
      if (side === 1 && j === 0) continue;
      const x = side * 0.943;
      parts.add(new THREE.CylinderGeometry(0.027, 0.047, 0.426, 10), bronze, at(x, 2.442, z));
      parts.add(new THREE.CylinderGeometry(0.149, 0.219, 0.103, 16), bronze, at(x, 2.24, z));
      parts.add(new THREE.CylinderGeometry(0.208, 0.208, 0.035, 16), brass, at(x, 2.181, z));
      parts.add(new THREE.SphereGeometry(0.177, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
        .scale(1, 0.49, 1), amber, at(x, 2.168, z));
      trim(bronze, side * 1.09, 2.6, z, 0.061, 0.174, 0.077);
    }
  }
  trim(ivory, 1.514, 1.678, 2.19, 0.028, 1.21, 2.21);
  trim(iron, -1.328, 1.088, 0, 0.068, 0.098, len - 0.22);
  trim(brass, -1.295, 1.126, 0, 0.039, 0.034, len - 0.22);
  trim(iron, -1.331, 2.44, 0, 0.047, 0.308, len - 0.31);
  const bays = trainWindowPosts(-end, end).length - 1;
  const pitch = len / bays;
  for (let j = 0; j < bays; j++) {
    const z = -end + (j + 0.5) * pitch;
    trim(ivory, -1.326, 1.647, z + pitch / 2 - 0.09, 0.058, 1.217, 0.13);
    trim(brass, -1.284, 1.644, z + pitch / 2 - 0.019, 0.051, 1.221, 0.021);
    trim(enamel, -1.262, 0.537, z, 0.083, 0.412, pitch - 0.157);
  }
  trim(enamel, 1.536, 1.68, 2.2, 0.028, 0.88, 1.81, 0.012);
  for (const s of [-1, 1]) {
    trim(brass, 1.554, 1.68, 2.2 + s * 0.9, 0.028, 0.93, 0.03);
    trim(brass, 1.554, 1.68 + s * 0.442, 2.2, 0.028, 0.025, 1.8);
    for (let i = 0; i < 8; i++) trim(iron, 1.57, 1.427 + i * 0.071, 2.2 + s * 0.596, 0.056, 0.036, 0.37);
    trim(iron, 1.543, 1.24, s * 1.112, 0.065, 2.37, 0.06);
    trim(brass, 1.577, 1.24, s * 1.112, 0.018, 2.37, 0.021);
  }
  for (const [y, z] of [[1.68, 2.2], [0.553, -end + 1.03]] as const) {
    parts.add(new THREE.TorusGeometry(0.247, 0.009, 6, 32), brass, at(1.56, y, z, 0, Math.PI / 2));
    for (const s of [-1, 0, 1]) {
      trim(brass, 1.56, y + 0.045, z + s * 0.079, 0.013, 0.185, 0.012);
      parts.add(new THREE.ConeGeometry(0.024, 0.055, 6), brass, at(1.56, y + 0.142 - Math.abs(s) * 0.026, z + s * 0.079));
    }
    for (const dy of [-0.048, -0.095, -0.141]) trim(brass, 1.56, y + dy, z, 0.013, 0.012, 0.306);
  }
  if (!through) {
    // Windscreen surround and stripes on both ends.
    for (const s of [-1, 1]) {
      parts.add(rounded(0.265, 1.246, 0.035, 0.012, 1), ivory, at(s * 1.34, 1.66, -end + 0.17));
      parts.add(slab(0.037, 1.246, 0.045), bronze, at(s * 1.19, 1.66, -end + 0.17));
      parts.add(slab(3, 0.5, 0.016), enamel, at(0, 0.35, s * (end + 0.009)));
      parts.add(slab(3, 0.09, 0.016), yellow, at(0, 0.815, s * (end + 0.009)));
    }
    parts.add(slab(3 - 0.31, 0.65, 0.018), enamel, at(0, 0.43, -end + 0.153));
    parts.add(slab(3 - 0.31, 0.09, 0.018), yellow, at(0, 0.815, -end + 0.153));
    parts.add(rounded(3 - 0.34, 0.142, 0.086, 0.02, 1), ivory, at(0, 0.95, -end + 0.17));

    // The radio bulkhead has an external louvred grille.
    trim(brass, 0, 1.709, end + 0.04, 2.615, 1.209, 0.079, 0.036);
    trim(iron, 0, 1.709, end + 0.082, 2.517, 1.107, 0.054, 0.025);
    for (let i = -5; i <= 5; i++) {
      parts.add(slab(2.432, 0.029, 0.067), enamel, at(0, 1.709 + i * 0.093, end + 0.115, -0.35));
    }
  }
  const group = parts.build('line-01-livery');
  group.scale.x = doorSign;
  if (labelText && typeof document !== 'undefined') {
    const plate = paintedDecal((ctx, w, h) => {
      ctx.fillStyle = '#d09b60';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#22170f';
      ctx.font = 'bold 100px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(labelText, w / 2, h * 0.73, w - 24);
    }, 384, 128, 'train-car-' + labelText);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.153), plate);
    label.scale.x = doorSign;
    label.applyMatrix4(at(1.338, 2.485, 0, 0, -Math.PI / 2));
    group.add(label);
  }
  return group;
}
