import * as THREE from 'three';
import { at } from './geom.ts';
import type { PieceBuilder } from './types.ts';

// Decals and legends share a single non-repeating texture through the room merge.
const regions = {
  sign: [0, 0, 768, 128],
  tag: [768, 0, 256, 128],
  pad: [0, 128, 448, 608],
  note: [448, 128, 256, 256],
  dial: [704, 128, 320, 112],
  brand: [704, 240, 320, 96],
  vents: [704, 336, 320, 112],
  labels: [448, 448, 576, 288],
  keys: [0, 736, 768, 288],
  phone: [768, 736, 256, 288],
} as const;

export const keyRows = [
  ['ESC', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'DEL'],
  ['TAB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '←'],
  ['↑', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':', 'RET'],
  ['CTL', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'REL'],
];
let sheet: THREE.MeshStandardMaterial | undefined;
function ink() {
  if (sheet) return sheet;
  if (typeof document === 'undefined') return sheet = new THREE.MeshStandardMaterial({ color: 0xc3b898 });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  const forest = '#143638', ivory = '#eedfb5', navy = '#283242';
  function block(id: keyof typeof regions, bg: string) {
    const [x, y, w, h] = regions[id];
    c.setTransform(1, 0, 0, 1, x, y);
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.lineWidth = 2;
  }
  function text(s: string, x: number, y: number, font: string, color: string) {
    c.fillStyle = color;
    c.font = font;
    c.fillText(s, x, y);
  }
  block('sign', forest);
  c.strokeStyle = '#dfb578';
  c.strokeRect(10, 10, 748, 108);
  c.textAlign = 'center';
  text('R E C E P T I O N', 384, 88, 'bold 69px Georgia', ivory);
  block('tag', '#cabe9d');
  text('TAG   /   CRT-8', 12, 35, 'bold 24px monospace', forest);
  for (let i = 0; i < 54; i++) c.fillRect(14 + i * 4.2, 48, 1 + i % 3, 42);
  text('SN 70-218-04', 12, 115, '21px monospace', forest);
  block('pad', '#f3deb0');
  c.fillStyle = forest;
  c.fillRect(0, 24, 448, 75);
  text('THALASSA', 23, 65, 'bold 33px Georgia', ivory);
  text('CALL LOG', 292, 65, 'bold 27px monospace', ivory);
  text('TIME       EXT.       MESSAGE', 28, 135, 'bold 21px monospace', forest);
  c.fillStyle = '#997f5f';
  for (let i = 0; i < 10; i++) c.fillRect(21, 148 + 47 * i, 408, 1.6);
  for (const x of [114, 204]) c.fillRect(x, 148, 1.4, 423);
  c.rotate(-0.018);
  for (const [i, row] of [['08:15', '12', 'Confirm list'], ['08:40', '03', 'Relay audit'], ['09:00', '01', 'Board call'], ['09:15', '09', 'Hold all calls']].entries()) {
    for (const [j, item] of row.entries()) text(item, [29, 139, 215][j]!, 185 + 47 * i, 'italic 28px cursive', navy);
  }
  c.strokeStyle = '#a64e34';
  c.beginPath(); c.ellipse(305, 315, 110, 21, -0.04, 0, 2 * Math.PI); c.stroke();
  block('note', '#f6da70');
  c.fillStyle = '#e6c269'; c.fillRect(0, 0, 256, 40);
  c.rotate(-0.07);
  text('No walk-ins', 17, 105, 'italic bold 39px cursive', navy);
  text('after 09:00', 23, 166, 'italic 38px cursive', navy);
  c.fillRect(27, 179, 170, 3);
  block('dial', '#a1af86');
  text('EXT    09', 17, 59, 'bold 52px monospace', '#1b342b');
  text('STATION    LINE  1', 18, 93, 'bold 23px monospace', forest);
  block('brand', forest);
  text('THALASSA', 22, 66, 'bold 50px Georgia', ivory);
  block('vents', '#dfcda7');
  text('POWER    BRIGHT     TUNE', 13, 71, 'bold 20px monospace', forest);
  block('labels', ivory);
  c.textAlign = 'center';
  for (const [i, label] of ['INCOMING', 'ROUTING', 'ARCHIVE', 'OUTGOING', 'RECORDS', 'SUPPLIES'].entries()) {
    text(label, 144 + (i % 2) * 288, 61 + Math.floor(i / 2) * 96, 'bold 36px monospace', forest);
  }
  block('keys', ivory);
  c.textAlign = 'center';
  for (const [i, row] of keyRows.entries()) for (const [j, key] of row.entries()) {
    const x = j * 64, y = i * 72;
    c.fillStyle = key === 'REL' ? '#df6534' : j === 0 || j === 11 ? '#a3997d' : ivory;
    c.fillRect(x, y, 64, 72);
    text(key, x + 32, y + (key.length > 1 ? 43 : 50), key.length > 1 ? 'bold 21px monospace' : 'bold 39px monospace', '#231e19');
  }
  block('phone', '#344345');
  c.textAlign = 'center';
  for (const [i, k] of [...'123456789*0#'].entries()) text(k, (i % 3 + 0.5) * 256 / 3, Math.floor(i / 3) * 72 + 53, 'bold 48px sans-serif', ivory);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return sheet = new THREE.MeshStandardMaterial({ map, roughness: 0.73 });
}

export function decal(b: PieceBuilder, id: keyof typeof regions, width: number, height: number,
  frame: THREE.Matrix4, cell = 0, cols = 1, rows = 1) {
  const [x, y, w, h] = regions[id];
  const g = new THREE.PlaneGeometry(width, height);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = x + cell % cols * w / cols + 2 + uv.getX(i) * (w / cols - 4);
    const v = y + Math.floor(cell / cols) * h / rows + 2 + (1 - uv.getY(i)) * (h / rows - 4);
    uv.setXY(i, u / 1024, 1 - v / 1024);
  }
  b.add(g, ink(), frame);
}

export const onTop = (x: number, y: number, z: number) => at(x, y, z, -Math.PI / 2, Math.PI);
