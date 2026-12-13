import * as THREE from 'three';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { at, pipe } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';
import { V, brass, forge, graphic, green, iron, ivory, rim, stamp, zinc } from './foundry.ts';

function trace() {
  return graphic(512, 384, ctx => {
    ctx.fillStyle = '#0b2415';
    ctx.fillRect(0, 0, 512, 384);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#215731';
    for (let x = 30; x < 480; x += 30) ctx.strokeRect(x, 51, 30, 261);
    for (let y = 51; y < 312; y += 26) ctx.strokeRect(30, y, 450, 26);
    ctx.fillStyle = '#93ff8b';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('TRANSFER 04       FEED    | PORT B', 32, 34);
    ctx.fillText('SYS     60Hz        421 V      OK', 32, 357);
    ctx.strokeStyle = '#83f676';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 30; x <= 480; x++) {
      const k = x - 291;
      const y = 267 - 160 * Math.exp(-k * k / 1200) - 25 * Math.sin(x / 35) - 12 * Math.sin(x / 5) - 6 * Math.sin(2 * x);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#00000045';
    for (let y = 0; y < 384; y += 5) ctx.fillRect(0, y, 512, 2);
  }, 0.76);
}

export function dial(pb: PieceBuilder, frame: THREE.Matrix4, name: string, reading: number) {
  const { bar, plate } = forge(pb, frame);
  bar(rim, 0.097, 0, 0, 0, 0, 0, 0.035, 24);
  bar(zinc, 0.092, 0, 0, 0.035, 0, 0, 0.041, 24);
  const face = graphic(192, 192, c => {
    c.fillStyle = '#eadfbe';
    c.beginPath(); c.arc(96, 96, 94, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#271f1a';
    c.lineWidth = 3;
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * (0.78 + 1.44 * i / 24);
      const r = i % 4 ? 70 : 61;
      c.beginPath();
      c.moveTo(96 + r * Math.cos(a), 96 + r * Math.sin(a));
      c.lineTo(96 + 81 * Math.cos(a), 96 + 81 * Math.sin(a)); c.stroke();
    }
    c.fillStyle = '#221e18';
    c.textAlign = 'center'; c.font = 'bold 22px Arial';
    c.fillText(name, 96, 140);
    c.strokeStyle = '#b32918'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(96, 96); c.lineTo(96 + 72 * Math.sin(reading), 96 - 72 * Math.cos(reading)); c.stroke();
  }, 0.08);
  plate(face, 0.175, 0.175, 0, 0, 0.043);
}

// Tilting rack cabinet with inset phosphor glass, hardware switches, lower
// typewriter tray and a tucked tubular chair. Local +Z faces the operator.
export function terminal(pb: PieceBuilder, frame: THREE.Matrix4) {
  const { slab, bar, panel } = forge(pb, frame);
  for (const s of [-1, 1]) {
    panel(ivory, 0.22, 0.89, 0.74, s * 0.68, 0.445, 0);
    slab(iron, 0.235, 0.071, 0.752, s * 0.68, 0.04, 0);
    for (let i = 0; i < 6; i++) slab(rim, 0.13, 0.013, 0.02, s * 0.68, 0.19 + i * 0.04, 0.367);
  }
  slab(green, 1.46, 0.67, 0.18, 0, 0.48, -0.26);
  panel(ivory, 1.61, 0.108, 0.98, 0, 0.894, 0.09, 0.022);
  slab(zinc, 1.61, 0.036, 0.02, 0, 0.88, 0.585);
  panel(iron, 0.72, 0.032, 0.24, 0, 0.962, 0.394);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) {
    slab(c === 13 ? brass : rim, 0.041, 0.018, 0.043, (c - 6.5) * 0.049, 0.986, 0.315 + r * 0.051);
  }
  for (let i = 0; i < 4; i++) slab(ivory, 0.234, 0.003, 0.173, -0.558, 0.95 + i * 0.004, 0.407, 0, 0.06 * i);
  const front = frame.clone().multiply(at(0, 1.326, 0.014, 0, -0.21)).multiply(at(0, 0, 0, -0.167));
  const head = forge(pb, front);
  head.panel(ivory, 1.57, 0.763, 0.478, 0, 0, 0, 0.026);
  head.panel(iron, 0.787, 0.616, 0.072, -0.09, 0, 0.245, 0.033);
  head.panel(rim, 0.732, 0.557, 0.065, -0.09, 0, 0.27, 0.024);
  head.plate(trace(), 0.665, 0.493, -0.09, 0, 0.305);
  head.plate(stamp('TAG   /   04', 4), 0.22, 0.055, -0.594, -0.265, 0.241);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) head.slab(rim, 0.162, 0.011, 0.013, side * 0.64, 0.167 + i * 0.017, 0.241);
    for (const y of [-0.14, -0.025, 0.093]) {
      head.bar(rim, 0.034, side * 0.64, y, 0.23, side * 0.64, y, 0.289, 12);
      head.slab(zinc, 0.005, 0.026, 0.007, side * 0.64, y + 0.011, 0.29);
    }
  }
  head.slab(green, 0.18, 0.554, 0.023, 0.428, 0, 0.244);
  const pilot = fixtureMaterial(0xffb04e, 0.68);
  for (let n = 0; n < 5; n++) {
    head.slab(n === 3 ? pilot : rim, 0.034, 0.028, 0.014, 0.382, 0.183 - 0.091 * n, 0.26);
    head.bar(zinc, 0.011, 0.463, 0.183 - 0.091 * n, 0.253, 0.463, 0.21 - 0.091 * n, 0.303);
  }

  panel(iron, 0.41, 0.068, 0.4, 0.1, 0.49, 0.675, 0.03);
  panel(green, 0.42, 0.27, 0.047, 0.1, 0.805, 0.902, 0.02, 0.12);
  for (const x of [-0.092, 0.292]) {
    const path = [new V(x, 0.025, 0.43), new V(x, 0.382, 0.49), new V(x, 0.439, 0.53),
      new V(x, 0.439, 0.81), new V(x, 0.388, 0.871), new V(x, 0.022, 0.924)];
    pb.add(pipe(path, 0.016, 1, 8), zinc, frame);
    bar(zinc, 0.015, x, 0.41, 0.83, x, 0.911, 0.939);
  }
}
