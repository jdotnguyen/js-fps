import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

class Path extends THREE.Curve<THREE.Vector3> {
  private readonly fn: (t: number, out: THREE.Vector3) => void;

  constructor(fn: Path['fn']) {
    super();
    this.fn = fn;
    this.arcLengthDivisions = 1000;
  }

  override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    this.fn(t, out);
    return out;
  }
}

export function buildVideoCart(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'video-cart';
  let parent = group;
  let seed = 71;
  const rand = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

  const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    draw(el.getContext('2d')!);
    const t = new THREE.CanvasTexture(el);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const wear = (base: string, mark: string): THREE.CanvasTexture => tex(256, 256, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = mark;
    for (let i = 0; i < 1800; i++) {
      c.globalAlpha = rand() * 0.4;
      c.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1);
    }
    c.strokeStyle = mark;
    for (let i = 0; i < 35; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      c.globalAlpha = 0.15 + rand() * 0.35;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rand() * 30, y + rand() * 8);
      c.stroke();
    }
  });
  const mat = (color: number, roughness: number, metalness = 0, map: THREE.Texture | null = null): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
  const label = (text: string, bg: string, fg: string): THREE.MeshStandardMaterial => mat(0xffffff, 0.7, 0, tex(256, 64, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = fg;
    c.font = 'bold 34px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 128, 34);
  }));

  const steel = mat(0x343a3d, 0.46, 0.78);
  const grey = mat(0xffffff, 0.65, 0.25, wear('#858a87', '#343531'));
  const casing = mat(0xffffff, 0.56, 0.08, wear('#34322f', '#8c877b'));
  const black = mat(0x111214, 0.5);
  const rubber = mat(0x1d1d1c, 0.92);
  const chrome = mat(0xa7aaa7, 0.3, 0.85);
  const silver = mat(0x777b7b, 0.43, 0.65);
  const red = mat(0xa52d24, 0.4);
  const rust = mat(0x70422a, 0.9, 0.2);

  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.copy(p);
    parent.add(mesh);
    return mesh;
  };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0): THREE.Mesh =>
    add(r ? new RoundedBoxGeometry(w, h, d, r > 0.02 ? 2 : 1, r) : new THREE.BoxGeometry(w, h, d), m, v(x, y, z));
  const rod = (m: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3, seg = 12): void => {
    const d = b.clone().sub(a);
    const mesh = add(new THREE.CylinderGeometry(r, r, d.length(), seg), m, a.clone().add(b).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
  };
  const cable = (seg: number, r: number, fn: (t: number, out: THREE.Vector3) => void): void => {
    add(new THREE.TubeGeometry(new Path(fn), seg, r, 6), rubber, v(0, 0, 0));
  };

  for (let level = 0; level < 3; level++) {
    const y = 0.22 + level * 0.38;
    box(grey, 0.86, 0.022, 0.63, 0, y, 0, 0.005);
    for (let s = -1; s <= 1; s += 2) {
      box(grey, 0.89, 0.04, 0.02, 0, y + 0.008, s * 0.32, 0.007);
      box(grey, 0.02, 0.04, 0.66, s * 0.435, y + 0.008, 0, 0.007);
      for (let z = -0.29; z < 0.3; z += 0.58) {
        const weld = add(new THREE.TorusGeometry(0.019, 0.004, 6, 12), steel, v(s * 0.405, y + 0.014, z));
        weld.rotation.x = Math.PI / 2;
      }
    }
    for (let i = 0; i < 9; i++) box(rust, 0.004 + rand() * 0.018, 0.001, 0.005, rand() * 0.82 - 0.41, y + 0.028, 0.32);
  }

  for (let x = -1; x <= 1; x += 2) {
    for (let z = -1; z <= 1; z += 2) {
      rod(steel, 0.018, v(x * 0.405, 0.2, z * 0.29), v(x * 0.405, 0.99, z * 0.29));
      rod(rust, 0.0183, v(x * 0.405, 0.245, z * 0.29), v(x * 0.405, 0.252 + rand() * 0.02, z * 0.29));
      const wx = x * 0.37;
      const wz = z * 0.25;
      const tire = add(new THREE.TorusGeometry(0.045, 0.02, 8, 24), rubber, v(wx, 0.065, wz));
      tire.rotation.y = Math.PI / 2;
      rod(chrome, 0.031, v(wx - 0.012, 0.065, wz), v(wx + 0.012, 0.065, wz));
      rod(steel, 0.008, v(wx - 0.036, 0.065, wz), v(wx + 0.036, 0.065, wz), 8);
      for (let s = -1; s <= 1; s += 2) box(steel, 0.008, 0.09, 0.028, wx + s * 0.027, 0.099, wz);
      box(steel, 0.066, 0.016, 0.05, wx, 0.142, wz, 0.004);
      rod(chrome, 0.018, v(wx, 0.148, wz), v(wx, 0.212, wz));
    }
    rod(steel, 0.012, v(x * 0.405, 0.24, -0.29), v(-x * 0.405, 0.94, -0.29), 8);
  }

  box(silver, 0.54, 0.12, 0.42, 0, 0.683, 0.02, 0.012);
  box(black, 0.52, 0.09, 0.008, 0, 0.683, 0.232);
  box(chrome, 0.24, 0.031, 0.005, -0.11, 0.695, 0.238, 0.002);
  box(black, 0.21, 0.014, 0.003, -0.11, 0.695, 0.242);
  add(new THREE.PlaneGeometry(0.1, 0.026), label('12:00', '#07130f', '#79d9a5'), v(0.15, 0.703, 0.2365));
  for (let i = 0; i < 5; i++) box(chrome, 0.027, 0.012, 0.012, 0.06 + i * 0.035, 0.662, 0.239, 0.002);
  rod(red, 0.008, v(0.235, 0.662, 0.234), v(0.235, 0.662, 0.246));
  for (let i = 0; i < 8; i++) box(black, 0.008, 0.002, 0.14, -0.23 + i * 0.018, 0.743, -0.07);
  for (let x = -1; x <= 1; x += 2) {
    for (let z = -1; z <= 1; z += 2) box(rubber, 0.04, 0.014, 0.035, x * 0.22, 0.617, 0.02 + z * 0.17);
  }

  const tape = new THREE.Group();
  tape.position.set(0.09, 0.757, 0.07);
  tape.rotation.y = 0.23;
  group.add(tape);
  parent = tape;
  box(black, 0.19, 0.028, 0.112, 0, 0, 0, 0.004);
  const sticker = add(new THREE.PlaneGeometry(0.155, 0.039), label("FRANK'S 40TH", '#d8ceac', '#34302a'), v(0, 0.0145, 0.026));
  sticker.rotation.x = -Math.PI / 2;
  for (let s = -1; s <= 1; s += 2) {
    rod(chrome, 0.018, v(s * 0.047, 0.01, -0.025), v(s * 0.047, 0.015, -0.025));
    rod(black, 0.007, v(s * 0.047, 0.012, -0.025), v(s * 0.047, 0.016, -0.025), 6);
  }
  parent = group;

  cable(200, 0.008, (t, o) => {
    const a = t * Math.PI * 10;
    const r = 0.115 + 0.012 * Math.sin(a * 0.43);
    o.set(-0.17 + Math.cos(a) * r, 0.241 + t * 0.032, 0.04 + Math.sin(a) * r);
  });
  cable(30, 0.008, (t, o) => {
    o.set(-0.055 + t * 0.23, 0.273 - t * 0.015, 0.04 + Math.sin(t * Math.PI) * 0.12);
  });
  box(black, 0.15, 0.055, 0.09, 0.23, 0.259, 0.04, 0.012);
  box(red, 0.03, 0.01, 0.025, 0.25, 0.29, 0.04, 0.003);
  cable(220, 0.0035, (t, o) => {
    const a = t * Math.PI * 44;
    const bend = Math.sin(t * Math.PI);
    o.set(0.31 - t * 0.11 + Math.cos(a) * 0.016, 0.972 - t * 0.3, -0.25 + t * 0.06 - bend * 0.05 + Math.sin(a) * 0.016);
  });

  for (let x = -1; x <= 1; x += 2) {
    for (let z = -1; z <= 1; z += 2) box(rubber, 0.07, 0.032, 0.045, x * 0.31, 1.006, 0.07 + z * 0.11, 0.008);
  }
  box(casing, 0.8, 0.72, 0.36, 0, 1.38, 0.07, 0.035);
  box(casing, 0.62, 0.55, 0.21, 0, 1.37, -0.195, 0.045);
  box(black, 0.55, 0.47, 0.006, -0.09, 1.4, 0.251);
  for (let s = -1; s <= 1; s += 2) {
    box(black, 0.59, 0.035, 0.05, -0.09, 1.4 + s * 0.237, 0.266, 0.012);
    box(black, 0.035, 0.45, 0.05, -0.09 + s * 0.278, 1.4, 0.266, 0.012);
    for (let i = 0; i < 9; i++) box(black, 0.003, 0.009, 0.22, s * 0.4005, 1.27 + i * 0.028, 0.06);
  }
  for (let i = 0; i < 12; i++) box(black, 0.012, 0.003, 0.13, -0.22 + i * 0.04, 1.646, -0.195);

  const noise = tex(256, 216, (c) => {
    for (let y = 0; y < 216; y += 2) {
      for (let x = 0; x < 256; x += 2) {
        const band = y > 132 && y < 158 ? 45 : 0;
        const n = Math.floor(35 + rand() * 150 + band - (y % 4) * 9);
        c.fillStyle = `rgb(${n},${n},${n})`;
        c.fillRect(x, y, 2, 2);
      }
    }
    const shade = c.createRadialGradient(128, 108, 50, 128, 108, 170);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(1, '#000000dd');
    c.fillStyle = shade;
    c.fillRect(0, 0, 256, 216);
  });
  const phosphor = mat(0x777b7a, 0.12, 0.05, noise);
  phosphor.emissive.set(0xffffff);
  phosphor.emissiveMap = noise;
  phosphor.emissiveIntensity = 0.45;
  const glass = new THREE.PlaneGeometry(2, 2, 32, 28);
  const pos = glass.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setXYZ(i, x * 0.262 * (1 - 0.05 * y ** 4), y * 0.222 * (1 - 0.05 * x ** 4), 0.034 * (1 - x * x) * (1 - y * y));
  }
  glass.computeVertexNormals();
  add(glass, phosphor, v(-0.09, 1.4, 0.256)).name = 'crt-screen';

  box(black, 0.15, 0.53, 0.012, 0.3, 1.39, 0.254, 0.004);
  for (let k = 0; k < 2; k++) {
    const y = 1.58 - k * 0.115;
    rod(chrome, 0.043, v(0.3, y, 0.258), v(0.3, y, 0.266), 24);
    rod(black, 0.033, v(0.3, y, 0.266), v(0.3, y, 0.298), 20);
    rod(silver, 0.022, v(0.3, y, 0.298), v(0.3, y, 0.302), 20);
    box(black, 0.004, 0.022, 0.002, 0.3, y + 0.01, 0.303);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      box(silver, 0.004, 0.009, 0.026, 0.3 + Math.sin(a) * 0.033, y + Math.cos(a) * 0.033, 0.283).rotation.z = -a;
    }
  }
  rod(red, 0.012, v(0.3, 1.38, 0.258), v(0.3, 1.38, 0.278));
  for (let i = 0; i < 10; i++) box(silver, 0.118, 0.006, 0.01, 0.3, 1.15 + i * 0.019, 0.264, 0.002);
  for (let i = 0; i < 3; i++) rod(chrome, 0.012, v(0.03 + i * 0.05, 1.083, 0.248), v(0.03 + i * 0.05, 1.083, 0.27));
  add(new THREE.PlaneGeometry(0.13, 0.032), label('AV UNIT 07', '#bbb49c', '#282724'), v(-0.26, 1.083, 0.2505));

  return group;
}
