import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { at, boxUv, cylinderBetween, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { boolParam, PieceBuilder, strParam, type PieceDef, type PieceParams } from './types.ts';

// Four-metre bays. Wall pivots lie on the shared grid edge, with detail facing local -Z.
const half = Math.PI / 2;
const height = 3.6;
export const observation = { sill: 0.69, head: 2.77, width: 3.84 };
// Each fixture can be dimmed separately by the room's light controller.
function lampMaterial(emissive = 0xffab56, emissiveIntensity = 3.8) {
  return new THREE.MeshStandardMaterial({ color: 0, emissive, emissiveIntensity });
}
const beacon = new THREE.MeshStandardMaterial({ color: 0x720f04, roughness: 0.18 });
const bronze = new THREE.MeshStandardMaterial({ color: 0x8e5731, roughness: 0.35, metalness: 0.65 });
const enamel = new THREE.MeshStandardMaterial({ color: 0x45625a, roughness: 0.28, metalness: 0.18 });

export function fittings(pb: PieceBuilder, m: Materials) {
  function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, angle = 0) {
    pb.add(boxUv(w, h, d), mat, at(x, y, z, 0, 0, angle));
  }
  function bolt(x: number, y: number, z: number) {
    pb.add(new THREE.CylinderGeometry(0.018, 0.021, 0.016, 6), m.steelBrushed, at(x, y, z, half));
  }
  function rod(x: number, y: number, z: number, u: number, v: number, w: number, r: number, mat = m.steel) {
    pb.add(cylinderBetween(new THREE.Vector3(x, y, z), new THREE.Vector3(u, v, w), r, 12), mat);
  }
  return { box, bolt, rod };
}

type Draw = (pb: PieceBuilder, m: Materials, p: PieceParams, rng: Rng) => void;
export function piece(id: string, draw: Draw): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate(p, rng, m) {
    const pb = new PieceBuilder();
    draw(pb, m, p, rng);
    return pb.build();
  } };
}

// Distinct nicks in exposed edges. Use one batched metal surface for all chips.
function chippedLip(pb: PieceBuilder, m: Materials, rng: Rng, y: number, z: number, direction: number) {
  const chips: number[] = [];
  for (let i = 0; i < 65; i++) {
    const centre = rng.range(-1.94, 1.94);
    const reach = rng.range(0.003, 0.026);
    for (let j = 0; j < 8; j++) {
      const x = centre + rng.range(-reach, reach);
      const v = y + direction * rng.range(0, reach * 0.65);
      const w = rng.range(0.002, 0.013);
      const h = rng.range(0.001, 0.007);
      chips.push(x, v, z, x + w, v + h, z, x + w * 1.5, v - h / 3, z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(chips, 3));
  g.computeVertexNormals();
  pb.add(g, m.steelScratched);
}

const wall: Draw = (pb, m, p, rng) => {
  const { box, bolt, rod } = fittings(pb, m);
  const kind = strParam(p, 'kind', 'steel');
  const glass = kind === 'glass';
  const office = kind === 'office';
  const { sill, head, width } = observation;
  const skin = office ? m.cleanWall : m.steelBrushed;
  function panel(bottom: number, top: number) {
    box(skin, 4, top - bottom, 0.088, 0, (top + bottom) / 2, 0);
    pb.solid(-2, bottom, -0.044, 2, top, 0.044, 'metal');
  }
  if (glass) {
    panel(0, sill);
    panel(head, height);
    box(m.glass, width, head - sill, 0.014, 0, (head + sill) / 2, 0);
    pb.solid(-width / 2, sill, -0.012, width / 2, head, 0.012, 'metal', 'glass');
    for (const s of [-1, 1]) {
      const x = s * 1.96;
      box(m.steelDark, 0.08, head - sill, 0.132, x, (head + sill) / 2, 0);
      pb.solidC(x, (head + sill) / 2, 0, 0.08, head - sill, 0.132, 'metal');
      const y = s < 0 ? sill : head;
      box(enamel, 4, 0.152, 0.16, 0, y + s * 0.076, 0);
      chippedLip(pb, m, rng, y + s * 0.014, -0.086, s);
      chippedLip(pb, m, rng, y + s * 0.146, -0.086, -s);
      box(m.steelBrushed, 4, 0.018, 0.18, 0, y, 0);
      box(m.rubber, 3.84, 0.034, 0.048, 0, y - s * 0.017, 0);
      for (const u of [-1.88, 0, 1.88]) bolt(u, y + s * 0.074, -0.083);
      const vent = 1.03 * s;
      box(m.steelDark, 0.57, 0.274, 0.036, vent, 0.285, -0.056);
      box(m.black, 0.524, 0.23, 0.016, vent, 0.285, -0.08);
      for (let j = 0; j < 7; j++) {
        pb.add(boxUv(0.52, 0.017, 0.035), m.steelBrushed, at(vent, 0.19 + j * 0.032, -0.092, 0.47));
      }
    }
    for (const x of [-1.9, -1.16, 0.39, 1.9]) {
      box(m.rubber, 0.07, head - sill, 0.047, x, 1.73, 0);
      box(m.steelBrushed, 0.048, head - sill, 0.112, x, 1.73, 0);
      box(m.steelDark, 0.026, head - sill, 0.125, x, 1.73, 0);
    }
  } else {
    panel(0, height);
    for (const x of [-1.95, 0, 1.95]) {
      box(office ? m.paintBone : m.steelDark, 0.024, height, 0.022, x, height / 2, -0.052);
      if (!office) for (const y of [0.18, 0.75, 1.48, 2.22, 2.82]) bolt(x, y, -0.064);
    }
  }
  box(m.steelDark, 4, 0.104, 0.04, 0, 0.052, -0.06);
  if (!office) {
    for (const y of [3, 3.08, 3.16]) rod(-2, y, -0.105, 2, y, -0.105, 0.024, m.steelDark);
    for (const x of [-1.55, 0, 1.55]) box(m.steel, 0.052, 0.32, 0.092, x, 3.08, -0.095);
  }
};

// The compression struts end below the service rack. Twin flanges catch the light from both approaches.
const portal: Draw = (pb, m, p) => {
  const { box, bolt } = fittings(pb, m);
  for (const side of [-1, 1]) {
    if (side > 0 && boolParam(p, 'openRight', false)) continue;
    const x = side * 1.79;
    for (const [cx, cy, length, angle] of [[x, 1.79, 3.58, 0], [x - side * 0.28, 2.76, 1.16, side * 0.61]] as const) {
      box(m.steelDark, 0.135, length, 0.256, cx, cy, 0, angle);
      for (const s of [-1, 1]) {
        const z = s * 0.14;
        box(m.steelScratched, 0.218, length, 0.026, cx, cy, z, angle);
        for (let u = -length / 2 + 0.13; u < length / 2; u += 0.33) {
          bolt(cx - Math.sin(angle) * u, cy + Math.cos(angle) * u, s * 0.16);
        }
      }
    }
    // Gusset plates at the column shoulder and the beam seat.
    for (const s of [-1, 1]) {
      pb.add(rounded(0.21, 0.32, 0.025, 0.011, 1), m.steelDark, at(x, 2.26, s * 0.17));
      for (const dx of [-0.063, 0.063]) for (const y of [2.16, 2.36]) bolt(x + dx, y, s * 0.188);
      box(m.steel, 0.182, 0.023, 0.035, x, 2.26, s * 0.184);
      box(m.steelDark, 0.29, 0.126, 0.039, x - side * 0.62, 3.224, s * 0.17);
      for (const u of [0.53, 0.71]) bolt(x - side * u, 3.224, s * 0.194);
      for (const u of [-0.075, 0.075]) bolt(x + u, 0.193, s * 0.174);
    }
    box(enamel, 0.254, 0.255, 0.336, x, 0.128, 0);
    box(m.steelBrushed, 0.26, 0.022, 0.344, x, 0.258, 0);
    pb.solidC(x, 1.15, 0, 0.24, 2.3, 0.33, 'metal');
  }
  box(m.steelDark, 3.48, 0.264, 0.235, 0, 3.39, 0);
  box(m.steelScratched, 3.48, 0.038, 0.31, 0, 3.25, 0);
};

const services: Draw = (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  // Standalone studies need a lid. A campaign room already has one from its layout.
  if (boolParam(p, 'slab', true)) {
    box(m.paintDark, 4, 0.12, 4, 0, height + 0.06, 0);
    pb.solid(-2, height, -2, 2, height + 0.12, 2, 'metal');
  }
  for (const x of [-1.55, -1, 0, 1, 1.55]) box(m.steelDark, 0.114, 0.14, 4, x, 3.53, 0);
  for (const z of [-1.56, 0, 1.56]) {
    box(m.steelBrushed, 2.55, 0.038, 0.065, 0, 3.005, z);
    for (const x of [-1.24, 1.24]) box(m.steel, 0.024, 0.6, 0.028, x, 3.3, z);
  }
  for (const [x, r, mat] of [
    [-1.13, 0.046, bronze], [-0.98, 0.035, m.steelDark], [-0.83, 0.023, m.cable],
    [-0.645, 0.096, m.steelBrushed], [-0.419, 0.096, m.steelBrushed], [-0.23, 0.035, m.cable],
    [0.68, 0.034, m.steelDark], [0.81, 0.048, m.steelDark], [0.96, 0.059, bronze], [1.122, 0.059, bronze],
  ] as const) {
    const y = 3.036 + r;
    rod(x, y, -2, x, y, 2, r, mat);
    for (const z of [-1.26, 0.73]) rod(x, y, z, x, y, z + 0.047, r + 0.012, m.steelDark);
  }
  for (const x of [0.272, 0.414, 0.556]) box(m.steelBrushed, 0.028, 0.06, 4, x, 3.061, 0);
  for (let i = 0; i < 40; i++) box(m.steel, 0.31, 0.017, 0.05, 0.414, 3.036, i / 10 - 1.95);
  for (const x of [0.34, 0.5]) rod(x, 3.114, -2, x, 3.114, 2, 0.052, m.cable);
};

const strip: Draw = (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const office = boolParam(p, 'office', false);
  const off = boolParam(p, 'off', false);
  const fluorescent = off ? m.steelBrushed : lampMaterial(0xffddad, 3.25);
  const w = office ? 0.39 : 0.255;
  for (const z of [-0.48, 0.48]) rod(0, 0, z, 0, office ? 0.26 : 0.2, z, 0.012);
  pb.add(rounded(w, 0.078, 1.27, 0.028, 1), m.steelDark, at(0, 0, 0));
  box(m.paintBone, w - 0.018, 0.026, 1.236, 0, -0.038, 0);
  for (const x of office ? [-0.109, 0, 0.109] : [-0.046, 0.046]) {
    rod(x, -0.078, -0.569, x, -0.078, 0.569, 0.032, fluorescent);
    for (const s of [-1, 1]) box(m.paintBone, 0.078, 0.074, 0.045, x, -0.073, s * 0.582);
  }
  if (!off) pb.light([0, -0.134, 0], 'ceiling', 0, undefined, { embedded: true, emissive: fluorescent });
};

const pendant: Draw = (pb, m, p) => {
  const { rod } = fittings(pb, m);
  if (boolParam(p, 'alarm', false)) {
    rod(0, 0, 0, 0, -0.094, 0, 0.048);
    rod(0, -0.072, 0, 0, -0.192, 0, 0.064, beacon);
    for (const y of [-0.188, -0.068]) rod(0, y, 0, 0, y + 0.017, 0, 0.073, m.steelDark);
    return;
  }
  const tungsten = lampMaterial();
  rod(0, 0.07, 0, 0, 0.51, 0, 0.018, bronze);
  pb.add(lathe([[0, 0], [0.18, 0], [0.18, 0.014], [0.13, 0.078], [0.065, 0.12], [0.046, 0.184], [0, 0.184]]), m.steelDark, at(0, 0, 0));
  rod(0, -0.009, 0, 0, 0, 0, 0.165, tungsten);
  pb.add(new THREE.SphereGeometry(0.044, 12, 8), tungsten, at(0, 0, 0));
  pb.light([0, -0.069, 0], 'pendant', 0, undefined, { embedded: true, emissive: tungsten });
};

// The lower deck carries the heavy transit cases. Keep the rail clear for a hand at each end.
const trolley: Draw = (pb, m) => {
  const { box, rod } = fittings(pb, m);
  for (const y of [0.18, 0.85]) {
    pb.add(rounded(1.08, 0.046, 0.56, 0.016), m.steelBrushed, at(0, y - 0.023, 0));
    box(m.rubber, 1.046, 0.009, 0.53, 0, y, 0);
    for (const s of [-1, 1]) {
      box(m.steel, 1.07, 0.016, 0.015, 0, y, s * 0.273);
      const x = s * 0.248;
      const h = y < 0.5 ? 0.39 : 0.194;
      const size = y < 0.5 ? 0.46 : 0.38;
      const finish = s < 0 ? m.steelDark : y < 0.5 ? enamel : m.paintBone;
      if (s === 1) {
        // A packing slip on the heavy case, a copper sample tag on the smaller one.
        const u = x + size / 2 + 0.005;
        const v = y + h * 0.4;
        if (y < 0.5) {
          box(paper, 0.012, 0.104, 0.174, u, v, 0.034);
          for (let i = 0; i < 17; i++) {
            box(ink, 0.006, 0.033, i % 3 ? 0.003 : 0.006, u + 0.01, v + 0.019, -0.029 + i * 0.008);
          }
          box(ink, 0.006, 0.012, 0.096, u + 0.01, v - 0.023, 0.052);
        } else box(bronze, 0.011, 0.051, 0.11, u, v, -0.028);
      }
      pb.add(rounded(size, h, size * 0.86, 0.036), finish, at(x, y + 0.006 + h / 2, 0));
      pb.add(rounded(size + 0.007, 0.019, size * 0.86 + 0.008, 0.009, 1), m.steel, at(x, y + h * 0.69, 0));
      for (const sign of [-1, 1]) {
        const u = x + sign * size * 0.32;
        pb.add(rounded(0.028, h + 0.012, size * 0.86 + 0.009, 0.011, 1), finish, at(u, y + h / 2 + 0.006, 0));
        box(m.steelBrushed, 0.043, 0.061, 0.018, u, y + h * 0.65, -size * 0.43 - 0.009);
        box(m.steelDark, 0.023, 0.035, 0.008, u, y + h * 0.65, -size * 0.43 - 0.022);
        rod(u, y + h * 0.48, -size * 0.43, u, y + h * 0.48, -size * 0.43 - 0.033, 0.009);
      }
      rod(x - size * 0.32, y + h * 0.48, -size * 0.43 - 0.033,
        x + size * 0.32, y + h * 0.48, -size * 0.43 - 0.033, 0.014, m.rubber);
    }
  }
  for (const x of [-0.51, 0.51]) {
    rod(x, 0.96, -0.179, x, 0.96, 0.179, 0.019);
    for (const s of [-1, 1]) {
      const z = s * 0.231;
      rod(x, 0.09, z, x, 0.908, z, 0.019);
      pb.add(new THREE.TorusGeometry(0.052, 0.019, 8, 8, half), m.steel, at(x, 0.908, s * 0.179, 0, -s * half));
      rod(x, 0.068, z - 0.023, x, 0.068, z + 0.023, 0.068, m.rubber);
      rod(x, 0.068, z - 0.029, x, 0.068, z + 0.029, 0.033);
    }
  }
  pb.solid(-0.54, 0, -0.28, 0.54, 1.05, 0.28, 'metal');
};

const ink = new THREE.MeshStandardMaterial({ color: 0x243450, roughness: 0.62 });
const buff = new THREE.MeshStandardMaterial({ color: 0xb4a78d, roughness: 0.66 });
const paper = new THREE.MeshStandardMaterial({ color: 0xede2c7, roughness: 0.82 });
const screens = new Map<number, THREE.MeshStandardMaterial>();
export function display(channel: number) {
  let mat = screens.get(channel);
  if (mat) return mat;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#0b1a1f';
    g.fillRect(0, 0, 512, 320);
    const phos = channel === 1 ? '#8bbbc1' : '#95d3a2';
    g.fillStyle = phos;
    g.font = 'bold 14px monospace';
    g.fillText(['VAULT 04    /    PRESSURE   kPa', 'TAG    /    PROBE LOG    •    08', 'SPECTRUM    /    HYDROPHONE 02'][channel]!, 18, 25);
    g.fillRect(16, 36, 480, 2);
    for (let x = 16; x < 500; x += 24) for (let y = 50; y < 300; y += 24) {
      g.strokeStyle = '#264342';
      g.strokeRect(x, y, 24, 24);
    }
    if (channel === 1) {
      g.font = '13px monospace';
      for (let i = 0; i < 14; i++) {
        g.fillText('VLT-0' + (i % 4) + '    ' + (1051 + i * 37) + '    ' + (6.2 + Math.sin(i)).toFixed(3) + '    STABLE', 24, 66 + i * 17);
        g.fillRect(354, 58 + i * 17, 92 + 34 * Math.cos(i * 7), 8);
      }
    } else if (channel === 2) {
      for (let i = 0; i < 59; i++) {
        const value = 25 + Math.sin(i * 1.17) * 12 + 158 * Math.exp(-((i - 19) ** 2) / 21) + 65 * Math.exp(-((i - 44) ** 2) / 8);
        g.fillStyle = value > 120 ? '#fab176' : '#95d3a2';
        g.fillRect(22 + i * 8, 290 - value, 5, value);
      }
    } else {
      for (let row = 0; row < 2; row++) {
        g.beginPath();
        for (let x = 16; x < 496; x++) {
          const wave = Math.sin(x * 0.3 + row) * 6 + Math.cos(x * 0.83) * 3 +
            Math.pow(Math.cos(x * 0.033 + row), 24) * (40 * Math.sin(x * 0.72));
          g.lineTo(x, 110 + row * 122 + wave);
        }
        g.strokeStyle = phos;
        g.lineWidth = 2.5;
        g.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  mat = new THREE.MeshStandardMaterial({ color: 0x060908, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.88, roughness: 0.27 });
  // These use only an emissive map. Preserve their panel UVs through static batching.
  mat.userData.keepUvs = true;
  screens.set(channel, mat);
  return mat;
}

const archive: Draw = (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const variant = boolParam(p, 'records', false);
  box(m.steelDark, 1.71, 2.52, 0.025, 0, 1.26, 0.186);
  for (const x of [-0.84, 0, 0.84]) {
    for (const z of [-0.18, 0.18]) box(m.steelBrushed, 0.04, 2.52, 0.04, x, 1.26, z);
    for (let i = 1; i < 31; i++) box(m.rubber, 0.011, 0.023, 0.006, x, i * 0.08, -0.204);
  }
  for (let i = 0; i <= 6; i++) {
    const y = 0.08 + i * 0.4;
    box(m.steel, 1.72, 0.03, 0.4, 0, y - 0.015, 0);
    if (i === 6) break;
    for (const side of [-1, 1]) {
      const mid = 0.42 * side;
      if (i === 3 && side < 0 && !variant) {
        pb.add(rounded(0.68, 0.296, 0.325, 0.025, 1), buff, at(mid, y + 0.148, 0));
        box(m.black, 0.362, 0.23, 0.045, mid - 0.12, y + 0.148, -0.166);
        pb.add(new THREE.PlaneGeometry(0.33, 0.2), display(2), at(mid - 0.12, y + 0.148, -0.193, 0, Math.PI));
        for (const x of [0.125, 0.244]) for (const dy of [0.09, 0.206]) {
          rod(mid + x, y + dy, -0.16, mid + x, y + dy, -0.2, 0.036, m.rubber);
        }
      } else if (i === 0 || rng.chance(0.28)) {
        for (const x of [mid - 0.19, mid + 0.19]) {
          const h = rng.range(0.19, 0.295);
          const z = rng.range(-0.014, 0.021);
          const carton = rng.pick([buff, buff, paper, enamel]);
          box(carton, 0.356, h, 0.316, x, y + h / 2, z);
          box(rng.pick([carton, paper]), 0.37, 0.036, 0.331, x, y + h + 0.018, z);
          box(m.rubber, 0.106, 0.027, 0.006, x, y + h - 0.065, z - 0.162);
          if (rng.chance(0.7)) box(paper, 0.16, 0.056, 0.006, x, y + 0.061, z - 0.162);
        }
      } else {
        const count = rng.int(5, 9);
        const start = rng.chance(0.5) ? -0.338 : 0.338 - (count - 1) * 0.084;
        const series = rng.pick([ink, ink, m.steelDark, enamel, buff]);
        for (let j = 0; j < count; j++) {
          const x = mid + start + j * 0.084;
          const z = rng.range(-0.174, -0.137);
          const h = rng.range(0.288, 0.349);
          box(rng.chance(0.81) ? series : rng.pick([ink, buff, enamel]), 0.079, h, 0.277, x, y + h / 2, z + 0.1385);
          if (rng.chance(0.87)) {
            const v = y + h - 0.096;
            box(paper, 0.055, rng.range(0.092, 0.14), 0.006, x, v, z - 0.005);
            for (const dy of [-0.017, 0, 0.036]) box(ink, rng.range(0.019, 0.041), 0.006, 0.004, x, v + dy, z - 0.011);
          }
          rod(x, y + 0.065, z, x, y + 0.065, z - 0.009, 0.015, m.black);
        }
      }
    }
  }
  pb.solid(-0.86, 0, -0.2, 0.86, 2.52, 0.2, 'metal');
};

// Dressing for the 0.775 m top of an office_desk. Both pieces share a pivot.
const station: Draw = (pb, m) => {
  const { box, rod } = fittings(pb, m);
  for (const side of [-1, 1]) {
    const x = side * 0.278;
    pb.add(rounded(0.535, 0.359, 0.226, 0.023), m.rubber, at(x, 1.122, 0.18));
    pb.add(new THREE.PlaneGeometry(0.478, 0.298), display(side > 0 ? 0 : 1), at(x, 1.128, 0.062, 0, Math.PI));
    box(m.steelDark, 0.227, 0.025, 0.19, x, 0.788, 0.17);
    rod(x, 0.79, 0.16, x, 0.95, 0.16, 0.029, m.steelDark);
    for (let i = 0; i < 7; i++) box(m.black, 0.34, 0.008, 0.009, x, 1.12 + i * 0.018, 0.297);
  }
  box(m.rubber, 0.434, 0.021, 0.144, 0, 0.786, -0.19);
  for (let i = 0; i < 5; i++) box(m.steelDark, 0.403, 0.008, 0.02, 0, 0.801, -0.242 + i * 0.026);
  pb.add(rounded(0.059, 0.028, 0.106, 0.013), m.rubber, at(0.31, 0.79, -0.19));
  for (let i = 0; i < 3; i++) pb.add(boxUv(0.205, 0.009, 0.277), i === 1 ? buff : paper, at(-0.55, 0.78 + i * 0.01, -0.189, 0, i * 0.092));
  rod(-0.74, 0.776, 0.17, -0.74, 0.804, 0.17, 0.111);
  for (const x of [-0.756, -0.724]) {
    rod(x, 0.8, 0.17, x, 1.29, 0.31, 0.009);
    rod(x, 1.29, 0.31, x, 1.44, -0.145, 0.009);
  }
  rod(-0.782, 1.29, 0.31, -0.698, 1.29, 0.31, 0.026, bronze);
  pb.add(lathe([[0, 0], [0.127, 0], [0.125, 0.023], [0.07, 0.09], [0.032, 0.102], [0.027, 0.146], [0, 0.146]]), bronze, at(-0.74, 1.303, -0.145));
  const tungsten = lampMaterial();
  rod(-0.74, 1.296, -0.145, -0.74, 1.303, -0.145, 0.113, tungsten);
  pb.light([-0.74, 1.263, -0.145], 'pendant', 0, undefined, { embedded: true, emissive: tungsten });
};

const frond = new THREE.MeshStandardMaterial({ color: 0x779b2c, roughness: 0.49, side: THREE.DoubleSide });
const fern: Draw = (pb, m) => {
  const { rod } = fittings(pb, m);
  pb.add(lathe([[0, 0], [0.105, 0.02], [0.156, 0.136], [0.16, 0.17], [0, 0.17]]), bronze);
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3;
    rod(0.14 * Math.cos(angle), 0.154, 0.14 * Math.sin(angle), 0, 0.96, 0, 0.004, m.cable);
  }
  // Alternating leaflets fold down from a bowed rachis. All the leaves share one mesh.
  const vertices: number[] = [];
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4, r = 0.234 + 0.132 * Math.sin(i * 1.31);
    const end = 0.49 + 0.25 * Math.sin(i * 3.31);
    const point = (t: number, across = 0) => {
      const radius = r * (1 - (1 - t) ** 4);
      return [Math.cos(a) * radius + Math.sin(a) * across,
        0.16 + (0.69 + r) * t - (0.63 + end) * t * t - Math.abs(across) * 0.48,
        Math.sin(a) * radius - Math.cos(a) * across];
    };
    for (let j = 0; j < 24; j++) {
      const t = j / 24;
      const w = 0.046 * (1 - t ** 3);
      for (const s of [-1, 1]) {
        vertices.push(...point(t, -0.005 * s), ...point(t + 0.053), ...point(t + 0.065, s * w));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  pb.add(g, frond);
};

const riser: Draw = (pb, m, p, rng) => {
  const { box, rod, bolt } = fittings(pb, m);
  const feed = boolParam(p, 'feed', false);
  const count = feed ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.157;
    const r = i === 0 && feed ? 0.064 : 0.039;
    rod(x, 0.06, -0.082, x, 2.86, -0.082, r, i === 0 ? bronze : m.steelBrushed);
    for (const y of [0.13, rng.range(0.52, 1.23), rng.range(1.88, 2.25), 2.75]) {
      rod(x, y, -0.082, x, y + 0.052, -0.082, r + 0.012, m.steelDark);
    }
    const y = rng.range(1.4, 1.78);
    rod(x, y, -0.082, x, y + 0.072, -0.082, r + 0.003, feed ? enamel : buff);
  }
  for (const y of [0.38, 2.53]) {
    box(m.steel, 0.58, 0.045, 0.026, 0, y, -0.167);
    for (const x of [-0.27, 0.27]) {
      box(m.steelDark, 0.03, 0.04, 0.16, x, y, -0.08);
      bolt(x, y, -0.184);
    }
  }
  pb.solid(-0.285, 0, -0.18, 0.285, 2.86, 0, 'metal');
};

// Share the door cell pivot. Stay on the stationary jamb, clear of the sliding opening.
const jamb: Draw = (pb, m, p) => {
  const { box, rod, bolt } = fittings(pb, m);
  for (const side of [-1, 1]) {
    const x = side * 1.16;
    box(enamel, 0.045, 2.39, 0.036, side * 1.04, 1.2, -1.681);
    for (const y of [0.44, 1.13, 1.975]) {
      box(m.steelScratched, 0.214, 0.157, 0.05, x, y, -1.657);
      rod(x - side * 0.098, y - 0.104, -1.613, x - side * 0.098, y + 0.104, -1.613, 0.038, m.steelDark);
      for (const dy of [-0.045, 0.045]) bolt(x + side * 0.049, y + dy, -1.625);
    }
    box(m.steelDark, 0.255, 0.288, 0.05, x, 2.485, -1.665, side * 0.72);
    for (const dy of [-0.058, 0.058]) bolt(x, 2.485 + dy, -1.633);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 80;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#29423d';
    g.fillRect(0, 0, 768, 80);
    g.fillStyle = '#ede1c3';
    g.font = 'bold 44px monospace';
    g.textAlign = 'center';
    g.fillText(strParam(p, 'label', ''), 384, 56, 670);
    for (const x of [14, 732]) g.fillRect(x, 16, 22, 48);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  const sign = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.17 });
  pb.add(new THREE.PlaneGeometry(1.63, 0.151), sign, at(0, 2.58, -1.681));
};

// One continuous 4 x 8 m print. Two arcs lead from the west trolley to the checkpoint,
// with the darker wheel taking more of the load. Shoe scuffs cluster near the doors.
const tracks: Draw = (pb, _m, _p, rng) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 2048;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.scale(256, 256);
  g.translate(2, 4);
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x = -1.55 + side * 0.224;
    for (let i = 0; i < 14; i++) {
      const u = rng.range(-0.016, 0.016);
      g.strokeStyle = side === 1 ? '#251c1614' : '#3c2b1a0e';
      g.lineWidth = rng.range(0.002, 0.01);
      g.beginPath();
      g.moveTo(x + u, -0.28);
      g.bezierCurveTo(x + u, -1.9, -0.4 + u + side * 0.23, -1.48, -0.28 + u + side * 0.23, -3.22);
      g.stroke();
    }
    for (let i = 0; i < 118; i++) {
      const u = rng.range(0.54, 1.77) * side;
      const v = rng.range(-3.88, -2.3);
      g.strokeStyle = rng.pick(['#1a110e4d', '#dac29855', '#1a110e28']);
      g.lineWidth = rng.range(0.003, 0.017);
      g.beginPath();
      g.moveTo(u, v);
      g.lineTo(u + rng.range(-0.11, 0.11), v + rng.range(-0.059, 0.075));
      g.stroke();
    }
    const gradient = g.createLinearGradient(2 * side, 0, 1.48 * side, 0);
    gradient.addColorStop(0, '#1b1009c9');
    gradient.addColorStop(1, '#1b100900');
    g.fillStyle = gradient;
    g.fillRect(side > 0 ? 1.48 : -2, -4, 0.52, 8);
  }
  for (let i = 0; i < 760; i++) {
    const x = rng.range(-1.9, 1.9), y = rng.range(-3.9, 3.9);
    g.fillStyle = rng.pick(['#d2b18f40', '#21160649', '#d7cdb841']);
    const count = rng.int(2, 11);
    for (let j = 0; j < count; j++) {
      g.fillRect(x + rng.range(-0.035, 0.035), y + rng.range(-0.012, 0.012), rng.range(0.004, 0.023), rng.range(0.003, 0.011));
    }
  }
  const fade = g.createLinearGradient(0, -4, 0, 4);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(0.055, 'black');
  fade.addColorStop(0.91, 'black');
  fade.addColorStop(1, 'transparent');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = fade;
  g.fillRect(-2, -4, 4, 8);
  const map = new THREE.CanvasTexture(canvas);
  trackAnisotropy(map);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  mat.userData.beforeFog = true;
  pb.add(new THREE.PlaneGeometry(4, 8), mat, at(0, 0.005, 0, -half));
};

export const BAY_PIECES = [
  piece('bay_tracks', tracks),
  piece('bay_riser', riser), piece('bay_jamb', jamb),
  piece('bay_fern', fern),
  piece('telemetry_archive', archive), piece('telemetry_station', station),
  piece('bay_trolley', trolley),
  piece('bay_wall', wall), piece('bay_portal', portal), piece('bay_services', services),
  piece('bay_strip', strip), piece('bay_pendant', pendant),
];
