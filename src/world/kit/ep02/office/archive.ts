import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { display, fittings, piece } from '../../researchBay.ts';
import { numParam, strParam } from '../../types.ts';
import { amber, brass, coat, copper, dark, half, iron, linen, nickel, paint, parchment, print, wear } from './finishes.ts';

const cloth = [0x263a4c, 0x394d53, 0x476a61, 0x84664a, 0x833c2e, 0x4c595f].map(c => paint(c, 0.65));
const casing = paint(0x857660);
const jack = paint(0x171512);
const lead = paint(0xc46c27);

// The order is read from the floor up. Each bay has a different store of
// parts, and doubles as a handrail along the heavy equipment side.
const inventories: Record<string, string[]> = {
  receiver: ['trunk', 'case', 'scope', 'loops', 'radio'],
  leads: ['loops', 'trunk', 'radio', 'loops', 'case'],
  logs: ['case', 'books', 'books', 'case', 'books'],
  files: ['trunk', 'books', 'radio', 'books', 'case'],
  spares: ['trunk', 'case', 'loops', 'radio', 'books'],
  drives: ['case', 'radio', 'books', 'case', 'radio'],
  rear: ['trunk', 'loops', 'case', 'books', 'radio'],
  sill: ['books', 'case'],
};

export const archive = piece('office_archive', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const rack = coat(m.paintBone, 0x556e70);
  const variant = strParam(p, 'stock', 'logs');
  const stock = inventories[variant]!;
  const width = numParam(p, 'width', 0.97);
  const sill = variant === 'sill';
  const h = 0.14 + stock.length * 0.437;
  const lip = width / 2 - 0.026;
  const mat = sill ? m.woodPanel : rack;
  for (const x of [-lip, lip]) {
    for (const z of [-0.194, 0.194]) {
      box(mat, 0.049, h, 0.039, x, h / 2, z);
      box(iron, 0.062, 0.06, 0.063, x, 0.03, z);
    }
    if (sill) continue;
    for (let j = 1; j < 29; j++) box(dark, 0.011, 0.022, 0.004, x, 0.08 * j, -0.215);
    wear(pb, rng, h, at(x - 0.023, h / 2, -0.217, 0, Math.PI, half));
  }
  if (sill) box(m.woodPanel, width - 0.04, h - 0.08, 0.04, 0, h / 2, 0.184);
  const drawer = (y: number, size: number, width: number, x: number, color: THREE.Material) => {
    pb.add(rounded(width, size, 0.32, 0.019, 1), color, at(x, y + size / 2, -0.013));
    box(iron, width + 0.004, 0.015, 0.333, x, y + size * 0.69, -0.014);
    for (const s of [-1, 1]) {
      box(nickel, 0.035, 0.071, 0.016, x + s * width * 0.37, y + size * 0.68, -0.186);
      box(dark, 0.02, 0.04, 0.008, x + s * width * 0.37, y + size * 0.66, -0.198);
    }
    box(nickel, 0.13, 0.038, 0.006, x, y + size * 0.43, -0.176);
    box(linen, 0.096, 0.024, 0.006, x, y + size * 0.43, -0.181);
    box(dark, 0.06, 0.004, 0.006, x, y + size * 0.44, -0.185);
  };
  for (let row = 0; row <= stock.length; row++) {
    const y = 0.11 + row * 0.437;
    box(mat, width - 0.008, 0.04, 0.414, 0, y - 0.02, 0);
    wear(pb, rng, width - 0.097, at(0, y - 0.013, -0.209, 0, Math.PI));
    for (const x of [-lip, lip]) {
      pb.add(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 6), nickel, at(x, y - 0.02, -0.218, half));
    }
    switch (stock[row]) {
      case 'loops':
        for (const s of [-1, 1]) {
          const u = s * width * 0.198;
          rod(u, y + 0.34, 0.182, u, y + 0.34, -0.192, 0.014, brass);
          for (let i = 0; i < 5; i++) {
            const geo = new THREE.TorusGeometry(0.112 + i * 0.003, 0.012, 5, 20);
            geo.scale(1, 1.34, 1);
            pb.add(geo, s > 0 && i > 2 ? lead : jack, at(u, y + 0.19, -0.072 - i * 0.023, 0, 0, i * 0.058));
          }
          rod(u - 0.12, y + 0.19, -0.15, u - 0.096, y + 0.046, -0.22, 0.009, jack);
          box(brass, 0.024, 0.041, 0.021, u - 0.096, y + 0.03, -0.22);
        }
        break;
      case 'radio':
      case 'scope': {
        const scope = stock[row] === 'scope';
        const w = width * 0.78;
        pb.add(rounded(w, 0.321, 0.342, 0.028, 1), iron, at(0, y + 0.17, -0.012));
        box(casing, w - 0.03, 0.283, 0.021, 0, y + 0.169, -0.186);
        for (const s of [-1, 1]) {
          const x = s * (w / 2 - 0.036);
          rod(x, y + 0.064, -0.241, x, y + 0.267, -0.241, 0.009, nickel);
          for (const dy of [0.064, 0.267]) rod(x, y + dy, -0.241, x, y + dy, -0.183, 0.009, nickel);
        }
        if (scope) {
          pb.add(rounded(0.396, 0.247, 0.043, 0.021, 1), dark, at(0.058, y + 0.171, -0.209));
          pb.add(new THREE.PlaneGeometry(0.354, 0.216), display(0), at(0.058, y + 0.171, -0.233, 0, Math.PI));
        } else {
          for (let j = 0; j < 4; j++) {
            const x = w * (0.284 - j * 0.16);
            box(iron, 0.081, 0.088, 0.021, x, y + 0.217, -0.206);
            box(j === 0 ? parchment : rng.chance(0.74) ? amber : dark, 0.064, 0.05, 0.023, x, y + 0.223, -0.211);
            box(nickel, 0.052, 0.006, 0.008, x, y + 0.165, -0.205);
            rod(x, y + 0.099, -0.191, x, y + 0.099, -0.228, 0.026, dark);
          }
        }
        for (const dy of [0.096, 0.175, 0.245]) {
          rod(-w * 0.34, y + dy, -0.19, -w * 0.34, y + dy, -0.236, 0.031, iron);
          box(nickel, 0.004, 0.014, 0.004, -w * 0.34, y + dy + 0.016, -0.237);
        }
        break;
      }
      case 'trunk':
        drawer(y, 0.312, width * 0.8, 0, rng.pick([rack, iron, m.woodPanel]));
        break;
      case 'case':
        for (let j = 0; j < 2; j++) {
          const x = (j === 0 ? 1 : -1) * width * 0.218;
          drawer(y, 0.165, 0.384 * width, x, j ? casing : m.steelBrushed);
          if (rng.chance(0.69)) drawer(y + 0.165, 0.131, 0.346 * width, x, iron);
        }
        break;
      case 'books': {
        const colour = rng.pick(cloth);
        for (let x = -lip + 0.081; x < lip - 0.071; x += 0.089) {
          const ht = rng.range(0.289, 0.371), z = rng.range(-0.031, 0.008);
          box(rng.chance(0.64) ? colour : rng.pick(cloth), 0.086, ht, 0.254, x, y + ht / 2, z);
          box(linen, 0.063, ht * 0.58, 0.006, x, y + ht * 0.632, z - 0.129);
          box(dark, rng.range(0.016, 0.053), 0.008, 0.003, x, y + ht * 0.78, z - 0.133);
          box(copper, 0.056, 0.009, 0.003, x, y + ht * 0.42, z - 0.133);
          rod(x, y + 0.062, z - 0.125, x, y + 0.062, z - 0.135, 0.015, dark);
        }
        break;
      }
    }
  }
  if (sill) {
    box(m.woodPanel, width + 0.05, 0.039, 0.47, 0, h, 0);
    for (let j = 0; j < 3; j++) pb.add(rounded(0.285, 0.048, 0.193, 0.006, 1), cloth[j]!, at(-0.22, h + 0.044 + 0.048 * j, 0, 0, j * 0.17));
    drawer(h + 0.02, 0.154, 0.357, 0.23, m.steelBrushed);
  } else if (variant !== 'logs') {
    drawer(h - 0.03, 0.18, width * 0.56, rng.range(-0.12, 0.12), rng.pick([m.steelScratched, iron, casing]));
  }
  pb.solidC(0, h / 2, 0, width, h, 0.43, 'metal');
});

export const clock = piece('office_clock', (pb, m) => {
  const { rod } = fittings(pb, m);
  rod(0, 0, 0, 0, 0, -0.072, 0.353, iron);
  pb.add(new THREE.TorusGeometry(0.324, 0.018, 7, 48), brass, at(0, 0, -0.07));
  const dial = print(384, 384, g => {
    g.fillStyle = '#f3dfba';
    g.fillRect(0, 0, 384, 384);
    g.fillStyle = '#251b14';
    g.font = 'bold 34px Georgia';
    g.textAlign = 'center';
    for (let i = 0; i < 60; i++) {
      const a = i * Math.PI / 30;
      if (!(i % 5)) g.fillText(String(i ? i / 5 : 12), 192 + Math.sin(a) * 139, 203 - Math.cos(a) * 139);
      g.save();
      g.translate(192, 192);
      g.rotate(a);
      g.fillRect(-1.5, -184, 3, i % 5 ? 7 : 13);
      g.restore();
    }
  });
  pb.add(new THREE.CircleGeometry(0.314, 48), dial, at(0, 0, -0.074, 0, Math.PI));
  rod(0, 0, -0.078, 0.198, 0.138, -0.078, 0.009, dark);
  rod(0, 0, -0.08, -0.139, -0.108, -0.08, 0.013, dark);
  rod(0, 0, -0.082, 0, 0, -0.104, 0.026, copper);
});
