import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type Fn = (u: number, t: number) => THREE.Vector3;

export function buildWaitingBench(): THREE.Group {
  const root = new THREE.Group();
  const PI = Math.PI;
  let seed = 7;
  const rand = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const mat = (color: string, roughness: number, metalness = 0, scratches = -1): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    if (scratches < 0 || !g) return m;
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(255,240,205,0.09)' : 'rgba(35,18,6,0.11)';
      g.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2);
    }
    for (let i = 0; i < scratches; i++) {
      const x = rand() * 256, y = rand() * 256;
      g.strokeStyle = i % 3 ? 'rgba(255,238,190,0.42)' : 'rgba(58,36,14,0.4)';
      g.lineWidth = 0.4 + rand() * 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rand() * 30 - 15, y + rand() * 8 - 4);
      g.stroke();
    }
    m.map = new THREE.CanvasTexture(c);
    m.map.colorSpace = THREE.SRGBColorSpace;
    m.color.set('#ffffff');
    return m;
  };
  const ochre = mat('#bd8a24', 0.52, 0, 110), wool = mat('#661b2b', 0.95, 0, 0);
  const steel = mat('#4b5150', 0.42, 0.8), rubber = mat('#20211f', 0.9);
  const brass = mat('#b99449', 0.34, 0.9), dark = mat('#35221a', 0.66, 0, 15);
  const brown = mat('#76442a', 0.62, 0, 55), oxblood = mat('#64302a', 0.58, 0, 40);
  const tan = mat('#a87945', 0.64, 0, 55), teal = mat('#31514f', 0.66, 0, 35);
  const olive = mat('#474a2d', 0.94, 0, 8), thread = mat('#cdb98b', 0.9), paper = mat('#d8c69c', 0.86);

  const add = (p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    p.add(mesh);
    return mesh;
  };
  const box = (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.008, s = 1): THREE.Mesh =>
    add(p, new RoundedBoxGeometry(w, h, d, s, Math.min(r, w * 0.49, h * 0.49, d * 0.49)), m, x, y, z);
  const tube = (p: THREE.Object3D, pts: THREE.Vector3[], r: number, m: THREE.Material, seg = 20, closed = false): THREE.Mesh =>
    add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), seg, r, 6, closed), m);
  const surface = (fn: Fn, nu: number, nv: number, thick: number): THREE.BufferGeometry => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const sides = thick ? [1, -1] : [1];
    const row = nu + 1, count = row * (nv + 1), e = 0.002;
    sides.forEach((side, s) => {
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, t = j / nv;
        const du = fn(Math.min(u + e, 1), t).sub(fn(Math.max(u - e, 0), t));
        const dv = fn(u, Math.min(t + e, 1)).sub(fn(u, Math.max(t - e, 0)));
        const p = fn(u, t).addScaledVector(dv.cross(du).normalize(), side * thick / 2);
        pos.push(p.x, p.y, p.z);
        uv.push(u, t);
        if (i < nu && j < nv) {
          const a = s * count + j * row + i;
          if (side > 0) idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
          else idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
        }
      }
    });
    if (thick) {
      const loop: number[] = [];
      for (let i = 0; i < nu; i++) loop.push(i);
      for (let j = 0; j < nv; j++) loop.push(j * row + nu);
      for (let i = nu; i > 0; i--) loop.push(nv * row + i);
      for (let j = nv; j > 0; j--) loop.push(j * row);
      const base = pos.length / 3;
      for (const k of loop) for (const n of [k, k + count]) {
        pos.push(pos[n * 3]!, pos[n * 3 + 1]!, pos[n * 3 + 2]!);
        uv.push(uv[n * 2]!, uv[n * 2 + 1]!);
      }
      loop.forEach((_, i) => {
        const f = base + i * 2, g = base + ((i + 1) % loop.length) * 2;
        idx.push(f, g, f + 1, g, g + 1, f + 1);
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };

  // Bench: molded shells on a shared beam.
  const profile = new THREE.CatmullRomCurve3([
    v(0, 0.955, 0.014), v(0, 0.93, 0.029), v(0, 0.82, 0.047), v(0, 0.64, 0.09), v(0, 0.5, 0.15),
    v(0, 0.437, 0.25), v(0, 0.425, 0.39), v(0, 0.45, 0.52), v(0, 0.44, 0.585), v(0, 0.39, 0.606)
  ]);
  const onSeat = (t: number, x: number, off: number): THREE.Vector3 => {
    const p = profile.getPointAt(t), d = profile.getTangentAt(t);
    p.x = x;
    return p.add(v(0, d.z, -d.y).multiplyScalar(off));
  };
  const lift = (s: number, t: number): number => 0.034 * s ** 4 * Math.sin(PI * (0.08 + 0.84 * t));
  const seatGeo = surface((u, t) => {
    const s = u * 2 - 1;
    return onSeat(t, s * (0.258 - 0.07 * Math.abs(t * 2 - 1) ** 10), lift(s, t));
  }, 14, 28, 0.024);
  box(root, 3.4, 0.08, 0.11, steel, 0, 0.33, 0.27);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.57;
    add(root, seatGeo, ochre, x);
    box(root, 0.3, 0.05, 0.16, steel, x, 0.39, 0.33);
    tube(root, [v(x, 0.33, 0.23), v(x, 0.46, 0.125), v(x, 0.65, 0.068)], 0.018, steel, 10);
    for (const s of [-0.15, 0.15]) add(root, new THREE.SphereGeometry(0.01, 8, 5), steel).position.copy(onSeat(0.2, x + s, 0.016));
  }
  for (const x of [-1.14, 1.14]) {
    box(root, 0.075, 0.3, 0.075, steel, x, 0.165, 0.29);
    box(root, 0.09, 0.035, 0.52, steel, x, 0.035, 0.31);
    for (const z of [0.09, 0.53]) box(root, 0.12, 0.02, 0.09, rubber, x, 0.01, z);
  }

  // Burgundy jacket draped over the fifth seat.
  const jx = 0.855;
  const cloth: Fn = (u, t) => {
    const s = u * 2 - 1;
    const q = t * (0.79 + 0.06 * s);
    const half = 0.19 + 0.035 * Math.sin(PI * t) + 0.012 * Math.sin(t * 17);
    const fold = 0.012 * Math.sin(s * 11 + t * 5) * (0.3 + t) + 0.007 * Math.sin(t * 31 + s * 4);
    const p = onSeat(q, jx + s * half + 0.012 * Math.sin(t * 9), 0.043 + lift(s * half / 0.258, q) + fold);
    p.y -= 0.06 * s * s * (1 - t) ** 5;
    return p;
  };
  add(root, surface(cloth, 22, 30, 0.012), wool);
  for (const side of [-1, 1]) add(root, surface((u, t) => {
    const w = 0.008 + 0.082 * Math.max(0, Math.sin(PI * t)) ** 0.7 * (t > 0.28 && t < 0.36 ? 0.7 : 1);
    return onSeat(0.02 + t * 0.36, jx + side * (0.01 + (1 - t) * 0.045 + u * w), 0.068 + u * 0.007);
  }, 4, 14, 0.008), wool);
  tube(root, [v(jx - 0.11, 0.89, 0.115), v(jx - 0.075, 0.945, 0.087), v(jx, 0.975, 0.066), v(jx + 0.075, 0.945, 0.087), v(jx + 0.11, 0.89, 0.115)], 0.022, wool);
  for (const t of [0.5, 0.64, 0.78]) {
    const q = t * 0.8, n = onSeat(q, 0, 0.01).sub(onSeat(q, 0, 0));
    add(root, new THREE.SphereGeometry(0.012, 8, 6), dark).position.copy(cloth(0.55, t).add(n));
  }
  const sleeve = (pts: THREE.Vector3[]): void => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 30, 0.052, 10);
    const a = geo.getAttribute('position');
    for (let i = 0; i < a.count; i++) {
      const t = Math.floor(i / 11) / 30, c = curve.getPointAt(t);
      const k = (1 - 0.3 * t) * (1 + 0.15 * Math.sin(t * 36 + (i % 11) * 1.14) * Math.sin(t * PI));
      const p = v(0, 0, 0).fromBufferAttribute(a, i).sub(c).multiplyScalar(k).add(c);
      a.setXYZ(i, p.x, p.y, p.z);
    }
    geo.computeVertexNormals();
    add(root, geo, wool);
    add(root, new THREE.SphereGeometry(0.052, 10, 7), wool).position.copy(pts[0]!);
    const cuff = add(root, new THREE.CylinderGeometry(0.039, 0.041, 0.045, 12), wool);
    cuff.position.copy(curve.getPointAt(1));
    cuff.quaternion.setFromUnitVectors(v(0, 1, 0), curve.getTangentAt(1));
  };
  sleeve([v(jx - 0.17, 0.89, 0.11), v(jx - 0.25, 0.75, 0.16), v(jx - 0.25, 0.57, 0.21), v(jx - 0.2, 0.5, 0.34), v(jx - 0.09, 0.495, 0.46)]);
  sleeve([v(jx + 0.17, 0.89, 0.11), v(jx + 0.25, 0.73, 0.16), v(jx + 0.26, 0.54, 0.25), v(jx + 0.24, 0.5, 0.51), v(jx + 0.235, 0.46, 0.64), v(jx + 0.22, 0.32, 0.66)]);

  // Vintage cases. Local front carries the stitching and tag.
  const stitchGeo = new THREE.BoxGeometry(0.013, 0.0025, 0.002);
  const suitcase = (w: number, h: number, d: number, skin: THREE.Material): THREE.Group => {
    const g = new THREE.Group();
    box(g, w, h, d, skin, 0, 0, 0, 0.035, 3);
    for (const z of [-d / 2 + 0.01, d * 0.18, d / 2 - 0.01]) {
      const a = w / 2 - (z === d * 0.18 ? 0 : 0.01), b = h / 2 - (z === d * 0.18 ? 0 : 0.01);
      const c = [v(a, b, z), v(a, -b, z), v(-a, -b, z), v(-a, b, z)];
      const path = new THREE.CurvePath<THREE.Vector3>();
      c.forEach((p, k) => {
        const prev = c[(k + 3) % 4]!, next = c[(k + 1) % 4]!;
        const enter = p.clone().add(prev.clone().sub(p).setLength(0.035));
        const exit = p.clone().add(next.clone().sub(p).setLength(0.035));
        path.add(new THREE.LineCurve3(prev.clone().add(p.clone().sub(prev).setLength(0.035)), enter));
        path.add(new THREE.QuadraticBezierCurve3(enter, p, exit));
      });
      add(g, new THREE.TubeGeometry(path, 48, 0.005, 5, true), dark);
    }
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) for (const z of [-1, 1])
        box(g, 0.055, 0.055, 0.055, brass, x * (w / 2 - 0.022), y * (h / 2 - 0.022), z * (d / 2 - 0.022), 0.022);
      box(g, 0.038, h + 0.012, d + 0.012, dark, x * w * 0.27, 0, 0, 0.018);
      add(g, new THREE.TorusGeometry(0.029, 0.005, 5, 4), brass, x * w * 0.27, h * 0.08, d / 2 + 0.01).rotation.z = PI / 4;
      box(g, 0.045, 0.03, 0.016, brass, x * w * 0.11, h / 2 - 0.045, d / 2 + 0.004);
      box(g, 0.038, 0.018, 0.042, brass, x * 0.075, h / 2 + 0.006, 0);
    }
    tube(g, [v(-0.075, h / 2, 0), v(-0.064, h / 2 + 0.045, 0), v(0, h / 2 + 0.058, 0), v(0.064, h / 2 + 0.045, 0), v(0.075, h / 2, 0)], 0.013, dark);
    const nx = Math.floor((w - 0.09) / 0.028), ny = Math.floor((h - 0.09) / 0.028);
    const stitches = new THREE.InstancedMesh(stitchGeo, thread, (nx + ny) * 2);
    const o = new THREE.Object3D();
    for (let i = 0; i < stitches.count; i++) {
      const flat = i < nx * 2;
      const k = flat ? Math.floor(i / 2) : Math.floor((i - nx * 2) / 2);
      const side = i % 2 ? 1 : -1;
      const along = ((k + 0.5) / (flat ? nx : ny) - 0.5) * ((flat ? w : h) - 0.09);
      o.position.set(flat ? along : side * (w / 2 - 0.032), flat ? side * (h / 2 - 0.032) : along, d / 2 + 0.001);
      o.rotation.z = flat ? 0 : PI / 2;
      o.updateMatrix();
      stitches.setMatrixAt(i, o.matrix);
    }
    g.add(stitches);
    return g;
  };
  const tag = (p: THREE.Object3D, from: THREE.Vector3, at: THREE.Vector3): void => {
    tube(p, [from, from.clone().lerp(at, 0.5).add(v(0.025, 0.015, 0.015)), at.clone().add(v(0, 0.03, 0))], 0.0025, thread, 10);
    const label = box(p, 0.065, 0.09, 0.006, paper, at.x, at.y, at.z);
    label.rotation.z = 0.25;
    for (const y of [-0.018, 0.002]) box(label, 0.042, 0.004, 0.002, dark, 0, y, 0.004, 0.001);
    add(label, new THREE.TorusGeometry(0.007, 0.0025, 5, 10), brass, 0, 0.03, 0.004);
  };
  const place = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, yaw: number, flat: boolean): void => {
    const holder = new THREE.Group(), item = suitcase(w, h, d, m);
    if (flat) item.rotation.set(PI / 2, PI, 0);
    tag(item, v(0.05, h / 2 + 0.047, 0), v(0.105, h / 2 - 0.09, d / 2 + 0.014));
    holder.position.set(x, y, z);
    holder.rotation.y = yaw;
    holder.add(item);
    root.add(holder);
  };
  place(0.62, 0.46, 0.22, brown, -0.78, 0.237, 0.86, 0.12, false);
  place(0.58, 0.36, 0.18, oxblood, -0.13, 0.097, 1.03, -0.18, true);
  place(0.42, 0.27, 0.14, tan, -0.16, 0.278, 1.01, 0.17, true);
  place(0.34, 0.27, 0.15, teal, -1.35, 0.142, 1.05, 0.3, false);

  // Soft duffel with sagging, creased canvas.
  const bag = new THREE.Group();
  bag.position.set(0.62, 0.005, 1.04);
  bag.rotation.y = -0.12;
  root.add(bag);
  const pow = (n: number, k: number): number => Math.sign(n) * Math.abs(n) ** k;
  const hide: Fn = (u, t) => {
    const a = u * PI * 2, s = t * 2 - 1, cap = Math.max(0, 1 - s ** 6) ** 0.4;
    const r = cap * (1 + 0.04 * Math.sin(a * 7 + s * 9) * Math.sin(s * 13 + a * 2));
    const n = Math.sin(a);
    const y = n < 0 ? pow(n, 0.45) * 0.122 : pow(n, 0.85) * (0.175 - 0.025 * Math.cos(s * PI / 2) ** 4);
    return v(s * 0.33, 0.122 + y * r, pow(Math.cos(a), 0.75) * 0.16 * r);
  };
  add(bag, surface(hide, 32, 24, 0), olive);
  for (const t of [0.14, 0.86]) tube(bag, Array.from({ length: 24 }, (_, i) => hide(i / 24, t)), 0.007, dark, 40, true);
  tube(bag, Array.from({ length: 9 }, (_, i) => hide(0.25, 0.17 + i * 0.0825).add(v(0, 0.004, 0))), 0.007, brass);
  box(bag, 0.018, 0.012, 0.045, brass, 0.2, 0.3, 0.02);
  const pocket: Fn = (u, t) => hide(-0.085 + u * 0.135, 0.3 + t * 0.4).add(v(0, 0, 0.012));
  add(bag, surface(pocket, 8, 12, 0.01), olive);
  tube(bag, [pocket(0, 0), pocket(0.5, 0), pocket(1, 0), pocket(1, 0.5), pocket(1, 1), pocket(0.5, 1), pocket(0, 1), pocket(0, 0.5)], 0.005, dark, 40, true);
  for (const z of [1, -1]) tube(bag, [
    v(-0.14, 0.07, z * 0.164), v(-0.14, 0.21, z * 0.172), v(-0.1, 0.33, z * 0.12), v(0, 0.38, z * 0.055),
    v(0.1, 0.33, z * 0.12), v(0.14, 0.21, z * 0.172), v(0.14, 0.07, z * 0.164)
  ], 0.012, dark, 32);
  tube(bag, [v(-0.31, 0.16, 0.05), v(-0.36, 0.025, 0.17), v(-0.15, 0.012, 0.25), v(0.15, 0.012, 0.22), v(0.35, 0.025, 0.15), v(0.31, 0.16, 0.05)], 0.011, dark, 32);
  for (const x of [-0.14, 0.14]) box(bag, 0.035, 0.035, 0.012, brass, x, 0.19, 0.185);
  tag(bag, v(0.11, 0.34, 0.11), v(0.22, 0.17, 0.18));

  root.name = 'vintageRailwayWaitingBench';
  return root;
}
