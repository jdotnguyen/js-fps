import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V = readonly [number, number, number];
type Bin = { p: number[]; n: number[]; u: number[]; c: number[] };

export function buildSeabed(): THREE.Group {
  let seed = 7331;
  const R = (a = 0, b = 1): number => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas unavailable');
    draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const wear = canvas(512, 512, g => {
    g.fillStyle = '#e4e6e0';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = R() < 0.55 ? 'rgba(30,50,50,.22)' : 'rgba(255,255,245,.3)';
      g.fillRect(R(0, 512), R(0, 512), R(1, 4), R(1, 4));
    }
    for (let i = 0; i < 90; i++) {
      const x = R(0, 512), y = R(0, 512), len = R(20, 110);
      const s = g.createLinearGradient(0, y, 0, y + len);
      s.addColorStop(0, 'rgba(105,55,25,.6)');
      s.addColorStop(1, 'rgba(105,55,25,0)');
      g.fillStyle = s;
      g.fillRect(x, y, R(2, 7), len);
    }
    for (let y = 4; y < 512; y += 128) {
      g.fillStyle = 'rgba(20,35,40,.45)';
      g.fillRect(0, y, 512, 3);
      for (let x = 8; x < 512; x += 32) {
        g.fillRect(x, y + 8, 5, 5);
        g.fillRect(y, x, 3, 18);
      }
    }
  });
  wear.wrapS = wear.wrapT = THREE.RepeatWrapping;

  const labels = ['ABYSSAL WORKS  HAB-01', 'PRESSURE LAB  HAB-02', 'CREW QUARTERS  HAB-03', 'DERRICK No.7  ▲ 40 T', 'MINNOW  M-4', '⚠ KEEP CLEAR OF HOIST', 'O₂ MAIN  →  18 BAR', 'DEPTH 2140 m'];
  const atlas = canvas(512, 512, g => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    labels.forEach((text, i) => {
      const y = i * 64;
      g.fillStyle = '#17363a';
      g.fillRect(0, y, 512, 64);
      g.strokeStyle = '#b8944f';
      g.lineWidth = 6;
      g.strokeRect(4, y + 4, 504, 56);
      g.fillStyle = '#eee5c8';
      g.font = 'bold 34px "Arial Narrow", Arial';
      g.fillText(text, 256, y + 34, 470);
      for (let j = 0; j < 80; j++) {
        g.fillStyle = 'rgba(100,115,100,.35)';
        g.fillRect(R(0, 512), y + R(0, 64), R(1, 6), 2);
      }
    });
  });

  const sky = canvas(512, 256, g => {
    const v = g.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, '#030b16');
    v.addColorStop(0.45, '#0c2b40');
    v.addColorStop(0.75, '#1d5565');
    v.addColorStop(1, '#0d2c38');
    g.fillStyle = v;
    g.fillRect(0, 0, 512, 256);
    const glow = g.createRadialGradient(225, 165, 5, 225, 165, 190);
    glow.addColorStop(0, 'rgba(90,175,180,.6)');
    glow.addColorStop(1, 'rgba(40,110,135,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 256);
  });

  const surf = new THREE.MeshBasicMaterial({ map: wear, vertexColors: true });
  const lamp = new THREE.MeshBasicMaterial({ vertexColors: true });
  const sign = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true });
  const back = new THREE.MeshBasicMaterial({ map: sky, vertexColors: true });
  const bins = new Map<THREE.Material, Bin>();
  const fog = new THREE.Color('#103344'), deep = new THREE.Color('#071c29');
  const water = new THREE.Color().setRGB(0.16, 0.34, 0.45);
  const light = new THREE.Vector3(-0.4, 0.7, 0.6).normalize();

  const put = (src: THREE.BufferGeometry, color: string, m: THREE.Material = surf): void => {
    const g = src.index ? src.toNonIndexed() : src;
    let b = bins.get(m);
    if (!b) bins.set(m, (b = { p: [], n: [], u: [], c: [] }));
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv');
    const base = new THREE.Color(color), c = new THREE.Color(), nv = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), z = p.getZ(i);
      nv.fromBufferAttribute(n, i);
      c.copy(base);
      if (m === surf) {
        // Little direct light reaches the trench. Leave work lights and
        // portholes bright against the blue-green cast of the unlit shells.
        const overhead = Math.max(0, nv.dot(light));
        const exposure = THREE.MathUtils.smoothstep(y, 0, 1.8);
        c.multiply(water).multiplyScalar((0.19 + 0.79 * overhead + 0.09 * nv.y) * (0.45 + exposure * 0.55));
      }
      if (m !== back) c.lerp(fog, THREE.MathUtils.clamp((-z - 0.8) / 4.4, 0, 1) * (m === surf ? 0.85 : 0.35));
      if (m === surf) c.lerp(deep, THREE.MathUtils.clamp((y - 2.1) / 1.6, 0, 0.8));
      b.p.push(p.getX(i), y, z);
      b.n.push(nv.x, nv.y, nv.z);
      b.u.push(u.getX(i), u.getY(i));
      b.c.push(c.r, c.g, c.b);
    }
  };

  const at = (g: THREE.BufferGeometry, col: string, p: V, m: THREE.Material = surf): void => put(g.translate(...p), col, m);
  const bar = (a: V, b: V, r: number, col: string, r2 = r): void => {
    const s = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(s), len = d.length();
    const g = new THREE.CylinderGeometry(r2, r, len, r > 0.06 ? 24 : 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    at(g, col, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  };
  const box = (w: number, h: number, d: number, col: string, p: V): void =>
    at(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.2), col, p);
  const ball = (r: number, col: string, p: V, m: THREE.Material = surf): void => at(new THREE.SphereGeometry(r, 8, 6), col, p, m);
  const ring = (r: number, t: number, col: string, p: V, ry = 0, rx = 0): void =>
    at(new THREE.TorusGeometry(r, t, 6, 24).rotateX(rx).rotateY(ry), col, p);
  const plate = (row: number, w: number, p: V): void => {
    const g = new THREE.PlaneGeometry(w, w / 8), u = g.getAttribute('uv');
    for (let i = 0; i < u.count; i++) u.setY(i, 1 - (row + 1 - u.getY(i)) / 8);
    at(g, '#ffffff', p, sign);
  };
  const rail = (x0: number, x1: number, y: number, z: number): void => {
    for (const h of [0.07, 0.13]) bar([x0, y + h, z], [x1, y + h, z], 0.006, '#b8944f');
    const n = Math.ceil((x1 - x0) / 0.14);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n;
      bar([x, y, z], [x, y + 0.135, z], 0.006, '#8fa3a6');
    }
  };
  const cable = (a: V, b: V, sag: number, r = 0.012): void => {
    const pts = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16, s = (Math.cosh(1.5) - Math.cosh((t - 0.5) * 3)) / (Math.cosh(1.5) - 1);
      return new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), t).add(new THREE.Vector3(0, -sag * s, 0));
    });
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 5), '#26383d');
  };
  const beacon = (p: V): void => {
    ball(0.028, '#ff3b2e', p, lamp);
    ring(0.038, 0.005, '#8fa3a6', p);
    ring(0.038, 0.005, '#8fa3a6', p, Math.PI / 2);
  };

  at(new THREE.PlaneGeometry(14, 6.4), '#ffffff', [0, 2.4, -4.99], back);
  const ridge = (x0: number, x1: number, z: number, h0: number, h1: number, col: string): void => {
    const s = new THREE.Shape();
    s.moveTo(x0, -0.1);
    for (let i = 0; i <= 18; i++) s.lineTo(x0 + (x1 - x0) * i / 18, h0 + (h1 - h0) * i / 18 + R(-0.22, 0.22));
    s.lineTo(x1, -0.1);
    at(new THREE.ShapeGeometry(s), col, [0, 0, z]);
  };
  ridge(-6.5, -0.5, -4.85, 3.7, 0.4, '#16303d');
  ridge(0.3, 6.5, -4.8, 0.3, 3.4, '#132c39');
  ridge(-6, 6, -4.6, 0.7, 0.5, '#0e2430');

  const floor = new THREE.PlaneGeometry(12, 4.9, 96, 48).rotateX(-Math.PI / 2);
  const f = floor.getAttribute('position');
  for (let i = 0; i < f.count; i++) {
    const x = f.getX(i), z = f.getZ(i);
    f.setY(i, 0.04 + 0.035 * Math.sin(x * 3.1 + z) * Math.cos(z * 4.3) + 0.012 * Math.sin(x * 17 + z * 9));
  }
  floor.computeVertexNormals();
  at(floor, '#526e70', [0, 0, -2.55]);
  for (let i = 0; i < 110; i++) {
    const r = R(0.025, 0.12) * (i % 9 ? 1 : 1.8);
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.getAttribute('position');
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      const k = 1 + 0.25 * Math.sin(x * 91 + y * 67 + z * 53 + i);
      p.setXYZ(j, x * k, y * k * 0.65, z * k);
    }
    g.computeVertexNormals();
    at(g, i % 3 ? '#40575c' : '#56685f', [R(-4.5, 4.5), r * 0.35, R(-4.6, -0.4)]);
  }

  for (const [x, z, r] of [[-3.1, -3.8, 0.23], [-1.25, -4.25, 0.17], [0.65, -4.1, 0.2], [3.3, -3.2, 0.25]] as const) {
    bar([x, 0, z], [x, 4.3, z], r, '#39636a', r * 0.82);
    for (let y = 0.1; y < 4; y += 0.55) {
      ring(r * 1.02, 0.035, '#6f8580', [x, y, z], 0, Math.PI / 2);
      for (let a = -1.2; a <= 1.3; a += 0.4) ball(0.018, '#b8c0b0', [x + Math.sin(a) * r * 1.1, y + 0.05, z + Math.cos(a) * r]);
    }
    for (const s of [-0.55, 0.55]) bar([x + s * r, 0, z + r], [x + s * r, 4, z + r], 0.022, '#8a7950');
  }

  const habitat = (x: number, y: number, z: number, r: number, len: number, row: number): void => {
    const h = len / 2;
    bar([x - h, y, z], [x + h, y, z], r, '#417b78');
    for (const s of [-1, 1]) {
      at(new THREE.SphereGeometry(r, 24, 16).scale(0.55, 1, 1), '#376b6c', [x + s * h, y, z]);
      for (const q of [0.4, 0.96]) ring(r * 1.015, r * 0.055, '#b8944f', [x + s * h * q, y, z], Math.PI / 2);
      const lx = x + s * h * 0.7;
      bar([lx + s * 0.12, 0.03, z + r * 0.6], [lx, y - r * 0.6, z + r * 0.4], 0.035, '#8fa3a6');
      bar([lx + s * 0.12, 0.03, z - r * 0.6], [lx, y - r * 0.6, z - r * 0.4], 0.035, '#5b777a');
      box(0.18, 0.05, 0.18, '#1d2a2e', [lx + s * 0.12, 0.05, z + r * 0.6]);
    }
    for (let i = -1; i <= 1; i++) {
      const px = x + i * len * 0.27, pr = r * 0.25, lit = R() < 0.72 || i === 0;
      bar([px, y + r * 0.08, z + r * 0.85], [px, y + r * 0.08, z + r + 0.025], pr * 1.2, '#59716d');
      at(new THREE.CircleGeometry(pr, 24), lit ? '#ffb64a' : '#123b46', [px, y + r * 0.08, z + r + 0.028], lamp);
      if (lit) at(new THREE.CircleGeometry(pr * 0.5, 16), '#ffe0a0', [px - pr * 0.15, y + r * 0.08 + pr * 0.15, z + r + 0.03], lamp);
      ring(pr, r * 0.045, '#c4a05a', [px, y + r * 0.08, z + r + 0.032]);
      bar([px - pr, y + r * 0.08, z + r + 0.04], [px + pr, y + r * 0.08, z + r + 0.04], 0.006, '#263b3d');
      for (let a = 0; a < 6.2; a += Math.PI / 4)
        ball(r * 0.022, '#e4dcc0', [px + Math.cos(a) * pr * 1.17, y + r * 0.08 + Math.sin(a) * pr * 1.17, z + r + 0.035]);
    }
    plate(row, len * 0.6, [x, y - r * 0.55, z + r * 0.86 + 0.025]);
    box(len * 0.9, 0.035, r * 1.1, '#536d6c', [x, y + r + 0.015, z]);
    rail(x - len * 0.45, x + len * 0.45, y + r + 0.03, z + r * 0.5);
    bar([x, y + r, z], [x, y + r + 0.12, z], r * 0.3, '#397072');
    ring(r * 0.2, 0.014, '#b8944f', [x, y + r + 0.14, z], 0, Math.PI / 2);
    bar([x + h * 0.7, y + r, z], [x + h * 0.7, y + r + 0.4, z], 0.008, '#8fa3a6');
    beacon([x + h * 0.7, y + r + 0.42, z]);
  };
  habitat(-2.25, 0.87, -1.45, 0.52, 2.05, 0);
  habitat(-0.55, 1.45, -2.7, 0.29, 1.25, 1);
  habitat(1.15, 0.66, -3.45, 0.25, 1.05, 2);

  const half = (y: number): number => 0.62 - y * 0.12;
  const corner = (y: number, sx: number, sz: number): V => [2.45 + sx * half(y), y, -1.45 + sz * half(y)];
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    bar(corner(0, s, t), corner(3.5, s, t), 0.035, '#4b7772');
    box(0.2, 0.1, 0.2, '#8a7950', corner(0.06, s, t));
  }
  for (let y = 0.15; y < 3.2; y += 0.42) {
    for (const s of [-1, 1]) {
      bar(corner(y, -1, s), corner(y, 1, s), 0.018, '#8fa3a6');
      bar(corner(y, s, -1), corner(y, s, 1), 0.015, '#668584');
      bar(corner(y, -1, s), corner(y + 0.42, 1, s), 0.011, '#5d807b');
      bar(corner(y, 1, s), corner(y + 0.42, -1, s), 0.011, '#5d807b');
      for (const t of [-1, 1]) ball(0.035, '#b8944f', corner(y, s, t));
    }
  }
  for (const y of [1.41, 2.67]) {
    const w = half(y) + 0.15;
    box(w * 2, 0.04, w * 2, '#617975', [2.45, y, -1.45]);
    rail(2.45 - w, 2.45 + w, y + 0.02, -1.45 + w);
    beacon([2.45 - w, y + 0.18, -1.45 + w]);
  }
  for (const x of [2.36, 2.52]) bar([x, 0, -0.76], [x, 2.7, -1.1], 0.008, '#b8944f');
  for (let i = 1; i < 26; i++) bar([2.36, i * 0.1, -0.76 - i * 0.0126], [2.52, i * 0.1, -0.76 - i * 0.0126], 0.006, '#b8c0b0');
  plate(3, 0.72, [2.45, 1.25, -0.82]);
  bar([2.45, 2.72, -1.2], [1.65, 2.52, -0.95], 0.028, '#c99a2c');
  ring(0.09, 0.018, '#b8944f', [1.65, 2.52, -0.95]);
  bar([1.56, 2.52, -0.95], [1.56, 1.75, -0.95], 0.006, '#8fa3a6');
  ring(0.045, 0.012, '#c99a2c', [1.56, 1.71, -0.95]);

  const sx = 0.45, sy = 0.82, sz = -1.65;
  for (const x of [-0.65, 0.65]) {
    for (const z of [-0.25, 0.25]) bar([sx + x * 1.15, 0.03, sz + z], [sx + x, 0.52, sz + z], 0.028, '#c99a2c');
    box(0.09, 0.08, 0.62, '#b58a2b', [sx + x, 0.52, sz]);
    bar([sx + x, 0.5, sz + 0.27], [sx, 0.1, sz + 0.27], 0.014, '#c99a2c');
  }
  box(1.45, 0.06, 0.07, '#c99a2c', [sx, 0.52, sz + 0.27]);
  plate(5, 0.72, [sx, 0.4, sz + 0.34]);
  at(new THREE.CapsuleGeometry(0.21, 0.62, 10, 24).rotateZ(Math.PI / 2), '#d3a22d', [sx, sy, sz]);
  for (const x of [-0.3, 0.3]) {
    ring(0.213, 0.014, '#8a7950', [sx + x, sy, sz], Math.PI / 2);
    box(0.09, 0.13, 0.36, '#263033', [sx + x, 0.6, sz]);
  }
  box(0.28, 0.19, 0.22, '#c99a2c', [sx - 0.05, sy + 0.27, sz]);
  ring(0.09, 0.018, '#b8944f', [sx - 0.05, sy + 0.38, sz], 0, Math.PI / 2);
  bar([sx - 0.12, sy + 0.35, sz], [sx - 0.12, sy + 0.57, sz], 0.012, '#8fa3a6');
  ball(0.022, '#ffb64a', [sx - 0.12, sy + 0.58, sz], lamp);
  for (const [dx, r] of [[-0.32, 0.105], [-0.06, 0.06], [0.14, 0.06]] as const) {
    at(new THREE.CircleGeometry(r, 24), '#58b2ac', [sx + dx, sy + 0.02, sz + 0.219], lamp);
    ring(r, 0.018, '#c4a05a', [sx + dx, sy + 0.02, sz + 0.222]);
    ring(r * 1.25, 0.008, '#1d2629', [sx + dx, sy + 0.02, sz + 0.212]);
  }
  plate(4, 0.4, [sx + 0.13, sy - 0.11, sz + 0.23]);
  ring(0.17, 0.025, '#657b7b', [sx + 0.62, sy, sz], Math.PI / 2);
  for (let a = 0; a < 6; a += Math.PI / 2)
    bar([sx + 0.62, sy, sz], [sx + 0.62, sy + Math.cos(a) * 0.16, sz + Math.sin(a) * 0.16], 0.008, '#b8944f', 0.035);
  bar([sx - 0.3, sy - 0.15, sz + 0.15], [sx - 0.58, sy - 0.27, sz + 0.32], 0.022, '#8fa3a6');
  for (const d of [-0.03, 0.03]) bar([sx - 0.58, sy - 0.27, sz + 0.32], [sx - 0.67, sy - 0.27 + d, sz + 0.34], 0.01, '#b8944f');

  for (const [y, z, r] of [[2.04, -2.05, 0.055], [2.17, -2.2, 0.035]] as const) {
    bar([-4, y, z], [2.45, y, z], r, '#557f79');
    for (let x = -3.8; x < 2.3; x += 0.45) ring(r * 1.15, 0.015, '#b8944f', [x, y, z], Math.PI / 2);
  }
  for (let x = -4; x < 2.2; x += 0.3) {
    bar([x, 1.86, -2], [x + 0.3, 1.86, -2], 0.018, '#607a78');
    bar([x, 1.86, -2], [x + 0.15, 2.02, -2], 0.01, '#607a78');
    bar([x + 0.15, 2.02, -2], [x + 0.3, 1.86, -2], 0.01, '#607a78');
  }
  rail(-3.6, 1.9, 2.21, -2.15);
  plate(6, 0.65, [0.75, 2.04, -1.98]);
  for (const x of [-3.45, 0.95]) bar([x, 0, -2.1], [x, 1.9, -2.1], 0.055, '#416a6b');
  cable([-3.8, 2.9, -1.8], [-0.4, 2.75, -2.4], 0.6);
  cable([-0.4, 2.75, -2.4], [2.2, 3, -1.5], 0.8);
  cable([-2.9, 1.15, -1.4], [-0.9, 1.75, -2.6], 0.55, 0.022);
  cable([0, 1.4, -2.7], [2, 1, -1.8], 0.65, 0.025);
  cable([-1.6, 0.5, -1.3], [-0.2, 0.62, -0.9], 0.45, 0.018);

  box(0.25, 0.4, 0.16, '#397072', [-1.1, 0.24, -0.6]);
  plate(7, 0.4, [-1.1, 0.34, -0.51]);
  for (const x of [-1.17, -1.1, -1.03]) ball(0.018, '#ffb64a', [x, 0.2, -0.51], lamp);
  ring(0.055, 0.009, '#e4dcc0', [-1.1, 0.11, -0.51]);

  for (let i = 0; i < 650; i++)
    at(new THREE.OctahedronGeometry(R(0.002, 0.007)), i % 5 ? '#6f9ea6' : '#b9d0c8', [R(-4, 4), R(0.08, 3.3), R(-4.5, -0.12)], lamp);

  const group = new THREE.Group();
  group.name = 'AbyssalWorksDiorama';
  for (const [m, b] of bins) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    group.add(new THREE.Mesh(g, m));
  }
  return group;
}
