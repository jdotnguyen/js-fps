import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { strParam } from '../../types.ts';
import { lathe } from '../../shapes.ts';
import { chips, finishes } from './shell.ts';
import { finish } from './structure.ts';

const V = THREE.Vector3;
const black = finish(0x252723, 0.15, 0.39);
const key = finish(0xb3a48a, 0, 0.51);
const leather = finish(0x4b4738, 0, 0.43);
const pilot = new THREE.MeshStandardMaterial({ color: 0x512b10, emissive: 0xff8d2a, emissiveIntensity: 0.66 });
pilot.userData.glow = true;

function readout(notice: string) {
  if (typeof document === 'undefined') return black;
  const screen = document.createElement('canvas');
  screen.width = 768;
  screen.height = 512;
  const c = screen.getContext('2d');
  if (!c) return black;
  const gradient = c.createRadialGradient(384, 256, 120, 384, 256, 390);
  gradient.addColorStop(0, '#143d38');
  gradient.addColorStop(1, '#021616');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 768, 512);
  c.strokeStyle = '#2f6058';
  c.beginPath();
  for (let i = 0; i <= 768; i += 32) {
    c.moveTo(i, 0); c.lineTo(i, 512);
    c.moveTo(0, i); c.lineTo(768, i);
  }
  c.stroke();
  c.strokeStyle = '#9ae3b6';
  c.lineWidth = 4;
  for (const v of [348, 447]) {
    c.beginPath();
    for (let i = 24; i < 744; i++) {
      const u = (i + v) % 170;
      const spike = (u > 72 && u < 98) ? Math.sin((u - 72) * 0.24) * 26 : 0;
      c.lineTo(i, v + spike + 3 * Math.sin(i * 0.24) + 4 * Math.sin(i * 0.062));
    }
    c.stroke();
  }
  c.font = 'bold 43px monospace';
  c.shadowColor = '#9ad2aa';
  c.shadowBlur = 4;
  for (const [i, line] of notice.split('|').entries()) {
    c.fillStyle = i === 0 ? '#ffd598' : '#b4eac8';
    c.fillText(line, 29, 64 + i * 66, 710);
  }
  c.fillStyle = '#00000038';
  for (let y = 0; y < 512; y += 4) c.fillRect(0, y, 768, 1);
  const map = new THREE.CanvasTexture(screen);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ color: 0x0a1412, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.91, roughness: 0.24 });
  mat.userData.keepUvs = true;
  return mat;
}

// This is the actual message display. The document hotspot occupies the CRT
// face. Keys and meters sit to its sides, outside the reading ray.
const recorder = piece('vault_recorder', (pb, m, p, rng) => {
  const { rod, box, bolt } = fittings(pb, m);
  const { office: { green, nickel, plate }, amber } = finishes(m);
  box(black, 3, 0.81, 0.76, 0, 0.405, 0.015);
  for (const x of [-1.247, -0.75, -0.25, 0.25, 0.75, 1.247]) {
    box(green, 0.486, 0.715, 0.061, x, 0.434, -0.385);
    box(nickel, 0.195, 0.068, 0.025, x, 0.649, -0.428);
    box(m.rubber, 0.177, 0.046, 0.013, x, 0.647, -0.437);
    box(nickel, 0.193, 0.012, 0.038, x, 0.677, -0.44);
    if (Math.abs(x) === 0.25 || Math.abs(x) > 1) {
      box(black, 0.361, 0.27, 0.012, x, 0.354, -0.421);
      for (let j = 0; j < 9; j++) {
        pb.add(new THREE.BoxGeometry(0.343, 0.019, 0.03), plate, at(x, 0.236 + 0.029 * j, -0.438, 0.57));
      }
    }
    for (const s of [-1, 1]) bolt(x + 0.19 * s, 0.724, -0.421);
  }
  pb.add(rounded(3.074, 0.061, 0.876, 0.016, 1), nickel, at(0, 0.814, -0.047));
  chips(pb, rng, m.steelScratched, -1.5, 0.832, -0.491, 3);
  box(green, 1.486, 0.492, 0.439, -0.274, 1.087, 0.153);
  pb.add(rounded(1.498, 0.527, 0.111, 0.032, 1), plate, at(-0.274, 1.091, -0.087, 0.13));
  pb.add(rounded(0.733, 0.489, 0.071, 0.032, 1), black, at(0, 1.09, -0.157, 0.13));
  pb.add(new THREE.PlaneGeometry(0.636, 0.409), readout(strParam(p, 'notice', 'B-47')), at(0, 1.09, -0.199, 0.13, Math.PI));
  for (const x of [-0.868, -0.618]) {
    box(black, 0.238, 0.171, 0.085, x, 1.206, -0.156);
    box(pilot, 0.212, 0.132, 0.029, x, 1.208, -0.198);
    for (let j = -4; j <= 4; j++) box(m.rubber, 0.004, 0.019, 0.008, x + 0.021 * j, 1.249 - j * j * 0.001, -0.215, -j * 0.117);
    box(m.rubber, 0.006, 0.088, 0.01, x + 0.009, 1.194, -0.219, x < -0.8 ? -0.33 : 0.16);
  }
  for (const y of [0.931, 1.041]) for (let i = 0; i < 5; i++) {
    const x = -0.92 + i * 0.099;
    rod(x, y, -0.12, x, y, -0.217, 0.034, black);
    rod(x, y, -0.218, x, y, -0.227, 0.025, i === 2 ? amber : nickel);
    box(m.black, 0.005, 0.026, 0.008, x, y, -0.228, i * 0.46);
  }
  box(plate, 1.46, 0.051, 0.319, -0.274, 0.864, -0.299);
  box(black, 0.675, 0.028, 0.219, 0, 0.897, -0.331);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 16; col++) {
    box(col > 13 ? amber : key, 0.034, 0.017, 0.034, (col - 7.5) * 0.039, 0.918, row * 0.04 - 0.413);
  }
  for (let i = 0; i < 5; i++) {
    const x = i * 0.099 - 0.92;
    rod(x, 0.89, -0.307, x, 0.93, -0.307, 0.032, i > 2 ? black : pilot);
    box(nickel, 0.048, 0.006, 0.023, x, 0.893, -0.389);
  }
  for (let j = 0; j < 3; j++) rod(0.416, 1.039 + j * 0.065, -0.124, 0.416, 1.039 + j * 0.065, -0.183, 0.021, j === 2 ? pilot : black);
  // A single shift's strip-chart envelopes beside the terminal. Splayed
  // return folds and an empty mug break the long edge of the counter.
  for (let i = 0; i < 6; i++) {
    const x = 1.095 + rng.range(-0.019, 0.019), z = 0.092 + rng.range(-0.035, 0.035);
    const y = 0.846 + 0.018 * i, angle = rng.range(-0.099, 0.099);
    const folder = i % 2 ? leather : green;
    pb.add(new THREE.BoxGeometry(0.392, 0.016, 0.279), key, at(x, y + 0.008, z, 0, angle));
    pb.add(new THREE.BoxGeometry(0.411, 0.003, 0.283), folder, at(x, y + 0.016, z, 0, angle));
    pb.add(new THREE.BoxGeometry(0.41, 0.017, 0.009), folder, at(x - 0.139 * Math.sin(angle), y + 0.008,
      z - 0.139 * Math.cos(angle), 0, angle));
  }
  pb.add(lathe([[0, 0], [0.044, 0], [0.05, 0.111], [0.044, 0.111], [0.038, 0.016], [0, 0.016]]),
    key, at(0.727, 0.845, -0.229));
  pb.add(new THREE.TorusGeometry(0.031, 0.006, 6, 18), key, at(0.676, 0.903, -0.229));
  pb.add(new THREE.TorusGeometry(0.051, 0.0028, 5, 24), green, at(0.727, 0.951, -0.229, Math.PI / 2));
  pb.solid(-1.5, 0, -0.48, 1.5, 1, 0.4, 'metal');
});

const operator = piece('vault_operator_seat', (pb, m) => {
  const { rod } = fittings(pb, m);
  const { nickel, green } = finishes(m).office;
  const pad = (w: number, h: number, d: number, z: number, y: number, a: number, mat: THREE.Material) =>
    pb.add(rounded(w, h, d, 0.049, 2), mat, at(0, y, z, a));
  pad(0.506, 0.105, 0.493, 0, 0.49, 0, leather);
  pad(0.512, 0.031, 0.498, 0, 0.457, 0, green);
  pad(0.486, 0.516, 0.079, 0.213, 0.804, 0.14, leather);
  pad(0.473, 0.51, 0.047, 0.243, 0.803, 0.14, green);
  rod(0, 0.069, 0, 0, 0.44, 0, 0.041, nickel);
  rod(0, 0.074, 0, 0, 0.27, 0, 0.057, black);
  for (const s of [-1, 1]) {
    const x = s * 0.257;
    pb.add(pipe([new V(s * 0.118, 0.45, -0.139), new V(x, 0.466, -0.138),
      new V(x, 0.65, -0.174), new V(x, 0.685, -0.115), new V(x, 0.677, 0.16),
      new V(0.197 * s, 0.69, 0.214)], 0.016), nickel);
    pb.add(rounded(0.056, 0.043, 0.278, 0.021, 1), leather, at(x, 0.698, -0.019));
    rod(s * 0.17, 0.454, 0.17, s * 0.17, 0.751, 0.232, 0.018, nickel);
    for (const y of [0.637, 0.976]) rod(s * 0.196, y, 0.213, s * 0.196, y, 0.282 + (y - 0.79) * 0.14, 0.013, nickel);
  }
  for (let j = 0; j < 5; j++) {
    const a = Math.PI * 2 * j / 5, x = 0.273 * Math.sin(a), z = 0.273 * Math.cos(a);
    rod(0, 0.117, 0, x, 0.076, z, 0.022, nickel);
    rod(x, 0.042, z, x, 0.084, z, 0.019, green);
    rod(x - 0.023, 0.038, z, x + 0.023, 0.038, z, 0.038, m.rubber);
  }
  pb.solid(-0.28, 0, -0.28, 0.28, 1.07, 0.28, 'rubber');
});

export const instruments = [recorder, operator];
