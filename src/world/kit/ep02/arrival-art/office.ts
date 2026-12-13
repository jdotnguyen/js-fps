import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam, numParam, type PieceBuilder } from '../../types.ts';
import { batchFittings } from './batch.ts';

function print(pb: PieceBuilder, w: number, h: number, y: number, z: number,
  draw: (c: CanvasRenderingContext2D, width: number, height: number) => void) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * 512);
  canvas.height = Math.round(h * 512);
  const c = canvas.getContext('2d');
  if (!c) return;
  draw(c, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // Pigmented enamel under a matte varnish. Limit reflected light on the
  // lettering so it remains legible opposite the low double fixture.
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.97, color: 0xb0a99c, emissiveMap: map, emissive: 0x635749 });
  pb.add(new THREE.PlaneGeometry(w, h), mat, at(0, y, z, 0, Math.PI));
}

const green = new THREE.MeshStandardMaterial({ color: 0x395045, roughness: 0.41, metalness: 0.23 });
const brass = new THREE.MeshStandardMaterial({ color: 0xb88e52, roughness: 0.31, metalness: 0.55 });

// Rolled lips and fasteners catch the grazing light even from around the corner.
const header = piece('arrival_header', (pb, m, p, rng) => {
  const desk = boolParam(p, 'security', false);
  const w = desk ? 3.54 : 4.96;
  const h = desk ? 0.53 : 0.82;
  const y = desk ? 2.749 : 3.08;
  const { box, bolt } = fittings(pb, m);
  pb.add(rounded(w, h, 0.164, 0.03, 2), green, at(0, y, -0.082));
  for (const side of [-1, 1]) {
    box(brass, w - 0.035, 0.011, 0.023, 0, y + side * (h / 2 - 0.022), -0.16);
    for (const x of [-w / 2 + 0.052, 0, w / 2 - 0.052]) bolt(x, y + side * (h / 2 - 0.05), -0.17);
  }
  print(pb, w - 0.09, h - 0.065, y, -0.169, (c, width, height) => {
    c.fillStyle = '#223f36';
    c.fillRect(0, 0, width, height);
    for (let i = 0; i < 950; i++) {
      const size = rng.range(1, 9);
      c.fillStyle = rng.pick(['#46331565', '#efe0cd42', '#e5ad5048']);
      c.fillRect(rng.range(0, width), rng.pick([0, height - size]), size * 1.2, size);
    }
    c.fillStyle = c.strokeStyle = '#ffebc8';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = '900 ' + height * 0.36 + 'px Arial';
    c.fillText('TAG', width * 0.106, height * 0.52);
    c.lineWidth = height * 0.029;
    for (const a of [0, Math.PI]) {
      c.beginPath();
      c.ellipse(width * 0.106, height * 0.5, width * 0.069, height * 0.29, -0.22, a - 0.11, a + 1.95);
      c.stroke();
    }
    c.fillRect(width * 0.21, height * 0.16, 4, height * 0.68);
    c.font = 'bold ' + height * 0.586 + 'px Arial';
    const label = boolParam(p, 'terminal', false) ? 'DOCK CONTROL' : 'B E R T H   W-1';
    c.fillText(desk ? 'SECURITY CHECKPOINT' : label, width * 0.604, height * 0.53, width * 0.714);
  });
  if (desk) {
    // The fascia and the two fluted racks frame a recessed monitor bay.
    // A clipboard sits at the end of the bank where the officer can reach it.
    for (const side of [-1, 1]) {
      const x = side * 1.655;
      box(green, 0.191, 2.46, 0.163, x, 1.23, -0.084);
      for (const dx of [-0.066, 0.066]) {
        box(brass, 0.014, 2.415, 0.022, x + dx, 1.24, -0.165);
      }
      for (const y of [0.132, 0.9, 1.595, 2.392]) {
        box(m.steelDark, 0.196, 0.034, 0.174, x, y, -0.087);
        bolt(x, y, -0.175);
      }
    }
    box(green, 3.134, 0.082, 0.286, 0, 2.42, -0.157);
    box(brass, 3.136, 0.015, 0.022, 0, 2.452, -0.307);
    box(m.steelDark, 0.241, 0.346, 0.025, -1.629, 1.83, -0.191);
    box(m.paintBone, 0.205, 0.298, 0.007, -1.629, 1.829, -0.209);
    box(brass, 0.101, 0.041, 0.016, -1.629, 1.972, -0.222);
    for (let i = 0; i < 10; i++) box(m.steelDark, rng.range(0.083, 0.163), 0.004, 0.004, -1.629, 1.92 - i * 0.023, -0.215);
    batchFittings(pb, 'arrival_header');
  }
});

// A section drawing on cream paper behind the harbourmaster's terminal.
const plan = piece('arrival_section', (pb, m, _p, rng) => {
  const { box, bolt } = fittings(pb, m);
  box(m.steelDark, 1.33, 0.76, 0.036, 0, 2.18, -0.018);
  print(pb, 1.27, 0.7, 2.18, -0.042, (c, w, h) => {
    c.fillStyle = '#dbc598';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#765c4666';
    for (let i = 0; i < w; i += 26) {
      c.beginPath();
      c.moveTo(i, 0); c.lineTo(i, h);
      c.moveTo(0, i); c.lineTo(w, i);
      c.stroke();
    }
    c.fillStyle = c.strokeStyle = '#49392e';
    c.font = 'bold 21px monospace';
    c.fillText('PS-3   /   INBOARD PROFILE', 18, 32);
    c.font = '16px monospace';
    c.fillText('TAG   •   MARINE OPERATIONS                         W-1   REV 03', 18, h - 20, w - 36);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(76, 138);
    c.bezierCurveTo(154, 55, 356, 80, 468, 95);
    c.quadraticCurveTo(572, 101, 574, 198);
    c.lineTo(540, 246); c.lineTo(166, 246); c.lineTo(76, 197);
    c.closePath(); c.stroke();
    c.strokeRect(310, 60, 110, 28);
    c.strokeRect(30, 155, 90, 54);
    c.strokeRect(130, 203, 435, 8);
    c.strokeRect(538, 132, 30, 46);
    for (let i = 0; i < 4; i++) {
      const x = 179 + 91 * i;
      c.strokeRect(x - 41, 103, 83, 100);
      c.beginPath(); c.arc(x, 141, 19, 0, 2 * Math.PI); c.stroke();
    }
    c.lineWidth = 1;
    for (let i = 0; i < 11; i++) {
      const x = 34 + i * 54;
      c.strokeRect(x, 265, 54, 16);
      c.fillText(String(i + 1), x + 18, 279);
    }
  });
  for (const s of [-1, 1]) {
    const x = s * 1.17;
    box(green, 0.87, 0.68, 0.06, x, 2.18, -0.03);
    for (const t of [-1, 1]) {
      box(m.steelBrushed, 0.89, 0.038, 0.29, x, 2.18 + t * 0.32, -0.147);
      bolt(x + t * 0.403, 2.18 - 0.32, -0.294);
    }
    for (let i = 0; i < 8; i++) {
      const bx = x - 0.35 + i * 0.1;
      const height = rng.range(0.41, 0.58);
      const z = rng.range(-0.29, -0.246);
      box(rng.pick([green, brass, m.steelDark]), 0.093, height, 0.17, bx, 1.88 + height / 2, z + 0.085);
      box(m.paintBone, 0.065, 0.15, 0.006, bx, 1.77 + height, z);
      bolt(bx, 1.954, z);
    }
  }
});

const journal = piece('arrival_journal', (pb, m) => {
  pb.add(rounded(0.218, 0.016, 0.292, 0.005, 1), m.paintBone, at(0, 0.448, 0));
  pb.add(new THREE.BoxGeometry(0.224, 0.005, 0.298), green, at(0, 0.458, 0));
  for (const [r, y] of [[0.066, 0.45], [0.062, 0.47]] as const) {
    pb.add(new THREE.CylinderGeometry(r, r, 0.019, 20), m.steelBrushed, at(0.31, y, 0.035));
  }
  pb.add(new THREE.CylinderGeometry(0.055, 0.055, 0.003, 20), m.steelDark, at(0.31, 0.48, 0.035));
  pb.add(new THREE.TorusGeometry(0.075, 0.005, 6, 28), brass, at(0, 0.465, 0.026, Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    pb.add(new THREE.BoxGeometry(0.155 - i * 0.013, 0.003, 0.005), m.paintBone, at(0, 0.462, -0.122 + i * 0.009));
  }
  batchFittings(pb, 'arrival_journal');
});

// Dispatch stock faces the walking lane. Cases have rolled corners, a
// raised lid, twin draw latches and a recessed folding carry handle.
const dispatch = piece('arrival_dispatch', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const width = numParam(p, 'width', 2);
  const count = Math.floor(width / 0.61);
  const bay = (width - 0.135) / count;
  const red = new THREE.MeshStandardMaterial({ color: 0x933722, metalness: 0.23, roughness: 0.49 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const x = (width / 2 - 0.026) * s;
    box(m.steelDark, 0.046, 2.1, 0.052, x, 1.05, 0.245 * t);
    if (t < 0) for (let i = 0; i < 22; i++) box(m.rubber, 0.014, 0.043, 0.007, x, 0.065 + i * 0.093, -0.274);
  }
  for (let row = 0; row < 4; row++) {
    const y = 0.095 + row * 0.553;
    box(m.steelDark, width, 0.049, 0.548, 0, y, 0);
    box(m.steelBrushed, width - 0.115, 0.018, 0.012, 0, y + 0.015, -0.276);
    for (let k = 0; k < count; k++) {
      if (row === 3 && k === 1) continue;
      const x = (k - (count - 1) / 2) * bay;
      const h = row === 3 ? 0.25 : rng.range(0.298, 0.419);
      const z = rng.range(-0.014, 0.021);
      const paint = row === 1 && k === 0 ? red : rng.pick([green, m.steelDark, m.steelScratched]);
      pb.add(rounded(bay - 0.05, h, 0.43, 0.032, 1), paint, at(x, y + 0.025 + h / 2, z));
      pb.add(rounded(bay - 0.041, 0.074, 0.448, 0.019, 1), paint, at(x, y + h, z));
      box(m.rubber, bay - 0.065, 0.014, 0.439, x, y + h - 0.045, z);
      for (const side of [-1, 1]) {
        const cx = x + side * (bay * 0.5 - 0.11);
        box(m.steelBrushed, 0.052, 0.09, 0.013, cx, y + h - 0.047, z - 0.229);
        box(m.steelDark, 0.031, 0.058, 0.015, cx, y + h - 0.049, z - 0.237);
        rod(cx - 0.024, y + h - 0.065, z - 0.247, cx + 0.024, y + h - 0.065, z - 0.247, 0.006, brass);
        box(m.steelBrushed, 0.034, h - 0.07, 0.035, x + side * (bay / 2 - 0.046), y + h / 2, z - 0.2);
      }
      box(m.steelBrushed, 0.192, 0.076, 0.012, x, y + h * 0.515, z - 0.221);
      box(m.rubber, 0.166, 0.056, 0.013, x, y + h * 0.515, z - 0.227);
      rod(x - 0.067, y + h * 0.515, z - 0.241, x + 0.067, y + h * 0.515, z - 0.241, 0.012, m.steelBrushed);
      box(m.paintBone, 0.086, 0.04, 0.006, x - 0.146, y + 0.078, z - 0.217);
    }
  }
  pb.solid(-width / 2, 0, -0.275, width / 2, 2.1, 0.275, 'metal');
  batchFittings(pb, 'arrival_dispatch');
});

export const office = [header, plan, journal, dispatch];
