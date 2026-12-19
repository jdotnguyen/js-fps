import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];
type Draw = (c: CanvasRenderingContext2D) => void;

export function buildLockers(): THREE.Group {
  let seed = 7319;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const tex = (w: number, h: number, draw: Draw): THREE.CanvasTexture => {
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
  const rect = (c: CanvasRenderingContext2D, col: string, x: number, y: number, w: number, h: number): void => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const worn = (base: string, edge: string, wear: number): THREE.CanvasTexture => tex(256, 768, c => {
    rect(c, base, 0, 0, 256, 768);
    for (let i = 0; i < 2200; i++) rect(c, rnd() < 0.5 ? '#ffffff0b' : '#0000001c', rnd() * 256, rnd() * 768, 1 + rnd() * 3, 1 + rnd() * 3);
    for (let i = 0; i < 45; i++) rect(c, '#31221418', rnd() * 256, rnd() * 768, 1 + rnd() * 3, 20 + rnd() * 130);
    const g = c.createLinearGradient(0, 590, 0, 768);
    g.addColorStop(0, '#20241000');
    g.addColorStop(1, '#20241099');
    c.fillStyle = g;
    c.fillRect(0, 590, 256, 178);
    for (let i = 0; i < wear; i++) {
      const col = rnd() < 0.72 ? edge : '#754523';
      const s = 1 + rnd() * 4;
      if (i % 2) rect(c, col, rnd() < 0.5 ? 0 : 256 - s, rnd() * 768, s, 2 + rnd() * 16);
      else rect(c, col, rnd() * 256, rnd() < 0.5 ? 0 : 768 - s, 2 + rnd() * 14, s);
    }
  });

  const mat = (color: number, roughness = 0.7, metalness = 0, map: THREE.Texture | null = null): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
  const enamel = mat(0xffffff, 0.48, 0.3, worn('#315d63', '#aab0a8', 260));
  const inside = mat(0xffffff, 0.75, 0.2, worn('#243f42', '#7b807a', 110));
  const brass = mat(0xb08b50, 0.36, 0.8);
  const steel = mat(0x969c99, 0.38, 0.85);
  const rubber = mat(0x101314, 0.88);
  const ivory = mat(0xd8cfaf, 0.55);
  const navy = mat(0xffffff, 0.98, 0, worn('#26364a', '#59677a', 90));
  const leather = mat(0xffffff, 0.75, 0, worn('#62432b', '#a98259', 180));
  const red = mat(0xffffff, 0.95, 0, worn('#963329', '#c76750', 70));
  const amber = new THREE.MeshStandardMaterial({ color: 0xc57a18, emissive: 0x8a4300, emissiveIntensity: 0.7, roughness: 0.3 });

  const root = new THREE.Group();
  const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...pos);
    o.rotation.set(...rot);
    p.add(o);
    return o;
  };
  const box = (p: THREE.Object3D, s: V3, m: THREE.Material, pos: V3, rot?: V3, r = 0.004): THREE.Mesh =>
    add(p, new RoundedBoxGeometry(...s, 2, Math.min(r, Math.min(...s) * 0.45)), m, pos, rot);
  const cyl = (p: THREE.Object3D, r: number, h: number, m: THREE.Material, pos: V3, rot?: V3): THREE.Mesh =>
    add(p, new THREE.CylinderGeometry(r, r, h, 20), m, pos, rot);
  const torus = (p: THREE.Object3D, r: number, t: number, m: THREE.Material, pos: V3, rot?: V3, arc = Math.PI * 2): THREE.Mesh =>
    add(p, new THREE.TorusGeometry(r, t, 8, 24, arc), m, pos, rot);
  const tube = (p: THREE.Object3D, pts: V3[], r: number, m: THREE.Material): THREE.Mesh =>
    add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v))), 32, r, 8), m);
  const lathe = (p: THREE.Object3D, pts: [number, number][], m: THREE.Material, pos: V3): THREE.Mesh =>
    add(p, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28), m, pos);
  const label = (p: THREE.Object3D, w: number, h: number, pw: number, ph: number, pos: V3, draw: Draw, rot?: V3): void => {
    add(p, new THREE.PlaneGeometry(w, h), mat(0xffffff, 0.65, 0, tex(pw, ph, draw)), pos, rot);
  };
  const text = (c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string): void => {
    c.fillStyle = col;
    c.font = `bold ${size}px monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s, x, y);
  };
  const rivetGeo = new THREE.SphereGeometry(0.008, 10, 6).scale(1, 1, 0.55);
  const rivet = (p: THREE.Object3D, x: number, y: number, z: number): void => { add(p, rivetGeo, steel, [x, y, z]); };

  box(root, [3.52, 0.1, 0.54], rubber, [0, 0.05, -0.02]);
  box(root, [3.6, 2.02, 0.02], inside, [0, 1.09, -0.3]);
  for (const y of [0.12, 2.07]) box(root, [3.6, 0.045, 0.6], enamel, [0, y, -0.01]);
  box(root, [3.6, 0.11, 0.62], enamel, [0, 2.145, 0], undefined, 0.018);
  box(root, [3.55, 0.012, 0.012], brass, [0, 2.096, 0.305]);
  for (let k = 0; k < 7; k++) {
    const x = THREE.MathUtils.clamp(-1.8 + k * 0.6, -1.786, 1.786);
    box(root, [0.028, 1.98, 0.59], enamel, [x, 1.09, -0.015]);
    rivet(root, x, 0.115, 0.291);
    rivet(root, x, 2.075, 0.293);
  }
  label(root, 1.5, 0.076, 1200, 61, [0, 2.147, 0.311], c => {
    rect(c, '#d8cfaf', 0, 0, 1200, 61);
    text(c, 'CREW CHANGE  •  STOW WET GEAR', 600, 32, 42, '#193438');
    for (let i = 0; i < 350; i++) rect(c, '#51442d40', rnd() * 1200, rnd() * 61, 3, 2);
  });
  for (const x of [-1.55, 1.55]) {
    torus(root, 0.027, 0.007, brass, [x, 2.147, 0.312]);
    add(root, new THREE.SphereGeometry(0.023, 16, 10).scale(1, 1, 0.55), amber, [x, 2.147, 0.311]);
  }

  for (let i = 0; i < 6; i++) {
    const left = -1.8 + i * 0.6;
    const open = i === 4;
    const ajar = i === 1;
    box(root, [0.575, 0.022, 0.53], inside, [left + 0.3, 1.68, -0.03]);
    const d = new THREE.Group();
    d.position.set(left + 0.017, 0, 0.297);
    d.rotation.y = open ? -2.45 : ajar ? -0.3 : 0;
    root.add(d);
    box(d, [0.566, 1.89, 0.024], enamel, [0.283, 1.08, 0], undefined, 0.009);
    for (const x of [0.065, 0.505]) box(d, [0.009, 1.72, 0.008], enamel, [x, 1.08, 0.014]);
    for (const y of [0.22, 0.65, 1.33, 1.94]) box(d, [0.44, 0.009, 0.008], enamel, [0.285, y, 0.014]);
    for (const base of [0.34, 1.68]) for (let v = 0; v < 5; v++) {
      const y = base + v * 0.041;
      box(d, [0.29, 0.015, 0.004], rubber, [0.285, y, 0.013]);
      box(d, [0.31, 0.016, 0.01], enamel, [0.285, y + 0.012, 0.018], [0.55, 0, 0]);
    }
    for (let r = 0; r < 6; r++) for (const x of [0.028, 0.54]) rivet(d, x, 0.19 + r * 0.356, 0.014);
    for (const y of [0.4, 1.08, 1.76]) {
      cyl(d, 0.012, 0.13, steel, [0, y, 0.014]);
      box(d, [0.035, 0.11, 0.005], steel, [0.023, y, 0.015]);
    }
    box(d, [0.166, 0.11, 0.008], brass, [0.285, 1.51, 0.016]);
    label(d, 0.14, 0.086, 140, 86, [0.285, 1.51, 0.021], c => {
      rect(c, '#ddd3b2', 0, 0, 140, 86);
      text(c, String(12 + i), 70, 45, 64, '#172b2e');
      for (let n = 0; n < 90; n++) rect(c, '#66492a55', rnd() * 140, rnd() < 0.5 ? rnd() * 9 : 86 - rnd() * 9, 3, 2);
    });
    for (const x of [0.21, 0.36]) rivet(d, x, 1.51, 0.022);
    box(d, [0.07, 0.19, 0.01], brass, [0.49, 1.09, 0.017]);
    box(d, [0.095, 0.032, 0.012], steel, [0.505, 1.12, 0.027]);
    torus(d, 0.016, 0.005, steel, [0.49, 1.11, 0.037]);
    for (const y of [1.02, 1.165]) rivet(d, 0.49, y, 0.025);
    if (!open && !ajar) {
      torus(d, 0.022, 0.006, steel, [0.49, 1.075, 0.047], undefined, Math.PI);
      for (const x of [0.468, 0.512]) cyl(d, 0.006, 0.03, steel, [x, 1.062, 0.047]);
      box(d, [0.066, 0.066, 0.028], brass, [0.49, 1.018, 0.047], undefined, 0.012);
      cyl(d, 0.006, 0.004, rubber, [0.49, 1.025, 0.062], [Math.PI / 2, 0, 0]);
      box(d, [0.004, 0.019, 0.003], rubber, [0.49, 1.012, 0.062]);
    }
    if (open) {
      for (const x of [0.035, 0.535]) box(d, [0.012, 1.82, 0.008], rubber, [x, 1.08, -0.015]);
      label(d, 0.29, 0.2, 290, 200, [0.29, 1.47, -0.0135], c => {
        rect(c, '#e2d8b8', 0, 0, 290, 200);
        rect(c, '#8eaaa7', 10, 10, 270, 150);
        rect(c, '#315b68', 10, 115, 270, 45);
        rect(c, '#534c40', 130, 112, 125, 25);
        rect(c, '#eee5c9', 180, 48, 34, 70);
        rect(c, '#9c4133', 180, 72, 34, 20);
        rect(c, '#e0a533', 184, 30, 26, 18);
        rect(c, '#263033', 178, 22, 38, 8);
        for (let n = 0; n < 24; n++) rect(c, '#d8e0d288', 15 + rnd() * 240, 122 + rnd() * 34, 18, 2);
        text(c, 'WISH YOU WERE HERE', 145, 180, 21, '#283b3c');
      }, [0, Math.PI, 0.035]);
      for (const [x, y, a] of [[0.19, 1.22, -0.07], [0.39, 1.24, 0.08]] as V3[]) {
        label(d, 0.14, 0.16, 140, 160, [x, y, -0.014], c => {
          rect(c, '#e1d9c0', 0, 0, 140, 160);
          rect(c, '#a39475', 9, 9, 122, 126);
          for (const [px, py, s] of [[42, 58, 17], [94, 50, 19], [70, 87, 12]] as V3[]) {
            c.fillStyle = '#4c4337';
            c.beginPath();
            c.arc(px, py, s, 0, 7);
            c.ellipse(px, py + s * 2.7, s * 1.45, s * 1.8, 0, 0, 7);
            c.fill();
          }
          rect(c, '#e1d9c0', 0, 135, 140, 25);
        }, [0, Math.PI, a]);
        box(d, [0.06, 0.022, 0.002], brass, [x, y + 0.08, -0.016], [0, 0, a + 0.15]);
      }
      for (const x of [0.16, 0.42]) box(d, [0.055, 0.022, 0.002], brass, [x, 1.57, -0.016], [0, 0, x - 0.29]);
    }
  }

  for (let n = 0; n < 3; n++) box(root, [0.31 - n * 0.008, 0.038, 0.34], navy, [0.8, 1.712 + n * 0.037, 0.03], [0, (n - 1) * 0.035, 0], 0.017);
  for (const s of [-1, 1]) box(root, [0.11, 0.012, 0.055], navy, [0.8 + s * 0.05, 1.808, 0.14], [0, s * 0.55, 0]);
  for (const x of [0.68, 0.92]) box(root, [0.018, 0.004, 0.31], ivory, [x, 1.806, 0.03]);
  for (const z of [0.02, 0.08]) cyl(root, 0.011, 0.007, brass, [0.8, 1.809, z]);
  lathe(root, [[0, 0], [0.04, 0], [0.045, 0.1], [0.039, 0.103], [0.035, 0.012], [0, 0.012]], ivory, [1.06, 1.692, 0.15]);
  cyl(root, 0.035, 0.004, leather, [1.06, 1.772, 0.15]);
  torus(root, 0.029, 0.008, ivory, [1.102, 1.744, 0.15], [0, 0, -Math.PI / 2], Math.PI);
  torus(root, 0.041, 0.002, navy, [1.06, 1.792, 0.15], [Math.PI / 2, 0, 0]);

  cyl(root, 0.009, 0.08, brass, [0.9, 1.635, 0.02]);
  torus(root, 0.022, 0.007, brass, [0.9, 1.59, 0.02], undefined, Math.PI * 1.5);
  tube(root, [[0.8, 1.26, 0.02], [0.82, 1.43, 0.02], [0.9, 1.578, 0.02], [0.98, 1.43, 0.02], [1, 1.26, 0.02]], 0.009, leather);
  box(root, [0.23, 0.19, 0.11], leather, [0.9, 1.19, 0.02], undefined, 0.04);
  box(root, [0.24, 0.075, 0.125], leather, [0.9, 1.265, 0.022], undefined, 0.03);
  box(root, [0.03, 0.12, 0.008], rubber, [0.9, 1.225, 0.088]);
  torus(root, 0.02, 0.005, brass, [0.9, 1.19, 0.095]);

  for (const x of [0.8, 1.01]) {
    lathe(root, [[0.062, 0], [0.058, 0.12], [0.078, 0.33], [0.085, 0.345], [0.072, 0.355], [0.067, 0.33], [0.045, 0.1]], rubber, [x, 0.23, -0.02]);
    box(root, [0.145, 0.11, 0.25], rubber, [x, 0.228, 0.045], undefined, 0.055);
    box(root, [0.155, 0.032, 0.265], rubber, [x, 0.16, 0.045]);
    torus(root, 0.078, 0.005, ivory, [x, 0.555, -0.02], [Math.PI / 2, 0, 0]);
  }

  const hat = new THREE.Group();
  hat.position.set(1.12, 0, 0.58);
  hat.rotation.y = -0.55;
  root.add(hat);
  add(hat, new THREE.CylinderGeometry(0.17, 0.17, 0.012, 32, 1, false, -Math.PI / 2, Math.PI), red, [0, 0.008, 0.02]);
  lathe(hat, [[0, 0.012], [0.115, 0.012], [0.12, 0.055], [0.1, 0.1], [0.055, 0.125], [0, 0.132]], red, [0, 0, 0]);
  torus(hat, 0.117, 0.008, rubber, [0, 0.035, 0], [Math.PI / 2, 0, 0]);
  cyl(hat, 0.016, 0.012, brass, [0, 0.134, 0]);
  return root;
}
