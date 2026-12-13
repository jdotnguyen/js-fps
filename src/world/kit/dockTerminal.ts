import * as THREE from 'three';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import type { Materials } from '../../render/materials.ts';
import { ceilingHousing, oceanPane, wallFrame } from './detail.ts';
import { at, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { DOCK_WINDOW, PieceBuilder, boolParam, type PieceOutput, type PieceParams } from './types.ts';

/** One pressed rubber stud per 5 cm. Mip the relief so distant rows settle into a sheen. */
function tread(): THREE.DataTexture {
  const n = 32;
  const pixels = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / n - 0.5;
    const v = (y + 0.5) / n - 0.5;
    const dx = Math.sign(u) * Math.max(0, Math.abs(u) - 0.21);
    const dy = Math.sign(v) * Math.max(0, Math.abs(v) - 0.21);
    const r = Math.hypot(dx, dy);
    const slope = Math.max(0, 1 - Math.abs(r - 0.208) / 0.058) * 0.41;
    const normal = new THREE.Vector3(dx, dy, 0).setLength(slope);
    normal.z = 1;
    normal.normalize();
    pixels.set([128 + 127 * normal.x, 128 + 127 * normal.y, 128 + 127 * normal.z, 255], (y * n + x) * 4);
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(20, 20);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return trackAnisotropy(map);
}

// Ep01 station overhaul D3. The enamel and deck share the station's PBR maps, with
// local paint and polish so other dock areas keep their existing finishes.
function finishes(m: Materials) {
  const paint = (name: string, color: number, roughness: number) => {
    const mat = m.cleanWall.clone();
    mat.name = name;
    mat.color.setHex(color);
    mat.roughness = roughness;
    mat.metalness = 0.12;
    mat.metalnessMap = null;
    return mat;
  };
  const deck = paint('dock-deck', 0x575959, 0.39);
  deck.normalMap = tread();
  deck.normalScale.setScalar(0.68);
  deck.roughnessMap = m.rubber.roughnessMap;
  // Keep the reflection of each work light broad on the painted ceiling.
  const overhead = paint('dock-overhead', 0x827460, 0.98);
  overhead.roughnessMap = null;
  overhead.metalness = 0;
  return {
    cream: paint('dock-enamel', 0xc6ad90, 0.72),
    green: paint('dock-green', 0x315749, 0.56),
    overhead,
    ochre: paint('dock-lane', 0xe2a23b, 0.8),
    deck,
  };
}

/** A flush dark washer and a raised hex head, both batched with existing trim. */
function rivet(pb: PieceBuilder, m: Materials, x: number, y: number, z: number): void {
  pb.add(new THREE.CylinderGeometry(0.023, 0.023, 0.005, 8), m.black, at(x, y, z + 0.002, Math.PI / 2));
  pb.add(new THREE.CylinderGeometry(0.014, 0.017, 0.011, 6), m.steelDark, at(x, y, z + 0.009, Math.PI / 2));
}

/** Opaque enamel lettering on the arrivals plate, amber lit pixels on the depth readout. */
function plaque(pb: PieceBuilder, m: Materials, y: number, display: boolean): void {
  const width = display ? 2.76 : 1.66;
  const height = display ? 0.36 : 0.31;
  pb.add(rounded(width, height, 0.1, 0.029), m.steelBrushed, at(0, y, -1.697));
  pb.add(rounded(width - 0.105, height - 0.052, 0.024, 0.012), m.black, at(0, y, -1.642));
  for (const side of [-1, 1]) for (const row of [-1, 1]) {
    rivet(pb, m, side * (width / 2 - 0.035), y + row * (height / 2 - 0.055), -1.647);
  }
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = display ? 1024 : 640;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = display ? '#0e0b06' : '#1c211f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = display ? '#ff931f' : '#d9aa6e';
  ctx.font = display ? 'bold 105px Consolas, monospace' : 'bold 99px Arial, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillText(display ? 'DEPTH 3,840 M' : 'ARRIVALS', canvas.width / 2, 64, canvas.width - 52);
  if (display) {
    ctx.fillStyle = 'rgba(20,8,0,0.52)';
    for (let i = 0; i < canvas.width; i += 6) ctx.fillRect(i, 0, 1, canvas.height);
    for (let i = 0; i < canvas.height; i += 6) ctx.fillRect(0, i, canvas.width, 1);
  }
  const map = trackAnisotropy(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    name: display ? 'dock-depth' : 'dock-arrivals', map, roughness: 0.65,
    color: display ? 0x543315 : 0xd1c1ab,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: display ? 0.83 : 0.085,
  });
  mat.userData.keepUvs = true;
  const face = pb.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(width - 0.14, height - 0.07), mat));
  face.position.set(0, y, -1.625);
}

const paints = new WeakMap<Materials, ReturnType<typeof finishes>>();
function finish(m: Materials) {
  let set = paints.get(m);
  if (!set) paints.set(m, set = finishes(m));
  return set;
}

/** Clockwise rounded perimeter, shared by the cut-out, gasket and bezel. */
function contour(path: THREE.Path, x: number, y: number, r: number): void {
  path.moveTo(-x + r, y);
  path.lineTo(x - r, y);
  path.quadraticCurveTo(x, y, x, y - r);
  path.lineTo(x, -y + r);
  path.quadraticCurveTo(x, -y, x - r, -y);
  path.lineTo(-x + r, -y);
  path.quadraticCurveTo(-x, -y, -x, -y + r);
  path.lineTo(-x, y - r);
  path.quadraticCurveTo(-x, y, -x + r, y);
}

function pressureBay(pb: PieceBuilder, p: PieceParams, m: Materials, h: number): void {
  const { sill, head, width } = DOCK_WINDOW;
  const y = (head + sill) / 2;
  const outline = (path: THREE.Path, gap: number) => contour(path, width / 2 + gap, (head - sill) / 2 + gap, 0.22 + gap);
  const frame = (inner: number, outer: number | null, back: number, front: number, mat: THREE.Material) => {
    const shape = new THREE.Shape();
    if (outer === null) {
      shape.moveTo(-2, -y - 0.05);
      shape.lineTo(2, -y - 0.05);
      shape.lineTo(2, h - y + 0.05);
      shape.lineTo(-2, h - y + 0.05);
      shape.closePath();
    } else outline(shape, outer);
    const hole = new THREE.Path();
    outline(hole, inner);
    shape.holes.push(hole);
    const bevel = outer === null ? 0 : 0.005;
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: front - back, curveSegments: 7, bevelEnabled: bevel > 0,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
    });
    pb.add(g, mat, at(0, y, back));
  };
  frame(0.115, null, -1.996, -1.75, finish(m).cream);
  frame(0.005, 0.036, -1.993, -1.812, m.black);
  frame(0.036, 0.065, -1.989, -1.747, m.steelDark);
  frame(0.065, 0.144, -1.98, -1.724, m.steelBrushed);
  for (const side of [-1, 1]) {
    for (let i = -4; i <= 4; i++) rivet(pb, m, i * 0.403, y + side * 1.064, -1.719);
    for (const dy of [-0.77, -0.39, 0, 0.39, 0.77]) rivet(pb, m, side * 1.924, y + dy, -1.719);
    for (const row of [-1, 1]) rivet(pb, m, side * 1.836, y + row * 0.976, -1.719);
    rivet(pb, m, side * 1.943, h - 0.092, -1.75);
  }
  if (boolParam(p, 'depthDisplay', false)) plaque(pb, m, h - 0.224, true);
  oceanPane(pb, wallFrame(0, -1.75, 0), 4, sill, head, boolParam(p, 'flicker', false), 0.2);
}

/** Lower panels wrap the pressure bays, solid walls and both sides of the portal. */
function skirt(pb: PieceBuilder, m: Materials, x: number, width: number): void {
  pb.add(slab(width, 0.115, 0.026), m.steelDark, at(x, 0.0575, -1.733));
  pb.add(slab(width, 0.426, 0.02), finish(m).green, at(x, 0.329, -1.737));
  pb.add(slab(width, 0.013, 0.03), m.steelBrushed, at(x, 0.548, -1.734));
  for (const s of [-1, 1]) rivet(pb, m, x + s * (width / 2 - 0.048), 0.159, -1.727);
}

export function dockWall(p: PieceParams, m: Materials, h: number, window: boolean): PieceOutput {
  const pb = new PieceBuilder();
  if (window) pressureBay(pb, p, m, h);
  else {
    pb.add(slab(4, h + 0.1, 0.22), m.steelDark, at(0, h / 2, -1.886));
    for (const x of [-1, 1]) {
      pb.add(slab(1.994, 2.4, 0.032), finish(m).cream, at(x, 1.196, -1.766));
      pb.add(slab(1.994, h - 2.4, 0.032), finish(m).cream, at(x, h / 2 + 1.202, -1.766));
      for (const s of [-1, 1]) for (const y of [0.62, 1.5, 2.345, 2.46, h - 0.091]) {
        rivet(pb, m, x + 0.944 * s, y, -1.75);
      }
    }
    pb.add(slab(4, 0.014, 0.008), m.steelDark, at(0, 2.4, -1.747));
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
  }
  for (const x of [-1, 1]) skirt(pb, m, x, 1.994);
  pb.solid(-2, 0, -2, 2, h, -1.75);
  return pb.build();
}

/** Only the room-side cladding. The actual frame owns its leaves, jamb display and collision. */
export function dockPortal(m: Materials, h: number): PieceOutput {
  const pb = new PieceBuilder();
  const { cream } = finish(m);
  for (const s of [-1, 1]) {
    pb.add(slab(0.68, h, 0.018), cream, at(s * 1.66, h / 2, -1.745));
    skirt(pb, m, s * 1.66, 0.68);
  }
  pb.add(slab(2.64, h - 2.76, 0.018), cream, at(0, (h + 2.76) / 2, -1.745));
  const surround = new THREE.Shape();
  surround.moveTo(-1.36, 0);
  surround.lineTo(-1.36, 2.28);
  surround.quadraticCurveTo(-1.36, 2.79, -0.85, 2.79);
  surround.lineTo(0.85, 2.79);
  surround.quadraticCurveTo(1.36, 2.79, 1.36, 2.28);
  surround.lineTo(1.36, 0);
  surround.lineTo(1.29, 0);
  surround.lineTo(1.29, 2.28);
  surround.quadraticCurveTo(1.29, 2.72, 0.85, 2.72);
  surround.lineTo(-0.85, 2.72);
  surround.quadraticCurveTo(-1.29, 2.72, -1.29, 2.28);
  surround.lineTo(-1.29, 0);
  surround.closePath();
  pb.add(new THREE.ExtrudeGeometry(surround, { depth: 0.07, bevelSize: 0.01, bevelThickness: 0.008, bevelSegments: 1 }), m.steelDark, at(0, 0, -1.738));
  for (const side of [-1, 1]) {
    for (const y of [0.12, 0.59, 1.06, 1.53, 2, 2.32]) rivet(pb, m, side * 1.325, y, -1.66);
    for (const y of [0.63, 2.4, 3.08]) rivet(pb, m, side * 1.51, y, -1.736);
    pb.add(slab(0.125, 0.82, 0.014), m.black, at(side * 1.13, 0.55, -1.676));
    for (let i = 0; i < 4; i++) {
      pb.add(slab(0.133, 0.073, 0.008), finish(m).ochre, at(side * 1.13, 0.255 + i * 0.195, -1.665, 0, 0, side * -0.82));
    }
  }
  for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) rivet(pb, m, x, 2.756, -1.66);
  plaque(pb, m, h - 0.211, false);
  return pb.build();
}

export function dockDeck(p: PieceParams, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  pb.add(slab(4, 0.1, 4), m.black, at(0, -0.14, 0));
  for (const x of [-1, 1]) pb.add(slab(1.995, 0.1, 3.995), finish(m).deck, at(x, -0.05, 0));
  if (boolParam(p, 'lane', false)) {
    // Detector crossing. Leave the painted boundary outside the post feet.
    const { ochre } = finish(m);
    for (const side of [-1, 1]) {
      pb.add(slab(2.48, 0.004, 0.035), ochre, at(-0.32, 0.002, 1.17 + side * 0.547));
      pb.add(slab(0.043, 0.004, 1.056), ochre, at(-0.32 + side * 1.22, 0.002, 1.17));
      for (let i = -2; i <= 2; i++) {
        pb.add(slab(0.335, 0.004, 0.075), ochre, at(-0.32 + side * 0.954, 0.002, 1.17 + i * 0.163, 0, side * 0.64));
      }
    }
  }
  pb.solid(-2, -0.2, -2, 2, 0, 2, 'rubber');
  pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
  pb.nav(0, 0, 0);
  return pb.build();
}

export function dockCeiling(p: PieceParams, m: Materials, h: number): PieceOutput {
  const pb = new PieceBuilder();
  pb.add(slab(4, 0.1, 4), m.steelDark, at(0, h + 0.07, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    pb.add(slab(1.99, 0.03, 1.99), finish(m).overhead, at(x, h + 0.015, z));
    for (const u of [-0.922, 0.922]) for (const v of [-0.922, 0.922]) {
      pb.add(new THREE.CylinderGeometry(0.014, 0.014, 0.009, 6), m.steelDark, at(x + u, h - 0.004, z + v));
    }
  }
  pb.add(rounded(0.09, 0.07, 4, 0.012, 1), finish(m).cream, at(1.94, h - 0.03, 0));
  for (const x of [-1.43, -1.34, -1.25]) {
    pb.add(new THREE.CylinderGeometry(0.032, 0.032, 4, 10), m.steelDark, at(x, h - 0.065, 0, Math.PI / 2));
    for (const z of [-1.52, -0.52, 0.48, 1.48]) {
      pb.add(new THREE.CylinderGeometry(0.041, 0.041, 0.047, 10), m.steelBrushed, at(x, h - 0.065, z, Math.PI / 2));
    }
  }
  for (const z of [-1.52, -0.52, 0.48, 1.48]) {
    pb.add(slab(0.326, 0.03, 0.058), m.steelBrushed, at(-1.34, h - 0.015, z));
    for (const x of [-1.487, -1.193]) pb.add(slab(0.018, 0.091, 0.045), m.steelDark, at(x, h - 0.054, z));
    pb.add(slab(0.306, 0.015, 0.045), m.steelDark, at(-1.34, h - 0.105, z));
  }
  pb.solid(-2, h, -2, 2, h + 0.12, 2);
  if (boolParam(p, 'fixture', true)) {
    // Feed the fixture from a junction clipped to the centre conduit.
    pb.add(rounded(0.15, 0.115, 0.205, 0.016, 1), m.steelDark, at(-1.205, h - 0.065, -0.37));
    const point = (x: number, z: number) => new THREE.Vector3(x, h - 0.064, z);
    pb.add(pipe([point(-1.16, -0.37), point(-0.94, -0.37), point(-0.817, -0.287), point(-0.79, -0.1), point(-0.75, -0.018), point(-0.633, 0)], 0.02, 1, 8), m.steelDark);
    pb.add(rounded(1.42, 0.066, 0.42, 0.03, 1), m.steelBrushed, at(0, h - 0.034, 0));
    ceilingHousing(pb, m, 0, h - 0.1, 0, 0, m.steelDark);
    for (const s of [-1, 1]) {
      pb.add(slab(1.295, 0.053, 0.018), m.steelDark, at(0, h - 0.11, 0.158 * s));
      pb.add(slab(0.044, 0.053, 0.3), m.steelBrushed, at(0.628 * s, h - 0.11, 0));
    }
    pb.light([0, h - 0.1, 0], 'ceiling', 0);
  }
  return pb.build();
}
