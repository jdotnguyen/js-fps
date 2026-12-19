/** The playable watch post, ep04-watch-office D1–D3. Keep the shell on the standard 4 m grid. */
import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { SLICE_PROPS } from './slice.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef } from './types.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';

const half = Math.PI / 2;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function paint(color: number, metalness = 0) {
  const material = std(color, 0.35, metalness);
  material.userData.flat = true;
  return material;
}

const brass = paint(0xc39355, 0.5);
const bronze = paint(0x865134, 0.5);
const ivory = paint(0xe8dfc9);
const charcoal = paint(0x232925);
const green = paint(0x23443b);

function finishes(m: Materials) {
  // The same rolled, painted sheet catches the practicals on both sides of the hatch.
  function enamel(color: number) {
    const mat = m.cleanWall.clone();
    mat.color.setHex(color);
    mat.metalnessMap = null;
    mat.metalness = 0.12;
    mat.roughness = 0.39;
    return mat;
  }
  const deck = m.concretePainted.clone();
  deck.color.setHex(0xacb6b6);
  deck.roughness = 0.4;
  deck.normalScale.multiplyScalar(0.65);
  return { bone: enamel(0xe6d8be), petrol: enamel(0x29554e), bottle: enamel(0x224137), deck };
}

const sheets = new WeakMap<Materials, ReturnType<typeof finishes>>();
function sheet(m: Materials) {
  let set = sheets.get(m);
  if (!set) sheets.set(m, (set = finishes(m)));
  return set;
}

function box(b: PieceBuilder, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0) {
  b.add(radius ? rounded(w, h, d, radius, 1) : new THREE.BoxGeometry(w, h, d), mat, at(x, y, z));
}

function stud(b: PieceBuilder, mat: THREE.Material, x: number, y: number, z: number, r = 0.012) {
  b.add(new THREE.CylinderGeometry(r, r, 0.012, 6), mat, at(x, y, z, half));
}

const tiles: PieceDef = {
  id: 'floor_ud_office', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    // The same satin finish runs over poured concrete in Muster and the bolted service tiles in Security.
    const poured = p.material === 'concretePainted';
    box(b, m.steelDark, 0, -0.102, 0, 4, 0.19, 4);
    if (poured) {
      box(b, sheet(m).deck, 0, -0.01, 0, 4, 0.02, 4);
    } else {
      for (let x = -1.5; x < 2; x++) for (let z = -1.5; z < 2; z++) {
        box(b, sheet(m).deck, x, -0.01, z, 0.995, 0.02, 0.995, 0.004);
        for (const s of [-1, 1]) {
          b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.005, 8), m.steelBrushed, at(x + 0.455 * s, -0.001, z + 0.455 * s));
        }
      }
    }
    b.solid(-2, -0.2, -2, 2, 0, 2, poured ? 'concrete' : 'metal');
    b.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    b.nav(0, 0, 0);
    return b.build();
  },
};

const wall: PieceDef = {
  id: 'wall_ud_office', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const h = numParam(p, 'height', 3.2);
    const { bone, petrol } = sheet(m);
    box(b, m.steelDark, 0, h / 2, -1.89, 4, h, 0.22);
    for (const x of [-1, 1]) {
      box(b, petrol, x, 0.52, -1.765, 1.994, 0.76, 0.03, 0.006);
      box(b, bone, x, 1.65, -1.765, 1.994, 1.494, 0.03, 0.006);
      box(b, bone, x, (h + 2.4) / 2, -1.765, 1.994, h - 2.406, 0.03, 0.006);
      for (const edge of [x - 0.935, x + 0.935]) {
        for (const y of [0.21, 0.84, 0.971, 2.33, 2.47, h - 0.09]) stud(b, m.steelBrushed, edge, y, -1.747);
      }
    }
    box(b, m.steelBrushed, 0, 0.07, -1.762, 4, 0.14, 0.045);
    box(b, m.steelBrushed, 0, 0.9, -1.749, 4, 0.014, 0.018);
    box(b, m.steelDark, 0, h - 0.025, -1.75, 4, 0.05, 0.046);
    b.solid(-2, 0, -2, 2, h, -1.75);
    b.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    return b.build();
  },
};

const ceiling: PieceDef = {
  id: 'ceiling_ud_office', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const h = numParam(p, 'height', 3.2);
    box(b, m.steelDark, 0, h + 0.08, 0, 4, 0.08, 4);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      box(b, sheet(m).bone, x, h + 0.022, z, 1.99, 0.044, 1.99, 0.006);
    }
    b.solid(-2, h, -2, 2, h + 0.12, 2);
    if (boolParam(p, 'fixture', true)) {
      const color = new THREE.Color(strParam(p, 'tint', '#d3f2ff')).getHex();
      b.add(new THREE.CylinderGeometry(0.21, 0.184, 0.09, 24), m.steelDark, at(0, h - 0.045, 0));
      const lens = glow(color, 2.2);
      const globe = b.dynamic(new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 12), lens));
      globe.position.y = h - 0.156;
      globe.userData.noShadow = true;
      for (const y of [0.09, 0.213]) b.add(new THREE.TorusGeometry(0.163, 0.009, 5, 24), bronze, at(0, h - y, 0, half));
      for (let i = 0; i < 4; i++) {
        b.add(new THREE.TorusGeometry(0.163, 0.006, 4, 12, Math.PI), m.steelDark, at(0, h - 0.16, 0, 0, i * Math.PI / 4, Math.PI));
        for (const s of [-1, 1]) {
          b.add(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 6), m.steelDark, at(s * 0.163 * Math.cos(i * Math.PI / 4), h - 0.125, s * 0.163 * Math.sin(i * Math.PI / 4)));
        }
      }
      b.light([0, h - 0.32, 0], 'ceiling', 0, undefined, { embedded: true, emissive: lens, cone: 67, fill: { share: 0.4, ahead: 0.5 } });
    }
    return b.build();
  },
};

function tag(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = '#153e33';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.59, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff2d6';
  ctx.font = `italic bold ${Math.round(r * 0.76)}px Arial`;
  ctx.fillText('TAG', x, y + r * 0.25);
}

// Mounted on the door centre line with +Z facing into this room. The status screen
// stays on its original jamb, which changes side on the office's reverse face.
const surround: PieceDef = {
  id: 'ud_office_surround', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const { bone, petrol } = sheet(m);
    const screen = boolParam(p, 'reverse', false) ? -1 : 1;
    for (const s of [-1, 1]) {
      const x = s * 1.16;
      box(b, bone, s * 1.652, 2.049, 0.26, 0.687, 2.292, 0.029);
      box(b, petrol, s * 1.652, 0.52, 0.26, 0.687, 0.76, 0.029);
      box(b, m.steelBrushed, s * 1.652, 0.07, 0.26, 0.687, 0.14, 0.033);
      for (const [bottom, top] of s === screen ? [[0, 1.35], [1.65, 2.4]] as const : [[0, 2.4]] as const) {
        box(b, bone, x, (top + bottom) / 2, 0.32, 0.315, top - bottom, 0.044, 0.016);
      }
      for (const y of [0.19, 1.285, 1.715, 2.28]) stud(b, brass, x + s * 0.09, y, 0.346);
      box(b, m.steelDark, s * 1.019, 1.2, 0.344, 0.028, 2.4, 0.018);
    }
    box(b, bone, 0, 2.481, 0.32, 2.634, 0.162, 0.044, 0.014);
    box(b, bone, 0, 2.878, 0.294, 2.634, 0.63, 0.024);
    box(b, m.steelDark, 0, 2.415, 0.344, 2.035, 0.03, 0.018);
    const number = strParam(p, 'number', '');
    if (number) {
      const map = canvasTexture(192, 320, (ctx) => {
        ctx.fillStyle = '#e0d2b6';
        ctx.fillRect(0, 0, 192, 320);
        tag(ctx, 96, 76, 75);
        ctx.font = 'bold 139px Arial';
        ctx.fillStyle = '#382519';
        ctx.fillText(number, 99, 269);
        ctx.fillStyle = '#a36e35';
        ctx.fillText(number, 95, 265);
      });
      box(b, bronze, -1.5, 1.76, 0.294, 0.32, 0.516, 0.044, 0.014);
      b.add(new THREE.PlaneGeometry(0.292, 0.487), std(0xffffff, 0.44, 0, { map }), at(-1.5, 1.76, 0.321));
    }
    if (boolParam(p, 'intercom', false)) {
      // The call station shares the office feed. Mount on the blank wall just before the numbered jamb.
      const x = -2.47;
      box(b, m.steelDark, x, 1.564, 0.289, 0.401, 0.612, 0.084, 0.038);
      box(b, sheet(m).bottle, x, 1.564, 0.345, 0.369, 0.58, 0.055, 0.024);
      box(b, charcoal, x, 1.67, 0.374, 0.292, 0.263, 0.016, 0.008);
      for (let j = 0; j < 9; j++) {
        box(b, bronze, x, 1.56 + j * 0.027, 0.387, 0.268, 0.009, 0.014);
      }
      for (const s of [-1, 1]) {
        const u = x + s * 0.101;
        b.add(new THREE.CylinderGeometry(0.043, 0.052, 0.025, 18), brass, at(u, 1.395, 0.385, half));
        b.add(new THREE.CylinderGeometry(0.032, 0.035, 0.038, 16), charcoal, at(u, 1.395, 0.409, half));
        box(b, ivory, u, 1.455, 0.374, 0.086, 0.019, 0.006);
      }
      b.add(pipe([v(x, 1.83, 0.284), v(x, 2.208, 0.284), v(x + 0.054, 2.299, 0.284),
        v(x + 0.16, 2.322, 0.284), v(-1.25, 2.322, 0.284)], 0.018), bronze);
      for (const u of [-2.23, -1.53]) box(b, m.steelBrushed, u, 2.322, 0.279, 0.046, 0.069, 0.062);
    }
    return b.build();
  },
};

// Longitudinal service bundle and handrail. The rail returns into the wall
// before the Muster entrance, while the overhead pipes continue across it.
// Duty board along the approach to the security hatch. Like the adjacent
// camera bank it uses the station's TAG lettering and numbered feeds.
function watchBoard(b: PieceBuilder, m: Materials) {
  const face = canvasTexture(1024, 512, c => {
    c.fillStyle = '#1d302e';
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#dbc697';
    c.fillRect(0, 0, 1024, 105);
    tag(c, 102, 53, 73);
    c.textAlign = 'left';
    c.fillStyle = '#162422';
    c.font = 'bold 54px Georgia';
    c.fillText('SECURITY   /   WATCH LOG', 214, 71);
    c.font = 'bold 36px monospace';
    for (const [j, name] of ['B DECK', 'SPINE', 'OFFICE', 'CREW', 'ACCESS', 'HALL'].entries()) {
      const y = 161 + j * 61;
      c.fillStyle = '#e0ceaa';
      c.fillText('0' + (j + 1) + '   ' + name, 43, y);
      for (let k = 0; k < 9; k++) {
        c.fillStyle = k < 6 && (k * 3 + j) % 7 ? '#c7864d' : '#394f49';
        c.fillRect(381 + k * 69, y - 25, 52, 22);
      }
      c.fillStyle = '#617069';
      c.fillRect(38, y + 16, 948, 2);
    }
  });
  const ink = std(0xffffff, 0.47, 0.06, { map: face, emissiveMap: face, emissive: 0xffefd1, emissiveIntensity: 0.37 });
  box(b, sheet(m).bottle, 0.593, 1.772, -0.21, 0.119, 1.211, 2.345, 0.026);
  box(b, brass, 0.528, 1.772, -0.21, 0.025, 1.127, 2.209);
  b.add(new THREE.PlaneGeometry(2.172, 1.086), ink, at(0.51, 1.772, -0.21, 0, -half));
  box(b, charcoal, 0.543, 2.415, -0.21, 0.255, 0.088, 2.371);
  box(b, glow(0xffdda0, 0.92), 0.456, 2.356, -0.21, 0.064, 0.031, 2.033);
  for (const z of [-4.93, -3.18, 1.94]) {
    box(b, sheet(m).bottle, 0.612, 1.81, z, 0.113, 1.34, 0.541);
    box(b, m.steelDark, 0.541, 1.81, z, 0.041, 1.243, 0.454);
    for (let j = 0; j < 15; j++) {
      box(b, m.steelBrushed, 0.509, 1.25 + 0.08 * j, z, 0.057, 0.027, 0.439);
    }
  }
}

const services: PieceDef = {
  id: 'ud_office_services', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const hall = boolParam(p, 'hall', false);
    const length = hall ? 11.5 : 7.5;
    for (const [x, r, mat] of [[0, 0.052, bronze], [0.147, 0.036, brass], [-0.185, 0.088, m.steelDark]] as const) {
      b.add(new THREE.CylinderGeometry(r, r, length, 16), mat, at(x, 2.956, 0, half));
      for (let z = 1 - length / 2; z < length / 2; z += 2) {
        b.add(new THREE.CylinderGeometry(r + 0.011, r + 0.011, 0.069, 16), m.steelBrushed, at(x, 2.956, z, half));
      }
    }
    for (let z = 1 - length / 2; z < length / 2; z += 2) {
      box(b, m.steel, -0.036, 2.854, z, 0.59, 0.026, 0.06);
      for (const x of [-0.322, 0.245]) box(b, m.steel, x, 3.012, z, 0.017, 0.332, 0.034);
    }
    if (hall) {
      watchBoard(b, m);
      const x = 0.514;
      b.add(new THREE.CylinderGeometry(0.034, 0.034, 7.18, 16), brass, at(x, 1.055, -1.885, half));
      for (let z = -5.475; z < 1.71; z += 1.025) {
        b.add(new THREE.CylinderGeometry(0.048, 0.048, 0.034, 14), bronze, at(x, 1.055, z, half));
        b.add(new THREE.CylinderGeometry(0.023, 0.023, 0.18, 12), brass, at(x + 0.09, 1.055, z, 0, 0, half));
        b.add(new THREE.CylinderGeometry(0.067, 0.067, 0.022, 16), bronze, at(0.669, 1.055, z, 0, 0, half));
      }
    } else {
      // Tape sleeves beside the safe, on its own return wall.
      box(b, m.steelDark, -2.288, 1.708, 1.848, 0.134, 0.99, 1.317);
      for (const y of [1.288, 1.58, 1.872]) {
        box(b, bronze, -2.19, y, 1.848, 0.14, 0.024, 1.326);
        for (let i = 0; i < 12; i++) {
          if ((i * 7 + Math.floor(y * 21)) % 5 === 0) continue;
          const z = 1.293 + i * 0.1;
          box(b, i % 4 ? charcoal : green, -2.19, y + 0.134, z, 0.134, 0.237, 0.085);
          box(b, ivory, -2.12, y + 0.189, z, 0.012, 0.07, 0.057);
        }
      }
    }
    return b.build();
  },
};

function keyboard(b: PieceBuilder, m: Materials) {
  box(b, charcoal, 0.3, 0.838, 0.2, 0.61, 0.026, 0.22, 0.008);
  const rows = ['1234567890-= 789', 'QWERTYUIOP[] 456', 'ASDFGHJKL;   123', 'ZXCVBNM,./   0.#', '                '];
  const legends = canvasTexture(768, 280, (ctx) => {
    ctx.font = 'bold 22px Consolas, monospace';
    ctx.textAlign = 'center';
    rows.forEach((row, j) => {
      ctx.fillStyle = '#242823';
      for (let i = 0; i < row.length; i++) ctx.fillText(row[i]!, 24 + i * 48, 36 + j * 56);
    });
  });
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (j === 4 && i > 2 && i < 10) continue;
      const space = j === 4 && i === 2;
      const x = 0.012 + (i + (space ? 4 : 0.5)) * 0.036;
      box(b, i === 12 ? green : ivory, x, 0.858, 0.12 + j * 0.04, space ? 0.284 : 0.032, 0.017, 0.033, 0.003);
    }
  });
  b.add(new THREE.PlaneGeometry(0.576, 0.2), std(0xffffff, 0.75, 0, { map: legends, alphaTest: 0.3 }), at(0.3, 0.868, 0.2, -half));
  b.add(pipe([v(0.54, 0.835, 0.095), v(0.69, 0.835, 0.03), v(0.66, 0.835, -0.05), v(0.413, 0.913, -0.127)], 0.007), m.cable);
}

function workstation(b: PieceBuilder, m: Materials) {
  // Coordinates as seen from the chair. The radio and blood marks rest on this top.
  const { bottle } = sheet(m);
  box(b, bottle, 0, 0.758, 0.02, 1.9, 0.094, 0.8, 0.022);
  box(b, m.steelBrushed, 0, 0.811, 0.02, 1.9, 0.028, 0.8, 0.01);
  box(b, brass, 0, 0.776, 0.419, 1.854, 0.009, 0.006);
  for (const s of [-1, 1]) {
    const side = s * 0.72;
    box(b, m.steelDark, side, 0.36, 0, 0.408, 0.72, 0.69, 0.016);
    for (const y of [0.172, 0.386, 0.6]) {
      box(b, bottle, side, y, 0.35, 0.392, 0.203, 0.038, 0.009);
      box(b, m.black, side, y + 0.02, 0.37, 0.157, 0.046, 0.012);
      box(b, brass, side, y + 0.038, 0.385, 0.159, 0.014, 0.039, 0.004);
    }
  }
  box(b, bottle, 0, 1.305, -0.304, 0.857, 0.96, 0.212, 0.042);
  box(b, charcoal, 0, 1.4, -0.208, 0.761, 0.605, 0.068, 0.029);
  box(b, m.black, 0, 1.4, -0.178, 0.703, 0.54, 0.028, 0.014);
  for (const s of [-1, 1]) {
    box(b, bottle, s * 0.39, 1.401, -0.164, 0.068, 0.64, 0.135, 0.018);
    box(b, brass, s * 0.385, 1.4, -0.096, 0.005, 0.489, 0.006);
    for (const y of [1.125, 1.676]) stud(b, m.steelBrushed, s * 0.39, y, -0.096, 0.009);
  }
  box(b, bottle, 0, 1.742, -0.16, 0.85, 0.069, 0.21, 0.021);
  box(b, bottle, 0, 0.977, -0.165, 0.85, 0.23, 0.197, 0.025);
  for (let i = 0; i < 19; i++) box(b, m.black, -0.372 + i * 0.012, 0.978, -0.066, 0.006, 0.101, 0.005);
  for (const x of [0.156, 0.253, 0.35]) {
    b.add(new THREE.CylinderGeometry(0.044, 0.044, 0.012, 20), brass, at(x, 0.98, -0.064, half));
    b.add(new THREE.CylinderGeometry(0.034, 0.037, 0.047, 16), charcoal, at(x, 0.98, -0.04, half));
    box(b, ivory, x, 0.996, -0.015, 0.004, 0.024, 0.004);
  }
  const plate = canvasTexture(384, 96, (ctx) => {
    ctx.fillStyle = '#e1d7bd';
    ctx.fillRect(0, 0, 384, 96);
    tag(ctx, 62, 48, 51);
    ctx.fillStyle = '#1b3028';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('CAM 11', 246, 69);
  });
  b.add(new THREE.PlaneGeometry(0.205, 0.051), std(0xffffff, 0.6, 0, { map: plate }), at(-0.024, 1, -0.062));
  for (let i = 0; i < 6; i++) {
    const x = 0.507 + i * 0.065;
    const h = i % 3 ? 0.371 : 0.335;
    const z = -0.236 + Math.sin(i * 3.5) * 0.019;
    box(b, i === 2 ? bronze : i % 2 ? bottle : charcoal, x, 0.825 + h / 2, z, 0.062, h, 0.226, 0.005);
    box(b, ivory, x, 1.056, z + 0.113, 0.05, 0.1, 0.003);
    for (let line = 0; line < 3; line++) box(b, charcoal, x, 1.082 - line * 0.012, z + 0.116, 0.036, 0.004, 0.002);
    b.add(new THREE.CircleGeometry(0.013, 12), m.black, at(x, 0.89, z + 0.115));
  }
  keyboard(b, m);
  const mug = at(-0.485, 0.89, 0.237);
  b.add(new THREE.CylinderGeometry(0.056, 0.052, 0.13, 24), ivory, mug);
  b.add(new THREE.TorusGeometry(0.056, 0.003, 6, 24), charcoal, at(-0.485, 0.955, 0.237, half));
  b.add(new THREE.CircleGeometry(0.053, 24), bronze, at(-0.485, 0.956, 0.237, -half));
  b.add(new THREE.TorusGeometry(0.032, 0.007, 6, 16), ivory, at(-0.545, 0.89, 0.237));
}

const desk: PieceDef = {
  id: 'ud_office_desk', family: 'prop', footprint: [0, 0],
  generate(p, rng, m) {
    // Keep the original dynamic glass, camera:feed listener, update schedule and
    // collision proxy. Only the stock monitor's static housing is replaced.
    const original = SLICE_PROPS.find((d) => d.id === 'security_monitor')!;
    const out = original.generate(p, rng, m);
    const screen = out.object.getObjectByName(`feed:${strParam(p, 'id', 'cam')}`)!;
    screen.position.z = 0.158;
    const b = new PieceBuilder();
    workstation(b, m);
    b.object.rotation.y = Math.PI;
    out.object.clear().add(b.object, screen);
    return out;
  },
};

// Face the same six windows as cctv_wall. Keep its canvas, tile order, feed
// handlers and original solid, dressing only the margins around its glass.
const bank: PieceDef = {
  id: 'ud_office_bank', family: 'prop', footprint: [0, 0],
  generate(p, rng, m) {
    const out = SLICE_PROPS.find((d) => d.id === 'cctv_wall')!.generate(p, rng, m);
    const width = Math.max(1.2, numParam(p, 'width', 2.1));
    const sill = numParam(p, 'y', 1.25);
    const gap = 0.06;
    const w = (width - 4 * gap) / 3;
    const h = w * 0.44 / 0.62;
    const top = sill + 2 * h + 3 * gap;
    const b = new PieceBuilder();
    const { bottle } = sheet(m);
    box(b, bottle, 0, (top + 0.29) / 2, -0.05, width + 0.105, top + 0.29, 0.078, 0.014);
    for (const s of [-1, 1]) {
      box(b, bottle, s * (width / 2 + 0.02), (top + 0.29) / 2, 0.055, 0.056, top + 0.29, 0.235, 0.016);
    }
    box(b, bottle, 0, sill / 2, 0.052, width, sill, 0.175, 0.016);
    for (const i of [-1, 0, 1]) {
      const x = i * (w + gap);
      box(b, bottle, x, sill / 2, 0.143, w + 0.048, sill - 0.119, 0.042, 0.009);
      box(b, brass, x, sill - 0.206, 0.169, 0.162, 0.064, 0.015, 0.005);
      box(b, ivory, x, sill - 0.206, 0.178, 0.138, 0.041, 0.005);
      for (let j = 0; j < 6; j++) {
        box(b, m.black, x, 0.26 + j * 0.038, 0.165, 0.29, 0.019, 0.007);
        box(b, green, x, 0.27 + j * 0.038, 0.17, 0.31, 0.01, 0.02, 0.004);
      }
      for (const row of [0, 1]) {
        const y = sill + gap + h / 2 + row * (h + gap);
        for (const s of [-1, 1]) box(b, bottle, x + s * (w / 2 + 0.014), y, 0.135, 0.026, h, 0.071, 0.006);
        box(b, bottle, x, y + h / 2 + 0.012, 0.16, w + 0.054, 0.022, 0.142, 0.006);
        box(b, green, x, y - h / 2 - 0.018, 0.134, w + 0.05, 0.034, 0.053, 0.005);
        for (const dx of [0.085, 0.13, 0.175]) stud(b, m.steelBrushed, x + dx, y - h / 2 - 0.018, 0.164);
      }
    }
    const map = canvasTexture(1024, 144, (ctx) => {
      ctx.fillStyle = '#eee1c4';
      ctx.fillRect(0, 0, 1024, 144);
      tag(ctx, 123, 70, 92);
      ctx.fillStyle = '#1a3129';
      ctx.font = 'bold 111px Arial';
      ctx.fillText('SECURITY', 587, 110);
      ctx.fillRect(0, 132, 1024, 7);
    });
    box(b, bottle, 0, top + 0.142, 0.056, width, 0.287, 0.23, 0.016);
    b.add(new THREE.PlaneGeometry(width - 0.045, 0.231), std(0xffffff, 0.48, 0, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.13 }), at(0, top + 0.142, 0.176));
    b.object.rotation.y = Math.PI;
    out.object.add(b.object);
    return out;
  },
};

const roster: PieceDef = {
  id: 'ud_office_roster', family: 'prop', footprint: [0, 0],
  generate(_p, rng, m) {
    const b = new PieceBuilder();
    box(b, sheet(m).bottle, 0, 1.599, 0.025, 1.367, 0.958, 0.05, 0.015);
    box(b, paint(0x80603e), 0, 1.599, 0.05, 1.318, 0.91, 0.018);
    const titles = ['DUTY ROSTER', 'DECK ACCESS', 'RADIO LOG', 'PATROLS', 'CHECKPOINTS', 'SIGN OUT'];
    // Six separately pinned forms, one printed texture.
    const forms = canvasTexture(768, 640, (ctx) => {
      titles.forEach((name, i) => {
        ctx.save();
        ctx.translate((i % 3) * 256, Math.floor(i / 3) * 320);
        ctx.fillStyle = i === 1 ? '#304954' : i % 2 ? '#e1cea8' : '#f0e4c8';
        ctx.fillRect(0, 0, 256, 320);
        ctx.fillStyle = ctx.strokeStyle = i === 1 ? '#f1e9d7' : '#373a32';
        ctx.font = 'bold 25px Consolas, monospace';
        ctx.fillText(name, 15, 36, 226);
        ctx.fillRect(15, 46, 226, 3);
        if (i === 1) {
          ctx.strokeRect(101, 66, 45, 230);
          for (let j = 0; j < 4; j++) {
            ctx.strokeRect(19, 66 + j * 55, 82, 52);
            ctx.strokeRect(146, 77 + j * 55, 91, 51);
          }
          ctx.fillStyle = '#cb7857';
          ctx.fillRect(120, 106, 6, 166);
          ctx.fillRect(120, 106, 69, 6);
        } else {
          for (let line = 0; line < 14; line++) {
            ctx.fillRect(15, 70 + line * 17, 226, 1);
            for (const x of [17, 110, 201]) ctx.fillRect(x, 61 + line * 17, rng.int(11, x === 201 ? 33 : 78), 3);
          }
          for (const x of [15, 107, 198, 240]) ctx.fillRect(x, 54, 1, 238);
          ctx.strokeStyle = '#983e27';
          ctx.lineWidth = 4;
          ctx.strokeRect(140, 262, 86, 39);
        }
        ctx.restore();
      });
    });
    const paper = std(0xffffff, 0.89, 0, { map: forms });
    const pin = paint(0x9b321d);
    titles.forEach((_, i) => {
      const x = (i % 3 - 1) * 0.407;
      const y = i < 3 ? 1.81 : 1.373;
      const frame = at(x, y, 0.065, 0, 0, rng.range(-0.065, 0.065));
      const page = new THREE.PlaneGeometry(i % 2 ? 0.36 : 0.334, 0.4, 4, 4);
      const uv = page.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % 3 + uv.getX(k)) / 3, (1 - Math.floor(i / 3) + uv.getY(k)) / 2);
      const pos = page.getAttribute('position');
      pos.setZ(pos.count - 1, rng.range(0.012, 0.045));
      page.computeVertexNormals();
      b.add(page, paper, frame);
      b.add(new THREE.SphereGeometry(0.012, 8, 5), pin, frame.clone().multiply(at(0, 0.18, 0.005)));
    });
    return b.build();
  },
};

const lamp: PieceDef = {
  id: 'ud_office_lamp', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const shade = sheet(m).bottle;
    b.add(new THREE.CylinderGeometry(0.093, 0.116, 0.038, 24), shade, at(0, 0.019, 0));
    const elbow = v(-0.133, 0.422, -0.037);
    const top = v(0.036, 0.692, 0.162);
    for (const [a, c] of [[v(0, 0.033, 0), elbow], [elbow, top]] as const) {
      b.add(cylinderBetween(a, c, 0.012), m.steelDark);
      b.add(cylinderBetween(a.clone().addScalar(0.019), c.clone().addScalar(0.019), 0.006), brass);
      b.add(new THREE.SphereGeometry(0.029, 12, 8), bronze, at(c.x, c.y, c.z));
    }
    b.add(new THREE.CylinderGeometry(0.05, 0.139, 0.132, 28), shade, at(top.x, 0.61, top.z));
    b.add(new THREE.TorusGeometry(0.137, 0.006, 6, 28), brass, at(top.x, 0.545, top.z, half));
    const lens = glow(0xffcf8c, 2.2);
    b.add(new THREE.CircleGeometry(0.133, 24), lens, at(top.x, 0.542, top.z, half));
    b.light([top.x, 0.515, top.z], 'pendant', 0, undefined, {
      embedded: true, emissive: lens, aim: [0.53, -0.84, 0.08], cone: 52, fill: { share: 0.29, ahead: 0.17 },
    });
    return b.build();
  },
};

// Attach the enamel doors below the existing recess. All locks, targets, trim
// around the clip and the open leaf belong to ud_vault.
const pedestal: PieceDef = {
  id: 'ud_office_pedestal', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    for (const s of [-1, 1]) {
      box(b, sheet(m).bottle, s * 0.292, 0.416, 0.264, 0.574, 0.738, 0.027, 0.012);
      for (const y of [0.148, 0.684]) box(b, m.steelDark, s * 0.55, y, 0.282, 0.04, 0.078, 0.022, 0.004);
      for (const y of [0.42, 0.58]) box(b, m.steelBrushed, s * 0.079, y, 0.301, 0.024, 0.025, 0.053, 0.005);
      box(b, brass, s * 0.079, 0.5, 0.324, 0.022, 0.18, 0.024, 0.008);
    }
    const lens = glow(0xc2f1ff, 1.4);
    for (const x of [-0.32, 0.32]) {
      box(b, m.steelDark, x, 1.785, 0.032, 0.221, 0.028, 0.123, 0.007);
      box(b, lens, x, 1.766, 0.03, 0.184, 0.014, 0.086, 0.004);
    }
    b.light([0, 1.735, 0.083], 'pendant', 0, undefined, {
      embedded: true, emissive: lens, aim: [0, -0.94, -0.34], cone: 61, fill: { share: 0.24, ahead: 0.08 },
    });
    return b.build();
  },
};

export const UPPER_OFFICE_PIECES: readonly PieceDef[] = [wall, ceiling, tiles, surround, services, desk, bank, roster, lamp, pedestal];
