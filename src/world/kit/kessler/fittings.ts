import * as THREE from 'three';
import type { Materials } from '../../../render/materials.ts';
import { Rng } from '../../../core/rng.ts';

/** Tint local copies only. The maps belong to the level material library. */
export function kesslerSurfaces(m: Materials) {
  function tint(source: THREE.MeshStandardMaterial, color: number, roughness = 1, metalness = 0.6) {
    const mat = source.clone();
    mat.color.setHex(color);
    mat.roughness = roughness;
    mat.metalness = metalness;
    return mat;
  }
  const paint = tint(m.servicePaint, 0x81aca2, 1, 0.15);
  paint.normalScale.setScalar(0.32);
  paint.roughnessMap = null;
  paint.roughness = 0.69;
  const floor = tint(m.concreteFloor, 0x999a96, 0.65, 0.35);
  floor.normalScale.setScalar(0.45);
  floor.roughnessMap = m.servicePaint.roughnessMap;
  return {
    paint,
    steel: tint(m.steelScratched, 0xb5aca1, 0.8),
    floor,
    bone: tint(m.paintBone, 0xcac0a7),
    ochre: tint(m.servicePaint, 0xffb32e, 0.9, 0.2),
    dark: tint(m.paintDark, 0x78736a),
    trim: tint(m.rustHeavy, 0xb3a38e),
    grate: m.grating,
    gasket: new THREE.MeshStandardMaterial({ color: 0x131718, roughness: 0.75 }),
    amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9c36).multiplyScalar(3) }),
    tube: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd5ecff).multiplyScalar(2.5) }),
  };
}
export type KesslerSurfaces = ReturnType<typeof kesslerSurfaces>;

export function fittings(group: THREE.Group) {
  function put(g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    return put(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  }
  function pipe(mat: THREE.Material, x: number, y: number, z: number, radius: number, length: number, axis: 'x' | 'y' | 'z', sides = 12) {
    const mesh = put(new THREE.CylinderGeometry(radius, radius, length, sides), mat, x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  return { put, box, pipe };
}

/** Soft contact under the furniture, shared by all the floor patches in a room. */
export function floorShadows(group: THREE.Group) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,.85)');
  fade.addColorStop(0.52, 'rgba(0,0,0,.55)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const mat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  });
  const plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
  return (x: number, z: number, w: number, d: number) => {
    const patch = new THREE.Mesh(plane, mat);
    patch.scale.set(w, 1, d);
    patch.position.set(x, 0.003, z);
    group.add(patch);
  };
}

/** Front normal +Z, mount by the back plate. */
export function cageLamp(s: KesslerSurfaces) {
  const g = new THREE.Group();
  const { pipe, box, put } = fittings(g);
  box(s.dark, 0, 0, 0.035, 0.2, 0.42, 0.07);
  pipe(s.amber, 0, 0, 0.135, 0.072, 0.25, 'y');
  for (const sign of [-1, 1]) {
    pipe(s.steel, 0, sign * 0.15, 0.135, 0.11, 0.055, 'y');
    pipe(s.dark, 0, sign * 0.19, 0.135, 0.073, 0.04, 'y');
  }
  for (let i = 0; i <= 4; i++) {
    const a = i * Math.PI / 4;
    pipe(s.dark, Math.cos(a) * 0.092, 0, 0.135 + Math.sin(a) * 0.092, 0.006, 0.26, 'y', 6);
  }
  for (const y of [-0.07, 0.07]) {
    put(new THREE.TorusGeometry(0.093, 0.006, 5, 16), s.dark, 0, y, 0.135).rotation.x = Math.PI / 2;
  }
  return g;
}

export function nameplate(s: KesslerSurfaces, name: string) {
  const g = new THREE.Group();
  const { box, put, pipe } = fittings(g);
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#243332';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#a69c82';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 1504, 352);
  ctx.fillStyle = '#f5e7c2';
  ctx.font = 'bold 306px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, 768, 299, 1360);
  const rng = new Rng(name);
  for (let i = 0; i < 22000; i++) {
    ctx.fillStyle = rng.next() < 0.5 ? '#180e0666' : '#d9bfa02c';
    ctx.fillRect(rng.next() * 1536, rng.next() * 384, rng.next() * 4, rng.next() * 3);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  box(s.dark, 0, 0, 0.045, 3.5, 0.92, 0.09);
  put(new THREE.PlaneGeometry(3.46, 0.88), new THREE.MeshStandardMaterial({ map }), 0, 0, 0.091);
  for (const x of [-1.65, 1.65]) for (const y of [-0.36, 0.36]) pipe(s.steel, x, y, 0.1, 0.026, 0.027, 'z', 6);
  for (const x of [-0.81, 0.81]) {
    box(s.steel, x, 0.63, 0.14, 1.51, 0.12, 0.28);
    pipe(s.tube, x, 0.555, 0.21, 0.036, 1.43, 'x');
  }
  return g;
}

export function viewport(s: KesslerSurfaces) {
  const g = new THREE.Group();
  const { pipe, put } = fittings(g);
  pipe(s.dark, 0, 0, 0.04, 0.54, 0.08, 'z', 48);
  pipe(s.steel, 0, 0, 0.08, 0.49, 0.07, 'z', 48);
  pipe(s.gasket, 0, 0, 0.12, 0.405, 0.035, 'z', 48);
  const sea = document.createElement('canvas');
  sea.width = sea.height = 256;
  const ctx = sea.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 70, 250);
  grad.addColorStop(0, '#143953');
  grad.addColorStop(1, '#030817');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const rng = new Rng(18);
  for (let n = 0; n < 320; n++) {
    ctx.fillStyle = n % 5 ? '#96d2e453' : '#bfe5ffae';
    ctx.fillRect(256 * rng.next(), 256 * rng.next(), 1.3, 1);
  }
  const map = new THREE.CanvasTexture(sea);
  map.colorSpace = THREE.SRGBColorSpace;
  put(new THREE.CircleGeometry(0.38, 48), new THREE.MeshBasicMaterial({ map }), 0, 0, 0.139);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    pipe(s.trim, 0.45 * Math.sin(a), 0.45 * Math.cos(a), 0.125, 0.024, 0.04, 'z', 6);
  }
  return g;
}
