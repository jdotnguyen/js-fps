import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, cylinderBetween, MergeBuilder } from './geom.ts';
import { lathe } from './shapes.ts';
import { numParam, PieceBuilder, strParam, type PieceDef, type PieceParams } from './types.ts';

const V = THREE.Vector3;
const TAU = 2 * Math.PI;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const radial = (angle: number, radius: number, y: number) => new V(Math.cos(angle) * radius, y, Math.sin(angle) * radius);

function finish(color: number, roughness: number, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}
const white = finish(0xe4dac3, 0.34), dark = finish(0x284142, 0.45), clay = finish(0xad5736, 0.84);
const brass = finish(0xbc9253, 0.38, 0.55), soil = finish(0x392c22, 0.94), bark = finish(0x715036, 0.81);
const stem = finish(0x61712f, 0.63);
const ceramic = (kind: string) => kind === 'white' ? white : kind === 'dark' ? dark : clay;

let foliage: THREE.MeshStandardMaterial | undefined;
/** Four leaf colours share a vein texture. Each blade has its own midrib and tip-to-base gradient. */
function leafMaterial() {
  if (foliage) return foliage;
  const width = 512, height = 256;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const rng = new Rng('station-leaves');
  const colors = [[61, 119, 61], [109, 153, 62], [49, 101, 70], [128, 170, 122]];
  for (let x = 0; x < width; x++) {
    const color = colors[Math.floor(x / 128)]!;
    const across = Math.abs((x % 128 - 63.5) / 64);
    for (let y = 0; y < height; y++) {
      const t = y / height;
      const ripple = Math.sin(89 * t - 11 * across + 0.7 * Math.sin(t * 16));
      const vein = Math.max(0, 1 - across * 17) * 52 + 17 * Math.max(0, ripple) ** 10;
      const value = 0.72 + 0.4 * t + 0.1 * across + 0.045 * ripple + rng.next() * 0.09;
      const i = 4 * (y * width + x);
      for (let k = 0; k < 3; k++) pixels[i + k] = color[k]! * value + vein;
      pixels[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(new Uint8Array(pixels.buffer), width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  foliage = new THREE.MeshStandardMaterial({ map, roughness: 0.56, side: THREE.DoubleSide });
  foliage.name = 'houseplant-leaves';
  return foliage;
}

/** Tessellate folded blades into one buffer per plant, including the individual pinnae on a frond. */
class Leaves {
  private readonly points: number[] = [];
  private readonly uv: number[] = [];
  private readonly triangles: number[] = [];

  blade(start: THREE.Vector3, delta: THREE.Vector3, width: number, arch: number, shade: number,
    shape: 'leaf' | 'pinna' | 'succulent' = 'leaf') {
    const across = new V(delta.z, 0, -delta.x).normalize();
    const normal = delta.clone().cross(across).normalize();
    const n = shape === 'pinna' ? 3 : 7;
    for (let i = 0; i <= n; i++) {
      const t = i / n, curve = Math.sin(t * Math.PI);
      const radius = width * Math.max(0.012, curve) ** (shape === 'succulent' ? 0.54 : 0.8)
        * (shape === 'succulent' ? 0.64 + 0.7 * t : 1.23 - 0.46 * t);
      const center = start.clone().addScaledVector(delta, t);
      center.y += arch * curve;
      for (let j = -1; j <= 1; j++) {
        const p = center.clone().addScaledVector(across, j * radius);
        p.addScaledVector(normal, Math.abs(j) * radius * (shape === 'succulent' ? 0.57 : -0.26 + 0.18 * t));
        const k = this.points.length / 3;
        this.points.push(p.x, p.y, p.z);
        this.uv.push((shade + 0.5 + j * 0.475) / 4, 0.012 + 0.976 * t);
        if (i && j > -1) this.triangles.push(k - 4, k - 1, k, k - 4, k, k - 3);
      }
    }
  }

  addTo(parts: MergeBuilder) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    parts.add(g, leafMaterial());
  }
}

/** Fluted slipware with a separate rolled lip, a drainage saucer and an exposed soil bed. */
function pot(parts: MergeBuilder, rng: Rng, mat: THREE.Material, height: number, hanging = false) {
  if (!hanging) {
    parts.add(lathe([[0, 0], [0.15, 0], [0.155, 0.007], [0.179, 0.023], [0.18, 0.035],
      [0.173, 0.037], [0.16, 0.02], [0.13, 0.012], [0, 0.012]], 36), mat);
  }
  const bottom = hanging ? 0 : 0.011;
  const body = lathe([[0, bottom], [0.123, bottom], [0.132, bottom + 0.009], [0.136, bottom + 0.026],
    [0.142, bottom + 0.047], [0.174, height - 0.037], [0.18, height - 0.016],
    [0.18, height + 0.004], [0.164, height + 0.004], [0.157, height - 0.035]], 96);
  const pos = body.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < bottom + 0.04 || y > height - 0.03) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    const flute = 1 + 0.021 * Math.cos(24 * Math.atan2(z, x));
    pos.setXYZ(i, x * flute, y, z * flute);
  }
  body.computeVertexNormals();
  parts.add(body, mat);
  parts.add(lathe([[0.175, height - 0.016], [0.188, height - 0.008], [0.192, height + 0.017],
    [0.189, height + 0.026], [0.181, height + 0.03], [0.17, height + 0.029], [0.164, height + 0.022],
    [0.161, height - 0.018]], 44), mat);
  parts.add(lathe([[0.179, height - 0.018], [0.184, height - 0.016], [0.184, height - 0.009],
    [0.18, height - 0.006]], 44), mat === clay ? white : brass);
  parts.add(lathe([[0.167, height - 0.003], [0.135, height + 0.005], [0.079, height + 0.011], [0, height + 0.013]], 32), soil);
  for (let i = 0; i < 30; i++) {
    const r = rng.range(0.049, 0.157), p = radial(i * goldenAngle, r, height + 0.016 - 0.089 * r);
    const chip = new THREE.IcosahedronGeometry(rng.range(0.004, 0.012)).scale(1, 0.54, 0.73);
    parts.add(chip, i % 3 ? bark : soil, at(p.x, p.y, p.z, 0, i));
  }
}

function fronds(parts: MergeBuilder, leaves: Leaves, rng: Rng, root: THREE.Vector3, palm: boolean) {
  const count = palm ? 13 : 21;
  for (let i = 0; i < count; i++) {
    const a = i * goldenAngle + rng.range(-0.14, 0.14);
    const tier = i / count;
    const reach = (palm ? 0.76 : 0.51) * (1 - 0.69 * tier ** 2) * rng.range(0.86, 1.09);
    const rise = (palm ? 0.68 : 0.62) * tier - (palm ? 0.19 : 0.09);
    const arch = rng.range(0.135, 0.205) * (palm ? 1.5 : 1);
    const sweep = rng.range(-0.16, 0.16);
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => {
      const t = k / 6;
      return root.clone().add(radial(a + sweep * t, reach * t, rise * t + arch * Math.sin(t * Math.PI)));
    }));
    parts.add(new THREE.TubeGeometry(path, 10, palm ? 0.005 : 0.0034, 4), stem);
    const pairs = palm ? 14 : 11;
    const shade = i > count * 0.72 ? 1 : rng.pick([0, 0, 2]);
    for (let k = 0; k < pairs; k++) {
      const fraction = k / pairs;
      const span = (palm ? 0.25 : 0.112) * (0.27 + 0.73 * Math.sin((fraction + 0.06) * Math.PI) ** 0.71);
      for (const s of [-1, 1]) {
        const t = 0.17 + 0.8 * fraction + 0.008 * s;
        const start = path.getPoint(t);
        const delta = radial(a + sweep * t + s * (1.24 - fraction * 0.51), span * rng.range(0.88, 1.1),
          span * (palm ? -0.55 : 0.14) + path.getTangent(t).y * 0.033);
        leaves.blade(start, delta, (palm ? 0.021 : 0.019) * (1 - 0.44 * fraction),
          span * (palm ? 0.22 : 0.09), shade, 'pinna');
      }
    }
    leaves.blade(path.getPoint(0.94), path.getTangent(0.97).multiplyScalar(0.088), 0.013, 0.006, shade, 'pinna');
  }
}

function branches(parts: MergeBuilder, leaves: Leaves, rng: Rng, height: number, tall: boolean) {
  for (let i = 0; i < (tall ? 3 : 8); i++) {
    const a = i * goldenAngle, h = tall ? 1.29 - i * 0.29 : rng.range(0.19, 0.42);
    const base = radial(a, 0.035, height);
    const tip = radial(a, tall ? 0.139 : 0.17, height + h);
    const stalk = new THREE.CylinderGeometry(tall ? 0.005 : 0.003, tall ? 0.014 : 0.008, base.distanceTo(tip), 7);
    stalk.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), tip.clone().sub(base).normalize()));
    parts.add(stalk.translate((tip.x + base.x) / 2, height + h / 2, (tip.z + base.z) / 2), bark);
    const count = tall ? 20 : 10;
    for (let j = 0; j < count; j++) {
      const t = j / (count - 1);
      const start = base.clone().lerp(tip, (tall ? 0.44 : 0.18) + (tall ? 0.56 : 0.82) * t);
      const angle = a + j * goldenAngle;
      const size = (tall ? 0.249 : 0.165) * rng.range(0.78, 1.18);
      const delta = radial(angle, size * (1 - 0.41 * t), size * (1.3 * t - 0.54));
      const joint = start.clone().addScaledVector(delta, 0.24);
      parts.add(cylinderBetween(start, joint, 0.003, 4), stem);
      leaves.blade(joint, delta, size * 0.36, size * 0.22, j > count * 0.78 ? 1 : rng.pick([0, 2]));
    }
  }
}

function pottedPlant(p: PieceParams, rng: Rng) {
  const kind = strParam(p, 'kind', rng.pick(['fern', 'palm', 'shrub', 'tall', 'succulent']));
  const scale = numParam(p, 'size', 1);
  const height = kind === 'palm' || kind === 'tall' ? 0.42 : 0.3;
  const mat = ceramic(strParam(p, 'pot', rng.pick(['clay', 'white', 'dark'])));
  const parts = new MergeBuilder(), leaves = new Leaves();
  pot(parts, rng.fork('soil'), mat, height);
  if (kind === 'palm') {
    const tip = new V(0.054, height + 0.9, 0.025);
    parts.add(cylinderBetween(new V(0, height, 0), tip, 0.032, 10), bark);
    for (let i = 1; i <= 16; i++) {
      const t = i / 17;
      parts.add(new THREE.CylinderGeometry(0.034, 0.038, 0.022, 10), i % 3 ? bark : stem,
        at(tip.x * t, height + t * 0.9, tip.z * t, 0.05, 0, -0.06));
    }
    fronds(parts, leaves, rng, tip, true);
  } else if (kind === 'fern') {
    fronds(parts, leaves, rng, new V(0, height, 0), false);
  } else if (kind === 'succulent') {
    for (let i = 0; i < 35; i++) {
      const t = i / 35;
      leaves.blade(new V(0, height, 0), radial(i * goldenAngle, 0.182 * (1 - 0.88 * t), 0.056 + t * 0.135),
        0.047 - 0.024 * t, 0.011, i < 12 ? 2 : i < 28 ? 3 : 1, 'succulent');
    }
  } else branches(parts, leaves, rng, height, kind === 'tall');
  leaves.addTo(parts);
  const pb = new PieceBuilder();
  const group = parts.build('potted-plant');
  group.scale.setScalar(scale);
  pb.object.add(group);
  const r = 0.18 * scale;
  pb.solid(-r, 0, -r, r, (height + 0.3) * scale, r, 'metal');
  return pb.build();
}

function hangingPlant(p: PieceParams, rng: Rng) {
  const ceiling = numParam(p, 'ceiling', 3.2), drop = numParam(p, 'drop', 0.8);
  const parts = new MergeBuilder(), leaves = new Leaves();
  pot(parts, rng.fork('soil'), ceramic(strParam(p, 'pot', 'white')), 0.18, true);
  for (let i = 0; i < 3; i++) {
    const anchor = radial(i * TAU / 3, 0.181, 0.186);
    parts.add(cylinderBetween(anchor, new V(0, drop, 0), 0.0035, 5), dark);
    parts.add(new THREE.SphereGeometry(0.012, 8, 5), brass, at(anchor.x, anchor.y, anchor.z));
  }
  for (let i = 0; i < 9; i++) {
    const a = i * goldenAngle;
    const length = rng.range(0.41, 1.07);
    const path = new THREE.CatmullRomCurve3([radial(a, 0.1, 0.18), radial(a, 0.212, 0.246),
      radial(a + 0.14, 0.249, 0.07), radial(a - 0.08, 0.235, -length * 0.51), radial(a, 0.223, -length)]);
    parts.add(new THREE.TubeGeometry(path, 16, 0.003, 4), stem);
    for (let j = 0; j < 10; j++) {
      const t = (j + 1) / 10, sign = j % 2 ? -1 : 1;
      leaves.blade(path.getPoint(t), radial(a + sign * 1.07, 0.105 - t * 0.057, j < 2 ? 0.054 : -0.084),
        0.041 - t * 0.016, 0.017, rng.pick([0, 1, 2]));
    }
    leaves.blade(radial(a, 0.05, 0.18), radial(a, 0.126, 0.123), 0.055, 0.044, i % 3);
  }
  leaves.addTo(parts);
  const pb = new PieceBuilder();
  const group = parts.build('hanging-plant');
  group.position.y = ceiling - drop;
  pb.object.add(group);
  return pb.build();
}

export const houseplants: readonly PieceDef[] = [
  { id: 'potted_plant', family: 'prop', footprint: [0, 0], generate: pottedPlant },
  { id: 'hanging_plant', family: 'prop', footprint: [0, 0], generate: hangingPlant },
];
