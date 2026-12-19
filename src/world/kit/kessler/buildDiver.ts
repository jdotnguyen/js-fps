import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type P3 = [number, number, number];
type Plate = [front: number, length: number, width: number, height: number, base: number];
type Surface = (u: number, v: number) => THREE.Vector3;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const arch = (s: number): number => Math.max(0, Math.sin(Math.PI * s));

export function buildDiver(): THREE.Group {
  let seed = 7319;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const texture = (base: string, stain: string, lines: number): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      g.globalAlpha = i < 240 ? 0.07 : 0.2;
      g.fillStyle = i % 3 ? stain : '#fff8e8';
      g.beginPath();
      g.arc(rnd() * 512, rnd() * 512, i < 240 ? 5 + rnd() * 24 : 0.4 + rnd() * 1.3, 0, TAU);
      g.fill();
    }
    g.strokeStyle = stain;
    for (let i = 0; i < lines; i++) {
      g.globalAlpha = 0.08 + rnd() * 0.18;
      g.lineWidth = 0.5 + rnd() * 1.5;
      g.beginPath();
      const y = (i / lines) * 512;
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x * 0.049) * 4 + rnd() * 3);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  const mat = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, ...p });
  const porcelainMap = texture('#e8dfd0', '#8d788b', 34);
  const fleshMap = texture('#cfc0bd', '#76557b', 8);
  const shell = mat({ map: porcelainMap, bumpMap: porcelainMap, bumpScale: 0.6, roughness: 0.27, emissive: '#211b24', emissiveIntensity: 0.35 });
  const flesh = mat({ map: fleshMap, bumpMap: fleshMap, bumpScale: 1.2, transparent: true, opacity: 0.86, emissive: '#35233b', emissiveIntensity: 0.4 });
  const violet = mat({ color: '#765083', emissive: '#2d1240', roughness: 0.3 });
  const vein = mat({ color: '#66b9c6', emissive: '#176d82', emissiveIntensity: 0.65 });
  const amber = mat({ color: '#b98643', emissive: '#a75a12', emissiveIntensity: 0.55 });

  const root = new THREE.Group();
  root.name = 'scavenger';
  const hood = new THREE.Group();
  hood.name = 'hood';
  root.add(hood);

  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, m);
    parent.add(mesh);
    return mesh;
  };

  const surf = (f: Surface, nu: number, nv: number, closed = false): THREE.BufferGeometry => {
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const p = f(i / nu, j / nv);
        pos.push(p.x, p.y, p.z);
        uv.push(i / nu, j / nv);
        if (i < nu && j < nv) {
          const a = i * (nv + 1) + j, b = a + nv + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    if (closed) {
      const n = g.getAttribute('normal');
      for (let j = 0; j <= nv; j++) {
        const k = nu * (nv + 1) + j;
        const a = V(n.getX(j) + n.getX(k), n.getY(j) + n.getY(k), n.getZ(j) + n.getZ(k)).normalize();
        n.setXYZ(j, a.x, a.y, a.z);
        n.setXYZ(k, a.x, a.y, a.z);
      }
    }
    return g;
  };

  const tube = (parent: THREE.Object3D, pts: THREE.Vector3[], radius: (s: number) => number, m: THREE.Material, seg = 28, sides = 10): void => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const frames = curve.computeFrenetFrames(seg, false);
    add(parent, surf((u, v) => {
      const j = Math.round(v * seg), r = radius(v);
      return curve.getPointAt(v)
        .addScaledVector(frames.normals[j]!, Math.cos(u * TAU) * r)
        .addScaledVector(frames.binormals[j]!, Math.sin(u * TAU) * r);
    }, sides, seg, true), m);
  };

  const taper = (a: number, b: number) => (s: number): number => a + (b - a) * s;
  const ball = new THREE.SphereGeometry(1, 20, 14);
  const bead = (parent: THREE.Object3D, p: THREE.Vector3, s: P3, m: THREE.Material): void => {
    const mesh = add(parent, ball, m);
    mesh.position.copy(p);
    mesh.scale.set(...s);
  };

  // Soft segmented slug body and glowing viscera
  add(root, surf((u, s) => {
    const t = u * TAU, r = Math.pow(arch(s), 0.6);
    const lump = 1 + 0.045 * Math.sin(s * 49) * Math.abs(Math.sin(t * 2)) + 0.018 * Math.sin(t * 13 + s * 11);
    const y = Math.sin(t) * 0.28 * r * lump * (Math.sin(t) < 0 ? 0.75 : 1);
    return V(Math.cos(t) * 0.45 * r * lump, 1 + y + 0.025 * Math.sin(s * 6), -1.15 + 2.2 * s);
  }, 56, 90, true), flesh);
  for (let i = 0; i < 9; i++) {
    bead(root, V(Math.sin(i * 2.4) * 0.22, 0.79 + 0.02 * (i % 2), -0.65 + i * 0.15), [0.035, 0.025, 0.065], amber);
  }

  // Ruffled lateral mantle
  for (const side of [-1, 1]) {
    const edge: Surface = (u, s) => V(
      side * (0.4 * Math.pow(arch(s), 0.6) + u * 0.17 * arch(s)),
      0.95 - 0.08 * u + Math.sin(s * 65) * 0.035 * u * arch(s),
      -1.12 + 2.1 * s + Math.cos(s * 65) * 0.012 * u,
    );
    add(root, surf(edge, 8, 100), flesh);
    tube(root, Array.from({ length: 65 }, (_, i) => edge(1, i / 64)), s => 0.003 + 0.009 * arch(s), violet, 150, 7);
  }

  // Nested horseshoe hoods with ridges, curled lips and branching veins
  const plates: [Plate, Plate, Plate, Plate, Plate, Plate] = [
    [1.22, 0.52, 0.5, 0.37, 1.0], [0.86, 0.52, 0.55, 0.41, 0.98], [0.5, 0.5, 0.55, 0.4, 0.98],
    [0.15, 0.48, 0.52, 0.38, 0.97], [-0.2, 0.47, 0.45, 0.33, 0.97], [-0.54, 0.49, 0.35, 0.28, 0.96],
  ];
  plates.forEach(([front, length, width, height, base], n) => {
    const parent = n < 2 ? hood : root;
    const at = (a: number, v: number, lift = 0): THREE.Vector3 => {
      const q = a * 1.36, lip = Math.pow(v, 7) * 0.045 + (n ? 0 : Math.pow(1 - v, 5) * 0.07);
      const ridge = 0.035 * Math.exp(-a * a * 45) + 0.006 * Math.pow(Math.cos(a * 17), 6);
      const w = width * (1 - 0.18 * v * v) + lip * 0.5 + lift;
      const h = height * (0.91 + 0.1 * v * v) + lip + ridge + lift;
      return V(
        Math.sin(q) * w,
        base + Math.cos(q) * h,
        front - length * v - 0.2 * a ** 4 + 0.022 * Math.cos(a * 11) * v + 0.008 * Math.sin(a * 5 + n),
      );
    };
    add(parent, surf((u, v) => at(u * 2 - 1, v), 64, 28), shell);
    add(parent, surf((u, v) => at(u * 2 - 1, v, -0.018), 48, 16), violet);
    for (const v of n ? [1] : [0, 1]) {
      const rim = (lift: number, dv: number): THREE.Vector3[] =>
        Array.from({ length: 33 }, (_, i) => at(i / 16 - 1, Math.abs(v - dv), lift));
      tube(parent, rim(0, 0), s => 0.007 + 0.019 * arch(s), violet, 80, 9);
      tube(parent, rim(0.012, 0.075), s => 0.002 + 0.003 * arch(s), shell, 64, 6);
    }
    for (let k = 0; k < 7; k++) {
      let a = (k - 3) * 0.24 + (rnd() - 0.5) * 0.1;
      const path: [number, number][] = [];
      for (let i = 0; i < 6; i++) {
        path.push([a, 0.95 - i * 0.13]);
        a += (rnd() - 0.5) * 0.14 + (k - 3) * 0.012;
      }
      tube(parent, path.map(([x, v]) => at(x, v, 0.005)), taper(0.0055, 0.001), vein, 26, 5);
      for (const i of [1, 3]) {
        const [x, v] = path[i]!, d = (i === 1 ? 1 : -1) * 0.08;
        tube(parent, [at(x, v, 0.005), at(x + d * 0.6, v - 0.08, 0.005), at(x + d, v - 0.2, 0.005)], taper(0.003, 0.0005), vein, 12, 5);
      }
    }
  });

  // Trailing sensory feelers and tail spine
  for (let i = 0; i < 18; i++) {
    const x = (i / 17 - 0.5) * 0.48, r = rnd(), low = 0.14 + rnd() * 0.45;
    const pts = [
      V(x * 0.7, 0.98, 0.91 - Math.abs(x) * 0.3),
      V(x, 0.83, 1.14 + r * 0.07),
      V(x * 1.55 + Math.sin(i) * 0.04, (low + 0.85) / 2, 1.17 + r * 0.15),
      V(x * 1.8, low, 1.18 + r * 0.18),
      V(x * 1.9 + Math.cos(i) * 0.05, low + 0.025, 1.27 + r * 0.12),
    ];
    tube(hood, pts, s => 0.014 * (1 - s) + 0.002, i % 3 ? flesh : violet, 44, 7);
    bead(hood, pts[4]!, [0.006, 0.009, 0.006], i % 4 ? vein : amber);
  }
  tube(root, [V(0, 1, -1.08), V(0, 1.02, -1.22), V(0.02, 0.91, -1.34), V(0, 0.82, -1.43)], taper(0.065, 0.002), shell, 40, 12);

  // Six folding articulated legs with split grasping toes
  const rows: [[number, number], [number, number], [number, number]] = [[0.48, 0.3], [-0.08, 0.02], [-0.62, -0.3]];
  [1, -1].forEach((side, sideIndex) => rows.forEach(([z, dz], row) => {
    const leg = new THREE.Group();
    leg.name = `leg${sideIndex * 3 + row}`;
    leg.position.set(side * 0.33, 0.9, z);
    root.add(leg);
    const joints: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
      V(0, 0, 0), V(side * 0.39, 0.42, dz * 0.45), V(side * 0.66, -0.3, dz), V(side * 0.68, -0.75, dz * 1.2),
    ];
    const thick: [number, number, number] = [0.082, 0.064, 0.043];
    thick.forEach((r, k) => {
      const a = joints[k]!, b = joints[k + 1]!;
      const mid = a.clone().lerp(b, 0.5).add(V(side * 0.05, 0.035, 0));
      const curve = new THREE.CatmullRomCurve3([a, mid, b]);
      tube(leg, [a, mid, b], s => r * (0.55 + 0.45 * arch(s)) * (1 + 0.035 * Math.sin(s * 55)), flesh, 36, 14);
      const sheath = Array.from({ length: 9 }, (_, i) => curve.getPointAt(0.09 + i * 0.085));
      tube(leg, sheath, s => r * 1.12 * (0.65 + 0.4 * arch(s * 0.85)), shell, 30, 16);
      tube(leg, sheath.map(p => p.clone().add(V(side * r * 0.9, r * 0.8, 0))), s => 0.001 + 0.004 * arch(s), vein, 24, 5);
      bead(leg, b, [r * 0.72, r * 0.68, r * 0.78], violet);
      for (let i = 2; i < 7; i += 2) {
        const p = sheath[i]!;
        tube(leg, [p, p.clone().add(V(side * r * 1.5, r * 0.5, -0.015)), p.clone().add(V(side * r * 1.9, -0.015, -0.04))], taper(0.006, 0.0005), shell, 10, 6);
      }
    });
    const foot = joints[3];
    for (const [tx, tz] of [[0.04, 0.18], [0.17, 0.06], [0.08, -0.15]] as const) {
      const step = (f: number, y: number): THREE.Vector3 => V(foot.x + side * tx * f, y, foot.z + tz * f);
      tube(leg, [foot, step(0.45, -0.79), step(0.8, -0.86)], taper(0.032, 0.019), shell, 20, 10);
      bead(leg, step(0.8, -0.86), [0.022, 0.021, 0.022], violet);
      tube(leg, [step(0.8, -0.86), step(1, -0.877), step(1.15, -0.896)], taper(0.019, 0.003), violet, 16, 8);
    }
  }));

  // The hood and each leg move independently. Batch rigid details within
  // those pivots, leaving the translucent folds separate for depth sorting.
  for (const pivot of [root, ...root.children.filter(child => child instanceof THREE.Group)]) {
    const batches = new Map<THREE.Material, THREE.Mesh[]>();
    for (const child of pivot.children) {
      if (!(child instanceof THREE.Mesh) || child.material.transparent) continue;
      const batch = batches.get(child.material) ?? [];
      batch.push(child);
      batches.set(child.material, batch);
    }
    for (const [material, meshes] of batches) {
      if (meshes.length < 2) continue;
      const pieces = meshes.map(mesh => {
        mesh.updateMatrix();
        return mesh.geometry.clone().applyMatrix4(mesh.matrix);
      });
      const combined = mergeGeometries(pieces, false);
      for (const piece of pieces) piece.dispose();
      if (!combined) continue;
      for (const mesh of meshes) {
        pivot.remove(mesh);
        mesh.geometry.dispose();
      }
      pivot.add(new THREE.Mesh(combined, material));
    }
  }
  return root;
}
