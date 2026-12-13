import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { numParam } from '../../types.ts';
import { batchFittings } from './batch.ts';

const chrome = new THREE.MeshStandardMaterial({ color: 0xb7aa97, metalness: 0.47, roughness: 0.41 });
const brushed = new THREE.MeshStandardMaterial({ color: 0x827768, metalness: 0.36, roughness: 0.39 });
const seal = new THREE.MeshStandardMaterial({ color: 0x24241e, metalness: 0.21, roughness: 0.63 });
const red = new THREE.MeshStandardMaterial({ color: 0x872f24, metalness: 0.21, roughness: 0.42 });
const cream = new THREE.MeshStandardMaterial({ color: 0xe6d4af, metalness: 0.14, roughness: 0.42 });
const bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffca83, emissiveIntensity: 1.12 });
const bottle = new THREE.MeshStandardMaterial({ color: 0x3f261b, roughness: 0.2 });
const mist = new THREE.MeshStandardMaterial({ color: 0x868474, roughness: 0.21, transparent: true, opacity: 0.18, depthWrite: false });

// The detector owns scan events and collision. The folded outer casing
// wraps its narrow steel uprights and leaves the signal window unobstructed.
const arch = piece('arrival_scan_case', (pb, m, p) => {
  const { rod, box } = fittings(pb, m);
  const opening = numParam(p, 'opening', 2.2);
  const outer = opening / 2 + 0.134;
  for (const side of [-1, 1]) {
    const x = side * (opening / 2 + 0.0625);
    pb.add(rounded(0.141, 2.32, 0.25, 0.018, 1), chrome, at(x, 1.16, 0));
    pb.add(rounded(0.155, 0.104, 0.274, 0.012, 1), brushed, at(x, 0.052, 0));
    for (const z of [-0.121, 0.121]) {
      box(brushed, 0.076, 2.06, 0.013, x, 1.14, z);
      for (const y of [0.16, 0.63, 1.54, 2.14]) rod(x, y, z * 1.05, x, y, z * 1.1, 0.009, seal);
    }
    for (const y of [0.38, 0.75, 1.13, 1.54, 1.88]) {
      box(seal, 0.018, 0.124, 0.063, x - side * 0.068, y, 0);
    }
    box(brushed, outer - 0.37, 0.19, 0.246, side * (outer + 0.37) / 2, 2.282, 0);
    for (const z of [-0.115, 0.115]) {
      for (let k = 0; k < 6; k++) box(seal, 0.012, 0.067, 0.005, side * (outer - 0.31 + k * 0.034), 2.287, z * 1.08);
    }
  }
  for (const top of [2.179, 2.388]) box(chrome, 2 * outer, 0.036, 0.241, 0, top, 0);
  for (const z of [-0.115, 0.115]) {
    box(seal, 0.745, 0.036, 0.029, 0, 2.241, z);
    box(seal, 0.745, 0.036, 0.029, 0, 2.338, z);
  }
  const steps = Math.floor((opening / 2 - 0.028) / 0.082);
  for (let i = -steps; i <= steps; i++) box(seal, 0.032, 0.011, 0.435, i * 0.082, 0.008, 0);
  // Socketed pivots at the ends of both gate leaves.
  for (const x of [outer + 0.8, outer + 0.09, -outer - 0.14, -outer - 0.89]) {
    rod(x, 0.023, 0, x, 1.022, 0, 0.039, chrome);
    rod(x, 0, 0, x, 0.045, 0, 0.078, seal);
    for (const y of [0.22, 0.8, 1.02]) rod(x, y, 0, x, y + 0.036, 0, 0.045, brushed);
  }
  batchFittings(pb, 'arrival_scan_case');
});

// The return gate's enamel drinks machine. Bottles sit behind glass, with
// a coin slot, selector lever and a spring-loaded flap below the window.
const drinks = piece('arrival_drinks', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  // The clock sits in a pressed housing over the vendor. Keep the rest
  // of the window open to the view from the service corridor.
  box(brushed, 0.832, 0.858, 0.09, 0, 2.447, 0.182);
  box(chrome, 0.82, 0.024, 0.18, 0, 2.86, 0.154);
  for (const side of [-1, 1]) {
    box(seal, 0.048, 0.816, 0.113, 0.391 * side, 2.43, 0.178);
    for (const y of [2.087, 2.772]) rod(side * 0.39, y, 0.113, side * 0.39, y, 0.125, 0.015, chrome);
  }
  pb.add(rounded(0.926, 1.998, 0.774, 0.087, 3), red, at(0, 1.02, 0));
  pb.add(rounded(0.843, 1.61, 0.098, 0.047), cream, at(0, 1.16, -0.387));
  pb.add(rounded(0.582, 1.16, 0.048, 0.023), chrome, at(0.075, 1.1, -0.44));
  box(seal, 0.527, 1.102, 0.024, 0.075, 1.1, -0.461);
  box(bulb, 0.028, 1.089, 0.025, 0.326, 1.1, -0.48);
  for (let i = 0; i < 5; i++) {
    const y = 0.56 + i * 0.215;
    box(chrome, 0.515, 0.014, 0.107, 0.076, y, -0.513);
    for (let k = 0; k < 5; k++) {
      if ((i === 3 && k === 2) || (i === 1 && k === 1)) continue;
      const x = 0.075 + (k - 2) * 0.09 + rng.range(-0.003, 0.003);
      rod(x, y, -0.516, x, y + 0.135, -0.516, 0.032, bottle);
      pb.add(new THREE.CylinderGeometry(0.014, 0.033, 0.036, 12), bottle, at(x, y + 0.15, -0.516));
      rod(x, y + 0.164, -0.516, x, y + 0.19, -0.516, 0.015, bottle);
      rod(x, y + 0.19, -0.516, x, y + 0.198, -0.516, 0.018, chrome);
      rod(x, y + 0.038, -0.516, x, y + 0.106, -0.516, 0.033, i % 2 ? red : cream);
    }
  }
  for (const x of [-0.203, 0.353]) box(chrome, 0.035, 1.146, 0.135, x, 1.105, -0.51);
  box(mist, 0.536, 1.116, 0.009, 0.073, 1.101, -0.571);
  box(brushed, 0.12, 0.52, 0.026, -0.31, 1.141, -0.448);
  box(seal, 0.066, 0.012, 0.032, -0.31, 1.328, -0.45);
  for (let i = 0; i < 5; i++) {
    const y = 1.23 - 0.069 * i;
    rod(-0.31, y, -0.452, -0.31, y, -0.481, 0.021, i === 2 ? red : cream);
  }
  pb.add(rounded(0.444, 0.164, 0.023, 0.01), seal, at(0.037, 0.257, -0.392));
  box(chrome, 0.394, 0.065, 0.032, 0.037, 0.29, -0.404);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#efe2c0'; c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#87271e'; c.font = 'italic bold 115px Georgia'; c.textAlign = 'center';
    c.fillText('Drinks', 256, 102);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    pb.add(new THREE.PlaneGeometry(0.727, 0.181),
      new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0x807257 }), at(0, 1.824, -0.442, 0, Math.PI));
  }
  pb.solid(-0.47, 0, -0.57, 0.47, 2, 0.39, 'metal');
  pb.spot('lean_counter', 0, 0, -0.96, Math.PI);
  batchFittings(pb, 'arrival_drinks');
});

const leafPaint = [0x42552b, 0x677436, 0x859444].map(color =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.53, side: THREE.DoubleSide }));

const palm = piece('arrival_palm', (pb, m, _p, rng) => {
  const { rod } = fittings(pb, m);
  pb.add(new THREE.CylinderGeometry(0.165, 0.133, 0.361, 24), brushed, at(0, 0.184, 0));
  rod(0, 0.361, 0, 0, 0.372, 0, 0.154, seal);
  for (const y of [0.034, 0.331, 0.361]) {
    pb.add(new THREE.TorusGeometry(0.133 + y * 0.092, 0.009, 6, 24), chrome, at(0, y, 0, Math.PI / 2));
  }
  for (let k = 0; k < 5; k++) {
    const base = k * 2.4;
    const x = Math.sin(base) * 0.115, z = Math.cos(base) * 0.1;
    const height = 1.54 - k * 0.154;
    rod(x * 0.22, 0.369, z * 0.22, x, height, z, 0.012, leafPaint[0]!);
    for (let j = 0; j < 12; j++) {
      const a = base + j * 2.4;
      const reach = rng.range(0.21, 0.36);
      const drop = rng.range(0.11, 0.35);
      const width = rng.range(0.028, 0.06);
      const pos: number[] = [], indices: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const y = height - j * 0.02 + t * (0.31 - t * (drop + 0.31));
        const w = width * Math.sin(t * Math.PI);
        for (const side of [-1, 0, 1]) {
          pos.push(x + t * reach * Math.sin(a) + side * w * Math.cos(a), y - Math.abs(side) * w * 0.41,
            z + t * reach * Math.cos(a) - side * w * Math.sin(a));
        }
        if (i) for (const n of [i * 3, i * 3 + 1]) indices.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
      }
      const leaf = new THREE.BufferGeometry();
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      leaf.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
      leaf.setIndex(indices);
      leaf.computeVertexNormals();
      pb.add(leaf, rng.pick(leafPaint));
    }
  }
  pb.solidC(0, 0.18, 0, 0.32, 0.36, 0.32, 'metal');
  batchFittings(pb, 'arrival_palm');
});

export const screening = [arch, drinks, palm];
