import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { numParam, strParam, type PieceBuilder, type PieceParams } from './types.ts';
import { alloy, displayFinish, displayFrame, displayPrint, fitText, gasket, insert } from './wallDisplay.ts';

const red = displayFinish(0xbd3629);
const blue = displayFinish(0x225589);
const chalk = displayFinish(0xf2efe1, 0.57, 0.04);
const felt = displayFinish(0x505052, 0.98, 0);
const PI = Math.PI;

function handwriting(c: CanvasRenderingContext2D, w: number, h: number, lines: string[]) {
  const rng = new Rng('wiped porcelain');
  c.fillStyle = '#ebece3';
  c.fillRect(0, 0, w, h);
  c.lineCap = 'round';
  for (let n = 0; n < 47; n++) {
    const x = rng.range(-0.05, 0.95) * w, y = rng.range(0.08, 1) * h;
    c.lineWidth = rng.range(2, 15);
    c.strokeStyle = n % 4 ? 'rgba(40,77,103,.023)' : 'rgba(118,60,30,.025)';
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + 0.16 * w, y - rng.range(0, 88), x + 0.33 * w, y - 28);
    c.stroke();
  }
  for (let n = 0; n < 700; n++) {
    c.fillStyle = '#27487722';
    c.fillRect(rng.next() * w, rng.next() * h, 1.4, 1.4);
  }
  const pitch = Math.min(0.177, 0.695 / Math.max(1, lines.length - 1)) * h;
  const marker = '$px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
  for (const [i, line] of lines.entries()) {
    const warning = line.startsWith('!');
    const label = line.replace(/^!/, '');
    const x = w * (i ? 0.116 : 0.061);
    const y = i ? h * 0.235 + (i - 0.32) * pitch : h * 0.146;
    c.save();
    c.translate(x, y);
    c.rotate(rng.range(-0.012, 0.006));
    c.strokeStyle = c.fillStyle = warning ? '#a72c21' : i ? '#253746' : '#164574';
    fitText(c, label, w * (i ? 0.822 : 0.792), Math.round(i ? pitch * 0.54 : h * 0.089),
      (!i || warning ? 'bold ' : '') + marker);
    c.fillText(label, 0, 0);
    c.lineWidth = h * 0.004;
    c.beginPath();
    if (!i || warning) {
      const span = i ? Math.min(w * 0.835, (c.measureText?.(label)?.width || 0) + 10) : w * 0.86;
      c.moveTo(-2, 12); c.quadraticCurveTo(span * 0.47, 19, span, 9);
    }
    if (i) {
      const cy = -pitch * 0.17;
      if (warning) {
        c.moveTo(-w * 0.067, cy); c.lineTo(-w * 0.022, cy);
        c.lineTo(-w * 0.036, cy - 9); c.moveTo(-w * 0.022, cy); c.lineTo(-w * 0.036, cy + 9);
      } else {
        c.moveTo(-w * 0.054, cy); c.lineTo(-w * 0.027, cy - 1);
      }
    }
    c.stroke();
    c.restore();
  }
  c.fillStyle = '#6c7775';
  c.font = 'bold 13px monospace';
  c.fillText('T A G    /    DRY ERASE', 17, h - 14);
}

export function whiteboard(p: PieceParams, b: PieceBuilder) {
  const w = numParam(p, 'width', 1.8), h = numParam(p, 'height', 1.05), y = numParam(p, 'y', 1.55);
  const lines = strParam(p, 'lines', 'DIVE 214');
  const sheet = displayPrint('dry-erase:' + w + '/' + h + '/' + lines, Math.round(768 * w / h), 768,
    (c, width, height) => handwriting(c, width, height, lines.split('|')), 0.49);
  b.add(rounded(w + 0.06, h + 0.06, 0.03, 0.009, 1), gasket, at(0, y, -0.015));
  displayFrame(b, w, h, y, -0.032, 0.03);
  insert(b, w, h, y, -0.032, sheet);
  for (const [i, color] of [red, blue].entries()) {
    const x = -w / 2 + 0.048 + i * 0.061, cy = y + h / 2 - 0.049 - 0.016 * i;
    b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.007, 18), gasket, at(x, cy, -0.036, PI / 2));
    b.add(new THREE.CylinderGeometry(0.022, 0.019, 0.011, 18), color, at(x, cy, -0.044, PI / 2));
  }
  const base = y - h / 2 - 0.044;
  const tray = Math.min(w * 0.82, 1.03);
  b.add(rounded(tray, 0.012, 0.074, 0.005, 1), alloy, at(0, base, -0.051));
  b.add(slab(tray, 0.014, 0.005), alloy, at(0, base + 0.01, -0.086));
  for (const s of [-1, 1]) b.add(rounded(0.018, 0.033, 0.072, 0.006, 1), gasket, at(s * tray / 2, base + 0.006, -0.05));
  const caps = tray < 0.74 ? [red, blue] : [red, gasket, blue];
  const start = -0.5 * (caps.length * 0.166 + 0.17);
  for (const [i, cap] of caps.entries()) {
    const x = start + i * 0.166 + 0.062;
    const tube = (dx: number, length: number, r: number, m: THREE.Material) =>
      b.add(new THREE.CylinderGeometry(r, r, length, 12), m, at(x + dx, base + 0.019, -0.061, 0, 0, PI / 2));
    tube(0, 0.112, 0.0105, chalk);
    tube(-0.052, 0.009, 0.011, cap);
    tube(0.067, 0.033, 0.012, cap);
    tube(0.033, 0.006, 0.011, cap);
    b.add(slab(0.036, 0.003, 0.004), cap, at(x + 0.057, base + 0.032, -0.064));
  }
  const eraser = -start - 0.085;
  b.add(rounded(0.139, 0.014, 0.048, 0.005, 1), felt, at(eraser, base + 0.013, -0.058));
  b.add(rounded(0.144, 0.024, 0.05, 0.009), gasket, at(eraser, base + 0.031, -0.058));
  for (const side of [-1, 1]) b.add(slab(0.004, 0.003, 0.036), alloy, at(eraser + side * 0.052, base + 0.043, -0.058));
  b.solid(-w / 2, base - 0.016, -0.09, w / 2, y + h / 2, 0);
}
