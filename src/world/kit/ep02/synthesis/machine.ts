import * as THREE from 'three';
import type { Materials } from '../../../../render/materials.ts';
import { at, rounded } from '../../geom.ts';
import { fittings } from '../../researchBay.ts';
import { plate } from '../../shapes.ts';
import type { PieceBuilder } from '../../types.ts';
import { brass, finishes } from './workshop.ts';

// Fixed rear casting, compressor and flange work. The level's chem_synthesizer
// owns every moving part, readout, hit mesh, effect, and the close-up camera.
// The three small inspection glasses are for the jacket, not the puzzle volumes.
export function housing(pb: PieceBuilder, m: Materials) {
  const { box, rod } = fittings(pb, m);
  const { nickel, ivory } = finishes(m);
  const x = -0.699;
  pb.add(plate(1.464, 0.95, 0.205, 0.083, 0.021), ivory, at(-0.13, 1.448, 0.364));
  pb.add(plate(1.425, 0.93, 0.027, 0.07, 0.007), m.steel, at(-0.13, 1.45, 0.478));
  // The inner cover returns behind the transfer bridges, concealing the pipes'
  // entry into the casting while clearing the full travel of the calibration bar.
  pb.add(plate(1.035, 0.558, 0.123, 0.05, 0.01), ivory, at(0, 1.463, 0.213));
  pb.add(plate(1.113, 0.125, 0.16, 0.048, 0.01), ivory, at(0, 1.855, 0.086));
  for (const s of [-1, 1]) {
    const u = s * 0.535;
    pb.add(rounded(0.08, 0.626, 0.254, 0.034), ivory, at(u, 1.526, 0.133));
    pb.add(rounded(0.09, 0.275, 0.514, 0.036), ivory, at(s * 0.588, 1.076, 0.008));
    box(nickel, 0.083, 0.018, 0.465, s * 0.589, 0.963, 0.011);
    for (const y of [1.04, 1.14, 1.328, 1.714, 1.864]) {
      const z = y < 1.2 ? -0.257 : -0.005;
      const a = y < 1.2 ? s * 0.589 : u;
      rod(a, y, z + 0.015, a, y, z, 0.01, nickel);
      box(m.steelDark, 0.011, 0.002, 0.002, a, y, z - 0.001, s * 0.61);
    }
    // Rubber vibration isolators at the two ends of the rounded base skirt.
    for (const z of [-0.195, 0.17]) rod(s * 0.569, 0.92, z, s * 0.569, 0.954, z, 0.047, m.rubber);
    pb.add(rounded(0.314, 0.112, 0.046, 0.015, 1), ivory, at(s * 0.415, 0.998, -0.279));
    for (let i = 0; i < 7; i++) {
      box(m.steelDark, 0.009, 0.057, 0.005, s * (0.414 + 0.017 * i), 1, -0.302);
    }
  }
  pb.add(plate(0.276, 0.926, 0.447, 0.064, 0.019), ivory, at(x, 1.442, 0.034));
  pb.add(plate(0.259, 0.414, 0.087, 0.035, 0.012), ivory, at(x, 1.442, -0.216));
  pb.add(plate(0.269, 0.21, 0.158, 0.031, 0.011), ivory, at(x, 1.092, -0.224));
  for (const y of [1.13, 1.758]) {
    for (let j = 0; j < 5; j++) box(m.rubber, 0.005, 0.012, 0.224, x - 0.157, y + j * 0.023, 0.022);
  }
  for (const y of [1.316, 1.44, 1.564]) {
    box(nickel, 0.181, 0.09, 0.017, x + 0.019, y, -0.265);
    box(m.rubber, 0.163, 0.07, 0.014, x + 0.019, y, -0.276);
    rod(x - 0.098, y, -0.258, x - 0.098, y, -0.287, 0.017, nickel);
    rod(x - 0.098, y, -0.287, x - 0.098, y, -0.292, 0.011, brass);
  }
  for (const off of [-0.078, 0, 0.078]) {
    rod(x + off, 1.079, -0.301, x + off, 1.079, -0.317, 0.027, nickel);
    rod(x + off, 1.079, -0.317, x + off, 1.079, -0.345, 0.021, m.rubber);
    box(nickel, 0.003, 0.016, 0.004, x + off, 1.088, -0.346, off * 4);
    rod(x + off, 1.146, -0.3, x + off, 1.146, -0.309, 0.009, brass);
  }
  box(m.rubber, 0.233, 0.06, 0.382, x, 0.95, -0.009);
  pb.solidC(x, 1.42, 0, 0.31, 1, 0.6, 'metal');

  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 896;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#191e1e';
  ctx.font = 'bold italic 95px Arial';
  ctx.fillText('TAG', 256, 126);
  ctx.strokeStyle = '#191e1e';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(256, 92, 152, 74, -0.16, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.font = 'bold 125px Arial';
  ctx.fillText('BS-03', 256, 305);
  ctx.font = 'bold 40px monospace';
  ctx.fillText('BIO-SYNTHESIZER', 256, 372);
  for (const [i, value] of ['18.92 °C', '0587 Pa', '0124 Hz'].entries()) {
    ctx.fillStyle = '#0e0a07';
    ctx.fillRect(0, 416 + i * 160, 512, 160);
    ctx.fillStyle = '#ffb23d';
    ctx.font = 'bold 94px monospace';
    ctx.fillText(value, 256, 530 + i * 160);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, roughness: 0.45 });
  const display = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffd9b5, emissiveIntensity: 0.68 });
  const stamp = (row: number, h: number, w: number, height: number, u: number, y: number, z: number) => {
    const plane = new THREE.PlaneGeometry(w, height);
    const uv = plane.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + h * (1 - uv.getY(i))) / canvas.height);
    pb.add(plane, row === 0 ? label : display, at(u, y, z, 0, Math.PI));
  };
  stamp(0, 400, 0.218, 0.171, x, 1.767, -0.195);
  for (let i = 0; i < 3; i++) stamp(418 + i * 160, 156, 0.157, 0.059, x + 0.019, 1.564 - 0.124 * i, -0.287);
}
