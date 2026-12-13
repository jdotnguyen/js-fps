import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam } from '../../types.ts';

const oxide = new THREE.MeshStandardMaterial({ color: 0x9a4123, metalness: 0.29, roughness: 0.42 });
const ochre = new THREE.MeshStandardMaterial({ color: 0xd18b1a, metalness: 0.29, roughness: 0.38 });

// Bracketed pipe banks follow the ceiling beams. Leave a traverse clear at the bridge.
const services = piece('arrival_services', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const dock = boolParam(p, 'dock', false);
  const h = dock ? 4.5 : 3.6;
  const half = dock ? 9.75 : 3.75;
  for (const side of [-1, 1]) {
    const z = side * (dock ? 2.56 : 1.17);
    const y = h - 0.36;
    for (const [offset, r, mat] of [[-0.26, 0.046, oxide], [-0.11, 0.058, oxide],
      [0.15, 0.125, m.steelBrushed], [0.4, 0.067, m.steel]] as const) {
      const u = z + offset;
      const end = !dock && side === 1 ? 3.01 : half;
      rod(-half, y, u, end, y, u, r, mat);
      if (end < half) rod(end, y, u, end, h, u, r, mat);
      for (let x = 1 - Math.floor(half / 2) * 2; x < half; x += 2) {
        rod(x - 0.042, y, u, x + 0.042, y, u, r + 0.017, m.steelDark);
      }
    }
    for (let x = 2 - Math.floor(half / 4) * 4; x < half; x += 4) {
      box(m.steelDark, 0.078, 0.045, 1.04, x, y - 0.164, z + 0.08);
      for (const dz of [-0.39, 0.55]) {
        rod(x, y - 0.215, z + dz, x, h, z + dz, 0.016, m.steelBrushed);
      }
    }
  }
});

// The shared crane carries the hook, drums and load stencil. Add riveted web
// stiffeners, inspection covers and the trolley bonnet around the existing motor.
const bridge = piece('arrival_bridge', (pb, m, _p, rng) => {
  const { box, bolt, rod } = fittings(pb, m);
  for (const x of [0.15, 1.15]) {
    box(ochre, 0.068, 0.61, 0.71, x, 3.92, 0);
    box(m.steelDark, 0.16, 0.16, 0.39, x, 4.08, 0);
  }
  const stamped = ochre.clone();
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 128;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#c88d26';
    c.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 2600; i++) {
      const x = rng.range(0, canvas.width);
      const ed = rng.pick([0, 1]);
      const y = (ed ? 128 : 0) + (ed ? -1 : 1) * 40 * rng.next() ** 3;
      c.fillStyle = rng.pick(['#8d421d55', '#633c2580', '#ffd8718f']);
      c.fillRect(x, y, rng.range(1, 13), rng.range(1, 4));
    }
    c.fillStyle = c.strokeStyle = '#271f18';
    c.textAlign = 'center';
    c.font = '900 61px Arial';
    c.fillText('TAG', 732, 86);
    c.lineWidth = 6;
    for (const a of [0, Math.PI]) {
      c.beginPath(); c.ellipse(732, 64, 103, 48, -0.22, a - 0.11, a + 1.95); c.stroke();
    }
    c.font = 'bold 32px monospace';
    c.fillText('SWL  5 t', 1628, 76);
    stamped.color.setHex(0xffffff);
    stamped.map = new THREE.CanvasTexture(canvas);
    stamped.map.colorSpace = THREE.SRGBColorSpace;
  }
  for (const s of [-1, 1]) {
    pb.add(new THREE.PlaneGeometry(10.256, 0.398), stamped, at(0, 4.02, s * 0.084, 0, s < 0 ? Math.PI : 0));
    box(ochre, 10.28, 0.037, 0.26, 0, 4.02 + s * 0.211, 0);
    rod(-5.04, 4.373, s * 0.105, 5.04, 4.373, s * 0.105, 0.014, ochre);
    for (let x = -5; x <= 5; x += 2) {
      box(ochre, 0.036, 0.41, 0.078, x, 4.02, s * 0.103);
      box(ochre, 0.019, 0.15, 0.019, x, 4.3, s * 0.105);
      for (const y of [3.86, 4.02, 4.18]) bolt(x, y, s * 0.146);
    }
    pb.add(rounded(1.14, 0.52, 0.075, 0.023, 2), ochre, at(0.65, 3.94, s * 0.378));
    for (const x of [0.15, 1.15]) for (const y of [3.74, 4.14]) bolt(x, y, s * 0.42);
    for (let i = 0; i < 6; i++) box(m.steelDark, 0.188, 0.016, 0.012, 0.3, 3.81 + i * 0.036, s * 0.417);
    rod(0.65, 3.14, s * 0.06, 0.65, 3.14, s * 0.105, 0.097, m.steelDark);
    rod(0.65, 3.14, s * 0.11, 0.65, 3.14, s * 0.125, 0.064, ochre);
  }
});

export const overhead = [services, bridge];
