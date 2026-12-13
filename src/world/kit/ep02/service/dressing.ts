import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import { pipe, rounded } from '../../geom.ts';
import { cupboards } from './cupboards.ts';

function print(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// One continuous strip in plan. Heavy scuffing at the pivot into the post.
export function route() {
  const map = print(512, 4096, ctx => {
    ctx.strokeStyle = '#efbd57';
    ctx.lineWidth = 36;
    ctx.beginPath();
    ctx.moveTo(376, 4096);
    ctx.lineTo(376, 592);
    ctx.quadraticCurveTo(376, 240, 24, 240);
    ctx.lineTo(0, 240);
    ctx.stroke();
    const rng = new Rng('W6 turn');
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9400; i++) {
      const x = rng.next() * 512;
      const y = rng.next() ** 1.55 * 4096;
      ctx.fillStyle = 'rgba(0,0,0,' + (0.25 + rng.next() * 0.75) + ')';
      ctx.fillRect(x, y, rng.next() ** 3 * 18 + 1, rng.next() ** 3 * 26 + 1);
    }
  });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 10.24), new THREE.MeshStandardMaterial({
    map, roughness: 0.53, transparent: true, opacity: 0.88, depthWrite: false,
  }));
  line.rotation.x = -Math.PI / 2;
  line.position.set(70.91, 0.005, 56.52);
  return line;
}

export function dressing(m: Materials) {
  const group = cupboards(m);
  group.add(route());
  const metal = m.steelDark;
  const brass = m.steelBrushed.clone();
  brass.color.set(0xcd8558);
  brass.metalness = 0.58;
  const enamel = m.paintBone.clone();
  enamel.color.set(0x6a847c);
  enamel.metalness = 0.18;
  const skirt = m.paintDark.clone();
  skirt.color.set(0x496663);
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    const part = new THREE.Mesh(r ? rounded(w, h, d, r, 1) : new THREE.BoxGeometry(w, h, d), mat);
    part.position.set(x, y, z);
    group.add(part);
    return part;
  }
  function tube(mat: THREE.Material, radius: number, ...points: [number, number, number][]) {
    group.add(new THREE.Mesh(pipe(points.map(p => new THREE.Vector3(...p)), radius, 1, 10), mat));
  }

  // West run, interrupted by the Comms frame. East run ends at W1's glass.
  for (const x of [70.13, 73.87]) {
    box(enamel, x, 1.6, 58, 0.24, 3.3, 8);
    const side = x < 72 ? 1 : -1;
    box(skirt, x + side * 0.12, 0.42, 58, 0.024, 0.84, 8);
    box(m.steelBrushed, x + side * 0.14, 0.09, 58, 0.04, 0.18, 8);
    box(metal, x + side * 0.125, 2.44, 58, 0.028, 0.035, 8);
    for (const z of [54.04, 56, 58, 60, 61.69]) {
      box(metal, x + side * 0.13, 1.6, z, 0.03, 3.2, 0.025);
    }
  }
  {
    const deck = m.concretePainted.clone();
    deck.color.set(0x697070);
    deck.roughness = 0.62;
    deck.metalness = 0.1;
    box(deck, 72, -0.06, 56, 4, 0.12, 12);
    box(metal, 72, 3.26, 56, 4, 0.12, 12);
    for (const z of [50.48, 52.6, 54.11, 56.08, 58, 59.9, 61.54]) {
      box(metal, 72, 3.118, z, 3.58, 0.16, 0.09);
      box(m.steelBrushed, 72, 3.04, z, 3.58, 0.016, 0.13);
    }
  }
  // Offset ladder tray, dark feeder cables visible between its crossbars.
  for (const x of [72.76, 73.23]) box(metal, x, 2.886, 56.10, 0.034, 0.125, 8.82);
  for (let i = 0; i < 59; i++) box(m.steelBrushed, 73, 2.835, 51.76 + 0.15 * i, 0.46, 0.035, 0.064);
  // Turn the feeds up into the soffit above the full-height two-line return sign.
  for (let i = 0; i < 5; i++) {
    const x = 72.82 + i * 0.085;
    tube(i === 1 ? brass : m.cable, 0.036, [x, 2.89, 51.7], [x, 2.89, 60.36], [x, 2.91, 60.46],
      [x, 2.99, 60.54], [x, 3.18, 60.54]);
  }
  for (const z of [51.84, 54.25, 57.24, 59.68, 60.26]) {
    box(metal, 73, 2.805, z, 0.62, 0.036, 0.062);
    for (const x of [72.71, 73.29]) box(m.steelBrushed, x, 3, z, 0.016, 0.4, 0.016);
  }
  for (const x of [70.55, 70.73]) {
    tube(brass, 0.062, [x, 2.85, 50.22], [x, 2.85, 60.25], [x, 2.88, 60.4],
      [x, 2.99, 60.5], [x, 3.18, 60.5]);
    for (const z of [51.28, 54.11, 56.08, 58, 60.11]) {
      box(metal, x, 2.95, z, 0.16, 0.09, 0.07);
      group.add(new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.013, 6, 16).translate(x, 2.85, z), m.steelBrushed));
    }
  }
  for (const z of [54.18, 54.28, 58.67, 58.76, 58.85, 60.87]) {
    tube(brass, 0.024, [70.34, 0, z], [70.34, 0.9, z], [70.34, 1.1, z], [70.4, 1.29, z],
      [70.4, 1.6, z], [70.4, 2.56, z], [70.43, 2.68, z], [70.56, 2.74, z], [70.74, 2.74, z]);
    for (const y of [0.29, 0.97, 1.51, 2.32]) box(metal, 70.34, y, z, y < 1 ? 0.093 : 0.205, 0.042, 0.074);
  }
  // Junction boxes and supply drops beside the dispatch bulkhead.
  for (const x of [70.51, 70.61, 70.71]) {
    tube(brass, 0.023, [x, 0, 50.38], [x, 2.15, 50.38], [x, 2.49, 50.38], [x + 0.11, 2.59, 50.38], [71, 2.6, 50.38]);
  }
  box(metal, 70.56, 1.28, 50.42, 0.35, 0.48, 0.19, 0.025);
  box(enamel, 70.56, 1.28, 50.525, 0.31, 0.44, 0.035, 0.018);

  const bulb = new THREE.MeshStandardMaterial({ emissive: 0xffa649, emissiveIntensity: 1.7 });
  box(metal, 72, 3.025, 50.39, 0.37, 0.15, 0.18, 0.03);
  box(bulb, 72, 3.022, 50.49, 0.29, 0.074, 0.045, 0.021);
  for (let i = -2; i <= 2; i++) box(metal, 72 + i * 0.06, 3.022, 50.52, 0.009, 0.1, 0.016);

  function plaque(text: string, x: number, y: number, z: number, yaw: number, width: number) {
    const map = print(1024, 152, ctx => {
      ctx.fillStyle = '#0d2928';
      ctx.fillRect(0, 0, 1024, 152);
      ctx.strokeStyle = ctx.fillStyle = '#eddfbc';
      ctx.lineWidth = 4;
      ctx.strokeRect(5, 5, 1014, 142);
      ctx.font = 'bold 102px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(text, 512, 112, 922);
      for (const u of [24, 1000]) for (const v of [24, 128]) ctx.fillRect(u - 5, v - 5, 10, 10);
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 152 / 1024),
      new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.23, roughness: 0.79 }));
    plate.rotation.y = yaw;
    plate.position.set(x, y, z);
    group.add(plate);
    box(metal, x - 0.023 * Math.sin(yaw), y, z - 0.023 * Math.cos(yaw), width + 0.02, width * 152 / 1024 + 0.02, 0.035, 0.012).rotation.y = yaw;
  }
  plaque('SECTOR COMMS', 70.38, 2.69, 52, Math.PI / 2, 1.99);
  plaque('DECONTAMINATION', 72, 2.71, 50.38, 0, 2.18);
  plaque('←  SECTOR COMMS', 70.38, 1.68, 56.95, Math.PI / 2, 1.36);
  return group;
}
