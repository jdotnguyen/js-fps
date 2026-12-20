import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { canvasTex } from './conservatory.ts';

type Brush = CanvasRenderingContext2D;

/** Each branch of a frond has its own spine and alternating pairs of leaflets. */
export function fernMaterial(): THREE.MeshStandardMaterial {
  const rng = new Rng('cons:fern');
  const map = canvasTex(512, 1024, c => {
    c.fillStyle = '#90a047';
    c.beginPath();
    c.moveTo(250, 1024);
    c.lineTo(256, 8);
    c.lineTo(262, 1024);
    c.fill();
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      for (const s of [-1, 1]) {
        c.save();
        c.translate(256, 961 - t * 933 + s * 6);
        c.scale(s, 1);
        c.rotate(-.29 - .63 * t + rng.range(-.09, .09));
        const length = (1 - t) ** .47 * rng.range(216, 259);
        const count = Math.ceil(length / 12);
        const rib = (x: number) => -19 * Math.sin(Math.PI * x / length);
        const green = c.createLinearGradient(0, 0, length, 0);
        green.addColorStop(0, '#174422');
        green.addColorStop(.52, rng.pick(['#57812c', '#436824', '#416c33']));
        green.addColorStop(1, '#a4b840');
        for (const side of [-1, 1]) {
          c.fillStyle = green;
          for (let j = 0; j < count; j++) {
            const u = j / count, x = u * length;
            const w = side * (6 + 21 * Math.sin(Math.PI * (.14 + u * .86))) * (1 - .45 * t);
            const tip = Math.min(length, x + rng.range(12, 25));
            c.beginPath();
            c.moveTo(x - 3, rib(x));
            c.quadraticCurveTo(x + 1, rib(x) + w * .72, tip, rib(tip) + w);
            c.quadraticCurveTo(tip - 2, rib(tip) + w * .45, x + 10, rib(x + 10));
            c.fill();
            c.lineWidth = .95;
            c.strokeStyle = '#e7f48070';
            c.beginPath();
            c.moveTo(x + 4, rib(x + 4));
            c.lineTo(tip, rib(tip) + w);
            c.stroke();
          }
        }
        c.lineWidth = 2.6;
        c.strokeStyle = '#93a447';
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(length * .5, -38, length, 0);
        c.stroke();
        c.restore();
      }
    }
  });
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({
    name: 'cons_fern', color: 0xcbdab0, roughness: .66, map, alphaTest: .32, side: THREE.DoubleSide,
    emissiveMap: map, emissive: 0xa4bc52, emissiveIntensity: .11,
  });
}

// Four cells share one cutout material. The mesh supplies the pigment, fold,
// lighting and growth direction. The map carries the edges and fine detail.
export const cell = { leaf: 0, petal: 1, floret: 2, cover: 3 } as const;

function blade(c: Brush, rng: Rng, petal: boolean): void {
  const shade = c.createLinearGradient(0, 0, 256, 0);
  shade.addColorStop(0, '#fffde7');
  shade.addColorStop(.09, petal ? '#ffdea5' : '#c7cbb1');
  shade.addColorStop(.48, petal ? '#ffbf75' : '#979d89');
  shade.addColorStop(.5, '#ffffc8');
  shade.addColorStop(.53, petal ? '#ffde93' : '#b0b493');
  shade.addColorStop(.93, petal ? '#fff2dc' : '#e0e2c8');
  shade.addColorStop(1, '#fffde7');
  c.fillStyle = shade;
  c.beginPath();
  for (const side of [1, -1]) {
    for (let j = 0; j <= 100; j++) {
      const t = side > 0 ? j / 100 : 1 - j / 100;
      const width = 120 * Math.pow(Math.sin(Math.PI * t), petal ? .44 : .68);
      c.lineTo(128 + side * width * rng.range(.96, 1.02), 252 - t * 248);
    }
  }
  c.closePath();
  c.fill();
  c.clip();
  for (let i = 0; i < 120; i++) {
    c.beginPath();
    const x = i * 2.14 + rng.range(-1, 1);
    if (petal) {
      c.moveTo(128, 252);
      c.quadraticCurveTo(x, 172, x, 0);
    } else {
      const y = i * 2.3;
      c.moveTo(128, y);
      const edge = i % 2 ? 0 : 256;
      c.quadraticCurveTo((edge + 128) * .5, y - 10, edge, y - 55);
    }
    c.strokeStyle = i % 5 < 2 ? '#ffffd457' : '#38302235';
    c.lineWidth = rng.range(.4, 1.65);
    c.stroke();
  }
  for (let j = 0; j < (petal ? 66 : 440); j++) {
    c.fillStyle = petal ? '#64131dd6' : '#2529004d';
    c.beginPath();
    c.ellipse(rng.range(16, 240), petal ? rng.range(103, 191) : rng.range(0, 256),
      rng.range(.3, petal ? 2.9 : 1.6), rng.range(1, petal ? 4.5 : 3), 0, 0, Math.PI * 2);
    c.fill();
  }
}

function floret(c: Brush): void {
  c.translate(128, 128);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    const g = c.createLinearGradient(0, 0, 0, -117);
    g.addColorStop(0, '#777a50');
    g.addColorStop(.4, '#d7c6bc');
    g.addColorStop(1, '#fffefa');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-3, 7);
    c.bezierCurveTo(-68, -50, -65, -105, -5, -117);
    c.bezierCurveTo(67, -103, 61, -37, -3, 7);
    c.fill();
    for (let j = -3; j <= 3; j++) {
      c.strokeStyle = '#fffaf28c';
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(j * 8, -45, j * 13, -96 + Math.abs(j) * 6);
      c.stroke();
    }
  }
  c.fillStyle = '#ffdd63';
  c.beginPath();
  c.arc(0, 0, 13, 0, Math.PI * 2);
  c.fill();
}

function undergrowth(c: Brush, rng: Rng): void {
  for (let i = 0; i < 22; i++) {
    const x = rng.range(20, 236), y = rng.range(23, 156);
    const start = 128 + (x - 128) * .62;
    c.lineWidth = 2;
    c.strokeStyle = '#dbdb97';
    c.beginPath();
    c.moveTo(start, 256);
    c.quadraticCurveTo(start, y + 24, x, y);
    c.stroke();
    for (let j = 0; j < 6; j++) {
      const t = j / 6, s = j % 2 ? 1 : -1;
      const u = start + (x - start) * (1 - t) ** 2;
      const v = y + 48 * t * (1 - t) + (256 - y) * t * t;
      c.fillStyle = rng.pick(['#b7c18f', '#e6e7a5', '#939e78', '#f2f6c9']);
      c.beginPath();
      c.ellipse(u + s * 6, v - 5, 11, 6, -s * .64, 0, Math.PI * 2);
      c.fill();
    }
  }
}

export function borderMaterial(): THREE.MeshStandardMaterial {
  const rng = new Rng('cons:border-map');
  const map = canvasTex(512, 512, c => {
    for (const tile of Object.values(cell)) {
      c.save();
      c.translate((tile % 2) * 256, Math.floor(tile / 2) * 256);
      c.beginPath();
      c.rect(3, 3, 250, 250);
      c.clip();
      if (tile === cell.floret) floret(c);
      else if (tile === cell.cover) undergrowth(c, rng);
      else blade(c, rng, tile === cell.petal);
      c.restore();
    }
  }, [255, 255, 255]);
  map.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    name: 'cons_border', vertexColors: true, side: THREE.DoubleSide, map, alphaTest: .35, roughness: .71,
  });
  mat.defines = { ...mat.defines, GARDEN_BORDER: 1 };
  return mat;
}
