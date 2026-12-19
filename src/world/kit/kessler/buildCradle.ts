import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];
type P2 = [number, number];
type Axis = 'x' | 'y' | 'z';

export function buildCradle(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'PelagicRecoveryCradle';
  let seed = 7193;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const vec = (p: V3) => new THREE.Vector3(...p);

  const canvas = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const e = document.createElement('canvas');
    e.width = w;
    e.height = h;
    const c = e.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    draw(c);
    const t = new THREE.CanvasTexture(e);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const wear = (c: CanvasRenderingContext2D, w: number, h: number, n: number) => {
    for (let i = 0; i < n * 7; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(10,20,20,.18)' : 'rgba(225,215,180,.09)';
      c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    for (let i = 0; i < n / 9; i++) {
      c.fillStyle = 'rgba(105,55,25,.16)';
      c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 8 + rnd() * h * 0.2);
    }
    c.lineWidth = 1.3;
    for (let i = 0; i < n / 3; i++) {
      const x = rnd() < 0.5 ? rnd() * w * 0.12 : w - rnd() * w * 0.12;
      const y = rnd() * h;
      c.strokeStyle = rnd() > 0.35 ? '#929993' : '#4b3023';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rnd() * 16 - 8, y + rnd() * 9);
      c.stroke();
    }
  };
  const std = (color: number, metalness: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const paint = (base: string) => {
    const map = canvas(512, 512, c => {
      c.fillStyle = base;
      c.fillRect(0, 0, 512, 512);
      wear(c, 512, 512, 360);
    });
    return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.6, metalness: 0.35, roughness: 0.55 });
  };
  const teal = paint('#29575a'), yellow = paint('#b58b2b');
  const steel = std(0x89918f, 0.85, 0.38), chrome = std(0xc5cecb, 1, 0.18);
  const brass = std(0xa98248, 0.85, 0.34), rubber = std(0x141718, 0, 0.82);
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xd9d0b6, roughness: 0.22, clearcoat: 1 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xb96b13, emissive: 0xff8a13, emissiveIntensity: 0.65, roughness: 0.2 });

  const cache = new Map<string, THREE.BufferGeometry>();
  const geo = (key: string, make: () => THREE.BufferGeometry) => {
    let g = cache.get(key);
    if (!g) cache.set(key, (g = make()));
    return g;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: V3 = [0, 0, 0]) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...p);
    root.add(o);
    return o;
  };
  const box = (s: V3, p: V3, m: THREE.Material, r = 0.018) =>
    mesh(geo(`b${s}/${r}`, () => new RoundedBoxGeometry(...s, 2, Math.min(r, Math.min(...s) * 0.4))), m, p);
  const cyl = (r: number, l: number, p: V3, m: THREE.Material, axis: Axis = 'y', n = 20) => {
    const o = mesh(geo(`c${r}/${l}/${n}`, () => new THREE.CylinderGeometry(r, r, l, n)), m, p);
    if (axis === 'x') o.rotation.z = Math.PI / 2;
    if (axis === 'z') o.rotation.x = Math.PI / 2;
    return o;
  };
  const span = (a: THREE.Vector3, b: THREE.Vector3, o: THREE.Mesh) => {
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  };
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) =>
    span(a, b, cyl(r, a.distanceTo(b), [0, 0, 0], m));
  const torus = (r: number, t: number, p: V3, m: THREE.Material) =>
    mesh(geo(`t${r}/${t}`, () => new THREE.TorusGeometry(r, t, 8, 24)), m, p);
  const bolt = (p: V3, axis: Axis, r = 0.027) => {
    cyl(r * 1.4, 0.012, p, steel, axis);
    cyl(r, 0.038, p, brass, axis, 6);
  };
  const extrude = (pts: P2[], depth: number) => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };

  const stripes = new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvas(1024, 64, c => {
    c.fillStyle = '#b79232';
    c.fillRect(0, 0, 1024, 64);
    c.fillStyle = '#171c1c';
    for (let x = -64; x < 1024; x += 80) {
      c.beginPath();
      c.moveTo(x, 64);
      c.lineTo(x + 40, 64);
      c.lineTo(x + 104, 0);
      c.lineTo(x + 64, 0);
      c.fill();
    }
    wear(c, 1024, 64, 300);
  }) });
  const label = new THREE.MeshStandardMaterial({ roughness: 0.55, map: canvas(1024, 256, c => {
    c.fillStyle = '#d5cbb0';
    c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = c.fillStyle = '#173538';
    c.lineWidth = 12;
    c.strokeRect(18, 18, 988, 220);
    c.textAlign = 'center';
    c.font = 'bold 70px monospace';
    c.fillText('PELAGIC RESCUE CRADLE', 512, 100, 940);
    c.font = 'bold 44px monospace';
    c.fillText('PRC-7  ·  SAFE LOAD 12 000 kg', 512, 166);
    c.fillText('KEEP CLEAR OF MOVING ARMS', 512, 218);
    wear(c, 1024, 256, 120);
  }) });
  const dial = new THREE.MeshStandardMaterial({ roughness: 0.3, map: canvas(256, 256, c => {
    c.fillStyle = '#ded5bb';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = c.fillStyle = '#152527';
    c.lineWidth = 5;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.75 + i * 0.15);
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
      c.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
      c.stroke();
    }
    c.textAlign = 'center';
    c.font = 'bold 30px monospace';
    c.fillText('BAR', 128, 188);
    c.beginPath();
    c.moveTo(128, 128);
    c.lineTo(178, 72);
    c.stroke();
  }) });
  const webbing = canvas(128, 1024, c => {
    c.fillStyle = '#202627';
    c.fillRect(0, 0, 128, 1024);
    for (let y = 0; y < 1024; y += 9) {
      c.fillStyle = '#2b3233';
      c.fillRect(0, y, 128, 3);
    }
    c.fillStyle = '#b4ac92';
    for (let y = 0; y < 1024; y += 18) {
      c.fillRect(12, y, 3, 11);
      c.fillRect(113, y, 3, 11);
    }
    wear(c, 128, 1024, 180);
    for (const y of [260, 764]) {
      c.save();
      c.translate(64, y);
      c.rotate(-Math.PI / 2);
      c.textAlign = 'center';
      c.fillStyle = '#d8ceb0';
      c.font = 'bold 30px monospace';
      c.fillText('SWL 4.5 t  LIFT', 0, 10);
      c.restore();
    }
  });
  const sling = new THREE.MeshStandardMaterial({ map: webbing, bumpMap: webbing, bumpScale: 1.2, roughness: 0.84 });

  // Low skid, cross members, screw clamps and lifting eyes
  const runner = extrude([[-2.98, 0.16], [-2.78, 0.008], [2.78, 0.008], [2.98, 0.16], [2.9, 0.2], [2.73, 0.08], [-2.73, 0.08], [-2.9, 0.2]], 0.32);
  const clampG = extrude([[-0.19, 0], [0.19, 0], [0.19, 0.1], [-0.07, 0.1], [-0.07, 0.34], [0.19, 0.34], [0.19, 0.45], [-0.19, 0.45]], 0.14);
  for (const s of [-1, 1]) {
    const z = s * 1.52;
    mesh(runner, steel, [0, 0, z]);
    box([5.5, 0.19, 0.11], [0, 0.17, z], teal);
    box([5.55, 0.055, 0.31], [0, 0.285, z], teal);
    for (let x = -2.6; x <= 2.61; x += 0.4) bolt([x, 0.32, z + s * 0.09], 'y');
    for (const sx of [-1, 1]) {
      const plate = box([1.05, 0.15, 0.035], [sx * 2.04, 0.18, s * 1.67], teal);
      const hz = mesh(geo('hz', () => new THREE.PlaneGeometry(0.98, 0.1)), stripes, [plate.position.x, 0.18, s * 1.69]);
      if (s < 0) hz.rotation.y = Math.PI;
      const c = mesh(clampG, yellow, [sx * 2.57, 0.31, z]);
      if (sx < 0) c.rotation.y = Math.PI;
      const x = sx * 2.66;
      cyl(0.032, 0.25, [x, 0.67, z], chrome);
      for (let y = 0.57; y < 0.67; y += 0.022) torus(0.033, 0.006, [x, y, z], steel).rotation.x = Math.PI / 2;
      cyl(0.075, 0.035, [x, 0.54, z], brass);
      cyl(0.018, 0.25, [x, 0.79, z], steel, 'x');
      torus(0.085, 0.025, [sx * 2.88, 0.3, z], steel);
      box([0.18, 0.07, 0.3], [sx * 2.82, 0.22, z], steel);
    }
  }
  for (const x of [-2.55, -1.38, 0, 1.38, 2.55]) {
    box([0.22, 0.17, 3], [x, 0.17, 0], teal);
    for (const z of [-1.25, -0.45, 0.45, 1.25]) bolt([x, 0.265, z], 'y');
  }
  for (const z of [-0.35, 0, 0.35]) box([5.1, 0.035, 0.07], [0, 0.275, z], steel);

  // Spreader bars with split clamp collars
  for (const s of [-1, 1]) {
    const z = s * 1.42;
    cyl(0.08, 4.7, [0, 2.25, z], steel, 'x', 28);
    for (const x of [-2.3, -1.6, 1.6, 2.3]) {
      cyl(0.13, 0.09, [x, 2.25, z], teal, 'x', 28);
      for (const d of [-1, 1]) {
        box([0.09, 0.055, 0.09], [x, 2.25, z + d * 0.13], brass);
        bolt([x, 2.29, z + d * 0.14], 'y', 0.018);
      }
    }
  }

  // Articulated fork towers, rams, hoses, insulators and strobes
  const yoke = new THREE.Shape();
  yoke.moveTo(-0.18, 0.2);
  yoke.lineTo(-0.18, -0.07);
  yoke.quadraticCurveTo(-0.14, -0.24, 0, -0.24);
  yoke.quadraticCurveTo(0.14, -0.24, 0.18, -0.07);
  yoke.lineTo(0.18, 0.2);
  yoke.lineTo(0.105, 0.2);
  yoke.lineTo(0.095, 0);
  yoke.absarc(0, 0, 0.095, 0, Math.PI, true);
  yoke.lineTo(-0.105, 0.2);
  yoke.closePath();
  const fork = new THREE.ExtrudeGeometry(yoke, { depth: 0.06, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  fork.translate(0, 0, -0.03);
  fork.rotateY(Math.PI / 2);
  const profile: P2[] = [[0, 0], [0.07, 0], [0.07, 0.04]];
  for (let y = 0.05; y < 0.25; y += 0.055) profile.push([0.045, y], [0.1, y + 0.018], [0.095, y + 0.03], [0.045, y + 0.045]);
  profile.push([0.055, 0.28], [0, 0.28]);
  const insulator = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 24);

  for (const x of [-1.38, 1.38]) for (const s of [-1, 1]) {
    const a: V3 = [x, 0.52, s * 1.48], b: V3 = [x, 1.38, s * 1.64], c: V3 = [x, 2.01, s * 1.42];
    box([0.48, 0.12, 0.38], [x, 0.36, s * 1.48], teal, 0.035);
    for (const d of [-0.12, 0.12]) {
      box([0.065, 0.26, 0.24], [x + d, 0.51, s * 1.48], teal, 0.03);
      for (const [p, q] of [[a, b], [b, c]] as [V3, V3][]) {
        const u = vec([x + d * 0.75, p[1], p[2]]), v = vec([x + d * 0.75, q[1], q[2]]);
        span(u, v, box([0.065, u.distanceTo(v), 0.18], [0, 0, 0], yellow, 0.028));
      }
    }
    rod(vec(a).lerp(vec(b), 0.2), vec(a).lerp(vec(b), 0.8), 0.045, teal);
    for (const p of [a, b, c]) {
      cyl(0.065, 0.34, p, steel, 'x');
      for (const d of [-0.18, 0.18]) {
        cyl(0.105, 0.035, [x + d, p[1], p[2]], brass, 'x', 28);
        bolt([x + d * 1.14, p[1], p[2]], 'x', 0.04);
      }
    }
    const r0 = vec([x, 0.36, s * 0.93]), r1 = vec([x, 1.33, s * 1.57]);
    const at = (t: number) => r0.clone().lerp(r1, t);
    box([0.25, 0.13, 0.2], [x, 0.3, s * 0.93], steel);
    rod(at(0), at(0.62), 0.085, teal);
    rod(at(0.6), at(1), 0.043, chrome);
    for (const t of [0.08, 0.56, 0.62]) rod(at(t), at(t + 0.04), 0.103, brass);
    for (const p of [r0, r1]) cyl(0.06, 0.25, [p.x, p.y, p.z], steel, 'x');
    const side = Math.sign(x);
    for (const [d, t] of [[-0.06, 0.15], [0.06, 0.48]] as P2[]) {
      const end = at(t).add(new THREE.Vector3(-side * 0.1, 0, 0));
      const start = vec([side * 0.63, 0.45 + d, s * 1.4]);
      const path = new THREE.CatmullRomCurve3([start, vec([side * 0.9, 0.38 + d, s * 1.24]), vec([side * 1.05, 0.65 + d * 2, s * 1.07]), end]);
      mesh(new THREE.TubeGeometry(path, 40, 0.028, 9), rubber);
      rod(start, path.getPointAt(0.09), 0.041, brass);
      rod(path.getPointAt(0.91), end, 0.041, brass);
    }
    rod(vec(c), vec([x, 2.05, s * 1.42]), 0.11, yellow);
    for (const d of [-0.11, 0.11]) mesh(fork, yellow, [x + d, 2.25, s * 1.42]);
    cyl(0.025, 0.37, [x, 2.42, s * 1.42], chrome, 'z');
    for (const d of [-1, 1]) bolt([x, 2.42, s * 1.42 + d * 0.18], 'z');
    const z = s * 1.65;
    rod(vec([x, 2.08, s * 1.5]), vec([x, 2.38, z]), 0.035, steel);
    box([0.21, 0.045, 0.18], [x, 2.38, z], steel);
    mesh(insulator, ceramic, [x, 2.4, z]);
    cyl(0.095, 0.09, [x, 2.72, z], brass);
    cyl(0.065, 0.13, [x, 2.82, z], amber);
    mesh(geo('dome', () => new THREE.SphereGeometry(0.065, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), amber, [x, 2.885, z]);
    for (const [dx, dz] of [[-0.085, 0], [0.085, 0], [0, -0.085], [0, 0.085]] as P2[]) cyl(0.007, 0.22, [x + dx, 2.87, z + dz], steel);
    for (const y of [2.82, 2.98]) torus(0.085, 0.008, [x, y, z], steel).rotation.x = Math.PI / 2;
  }

  // Draped slings with brass buckles; centre top is 0.64 m
  const half: P2[] = [[1.54, 2.06], [1.53, 2.27], [1.42, 2.357], [1.315, 2.27], [1.25, 1.95], [1.12, 1.35], [0.94, 0.84], [0.58, 0.645]];
  const pts: P2[] = [...half.map(([z, y]): P2 => [-z, y]), [0, 0.615], ...half.slice().reverse()];
  for (const x of [-2, -0.75, 0.75, 2]) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([z, y]) => vec([x, y, z])), false, 'centripetal');
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    const w = 0.17, h = 0.025, n = 100;
    const faces: [P2, P2][] = [[[-w, h], [w, h]], [[w, h], [w, -h]], [[w, -h], [-w, -h]], [[-w, -h], [-w, h]]];
    for (const face of faces) for (let i = 0; i <= n; i++) {
      const t = i / n, p = curve.getPointAt(t);
      const normal = curve.getTangentAt(t).cross(new THREE.Vector3(1, 0, 0)).normalize();
      const k = pos.length / 3;
      face.forEach(([dx, dy], j) => {
        pos.push(p.x + dx, p.y + normal.y * dy, p.z + normal.z * dy);
        uv.push(1 - j, t);
      });
      if (i < n) index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    mesh(g, sling);
    for (const t of [0.008, 0.21, 0.79, 0.992]) {
      const p = curve.getPointAt(t), up = curve.getTangentAt(t);
      const right = new THREE.Vector3(1, 0, 0);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, right.clone().cross(up)));
      const part = (s: V3, o: V3) => {
        const m = box(s, [0, 0, 0], brass, 0.012);
        m.quaternion.copy(q);
        m.position.copy(vec(o).applyQuaternion(q).add(p));
      };
      for (const d of [-1, 1]) {
        part([0.43, 0.035, 0.085], [0, d * 0.09, 0]);
        part([0.045, 0.21, 0.085], [d * 0.195, 0, 0]);
      }
      part([0.035, 0.2, 0.095], [0, 0, 0]);
    }
  }

  // Manifold consoles, nameplates, gauges and indicators
  for (const s of [-1, 1]) {
    box([1.3, 0.34, 0.36], [0, 0.48, s * 1.49], teal, 0.04);
    const face = (g: THREE.BufferGeometry, m: THREE.Material, p: V3) => {
      const o = mesh(g, m, p);
      if (s < 0) o.rotation.y = Math.PI;
    };
    face(geo('name', () => new THREE.PlaneGeometry(1.12, 0.28)), label, [0, 0.48, s * 1.673]);
    for (const x of [-0.6, 0.6]) for (const y of [0.36, 0.6]) bolt([x, y, s * 1.675], 'z', 0.018);
    for (const x of [-0.38, 0]) {
      cyl(0.035, 0.12, [x, 0.69, s * 1.54], brass);
      cyl(0.12, 0.08, [x, 0.83, s * 1.57], brass, 'z', 32);
      face(geo('dial', () => new THREE.CircleGeometry(0.1, 32)), dial, [x, 0.83, s * 1.613]);
      torus(0.108, 0.013, [x, 0.83, s * 1.615], chrome);
    }
    for (const x of [0.25, 0.38, 0.51]) {
      cyl(0.043, 0.04, [x, 0.67, s * 1.57], steel);
      cyl(0.028, 0.055, [x, 0.71, s * 1.57], amber);
    }
  }
  return root;
}
