import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { plate } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const finish = (color: number, roughness = 0.8, metalness = 0) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
};
const edge = finish(0xb5a482);
const paper = finish(0xede6d2);
const backing = finish(0x253e41, 0.56);
const steel = finish(0xc0c4ba, 0.27, 0.78);
const oxide = finish(0x525955, 0.39, 0.57);
const lacquer = finish(0xd68d2d, 0.4);
const eraser = finish(0xae5f54);
const graphite = finish(0x313331, 0.42);

const W = 448, H = 640;
const titles = ['STATION RECORD', 'OFFICE COPY', 'ROUTING SLIP', 'VISITOR REGISTER'];
const registers = new Map<string, readonly string[]>();
const stocks = new Map<string, THREE.MeshStandardMaterial>();

/** Episode entries provide the same ruled rows used by the [E] reader. */
export function registerSignIn(id: string, lines: readonly string[]) {
  registers.set(id, lines);
}

// Three forms share an atlas. Each named sign-in page uses a single sheet.
function printedStock(register?: string) {
  const key = register ?? '';
  const stock = stocks.get(key);
  if (stock) return stock;
  if (typeof document === 'undefined') return paper;
  const canvas = document.createElement('canvas');
  canvas.width = register ? W : W * 3;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return paper;
  const rng = new Rng('station-print-shop');
  const ink = '#264b50';
  for (const [index, title] of titles.entries()) {
    if ((index === 3) !== Boolean(register)) continue;
    ctx.save();
    if (!register) ctx.translate(W * index, 0);
    ctx.fillStyle = index === 1 ? '#bcd1cc' : index === 2 ? '#e8d6ac' : '#f1e8cd';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(101,69,35,.09)';
    for (let i = 0; i < 7200; i++) ctx.fillRect(rng.next() * W, rng.next() * H, 1.8, 1.1);
    ctx.fillStyle = ink;
    ctx.fillRect(29, 44, 390, 56);
    ctx.fillStyle = '#f5edd6';
    ctx.font = 'bold 25px Arial';
    ctx.fillText(title, 45, 80);
    ctx.font = 'bold 13px monospace';
    ctx.fillText('T / 0' + (index + 2), 352, 77);
    ctx.fillStyle = ink;
    ctx.fillText('THALASSA', 30, 31);
    ctx.fillText('STATION SERVICES', 294, 31);
    ctx.fillRect(29, 111, 390, 2);
    ctx.fillRect(29, 586, 390, 2);
    ctx.font = '12px monospace';
    ctx.fillText('ADMINISTRATION     /     FORM  0' + (index + 2), 30, 607);
    ctx.fillText('01 / 01', 356, 607);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#718884';
    if (index === 3) {
      ctx.font = 'bold 14px Arial';
      ctx.fillText('PLEASE SIGN IN AND WAIT TO BE CALLED', 30, 138);
      ctx.fillText('TIME', 42, 177);
      ctx.fillText('NAME', 114, 177);
      ctx.fillText('REASON FOR VISIT', 247, 177);
      ctx.strokeRect(29, 156, 390, 385);
      for (const x of [101, 236]) ctx.fillRect(x, 156, 1.5, 385);
      for (let i = 0; i < 10; i++) ctx.fillRect(29, 190 + 35 * i, 390, 1);
      const entries = registers.get(register ?? '')?.filter(line => /^\d\d:\d\d/.test(line)) ?? [];
      for (const [row, line] of entries.slice(0, 10).entries()) {
        const [time, name, reason] = line.split('·').map(part => part.trim());
        ctx.save();
        ctx.translate(0, 214 + 35 * row);
        ctx.rotate(rng.range(-0.01, 0.01));
        ctx.fillStyle = row % 3 === 2 ? '#403c42' : '#213f72';
        ctx.font = 'italic 16px Georgia';
        ctx.fillText(time ?? '', 39, 0, 55);
        ctx.fillText(name ?? '', 109, 0, 119);
        ctx.font = 'italic 14px Georgia';
        ctx.fillText(reason ?? '', 245, 0, 166);
        ctx.restore();
      }
    } else {
      ctx.font = 'bold 13px monospace';
      ctx.fillText('DEPT. ______________     DATE ___________', 30, 141);
      for (let row = 0; row < 3; row++) {
        const y = 163 + 123 * row;
        ctx.strokeRect(30, y, 389, 107);
        ctx.fillStyle = ink;
        ctx.fillText(['01   REFERENCE', '02   DETAILS', '03   ACTION'][row]!, 43, y + 20);
        ctx.fillStyle = '#5c6261';
        for (let line = 0; line < 5; line++) {
          const stop = line === 4 ? rng.range(183, 350) : 389;
          for (let x = 44; x < stop;) {
            const width = rng.range(9, 46);
            ctx.fillRect(x, y + 34 + line * 13, Math.min(width, 403 - x), rng.range(2, 4.5));
            x += width + rng.range(5, 10);
          }
        }
      }
      ctx.translate(313, 510);
      ctx.rotate(-0.18 - 0.07 * index);
      ctx.lineWidth = 4;
      ctx.strokeStyle = ctx.fillStyle = 'rgba(147,47,26,0.86)';
      ctx.strokeRect(-76, -22, 152, 44);
      ctx.font = 'bold 23px monospace';
      ctx.fillText(index === 2 ? 'RECEIVED' : 'FILE COPY', -62, 8);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const printed = new THREE.MeshStandardMaterial({ map, roughness: 0.89 });
  printed.name = register || 'station-forms';
  stocks.set(key, printed);
  return printed;
}

/** Flex the outer corners of the page without lifting the bound edge from the clip. */
function sheet(pb: PieceBuilder, index: number, frame: THREE.Matrix4, bound = false, register?: string) {
  const g = new THREE.PlaneGeometry(bound ? 0.201 : 0.21, bound ? 0.278 : 0.297, 10, 14);
  const p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const curl = Math.max(0, (index % 2 ? u : 1 - u) - v - 0.56);
    const ripple = Math.sin(12 * u + 4 * v + index) * 0.00045;
    // Only the outermost page can turn up above its neighbours.
    const lift = bound ? 0.024 : index === 0 ? 0.052 : 0.002;
    p.setZ(i, lift * curl ** 2 + ripple);
    if (!register) uv.setXY(i, (index + u) / 3, v);
  }
  g.computeVertexNormals();
  pb.add(g, printedStock(register), frame);
}

export function looseForms(pb: PieceBuilder) {
  sheet(pb, 1, at(-0.07, 0.001, -0.02, -PI / 2, 0.35));
  sheet(pb, 2, at(0.09, 0.0025, 0.03, -PI / 2, -0.28));
  sheet(pb, 0, at(0, 0.004, 0, -PI / 2, 0.06));
}

function pencil(pb: PieceBuilder) {
  const frame = at(-0.146, 0.0044, 0.031, PI / 2, 0.12);
  const section = (start: number, end: number, r1: number, r2: number, mat: THREE.Material, sides = 10) => {
    pb.add(new THREE.CylinderGeometry(r2, r1, end - start, sides), mat, frame.clone().multiply(at(0, (start + end) / 2, 0)));
  };
  section(-0.09, -0.082, 0.004, 0.004, eraser);
  section(-0.082, -0.07, 0.0045, 0.0045, steel);
  section(-0.07, 0.066, 0.0043, 0.0043, lacquer, 6);
  section(0.066, 0.08, 0.0043, 0.0011, edge, 6);
  section(0.08, 0.084, 0.0011, 0.00025, graphite);
}

/** Clip and paper stack for forms that supply their own top sheet. */
export function clipboardBacking(pb: PieceBuilder) {
  pb.add(plate(0.226, 0.316, 0.006, 0.011, 0.002), backing, at(0, 0.003, 0, -PI / 2));
  pb.add(rounded(0.204, 0.003, 0.281, 0.001, 1), edge, at(0, 0.0074, 0.006));
  pb.add(rounded(0.202, 0.0015, 0.279, 0.0007, 1), paper, at(0, 0.009, 0.006, 0, -0.01));
  // Rolled spring, two pivot rivets and a bent wire grip over the pressure plate.
  pb.add(rounded(0.105, 0.005, 0.032, 0.002, 1), oxide, at(0, 0.01, -0.141));
  pb.add(rounded(0.088, 0.004, 0.026, 0.002, 1), steel, at(0, 0.014, -0.128, 0.1));
  pb.add(cylinderBetween(V(-0.044, 0.016, -0.14), V(0.044, 0.016, -0.14), 0.004), steel);
  for (const s of [-1, 1]) {
    pb.add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), steel, at(s * 0.046, 0.013, -0.149));
    pb.add(rounded(0.014, 0.005, 0.006, 0.002, 1), backing, at(s * 0.036, 0.013, -0.115));
  }
  const grip = new THREE.CatmullRomCurve3([V(-0.025, 0.017, -0.14), V(-0.023, 0.023, -0.153),
    V(-0.016, 0.024, -0.155), V(0.016, 0.024, -0.155), V(0.023, 0.023, -0.153), V(0.025, 0.017, -0.14)]);
  pb.add(new THREE.TubeGeometry(grip, 18, 0.0018, 6), steel);
}

export function clipboard(pb: PieceBuilder, register?: string) {
  clipboardBacking(pb);
  sheet(pb, 0, at(0, 0.0106, 0.006, -PI / 2), true, register);
  if (register) pencil(pb);
}
