import * as THREE from 'three';
import { paintedDecal } from '../../../../render/decals.ts';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam } from '../../types.ts';
import { chips, finishes } from './shell.ts';

const V = THREE.Vector3;

// Bakelite insulators, clips, cable glands and the corrosion front on the
// return. Shares the wheel/hotline pivot and clears the rotating handwheel.
const lock = piece('vault_gate_plant', (pb, m, _p, rng) => {
  const { box, rod, bolt } = fittings(pb, m);
  const { plate, nickel, amber, green } = finishes(m);
  for (const s of [-1, 1]) {
    const x = 1.22 + 0.065 * s;
    for (const a of [1.99, 2.22, 2.56]) {
      rod(x, a, -0.09, x, a + 0.064, -0.09, 0.055, amber);
      rod(x, a + 0.035, -0.09, x, a + 0.046, -0.09, 0.059, nickel);
    }
    for (const a of [0.28, 1.07, 1.82, 2.25, 2.96]) {
      box(plate, 0.251, 0.064, 0.073, -1.22, a, -0.06);
      rod(-x, a - 0.025, -0.082, -x, a + 0.025, -0.082, 0.046, nickel);
    }
    for (const y of [0.28, 1.82]) {
      box(green, 0.192, 0.224, 0.175, -1.256, y, -0.083);
      box(plate, 0.163, 0.211, 0.023, -1.256, y, -0.176);
      for (const dx of [-0.059, 0.059]) bolt(-1.256 + dx, y + s * 0.082, -0.198);
    }
    for (const x of [1.02, 1.15, 1.28, 1.41]) {
      for (const y of [1.24, 1.505]) {
        box(nickel, 0.017, 0.058, 0.031, x + 0.032 * s, y + 0.043, -0.274);
        box(amber, 0.027, 0.047, 0.014, x + 0.022 * s, y - 0.062, -0.302);
        rod(x + 0.042 * s, y - 0.071, -0.292, x + 0.042 * s, y + 0.069, -0.292, 0.005, nickel);
      }
    }
    chips(pb, rng, nickel, 0.601 * s, 0.144, -0.219, 1.818, true, 0.035, 24);
    chips(pb, rng, m.steelScratched, 0.715 * s, 0.164, -0.148, 1.84, true, 0.026, 20);
    for (const y of [0.157, 0.56, 1.52, 2.27]) {
      box(plate, 0.157, 0.043, 0.028, 1.689 * s, y, -0.021);
      bolt(1.689 * s, y, -0.044);
    }
  }
  box(plate, 0.146, 0.23, 0.138, 1.29, 0.418, -0.084);
  rod(1.281, 0.418, -0.095, 1.767, 0.418, -0.095, 0.022, nickel);
  for (const y of [0.434, 1.724]) {
    for (const dy of [-0.072, 0.072]) rod(-0.65, y + dy, -0.263, -0.65, y + dy + 0.025, -0.263, 0.051, nickel);
  }
  for (const s of [-1, 1]) {
    const x = 1.6 * s;
    rod(x, 3.068, -0.182, x, 3.068, -3.335, s < 0 ? 0.115 : 0.062, s < 0 ? plate : amber);
    for (let i = 0; i < 5; i++) {
      const z = -0.29 - i * 0.632;
      rod(x, 3.068, z, x, 3.068, z - 0.061, s < 0 ? 0.128 : 0.076, nickel);
      rod(x, 3.068, z - 0.022, x, 3.068, z - 0.031, s < 0 ? 0.13 : 0.079, m.steelDark);
    }
    rod(-1.738, 3.31, -0.344 + 0.05 * s, 1.736, 3.31, -0.344 + 0.05 * s, 0.035, nickel);
  }
  if (typeof document === 'undefined') return;
  // Vertical condensation paths collect salt along the green waterline.
  const wash = paintedDecal((c, w, h) => {
    for (let i = 0; i < 127; i++) {
      let u = rng.range(0, w);
      const v = rng.range(-0.25, 0.71) * h;
      const len = rng.range(16, 375);
      const width = rng.range(1, 11);
      for (let j = 0; j < len; j += 4) {
        c.fillStyle = i % 3 ? '#36261a' : '#ebdfc1';
        c.globalAlpha = rng.range(0.022, 0.32) * (1 - j / len);
        c.fillRect(u, v + j, width, 5);
        u += rng.range(-0.85, 0.85);
      }
    }
    for (let i = 0; i < 210; i++) {
      const u = rng.range(0, w);
      const v = i % 2 ? h * 0.712 + rng.range(-14, 14) : h - Math.pow(rng.range(0, 1), 1.7) * 181;
      for (let j = 0; j < 21; j++) {
        c.fillStyle = j % 4 ? '#c9b8a2' : '#362314';
        c.globalAlpha = rng.range(0.33, 0.92);
        c.fillRect(u + rng.range(-12, 12), v + rng.range(-18, 18), rng.range(1, 8), rng.range(1, 9));
      }
    }
  }, 1280, 1024, 'perimeter-cast', false);
  pb.add(new THREE.PlaneGeometry(3.47, 2.987), wash, at(0, 1.5, 0.067, 0, Math.PI));
});

// A caged globe above the enamel plate, repeated in the observation room
// above the drawing board. The brass guard stands clear of the globe.
const sconce = piece('vault_globe', (pb, m, p) => {
  const { rod } = fittings(pb, m);
  const { nickel, amber, plate } = finishes(m);
  const globe = new THREE.MeshStandardMaterial({ color: 0x221107, emissive: 0xffac40 });
  const tiny = boolParam(p, 'small', false);
  rod(0, 0, 0, 0, 0, -0.061, 0.156, plate);
  rod(0, 0.106, 0, 0, 0.106, -0.214, 0.044, nickel);
  rod(0, 0.112, -0.172, 0, 0.153, -0.172, 0.115, amber);
  pb.add(rounded(0.155, 0.228, 0.155, 0.069, 3), globe, at(0, -0.017, -0.172));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const x = 0.103 * Math.sin(a), z = 0.103 * Math.cos(a);
    rod(x, 0.121, -0.172 + z, x, -0.099, -0.172 + z, 0.008, plate);
    rod(x, -0.099, -0.172 + z, 0, -0.167, -0.172, 0.008, plate);
  }
  for (const y of [-0.092, 0, 0.093]) pb.add(new THREE.TorusGeometry(0.104, 0.008, 6, 24), plate, at(0, y, -0.172, Math.PI / 2));
  pb.light([0, -0.016, -0.306], 'wall', 0, undefined, {
    embedded: true, emissive: globe, aim: [0, -1, 0.2], cone: tiny ? 71 : 68, fill: true, optics: { penumbra: 0.91 },
  });
});

const board = piece('vault_drawing', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const { plate, nickel, green } = finishes(m);
  for (const x of [-0.784, -0.678]) {
    pb.add(pipe([new V(x, 0, -0.067), new V(x, 2.762, -0.067), new V(x, 3.036, -0.104),
      new V(x, 3.256, -0.307), new V(x, 3.309, -0.664)], 0.029), nickel);
    for (const y of [0.331, 1.177, 2.254, 2.836]) rod(x, y, -0.067, x, y + 0.041, -0.067, 0.041, plate);
  }
  box(green, 0.241, 0.21, 0.115, -0.731, 1.727, -0.112);
  box(nickel, 0.228, 0.209, 0.022, -0.731, 1.727, -0.181);
  box(plate, 1.004, 1.349, 0.074, 0, 1.669, -0.046);
  box(nickel, 0.952, 1.297, 0.024, 0, 1.669, -0.088);
  if (typeof document === 'undefined') return;
  const sheet = paintedDecal((c, w, h) => {
    c.fillStyle = '#e7d8b7';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = '#493c31';
    c.lineWidth = 3;
    c.strokeRect(31, 31, w - 62, h - 62);
    c.font = 'bold 26px monospace';
    c.fillText('TAG   /   CONTAINMENT', 53, 83);
    for (const y of [119, 500, 901]) c.fillRect(31, y, w - 62, 3);
    c.font = '18px monospace';
    c.fillText('B-47      TRANSVERSE SECTION      REV. 07', 52, 959);
    for (const y of [249, 386]) {
      c.strokeRect(152, y, 446, 31);
      for (let i = 0; i < 18; i++) c.strokeRect(161 + 24 * i, y - 73, 19, 73);
      for (const x of [165, 302, 429, 563]) c.strokeRect(x, y + 31, 17, 41);
    }
    for (const r of [115, 128, 144]) {
      c.beginPath();
      c.arc(380, 700, r, 0, Math.PI * 2);
      c.stroke();
    }
    for (let j = 0; j < 36; j++) {
      const a = j * Math.PI / 18;
      c.fillRect(378 + 136 * Math.sin(a), 697 + 136 * Math.cos(a), 6, 6);
    }
    for (const x of [262, 359, 458]) c.strokeRect(x, 633, 35, 134);
    for (let j = 0; j < 15; j++) c.fillRect(567, 621 + 14 * j, 96 - j % 3 * 8, 3);
  }, 736, 1024, 'b47-section', false);
  pb.add(new THREE.PlaneGeometry(0.919, 1.257), sheet, at(0, 1.669, -0.106, 0, Math.PI));
});

// The caged globe is only a palm's breadth above this sign. Use the dark
// face of an internally lit box with cut-out lettering and a folded visor.
const nameplate = piece('vault_gate_sign', (pb, m) => {
  const { box, bolt } = fittings(pb, m);
  const { plate } = finishes(m);
  pb.add(rounded(1.114, 0.23, 0.056, 0.017, 1), plate, at(0, 0, -0.028));
  box(m.steelDark, 1.146, 0.017, 0.137, 0, 0.122, -0.062);
  box(m.rubber, 1.146, 0.026, 0.012, 0, 0.117, -0.132);
  for (const x of [-0.512, 0.512]) for (const y of [-0.075, 0.075]) bolt(x, y, -0.068);
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 918;
  canvas.height = 170;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = '#251d14';
  g.fillRect(0, 0, 918, 170);
  g.fillStyle = '#e8af72';
  g.font = 'bold 131px Arial';
  g.textAlign = 'center';
  g.fillText('PERIMETER', 459, 132, 778);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map });
  material.userData.keepUvs = true;
  pb.add(new THREE.PlaneGeometry(1.071, 0.2), material, at(0, 0, -0.061, 0, Math.PI));
});

export const plant = [lock, sconce, board, nameplate];
