import * as THREE from 'three';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import type { Materials } from '../../render/materials.ts';
import { inFrame } from './detail.ts';
import { plate, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

function finishes(m: Materials) {
  const enamel = (name: string, color: number) => {
    const mat = m.cleanWall.clone();
    mat.name = name;
    mat.color.setHex(color);
    mat.roughness = 0.64;
    mat.metalness = 0.1;
    mat.metalnessMap = null;
    return mat;
  };
  const bronze = new THREE.MeshStandardMaterial({ name: 'gallery-bronze', color: 0xd38a33, roughness: 0.36, metalness: 0.5 });
  bronze.userData.flat = true;
  return { cream: enamel('gallery-cream', 0xd8c6a8), green: enamel('gallery-green', 0x385344), bronze, label: lettering() };
}

const paints = new WeakMap<Materials, ReturnType<typeof finishes>>();

function lettering(): THREE.MeshStandardMaterial | undefined {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#171b19';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff0d7';
  ctx.font = 'bold 126px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '6px';
  ctx.fillText('LAB B', 259, 117, 374);
  const map = trackAnisotropy(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    name: 'gallery-lab-b', map, roughness: 0.7,
  });
  mat.userData.keepUvs = true;
  return mat;
}

function outline(p: THREE.Path, x: number, y: number, r: number): void {
  p.moveTo(-x + r, y);
  p.lineTo(x - r, y);
  p.quadraticCurveTo(x, y, x, y - r);
  p.lineTo(x, -y + r);
  p.quadraticCurveTo(x, -y, x - r, -y);
  p.lineTo(-x + r, -y);
  p.quadraticCurveTo(-x, -y, -x, -y + r);
  p.lineTo(-x, y - r);
  p.quadraticCurveTo(-x, y, -x + r, y);
}

/** Ep01 station overhaul D5 and D6. A single through-wall reveal with two finished faces.
 * The pane, acoustic collider and glass portal still belong to wall_glass_partition. */
export function galleryGlassFrame(
  pb: PieceBuilder, m: Materials, f: THREE.Matrix4, h: number,
  style: 'gallery' | 'ward', marked: boolean,
): void {
  const ward = style === 'ward';
  let paint = paints.get(m);
  if (!paint) paints.set(m, paint = finishes(m));
  const y = 1.475;
  const front = 0.032; // In front of both crack layers at the gallery face.
  const back = -0.18; // Leave room for reverse hardware inside the wall, clear of Lab B's moving blind.
  const aperture = (path: THREE.Path, offset: number) => outline(path, 1.84 + offset, 1.065 + offset, 0.2 + offset);
  const surround = (inner: number, outer: number | null, projection: number, material: THREE.Material) => {
    const shape = new THREE.Shape();
    if (outer === null) {
      shape.moveTo(-2, -y);
      shape.lineTo(2, -y);
      shape.lineTo(2, h - y);
      shape.lineTo(-2, h - y);
      shape.closePath();
    } else aperture(shape, outer);
    const hole = new THREE.Path();
    aperture(hole, inner);
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: front - back + 2 * projection, curveSegments: 7,
      bevelEnabled: outer !== null, bevelSegments: 1, bevelThickness: 0.005, bevelSize: 0.005,
    });
    pb.add(g, material, inFrame(f, 0, y, back - projection));
  };
  surround(0.115, null, 0, ward ? m.cleanSlate : paint.cream);
  surround(0, 0.021, 0.002, m.steelBrushed);
  surround(0.021, 0.052, 0.012, m.black);
  surround(0.052, 0.138, 0.025, m.steelBrushed);

  const washer = new THREE.CircleGeometry(0.022, 10);
  const head = new THREE.CylinderGeometry(0.013, 0.017, 0.009, 6).rotateX(Math.PI / 2);
  const access = plate(3.83, 0.19, 0.015, 0.05, 0.003);
  for (const face of [inFrame(f, 0, 0, front), inFrame(f, 0, 0, back, 0, Math.PI)]) {
    const place = (x: number, y: number, z: number) => inFrame(face, x, y, z);
    const bolt = (x: number, y: number, z: number) => {
      pb.add(washer, m.black, place(x, y, z + 0.002));
      pb.add(head, m.steelBrushed, place(x, y, z + 0.006));
    };
    for (const s of [-1, 1]) {
      for (let i = -4; i <= 4; i++) bolt(i * 0.406, y + s * 1.16, 0.03);
      for (let i = -2; i <= 2; i++) bolt(s * 1.935, y + i * 0.385, 0.03);
      for (const t of [-1, 1]) bolt(s * 1.847, y + t * 1.072, 0.03);
      pb.add(slab(0.005, h, 0.006), m.black, place(s * 1.997, h / 2, 0));
      for (const x of [1.58, 1.946]) bolt(s * x, h - 0.073, 0);
    }
    pb.add(slab(3.992, 0.009, 0.007), m.steelDark, place(0, 3.055, 0));

    // Keep the low sill open to the lab floor. The doors meet under a single cast pull.
    pb.add(slab(3.984, 0.035, 0.02), m.steelBrushed, place(0, 0.0175, 0.009));
    pb.add(access, ward ? m.cleanTeal : paint.green, place(0, 0.135, 0.007));
    pb.add(slab(0.009, 0.188, 0.005), m.black, place(0, 0.135, 0.015));
    for (const x of [-1.85, -0.055, 0.055, 1.85]) bolt(x, 0.134, 0.015);
    if (ward) {
      // Brushed steel cable chase and a flush grille on the jamb. The active
      // intercom source stays at the control desk, across from the window.
      pb.add(slab(3.98, 0.065, 0.04), m.steelBrushed, place(0, 2.92, 0.018));
      pb.add(slab(3.98, 0.026, 0.045), m.cleanTeal, place(0, 2.866, 0.018));
      if (marked) {
        const x = -1.921;
        pb.add(plate(0.132, 0.295, 0.036, 0.017, 0.004), m.steelBrushed, place(x, 1.44, 0.047));
        const slot = slab(0.006, 0.006, 0.002);
        for (let i = -5; i <= 5; i++) for (let j = -4; j <= 4; j++) {
          if (i * i + j * j < 23) pb.add(slot, m.black, place(x + j * 0.011, 1.477 + i * 0.014, 0.066));
        }
        pb.add(plate(0.037, 0.04, 0.013, 0.004, 0.002), m.black, place(x, 1.367, 0.068));
        pb.add(slab(0.03, 0.033, 0.012), m.steelBrushed, place(x, 1.367, 0.074));
        for (const dy of [-0.128, 0.128]) for (const dx of [-0.045, 0.045]) bolt(x + dx, 1.44 + dy, 0.065);
      }
      continue;
    }
    for (const x of [-0.132, 0.132]) {
      pb.add(slab(0.049, 0.04, 0.042), paint.bronze, place(x, 0.235, 0.02));
      bolt(x, 0.235, 0.056);
    }
    pb.add(plate(0.32, 0.047, 0.026, 0.011, 0.005), paint.bronze, place(0, 0.235, 0.043));

    if (marked) {
      pb.add(plate(1.1, 0.303, 0.034, 0.018, 0.005), m.black, place(0, 2.857, 0.016));
      for (const x of [-0.508, 0.508]) for (const dy of [-0.105, 0.105]) bolt(x, 2.857 + dy, 0.033);
      if (paint.label) pb.add(new THREE.PlaneGeometry(0.96, 0.27), paint.label, place(0, 2.857, 0.038));
    }
  }
}
