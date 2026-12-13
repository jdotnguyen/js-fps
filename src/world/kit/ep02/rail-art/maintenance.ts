import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { benchTools } from './benchTools.ts';
import { bronze, half, ivory, jewel, olive, print } from './fittings.ts';
import { label, paint } from './castings.ts';

const relays = piece('rail_switchgear', (pb, m) => {
  const { box, bolt, rod } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0x92a48d);
  box(m.steelDark, 3.09, 2.41, 0.52, 0, 1.205, 0.047);
  box(skin, 3.1, 0.311, 0.63, 0, 2.265, 0.01);
  const legend = print(2.65, 0.228, (g, w, h) => {
    g.fillStyle = '#414e3c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff1cb';
    g.font = 'bold 97px Arial';
    g.fillText('TAG     R16', 46, 116);
    g.fillRect(697, 21, 5, h - 42);
    g.font = 'bold 68px Arial';
    g.fillText('SOUTH TRACK', 741, 72);
    g.fillText('MAINTENANCE', 741, 146);
    for (let j = 0; j < 6; j++) {
      g.fillStyle = '#191916';
      g.fillRect(1550, 16 + j * 24, 353, 13);
      g.fillStyle = '#928c73';
      g.fillRect(1550, 16 + j * 24, 353, 3);
    }
  });
  pb.add(new THREE.PlaneGeometry(2.65, 0.228), legend, at(0, 2.27, -0.311, 0, Math.PI));
  for (let i = 0; i < 5; i++) {
    const x = 1.22 - i * 0.61;
    for (const y of [0.517, 1.525]) {
      pb.add(rounded(0.6, y < 1 ? 0.865 : 1.109, 0.089, 0.012, 1), skin, at(x, y, -0.243));
      for (const s of [-1, 1]) for (const k of [-1, 1]) bolt(x + 0.25 * s, y + k * (y < 1 ? 0.39 : 0.492), -0.296);
      for (const dy of [-0.25, 0.25]) box(m.steelDark, 0.024, 0.119, 0.032, x + 0.29, y + dy, -0.29);
    }
    for (let n = 0; n < 6; n++) {
      box(m.black, 0.29, 0.028, 0.014, x, 0.211 + 0.049 * n, -0.292);
      box(olive, 0.305, 0.017, 0.038, x, 0.222 + 0.049 * n, -0.301);
    }
    const title = ['TRACK SUPPLY', 'SIGNAL AUX', 'TRANSFER', 'CONTACTOR', 'FAN  03'][i]!;
    pb.add(rounded(0.244, 0.23, 0.061, 0.021, 1), ivory, at(x, 1.256, -0.319));
    rod(x, 1.256, -0.345, x, 1.256, -0.376, 0.086, m.steel);
    rod(x, 1.256, -0.376, x, 1.256, -0.389, 0.068, m.rubber);
    for (const s of [-1, 1]) for (const t of [-1, 1]) bolt(x + s * 0.094, 1.256 + t * 0.088, -0.354);
    const a = i % 2 ? -0.86 : 0.72;
    pb.add(rounded(0.196, 0.053, 0.072, 0.016, 1), m.black, at(x, 1.256, -0.417, 0, 0, a));
    box(ivory, 0.058, 0.007, 0.006, x + 0.057 * Math.cos(a), 1.256 + 0.057 * Math.sin(a), -0.455, a);
    label(pb, title, 0.254, 0.066, x, 1.062, -0.295, '#cbb791', '#281e18');
    if (i < 3) {
      rod(x, 1.755, -0.275, x, 1.755, -0.363, 0.202, m.steelDark);
      rod(x, 1.755, -0.363, x, 1.755, -0.372, 0.173, ivory);
      const dial = print(0.329, 0.329, (g, w, h) => {
        g.fillStyle = '#e2cfad';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#35291d';
        g.textAlign = 'center';
        g.font = 'bold 18px Arial';
        for (let j = -2; j <= 2; j++) {
          const theta = 0.59 * j;
          g.fillText(String((j + 2) * (i === 2 ? 10 : 50)), w / 2 + 73 * Math.sin(theta), h / 2 - 73 * Math.cos(theta) + 4);
        }
        g.font = 'bold 34px Arial';
        g.fillText(i === 2 ? 'A' : 'V', w / 2, h / 2 + 9);
        g.font = '14px Arial';
        g.fillText('TAG  10-' + (i + 3), w / 2, 190);
      });
      pb.add(new THREE.CircleGeometry(0.1645, 32), dial, at(x, 1.755, -0.373, 0, Math.PI));
      pb.add(new THREE.TorusGeometry(0.181, 0.014, 6, 24), bronze, at(x, 1.755, -0.375));
      for (let k = -12; k <= 12; k++) {
        const a = k * 0.136;
        box(m.black, 0.006, k % 3 ? 0.012 : 0.034, 0.005, x + 0.14 * Math.sin(a), 1.755 + 0.14 * Math.cos(a), -0.376, -a);
      }
      rod(x, 1.703, -0.382, x + (i - 1) * 0.074, 1.87, -0.382, 0.007, m.black);
      bolt(x, 1.703, -0.385);
    } else {
      for (const s of [-1, 1]) {
        rod(x + s * 0.11, 1.76, -0.29, x + s * 0.11, 1.76, -0.361, 0.076);
        pb.add(new THREE.SphereGeometry(0.041, 12, 8), jewel(s < 0 ? 0xa43318 : 0x4b954e), at(x + s * 0.11, 1.76, -0.36));
      }
      label(pb, i === 3 ? 'OVERLOAD TRIP' : 'VENTILATION', 0.332, 0.083, x, 1.562, -0.303, '#baab86', '#35291c');
    }
  }
  pb.add(new THREE.TorusGeometry(0.051, 0.005, 4, 14), bronze, at(1.442, 1.551, -0.325, 0, -0.48));
  const tag = print(0.166, 0.289, (g, w, h) => {
    g.fillStyle = '#c8ae80';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#4b392a';
    g.font = 'bold 16px Arial';
    g.fillText('INSPECTION', 9, 44);
    g.font = 'italic 20px Georgia';
    g.fillText('C 188-A', 12, 78);
    g.fillText('20 / 07', 12, 104);
    g.font = '14px Arial';
    ['INSPECT','TEST','SERVICE'].forEach((t, i) => g.fillText('[x]   ' + t, 11, 134 + 22 * i));
  });
  pb.add(new THREE.PlaneGeometry(0.166, 0.289), tag, at(1.442, 1.383, -0.353, 0, Math.PI, -0.145));
  for (const x of [-1.33, -1.11, 0.96, 1.08, 1.21]) {
    rod(x, 2.401, 0, x, 3.229, 0, 0.041, m.steel);
    for (const y of [2.42, 2.94]) rod(x, y, 0, x, y + 0.08, 0, 0.059, m.steelBrushed);
  }
  pb.solid(-1.54, 0, -0.448, 1.54, 2.42, 0.31, 'metal');
});

const repair = piece('rail_repair_bench', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  for (let j = 0; j < 4; j++) {
    const y = 0.856 + j % 2 * 0.001;
    pb.add(rounded(2.6, 0.096, 0.189, 0.006, 1), j % 2 ? m.woodPanel : paint(m.woodPanel, 0xf6ca94), at(0, y, -0.285 + j * 0.19));
  }
  for (const x of [-1.209, -0.613, 0.354, 1.219]) {
    box(m.steelDark, 0.048, 0.081, 0.023, x, 0.861, -0.385);
    rod(x, 0.861, -0.389, x, 0.861, -0.408, 0.013, bronze);
  }
  for (const s of [-1, 1]) {
    box(m.steelDark, 0.58, 0.797, 0.69, s * 0.951, 0.399, 0);
    for (let i = 0; i < 4; i++) {
      box(olive, 0.551, 0.174, 0.03, s * 0.951, 0.162 + i * 0.18, -0.352);
      box(m.steelBrushed, 0.245, 0.026, 0.061, s * 0.951, 0.184 + i * 0.18, -0.373);
    }
    rod(0.31 * s, 0.376, 0, 0.31 * s + 0.033, 0.376, 0, 0.35, m.woodPanel);
  }
  rod(-0.31, 0.376, 0, 0.31, 0.376, 0, 0.261, m.cable);
  benchTools(pb, m);
  pb.light([0.123, 1.462, -0.26], 'wall', 0, undefined, { embedded: true, aim: [-0.138, -1, 0.1] });
  box(m.steelDark, 0.46, 0.038, 0.282, 0.157, 0.925, 0.107);
  for (let i = 0; i < 4; i++) {
    const x = i * 0.104;
    for (const z of [0.04, 0.165]) {
      rod(x, 0.94, z, x, 1.125, z, 0.037, bronze);
      for (const y of [0.968, 1.086]) rod(x, y, z, x, y + 0.017, z, 0.049, m.steelDark);
    }
  }
  for (let i = 0; i < 3; i++) pb.add(new THREE.BoxGeometry(0.487, 0.005, 0.336), ivory, at(-0.59, 0.908 + 0.006 * i, -0.094, 0, -0.09 * i));
  const drawing = print(0.487, 0.336, (g, w, h) => {
    g.fillStyle = '#e0c598';
    g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = '#393a36';
    g.lineWidth = 2;
    g.strokeRect(9, 8, w - 18, h - 16);
    g.font = 'bold 17px Arial';
    g.fillText('R16    TRACK CIRCUIT     /     WIRING', 25, 33);
    for (let i = 0; i < 5; i++) {
      g.strokeRect(31 + i * 57, 78, 32, 31);
      g.strokeRect(43 + i * 57, 67, 5, 85);
      g.strokeRect(31 + i * 57, 152, 32, 22);
    }
    g.strokeRect(15, 55, w - 30, 134);
    g.strokeRect(24, 201, w - 48, 27);
    g.font = '13px monospace';
    g.fillText('TAG   /   SOUTH LINE    14-C  REV.2', 38, 220);
  });
  pb.add(new THREE.PlaneGeometry(0.487, 0.336), drawing, at(-0.59, 0.924, -0.094, -half, Math.PI - 0.18));
  // A folded mechanic's rag bends over the front edge of the timber.
  const rag = new THREE.PlaneGeometry(1, 1, 30, 16);
  const vertices = rag.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i), v = 0.5 - vertices.getY(i);
    const ripple = 0.013 * Math.cos(29 * u + 3 * v);
    vertices.setXYZ(i, 0.206 - 0.338 * u + 0.019 * v, 0.937 + ripple - Math.max(v - 0.493, 0) * 0.548,
      -0.13 - Math.min(v, 0.55) * 0.542 + ripple);
  }
  rag.computeVertexNormals();
  pb.add(rag, paint(m.concretePainted, 0x6585a2));
  box(m.steel, 0.42, 0.27, 0.39, -0.89, 1.04, 0.151);
  for (let i = 0; i < 3; i++) box(m.black, 0.34, 0.048, 0.012, -0.89, 0.962 + i * 0.074, -0.05);
  // Shallow parts drawers and a vertical bank of conduits above the bench.
  const finish = paint(m.servicePaint, 0xa09e8b);
  box(m.steelDark, 1.054, 0.793, 0.225, -0.649, 1.729, 0.288);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
    const x = -1.033 + i * 0.256, y = 1.432 + j * 0.151;
    box(finish, 0.247, 0.143, 0.032, x, y, 0.179);
    box(m.steelDark, 0.135, 0.063, 0.018, x, y + 0.015, 0.155);
    box(ivory, 0.103, 0.039, 0.012, x, y + 0.017, 0.14);
    box(m.steelBrushed, 0.157, 0.016, 0.056, x, y - 0.027, 0.14);
  }
  for (const x of [0.026, 0.119, 0.205, 1.08]) {
    rod(x, 0.937, 0.319, x, 3.14, 0.319, 0.029, m.steel);
    for (const y of [1.14, 1.85, 2.52]) rod(x, y, 0.319, x, y + 0.046, 0.319, 0.041, bronze);
  }
  box(finish, 0.562, 0.63, 0.221, 0.633, 2.083, 0.258);
  label(pb, 'R16-S     /     440 V', 0.448, 0.115, 0.633, 2.113, 0.142);
  pb.solid(-1.3, 0, -0.38, 1.3, 0.905, 0.38, 'metal');
  pb.solid(-1.21, 1.331, 0.145, -0.116, 2.136, 0.384, 'metal');
});

// Service disconnect at the rear of the bay. Leave space for the nearest
// worker to turn toward the stairs when the sliding door moves.
const breaker = piece('rail_breaker', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0x858d73);
  const conduit = paint(m.steelBrushed, 0xb8ad9f);
  for (let i = -1; i < 2; i++) {
    const x = 0.089 * i;
    rod(x, 0.488, -0.064, x, 3.332, -0.064, 0.029, conduit);
    const y = 0.361 + 0.089 * i;
    rod(x, 0.488, -0.064, x + 0.132, y, -0.064, 0.029, conduit);
    rod(x + 0.132, y, -0.064, 0.388, y, -0.064, 0.029, conduit);
    for (const y of [0.637, 1.152, 1.792, 2.475, 2.99]) rod(x, y, -0.064, x, y + 0.048, -0.064, 0.037, bronze);
  }
  box(m.steelDark, 0.399, 0.546, 0.193, 0, 1.49, -0.107);
  pb.add(rounded(0.388, 0.536, 0.043, 0.012, 1), skin, at(0, 1.49, -0.211));
  for (const x of [-0.153, 0.153]) for (const y of [1.259, 1.724]) bolt(x, y, -0.237);
  label(pb, '440 V', 0.191, 0.072, 0, 1.379, -0.235, '#d59939', '#292522');
  box(m.black, 0.157, 0.147, 0.029, 0, 1.578, -0.241);
  box(bronze, 0.107, 0.035, 0.069, 0, 1.581, -0.273);
  pb.solidC(0, 1.49, -0.143, 0.399, 0.546, 0.286, 'metal');
});

export const maintenance = [relays, repair, breaker];
