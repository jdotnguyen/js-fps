import * as THREE from 'three';

export function buildBirthdayTable(): THREE.Group {
  const group = new THREE.Group();
  const { PI, sin, cos, max, exp } = Math;
  let seed = 40;
  const rand = (a = 0, b = 1): number => {
    seed = (seed * 16807) % 2147483647;
    return a + (b - a) * (seed / 2147483647);
  };
  const noise = (x: number, y: number, z: number): number =>
    (sin(x * 97 + y * 41 + z * 13) + sin(z * 83 - y * 67 + x * 29) + sin((x - z) * 151 + y * 113)) / 3;
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

  const texture = (w: number, h: number, base: string, dots: string[], count: number,
    draw?: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d')!;
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    draw?.(c);
    for (let i = 0; i < count; i++) {
      c.fillStyle = dots[i % dots.length]!;
      c.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(1, 3));
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const mat = (color: number, roughness = 0.85, metalness = 0, map: THREE.Texture | null = null) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map });

  const laminate = texture(1024, 512, '#d5d2bd', ['#aaa58f', '#e8e4d2', '#8f8977'], 9000, c => {
    const px = (x: number) => (x / 1.85 + 0.5) * 1024;
    const pz = (z: number) => (z / 0.92 + 0.5) * 512;
    for (let i = 0; i < 70; i++) {
      c.fillStyle = 'rgba(130,108,66,0.035)';
      c.beginPath();
      c.ellipse(rand(0, 1024), rand(0, 512), rand(10, 90), rand(8, 45), rand(0, 3), 0, 7);
      c.fill();
    }
    c.strokeStyle = 'rgba(105,75,45,0.28)';
    for (const [x, z] of [[-0.68, 0.3], [0.2, 0.34], [0.73, -0.1], [-0.15, -0.3]] as const) {
      c.lineWidth = rand(2, 5);
      c.beginPath();
      c.arc(px(x), pz(z), 23, rand(0, 2), rand(4, 6.2));
      c.stroke();
    }
    c.fillStyle = 'rgba(112,58,45,0.32)';
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.ellipse(px(0.79 + rand(-0.03, 0.06)), pz(0.07 + rand(-0.04, 0.04)), rand(9, 28), rand(6, 17), 0, 0, 7);
      c.fill();
    }
    c.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const x = rand(0, 1024);
      const y = rand(0, 512);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rand(-40, 40), y + rand(-9, 9));
      c.stroke();
    }
  });
  laminate.repeat.set(1 / 1.85, 1 / 0.92);
  laminate.offset.set(0.5, 0.5);

  const formica = mat(0xffffff, 0.55, 0, laminate);
  const chrome = mat(0xbfc0ba, 0.27, 0.85);
  const rubber = mat(0x35332f);
  const steel = mat(0xffffff, 0.45, 0.75, texture(256, 256, '#aaa9a3', ['#c2c1ba', '#85847f'], 1500, c => {
    for (let y = 0; y < 256; y += 2) {
      c.fillStyle = rand() > 0.5 ? '#b5b4ae' : '#9b9a95';
      c.fillRect(0, y, 256, 1);
    }
  }));
  const sponge = mat(0xffffff, 1, 0, texture(256, 128, '#88786a', ['#5c5047', '#aa9c88', '#716358'], 3500, c => {
    c.fillStyle = '#c6baa1';
    c.fillRect(0, 62, 256, 9);
  }));
  const icing = mat(0xffffff, 0.75, 0, texture(256, 256, '#d6ccb4', ['#b9ac91', '#e2dac6'], 900, c => {
    c.strokeStyle = '#8d7d68';
    for (let i = 0; i < 24; i++) {
      let x = rand(0, 256);
      let y = rand(0, 256);
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 5; j++) c.lineTo(x += rand(-14, 14), y += rand(-14, 14));
      c.stroke();
    }
  }));
  const rose = mat(0xb39493);
  const leaf = mat(0x8c9178);
  const gold = mat(0xb4a170);
  const wax = mat(0x7f98a0, 0.48);
  const red = mat(0xa0625a, 0.9);
  const paper = mat(0xd9ceb0, 0.95);
  paper.side = THREE.DoubleSide;
  const hatPaper = mat(0xffffff, 0.9, 0, texture(128, 128, '#cfc3a5', ['#958971'], 350, c => {
    for (let x = -64; x < 128; x += 32) {
      c.strokeStyle = (x / 32) % 2 ? '#9d665e' : '#728a86';
      c.lineWidth = 11;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 64, 128);
      c.stroke();
    }
  }));
  hatPaper.side = THREE.DoubleSide;
  const web = new THREE.MeshStandardMaterial({ color: 0xd4d2ca, transparent: true, opacity: 0.35 });

  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0,
    parent: THREE.Object3D = group): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const warp = (g: THREE.BufferGeometry, f: (p: THREE.Vector3) => void): THREE.BufferGeometry => {
    const a = g.getAttribute('position');
    const p = v(0, 0, 0);
    for (let i = 0; i < a.count; i++) {
      f(p.fromBufferAttribute(a, i));
      a.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const bent = (pts: THREE.Vector3[], r: number, closed = false): THREE.CurvePath<THREE.Vector3> => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    const n = pts.length;
    const toward = (i: number, j: number) => pts[i]!.clone().add(pts[(j + n) % n]!.clone().sub(pts[i]!).setLength(r));
    let last = closed ? toward(n - 1, 0) : pts[0];
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const a = toward(i, i - 1);
      const b = toward(i, i + 1);
      path.add(new THREE.LineCurve3(last, a));
      path.add(new THREE.QuadraticBezierCurve3(a, pts[i]!, b));
      last = b;
    }
    if (!closed) path.add(new THREE.LineCurve3(last, pts[n - 1]));
    return path;
  };
  const tube = (path: THREE.Curve<THREE.Vector3>, r: number, m: THREE.Material, segs = 24, sides = 8) =>
    add(new THREE.TubeGeometry(path, segs, r, sides, false), m);
  const lathe = (pts: [number, number][], segs: number) =>
    new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), segs);

  const slab = new THREE.Shape();
  const hx = 0.911;
  const hz = 0.446;
  const k = 0.07;
  slab.moveTo(-hx + k, -hz);
  slab.lineTo(hx - k, -hz);
  slab.quadraticCurveTo(hx, -hz, hx, -hz + k);
  slab.lineTo(hx, hz - k);
  slab.quadraticCurveTo(hx, hz, hx - k, hz);
  slab.lineTo(-hx + k, hz);
  slab.quadraticCurveTo(-hx, hz, -hx, hz - k);
  slab.lineTo(-hx, -hz + k);
  slab.quadraticCurveTo(-hx, -hz, -hx + k, -hz);
  const top = new THREE.ExtrudeGeometry(slab, { depth: 0.028, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
  add(top.rotateX(-PI / 2), formica, 0, 0.729);
  tube(bent([v(-0.913, 0.744, -0.448), v(0.913, 0.744, -0.448), v(0.913, 0.744, 0.448), v(-0.913, 0.744, 0.448)], 0.07, true),
    0.012, chrome, 140);
  for (const s of [-1, 1]) {
    tube(bent([v(s * 0.82, 0.02, 0.39), v(s * 0.75, 0.71, 0.33), v(s * 0.75, 0.71, -0.33), v(s * 0.82, 0.02, -0.39)], 0.08),
      0.019, chrome, 64, 10);
    for (const z of [-0.39, 0.39]) add(new THREE.CylinderGeometry(0.023, 0.026, 0.04, 12), rubber, s * 0.82, 0.02, z);
    tube(new THREE.LineCurve3(v(-0.75, 0.712, s * 0.24), v(0.75, 0.712, s * 0.24)), 0.015, chrome, 1);
  }

  add(lathe([[0, 0], [0.236, 0], [0.25, 0.022], [0.246, 0.028], [0.238, 0.024], [0.228, 0.005], [0, 0.005]], 72), steel, 0, 0.76);

  const rim = (t: number) => 0.173 + 0.005 * sin(t * 5 + 1) + 0.003 * sin(t * 13);
  const height = (x: number, z: number) =>
    0.082 - 0.03 * exp(-((x + 0.09) ** 2 + (z - 0.08) ** 2) / 0.004) + 0.005 * noise(x, 0, z);
  const polar = (t: number, r: number, y: number) => {
    const x = r * sin(t);
    const z = r * cos(t);
    return v(x + 0.004 * noise(2 * x, 2 * y, 2 * z), y, z + 0.004 * noise(2 * z, 2 * x, 2 * y));
  };
  const cake = (a0: number, a1: number, segs: number): THREE.BufferGeometry => {
    const loops = Array.from({ length: segs + 1 }, (_, i) => {
      const t = a0 + ((a1 - a0) * i) / segs;
      const R = rim(t);
      const h = (r: number) => height(r * sin(t), r * cos(t));
      const out: THREE.Vector3[] = [];
      for (let j = 0; j < 5; j++) out.push(polar(t, (R * j) / 5, 0));
      for (let j = 0; j < 5; j++) out.push(polar(t, R + 0.004 * noise(t, j, 0), (h(R) * j) / 5));
      for (let j = 8; j >= 0; j--) out.push(polar(t, (R * j) / 8, h((R * j) / 8)));
      return out;
    });
    const pos: number[] = [];
    const uv: number[] = [];
    const tri = (...pts: THREE.Vector3[]) => {
      for (const p of pts) {
        pos.push(p.x, p.y, p.z);
        uv.push((p.x + p.z) * 4, p.y / 0.085);
      }
    };
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < loops[0]!.length - 1; j++) {
        const a = loops[i]![j]!;
        const c = loops[i + 1]![j + 1]!;
        tri(a, loops[i + 1]![j]!, c);
        tri(a, c, loops[i]![j + 1]!);
      }
    }
    for (const end of [0, segs]) {
      const p = loops[end]!;
      const mid = polar(end ? a1 : a0, 0.09, 0.04);
      for (let j = 0; j < p.length; j++) {
        const a = p[j]!;
        const b = p[(j + 1) % p.length]!;
        tri(mid, end ? b : a, end ? a : b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  const frosting = (a0: number, a1: number, segs: number): THREE.BufferGeometry => {
    const pos: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const rows = 9;
    for (let i = 0; i <= segs; i++) {
      const t = a0 + ((a1 - a0) * i) / segs;
      const R = rim(t);
      const drip = 0.014 + 0.035 * max(0, sin(t * 11)) ** 3 + 0.006 * noise(t, 0, 0);
      for (let j = 0; j < rows; j++) {
        const r = j < 7 ? (R * j) / 6 : R + 0.006;
        const q = Math.min(r, R);
        const drop = j < 7 ? 0 : (j - 6.3) / 1.7;
        const p = polar(t, r, height(q * sin(t), q * cos(t)) + 0.004 - drip * drop);
        pos.push(p.x, p.y, p.z);
        uv.push(p.x * 2.8 + 0.5, p.z * 2.8 + p.y + 0.5);
        if (i < segs && j < rows - 1) {
          const a = i * rows + j;
          index.push(a, a + rows + 1, a + rows, a, a + 1, a + rows + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  add(cake(1.25, 0.45 + PI * 2, 56), sponge, 0, 0.765);
  add(frosting(1.27, 0.43 + PI * 2, 66), icing, 0, 0.765);

  const petal = warp(new THREE.SphereGeometry(1, 8, 6), p => {
    p.set(p.x * 0.012 + 0.01, p.y * 0.0024 + p.x * p.x * 0.004, p.z * 0.008);
  });
  const bud = new THREE.SphereGeometry(0.005, 8, 6);
  const flower = (x: number, y: number, z: number, s: number) => {
    const f = new THREE.Group();
    f.position.set(x, y, z);
    f.scale.setScalar(s);
    group.add(f);
    for (let i = 0; i < 5; i++) add(petal, rose, 0, 0, 0, f).rotation.set(0, i * 1.257 + rand(-0.2, 0.2), rand(0.1, 0.45));
    add(bud, gold, 0, 0.004, 0, f);
    add(petal, leaf, 0, -0.002, 0, f).rotation.y = rand(0, 6);
  };
  for (const t of [1.7, 2.4, 3.1, 3.8, 4.6, 5.8]) {
    const x = 0.14 * sin(t);
    const z = 0.14 * cos(t);
    flower(x, 0.774 + height(x, z), z, rand(0.8, 1.2));
  }
  flower(0.19, 0.769, 0.09, 0.9);
  flower(-0.12, 0.769, 0.19, 0.75);
  flower(0.22, 0.763, 0.34, 0.7);

  const digit = (four: boolean, x: number) => {
    const h = 0.11;
    const s = new THREE.Shape();
    if (four) {
      const line = (p: THREE.Path, pts: [number, number][]) => p.setFromPoints(pts.map(q => new THREE.Vector2(q[0] * h, q[1] * h)));
      line(s, [[0.42, 0], [0.6, 0], [0.6, 0.24], [0.72, 0.24], [0.72, 0.42], [0.6, 0.42], [0.6, 1],
        [0.39, 1], [0, 0.42], [0, 0.24], [0.42, 0.24]]);
      s.holes.push(line(new THREE.Path(), [[0.2, 0.42], [0.42, 0.42], [0.42, 0.74]]));
    } else {
      s.absellipse(0.34 * h, 0.5 * h, 0.34 * h, 0.5 * h, 0, PI * 2, false, 0);
      const hole = new THREE.Path();
      hole.absellipse(0.34 * h, 0.5 * h, 0.14 * h, 0.29 * h, 0, PI * 2, true, 0);
      s.holes.push(hole);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, curveSegments: 20, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 });
    add(g.translate(-0.35 * h, 0, -0.011), wax, x, 0.846, -0.02);
    const tx = x + (four ? 0.016 : 0);
    tube(new THREE.QuadraticBezierCurve3(v(tx, 0.956, -0.02), v(tx, 0.974, -0.02), v(tx + 0.008, 0.976, -0.016)), 0.0017, rubber, 8, 5);
    add(bud, wax, tx - 0.007, 0.956, -0.01).scale.set(1.2, 1.1, 1);
    add(bud, wax, tx - 0.011, 0.94, -0.006).scale.set(0.6, 2.1, 0.6);
    add(bud, wax, x, 0.85, -0.008).scale.set(5, 0.5, 3);
  };
  digit(true, -0.047);
  digit(false, 0.047);
  tube(new THREE.QuadraticBezierCurve3(v(0.075, 0.93, -0.02), v(0.13, 0.82, -0.07), v(0.21, 0.788, -0.13)), 0.00035, web, 16, 3);
  tube(new THREE.QuadraticBezierCurve3(v(-0.07, 0.91, -0.02), v(-0.02, 0.88, -0.03), v(0.02, 0.945, -0.02)), 0.0003, web, 12, 3);

  const plate = warp(lathe([[0, 0], [0.075, 0], [0.115, 0.014], [0.113, 0.016], [0.074, 0.004], [0, 0.003]], 72), p => {
    if (Math.hypot(p.x, p.z) > 0.08) p.y += 0.0015 * sin(Math.atan2(p.x, p.z) * 36);
  });
  for (const [x, z] of [[-0.52, 0.22], [0.5, 0.23], [-0.4, -0.26], [0.56, -0.24]]) add(plate, paper, x, 0.761, z);
  const served = new THREE.Group();
  served.position.set(-0.52, 0.765, 0.22);
  served.rotation.y = 1.1;
  group.add(served);
  add(cake(0.5, 1.05, 8).translate(-0.077, 0, -0.079), sponge, 0, 0, 0, served);
  add(frosting(0.52, 1.03, 10).translate(-0.077, 0, -0.079), icing, 0, 0, 0, served);

  const cup = lathe([[0, 0], [0.028, 0], [0.042, 0.1], [0.045, 0.103], [0.042, 0.106], [0.039, 0.1], [0.026, 0.006], [0, 0.006]], 28);
  for (const [x, z] of [[-0.75, -0.04], [0.33, -0.32], [-0.17, -0.34]]) add(cup, red, x, 0.76, z);
  const fallen = add(warp(cup.clone(), p => { p.x *= 1 - 0.18 * exp(-(((p.y - 0.06) / 0.022) ** 2)); }), red, 0.67, 0.789, 0.06);
  fallen.rotation.z = -(PI / 2 - 0.139);

  const hat = new THREE.Group();
  hat.position.set(-0.43, 0.76, -0.02);
  hat.rotation.y = -0.35;
  group.add(hat);
  const cone = warp(new THREE.ConeGeometry(0.075, 0.2, 32, 8, true), p => {
    const dent = 1 - 0.14 * exp(-((p.y / 0.025) ** 2)) * max(0, p.z / 0.04);
    p.z *= dent;
  });
  add(cone, hatPaper, 0, 0.035, 0, hat).rotation.z = -(PI / 2 + 0.359);
  add(new THREE.IcosahedronGeometry(0.017, 1), rose, 0.096, 0.017, 0, hat);
  tube(bent([v(-0.52, 0.762, 0.035), v(-0.55, 0.762, 0.1), v(-0.4, 0.762, 0.12), v(-0.39, 0.762, 0.05)], 0.035), 0.0009, rubber, 40, 4);

  for (const [x, z, a] of [[0.34, 0.07, 0.4], [-0.73, 0.26, -0.3], [0.74, -0.27, 0.8]] as const) {
    const g = new THREE.PlaneGeometry(0.17, 0.15, 12, 10).rotateX(-PI / 2);
    add(warp(g, p => {
      p.y = 0.004 * Math.abs(noise(p.x * 0.5, x, p.z * 0.5)) + 0.012 * exp(-(((p.x - p.z * 0.6) / 0.012) ** 2));
    }), paper, x, 0.761, z).rotation.y = a;
  }

  const outline = new THREE.Shape();
  outline.moveTo(-0.085, -0.008);
  outline.lineTo(-0.008, -0.003);
  outline.lineTo(0.035, -0.013);
  for (let i = 0; i < 4; i++) {
    const y = -0.013 + i * 0.007;
    outline.lineTo(0.088, y + 0.001);
    outline.lineTo(0.088, y + 0.004);
    if (i < 3) {
      outline.lineTo(0.047, y + 0.005);
      outline.lineTo(0.047, y + 0.007);
    }
  }
  outline.lineTo(0.035, 0.013);
  outline.lineTo(-0.008, 0.003);
  outline.lineTo(-0.085, 0.008);
  outline.quadraticCurveTo(-0.098, 0, -0.085, -0.008);
  const fork = new THREE.ExtrudeGeometry(outline, { depth: 0.0016, curveSegments: 6, bevelSize: 0.0006, bevelThickness: 0.0008, bevelSegments: 1 });
  warp(fork.rotateX(-PI / 2), p => { p.y += max(0, p.x - 0.04) * 0.15 + 0.005 * exp(-(((p.x - 0.01) / 0.025) ** 2)); });
  for (const [x, y, z, a] of [[-0.33, 0.761, 0.31, 0.4], [0.34, 0.775, 0.07, 1.9], [0.5, 0.774, 0.23, -0.6], [-0.12, 0.761, 0.37, 2.9]] as const) {
    add(fork, steel, x, y, z).rotation.y = a;
  }

  const crumb = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 140; i++) {
    const near = i < 95;
    const t = rand(0, 6.3);
    const r = rand(0.185, near ? 0.23 : 0.45);
    const x = near ? r * sin(i % 2 ? t : rand(0.4, 1.5)) : rand(-0.8, 0.8);
    const z = near ? r * cos(i % 2 ? t : rand(0.4, 1.5)) : rand(-0.4, 0.4);
    const s = rand(0.0015, i % 17 ? 0.0055 : 0.011);
    const d = Math.hypot(x, z);
    if (d > 0.255 || d < 0.226) {
      const m = add(crumb, i % 4 ? sponge : icing, x, (d < 0.23 ? 0.765 : 0.76) + s * 0.45, z);
      m.scale.set(s, s * 0.65, s * rand(0.7, 1.4));
      m.rotation.y = t;
    }
  }
  return group;
}
