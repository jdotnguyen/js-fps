import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type P = [number, number, number];

export function buildTransferOffice(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'transferOffice';
  let seed = 71;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    draw(el.getContext('2d')!);
    const t = new THREE.CanvasTexture(el);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  const grime = tex(256, 256, c => {
    c.fillStyle = '#eeeeee';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(40,45,40,0.18)';
      c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    for (let i = 0; i < 45; i++) {
      const x = rnd() * 256, y = rnd() * 220, len = 12 + rnd() * 60;
      const fade = c.createLinearGradient(0, y, 0, y + len);
      fade.addColorStop(0, 'rgba(130,72,35,0.55)');
      fade.addColorStop(1, 'rgba(130,72,35,0)');
      c.fillStyle = fade;
      c.fillRect(x, y, 1 + rnd() * 2.5, len);
    }
  });
  const paint = std('#35595a', 0.68, 0.25, { map: grime });
  const rib = std('#294849', 0.6, 0.35, { map: grime });
  const trim = std('#272d30', 0.48, 0.7);
  const steel = std('#aeb5b5', 0.3, 0.85);
  const rust = std('#70503c', 0.62, 0.6);
  const brass = std('#a98a4d', 0.36, 0.8, { side: THREE.DoubleSide });
  const glass = std('#a9d0d2', 0.06, 0.2, { transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
  const liner = std('#a9a78b', 0.85, 0, { emissive: '#4a4634', emissiveIntensity: 0.45 });
  const wood = std('#7a5435', 0.6);
  const beige = std('#bdb397', 0.55);
  const black = std('#1b1d1e', 0.5, 0.1);
  const paper = std('#e5dcc2', 0.9);
  const red = std('#8c3f34', 0.65);
  const ochre = std('#b5873a', 0.65);
  const tube = std('#f0fcff', 0.4, 0, { emissive: '#ddf5ff', emissiveIntensity: 2.2 });
  const bulb = std('#ffe1a3', 0.35, 0, { emissive: '#ffb84d', emissiveIntensity: 2 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g): THREE.Mesh =>
    add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const soft = (w: number, h: number, d: number, r: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g): THREE.Mesh =>
    add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, parent);
  const cyl = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g): THREE.Mesh =>
    add(new THREE.CylinderGeometry(r, r, h, 16), mat, x, y, z, parent);
  const rod = (a: P, b: P, r: number, mat: THREE.Material, parent: THREE.Object3D = g): void => {
    const s = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(s);
    const m = cyl(r, d.length(), mat, 0, 0, 0, parent);
    m.position.copy(s).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const studs: THREE.Vector3[] = [];
  const rivet = (x: number, y: number, z: number, parent: THREE.Object3D = g): void => {
    studs.push(new THREE.Vector3(x, y, z).applyEuler(parent.rotation).add(parent.position));
  };

  const vent = (x: number, y: number, z: number, parent: THREE.Object3D): void => {
    box(0.45, 0.27, 0.02, trim, x, y, z, parent);
    for (let i = 0; i < 6; i++) box(0.37, 0.026, 0.012, i % 3 === 1 ? rust : rib, x, y - 0.09 + i * 0.036, z + 0.016, parent).rotation.x = 0.55;
    for (const sx of [-0.205, 0.205]) for (const sy of [-0.115, 0.115]) rivet(x + sx, y + sy, z + 0.012, parent);
  };

  const wall = (w: number, parent: THREE.Group, front: boolean): void => {
    box(w, 0.86, 0.06, paint, 0, 0.57, 0, parent);
    box(w, 0.26, 0.08, paint, 0, 2.33, 0, parent);
    for (const y of [0.17, 0.97, 2.215]) box(w, 0.055, 0.095, trim, 0, y, 0, parent);
    box(w, 0.035, 0.11, steel, 0, 1.025, 0, parent);
    box(w, 0.035, 0.07, trim, 0, 1.98, 0, parent);
    const n = Math.floor(w / 0.15);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * w / n;
      for (const y of [0.17, 0.97, 2.215]) rivet(x, y, 0.05, parent);
      rivet(x, 2.43, 0.042, parent);
    }
    for (const x of front ? [-1.33, -0.65, 0, 0.65, 1.33] : [-0.46, 0.46]) {
      box(0.05, 0.75, 0.035, rib, x, 0.57, 0.045, parent);
      for (let y = 0.27; y < 0.9; y += 0.15) rivet(x, y, 0.064, parent);
    }
    for (const x of front ? [-0.52, 0.52] : [0]) {
      box(0.055, 1.17, 0.07, trim, x, 1.615, 0, parent);
      box(0.016, 1.17, 0.092, steel, x, 1.615, 0, parent);
    }
    const panes: [number, number][] = front ? [[-0.985, 0.93], [0.985, 0.93]] : [[-w / 4, w / 2], [w / 4, w / 2]];
    for (const [x, pw] of panes) add(new THREE.PlaneGeometry(pw, 1.16), glass, x, 1.62, 0, parent);
    const half = w / 2 - 0.05;
    rod([-half, 0.66, 0.12], [half, 0.66, 0.12], 0.022, steel, parent);
    for (const x of [-half, -half / 3, half / 3, half]) {
      rod([x, 0.66, 0.02], [x, 0.66, 0.12], 0.013, trim, parent);
      add(new THREE.SphereGeometry(0.023, 10, 6), steel, x, 0.66, 0.12, parent);
    }
    for (const x of front ? [-1, 1] : [0]) vent(x, 0.39, 0.042, parent);
  };

  box(3.3, 0.14, 1.85, trim, 0, 0.07, 0.925);
  box(2.9, 0.012, 1.34, wood, 0, 0.146, 0.87);
  for (const [w, x, z, turn] of [[3, 0, 1.58, 0], [1.42, -1.5, 0.87, -1], [1.42, 1.5, 0.87, 1]] as const) {
    const side = new THREE.Group();
    side.position.set(x, 0, z);
    side.rotation.y = turn * Math.PI / 2;
    g.add(side);
    wall(w, side, turn === 0);
  }
  for (const x of [-1.5, 1.5]) for (const z of [0.16, 1.58]) {
    soft(0.11, 2.32, 0.11, 0.018, trim, x, 1.3, z);
    for (let y = 0.25; y < 2.4; y += 0.17) rivet(x, y, z + 0.057);
  }
  box(3, 2.32, 0.06, paint, 0, 1.3, 0.15);
  box(2.9, 2.28, 0.012, liner, 0, 1.3, 0.186);
  for (let x = -1.25; x <= 1.3; x += 0.5) box(0.045, 2.2, 0.03, rib, x, 1.3, 0.11);
  rod([1.575, 0.14, 0.27], [1.575, 2.25, 0.27], 0.017, rust);
  for (const y of [0.4, 1.2, 2.05]) box(0.05, 0.035, 0.06, steel, 1.555, y, 0.27);

  box(3.3, 0.09, 1.85, trim, 0, 2.505, 0.925);
  soft(3.14, 0.1, 1.69, 0.035, paint, 0, 2.59, 0.925);
  for (let x = -1.2; x <= 1.21; x += 0.4) box(0.035, 0.018, 1.6, rib, x, 2.646, 0.925);
  cyl(0.09, 0.07, rust, -0.8, 2.66, 0.7);
  cyl(0.15, 0.03, trim, -0.8, 2.705, 0.7);

  const sign = std('#ffffff', 0.55, 0.15, { map: tex(680, 80, c => {
    c.fillStyle = '#152a2d';
    c.fillRect(0, 0, 680, 80);
    c.strokeStyle = '#cdb97f';
    c.lineWidth = 3;
    c.strokeRect(8, 8, 664, 64);
    c.fillStyle = '#eadcae';
    c.font = 'bold 44px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('PERSONNEL TRANSFER', 340, 43);
    for (let i = 0; i < 500; i++) c.fillRect(rnd() * 680, rnd() * 80, 1, 1 + rnd() * 2);
  }) });
  box(1.74, 0.23, 0.022, brass, 0, 2.33, 1.625);
  add(new THREE.PlaneGeometry(1.7, 0.2), sign, 0, 2.33, 1.638);
  for (const x of [-1.2, 1.2]) {
    cyl(0.078, 0.03, trim, x, 2.33, 1.634).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.038, 12, 8), bulb, x, 2.33, 1.683).scale.z = 1.25;
    for (let i = 0; i < 4; i++) {
      const arc = new THREE.TorusGeometry(0.068, 0.006, 5, 16, Math.PI);
      arc.rotateX(Math.PI / 2).rotateZ(i * Math.PI / 4);
      add(arc, rust, x, 2.33, 1.648);
    }
    add(new THREE.TorusGeometry(0.056, 0.006, 5, 20), rust, x, 2.33, 1.687);
  }

  box(1.04, 0.035, 0.065, steel, 0, 1.32, 1.58);
  soft(0.16, 0.025, 0.025, 0.008, brass, 0, 1.35, 1.62);
  soft(2.9, 0.05, 0.3, 0.014, steel, 0, 1.048, 1.69);
  rod([-1.45, 1.045, 1.828], [1.45, 1.045, 1.828], 0.019, steel);
  for (const x of [-1.2, -0.42, 0.42, 1.2]) {
    rod([x, 0.84, 1.62], [x, 1.025, 1.79], 0.016, trim);
    box(0.045, 0.22, 0.02, trim, x, 0.91, 1.62);
  }
  box(0.4, 0.008, 0.19, trim, 0, 1.077, 1.7);
  box(0.13, 0.004, 0.07, paper, -0.06, 1.084, 1.71).rotation.y = 0.2;
  box(0.13, 0.004, 0.07, ochre, 0.04, 1.088, 1.69).rotation.y = -0.15;
  add(new THREE.SphereGeometry(0.065, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass, 0.78, 1.075, 1.71);
  cyl(0.012, 0.03, black, 0.78, 1.15, 1.71);

  const D = 0.97;
  box(2.84, 0.05, 0.62, wood, 0, D - 0.025, 1.2);
  for (const x of [-1.15, 1.15]) {
    box(0.45, 0.76, 0.5, wood, x, 0.54, 1.18);
    for (const y of [0.33, 0.56, 0.78]) box(0.18, 0.025, 0.025, brass, x, y, 1.44);
  }
  const crt = new THREE.Group();
  crt.position.set(-0.83, D, 1.13);
  crt.rotation.y = 0.28;
  g.add(crt);
  cyl(0.12, 0.035, beige, 0, 0.018, 0, crt);
  cyl(0.055, 0.06, beige, 0, 0.055, 0, crt);
  soft(0.46, 0.37, 0.2, 0.035, beige, 0, 0.265, 0.02, crt);
  soft(0.33, 0.28, 0.2, 0.06, beige, 0, 0.26, -0.15, crt);
  soft(0.39, 0.29, 0.016, 0.007, black, 0, 0.275, 0.122, crt);
  const screen = std('#07140d', 0.2, 0, { emissive: '#ffffff', emissiveIntensity: 1.3, emissiveMap: tex(256, 192, c => {
    c.fillStyle = '#072416';
    c.fillRect(0, 0, 256, 192);
    c.fillStyle = '#76f5a0';
    c.font = '17px monospace';
    ['KD-01 TRANSFER', '----------------', 'DEPARTURE  06:00', 'EXPECTED      38', 'BOARDED        0', '', '> _'].forEach((s, i) => c.fillText(s, 16, 30 + i * 23));
    c.fillStyle = 'rgba(0,0,0,0.3)';
    for (let y = 0; y < 192; y += 4) c.fillRect(0, y, 256, 1);
  }) });
  // This display uses an emissive map alone. Keep the CRT's UVs through static batching.
  screen.userData.keepUvs = true;
  const dome = new THREE.PlaneGeometry(0.34, 0.25, 12, 8);
  const pos = dome.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.018 * (1 - (pos.getX(i) / 0.17) ** 2) * (1 - (pos.getY(i) / 0.125) ** 2));
  dome.computeVertexNormals();
  add(dome, screen, 0, 0.275, 0.132, crt);
  box(0.025, 0.012, 0.008, bulb, 0.17, 0.105, 0.124, crt);
  soft(0.43, 0.028, 0.16, 0.01, beige, 0, 0.016, 0.24, crt);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) box(0.026, 0.012, 0.025, black, -0.178 + k * 0.032 + r * 0.004, 0.035, 0.19 + r * 0.033, crt);

  cyl(0.11, 0.035, brass, 0.99, D + 0.018, 1.04);
  rod([0.99, D + 0.02, 1.04], [1.09, D + 0.31, 1.02], 0.014, brass);
  rod([1.09, D + 0.31, 1.02], [0.83, D + 0.45, 1.13], 0.014, brass);
  add(new THREE.CylinderGeometry(0.045, 0.12, 0.12, 24, 1, true), brass, 0.8, D + 0.42, 1.15).rotation.z = -0.2;
  add(new THREE.SphereGeometry(0.04, 12, 8), bulb, 0.79, D + 0.39, 1.15);
  const pool = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: tex(128, 128, c => {
    const glow = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255,190,90,0.6)');
    glow.addColorStop(0.55, 'rgba(255,165,65,0.25)');
    glow.addColorStop(1, 'rgba(255,150,50,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 128, 128);
  }) });
  add(new THREE.PlaneGeometry(0.78, 0.56), pool, 0.76, D + 0.012, 1.18).rotation.x = -Math.PI / 2;

  for (let i = 0; i < 7; i++) box(0.2, 0.002, 0.27, paper, 0.55 + rnd() * 0.08, D + 0.001 + i * 0.0006, 1.2 + rnd() * 0.05).rotation.y = rnd() - 0.5;
  rod([0.49, D + 0.016, 1.14], [0.66, D + 0.016, 1.29], 0.006, red);
  for (const x of [-0.2, -0.04]) {
    cyl(0.07, 0.06, paper, x, D + 0.03, 1.3);
    cyl(0.022, 0.062, black, x, D + 0.031, 1.3);
  }
  soft(0.34, 0.11, 0.24, 0.015, trim, 0.19, D + 0.055, 1.12);
  box(0.09, 0.018, 0.012, brass, 0.19, D + 0.07, 1.245);
  cyl(0.045, 0.11, red, 1.25, D + 0.055, 1.32);
  for (let i = 0; i < 5; i++) rod([1.25, D + 0.03, 1.32], [1.19 + i * 0.03, D + 0.23, 1.3 + rnd() * 0.05], 0.006, i % 2 ? ochre : black);

  const cup = (x: number, y: number, z: number): void => {
    const profile = [[0, 0], [0.04, 0], [0.047, 0.1], [0.04, 0.1], [0.035, 0.014], [0, 0.014]].map(([a, b]) => new THREE.Vector2(a, b));
    add(new THREE.LatheGeometry(profile, 20), paper, x, y, z);
    cyl(0.039, 0.004, wood, x, y + 0.078, z);
    add(new THREE.TorusGeometry(0.028, 0.008, 6, 16), paper, x + 0.055, y + 0.052, z);
  };
  cup(-0.4, D, 1.36);

  const binders = [red, ochre, rib, black];
  for (const y of [1.45, 1.85]) {
    for (const x of [-0.78, 0.94]) {
      box(x < 0 ? 1.14 : 0.72, 0.035, 0.23, wood, x, y, 0.305);
      for (const dx of [-0.3, 0.3]) rod([x + dx, y - 0.14, 0.2], [x + dx, y - 0.02, 0.38], 0.01, trim);
    }
    for (let x = -1.31; x < -0.32;) {
      const w = 0.05 + rnd() * 0.045, h = 0.22 + rnd() * 0.08;
      soft(w - 0.006, h, 0.17, 0.008, binders[Math.floor(rnd() * 4)]!, x + w / 2, y + 0.018 + h / 2, 0.29);
      box(w * 0.6, 0.075, 0.003, paper, x + w / 2, y + 0.018 + h * 0.65, 0.377);
      x += w;
    }
  }
  cup(0.72, 1.468, 0.33);
  soft(0.22, 0.14, 0.17, 0.012, ochre, 1.08, 1.538, 0.3);
  for (let i = 0; i < 4; i++) box(0.09, 0.22, 0.17, binders[i]!, 0.72 + i * 0.1, 1.978, 0.29);

  const dial = std('#ffffff', 0.5, 0, { emissive: '#28251c', map: tex(256, 256, c => {
    c.fillStyle = '#eee4c6';
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.fillStyle = '#202525';
    for (let i = 0; i < 60; i++) {
      c.fillRect(-1.5, -118, i % 5 ? 2 : 6, i % 5 ? 8 : 22);
      c.rotate(Math.PI / 30);
    }
    for (const [a, len, w] of [[-1.05, 62, 10], [1.05, 96, 6]] as const) {
      c.save();
      c.rotate(a);
      c.fillRect(-w / 2, -len, w, len + 14);
      c.restore();
    }
  }) });
  add(new THREE.CircleGeometry(0.17, 32), dial, 0.22, 1.79, 0.215);
  add(new THREE.TorusGeometry(0.178, 0.022, 8, 32), brass, 0.22, 1.79, 0.215);
  for (const [x, y, tilt] of [[-0.02, 1.34, 0.08], [0.23, 1.31, -0.06], [0.47, 1.36, 0.03]] as const) {
    box(0.18, 0.23, 0.004, paper, x, y, 0.197).rotation.z = tilt;
    cyl(0.011, 0.012, red, x, y + 0.095, 0.204).rotation.x = Math.PI / 2;
  }

  soft(1.55, 0.065, 0.22, 0.02, steel, 0, 2.31, 0.98);
  for (const z of [0.93, 1.03]) rod([-0.7, 2.265, z], [0.7, 2.265, z], 0.022, tube);
  for (const x of [-0.725, 0.725]) {
    box(0.05, 0.06, 0.18, beige, x, 2.265, 0.98);
    rod([x, 2.33, 0.98], [x, 2.47, 0.98], 0.008, trim);
  }

  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 6, 4), rust, studs.length);
  const m = new THREE.Matrix4();
  studs.forEach((p, i) => heads.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  g.add(heads);
  return g;
}
