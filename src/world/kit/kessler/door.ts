import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type Radii = [number, number, number, number];
type Rect = [number, number, number, number, Radii];

function trace<T extends THREE.Path>(path: T, [x0, y0, x1, y1, [a, b, c, d]]: Rect): T {
  const q = Math.PI / 2;
  path.moveTo(x0 + a, y0);
  path.lineTo(x1 - b, y0);
  if (b) path.absarc(x1 - b, y0 + b, b, -q, 0, false);
  path.lineTo(x1, y1 - c);
  if (c) path.absarc(x1 - c, y1 - c, c, 0, q, false);
  path.lineTo(x0 + d, y1);
  if (d) path.absarc(x0 + d, y1 - d, d, q, q * 2, false);
  path.lineTo(x0, y0 + a);
  if (a) path.absarc(x0 + a, y0 + a, a, q * 2, q * 3, false);
  return path;
}

function canvasTexture(width: number, height: number, base: string, chevrons = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  let seed = 73;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = base;
  g.fillRect(0, 0, width, height);
  if (chevrons) {
    for (const side of [-1, 1]) {
      g.save();
      g.translate(width / 2, 0);
      g.scale(side, 1);
      g.beginPath();
      g.rect(0, 0, width / 2, height);
      g.clip();
      g.fillStyle = '#24282a';
      for (let x = -height; x < width / 2; x += 144) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 72, 0);
        g.lineTo(x + 72 + height, height);
        g.lineTo(x + height, height);
        g.fill();
      }
      g.restore();
    }
  }
  for (let i = 0; i < 90; i++) {
    const x = random() * width;
    const y = random() * height;
    const radius = 3 + random() * 24;
    const stain = g.createRadialGradient(x, y, 0, x, y, radius);
    stain.addColorStop(0, i % 3 ? 'rgba(20,24,23,0.18)' : 'rgba(126,66,32,0.3)');
    stain.addColorStop(1, 'rgba(50,40,30,0)');
    g.fillStyle = stain;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 2 ? 'rgba(225,225,205,0.16)' : 'rgba(20,20,18,0.24)';
    const long = i % 29 === 0;
    g.fillRect(random() * width, random() * height, long ? 1 : 1 + random() * 2, long ? 8 + random() * 30 : 1 + random() * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function buildHatch(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'marine-watertight-double-door';
  const material = (color: number, roughness: number, metalness: number, map: THREE.Texture | null = null): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
  const painted = (base: string, roughness: number, metalness: number): THREE.MeshStandardMaterial => {
    const map = canvasTexture(512, 512, base);
    map.repeat.set(0.55, 0.55);
    return material(0xffffff, roughness, metalness, map);
  };
  const teal = painted('#527c79', 0.68, 0.3);
  const gunmetal = painted('#596164', 0.55, 0.62);
  const steel = painted('#747b79', 0.48, 0.7);
  const rubber = material(0x151819, 0.92, 0);
  const metal = material(0x94948a, 0.38, 0.85);
  const hazard = material(0xffffff, 0.62, 0.25, canvasTexture(1024, 280, '#e0ad22', true));
  hazard.userData.keepUvs = true;

  const add = (geometry: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const extrude = (outer: Rect, z0: number, z1: number, mat: THREE.Material, hole?: Rect): void => {
    const shape = trace(new THREE.Shape(), outer);
    if (hole) shape.holes.push(trace(new THREE.Path(), hole));
    const bevel = Math.min(0.012, (z1 - z0) * 0.25);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: z1 - z0 - bevel * 2,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 1,
      curveSegments: 5
    });
    geometry.clearGroups();
    add(geometry, mat, 0, 0, z0 + bevel);
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, angle = 0): void => {
    const radius = Math.min(0.012, Math.min(w, h, d) * 0.3);
    const geometry = new RoundedBoxGeometry(w, h, d, 1, radius);
    geometry.clearGroups();
    add(geometry, mat, x, y, z).rotation.z = angle;
  };
  const cylinder = (r: number, length: number, x: number, y: number, z: number, mat: THREE.Material, segments: number, forward = false): THREE.Mesh => {
    const geometry = new THREE.CylinderGeometry(r, r, length, segments);
    geometry.clearGroups();
    if (forward) geometry.rotateX(Math.PI / 2);
    return add(geometry, mat, x, y, z);
  };
  const nut = (x: number, y: number, z: number): void => {
    cylinder(0.03, 0.008, x, y, z + 0.004, steel, 8, true);
    cylinder(0.022, 0.024, x, y, z + 0.018, metal, 6, true);
  };
  const round = (r: number): Radii => [r, r, r, r];

  extrude([-1.375, 0, 1.375, 2.95, round(0.3)], 0, 0.2, teal, [-1.17, 0.17, 1.17, 2.75, round(0.2)]);
  extrude([-1.25, 0.09, 1.25, 2.86, round(0.25)], 0.18, 0.25, steel, [-1.14, 0.2, 1.14, 2.72, round(0.18)]);
  extrude([-1.15, 0.19, 1.15, 2.73, round(0.19)], 0.06, 0.19, rubber, [-1.09, 0.25, 1.09, 2.67, round(0.15)]);
  extrude([-1.16, 0.18, 1.16, 2.74, round(0.19)], 0, 0.06, rubber);

  for (const side of [-1, 1]) {
    const rect = (a: number, b: number, y0: number, y1: number, outer: number, inner: number): Rect =>
      side > 0 ? [a, y0, b, y1, [inner, outer, outer, inner]] : [-b, y0, -a, y1, [outer, inner, inner, outer]];
    extrude(rect(0.008, 1.075, 0.265, 2.655, 0.14, 0), 0.055, 0.155, gunmetal);
    extrude(rect(0.045, 1.04, 0.3, 2.62, 0.12, 0.025), 0.145, 0.185, steel, rect(0.135, 0.95, 0.39, 2.53, 0.07, 0.02));
    for (const y of [1.035, 1.865]) box(0.84, 0.075, 0.035, side * 0.545, y, 0.163, steel);
    for (const [low, high] of [[0.39, 0.995], [1.905, 2.53]] as const) {
      const height = high - low;
      const length = Math.hypot(0.79, height);
      const angle = Math.atan2(height, 0.79);
      box(length, 0.055, 0.025, side * 0.545, (low + high) / 2, 0.16, steel, angle);
      box(length, 0.055, 0.025, side * 0.545, (low + high) / 2, 0.163, steel, -angle);
    }
    box(1.04, 0.66, 0.038, side * 0.54, 1.45, 0.169, gunmetal);
    const stripe = new THREE.PlaneGeometry(1.02, 0.56);
    const positions = stripe.getAttribute('position');
    const uv = stripe.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, (positions.getX(i) + side * 0.54 + 1.05) / 2.1);
    add(stripe, hazard, side * 0.54, 1.45, 0.19);
    for (const x of [0.3, 0.82]) {
      for (const y of [1.145, 1.755]) nut(side * x, y, 0.188);
    }
    for (const y of [0.48, 0.91, 1.98, 2.44]) {
      nut(side * 0.09, y, 0.185);
      nut(side * 0.995, y, 0.185);
    }
    for (const x of [0.27, 0.545, 0.82]) {
      nut(side * x, 0.345, 0.185);
      nut(side * x, 2.575, 0.185);
    }
    for (const [y, length] of [[0.735, 0.93], [2.18, 0.96]] as const) {
      cylinder(0.022, length, side * 0.165, y, 0.21, metal, 10);
    }
    for (const y of [0.54, 0.86, 2.08, 2.43]) box(0.1, 0.07, 0.09, side * 0.165, y, 0.19, gunmetal);
    for (const y of [0.66, 1.45, 2.27]) {
      box(0.27, 0.13, 0.09, side * 0.99, y, 0.19, gunmetal);
      box(0.1, 0.19, 0.04, side * 1.21, y, 0.26, gunmetal);
      for (const offset of [-0.073, 0, 0.073]) cylinder(0.045, 0.067, side * 1.135, y + offset, 0.27, offset ? steel : metal, 12);
      for (const x of [0.91, 1.02]) nut(side * x, y, 0.235);
      for (const offset of [-0.052, 0.052]) nut(side * 1.217, y + offset, 0.28);
    }
  }
  for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) {
    nut(x, 0.045, 0.2);
    nut(x, 2.905, 0.2);
  }
  for (const x of [-1.312, 1.312]) {
    for (const y of [0.35, 0.9, 1.45, 2.05, 2.6]) nut(x, y, 0.2);
  }
  cylinder(0.27, 0.05, 0, 1.45, 0.213, gunmetal, 32, true);
  cylinder(0.19, 0.04, 0, 1.45, 0.252, steel, 32, true);
  cylinder(0.07, 0.065, 0, 1.45, 0.3, metal, 16, true);
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * Math.PI / 4;
    nut(Math.cos(angle) * 0.23, 1.45 + Math.sin(angle) * 0.23, 0.238);
  }
  add(new THREE.TorusGeometry(0.31, 0.024, 8, 40), metal, 0, 1.45, 0.32);
  for (let i = 0; i < 3; i++) cylinder(0.017, 0.6, 0, 1.45, 0.32, steel, 10).rotation.z = i * Math.PI / 3;
  cylinder(0.085, 0.045, 0, 1.45, 0.3275, gunmetal, 6, true);
  return group;
}
