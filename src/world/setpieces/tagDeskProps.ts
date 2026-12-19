import * as THREE from 'three';
import { makeHeldMug } from '../../actors/heldProps.ts';
import { rounded } from '../kit/geom.ts';

// The print is a close-up across the tray. Vary both ends of each mineral band
// with the same shear so the fine strata stay continuous across the core.
function corePrint(): THREE.DataTexture {
  const w = 192, h = 128;
  const pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = (x - w / 2) / 53;
      const grain = Math.sin(135.1 * x + 873.2 * y) * 8 + Math.cos(x * y * 0.38) * 5;
      const depth = y + 4 * Math.sin(0.04 * y + r) + r * 5 + grain * 0.1;
      const band = Math.sin(depth * 0.21) * 28 + Math.sin(depth * 1.84) * 17 + Math.cos(depth * 0.14) * 37;
      const shade = Math.sqrt(Math.max(0, 1 - r * r));
      const scale = x > 163 && x < 172 && y % 10 < 5;
      const l = Math.abs(r) < 1 ? (135 + grain + band) * shade : scale ? 225 : 30 + grain * 0.6;
      pixels.set([l, l * 0.94, l * 0.82, 255], (x + y * w) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, w, h);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function buildTagDeskProps(reception: THREE.Group, office: THREE.Group) {
  const materials = new Set<THREE.Material>();
  const geometry = new Set<THREE.BufferGeometry>();
  const mat = (color: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.48 });
  const paper = mat(0xfff5dc), edge = mat(0xbfaf90), ink = mat(0x293934), gold = mat(0xe2aa57, 0.5);
  const black = mat(0x171b1b), tan = mat(0xbe8544);
  function place<T extends THREE.Object3D>(parent: THREE.Object3D, obj: T, x: number, y: number, z: number): T {
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function mesh(parent: THREE.Object3D, shape: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    materials.add(material);
    geometry.add(shape);
    const obj = place(parent, new THREE.Mesh(shape, material), x, y, z);
    obj.castShadow = obj.receiveShadow = true;
    return obj;
  }
  function block(p: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0) {
    return mesh(p, r ? rounded(w, h, d, r, 1) : new THREE.BoxGeometry(w, h, d), m, x, y, z);
  }

  // A stack of multipart forms. The top carbon is askew until she squares it.
  const stack = place(reception, new THREE.Group(), 0.12, 0, -0.24);
  block(stack, edge, 0.31, 0.045, 0.235, 0, 0.0225, 0);
  for (const h of [0.009, 0.022, 0.032]) block(stack, paper, 0.313, 0.004, 0.239, 0, h, 0);
  const forms = place(stack, new THREE.Group(), 0, 0.049, 0);
  block(forms, paper, 0.312, 0.008, 0.237, 0, 0, 0);
  block(forms, ink, 0.013, 0.001, 0.175, -0.124, 0.0045, 0);
  for (let i = 0; i < 6; i++) block(forms, edge, 0.003, 0.001, 0.18, -0.085 + i * 0.031, 0.0045, 0);
  // Shares geometry and finish with the analyst's held mug. The held-item cache owns both.
  const mug = makeHeldMug();
  mug.rotation.set(0, -1.38, 0);
  reception.add(mug);
  const badge = new THREE.Group();
  reception.add(badge);
  badge.scale.setScalar(1.28);
  block(badge, paper, 0.082, 0.118, 0.006, 0, -0.053, 0, 0.003);
  block(badge, gold, 0.025, 0.022, 0.009, 0, 0, 0);
  block(badge, ink, 0.082, 0.016, 0.007, 0, -0.09, 0);
  block(badge, mat(0x497e80), 0.036, 0.044, 0.008, -0.012, -0.041, 0);
  block(badge, ink, 0.023, 0.005, 0.008, 0.022, -0.034, 0);
  block(badge, ink, 0.019, 0.005, 0.008, 0.02, -0.049, 0);

  // Leave the front edge clear for P_card_l2. The paper and photograph never own the pickup.
  const print = corePrint();
  block(office, paper, 0.276, 0.003, 0.425, 0.089, 0.0015, 0.093);
  const image = mesh(office, new THREE.PlaneGeometry(0.254, 0.402), new THREE.MeshStandardMaterial({ map: print }), 0.089, 0.0032, 0.093);
  image.rotation.x = -Math.PI / 2;
  const folder = place(office, new THREE.Group(), 0.112, 0.005, 0);
  block(folder, tan, 0.36, 0.018, 0.302, 0, 0.009, 0, 0.005);
  block(folder, paper, 0.36, 0.009, 0.295, -0.002, 0.009, 0);
  block(folder, tan, 0.08, 0.005, 0.028, -0.112, 0.015, 0.16);
  block(folder, edge, 0.31, 0.001, 0.003, 0, 0.0185, -0.129);

  const base = place(office, new THREE.Group(), 0.173, 0, 0.54);
  block(base, black, 0.19, 0.078, 0.266, 0, 0.039, 0, 0.02);
  for (const end of [-1, 1]) block(base, gold, 0.075, 0.022, 0.06, -0.034, 0.086, end * 0.085, 0.007);
  for (let i = 0; i < 4; i++) block(base, edge, 0.026, 0.005, 0.023, 0.045, 0.08, i * 0.034 - 0.05);
  const phone = new THREE.Group();
  office.add(phone);
  block(phone, black, 0.036, 0.199, 0.042, 0, 0, 0, 0.012);
  for (const end of [-1, 1]) {
    block(phone, black, 0.064, 0.063, 0.073, 0, end * 0.09, -0.013, 0.02);
    block(phone, gold, 0.057, 0.053, 0.005, 0, end * 0.09, -0.05, 0.002);
  }
  const wire = new THREE.BufferGeometry();
  const points = new THREE.BufferAttribute(new Float32Array(48 * 3), 3);
  wire.setAttribute('position', points);
  const lead = new THREE.Line(wire, new THREE.LineBasicMaterial({ color: 0x090c0c }));
  lead.frustumCulled = false;
  office.add(lead);
  const plug = new THREE.Vector3();
  function cord(): void {
    plug.set(0, -0.11, 0).applyQuaternion(phone.quaternion).add(phone.position);
    for (let i = 0; i < points.count; i++) {
      const u = i / (points.count - 1);
      const arc = Math.sin(Math.PI * u);
      points.setXYZ(i, THREE.MathUtils.lerp(plug.x, 0.255, u) + arc * (0.105 + 0.006 * Math.sin(i * 2)),
        Math.max(0.009, THREE.MathUtils.lerp(plug.y, 0.048, u) - arc * 0.185 + 0.005 * Math.cos(i * 2)),
        THREE.MathUtils.lerp(plug.z, 0.646, u));
    }
    points.needsUpdate = true;
  }
  return {
    forms, badge, mug, folder, phone, cord,
    dispose() {
      reception.removeFromParent();
      office.removeFromParent();
      print.dispose();
      wire.dispose();
      lead.material.dispose();
      for (const item of geometry) item.dispose();
      for (const item of materials) item.dispose();
    },
  };
}
