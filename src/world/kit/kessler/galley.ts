import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function buildServingHatch(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ServingHatch';
  let seed = 41;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const texture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    if (c) draw(c);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const brushed = texture(256, 256, (c) => {
    c.fillStyle = '#cbcdca';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(75,78,76,0.18)';
      c.fillRect(rnd() * 256 - 40, rnd() * 256, 15 + rnd() * 90, 1);
    }
    for (let i = 0; i < 24; i++) {
      c.fillStyle = 'rgba(105,82,55,0.07)';
      c.beginPath();
      c.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 14, 0, Math.PI * 2);
      c.fill();
    }
  });
  const tiles = texture(128, 128, (c) => {
    c.fillStyle = '#b7a588';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#f6e9ca';
    c.fillRect(2, 2, 124, 60);
    c.fillRect(-62, 66, 124, 60);
    c.fillRect(66, 66, 124, 60);
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(2.5, 2.5);
  const slip = texture(64, 112, (c) => {
    c.fillStyle = '#f5efd9';
    c.fillRect(0, 0, 64, 112);
    c.fillStyle = '#a63a2c';
    c.font = 'bold 15px monospace';
    c.fillText('No.27', 9, 20);
    c.fillStyle = '#3d4450';
    for (let y = 33; y < 100; y += 10) c.fillRect(7, y, 22 + rnd() * 28, 2);
  });
  const lettering = texture(512, 96, (c) => {
    c.fillStyle = '#284a43';
    c.fillRect(0, 0, 512, 96);
    c.strokeStyle = '#e8d9ae';
    c.lineWidth = 4;
    c.strokeRect(9, 9, 494, 78);
    c.fillStyle = '#f1e4bd';
    c.font = 'bold 48px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('HOT  LUNCHES', 256, 50);
  });

  const pbr = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const steel = pbr(0xd4d8d8, 0.36, 0.65, { map: brushed });
  const dark = pbr(0x666c6e, 0.48, 0.6, { map: brushed });
  const wall = pbr(0x34383b, 0.92);
  const tile = pbr(0xfff0d2, 0.6, 0, { map: tiles, emissive: 0xffbd6b, emissiveMap: tiles, emissiveIntensity: 0.48 });
  const red = pbr(0xa33e30, 0.28, 0.15);
  const china = pbr(0xf2ecdf, 0.22, 0, { emissive: 0x2b2115 });
  const orange = pbr(0xd0741f, 0.3, 0, { emissive: 0x4a2104 });
  const green = pbr(0x77913a, 0.35, 0, { emissive: 0x1c2606 });
  const paper = pbr(0xffffff, 0.9, 0, { map: slip, side: THREE.DoubleSide, emissive: 0x2c281e });
  const sign = pbr(0xffffff, 0.35, 0.1, { map: lettering });
  const glow = pbr(0xffd28a, 0.5, 0, { emissive: 0xff9a32, emissiveIntensity: 2.2 });
  const black = pbr(0x222224, 0.45, 0.2);
  const copper = pbr(0xbd7a4c, 0.32, 0.7, { side: THREE.DoubleSide });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh =>
    add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const soft = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh =>
    add(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.3), mat, x, y, z);
  const rod = (a: [number, number, number], b: [number, number, number], r: number, mat: THREE.Material): void => {
    const start = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(start);
    const mesh = add(new THREE.CylinderGeometry(r, r, dir.length(), 10), mat);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  };
  const lathe = (profile: [number, number][], mat: THREE.Material, x: number, y: number, z: number, seg = 20): THREE.Mesh =>
    add(new THREE.LatheGeometry(profile.map(([px, py]) => new THREE.Vector2(px, py)), seg), mat, x, y, z);
  const panel = (w: number, h: number, x: number, y: number, z: number, turn: number): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    add(geo, tile, x, y, z).rotation.y = turn;
  };
  const pot = (x: number, y: number, z: number, r: number, h: number, mat: THREE.Material, soup: THREE.Material | null = null): void => {
    lathe([[0, 0], [r * 0.9, 0], [r, 0.025], [r, h], [r * 1.05, h + 0.01], [r * 0.93, h + 0.008], [r * 0.92, 0.035]], mat, x, y, z);
    for (const side of [-1, 1]) {
      const handle = new THREE.TorusGeometry(r * 0.32, 0.011, 5, 8, Math.PI).rotateX(Math.PI / 2).rotateY(side * Math.PI / 2);
      add(handle, black, x + side * r, y + h * 0.77, z);
    }
    if (soup) {
      add(new THREE.CircleGeometry(r * 0.93, 20).rotateX(-Math.PI / 2), soup, x, y + h * 0.83, z);
    } else {
      lathe([[r * 1.03, 0], [r * 0.95, 0.018], [r * 0.55, 0.045], [0, 0.055]], mat, x, y + h + 0.008, z);
      lathe([[0, 0], [0.018, 0], [0.035, 0.035], [0, 0.043]], black, x, y + h + 0.06, z, 10);
    }
  };
  const plates = (x: number, y: number, z: number, count: number): void => {
    for (let i = 0; i < count; i++) {
      lathe([[0, 0], [0.09, 0], [0.147, 0.018], [0.142, 0.025], [0.09, 0.011], [0, 0.011]], china, x + (rnd() - 0.5) * 0.009, y + i * 0.019, z, 16);
    }
  };

  box(5, 0.99, 0.2, wall, 0, 0.495, -0.1);
  box(5, 0.7, 0.2, wall, 0, 2.8, -0.1);
  box(5, 3.15, 0.07, wall, 0, 1.575, -1.465);
  box(5, 0.07, 1.23, wall, 0, 3.115, -0.815);
  box(4.86, 0.02, 1.23, dark, 0, 0.01, -0.815);
  panel(4.86, 3.08, 0, 1.54, -1.425, 0);
  for (const s of [-1, 1]) {
    box(0.6, 1.46, 0.2, wall, s * 2.2, 1.72, -0.1);
    box(0.07, 3.15, 1.23, wall, s * 2.465, 1.575, -0.815);
    panel(1.22, 3.08, s * 2.425, 1.54, -0.815, -s * Math.PI / 2);
    soft(0.09, 1.42, 0.07, steel, s * 1.9, 1.74, 0.035);
    box(0.018, 1.36, 0.012, black, s * 1.87, 1.74, 0.076);
    for (const y of [1.15, 1.6, 2.05, 2.36]) add(new THREE.IcosahedronGeometry(0.014), dark, s * 1.93, y, 0.074);
  }

  soft(4.06, 0.065, 0.7, steel, 0, 1.0175, -0.03);
  soft(4.08, 0.035, 0.035, steel, 0, 1.01, 0.302);
  soft(4.8, 0.2, 0.025, dark, 0, 0.13, 0.008);
  box(3.9, 0.035, 0.018, steel, 0, 0.78, 0.008);
  for (const x of [-1.75, -0.6, 0.6, 1.75]) {
    soft(0.055, 0.32, 0.035, dark, x, 0.83, 0.015);
    rod([x, 0.73, 0.03], [x, 0.98, 0.25], 0.018, steel);
  }
  for (let i = 0; i < 12; i++) add(new THREE.IcosahedronGeometry(0.014), steel, -2.25 + i * 0.409, 0.19, 0.025);

  soft(3.98, 0.28, 0.2, steel, 0, 2.56, 0.1);
  for (const x of [-1.96, -0.65, 0.65, 1.96]) soft(0.05, 0.3, 0.215, dark, x, 2.56, 0.1);
  for (let i = 0; i < 7; i++) {
    const slat = add(new THREE.CylinderGeometry(0.029, 0.029, 3.74, 10).rotateZ(Math.PI / 2), i % 3 === 2 ? dark : steel, 0, 2.394 - i * 0.047, 0.035);
    slat.scale.z = 0.5;
  }
  soft(3.76, 0.055, 0.055, dark, 0, 2.06, 0.04);
  for (const x of [-0.14, 0.14]) rod([x, 2.06, 0.05], [x, 2.06, 0.11], 0.012, black);
  rod([-0.16, 2.06, 0.11], [0.16, 2.06, 0.11], 0.016, black);
  soft(1.62, 0.33, 0.03, steel, 0, 2.91, 0.012);
  add(new THREE.PlaneGeometry(1.52, 0.285), sign, 0, 2.91, 0.029);

  rod([-1.86, 2.01, -0.09], [-0.42, 2.01, -0.09], 0.012, steel);
  for (const x of [-1.66, -1.4, -1.13, -0.88, -0.62]) {
    const tilt = (rnd() - 0.5) * 0.14;
    add(new THREE.PlaneGeometry(0.15, 0.25), paper, x, 1.877, -0.075).rotation.z = tilt;
    soft(0.04, 0.055, 0.035, black, x, 2.0, -0.08);
  }

  for (const x of [0.48, 1.05, 1.62]) {
    rod([x, 1.93, -0.27], [x, 3.08, -0.27], 0.012, black);
    lathe([[0.165, 0], [0.155, 0.04], [0.11, 0.11], [0.04, 0.15], [0.025, 0.2], [0, 0.2]], copper, x, 1.76, -0.27, 24);
    add(new THREE.TorusGeometry(0.163, 0.008, 5, 24).rotateX(Math.PI / 2), glow, x, 1.761, -0.27);
    add(new THREE.SphereGeometry(0.065, 12, 8), glow, x, 1.79, -0.27);
  }

  for (const [x, soup] of [[0.45, orange], [0.96, green]] as const) {
    soft(0.44, 0.018, 0.34, steel, x, 1.059, -0.05);
    for (const s of [-1, 1]) {
      soft(0.46, 0.11, 0.025, steel, x, 1.11, -0.05 + s * 0.17);
      soft(0.025, 0.11, 0.34, steel, x + s * 0.218, 1.11, -0.05);
    }
    box(0.41, 0.055, 0.315, soup, x, 1.095, -0.05);
    for (let i = 0; i < 9; i++) {
      add(new THREE.IcosahedronGeometry(0.014), soup === orange ? green : china, x + (rnd() - 0.5) * 0.34, 1.124, -0.05 + (rnd() - 0.5) * 0.25);
    }
    rod([x - 0.02, 1.12, -0.08], [x + 0.17, 1.34, 0], 0.011, dark);
  }
  pot(1.54, 1.05, -0.04, 0.16, 0.17, red, orange);
  plates(-1.55, 1.05, 0.02, 8);
  plates(-1.18, 1.05, -0.08, 5);

  box(4.6, 0.96, 0.36, dark, 0, 0.5, -0.96);
  soft(4.68, 0.065, 0.43, steel, 0, 1.01, -0.95);
  pot(-1.35, 1.043, -0.93, 0.19, 0.31, steel);
  pot(-0.72, 1.043, -0.94, 0.15, 0.22, copper);
  pot(1.15, 1.043, -0.94, 0.2, 0.28, steel, orange);
  for (const y of [1.52, 2.01]) {
    soft(4.5, 0.045, 0.32, steel, 0, y, -1.265);
    for (const x of [-2, -0.67, 0.67, 2]) rod([x, y - 0.22, -1.41], [x, y - 0.02, -1.15], 0.015, dark);
  }
  pot(-1.4, 1.543, -1.27, 0.14, 0.2, red);
  pot(-0.94, 1.543, -1.27, 0.12, 0.15, steel);
  plates(0.18, 1.543, -1.27, 7);
  plates(0.55, 1.543, -1.27, 5);
  pot(1.42, 1.543, -1.27, 0.15, 0.17, copper);
  pot(-1.12, 2.033, -1.27, 0.14, 0.18, copper);
  plates(-0.43, 2.033, -1.27, 6);
  pot(1.25, 2.033, -1.27, 0.14, 0.2, red);

  rod([0, 2.48, -1.37], [0.78, 2.48, -1.37], 0.012, black);
  for (const x of [0.13, 0.39, 0.65]) {
    rod([x, 2.48, -1.36], [x, 2.17, -1.36], 0.011, steel);
    add(new THREE.SphereGeometry(0.055, 10, 6), x === 0.39 ? copper : steel, x, 2.14, -1.36).scale.z = 0.35;
  }

  return group;
}
