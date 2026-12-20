import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import type { AoMergeBuilder } from './merge.ts';
import { displayPrint } from './wallDisplay.ts';

type Builder = Pick<AoMergeBuilder, 'add'>;
const PI = Math.PI;
const local = (f: THREE.Matrix4, ...args: Parameters<typeof at>) => f.clone().multiply(at(...args));

/** A press-formed skin with clipped shoulders and a rolled perimeter. Local +Z is the finished face. */
export function doorPlate(w: number, h: number, depth: number, cut: number, bevel = 0.003) {
  const s = new THREE.Shape();
  const x = w / 2 - bevel, y = h / 2 - bevel;
  s.moveTo(-x + cut, -y);
  s.lineTo(x - cut, -y); s.lineTo(x, -y + cut); s.lineTo(x, y - cut);
  s.lineTo(x - cut, y); s.lineTo(-x + cut, y); s.lineTo(-x, y - cut);
  s.lineTo(-x, -y + cut); s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: depth - bevel * 2, bevelSegments: 1, bevelSize: bevel, bevelThickness: bevel,
  }).translate(0, 0, bevel - depth / 2);
}

/** Shared brushed faces use one metre UVs on the formed panels and a softer reflected edge. */
function finish(name: string, color: number, roughness: number, metalness: number) {
  const mat = new THREE.MeshStandardMaterial({ name, color, roughness, metalness });
  // A trace of indirect light keeps the edges readable below the recessed header.
  mat.emissive.copy(mat.color).multiplyScalar(0.018);
  return mat;
}

export const nickel = finish('door-nickel', 0xa8aca3, 0.43, 0.58);
export const teal = finish('door-slate-enamel', 0x396566, 0.55, 0.22);
export const brassTrim = finish('door-brass', 0xc79d5f, 0.39, 0.61);
let brushed = false;
export function doorFinishes() {
  if (!brushed) {
    const rng = new Rng('lift-brushing');
    const width = 512, height = 512;
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
      let grain = rng.range(0, 25);
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (rng.chance(0.023)) grain = rng.range(0, 24);
        const g = grain + rng.range(0, 13);
        data[i] = data[i + 1] = data[i + 2] = 250 - g;
        data[i + 3] = 255;
      }
    }
    for (let i = 0; i < 370; i++) {
      const x = rng.int(0, width - 1), y = rng.int(0, height - 1), n = rng.int(2, 26);
      const slope = rng.range(-0.36, 0.36);
      const value = rng.chance(0.5) ? 255 : rng.int(120, 204);
      for (let u = 0; u < n; u++) {
        const index = (((y + height + Math.round(u * slope)) % height) * width + (x + u) % width) * 4;
        data[index] = data[index + 1] = data[index + 2] = value;
      }
    }
    const map = new THREE.DataTexture(data, width, height);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    for (const mat of [nickel, brassTrim, teal]) mat.map = mat.roughnessMap = map;
    brushed = true;
  }
}

export function fixing(b: Builder, f: THREE.Matrix4, metal: THREE.Material, dark: THREE.Material, r = 0.011) {
  b.add(new THREE.CylinderGeometry(r, r * 1.19, 0.005, 8), metal, local(f, 0, 0, 0.002, PI / 2));
  b.add(new THREE.CircleGeometry(r * 0.52, 6), dark, local(f, 0, 0, 0.005));
}

/** The recessed plate is a single shared print. No room name or access state is baked into it. */
export function equipmentPlate(b: Builder, f: THREE.Matrix4, metal: THREE.Material, dark: THREE.Material) {
  const stamp = displayPrint('door-rating', 512, 176, c => {
    c.fillStyle = '#18272a'; c.fillRect(0, 0, 512, 176);
    c.fillStyle = '#e8debf';
    c.font = 'bold 43px monospace'; c.fillText('TAG', 34, 64);
    c.fillRect(32, 81, 441, 3);
    c.font = 'bold 26px monospace'; c.fillText('PRESSURE SEAL', 35, 125);
    c.fillStyle = '#efb04b';
    for (let i = 0; i < 3; i++) c.fillRect(395 + 30 * i, 33, 16, 28);
    c.fillStyle = '#b2beba';
    for (let i = 0; i < 37; i++) c.fillRect(258 + 6 * i, 102, 1 + (i * 13 % 4), 33);
  });
  b.add(doorPlate(0.254, 0.097, 0.009, 0.009), metal, f);
  b.add(new THREE.PlaneGeometry(0.224, 0.081), stamp, local(f, 0, 0, 0.005));
  for (const s of [-1, 1]) b.add(new THREE.CircleGeometry(0.004, 8), dark, local(f, s * 0.118, 0, 0.005));
}

/** Shallow return-ended grip and ferrules stay inside the 14 cm half-depth of a closed slide. */
function grabRail(b: Builder, f: THREE.Matrix4, metal: THREE.Material, dark: THREE.Material) {
  b.add(doorPlate(0.712, 0.098, 0.009, 0.021), dark, f);
  for (const side of [-1, 1]) {
    const x = side * 0.308;
    b.add(doorPlate(0.071, 0.083, 0.012, 0.012), metal, local(f, x, 0, 0.007));
    b.add(rounded(0.036, 0.033, 0.043, 0.008, 1), metal, local(f, x, 0, 0.025));
    for (const j of [-1, 1]) fixing(b, local(f, x, j * 0.03, 0.014), metal, dark, 0.006);
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.019, 12), metal, local(f, side * 0.204, 0, 0.039, 0, 0, PI / 2));
    b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 12), dark, local(f, side * 0.19, 0, 0.039, 0, 0, PI / 2));
  }
  b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.642, 12), metal, local(f, 0, 0, 0.039, 0, 0, PI / 2));
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.393, 12), metal, local(f, 0, 0, 0.039, 0, 0, PI / 2));
}

/** Local +Z faces the viewer, side is relative to that face. Reuse the original palette on split doors. */
export function pressureFace(b: Builder, f: THREE.Matrix4, side: number, panel: THREE.Material,
  metal: THREE.Material, dark: THREE.Material, hazard: THREE.Material, port: boolean) {
  const put = (x: number, y: number, z: number) => local(f, x, y, z);
  // Pressings sit either side of the crossbar. The upper pressing stops short of any inspection port.
  for (const [cy, h] of [[-0.35, 0.976], [0.778, 0.703]] as const) {
    if (cy > 0 && port) continue;
    b.add(doorPlate(0.828, h, 0.008, 0.074), dark, put(side * 0.026, cy, 0.073));
    b.add(doorPlate(0.8, h - 0.028, 0.013, 0.064, 0.005), panel, put(side * 0.026, cy, 0.079));
  }
  b.add(doorPlate(0.918, 0.195, 0.017, 0.024), metal, put(side * 0.029, -1.019, 0.076));
  for (const s of [-1, 1]) {
    b.add(slab(0.816, 0.007, 0.003), dark, put(side * 0.029, -1.019 + s * 0.048, 0.085));
    for (const y of [-1.077, -0.961]) fixing(b, put(side * 0.029 + s * 0.426, y, 0.085), metal, dark, 0.008);
  }
  b.add(slab(0.013, 2.32, 0.011), metal, put(-side * 0.459, 0, 0.092));
  b.add(slab(0.01, 2.34, 0.012), dark, put(-side * 0.492, 0, 0.09));
  b.add(doorPlate(0.044, 0.15, 0.014, 0.006), hazard, put(-side * 0.471, 0.195, 0.099));
  for (const y of [0.148, 0.242]) b.add(new THREE.CircleGeometry(0.005, 8), dark, put(-side * 0.471, y, 0.107));
  if (!port) {
    grabRail(b, put(side * 0.022, 0.295, 0.078), metal, dark);
    equipmentPlate(b, put(side * 0.09, 0.742, 0.09), metal, dark);
  }
}

/** Rounded upper return on the outside face of a jamb, beyond the clear two-metre opening. */
function arch(inner: number, outer: number, depth: number) {
  const path = new THREE.Shape();
  const trace = (offset: number, side: number) => {
    const x = 1 + offset, top = 2.4 + offset;
    path.lineTo(side * x, 2.321);
    path.quadraticCurveTo(side * x, top, side * 0.921, top);
    path.lineTo(-side * 0.921, top);
    path.quadraticCurveTo(-side * x, top, -side * x, 2.321);
    path.lineTo(-side * x, 0.03);
  };
  path.moveTo(-1 - outer, 0.03);
  trace(outer, -1);
  path.lineTo(1 + inner, 0.03);
  trace(inner, 1);
  path.closePath();
  return new THREE.ExtrudeGeometry(path, {
    depth, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 5,
  });
}

/** The floor track and two lips are outside the swept section of the slide. */
export function doorCasing(b: Builder, f: THREE.Matrix4, metal: THREE.Material, dark: THREE.Material) {
  const put = (x: number, y: number, z: number) => local(f, x, y, z);
  b.add(arch(0.006, 0.057, 0.015), dark, put(0, 0, 0.299));
  b.add(arch(0.017, 0.037, 0.016), metal, put(0, 0, 0.306));
  for (const s of [-1, 1]) {
    const x = s * 1.16;
    b.add(slab(0.015, 2.37, 0.019), metal, put(s * 1.28, 1.221, 0.3));
    b.add(doorPlate(0.255, 0.154, 0.022, 0.024), metal, put(x, 0.117, 0.314));
    for (let i = 0; i < 3; i++) {
      b.add(new THREE.BoxGeometry(0.168, 0.009, 0.005), dark, put(x, 0.09 + i * 0.029, 0.325));
    }
    for (const y of [0.419, 2.135]) {
      b.add(doorPlate(0.143, 0.076, 0.012, 0.014), metal, put(x, y, 0.317));
      for (const dx of [-0.044, 0.044]) fixing(b, put(x + dx, y, 0.324), metal, dark);
    }
    // The return has a recessed track each side of the leaf pocket.
    b.add(slab(0.01, 2.376, 0.03), dark, put(s * 1.004, 1.211, 0.161));
    b.add(slab(0.012, 2.376, 0.013), metal, put(s * 1.005, 1.211, 0.186));
    for (const u of [0.9, 0.34]) fixing(b, put(s * u, 0.024, 0.232).multiply(at(0, 0, 0, -PI / 2)), metal, dark);
  }
  b.add(slab(1.983, 0.005, 0.129), metal, put(0, 0.021, 0.205));
  for (const z of [0.159, 0.185, 0.259]) b.add(slab(1.97, 0.003, 0.008), dark, put(0, 0.024, z));
}

/** Leave the original reader coordinates and finger target intact. The trim surrounds the LCD. */
export function accessReader(b: Builder, f: THREE.Matrix4, w: number, h: number, metal: THREE.Material, dark: THREE.Material) {
  const put = (x: number, y: number, z: number) => local(f, x, y, z);
  for (const s of [-1, 1]) {
    b.add(rounded(0.034, h + 0.01, 0.029, 0.005, 1), metal, put(s * (w / 2 + 0.019), 0, 0));
    b.add(new THREE.BoxGeometry(0.006, h, 0.008), dark, put(s * (w / 2 + 0.003), 0, 0.002));
    b.add(doorPlate(w + 0.072, 0.05, 0.03, 0.012), metal, put(0, s * (h / 2 + 0.026), 0));
    b.add(new THREE.BoxGeometry(w + 0.012, 0.006, 0.009), dark, put(0, s * (h / 2 + 0.003), 0.002));
    for (const u of [-1, 1]) fixing(b, put(0.108 * u, s * (h / 2 + 0.026), 0.016), metal, dark, 0.008);
  }
  b.add(doorPlate(0.19, 0.068, 0.019, 0.011), dark, put(0, -h / 2 - 0.083, 0.005));
  for (let i = -3; i <= 3; i++) {
    b.add(new THREE.BoxGeometry(0.009, 0.037, 0.005), metal, put(i * 0.019, -h / 2 - 0.084, 0.016));
  }
  b.add(new THREE.BoxGeometry(0.116, 0.01, 0.004), dark, put(0, h / 2 + 0.024, 0.016));
}

/** Valve with a keyed spindle and six cast spokes. All fittings rise with the bulkhead. */
export function handwheel(b: Builder, f: THREE.Matrix4, metal: THREE.Material, dark: THREE.Material) {
  const spindle = (r: number, length: number, z: number, mat: THREE.Material, sides = 16) =>
    b.add(new THREE.CylinderGeometry(r, r, length, sides), mat, local(f, 0, 0, z, PI / 2));
  spindle(0.113, 0.027, 0.13, dark);
  spindle(0.094, 0.018, 0.149, metal);
  spindle(0.047, 0.054, 0.178, dark);
  b.add(new THREE.TorusGeometry(0.255, 0.025, 8, 36), metal, local(f, 0, 0, 0.198));
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3;
    const spoke = local(f, 0, 0, 0, 0, 0, a);
    b.add(new THREE.CylinderGeometry(0.012, 0.022, 0.21, 7), metal, local(spoke, 0, 0.149, 0.198));
    fixing(b, local(spoke, 0, 0.074, 0.159), metal, dark, 0.009);
  }
  spindle(0.063, 0.04, 0.203, metal);
  spindle(0.038, 0.008, 0.225, dark);
  spindle(0.026, 0.016, 0.235, metal, 6);
}
