import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];
type Ctx = CanvasRenderingContext2D;

export function buildLab(): THREE.Group {
  const root = new THREE.Group();
  let seed = 71;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tex = (w: number, h: number, draw: (c: Ctx) => void): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    draw(c);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const speck = (c: Ctx, w: number, h: number, n: number, color: string, size: number): void => {
    c.fillStyle = color;
    for (let i = 0; i < n; i++) c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * size, 1 + rnd() * size);
  };
  const std = (color: number, roughness = 0.5, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const worn = (base: string, rough: number, metal: number) =>
    std(0xffffff, rough, metal, { map: tex(512, 512, c => {
      c.fillStyle = base;
      c.fillRect(0, 0, 512, 512);
      speck(c, 512, 512, 2500, 'rgba(20,25,22,.12)', 3);
      speck(c, 512, 512, 1500, 'rgba(255,245,220,.09)', 2);
      speck(c, 512, 512, 35, 'rgba(105,65,40,.45)', 5);
      c.strokeStyle = 'rgba(215,220,210,.3)';
      for (let i = 0; i < 70; i++) {
        const x = rnd() * 512, y = rnd() * 512;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + rnd() * 35, y + rnd() * 6);
        c.stroke();
      }
    }) });

  const enamel = worn('#285557', 0.42, 0.25), steel = worn('#8c9693', 0.34, 0.8);
  const brass = worn('#a98a52', 0.35, 0.8), pearl = worn('#e3ded0', 0.25, 0.15);
  const rubber = std(0x151817, 0.85), ivory = std(0xd9cfb2, 0.6), stone = worn('#655e55', 0.95, 0);
  const amber = std(0xd8871c, 0.3, 0, { emissive: 0xa95a08, emissiveIntensity: 0.8 });
  const cool = std(0xc8f4ff, 0.3, 0, { emissive: 0x78cce0, emissiveIntensity: 1.1 });
  const violet = std(0xc4ace8, 0.6, 0, { emissive: 0x54398a, emissiveIntensity: 0.55 });
  const lens = std(0x1d9b72, 0.08, 0.5, { emissive: 0x063c2b });
  const crystal = std(0xd9eee8, 0.12, 0.2, { flatShading: true });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe2e0, roughness: 0.06, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    root.add(o);
    return o;
  };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
    add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.2), m, x, y, z);
  const cyl = (a: number, b: number, h: number, m: THREE.Material, x: number, y: number, z: number, open = false) =>
    add(new THREE.CylinderGeometry(a, b, h, 28, 1, open), m, x, y, z);
  const ring = (r: number, t: number, m: THREE.Material, x: number, y: number, z: number) =>
    add(new THREE.TorusGeometry(r, t, 8, 32), m, x, y, z);
  const up = new THREE.Vector3(0, 1, 0);
  const rod = (a: V3, b: V3, r: number, m: THREE.Material): void => {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A);
    const o = add(new THREE.CylinderGeometry(r, r, d.length(), 10), m, 0, 0, 0);
    o.position.copy(A).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(up, d.normalize());
  };
  const tube = (p: V3[], r: number, m: THREE.Material) =>
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v))), p.length * 16, r, 10), m, 0, 0, 0);
  const rivet = new THREE.SphereGeometry(0.009, 8, 6);
  const label = (text: string, w: number, h: number, x: number, y: number, z: number, bg = '#d9cfb2', fg = '#24302d', font = 'bold') => {
    const H = Math.round(512 * h / w), lines = text.split('|');
    const map = tex(512, H, c => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, H);
      speck(c, 512, H, 500, 'rgba(90,65,35,.18)', 2);
      c.fillStyle = c.strokeStyle = fg;
      c.lineWidth = 4;
      if (font === 'bold') c.strokeRect(6, 6, 500, H - 12);
      const step = (H - 20) / lines.length;
      c.font = `${font} ${Math.min(step * 0.75, 64)}px ${font === 'bold' ? 'Arial' : 'cursive'}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      lines.forEach((s, i) => c.fillText(s, 256, 10 + step * (i + 0.5), 475));
    });
    return add(new THREE.PlaneGeometry(w, h), std(0xffffff, 0.75, 0, { map }), x, y, z);
  };

  // Bench, drawers and lower plant
  box(3.6, 0.06, 1, steel, 0, 0.89, 0);
  box(3.56, 0.035, 0.025, brass, 0, 0.85, 0.485);
  box(3.48, 0.035, 0.86, enamel, 0, 0.22, 0);
  for (const x of [-1.74, -0.64, 0.45, 1.74]) for (const z of [-0.44, 0.44]) {
    box(0.065, 0.82, 0.065, enamel, x, 0.45, z);
    cyl(0.055, 0.065, 0.05, rubber, x, 0.025, z);
    add(rivet, brass, x, 0.89, z > 0 ? 0.501 : -0.501);
  }
  box(1.02, 0.6, 0.82, enamel, -1.2, 0.56, -0.02);
  for (const y of [0.37, 0.56, 0.75]) {
    box(0.95, 0.17, 0.03, enamel, -1.2, y, 0.4);
    tube([[-1.33, y, 0.41], [-1.3, y, 0.45], [-1.1, y, 0.45], [-1.07, y, 0.41]], 0.012, brass);
    label(y > 0.7 ? 'SLIDES + STAINS' : y > 0.5 ? 'CORE TOOLS' : 'SAMPLE BAGS', 0.24, 0.05, -1.65 + 0.16, y + 0.035, 0.417);
  }
  box(0.65, 0.42, 0.66, enamel, 0.98, 0.45, -0.05);
  for (let i = 0; i < 8; i++) box(0.42, 0.014, 0.018, rubber, 0.98, 0.32 + i * 0.033, 0.284);
  label('REFRIGERANT · HIGH PRESSURE', 0.48, 0.06, 0.98, 0.62, 0.283, '#d39a35');
  for (let i = 0; i < 7; i++) {
    const y = 0.3 + i * 0.07;
    tube([[1.37, y, 0.25], [1.67, y, 0.25], [1.71, y + 0.035, 0.25], [1.67, y + 0.07, 0.25]], 0.012, brass);
  }
  tube([[1.3, 0.55, -0.2], [1.55, 0.65, -0.3], [1.58, 0.93, -0.3]], 0.025, rubber);

  // Back wall, shelf and station sign
  box(2.12, 0.86, 0.035, enamel, -0.71, 1.35, -0.475);
  for (const x of [-1.76, 0.35]) box(0.055, 1.43, 0.055, steel, x, 1.635, -0.47);
  box(2.16, 0.04, 0.3, steel, -0.71, 1.76, -0.34);
  label('GEOLOGY SURVEY · WET LAB 7', 1.45, 0.17, -0.71, 2.23, -0.44, '#173c40', '#e8dec0');
  label('CAUTION|LIVE SAMPLES FROM BORE 3', 0.55, 0.2, -0.1, 1.48, -0.455, '#d39a35');
  label('CORE LOG|18 m  basalt|42 m  calcite seam|67 m  ??? alive', 0.5, 0.4, -0.73, 1.4, -0.455);
  for (let i = 0; i < 8; i++) {
    const x = -1.6 + i * 0.25, h = 0.14 + rnd() * 0.13;
    cyl(0.065, 0.075, h, i % 3 ? glass : brass, x, 1.78 + h / 2, -0.32);
    cyl(0.035, 0.035, 0.05, rubber, x, 1.805 + h, -0.32);
    label(`R-${i + 12}`, 0.08, 0.045, x, 1.84, -0.243);
  }

  // Pearl binocular microscope
  const mx = -1.12, mz = 0.1;
  box(0.34, 0.065, 0.3, pearl, mx, 0.953, mz);
  tube([[mx, 0.96, mz - 0.1], [mx, 1.12, mz - 0.17], [mx, 1.3, mz - 0.14], [mx, 1.36, mz - 0.04]], 0.04, pearl);
  box(0.25, 0.025, 0.21, rubber, mx, 1.14, mz + 0.01);
  box(0.09, 0.04, 0.1, steel, mx, 1.12, mz - 0.13);
  box(0.13, 0.006, 0.045, glass, mx, 1.156, mz + 0.03);
  cyl(0.045, 0.03, 0.07, brass, mx, 1.09, mz + 0.02);
  cyl(0.052, 0.06, 0.03, rubber, mx, 0.99, mz + 0.02);
  cyl(0.035, 0.035, 0.008, lens, mx, 1.008, mz + 0.02);
  box(0.18, 0.09, 0.15, pearl, mx, 1.36, mz);
  cyl(0.065, 0.055, 0.03, brass, mx, 1.3, mz + 0.02);
  for (const s of [-1, 0, 1]) rod([mx + s * 0.028, 1.29, mz + 0.02], [mx + s * 0.055, 1.205 + Math.abs(s) * 0.015, mz + 0.025], 0.016, steel);
  for (const s of [-1, 1]) {
    const b: V3 = [mx + s * 0.055, 1.5, mz + 0.1], c: V3 = [mx + s * 0.058, 1.55, mz + 0.134];
    rod([mx + s * 0.045, 1.38, mz + 0.02], b, 0.028, pearl);
    rod(b, c, 0.035, rubber);
    rod(c, [c[0], c[1] + 0.004, c[2] + 0.003], 0.024, lens);
    ring(0.031, 0.004, brass, ...b).rotation.x = -0.97;
    rod([mx, 1.08, mz - 0.145], [mx + s * 0.09, 1.08, mz - 0.145], 0.022, steel);
    for (const dx of [0.078, 0.094, 0.11]) ring(0.035, 0.012, rubber, mx + s * dx, 1.08, mz - 0.145).rotation.y = Math.PI / 2;
  }
  label('ABYSSAL OPTICS', 0.2, 0.036, mx, 0.953, mz + 0.151, '#a98a52');

  // Split rock cores in an open tray
  box(0.66, 0.018, 0.48, steel, -0.4, 0.93, 0.18);
  for (const z of [-0.06, 0.42]) box(0.68, 0.065, 0.018, steel, -0.4, 0.955, z);
  for (const x of [-0.73, -0.07]) box(0.018, 0.065, 0.48, steel, x, 0.955, 0.18);
  for (const [i, z] of [0.04, 0.18, 0.32].entries()) {
    const vy = 24 + rnd() * 80, slope = rnd() * 40 - 20;
    const half = add(new THREE.CylinderGeometry(0.058, 0.058, 0.54, 24, 1, false, 0, Math.PI), stone, -0.4, 0.998, z);
    half.rotation.z = -Math.PI / 2;
    const map = tex(512, 128, c => {
      c.fillStyle = ['#81776a', '#565e59', '#8a6a54'][i] ?? '#777';
      c.fillRect(0, 0, 512, 128);
      speck(c, 512, 128, 2200, 'rgba(25,20,18,.4)', 4);
      speck(c, 512, 128, 800, 'rgba(230,220,200,.3)', 3);
      for (const [w, col] of [[12, '#aaa28f'], [4, '#eef7ee']] as [number, string][]) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        for (let x = 0; x <= 512; x += 32) c.lineTo(x, vy + slope * (x / 512 - 0.5) + (x % 64 ? 8 : -5));
        c.stroke();
      }
    });
    add(new THREE.PlaneGeometry(0.54, 0.116), std(0xffffff, 0.75, 0, { map }), -0.4, 0.999, z).rotation.x = -Math.PI / 2;
    for (let k = 0; k < 9; k++) {
      const u = 0.08 + k * 0.1;
      add(new THREE.OctahedronGeometry(0.006 + rnd() * 0.008), crystal, -0.67 + u * 0.54, 1.003, z + ((vy + slope * (u - 0.5)) / 128 - 0.5) * 0.116);
    }
  }
  label('BORE 3 / SPLIT CORES', 0.34, 0.043, -0.4, 0.955, 0.431);

  // Refrigerated glove box
  box(1.3, 0.07, 0.7, steel, 1.1, 0.955, -0.1);
  box(1.3, 0.22, 0.72, steel, 1.1, 1.94, -0.1);
  box(1.3, 0.85, 0.03, enamel, 1.1, 1.41, -0.435);
  for (const x of [0.47, 1.1, 1.73]) box(0.04, 0.85, 0.045, steel, x, 1.41, 0.235);
  for (const x of [0.46, 1.74]) add(new THREE.PlaneGeometry(0.67, 0.84), glass, x, 1.41, -0.09).rotation.y = Math.PI / 2;
  const frost = std(0xe5f7fa, 0.9, 0, { transparent: true, depthWrite: false, map: tex(256, 384, c => {
    for (let i = 0; i < 6000; i++) {
      const x = rnd() * 256, y = rnd() * 384;
      const edge = Math.min(x, 256 - x, (384 - y) * 0.6);
      c.fillStyle = `rgba(255,255,255,${Math.max(0, 0.75 - edge / 40) * rnd()})`;
      c.fillRect(x, y, 3, 3);
    }
  }) });
  for (const [x, s] of [[0.785, -1], [1.415, 1]] as [number, number][]) {
    add(new THREE.PlaneGeometry(0.57, 0.82), glass, x, 1.41, 0.245);
    add(new THREE.PlaneGeometry(0.57, 0.82), frost, x, 1.41, 0.248);
    for (const y of [1.005, 1.815]) box(0.59, 0.03, 0.035, brass, x, y, 0.25);
    for (const dx of [-0.285, 0.285]) box(0.022, 0.82, 0.035, steel, x + dx, 1.41, 0.255);
    for (const y of [1.14, 1.68]) cyl(0.018, 0.018, 0.09, brass, x + s * 0.287, y, 0.28);
    tube([[x - s * 0.23, 1.33, 0.26], [x - s * 0.23, 1.35, 0.31], [x - s * 0.23, 1.5, 0.31], [x - s * 0.23, 1.52, 0.26]], 0.012, steel);
    ring(0.11, 0.022, rubber, x, 1.18, 0.265);
    ring(0.135, 0.008, steel, x, 1.18, 0.26);
    tube([[x, 1.18, 0.25], [x - s * 0.04, 1.12, 0.12], [x - s * 0.08, 1.06, 0.02]], 0.052, rubber);
    for (let f = -2; f < 2; f++) rod([x - s * 0.08 + f * 0.024, 1.06, 0.02], [x - s * 0.09 + f * 0.033, 1.02, -0.07], 0.012, rubber);
  }
  box(1.24, 0.022, 0.4, steel, 1.1, 1.39, -0.22);
  box(1.12, 0.022, 0.07, cool, 1.1, 1.82, -0.05);
  const grow = (p: V3, len: number, level: number): void => {
    const q: V3 = [p[0] + (rnd() - 0.5) * len, p[1] + len * (0.65 + rnd() * 0.35), p[2] + (rnd() - 0.5) * len];
    rod(p, q, level * 0.0025, violet);
    if (level > 1) for (let i = 0; i < 2; i++) grow(q, len * 0.75, level - 1);
    else add(rivet, violet, ...q);
  };
  for (const [i, x] of [0.72, 1.1, 1.48].entries()) {
    cyl(0.1, 0.105, 0.025, brass, x, 1.413, -0.2);
    cyl(0.08, 0.08, 0.008, cool, x, 1.43, -0.2);
    for (let k = 0; k < 2; k++) grow([x, 1.43, -0.2], 0.085, 3);
    cyl(0.09, 0.09, 0.27, glass, x, 1.565, -0.2, true);
    cyl(0.097, 0.097, 0.035, steel, x, 1.715, -0.2);
    label(`SPEC. V-${i + 1}`, 0.11, 0.035, x, 1.455, -0.105);
  }
  cyl(0.1, 0.085, 0.025, glass, 1.1, 1.005, -0.18);
  label('CRYO ISOLATOR −4°C|KEEP SEALED', 0.48, 0.13, 1.1, 1.94, 0.262, '#173c40', '#e8dec0');
  for (const x of [0.64, 1.56]) {
    label(x < 1 ? '·  ·  ·  ·  ·|−20   0   20|TEMP °C' : '·  ·  ·  ·  ·|0   2   4|PRESS. BAR', 0.15, 0.13, x, 1.94, 0.262);
    ring(0.087, 0.012, brass, x, 1.94, 0.266);
    rod([x, 1.93, 0.27], [x + (x < 1 ? -0.035 : 0.025), 1.975, 0.27], 0.003, rubber);
  }
  for (const x of [0.79, 1.41]) {
    ring(0.022, 0.006, steel, x, 1.94, 0.264);
    add(new THREE.SphereGeometry(0.018, 16, 8), amber, x, 1.94, 0.264);
  }
  for (let i = 0; i < 4; i++) {
    const y = 2.08 + i * 0.055;
    tube([[0.6, y, -0.2], [1.6, y, -0.2], [1.66, y + 0.028, -0.2], [1.6, y + 0.055, -0.2]], 0.016, brass);
  }
  for (let x = 0.72; x < 1.6; x += 0.08) box(0.008, 0.25, 0.012, steel, x, 2.17, -0.2);

  // Task lamp
  cyl(0.11, 0.13, 0.04, enamel, -1.63, 0.94, -0.22);
  rod([-1.63, 0.95, -0.22], [-1.69, 1.4, -0.3], 0.018, brass);
  rod([-1.69, 1.4, -0.3], [-1.43, 1.62, -0.05], 0.018, brass);
  add(new THREE.SphereGeometry(0.037, 16, 10), rubber, -1.69, 1.4, -0.3);
  const shade = std(0x285557, 0.35, 0.5, { side: THREE.DoubleSide });
  const aim = new THREE.Vector3(-0.5, 0.82, -0.25).normalize();
  cyl(0.045, 0.13, 0.19, shade, -1.39, 1.555, -0.03, true).quaternion.setFromUnitVectors(up, aim);
  add(new THREE.SphereGeometry(0.045, 16, 10), amber, -1.41, 1.525, -0.04);
  tube([[-1.63, 0.94, -0.3], [-1.78, 1.2, -0.4], [-1.73, 1.5, -0.35], [-1.43, 1.63, -0.07]], 0.007, rubber);

  // Pipettes, glassware and field notes
  for (const y of [0.94, 1.08]) box(0.3, 0.025, 0.1, brass, 0.18, y, -0.02);
  for (const x of [0.04, 0.32]) rod([x, 0.93, -0.02], [x, 1.08, -0.02], 0.012, brass);
  for (let i = 0; i < 5; i++) {
    const x = 0.08 + i * 0.05;
    rod([x, 0.955, -0.02], [x, 1.25, -0.02], 0.008, glass);
    cyl(0.013, 0.019, 0.065, rubber, x, 1.27, -0.02);
  }
  const profile: [number, number][] = [[0, 0], [0.065, 0], [0.07, 0.01], [0.07, 0.17], [0.078, 0.18]];
  add(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32), glass, 0.24, 0.922, 0.3);
  cyl(0.064, 0.064, 0.07, lens, 0.24, 0.962, 0.3);
  const note = label('Don’t let them warm!|V-2 moved overnight.|Check seals at 0600.', 0.33, 0.23, -1.55, 0.925, 0.29, '#e5d9b5', '#273650', 'italic');
  note.rotation.set(-Math.PI / 2, 0, 0.13);
  rod([-1.67, 0.933, 0.43], [-1.39, 0.933, 0.4], 0.008, amber);
  for (const x of [-0.93, -0.84]) {
    cyl(0.055, 0.055, 0.015, glass, x, 0.929, 0.39);
    ring(0.055, 0.004, ivory, x, 0.938, 0.39).rotation.x = Math.PI / 2;
  }
  return root;
}
