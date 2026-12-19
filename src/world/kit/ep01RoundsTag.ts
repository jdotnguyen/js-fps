import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { brass, detail, enamel, ice, lens, orange, paint, slate, warm } from './ep01RoundsParts.ts';
import { numParam } from './types.ts';

const mahogany = paint(0x572e20);
const walnut = paint(0x9d6543);
const gold = lens(0xffb552, 1.23);
const bone = paint(0xcac4a5);
const graphite = paint(0x242327);

// Profile the cove in plan so the radii survive a shallow extrusion.
function rim(w: number, d: number, thick: number, h: number, radius: number) {
  function trace(path: THREE.Path, inset: number) {
    const x = w / 2 - inset;
    const y = d / 2 - inset;
    const r = radius - inset;
    path.moveTo(-x + r, -y);
    path.lineTo(x - r, -y);
    path.quadraticCurveTo(x, -y, x, -y + r);
    path.lineTo(x, y - r);
    path.quadraticCurveTo(x, y, x - r, y);
    path.lineTo(-x + r, y);
    path.quadraticCurveTo(-x, y, -x, y - r);
    path.lineTo(-x, -y + r);
    path.quadraticCurveTo(-x, -y, -x + r, -y);
  }
  const profile = new THREE.Shape();
  const hole = new THREE.Path();
  trace(profile, 0);
  trace(hole, thick);
  profile.holes.push(hole);
  return new THREE.ExtrudeGeometry(profile, { depth: h, curveSegments: 5, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

const raft = detail('tag_ceiling_raft', ({ pb, box, m }, p) => {
  const board = p['board'] === true;
  const width = board ? 5.94 : 2.84;
  const depth = board ? 2.35 : 2.45;
  const bands = board ? 7 : 4;
  for (let i = 0; i < bands; i++) {
    const light = i === 1 || i === 5;
    const inset = i * 0.105;
    const bottom = light ? 2.989 : 2.966 - i * 0.031;
    pb.add(rim(width - inset * 2, depth - inset * 2, light ? 0.104 : 0.093, 3.17 - bottom,
      board ? 0.82 - inset : 0.54 - inset), light ? gold : i % 2 ? walnut : m.woodPanel, at(0, bottom, 0));
  }
  if (board) {
    // Pendant feeds exit the walnut centre panel above the existing brass shades.
    box(mahogany, 4.52, 0.165, 0.92, 0, 2.931, 0);
    for (const x of [-1.4, 0, 1.4]) {
      pb.add(new THREE.CylinderGeometry(0.13, 0.1, 0.052, 16), brass, at(x, 2.83, 0));
      pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.53, 10), brass, at(x, 2.565, 0));
    }
  }
});

// Raised, slanted brass letters. The local wall face looks down -Z, so turn the lettering to read from the room.
const plaque = detail('tag_brass_mark', ({ pb, box, m }, p) => {
  const y = numParam(p, 'y', 1.914);
  box(mahogany, 1.914, 1.847, 0.025, 0, 1.875, -0.012);
  for (let i = -12; i <= 12; i++) box(i % 3 ? m.woodPanel : walnut, 0.055, 1.829, 0.055, i * 0.076, 1.875, -0.047);
  for (const x of [-0.951, 0.951]) box(brass, 0.017, 1.865, 0.077, x, 1.875, -0.044);
  box(mahogany, 1.972, 0.096, 0.29, 0, 2.816, -0.151);
  box(gold, 1.878, 0.028, 0.056, 0, 2.756, -0.202);
  function letter(points: number[][], hole?: number[][]) {
    const outline = (a: number[][]) => a.map(([x, h]) => new THREE.Vector2(x! + h! * 0.25, h!));
    const shape = new THREE.Shape(outline(points));
    if (hole) shape.holes.push(new THREE.Path(outline(hole)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.059, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1 });
    pb.add(g, brass, at(0, y, -0.079, 0, Math.PI));
  }
  letter([[-0.79, 0.22], [-0.3, 0.22], [-0.3, 0.112], [-0.479, 0.112], [-0.479, -0.212],
    [-0.605, -0.212], [-0.605, 0.112], [-0.79, 0.112]]);
  letter([[-0.361, -0.212], [-0.185, 0.22], [-0.044, 0.22], [0.166, -0.212], [0.029, -0.212],
    [-0.009, -0.126], [-0.209, -0.126], [-0.241, -0.212]], [[-0.173, -0.04], [-0.051, -0.04], [-0.121, 0.113]]);
  letter([[0.72, 0.22], [0.319, 0.22], [0.221, 0.141], [0.221, -0.127], [0.32, -0.212],
    [0.718, -0.212], [0.718, 0.042], [0.479, 0.042], [0.479, -0.046], [0.599, -0.046],
    [0.599, -0.118], [0.392, -0.118], [0.346, -0.071], [0.346, 0.068], [0.408, 0.119], [0.72, 0.119]]);
  box(gold, 1.65, 0.022, 0.038, 0, y - 0.315, -0.107);
});

const workstation = detail('tag_terminal_trim', ({ pb, box, bar, m }, p) => {
  const width = numParam(p, 'width', 1.6);
  // Retain the desk's active face and keyboard. Extend the casing back into the desk depth.
  if (p['monitor'] !== false) {
    pb.add(rounded(0.672, 0.44, 0.199, 0.034, 1), bone, at(0, 1.119, 0.283));
    box(graphite, 0.57, 0.332, 0.041, 0, 1.12, 0.38);
    for (let i = -6; i <= 6; i++) box(bone, 0.528, 0.009, 0.014, 0, 1.12 + i * 0.021, 0.405);
    for (const x of [-0.318, 0.318]) box(bone, 0.032, 0.388, 0.072, x, 1.119, 0.175);
  }
  box(m.woodPanel, width - 0.086, 0.618, 0.032, 0, 0.419, 0.392);
  box(brass, width, 0.026, 0.046, 0, 0.754, 0.403);
  for (let i = -8; i <= 8; i++) box(walnut, width / 28, 0.59, 0.016, i * (width - 0.13) / 17, 0.414, 0.415);
  if (p['reception'] === true) {
    const x = 0.94;
    bar(brass, 0.12, [x, 0.776, 0.232], [x, 0.812, 0.232], 20);
    bar(brass, 0.016, [x, 0.81, 0.232], [x, 1.226, 0.232]);
    pb.add(new THREE.SphereGeometry(0.201, 20, 7, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.635, 1),
      brass, at(x, 1.145, 0.232));
    bar(warm, 0.193, [x, 1.131, 0.232], [x, 1.151, 0.232], 20);
  }
});

const blinds = detail('tag_window_cove', ({ box, m }) => {
  box(m.woodPanel, 3.45, 0.331, 0.265, 0, 2.73, -0.136);
  box(gold, 3.297, 0.032, 0.078, 0, 2.553, -0.197);
  for (const x of [-1.648, 1.648]) {
    box(mahogany, 0.116, 2.27, 0.166, x, 1.424, -0.091);
    box(brass, 0.022, 2.244, 0.021, x, 1.424, -0.182);
  }
  box(walnut, 3.42, 0.071, 0.206, 0, 0.818, -0.105);
  for (let i = -2; i <= 2; i++) box(mahogany, 3.37, 0.022, 0.034, 0, 2.734 + i * 0.055, -0.278);
});

const camera = detail('tag_recorder', ({ box, disc, hood, m }) => {
  hood(2.118, 2.29, slate, ice);
  for (const s of [-1, 1]) {
    const x = s * 1.271;
    box(m.steelBrushed, 0.653, 1.1, 0.173, x, 1.484, -0.093);
    box(graphite, 0.604, 1.033, 0.04, x, 1.484, -0.192);
    for (const dx of [-0.15, 0.15]) {
      disc(slate, 0.145, 0.059, x + dx, 1.815, -0.238);
      disc(enamel, 0.139, 0.033, x + dx, 1.815, -0.274);
      disc(brass, 0.036, 0.043, x + dx, 1.815, -0.284);
      for (let j = 0; j < 3; j++) {
        const a = j * 2 * Math.PI / 3 + s * dx * 7;
        disc(graphite, 0.037, 0.012, x + dx + 0.084 * Math.cos(a), 1.815 + 0.084 * Math.sin(a), -0.292, 12);
      }
    }
    for (let i = -3; i <= 3; i++) {
      box(i === s ? warm : i % 2 ? orange : enamel, 0.043, 0.039, 0.032, x + i * 0.07, 1.499, -0.224);
      disc(m.steelBrushed, 0.023, 0.052, x + i * 0.07, 1.372, -0.228, 10);
    }
    for (let i = 0; i < 5; i++) box(slate, 0.52, 0.014, 0.017, x, 1.109 + i * 0.032, -0.219);
    const cy = 2.402;
    disc(slate, 0.216, 0.087, x, cy, -0.05);
    disc(enamel, 0.194, 0.013, x, cy, -0.098);
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6;
      box(slate, 0.011, 0.03, 0.009, x - Math.sin(a) * 0.164, cy + Math.cos(a) * 0.164, -0.107, a);
    }
    box(graphite, 0.018, 0.103, 0.011, x + 0.043 * s, cy + 0.023, -0.114, -s * 1.09);
    box(graphite, 0.011, 0.136, 0.011, x - 0.022, cy + 0.063, -0.128, 0.34);
  }
});

export const TAG_FITTINGS = [raft, plaque, workstation, blinds, camera];
