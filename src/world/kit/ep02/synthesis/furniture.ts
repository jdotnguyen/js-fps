import * as THREE from 'three';
import { fittings, piece } from '../../researchBay.ts';
import { at, rounded } from '../../geom.ts';
import { lathe } from '../../shapes.ts';
import { SYNTH_BENCH_TOP as top } from '../../chemSynth.ts';
import { shell } from './shell.ts';
import { amber, blue, brass, cream, finishes, strip, wear } from './workshop.ts';
import { backBench, benchKit, casework, samples, wetLab } from './benches.ts';
import { housing } from './machine.ts';
import { cultureTank } from './specimenTank.ts';
import { boolParam, type PieceBuilder } from '../../types.ts';

const half = Math.PI / 2;
// Each paper keeps its own UVs. Only the freezer carries a stock list.
function stockList(pb: PieceBuilder) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 576;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#dac499';
  ctx.fillRect(0, 0, 512, 576);
  ctx.fillStyle = '#3e3730';
  ctx.font = 'bold 46px monospace';
  ctx.fillText('COLD STORE', 45, 88);
  ctx.font = 'italic 48px Georgia';
  for (const [i, line] of ['Cultures', 'Reagents', 'Enzymes', 'Sea isolates'].entries()) {
    ctx.fillText('– ' + line, 39, 202 + i * 98);
    ctx.fillRect(30, 210 + i * 98, 451, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  pb.add(new THREE.PlaneGeometry(0.43, 0.484), mat, at(0.04, 1.41, -0.53, 0, Math.PI, -0.043));
  for (const x of [-0.126, 0.21]) for (const y of [1.18, 1.64]) {
    pb.add(new THREE.BoxGeometry(0.098, 0.037, 0.002), cream, at(x, y, -0.533, 0, 0, x < 0 ? 0.41 : -0.26));
  }
}

const island = piece('synthesis_island', (pb, m, p, rng) => {
  // The campaign's desk stands against the north wall; the study's is freestanding.
  if (boolParam(p, 'wallDesk', false)) {
    casework(pb, m, rng, 2.4, 0.98, 3, true);
    backBench(pb, m, rng);
    samples(pb, m, 0.27);
  } else casework(pb, m, rng, 2.63, 0.83, 3, true);
  pb.spot('work_bench', 0, 0, -0.95, Math.PI);
  const { box, rod } = fittings(pb, m);
  // Two hinged arms, flared reflector, instrument pad and pencil.
  pb.add(lathe([[0, 0], [0.12, 0], [0.115, 0.031], [0.033, 0.05], [0.022, 0.07], [0, 0.07]]), brass, at(-0.42, top, 0.13));
  for (const z of [0.115, 0.145]) {
    rod(-0.42, 0.98, z, -0.53, 1.28, z, 0.008, brass);
    rod(-0.53, 1.28, z, -0.18, 1.51, z, 0.009, brass);
  }
  for (const [x, y] of [[-0.42, 0.98], [-0.53, 1.28], [-0.18, 1.51]] as const) {
    rod(x, y, 0.1, x, y, 0.16, 0.025, brass);
  }
  pb.add(lathe([[0, 0], [0.139, 0], [0.14, 0.018], [0.105, 0.084], [0.041, 0.111], [0.024, 0.15], [0, 0.15]]),
    brass, at(-0.18, 1.36, 0.13));
  const bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffcc7b, emissiveIntensity: 1.3 });
  pb.dynamic(new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 10).translate(-0.18, 1.355, 0.13), bulb));
  pb.light([-0.18, 1.32, 0.13], 'pendant', 0, undefined, { embedded: true, emissive: bulb });
  // Two sheaves of the open batch ledger and the brass wire binding.
  box(blue, 0.433, 0.013, 0.303, 0, 0.9265, -0.228);
  for (const sign of [-1, 1]) {
    box(cream, 0.2, 0.012, 0.289, sign * 0.107, 0.939, -0.228, sign * -0.037);
    for (let i = 0; i < 10; i++) {
      box(m.paintDark, rng.range(0.069, 0.154), 0.001, 0.0018, sign * 0.1, 0.946, -0.125 - i * 0.021, sign * -0.037);
    }
  }
  for (let i = 0; i < 9; i++) pb.add(new THREE.TorusGeometry(0.011, 0.0013, 4, 10), brass, at(0, 0.94, -0.103 - i * 0.031));
  rod(0.183, 0.951, -0.334, 0.113, 0.951, -0.168, 0.004, brass);
});

const freezer = piece('synthesis_freezer', (pb, m) => {
  const { nickel } = finishes(m);
  const { box, rod, bolt } = fittings(pb, m);
  pb.add(rounded(1.14, 2.34, 0.93, 0.048, 3), m.steelScratched, at(0, 1.2, 0));
  box(m.rubber, 1.1, 1.88, 0.044, 0, 1.01, -0.46);
  pb.add(rounded(1.09, 1.861, 0.065, 0.024, 2), nickel, at(0, 1.01, -0.492));
  box(m.rubber, 0.952, 0.253, 0.017, 0, 2.155, -0.466);
  for (let i = 0; i < 5; i++) box(nickel, 0.945, 0.022, 0.056, 0, 2.04 + 0.052 * i, -0.479);
  for (const y of [0.24, 1.69]) box(m.steelDark, 0.092, 0.105, 0.075, 0.52, y, -0.49);
  for (const y of [0.82, 1.17]) {
    rod(-0.43, y, -0.52, -0.43, y, -0.608, 0.023);
    for (const x of [-0.49, 0.49]) bolt(x, y, -0.526);
  }
  rod(-0.43, 0.8, -0.608, -0.43, 1.19, -0.608, 0.021, nickel);
  for (const y of [0.824, 1.165]) {
    box(nickel, 0.152, 0.04, 0.042, -0.477, y, -0.551);
    rod(-0.43, y, -0.561, -0.43, y, -0.609, 0.032, nickel);
  }
  rod(0, 1.807, -0.525, 0, 1.807, -0.536, 0.058, m.steelDark);
  for (let i = 0; i < 4; i++) box(nickel, 0.095, 0.008, 0.012, 0, 1.807, -0.54, i * Math.PI / 4);
  stockList(pb);
  pb.solidC(0, 1.185, -0.033, 1.14, 2.37, 1, 'metal');
});

const hood = piece('synthesis_hood', (pb, m, p, rng) => {
  const { enamel, nickel } = finishes(m);
  const { box, rod, bolt } = fittings(pb, m);
  casework(pb, m, rng, 1.68, 0.87, 2);
  for (const x of [-0.807, 0.807]) box(nickel, 0.065, 1.35, 0.86, x, 1.59, 0);
  box(m.steelScratched, 1.55, 0.92, 0.043, 0, 1.38, 0.403);
  pb.add(rounded(1.68, 0.494, 0.89, 0.024), nickel, at(0, 2.113, 0));
  box(m.steelDark, 1.57, 0.114, 0.044, 0, 1.97, -0.441);
  for (const x of [-0.685, -0.593, -0.501]) {
    box(m.rubber, 0.052, 0.077, 0.019, x, 1.97, -0.468);
    bolt(x, 1.97, -0.48);
  }
  rod(0, 2.36, 0, 0, 3.413, 0, 0.196, nickel);
  rod(0, 3.398, 0, 0, 3.437, 0, 0.229, m.steelDark);
  for (const y of [2.39, 2.55, 2.71, 2.87, 3.03, 3.19]) rod(0, y, 0, 0, y + 0.014, 0, 0.204);
  strip(pb, m, 0, 1.795, -0.264, 1.22);
  box(finishes(m).glass, 1.549, 0.46, 0.005, 0, 1.627, -0.409);
  box(nickel, 1.58, 0.054, 0.045, 0, 1.397, -0.416);
  for (const x of [-0.5, 0.53]) {
    rod(x, 0.92, 0.237, x, 1.46, 0.237, 0.015);
    rod(x, 1.33, 0.237, x, 1.33, 0.07, 0.014);
    rod(x, 1.33, 0.07, x, 1.25, 0.07, 0.014);
  }
  if (boolParam(p, 'stock', false)) wetLab(pb, m, rng);
  pb.solidC(0, 1.64, 0, 1.68, 1.44, 0.89, 'metal');
  // Neighbouring reagent shelf. Vary the bottle silhouettes and empty spaces.
  box(enamel, 0.57, 2.22, 0.052, 1.139, 1.11, 0.387);
  for (const x of [0.856, 1.422]) box(m.steelDark, 0.03, 2.22, 0.67, x, 1.11, 0.075);
  for (let i = 0; i <= 5; i++) {
    const y = 0.076 + i * 0.419;
    box(nickel, 0.567, 0.034, 0.672, 1.139, y, 0.075);
    if (i === 0 || i === 5) continue;
    for (let j = 0; j < (i === 2 ? 2 : 3); j++) {
      const x = 0.969 + j * 0.157, h = 0.148 + 0.033 * ((i + 3 * j) % 4);
      pb.add(lathe([[0, 0], [0.066, 0.002], [0.065, h], [0.031, h + 0.037], [0.03, h + 0.06], [0, h + 0.06]], 14),
        amber, at(x, y + 0.017, -0.113));
      rod(x, y + h + 0.062, -0.113, x, y + h + 0.102, -0.113, 0.034, m.rubber);
      if (i !== j) box(cream, 0.077, 0.078, 0.012, x, y + 0.103, -0.174);
    }
  }
  pb.solidC(1.14, 1.11, 0.075, 0.59, 2.22, 0.67, 'metal');
});

const alcove = piece('synthesis_alcove', (pb, m, p, rng) => {
  const { enamel, nickel } = finishes(m);
  const { box, rod } = fittings(pb, m);
  casework(pb, m, rng, 2.33, 1.15, 3);
  if (boolParam(p, 'housing', false)) housing(pb, m);
  box(enamel, 2.3, 1.9, 0.05, 0, 1.87, 0.548);
  for (const x of [-0.991, 0.991]) {
    box(nickel, 0.03, 1.25, 0.02, x, 1.55, 0.511);
    for (const y of [1.08, 1.98]) rod(x, y, 0.503, x, y, 0.486, 0.018);
  }
  for (const x of [-1.13, 1.13]) {
    box(enamel, 0.062, 1.88, 1, x, 1.86, 0.056);
    box(nickel, 0.018, 1.88, 0.025, x, 1.86, -0.454);
    pb.solidC(x, 1.86, 0.056, 0.062, 1.88, 1, 'metal');
  }
  for (const y of [2.216, 2.795]) {
    box(enamel, 2.22, 0.074, 0.992, 0, y, 0.042);
    box(nickel, 2.22, 0.036, 0.021, 0, y, -0.459);
  }
  // Keep the specular return between the chamber readouts at the operating stop.
  strip(pb, m, 0, 2.077, -0.412, 1.65, false, 0.31);
  wear(pb, m, rng, 2.2, 0, 2.244, -0.473);
  for (let i = 0; i < 6; i++) {
    const x = 0.46 + i * 0.104;
    box(i === 4 ? amber : blue, 0.099, 0.381, 0.344, x, 2.444, -0.223);
    box(cream, 0.069, 0.121, 0.003, x, 2.532, -0.397);
    rod(x, 2.342, -0.394, x, 2.342, -0.402, 0.018, nickel);
  }
  for (const x of [-0.741, -0.127]) {
    const h = x < -0.5 ? 0.278 : 0.365;
    box(m.woodPanel, 0.554, h, 0.64, x, 2.253 + h / 2, 0);
    box(cream, 0.209, 0.075, 0.005, x, 2.386, -0.324);
    box(m.steelDark, 0.578, 0.042, 0.67, x, 2.253 + h, 0);
  }
  // A chipped enamel cup. The dark undercoat shows through a notch along the lip.
  const mug = lathe([[0, 0], [0.052, 0], [0.055, 0.117], [0.049, 0.117], [0.048, 0.011], [0, 0.011]], 32);
  const pos = mug.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) < -0.047 && pos.getY(i) > 0.11 && pos.getX(i) > 0) pos.setY(i, 0.11);
  }
  mug.computeVertexNormals();
  pb.add(mug, cream, at(-0.922, top, -0.36));
  rod(-0.922, top + 0.081, -0.36, -0.922, top + 0.084, -0.36, 0.049, amber);
  pb.add(new THREE.TorusGeometry(0.035, 0.006, 8, 18, Math.PI), cream, at(-0.97, top + 0.058, -0.36, 0, 0.67, half));
  box(amber, 0.019, 0.01, 0.006, -0.907, top + 0.106, -0.412);
});

const drain = piece('synthesis_drain', (pb, m) => {
  const { box } = fittings(pb, m);
  box(m.steelBrushed, 0.175, 0.007, 2.32, 0, 0.006, 0);
  for (let i = 0; i < 49; i++) box(m.rubber, 0.125, 0.003, 0.021, 0, 0.011, (i - 24) * 0.046);
});
// A framed field plate beside the sample preparation bench.
const chart = piece('synthesis_chart', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const sink = boolParam(p, 'sink', false);
  const y = sink ? 1.793 : 1.92;
  for (const x of boolParam(p, 'mounted', false) ? [] : [-1.21, 1.52]) {
    rod(x, 0, 0, x, 3.49, 0, 0.031, m.steelBrushed);
    rod(x, 3.49, 0, x, 3.49, 0.085, 0.032, m.steelDark);
    for (const y of [0.19, 1.59, 2.61]) rod(x, y, 0, x, y + 0.044, 0, 0.047, m.steelDark);
  }
  box(m.steelDark, 0.95, 0.388, 0.053, 0, y, 0.038);
  box(m.steelDark, 1.3, 0.976, 0.056, 0, y, 0);
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ebdab8';
  ctx.fillRect(0, 0, 1024, 768);
  ctx.fillStyle = ctx.strokeStyle = '#253338';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 980, 724);
  ctx.font = '38px Georgia';
  ctx.fillText('Deep-sea marine specimens', 62, 84);
  ctx.font = '23px monospace';
  ctx.fillText(sink ? 'PLATE   12' : 'PLATE   07', 794, 84);
  ctx.fillRect(62, 112, 895, 2);
  // Bell, radial canals, trailing tentacles and an enlarged plankton cross section.
  for (let i = -12; i <= 12; i++) {
    const x = 295 + i * 16;
    ctx.beginPath();
    ctx.moveTo(295, 176);
    ctx.bezierCurveTo(x, 173, x, 277, x, 329);
    ctx.bezierCurveTo(x - 59, 430, x + 58, 523, x + i * 1.6, 568 + 54 * Math.sin(i));
    ctx.stroke();
  }
  if (sink) {
    for (let i = 0; i < 36; i++) {
      const centre = 743 + 47 * Math.sin(i * 0.169);
      const r = 82 * (1 - Math.pow((i - 13) / 25, 2));
      const v = 166 + 12.5 * i;
      ctx.beginPath();
      ctx.ellipse(centre, v, r * 0.75, 8.5, 0.12, 0, Math.PI * 2);
      for (const s of [-1, 1]) {
        ctx.moveTo(centre + s * r * 0.42, v);
        ctx.quadraticCurveTo(centre + s * r, v + 33, centre + s * (r + 47), v + 29);
      }
      ctx.stroke();
    }
  } else for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24;
    ctx.save();
    ctx.translate(748, 383);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(155, -7);
    ctx.lineTo(185 + 17 * Math.cos(9 * a), 0);
    ctx.lineTo(155, 7);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  ctx.font = 'italic 28px Georgia';
  ctx.fillText('I.   Medusa', 225, 687);
  ctx.fillText(sink ? 'II.   Polychaeta' : 'II.   Radiolaria', 652, 687);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  pb.add(new THREE.PlaneGeometry(1.23, 0.915), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }),
    at(0, y, -0.033, 0, Math.PI));
});
export const synthesisPieces = [island, freezer, hood, alcove, drain, chart, cultureTank, ...shell, ...benchKit];
