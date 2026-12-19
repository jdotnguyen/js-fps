import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import type { PieceBuilder } from './types.ts';
import { canvasTexture, lcg, std } from './upperIndustryShared.ts';

// Screen-printed route art. Each print looks down through a different layer
// of ocean. The three panels share the same sheet, including their margins.
function printSheet() {
  const ink = '#112e39';
  const paper = '#f2e4c1';
  const rand = lcg(718);
  return canvasTexture(1536, 640, c => {
    for (const [i, title, sky, water, disc] of [
      [0, 'SUNLIGHT', '#ed9155', '#298284', '#ffe1a0'],
      [1, 'TWILIGHT', '#678f99', '#265671', '#ffbf70'],
      [2, 'MIDNIGHT', '#305372', '#16354c', '#9edcce'],
    ] as const) {
      c.save();
      c.translate(i * 512, 0);
      c.fillStyle = paper;
      c.fillRect(0, 0, 512, 640);
      c.beginPath();
      c.rect(20, 20, 472, 510);
      c.clip();
      c.fillStyle = sky;
      c.fillRect(0, 0, 512, 530);
      c.fillStyle = disc;
      c.beginPath();
      c.arc(323 - 65 * i, 206 + 42 * i, 131, 0, 2 * Math.PI);
      c.fill();
      for (let k = 0; k < 15; k++) {
        const h = 248 + k * 22;
        c.fillStyle = k > 10 ? ink : water;
        c.globalAlpha = 0.35 + k * 0.045;
        c.beginPath();
        c.moveTo(0, 550);
        for (let x = 0; x <= 516; x += 4) c.lineTo(x, h + Math.sin(x / 79 + k * 0.6) * 24 + Math.cos(x / 39 - i) * 7);
        c.lineTo(516, 550);
        c.fill();
      }
      c.globalAlpha = 1;
      // Flying fish, a diving whale and a bloom of moon jellies.
      if (i === 2) {
        for (const [x, y, size] of [[380, 201, 0.53], [75, 318, 0.42], [212, 234, 1]] as const) {
          c.save();
          c.translate(x, y);
          c.rotate(-0.25);
          c.scale(size, size);
          c.fillStyle = ink;
          c.fill(new Path2D('M-94 4 C-87 -110 87 -110 94 4 Q65 18 45 4 Q21 20 0 4 Q-26 20 -42 4 Q-68 19 -94 4'));
          c.strokeStyle = disc;
          for (let j = -4; j <= 4; j++) {
            c.lineWidth = j % 2 ? 3 : 6;
            c.beginPath();
            c.moveTo(j * 19, 9);
            for (let h = 9; h < 224 - 6 * j * j; h += 3) c.lineTo(j * 19 + 11 * Math.sin(h / 17 + j * 0.2), h);
            c.stroke();
          }
          c.restore();
        }
      } else if (i === 1) {
        c.fillStyle = ink;
        c.fill(new Path2D('M39 176 Q77 157 127 200 Q155 153 208 148 Q187 195 142 211 C150 288 362 245 456 349 Q467 383 393 384 Q350 383 294 367 Q268 444 202 442 L256 351 Q147 334 121 221 Q64 224 39 176'));
        c.fillStyle = paper;
        c.fill(new Path2D('M315 361 Q403 386 448 364 Q421 399 315 361'));
      }
      for (let j = 0; j < (i ? 10 : 22); j++) {
        c.save();
        const x = rand() * 495;
        c.translate(x, (i ? 430 : 353) - 0.31 * x + rand() * 114);
        const size = i ? 0.16 : 0.38 + rand() * 0.69;
        c.scale(size, size);
        c.rotate(-0.39);
        c.fillStyle = j % 5 ? ink : paper;
        c.fill(new Path2D('M-57 -14 L-29 -2 Q12 -21 48 0 Q18 14 -29 3 L-55 14 L-50 0Z'));
        if (!i) c.fill(new Path2D('M21 -3 Q-18 -50 -45 -48 L-8 -5Z'));
        c.restore();
      }
      for (let j = 0; j < 3600; j++) {
        c.fillStyle = j % 2 ? '#ffe9be36' : '#18313a26';
        c.fillRect(rand() * 512, rand() * 530, 1 + rand() * 3, 1);
      }
      c.restore();
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.font = 'bold 44px Georgia, serif';
      c.fillText(title, i * 512 + 256, 581);
      c.font = 'bold 17px monospace';
      c.fillText('THALASSA   /   NORTH LINE     0' + (i + 1), i * 512 + 256, 613);
    }
  });
}

export function transitPrints(b: PieceBuilder, m: Materials, brass: THREE.Material, enamel: THREE.Material) {
  const map = printSheet();
  const print = std(0xffffff, 0.48, 0, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.16 });
  for (const [i, z] of [-10, -2, 6].entries()) {
    const plane = new THREE.PlaneGeometry(0.976, 1.22);
    const uv = plane.getAttribute('uv');
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / 3);
    b.add(rounded(0.092, 1.34, 1.096, 0.03, 1), enamel, at(-1.69, 1.74, z));
    b.add(rounded(0.03, 1.264, 1.02, 0.012, 1), brass, at(-1.639, 1.74, z));
    b.add(plane, print, at(-1.619, 1.74, z, 0, Math.PI / 2));
    for (const dy of [-0.63, 0.63]) for (const dz of [-0.51, 0.51]) {
      b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6), m.steelBrushed, at(-1.64, 1.74 + dy, z + dz, 0, 0, Math.PI / 2));
    }
  }
}
