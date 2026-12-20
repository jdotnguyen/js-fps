import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { nacre, capillaries, mantleNoise } from './shepherdSkin.ts';
import { sensoryFringe } from './shepherdFringe.ts';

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

  const noise = mantleNoise(rnd);
  const shell = nacre('shield', capillaries(rnd, false), noise);
  const rostrum = nacre('bill', capillaries(rnd, true), noise);
  const flesh = nacre('limb', noise, noise);
  flesh.color.set('#c4b7c7');
  const violet = new THREE.MeshStandardMaterial({ color: '#62546e', roughness: 0.28 });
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
  const ball = new THREE.SphereGeometry(1, 14, 10);
  const bead = (parent: THREE.Object3D, p: THREE.Vector3, s: P3, m: THREE.Material): void => {
    const mesh = add(parent, ball, m);
    mesh.position.copy(p);
    mesh.scale.set(...s);
  };

  // A continuous ventral mass closes the gaps between the sliding shields.
  add(root, surf((u, s) => {
    const a = u * TAU, r = Math.pow(arch(s), 0.55) * (0.39 + 1.02 * s);
    const fold = 1 + 0.055 * Math.sin(41 * s + 2 * Math.cos(a * 2)) + 0.02 * Math.cos(a * 14 + 12 * s);
    return V(Math.cos(a) * 0.38 * r * fold, 0.98 + Math.sin(a) * 0.256 * r * fold, -1.29 + 2.23 * s);
  }, 42, 74, true), flesh);

  for (let i = 0; i < 7; i++) {
    const z = 0.42 + i * 0.058;
    const r = 0.254 + 0.019 * Math.sin(i * 0.83);
    bead(root, V(0, 1, z), [r * 1.18, r, 0.095], flesh);
  }

  // Tucked beneath the first saddle, the rostrum narrows and dips to a spoon-like lip.
  const bill: Surface = (u, s) => {
    const a = u * TAU;
    const f = Math.pow(arch(s), 0.38);
    const y = Math.sin(a), reach = 1 - (1 - s) ** 1.55;
    return V(Math.cos(a) * (0.369 - 0.148 * s) * f,
      1.107 - 0.429 * reach ** 1.6 + f * y * (y > 0 ? 0.236 - 0.173 * s : 0.17 - 0.127 * s),
      0.46 + 1.13 * reach);
  };
  add(hood, surf(bill, 48, 40, true), rostrum);
  tube(hood, Array.from({ length: 25 }, (_, j) => bill(0.25, j / 24)), s => 0.001 + 0.003 * arch(s), violet);

  // The next plate slips under the high trailing edge of its neighbour.
  const plates: Plate[] = [
    [0.99, 0.8, 0.521, 0.47, 0.994], [0.54, 0.716, 0.46, 0.416, 0.983],
    [0.14, 0.66, 0.425, 0.36, 0.965], [-0.24, 0.61, 0.374, 0.31, 0.95],
    [-0.60, 0.57, 0.281, 0.233, 0.935], [-0.91, 0.72, 0.202, 0.152, 0.925],
  ];
  plates.forEach(([front, length, width, height, base], n) => {
    const at: Surface = (u, v) => {
      const a = u * 2 - 1, wing = a * a;
      const flare = 1 + 0.16 * v - (n === 5 ? 1.09 * v : 0.06 * v * v);
      const crown = 0.714 + 0.29 * Math.sin(2.15 * v) + 0.101 * v ** 8;
      const archHeight = Math.cos(1.51 * a) * crown + 0.038 * Math.exp(-50 * wing);
      return V(width * flare * Math.sin(1.36 * a),
        base + (n === 5 ? 0.035 * v ** 6 : 0) + height * (archHeight * flare - 0.08 * wing * arch(v) - 0.19 * wing * v ** 5 * flare),
        front - length * v - width * wing * (0.64 - v * 0.13) * flare + 0.039 * Math.cos(a * 5) * v * flare);
    };
    const shield = surf(at, 48, 24);
    // Vary the vascular beds without another texture or material per plate.
    const uv = shield.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      uv.setXY(i, n % 2 ? 1 - u : u, v + 0.086 * Math.sin(n * 4 + 11 * u) * arch(v));
    }
    add(root, shield, shell);
    // A narrow rolled hem casts a sliver of shadow beneath the thin side margins.
    for (const edge of [0, 1]) {
      const lip: Surface = (u, v) => {
        const p = at(edge, v);
        p.x *= 1 - 0.034 * (1 - Math.cos(Math.PI * u));
        p.y -= 0.012 * Math.sin(Math.PI * u);
        return p;
      };
      add(root, surf(lip, 5, 24), shell);
    }
    for (const v of [0, 1]) {
      tube(root, Array.from({ length: 41 }, (_, i) => at(i / 40, v)),
        u => 0.002 + (v ? 0.009 : 0.002) * arch(u), v ? violet : shell, 54, 7);
    }
  });

  hood.add(sensoryFringe(bill, rnd));

  // Tendon sleeves fold over each hinge. All segments point along local +Y.
  const up = V(0, 1, 0);
  const rows = [0.48, -0.035, -0.575];
  for (const [row, z] of rows.entries()) for (const side of [1, -1]) {
    const id = row + (side > 0 ? 0 : 3);
    const leg = new THREE.Group();
    leg.name = 'leg' + id;
    leg.position.set(side * (0.286 - 0.024 * row), 0.925, z);
    root.add(leg);

    const spread = (1 - row) * 0.39;
    const points = [
      V(0, 0, 0), V(side * 0.58, 0.25, spread), V(side * 0.75, -0.51, spread * 1.35),
      V(side * 0.79, -0.75, spread * 1.5),
    ];
    // Pleats around the coxa close the gap under the flared plates.
    const socket: Surface = (u, v) => {
      const a = TAU * u;
      const fold = 1 + 0.082 * Math.cos(28 * v + 1.25 * Math.sin(3 * a));
      const radius = (0.158 - 0.074 * v) * fold;
      return V(side * (v - 0.62) * 0.27,
        Math.cos(a) * radius + 0.046 * (1 - v), Math.sin(a) * radius).add(leg.position);
    };
    add(root, surf(socket, 22, 29, true), flesh);
    bead(root, leg.position, [0.128, 0.1, 0.121], flesh);
    for (let k = 0; k < 3; k++) {
      const joint = new THREE.Group();
      joint.name = 'segment' + k;
      leg.add(joint);
      joint.position.copy(points[k]!);
      const axis = points[k + 1]!.clone().sub(joint.position);
      const len = axis.length();
      joint.quaternion.setFromUnitVectors(up, axis.normalize());
      const r = [0.081, 0.072, 0.038][k]!;
      const ankle = k === 2;
      const section: Surface = (u, v) => {
        const theta = TAU * u, wave = Math.sin(theta);
        const cuff = Math.exp(-(((v - 0.082) * 23) ** 2)) + Math.exp(-(((v - 0.94) * 24) ** 2));
        const belly = k === 0 ? 0.41 * (1 - v) : 0.49 * Math.exp(-(((v - 0.32) * 3.4) ** 2));
        const radius = r * (0.74 - 0.24 * v + belly + cuff * 0.22 + 0.044 * Math.cos(5 * theta + v * 3));
        return V(radius * Math.cos(theta) + side * 0.024 * arch(v), len * v, radius * wave * 0.88);
      };
      add(joint, surf(section, 14, ankle ? 18 : 32, true), flesh);
      bead(joint, V(0, 0, 0), [r * 0.97, r * 0.9, r * 0.94], flesh);
    }
    const foot = new THREE.Group();
    foot.name = 'fan';
    foot.position.copy(points[3]!);
    leg.add(foot);
    for (let digit = 0; digit < 4; digit++) {
      const yaw = (digit - 1.5) * 0.59 + (1 - row) * 0.8;
      const length = digit === 0 || digit === 3 ? 0.174 : 0.232;
      const toe: Surface = (u, v) => {
        const width = 0.008 * (1 - v) + 0.023 * arch(v) ** 0.55;
        const lateral = Math.cos(TAU * u) * width;
        const reach = v * length;
        return V(side * (Math.cos(yaw) * reach - Math.sin(yaw) * lateral),
          -0.084 * (1 - (1 - v) ** 3) + Math.sin(TAU * u) * width * (0.96 - v),
          Math.sin(yaw) * reach + Math.cos(yaw) * lateral);
      };
      add(foot, surf(toe, 10, 14, true), flesh);
      for (let i = 0; i < 11; i++) for (const edge of [0, 0.5]) {
        const v = 0.24 + i * 0.062;
        const p = toe(edge, v);
        const tip = p.clone().lerp(toe(edge, v + 0.12), 0.8);
        tip.addScaledVector(p.clone().sub(toe(0.25, v)), 0.55);
        tube(foot, [p, tip], taper(0.0028, 0.0005), flesh, 2, 3);
      }
    }
  }

  // Each joint moves independently. Batch its rigid details, keeping the fringe separate.
  const pivots: THREE.Group[] = [];
  root.traverse(o => { if (o instanceof THREE.Group) pivots.push(o); });
  for (const pivot of pivots) {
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
