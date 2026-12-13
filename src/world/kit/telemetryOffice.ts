import * as THREE from 'three';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { boolParam, type PieceBuilder } from './types.ts';
import { display, fittings, piece } from './researchBay.ts';

const sea = new THREE.MeshStandardMaterial({ color: 0x536f62, metalness: 0.19, roughness: 0.36 });
const brass = new THREE.MeshStandardMaterial({ color: 0xa56638, metalness: 0.52, roughness: 0.29 });
const pulp = new THREE.MeshStandardMaterial({ color: 0xd0ba91, roughness: 0.78 });
const coffee = new THREE.MeshStandardMaterial({ color: 0x8b2e21, roughness: 0.24 });
const spill = new THREE.MeshStandardMaterial({ color: 0x4a1f0b, roughness: 0.15 });
const navy = new THREE.MeshStandardMaterial({ color: 0x162635, roughness: 0.51 });
const half = Math.PI / 2;

function print(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (g) draw(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.71 });
}

const shell = piece('telemetry_shell', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  // A rear storage bay extends the office one grid cell past the work area.
  const rearBay = boolParam(p, 'rearBay', false);
  const east = rearBay ? 4 : 0;
  // Campaign walls include a structural skin and panel relief inside the grid edge.
  const face = rearBay ? 3.67 : 3.94;
  const run = rearBay ? 11.4 : 7.86;
  // Perimeter panels face the office. The west side belongs to the shared glass and door.
  for (const side of [-1, 1]) {
    box(sea, run, 1.27, 0.022, east / 2, 0.655, side * face);
    box(m.steel, run, 0.035, 0.075, east / 2, 1.296, side * (face - 0.024));
    for (let x = -3; x < east + 4; x += 2) box(m.steelDark, 0.024, 1.23, 0.035, x, 0.656, side * (face - 0.016));
    for (const z of [0.92, 2.65, 2.82, 3.57]) {
      const r = z === 2.65 ? 0.061 : 0.034;
      rod(-3.94, 3.316, side * z, 3.94, 3.316, side * z, r, z === 2.65 ? brass : m.steelBrushed);
      for (const x of [-3, -1.4, 0.42, 2.83]) {
        rod(x, 3.316, side * z, x + 0.042, 3.316, side * z, r + 0.013, m.steelDark);
      }
    }
  }
  box(sea, 0.022, 1.27, face * 2, east + face, 0.655, 0);
  box(m.steel, 0.075, 0.035, face * 2, east + face - 0.024, 1.296, 0);
  for (const z of [-3, -1, 1, 3]) box(m.steelDark, 0.035, 1.23, 0.024, east + face - 0.016, 0.656, z);
  if (!rearBay) {
    box(m.steelDark, 8, 0.1, 8, 0, 3.57, 0);
    pb.solid(-4, 3.52, -4, 4, 3.62, 4, 'metal');
  }
  for (const x of [-3.66, -2.21, -0.82, 0.16, 2.82, 3.81]) {
    box(m.steelDark, 0.112, 0.18, 7.9, x, 3.429, 0);
    box(m.steelBrushed, 0.154, 0.027, 7.92, x, 3.331, 0);
  }
  // A recessed return around the vent. Keep the 1.38 m hinged grate free.
  for (const s of [-1, 1]) {
    box(m.steelBrushed, 1.6, 0.076, 0.082, 1.1, 3.469, 0.76 * s);
    box(m.steelBrushed, 0.082, 0.076, 1.432, 1.1 + s * 0.76, 3.469, 0);
    for (const z of [-0.61, 0, 0.61]) {
      rod(1.1 + 0.76 * s, 3.416, z, 1.1 + 0.76 * s, 3.435, z, 0.018, brass);
    }
  }
  // Slung patch leads on separate pegs alongside the clock.
  for (const [x, radius, drop] of [[0.57, 0.167, 1.63], [0.91, 0.106, 1.74]] as const) {
    rod(x, 1.94, -3.93, x, 1.94, -3.72, 0.015);
    for (let j = 0; j < 4; j++) {
      const loop = new THREE.TorusGeometry(radius + 0.006 * j, 0.011, 6, 36);
      loop.scale(1, (1.92 - drop) / radius, 1);
      pb.add(loop, j === 2 ? brass : m.cable, at(x, drop, -3.86 + 0.024 * j, 0, 0, 0.03 * j));
    }
  }
  const access = print(768, 174, g => {
    g.fillStyle = '#162b2b';
    g.fillRect(0, 0, 768, 174);
    g.textAlign = 'center';
    g.fillStyle = '#e9dec3';
    g.font = 'bold 68px monospace';
    g.fillText('VAULT TELEMETRY', 384, 82);
    g.fillStyle = '#e5af68';
    g.font = 'bold 36px monospace';
    g.fillText('CLEARED STAFF ONLY', 384, 139);
  });
  box(m.steelBrushed, 1.42, 0.36, 0.032, 2.98, 2.08, 3.867);
  pb.add(new THREE.PlaneGeometry(1.38, 0.316), access, at(2.98, 2.08, 3.846, 0, Math.PI));
  const label = print(512, 104, g => {
    g.fillStyle = '#263f38';
    g.fillRect(0, 0, 512, 104);
    g.fillStyle = '#e8d0a4';
    g.font = 'bold 60px monospace';
    g.fillText('TELEMETRY', 87, 73);
  });
  box(brass, 0.027, 0.301, 1.35, east + 3.916, 2.657, 2.552);
  for (const z of [1.94, 3.16]) {
    for (const y of [2.567, 2.747]) rod(east + 3.886, y, z, east + 3.91, y, z, 0.012);
  }
  pb.add(new THREE.PlaneGeometry(1.32, 0.268), label, at(east + 3.898, 2.657, 2.552, 0, -half));
});

const survey = piece('telemetry_survey', (pb, m, _p, rng) => {
  const { box } = fittings(pb, m);
  const chart = print(1024, 600, g => {
    g.fillStyle = '#cab993';
    g.fillRect(0, 0, 1024, 600);
    g.strokeStyle = '#83694766';
    g.lineWidth = 1;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) g.strokeRect(32 + i * 60, 30 + j * 60, 60, 60);
    for (let i = -32; i < 36; i++) {
      g.beginPath();
      g.strokeStyle = i % 5 ? '#4a483b9e' : '#323c38';
      g.lineWidth = i % 5 ? 1.1 : 2.7;
      const band = Math.sign(i) * Math.pow(Math.abs(i), 1.62);
      for (let x = 32; x < 993; x += 4) {
        const y = 550 - x * 0.49 + band * 1.57 + 46 * Math.sin(x * 0.013 + band * 0.006)
          + 12 * Math.sin(x * 0.044 - i * 0.21) + rng.range(-4, 4);
        if (y > 30 && y < 570) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = '#d5c6a6';
    g.fillRect(48, 51, 397, 94);
    g.fillStyle = '#36372e';
    g.font = 'bold 24px monospace';
    g.fillText('TAG   /   BATHYMETRY', 66, 90);
    g.font = '19px monospace';
    g.fillText('SECTOR 07   •   SHELF EDGE', 66, 123);
    g.fillStyle = '#383324';
    g.fillRect(758, 389, 210, 150);
    for (let x = 762; x < 963; x++) {
      const y = Math.sin(x * 0.15) * 10 + 82 * Math.exp(-((x - 865) ** 2) / 1800) + rng.range(0, 18);
      g.fillStyle = rng.pick(['#b5a789', '#917b5f', '#756649']);
      g.fillRect(x, 524 - y, 1, y);
    }
    g.fillStyle = '#623b24';
    for (const [x, y] of [[232, 452], [480, 274], [752, 162]] as const) {
      g.beginPath();
      g.arc(x, y, 9, 0, 2 * Math.PI);
      g.fill();
      g.fillRect(x, y, 1, -43);
      g.fillRect(x, y - 44, 33, 2);
    }
  });
  box(m.steelDark, 2.39, 1.42, 0.052, 0, 2.13, -0.026);
  pb.add(new THREE.PlaneGeometry(2.31, 1.35), chart, at(0, 2.13, -0.06, 0, Math.PI));

  // Pinned sonar prints and handwritten work slips next to the survey.
  // One atlas for the whole board, with individual raised paper edges.
  const board = print(960, 620, g => {
    g.fillStyle = '#765337';
    g.fillRect(0, 0, 960, 620);
    for (let i = 0; i < 8500; i++) {
      g.fillStyle = rng.pick(['#29171040', '#cfb57738']);
      g.fillRect(rng.range(0, 960), rng.range(0, 620), rng.range(1, 5), 2);
    }
    for (const [i, [x, y, a]] of ([[142, 134, 0.04], [390, 181, -0.1], [705, 146, 0.09],
      [244, 411, 0.12], [517, 402, -0.02], [814, 352, -0.08]] as const).entries()) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = '#34241499';
      g.fillRect(-96, -93, 211, 234);
      g.fillStyle = '#d3bc93';
      g.fillRect(-105, -104, 210, 232);
      g.fillStyle = '#332f27';
      g.fillRect(-95, -94, 190, 178);
      for (let j = 0; j < 6800; j++) {
        const u = rng.range(-94, 94);
        const h = 23 + 91 * Math.exp(-((u - 25 * Math.cos(i)) ** 2) / (150 + i * 383)) + 9 * Math.sin(u * 0.074 + i);
        g.fillStyle = rng.pick(['#f2dcad66', '#e3d6ac52', '#b295705c']);
        g.fillRect(u, 78 - rng.range(2, h), 1.7, 1.7);
      }
      g.fillStyle = '#493322';
      g.font = 'bold 16px monospace';
      g.fillText('TAG   /   07–0' + (i + 1), -83, 111);
      g.restore();
    }
  });
  box(m.woodPanel, 1.78, 1.18, 0.056, -2.23, 2.1, -0.028);
  pb.add(new THREE.PlaneGeometry(1.71, 1.11), board, at(-2.23, 2.1, -0.061, 0, Math.PI));
  for (const [x, y, tilt] of [[-1.58, 2.01, -0.07], [-2.39, 2.49, 0.08], [-2.91, 1.69, 0.04]] as const) {
    box(pulp, 0.185, 0.233, 0.005, x, y, -0.07, tilt);
    pb.add(new THREE.SphereGeometry(0.011, 6, 5), brass, at(x, y + 0.094, -0.076));
    for (let i = 0; i < 5; i++) box(navy, rng.range(0.064, 0.144), 0.004, 0.002, x, y + 0.044 - i * 0.021, -0.074, tilt);
  }
});

// Drawers face the window. The short sides remain clear for the seated analysts.
const pod = piece('telemetry_pod', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  for (const s of [-1, 1]) {
    const z = s * 0.422;
    pb.add(rounded(1.92, 0.055, 0.84, 0.016), m.vinylPanel, at(0, 0.7475, z));
    box(m.steelBrushed, 1.91, 0.012, 0.823, 0, 0.715, z);
    box(sea, 1.76, 0.56, 0.05, 0, 0.42, s * 0.046);
    box(m.steelDark, 0.05, 0.73, 0.78, 0.88, 0.36, z);
    box(m.steelDark, 0.544, 0.672, 0.646, -0.63, 0.389, z);
    for (let i = 0; i < 3; i++) {
      const y = 0.177 + 0.211 * i;
      pb.add(rounded(0.046, 0.2, 0.612, 0.008, 1), sea, at(-0.923, y, z));
      // Label pockets, punched locks and abrasion at individual drawer corners.
      box(brass, 0.007, 0.044, 0.105, -0.949, y + 0.04, z + 0.204);
      box(pulp, 0.004, 0.028, 0.089, -0.954, y + 0.04, z + 0.204);
      box(navy, 0.002, 0.006, rng.range(0.03, 0.074), -0.957, y + 0.04, z + 0.201);
      rod(-0.954, y + 0.042, z - 0.226, -0.946, y + 0.042, z - 0.226, 0.014);
      for (let j = 0; j < 11; j++) {
        const edge = rng.pick([-1, 1]);
        box(j % 3 ? m.steelScratched : brass, 0.002, rng.range(0.001, 0.006), rng.range(0.004, 0.036),
          -0.947, y + edge * rng.range(0.081, 0.094), z + rng.range(-0.279, 0.279));
      }
      rod(-0.973, y + 0.044, z - 0.092, -0.973, y + 0.044, z + 0.092, 0.01);
      for (const d of [-0.088, 0.088]) rod(-0.974, y + 0.044, z + d, -0.94, y + 0.044, z + d, 0.009);
    }
    for (const d of [-0.245, 0.245]) box(m.rubber, 0.48, 0.066, 0.078, -0.63, 0.033, z + d);
  }
  pb.solid(-0.96, 0, -0.842, 0.96, 0.775, 0.842, 'metal');
});

// The two desk states swap as units, so the room's static merge skips them.
// Batch each state locally and keep the original display and bulb materials.
function batchDesk(pb: PieceBuilder) {
  const batch = new MergeBuilder();
  for (const part of [...pb.object.children]) {
    if (!(part instanceof THREE.Mesh) || Array.isArray(part.material)) continue;
    part.updateMatrix();
    batch.add(part.geometry, part.material, part.matrix);
    part.removeFromParent();
  }
  pb.object.add(...batch.build('telemetry_work').children.slice());
}

const work = piece('telemetry_work', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const after = boolParam(p, 'breach', false);
  if (boolParam(p, 'sideDesk', false)) {
    // A single spectrum display and a task lamp on the south desk.
    pb.add(rounded(0.58, 0.39, 0.28, 0.03), m.rubber, at(0.09, 1.13, 0.16));
    pb.add(new THREE.PlaneGeometry(0.516, 0.319), after ? m.black : display(2), at(0.09, 1.13, 0.015, 0, Math.PI));
    rod(0.09, 0.78, 0.16, 0.09, 0.95, 0.16, 0.04);
    box(m.steelDark, 0.32, 0.015, 0.25, 0.09, 0.7825, 0.16);
    box(m.rubber, 0.44, 0.024, 0.144, 0.09, 0.787, -0.17);
    for (let i = 0; i < 5; i++) box(m.steelDark, 0.415, 0.008, 0.018, 0.09, 0.802, -0.22 + i * 0.024);
    for (let i = 0; i < 3; i++) {
      pb.add(rounded(0.26, 0.029, 0.31, 0.004), i === 1 ? navy : buffPaper, at(-0.526, 0.79 + i * 0.03, -0.16, 0, i * 0.136));
    }
    rod(0.68, 0.775, 0.18, 0.68, 0.806, 0.18, 0.108, brass);
    rod(0.68, 0.804, 0.18, 0.72, 1.29, 0.23, 0.014);
    rod(0.72, 1.29, 0.23, 0.52, 1.49, -0.12, 0.014);
    pb.add(lathe([[0, 0], [0.13, 0], [0.126, 0.032], [0.045, 0.118], [0.028, 0.15], [0, 0.15]]), brass, at(0.52, 1.36, -0.12));
    const bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc37b, emissiveIntensity: 4 });
    rod(0.52, 1.35, -0.12, 0.52, 1.36, -0.12, 0.114, bulb);
    pb.light([0.52, 1.31, -0.12], 'pendant', 0, undefined, { embedded: true, emissive: bulb });
    batchDesk(pb);
    return;
  }
  for (const s of [-1, 1]) {
    const z = s * 0.409;
    const live = !after || s < 0;
    pb.add(rounded(0.241, 0.402, 0.626, 0.024), m.rubber, at(0.327, 1.115, z));
    pb.add(new THREE.PlaneGeometry(0.56, 0.34), live ? display(s < 0 ? 0 : 1) : m.black, at(0.198, 1.12, z, 0, -half));
    for (let i = 0; i < 10; i++) {
      box(m.black, 0.106, 0.006, 0.008, 0.364, 1.071 + 0.019 * i, z + s * 0.313);
    }
    const cord = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.445, 1.035, z), new THREE.Vector3(0.59, 0.963, z),
      new THREE.Vector3(0.634, 0.784, z * 0.45), new THREE.Vector3(0.72, 0.784, z * 0.22),
    ]);
    pb.add(new THREE.TubeGeometry(cord, 15, 0.007, 6), m.cable);
    box(m.steelDark, 0.021, 0.046, 0.072, 0.45, 1.035, z);
    for (let row = 0; row < 6; row++) box(m.black, 0.007, 0.008, 0.25, 0.449, 1.165 + 0.016 * row, z);
    box(live ? brass : m.steelDark, 0.006, 0.009, 0.026, 0.204, 0.935, z + 0.247);
    box(m.steelDark, 0.19, 0.018, 0.27, 0.31, 0.784, z);
    rod(0.324, 0.788, z, 0.324, 0.974, z, 0.028);
    box(m.rubber, 0.41, 0.018, 0.124, -0.095, 0.784, s * 0.713);
    for (let i = 0; i < 5; i++) box(m.steelDark, 0.39, 0.007, 0.016, -0.095, 0.797, s * 0.714 + i * 0.022 - 0.044);
    for (let i = 0; i < 11; i++) box(m.rubber, 0.003, 0.008, 0.108, -0.26 + i * 0.032, 0.799, s * 0.714);
    const down = after && s < 0;
    const h = down ? 0.788 : 1.405;
    const reach = down ? -0.57 : -0.12;
    rod(-0.081, 0.775, s * 0.113, -0.081, 0.808, s * 0.113, 0.096, brass);
    const knee = down ? 1.075 : 1.57;
    for (const x of [-0.1, -0.07]) {
      rod(x, 0.806, s * 0.113, x, knee, s * 0.11, 0.008, brass);
      rod(x, knee, s * 0.11, reach, h + 0.115, z, 0.009, brass);
    }
    rod(-0.13, knee, s * 0.11, -0.05, knee, s * 0.11, 0.031, m.steelDark);
    pb.add(lathe([[0, 0], [0.134, 0], [0.13, 0.025], [0.055, 0.099], [0.027, 0.148], [0, 0.148]]), brass, at(reach, h, z));
    if (!down) {
      const bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc37b, emissiveIntensity: 5 });
      rod(reach, h - 0.013, z, reach, h, z, 0.133, bulb);
      pb.light([reach, h - 0.046, z], 'pendant', 0, undefined, { embedded: true, emissive: bulb });
    }
  }
  // Logbooks against the cable grommet on the aisle side.
  for (const s of [-1, 1]) {
    rod(0.72, 0.774, s * 0.093, 0.72, 0.786, s * 0.093, 0.041, m.rubber);
    const n = s < 0 ? 3 : 1;
    for (let j = 0; j < n; j++) {
      const y = 0.793 + j * 0.036;
      pb.add(rounded(0.287, 0.034, 0.22, 0.004), j % 2 ? navy : sea, at(0.726, y, s * 0.49));
      box(pulp, 0.279, 0.023, 0.208, 0.732, y, s * 0.49);
      box(brass, 0.035, 0.003, 0.116, 0.795, y + 0.018, s * 0.49);
    }
  }
  // The tipped cup opens towards the edge of the printout.
  const mug = at(-0.788, after ? 0.827 : 0.84, -0.438, 0, 0, after ? half : 0);
  pb.add(lathe([[0, -0.06], [0.041, -0.06], [0.046, 0.054], [0.045, 0.06], [0.04, 0.06], [0.037, -0.05], [0, -0.05]]), coffee, mug);
  if (!after) rod(-0.788, 0.883, -0.438, -0.788, 0.886, -0.438, 0.04, m.black);
  else {
    for (let i = 0; i < 14; i++) {
      const r = i < 3 ? 0.059 : rng.range(0.003, 0.012);
      const x = i < 3 ? -0.91 + 0.028 * i : rng.range(-0.953, -0.79);
      pb.add(new THREE.CircleGeometry(r, 16), spill, at(x, 0.781 + i * 0.0001, -0.438 + rng.range(-0.087, 0.087), -half));
    }
  }
  pb.add(new THREE.TorusGeometry(0.029, 0.008, 6, 16), coffee, mug.clone().multiply(at(0, 0, 0.052, 0, half)));
  // Instrument case, amber channel buttons and a cup of pencils.
  pb.add(rounded(0.203, 0.126, 0.222, 0.012), m.steelBrushed, at(-0.32, 0.838, 0));
  for (const z of [-0.063, -0.019, 0.025, 0.069]) {
    box(m.rubber, 0.012, 0.049, 0.038, -0.425, 0.847, z);
    box(brass, 0.019, 0.03, 0.025, -0.434, 0.847, z);
  }
  rod(-0.519, 0.775, 0.387, -0.519, 0.901, 0.387, 0.047, m.steelDark);
  for (let i = 0; i < 8; i++) {
    rod(-0.519, 0.803, 0.387, -0.519 + rng.range(-0.05, 0.05), rng.range(0.939, 1.023),
      0.387 + rng.range(-0.055, 0.055), 0.004, i % 3 ? brass : navy);
  }
  box(navy, 0.32, 0.05, 0.25, -0.687, 0.803, 0.58);
  box(pulp, 0.298, 0.033, 0.246, -0.703, 0.803, 0.58);
  for (let i = 0; i < 6; i++) pb.add(rounded(0.258, 0.003, 0.18, 0.001, 1), pulp, at(-0.61, 0.778 + i * 0.004, 0.196, 0, rng.range(-0.21, 0.21)));
  const trace = print(256, 384, g => {
    g.fillStyle = '#ffe3b0';
    g.fillRect(0, 0, 256, 384);
    for (let v = 8; v < 384; v += 16) {
      g.fillStyle = '#706556';
      for (const x of [5, 245]) g.fillRect(x, v, 6, 6);
    }
    for (const y of [55, 155, 255, 338]) {
      g.strokeStyle = '#3f5257';
      g.lineWidth = 2;
      g.beginPath();
      for (let x = 19; x < 238; x++) g.lineTo(x, y + rng.range(-5, 5) + Math.sin(x / 3) * Math.pow(Math.sin(x / 35), 22) * 31);
      g.stroke();
    }
    if (after) {
      g.fillStyle = '#6526008f';
      g.beginPath();
      for (const [x, w, length] of [[113, 68, 39], [124, 9, 204], [91, 5, 100], [162, 4, 72]] as const) {
        g.moveTo(x + w, 0);
        g.ellipse(x, 0, w, length, 0.035, 0, 2 * Math.PI);
      }
      g.fill();
    }
  });
  pb.add(new THREE.PlaneGeometry(0.332, 0.428), trace, at(-0.989, 0.564, -0.438, 0, -half));
  box(pulp, 0.254, 0.003, 0.332, -0.867, 0.778, -0.438);
  if (after) {
    const lead = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 3.49, -0.59), new THREE.Vector3(-0.51, 2.98, -0.51),
      new THREE.Vector3(-0.45, 2.83, -0.39), new THREE.Vector3(-0.403, 3.12, -0.26),
      new THREE.Vector3(-0.38, 2.95, -0.21),
    ]);
    pb.add(new THREE.TubeGeometry(lead, 24, 0.009, 6), m.cable);
    box(brass, 0.032, 0.054, 0.028, -0.38, 2.932, -0.21);
    for (let i = 0; i < 9; i++) {
      const x = rng.range(-1.98, -1.18), z = rng.range(0.12, 1.76);
      pb.add(rounded(0.22, 0.003, 0.29, 0.001, 1), i % 4 === 0 ? buffPaper : pulp, at(x, 0.004 + 0.0004 * i, z, 0, rng.range(0, Math.PI)));
    }
    pb.add(rounded(0.31, 0.057, 0.25, 0.009, 1), navy, at(-1.53, 0.038, 1.26, 0, -0.34));
  }
  batchDesk(pb);
});
const buffPaper = new THREE.MeshStandardMaterial({ color: 0xb69765, roughness: 0.9 });

export const OFFICE_PIECES = [shell, survey, pod, work];
