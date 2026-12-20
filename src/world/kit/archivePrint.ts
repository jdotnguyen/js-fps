import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';

// One atlas for all the titles, cloth, page edges and replaceable index cards.
// The spine and its matching cover occupy the same column.
const stock = ['#335d61', '#a84933', '#344e72', '#618277', '#964b36', '#355c5e', '#967953', '#415875',
  '#805036', '#35605f', '#9c4336', '#40546c', '#b58243', '#556b55', '#754240', '#314758'];
const titles = ['DEPTHS', 'SURVEY', 'PUMPS', 'RELAYS', 'STAFF', 'LOGS', 'BERTHS', 'DIVES',
  'OCEANOGRAPHY', 'TIDAL ATLAS', 'MARINE LIFE', 'SIGNAL CODE', 'FIELD NOTES', 'BOTANY', 'NAVIGATION', 'STATION PLANS'];
const cards = ['COMMUNICATIONS', 'SHIFT RECORDS', 'PERSONNEL', 'TRANSFERS', 'MAINTENANCE', 'INVENTORY',
  'DISPATCH', 'OPERATIONS', 'DELIVERIES', 'VISITORS', 'REPORTS', 'ACCOUNTS'];
const brass = '#e9c478', ivory = '#f0dfb8', ink = '#22353a';
const size = 1024;
let printed: THREE.MeshStandardMaterial | undefined;

function draw(c: CanvasRenderingContext2D) {
  const rng = new Rng('archive cloth');
  function fill(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function text(label: string, font: string, color: string, x: number, y: number, width: number) {
    c.font = font;
    c.fillStyle = color;
    c.fillText(label, x, y, width);
  }
  c.textAlign = 'center';
  for (const [i, color] of stock.entries()) {
    c.setTransform(1, 0, 0, 1, i * 64, 0);
    fill(color, 0, 0, 64, 576);
    const shade = c.createLinearGradient(0, 0, 64, 0);
    shade.addColorStop(0, '#00000070');
    shade.addColorStop(0.3, '#ffffff0a');
    shade.addColorStop(0.66, '#ffffff12');
    shade.addColorStop(1, '#00000066');
    c.fillStyle = shade;
    c.fillRect(0, 0, 64, 448);
    if (i < 8) {
      fill(ivory, 7, 37, 50, 243);
      fill(i % 2 ? '#a5462e' : '#1e5256', 8, 46, 48, 33);
      text('T D', 'bold 19px monospace', ivory, 32, 69, 41);
      text('0' + (i + 1), 'bold 29px monospace', ink, 32, 117, 46);
      for (const y of [124, 233, 265]) fill('#966345', 11, y, 42, 2);
      c.save();
      c.translate(24, 179); c.rotate(1.5708);
      text(titles[i]!, 'bold 20px monospace', ink, 0, 0, 91);
      c.restore();
      for (let k = 0; k < 14; k++) fill(ink, 13 + k * 2.8, 239, rng.range(0.7, 2.2), 19);
      fill(ivory, 4, 397, 56, 8);
      fill(brass, 4, 409, 56, 3);
    } else {
      for (const y of [16, 23, 57, 314, 389, 397, 429]) fill(brass, 0, y, 64, 2);
      text('◆', '18px Georgia', brass, 32, 47, 26);
      c.save();
      c.translate(23, 186); c.rotate(Math.PI / 2);
      text(titles[i]!, 'bold 24px Georgia', ivory, 0, 0, 221);
      c.restore();
      text(['I', 'II', 'III', 'IV'][i % 4]!, 'bold 19px Georgia', brass, 32, 351, 41);
      if (i % 3 === 0) {
        fill(ivory, 3, 366, 58, 45);
        text('R-' + i, 'bold 16px monospace', ink, 32, 394, 50);
      }
    }
    // Fold marks and inset tooling on the boards, visible on the fallen books.
    c.strokeStyle = '#e5c1849c';
    c.strokeRect(6, 459, 52, 106);
    c.strokeRect(8, 463, 48, 98);
    text('◆', '15px Georgia', brass, 32, 515, 15);
    for (let k = 0; k < 2600; k++) {
      fill(rng.chance(0.5) ? '#ffdda22c' : '#16090033', rng.next() * 64, rng.next() * 576, 1, rng.range(1, 4));
    }
    for (let k = 0; k < 95; k++) {
      fill('#f0d29960', rng.pick([1, 59]) + rng.next() * 3, rng.next() * 446, 1, rng.range(2, 12));
    }
  }
  c.resetTransform();
  for (let x = 0; x < size; x++) {
    const tone = Math.floor(rng.range(187, 246));
    fill('rgb(' + tone + ',' + (tone - 16) + ',' + (tone - 52) + ')', x, 576, 1, 128);
  }
  for (let i = 0; i < 20; i++) {
    c.setTransform(1, 0, 0, 1, (i % 4) * 256, 704 + Math.floor(i / 4) * 64);
    if (i < 12) {
      fill(ivory, 0, 0, 256, 64);
      fill(i % 3 === 0 ? '#a04832' : '#326161', 7, 6, 45, 52);
      text(String(i + 1).padStart(2, '0'), 'bold 27px monospace', ivory, 29, 41, 39);
      text(cards[i]!, 'bold 24px monospace', ink, 151, 38, 180);
      fill('#ae8861', 64, 46, 174, 2);
    } else if (i < 18) {
      fill('#443228', 0, 0, 256, 64);
      text('SECTION   ' + 'ABCDEF'[i - 12], 'bold 31px Georgia', brass, 128, 43, 216);
    } else {
      fill('#1e3c3d', 0, 0, 256, 64);
      text(i === 18 ? 'THALASSA' : 'RECORDS', 'bold 35px Georgia', ivory, 128, 44, 223);
    }
  }
}

export function archivePrint() {
  if (printed) return printed;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  m.name = 'archive-print';
  m.userData.keepUvs = true;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      m.map = map;
    }
  }
  return printed = m;
}

export function region(g: THREE.BufferGeometry, x: number, y: number, w: number, h: number) {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = x + 2 + uv.getX(i) * (w - 4);
    const v = y + 2 + (1 - uv.getY(i)) * (h - 4);
    uv.setXY(i, u / size, 1 - v / size);
  }
  return g;
}

export function indexCard(w: number, h: number, index: number) {
  return region(new THREE.PlaneGeometry(w, h), (index % 4) * 256, 704 + Math.floor(index / 4) * 64, 256, 64);
}
