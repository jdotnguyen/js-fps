import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { bronze, enamel, half, ivory, olive, print } from './fittings.ts';

// R16 service records above the tool drawers, on the north wall.
export const stores = piece('rail_stores', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  pb.add(rounded(2.302, 0.068, 0.812, 0.015, 1), m.steelScratched, at(0, 0.747, 0));
  pb.solidC(0, 0.39, 0, 2.302, 0.78, 0.812, 'metal');
  const spine = [olive, m.rubber, enamel(0x4b6274), enamel(0x964935)];
  for (const x of [-0.72, 0.72]) {
    box(m.steelDark, 0.796, 0.69, 0.66, x, 0.365, 0);
    for (let i = 0; i < 5; i++) {
      const y = 0.13 + i * 0.132;
      box(olive, 0.779, 0.125, 0.059, x, y, -0.352);
      box(m.steelBrushed, 0.45, 0.026, 0.045, x, y + 0.015, -0.399);
      box(ivory, 0.088, 0.043, 0.009, x + 0.306, y, -0.386);
    }
  }
  for (const y of [1.12, 1.57, 2.02]) {
    box(m.steelDark, 0.88, 0.035, 0.39, 0.65, y, 0.215);
    for (const x of [0.27, 1.03]) rod(x, y - 0.219, 0.416, x, y, 0.057, 0.014);
  }
  for (let i = 0; i < 7; i++) {
    const x = 0.306 + i * 0.08;
    box(spine[i % 4]!, 0.075, 0.304, 0.208, x, 1.291, 0.201);
    box(ivory, 0.055, 0.11, 0.007, x, 1.34, 0.092);
    rod(x, 1.199, 0.098, x, 1.199, 0.086, 0.014);
  }
  for (const x of [0.398, 0.592, 0.842]) {
    rod(x, 1.59, 0.237, x, 1.812, 0.237, 0.081, bronze);
    for (const y of [1.59, 1.813]) rod(x, y, 0.237, x, y + 0.019, 0.237, 0.095, m.steelDark);
  }
  const diagram = print(0.6, 0.78, (g, w, h) => {
    g.fillStyle = '#cab78e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#413b2d';
    g.lineWidth = 3;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.font = 'bold 29px Arial';
    g.fillText('R16-S     /     SIGNALS', 38, 65);
    for (let i = 0; i < 5; i++) {
      g.strokeRect(74 + i * 66, 105, 29, 326);
      for (let j = 0; j < 4; j++) g.strokeRect(50 + i * 66, 135 + j * 82, 58, 38);
    }
    g.strokeRect(35, 475, 364, 61);
    g.font = '19px monospace';
    g.fillText('B  /  TRACTION     REV 04', 60, 511);
  });
  pb.add(rounded(0.665, 0.846, 0.053, 0.015, 1), m.steelDark, at(-0.457, 1.576, 0.42));
  pb.add(new THREE.PlaneGeometry(0.6, 0.78), diagram, at(-0.457, 1.576, 0.387, 0, Math.PI));
  const stool = -0.46;
  pb.add(new THREE.TorusGeometry(0.16, 0.014, 5, 22), m.steelBrushed, at(stool, 0.215, -0.57, half));
  rod(stool, 0.52, -0.57, stool, 0.62, -0.57, 0.183, m.woodPanel);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    rod(stool + s * 0.128, 0, -0.57 + t * 0.128, stool + s * 0.1, 0.53, -0.57 + t * 0.1, 0.016);
  }
  pb.solid(stool - 0.18, 0, -0.75, stool + 0.18, 0.62, -0.39, 'metal');
});
