import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { PieceBuilder, strParam, type PieceDef, type Vec3 } from './types.ts';
import { addCoverall, canvasTexture, clothMaterials, glow, mul, std } from './upperIndustryShared.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function enamel(color: number, roughness = 0.5, metalness = 0) {
  const mat = std(color, roughness, metalness);
  mat.userData.flat = true;
  return mat;
}

function lit(color: number, intensity: number) {
  const mat = glow(color, intensity, 0);
  mat.userData.glow = true;
  return mat;
}

function finishes(m: Materials) {
  const oak = m.woodPanel.clone();
  oak.color.setHex(0xb67643);
  oak.roughness = 0.36;
  return {
    oak, cream: enamel(0xead9b6), green: enamel(0x294c46), bronze: enamel(0xd39a54, 0.32, 0.65),
    dark: enamel(0x202622, 0.48, 0.55), lamp: lit(0xffb952, 2.7),
  };
}

type Trim = ReturnType<typeof finishes>;

function bar(b: PieceBuilder, material: THREE.Material, r: number, a: Vec3, end: Vec3, frame?: THREE.Matrix4) {
  b.add(cylinderBetween(V(...a), V(...end), r, 10), material, frame);
}

function plaque(b: PieceBuilder, f: Trim, text: string, w: number, h: number, frame: THREE.Matrix4) {
  const map = canvasTexture(768, 192, (ctx) => {
    ctx.fillStyle = '#112727';
    ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#ffcf87';
    ctx.font = 'bold 114px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 384, 134, 710);
  });
  b.add(rounded(w + 0.04, h + 0.04, 0.052, 0.025, 1), f.bronze, frame);
  b.add(new THREE.PlaneGeometry(w, h), std(0xffffff, 0.42, 0, { map, emissiveMap: map, emissive: 0x8d7156 }), mul(frame, at(0, 0, 0.028)));
}

// Lamp faces local +Z. Cage and feed pipe stay in the room's static material batches.
function sconce(b: PieceBuilder, f: Trim, frame: THREE.Matrix4) {
  b.add(rounded(0.21, 0.36, 0.08, 0.04, 1), f.dark, frame);
  b.add(new THREE.CapsuleGeometry(0.094, 0.2, 4, 12), f.lamp, mul(frame, at(0, 0, 0.13)));
  for (const y of [-0.16, 0, 0.16]) {
    b.add(new THREE.CylinderGeometry(0.115, 0.115, y ? 0.055 : 0.014, 14, 1, !y), f.bronze, mul(frame, at(0, y, 0.13)));
  }
  for (const x of [-0.08, 0, 0.08]) {
    const z = x ? 0.205 : 0.239;
    bar(b, f.dark, 0.008, [x, -0.15, z], [x, 0.15, z], frame);
  }
  bar(b, f.bronze, 0.015, [0, 0.18, 0.03], [0, 0.85, 0.03], frame);
}

function dial(b: PieceBuilder, f: Trim, frame: THREE.Matrix4, r: number, hour: number, clock = false) {
  b.add(new THREE.CylinderGeometry(r, r, 0.09, 32), f.dark, mul(frame, at(0, 0, -0.05, PI / 2)));
  b.add(new THREE.CircleGeometry(r * 0.94, 32), f.cream, frame);
  b.add(new THREE.TorusGeometry(r, r * 0.07, 6, 32), f.bronze, frame);
  const count = clock ? 12 : 20;
  for (let i = 0; i < count; i++) {
    const a = PI * 2 * i / count;
    b.add(new THREE.BoxGeometry(r * 0.043, r * 0.17, 0.005), f.dark, mul(frame, at(Math.sin(a) * r * 0.8, Math.cos(a) * r * 0.8, 0.006, 0, 0, -a)));
  }
  for (const a of clock ? [hour, 1.13] : [hour]) {
    bar(b, f.dark, r * 0.032, [0, 0, 0.012], [Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72, 0.012], frame);
  }
  b.add(new THREE.CircleGeometry(r * 0.085, 12), f.bronze, mul(frame, at(0, 0, 0.02)));
}

/** U01, looking north. The real arrival door occupies the opposite wall. */
const accessHatch: PieceDef = {
  id: 'ud_access_hatch', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const f = finishes(m);
    const blue = enamel(0x24527a, 0.34, 0.45);
    // Left pump bank, with bolted flanges, gauge stems and handrail.
    for (const z of [-0.72, 0.58]) {
      bar(b, blue, 0.17, [-1.45, 0, z], [-1.45, 4.56, z]);
      for (const y of [0.74, 2.28, 3.85]) bar(b, m.steelBrushed, 0.225, [-1.45, y, z], [-1.45, y + 0.095, z]);
      bar(b, blue, 0.39, [-1.64, 0.56, z], [-1.19, 0.56, z]);
      bar(b, m.steelDark, 0.32, [-1.19, 0.56, z], [-1.15, 0.56, z]);
      for (let i = 0; i < 10; i++) {
        const a = PI * i / 5;
        b.add(new THREE.CylinderGeometry(0.027, 0.027, 0.05, 6), m.steelBrushed, at(-1.18, 0.56 + Math.sin(a) * 0.357, z + Math.cos(a) * 0.357, 0, 0, PI / 2));
      }
      bar(b, f.bronze, 0.024, [-1.22, 0.9, z], [-1.22, 1.52, z]);
      dial(b, f, at(-1.15, 1.52, z, 0, 1.09), 0.16, z);
      bar(b, f.cream, 0.034, [-0.98, 0, z], [-0.98, 1.01, z]);
    }
    for (const y of [0.55, 1.02, 2.73, 3.14]) {
      bar(b, y < 2 ? f.cream : m.steelBrushed, y < 2 ? 0.035 : 0.13, [y < 2 ? -0.98 : -1.36, y, -1.73], [y < 2 ? -0.98 : -1.36, y, 1.7]);
    }
    b.solid(-1.75, 0, -1.74, -0.94, 3.35, 1.7, 'metal');
    // A cold task light on the low side of the hatch picks out the dials from the approach.
    bar(b, f.dark, 0.02, [-1.23, 2.18, 0.36], [-1.23, 2.75, 0.36]);
    b.add(new THREE.CylinderGeometry(0.073, 0.207, 0.14, 16), f.dark, at(-1.23, 2.19, 0.36));
    b.add(new THREE.CylinderGeometry(0.191, 0.174, 0.045, 16), lit(0x99ceff, 2.4), at(-1.23, 2.103, 0.36));
    b.light([-1.11, 2.03, 0.36], 'wall', 0, undefined, { embedded: true, aim: [-0.16, -0.98, 0.08], cone: 66, fill: true });
    // Cut a radiused opening through the cream bulkhead. The leaf is parked against the pump rail.
    const shape = new THREE.Shape();
    shape.moveTo(-1.83, 0);
    shape.lineTo(-0.93, 0);
    shape.lineTo(-0.93, 2.28);
    shape.quadraticCurveTo(-0.93, 2.6, -0.61, 2.6);
    shape.lineTo(0.93, 2.6);
    shape.quadraticCurveTo(1.25, 2.6, 1.25, 2.28);
    shape.lineTo(1.25, 0);
    shape.lineTo(1.83, 0);
    shape.lineTo(1.83, 5);
    shape.lineTo(-1.83, 5);
    shape.closePath();
    b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelThickness: 0.02, bevelSize: 0.022, bevelSegments: 2 }), f.cream, at(0, 0, -2.1));
    b.solid(-1.83, 0, -2.12, -0.9, 2.6, -1.88);
    b.solid(1.22, 0, -2.12, 1.83, 2.6, -1.88);
    b.solid(-1.83, 2.6, -2.12, 1.83, 5, -1.88);
    b.add(new THREE.BoxGeometry(0.36, 1.15, 0.055), f.green, at(1.59, 0.575, -1.868));
    b.add(new THREE.BoxGeometry(0.36, 0.054, 0.077), f.oak, at(1.59, 1.15, -1.867));
    b.add(new THREE.BoxGeometry(0.07, 1.15, 3.55), f.green, at(1.65, 0.575, -0.06));
    b.add(new THREE.BoxGeometry(0.092, 0.054, 3.55), f.oak, at(1.65, 1.15, -0.06));
    for (const x of [-1.02, 1.34]) {
      b.add(rounded(0.16, 2.43, 0.12, 0.03, 1), f.cream, at(x, 1.22, -1.86));
      for (let i = 0; i < 10; i++) b.add(new THREE.CylinderGeometry(0.023, 0.023, 0.023, 6), f.bronze, at(x, i * 0.24 + 0.16, -1.79, PI / 2));
    }
    plaque(b, f, 'UPPER DECK', 1.87, 0.354, at(0.16, 2.94, -1.854));
    sconce(b, f, at(-1.28, 2.87, -1.86));
    b.light([-0.94, 2.75, -1.26], 'wall', 0, undefined, { embedded: true, aim: [0.75, -0.59, -0.3], cone: 72, fill: true });
    const leaf = at(-0.904, 1.26, -0.89, 0, PI / 2);
    const plate = new THREE.Shape();
    plate.moveTo(0.78, -1.2);
    for (const s of [1, -1]) {
      plate.quadraticCurveTo(s * 0.98, -1.2 * s, s * 0.98, -s);
      plate.lineTo(s * 0.98, s);
      plate.quadraticCurveTo(s * 0.98, s * 1.2, s * 0.78, s * 1.2);
      plate.lineTo(-s * 0.78, s * 1.2);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0.55, 0.199, 0, PI * 2);
    plate.holes.push(hole);
    b.add(new THREE.ExtrudeGeometry(plate, { depth: 0.085, bevelThickness: 0.014, bevelSize: 0.013, bevelSegments: 2 }), f.cream, leaf);
    b.add(new THREE.TorusGeometry(0.223, 0.037, 8, 28), f.bronze, mul(leaf, at(0, 0.55, 0.09)));
    b.add(new THREE.CircleGeometry(0.201, 28), m.glass, mul(leaf, at(0, 0.55, 0.04)));
    const wheel = mul(leaf, at(0, -0.19, 0.244));
    b.add(new THREE.TorusGeometry(0.294, 0.029, 8, 32), f.bronze, wheel);
    for (let i = 0; i < 6; i++) bar(b, f.bronze, 0.016, [0, 0, 0], [Math.sin(i * PI / 3) * 0.29, Math.cos(i * PI / 3) * 0.29, 0], wheel);
    bar(b, f.dark, 0.061, [0, 0, -0.16], [0, 0, 0.03], wheel);
    for (const y of [0.44, 2.05]) bar(b, f.bronze, 0.052, [-0.928, y, -1.84], [-0.928, y + 0.25, -1.84]);
    b.solid(-0.95, 0, -1.91, -0.78, 2.5, 0.12, 'metal');
    b.solid(-0.79, 0.74, -1.23, -0.6, 1.42, -0.56, 'metal');
    return b.build();
  },
};

function tiles(b: PieceBuilder, f: Trim, x: number, y: number, w: number) {
  const cols = Math.round(w / 0.35);
  const stone = enamel(0x70806c, 0.32);
  for (let i = 0; i < cols; i++) for (let j = 0; j < 10; j++) {
    b.add(new THREE.BoxGeometry(w / cols - 0.003, 0.012, 0.347), (i + j) % 2 ? f.cream : stone, at(x + (i + 0.5) * w / cols, y, (j - 4.5) * 0.35));
  }
}

function seat(b: PieceBuilder, f: Trim, w: number, frame: THREE.Matrix4) {
  for (const x of [0.22 - w / 2, w / 2 - 0.22]) {
    for (const z of [-0.17, 0.17]) {
      bar(b, f.dark, 0.032, [x, 0, z], [x, 0.42, z], frame);
      b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 12), f.bronze, mul(frame, at(x, 0.018, z)));
    }
    bar(b, f.dark, 0.033, [x, 0.397, -0.215], [x, 0.397, 0.215], frame);
    bar(b, f.dark, 0.032, [x, 0.397, -0.205], [x, 0.936, -0.267], frame);
  }
  for (let i = 0; i < 5; i++) {
    b.add(rounded(w, 0.043, 0.09, 0.011, 1), f.oak, mul(frame, at(0, 0.447, (i - 2) * 0.097)));
    b.add(rounded(w, 0.084, 0.037, 0.009, 1), f.oak, mul(frame, at(0, 0.533 + i * 0.094, -0.17 - i * 0.011, -0.115)));
    for (const x of [0.22 - w / 2, w / 2 - 0.22]) {
      b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 8), f.bronze, mul(frame, at(x, 0.533 + i * 0.094, -0.15 - i * 0.011, PI / 2)));
    }
  }
}

const hooks: PieceDef = {
  id: 'ud_coat_hooks', family: 'prop', footprint: [0, 0],
  generate(_p, rng, m) {
    const b = new PieceBuilder();
    const f = finishes(m);
    tiles(b, f, -1.75, 0, 3.75);
    b.add(new THREE.BoxGeometry(3.63, 1.16, 0.064), f.green, at(0.15, 0.58, -1.63));
    for (const y of [1.16, 2.02]) b.add(rounded(3.62, y > 2 ? 0.135 : 0.06, 0.084, 0.016, 1), f.oak, at(0.15, y, -1.58));
    for (let i = 0; i < 6; i++) {
      const x = -1.13 + i * 0.48;
      bar(b, f.bronze, 0.014, [x, 2.02, -1.54], [x, 2.02, -1.39]);
      bar(b, f.bronze, 0.014, [x, 2, -1.39], [x, 2.1, -1.39]);
    }
    const cloth = clothMaterials();
    const slicker = cloth.cloth[0]!.clone();
    slicker.color.setHex(0xe39519);
    slicker.roughness = 0.48;
    addCoverall(b, { ...cloth, cloth: [slicker] }, at(0.79, 2.065, -1.35), { near: true, leg: 0.69, phase: 1.8, hanger: true }, rng);
    seat(b, f, 1.67, at(-0.5, 0, -1.3));
    b.solid(-1.33, 0, -1.63, 0.34, 0.93, -1.05);
    for (const x of [-0.37, -0.195]) {
      b.add(rounded(0.147, 0.133, 0.294, 0.055), f.dark, at(x, 0.083, -1.17));
      b.add(rounded(0.146, 0.027, 0.297, 0.012, 1), m.rubber, at(x, 0.02, -1.17));
      b.add(new THREE.CylinderGeometry(0.067, 0.074, 0.16, 12), f.dark, at(x, 0.172, -1.23));
      b.add(new THREE.CircleGeometry(0.054, 12), m.black, at(x, 0.254, -1.23, -PI / 2));
      for (let i = 0; i < 4; i++) bar(b, f.oak, 0.005, [x - 0.033, 0.138 + i * 0.021, -1.16], [x + 0.033, 0.15 + i * 0.021, -1.16]);
    }
    sconce(b, f, at(-0.42, 2.68, -1.684));
    b.light([-0.42, 2.58, -1.23], 'wall', 0, undefined, { embedded: true, aim: [0.33, -0.89, 0.31], cone: 69, fill: true });
    return b.build();
  },
};

/** Amber patterned glass on the left of the climb. Keep the wire pitch constant between panes. */
function wiredLight() {
  const map = canvasTexture(256, 512, (c) => {
    const g = c.createRadialGradient(120, 104, 5, 128, 160, 392);
    g.addColorStop(0, '#ffe199');
    g.addColorStop(0.45, '#d28a3d');
    g.addColorStop(1, '#582d17');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 6400; i++) {
      c.fillStyle = i % 2 ? '#fffbd71b' : '#251c1015';
      c.fillRect((i * 41) % 257, (i * 311) % 509, 2, 5);
    }
    c.lineWidth = 1.45;
    c.strokeStyle = '#3d240b9d';
    c.beginPath();
    for (let i = -256; i < 512; i += 16) for (const s of [-1, 1]) {
      c.moveTo(i, 0);
      c.lineTo(i + s * 256, 512);
    }
    c.stroke();
  });
  return std(0xffedd1, 0.21, 0.13, { map, emissiveMap: map, emissive: 0xffdda2, emissiveIntensity: 1.04 });
}

/** Two flights sharing one profile for treads, per-step solids, navigation nodes and balustrades.
 * Local x = -2 at the foot (54 m), x = 6 at the high landing (62 m). */
const climb: PieceDef = {
  id: 'ud_access_stair', family: 'structure', footprint: [2, 1],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const f = finishes(m);
    const wire = wiredLight();
    // Avoid 0.30 m treads exactly spanning three Recast voxels. On the full deck
    // rounding at the voxel edges erased the walkable strip above the first riser.
    const run = 3.38;
    const landingStart = run - 2;
    const landingEnd = 6 - run;
    const rise = 2;
    const n = 11;
    const dx = run / n;
    const dy = rise / n;
    const half = 1.68;
    b.nav(-2.4, 0, 0);
    function step(x: number, y: number, depth: number, landing: boolean) {
      const centre = x + depth / 2;
      b.add(new THREE.BoxGeometry(depth, y - 0.039, 3.34), f.dark, at(centre, (y - 0.039) / 2, 0));
      b.add(new THREE.BoxGeometry(depth, 0.039, 3.36), m.rubber, at(centre, y - 0.0195, 0));
      b.add(new THREE.BoxGeometry(0.046, 0.035, 3.355), f.bronze, at(x + 0.017, y - 0.014, 0));
      b.solid(x, 0, -half, x + depth, y, half, 'rubber');
      if (landing) tiles(b, f, x, y, depth);
      for (const s of [-1, 1]) {
        const z = s * (half - 0.06);
        const top = y + 1.01 - (landing ? 0 : dy / 2);
        bar(b, f.cream, 0.023, [centre, y, z], [centre, top, z]);
        bar(b, f.bronze, 0.046, [centre, y, z], [centre, y + 0.063, z]);
        b.solid(x, y, z - 0.055, x + depth, y + 1.04, z + 0.055);
      }
    }
    for (const flight of [0, 1]) {
      const x = -2 + flight * (8 - run);
      const y = flight * rise;
      for (let i = 0; i < n; i++) {
        const top = y + (i + 1) * dy;
        step(x + i * dx, top, dx, false);
        b.nav(x + (i + 0.5) * dx, top, i % 2 ? 0.5 : -0.5);
      }
      for (const s of [-1, 1]) {
        const z = s * (half - 0.06);
        bar(b, f.oak, 0.055, [x, y + 1.01, z], [x + run, y + 3.01, z]);
        for (const edge of [0, 1]) {
          const xx = x + edge * run;
          const yy = y + edge * rise;
          bar(b, f.cream, 0.061, [xx, yy, z], [xx, yy + 1.01, z]);
          bar(b, f.bronze, 0.074, [xx, yy + 0.88, z], [xx, yy + 1.04, z]);
          b.add(new THREE.SphereGeometry(0.071, 12, 8), f.oak, at(xx, yy + 1.04, z));
        }
        // Wall panelling follows the pitch of the stringers.
        const panel = new THREE.BoxGeometry(run, 1.22, 0.044);
        panel.applyMatrix4(new THREE.Matrix4().makeShear(rise / run, 0, 0, 0, 0, 0));
        b.add(panel, f.green, at(x + run / 2, y + 1.54, s * 1.672));
        bar(b, f.oak, 0.032, [x, y + 1.16, s * 1.646], [x + run, y + 3.16, s * 1.646]);
      }
      sconce(b, f, at(x + 1.62, y + 3.15, 1.66, 0, PI));
      b.light([x + 1.6, y + 3, -1.32], 'wall', 0, undefined, { embedded: true, aim: [0.1, -0.72, 0.68], cone: 70, fill: true });
    }
    step(landingStart, 2, landingEnd - landingStart, true);
    b.nav(2, 2, 0);
    b.nav(6, 4, 0);
    for (const s of [-1, 1]) {
      bar(b, f.oak, 0.055, [landingStart, 3.01, s * 1.62], [landingEnd, 3.01, s * 1.62]);
      b.add(new THREE.BoxGeometry(landingEnd - landingStart, 1.16, 0.05), f.green, at(2, 2.58, s * 1.666));
      b.add(new THREE.BoxGeometry(landingEnd - landingStart, 0.055, 0.065), f.oak, at(2, 3.16, s * 1.657));
      for (const x of [1.68, 2.32]) bar(b, f.cream, 0.022, [x, 2, s * 1.62], [x, 3, s * 1.62]);
    }
    for (let i = 0; i < 11; i++) {
      const x = -2.65 + i * 0.81;
      const bottom = 1.29 + Math.min(2, Math.max(0, x + 2) * rise / run) + Math.max(0, x - landingEnd) * rise / run;
      b.add(new THREE.BoxGeometry(0.807, 1.91, 0.105), f.oak, at(x, bottom + 0.94, -1.667));
      b.add(new THREE.PlaneGeometry(0.744, 1.785), wire, at(x, bottom + 0.94, -1.61));
      b.add(new THREE.BoxGeometry(0.045, 1.84, 0.05), f.oak, at(x - 0.375, bottom + 0.94, -1.597));
      b.add(new THREE.BoxGeometry(0.796, 0.035, 0.074), f.bronze, at(x, bottom + 0.053, -1.57));
    }
    tiles(b, f, 6, 4, 3.75);
    for (const z of [0.82, 1.06, 1.29]) bar(b, m.steelBrushed, 0.067, [-5.72, 7.19, z], [9.75, 7.19, z]);
    for (const x of [-1.86, 1.98, 5.92]) {
      b.add(new THREE.BoxGeometry(0.13, 0.19, 3.49), f.cream, at(x, 7.05, 0));
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.134, 0.695, 0.17), f.cream, at(x, 6.83, 1.478 * s, -s * PI / 4));
    }
    b.add(new THREE.BoxGeometry(0.076, 1.16, 3.52), f.green, at(9.655, 4.58, 0));
    b.add(new THREE.BoxGeometry(0.106, 0.07, 3.52), f.oak, at(9.638, 5.16, 0));
    plaque(b, f, '← MUSTER', 1.57, 0.385, at(9.58, 5.75, -0.31, 0, -PI / 2));
    sconce(b, f, at(9.59, 6.35, -0.31, 0, -PI / 2));
    b.add(rounded(0.118, 0.395, 0.238, 0.03, 1), f.dark, at(9.585, 5.59, 0.47));
    for (let i = 0; i < 7; i++) b.add(new THREE.BoxGeometry(0.021, 0.009, 0.153), f.bronze, at(9.519, 5.58 + i * 0.02, 0.47));
    bar(b, f.bronze, 0.03, [9.5, 5.47, 0.47], [9.534, 5.47, 0.47]);
    bar(b, f.dark, 0.015, [9.619, 5.77, 0.47], [9.619, 7.5, 0.47]);
    const number = canvasTexture(128, 192, (c) => {
      c.fillStyle = '#a76935';
      c.font = 'bold 182px Georgia, serif';
      c.fillText('2', 16, 155);
    });
    b.add(new THREE.PlaneGeometry(0.51, 0.77), std(0xffffff, 0.35, 0.43, { map: number, alphaTest: 0.5 }), at(9.632, 5.85, 0.99, 0, -PI / 2));
    return b.build();
  },
};

/** Backlit enamel headers, viewed from local +Z. */
function header(b: PieceBuilder, text: string, sub: string, w: number, h: number, frame: THREE.Matrix4) {
  const map = canvasTexture(768, 192, (ctx) => {
    ctx.fillStyle = '#0d2429';
    ctx.fillRect(0, 0, 768, 192);
    ctx.fillStyle = '#ffae52';
    ctx.fillRect(0, 0, 18, 192);
    ctx.font = 'bold 38px Consolas, monospace';
    ctx.fillText(sub, 46, 157, 694);
    ctx.fillStyle = '#e1fff8';
    ctx.font = 'bold 86px Arial, sans-serif';
    ctx.fillText(text, 42, 98, 696);
  });
  b.add(new THREE.PlaneGeometry(w, h), std(0xffffff, 0.46, 0, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.54 }), frame);
}

/** The individual vanes read as tiles in one texture. Clock, case and suspension have their own depth. */
function roster(b: PieceBuilder, f: Trim, frame: THREE.Matrix4) {
  const map = canvasTexture(1536, 512, (c) => {
    c.fillStyle = '#111914';
    c.fillRect(0, 0, 1536, 512);
    c.textAlign = 'center';
    c.fillStyle = '#ffdb93';
    c.font = 'bold 106px Georgia, serif';
    c.fillText('M U S T E R', 746, 108);
    c.font = 'bold 24px Consolas, monospace';
    const departments = ['TRANSIT', 'SECURITY', 'COMMONS', 'GALLEY', 'LAB', 'MEDBAY', 'DIVE BAY', 'FREIGHT', 'LAUNDRY'];
    for (let block = 0; block < 3; block++) {
      const x = 36 + block * 497;
      for (let row = 0; row < departments.length; row++) {
        const y = 151 + row * 38;
        const line = (String.fromCharCode(65 + block) + '0' + (row + 1) + '  ' + departments[row]).padEnd(15);
        for (let col = 0; col < line.length; col++) {
          const xx = x + col * 25;
          c.fillStyle = '#c6b38b';
          c.fillRect(xx, y, 22, 30);
          c.fillStyle = '#252620';
          c.fillText(line[col]!, xx + 11, y + 23);
          c.fillRect(xx, y + 14, 22, 1);
        }
        c.fillStyle = row === 1 || (row + block) % 4 === 0 ? '#d14928' : '#ec9e33';
        c.fillRect(x + 388, y, 70, 29);
        c.fillStyle = '#221d12';
        c.fillText('0' + ((row * 7 + block) % 9), x + 423, y + 23);
      }
    }
  });
  b.add(rounded(5.52, 1.89, 0.26, 0.063, 1), f.bronze, frame);
  b.add(new THREE.BoxGeometry(5.38, 1.785, 0.293), f.dark, frame);
  b.add(new THREE.PlaneGeometry(5.32, 1.745), std(0xffffff, 0.5, 0, { map, emissiveMap: map, emissive: 0xa38e71 }), mul(frame, at(0, 0, 0.151)));
  dial(b, f, mul(frame, at(2.26, 0.606, 0.24)), 0.222, -1.33, true);
  for (const x of [-2.28, 2.28]) {
    bar(b, f.dark, 0.03, [x, 0.92, 0], [x, 3.56, 0], frame);
    for (const y of [1, 1.3, 3.12]) bar(b, f.bronze, 0.057, [x, y - 0.055, 0], [x, y + 0.055, 0], frame);
  }
  for (let i = -4; i <= 4; i++) b.add(new THREE.BoxGeometry(0.028, 1.72, 0.044), f.bronze, mul(frame, at(i * 0.62, 0, -0.152)));
  for (const y of [-0.55, 0.55]) b.add(new THREE.BoxGeometry(5.34, 0.07, 0.084), f.dark, mul(frame, at(0, y, -0.18)));
}

/** Elevated, sealed watch station. Furniture and lights sit behind a continuous strip of glass. */
function watchGallery(b: PieceBuilder, f: Trim, m: Materials) {
  b.add(new THREE.BoxGeometry(15.24, 0.36, 1.82), f.green, at(0, 3.99, -6.8));
  b.add(new THREE.BoxGeometry(15.24, 0.23, 1.82), f.dark, at(0, 6.87, -6.8));
  b.add(new THREE.BoxGeometry(15.19, 0.37, 0.14), f.cream, at(0, 4.33, -6.01));
  b.add(new THREE.PlaneGeometry(15.16, 2.25), m.glass, at(0, 5.63, -6.02));
  b.solid(-7.62, 3.81, -7.72, 7.62, 6.99, -5.88, 'metal');
  for (const y of [4.53, 6.16, 6.73]) b.add(new THREE.BoxGeometry(15.22, 0.067, 0.115), f.dark, at(0, y, -6.02));
  for (let i = -8; i <= 8; i++) b.add(new THREE.BoxGeometry(i % 4 ? 0.046 : 0.11, 2.36, 0.111), f.dark, at(i * 0.945, 5.59, -6.02));
  const back = std(0x976444, 0.82, 0, { emissive: 0x3c2515 });
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 3.78;
    b.add(new THREE.BoxGeometry(3.745, 2.55, 0.078), back, at(x, 5.45, -7.52));
    b.add(new THREE.BoxGeometry(2.42, 0.08, 0.56), f.oak, at(x, 4.92, -7.15));
    b.add(new THREE.BoxGeometry(2.37, 0.71, 0.44), f.green, at(x, 4.53, -7.18));
    for (const s of [-1, 1]) {
      const xx = x + s * 0.72;
      b.add(rounded(0.52, 0.61, 0.12, 0.052, 1), f.dark, at(xx, 5.01, -6.43, 0.13, i * 0.17));
      b.add(new THREE.BoxGeometry(0.49, 0.105, 0.51), f.green, at(xx, 4.68, -6.6));
      bar(b, f.dark, 0.045, [xx, 4.15, -6.6], [xx, 4.68, -6.6]);
    }
    bar(b, f.dark, 0.016, [x, 5.95, -6.86], [x, 6.79, -6.86]);
    b.add(new THREE.CylinderGeometry(0.09, 0.27, 0.18, 16), f.bronze, at(x, 5.94, -6.86));
    b.add(new THREE.CylinderGeometry(0.23, 0.22, 0.04, 16), f.lamp, at(x, 5.83, -6.86));
    b.add(new THREE.BoxGeometry(0.02, 2.58, 1.39), f.dark, at(x + 1.89, 5.46, -6.77));
  }
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.16, 2.66, 1.81), f.dark, at(s * 7.55, 5.46, -6.8));
}

function hallFrame(b: PieceBuilder, f: Trim) {
  // Interrupt the dado for each of the three live door sockets.
  for (const [x, z, yaw, width] of [
    [-3.56, -7.61, 0, 8.12], [5.56, -7.61, 0, 4.12], [-5.56, 7.61, PI, 4.12], [3.56, 7.61, PI, 8.12],
    [-7.61, -5.56, PI / 2, 4.12], [-7.61, 3.56, PI / 2, 8.12], [7.61, 0, -PI / 2, 15.24],
  ] as const) {
    b.add(new THREE.BoxGeometry(width, 1.46, 0.077), f.green, at(x, 0.73, z, 0, yaw));
    b.add(new THREE.BoxGeometry(width, 0.066, 0.105), f.oak, at(x, 1.465, z, 0, yaw));
    b.add(new THREE.BoxGeometry(width, 0.138, 0.106), f.dark, at(x, 0.073, z, 0, yaw));
  }
  for (const z of [-5.67, 0, 5.67]) {
    const shape = new THREE.Shape();
    shape.moveTo(-7.56, 7.22);
    shape.lineTo(7.56, 7.22);
    shape.lineTo(7.56, 7.96);
    shape.lineTo(-7.56, 7.96);
    shape.closePath();
    for (let i = -6; i <= 6; i++) {
      const hole = new THREE.Path();
      hole.absarc(i, 7.56, 0.17, 0, PI * 2);
      shape.holes.push(hole);
    }
    b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.19, bevelEnabled: false, curveSegments: 7 }), f.cream, at(0, 0, z - 0.095));
    for (const y of [7.22, 7.92]) b.add(new THREE.BoxGeometry(15.15, 0.058, 0.346), f.cream, at(0, y, z));
    for (const s of [-1, 1]) {
      const x = s * 7.45;
      b.add(new THREE.BoxGeometry(0.25, 7.25, 0.32), f.cream, at(x, 3.6, z));
      b.add(new THREE.BoxGeometry(0.24, 1.68, 0.32), f.cream, at(x - s * 0.59, 6.69, z, 0, 0, s * PI / 4));
      b.solidC(x, 3.6, z, 0.25, 7.2, 0.32, 'metal');
      for (let y = 0.46; y < 6; y += 0.42) b.add(new THREE.CylinderGeometry(0.027, 0.027, 0.034, 6), f.bronze, at(x, y, z + 0.16, PI / 2));
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [-4.5, 1.3, 6.82]) sconce(b, f, at(7.57 * s, 2.62, z, 0, -s * PI / 2));
    for (const y of [4.06, 4.23]) bar(b, f.bronze, 0.03, [s * 7.45, y, -5.84], [s * 7.45, y, 7.6]);
    for (const x of [-6.3, -1.6, 5.85]) {
      if (s > 0 && x === -1.6) continue;
      sconce(b, f, at(x, 2.51, 7.55 * s, 0, s > 0 ? PI : 0));
    }
  }
}

function downlight(b: PieceBuilder, f: Trim, x: number, z: number) {
  bar(b, f.dark, 0.028, [x, 6.28, z], [x, 8, z]);
  b.add(new THREE.CylinderGeometry(0.14, 0.415, 0.274, 20), f.dark, at(x, 6.26, z));
  b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), f.bronze, at(x, 6.116, z));
  const emissive = glow(0xd5edff, 1.6, 0x192026);
  const lens = b.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.36, 0.067, 20), emissive));
  lens.position.set(x, 6.06, z);
  b.light([x, 6, z], 'ceiling', 0, undefined, {
    embedded: true, emissive, aim: [0, -1, 0], cone: 54, fill: { ahead: 1.1, share: 0.54 },
    optics: { decay: 1.4, penumbra: 0.68 },
  });
}

const atrium: PieceDef = {
  id: 'ud_assembly', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const f = finishes(m);
    hallFrame(b, f);
    watchGallery(b, f, m);
    roster(b, f, at(1.53, 4.45, -1.98));
    b.solidC(1.53, 4.45, -1.98, 5.52, 1.89, 0.33, 'metal');
    b.light([-1.65, 2.52, -7.16], 'wall', 0, undefined, { embedded: true, aim: [0.47, -0.76, 0.45], cone: 72, fill: true });
    b.light([-7.04, 2.6, -4.34], 'wall', 0, undefined, { embedded: true, aim: [0.36, -0.56, 0.74], cone: 73, fill: true });
    downlight(b, f, -2.64, -3.23);
    downlight(b, f, 0.39, 2.24);
    downlight(b, f, -4.1, 5.06);
    const stripe = new THREE.CatmullRomCurve3([V(-2, 0, 7.72), V(-1.8, 0, 4), V(-2.16, 0, 0.1), V(-4.3, 0, -1.93), V(-7.6, 0, -2)]);
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= 54; i++) {
      const p = stripe.getPoint(i / 54);
      const t = stripe.getTangent(i / 54);
      for (const s of [-0.044, 0.044]) positions.push(p.x - s * t.z, 0.009, p.z + s * t.x);
      const k = 2 * i;
      if (i) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
    const line = new THREE.BufferGeometry();
    line.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    line.setIndex(indices);
    line.computeVertexNormals();
    b.add(line, f.cream);
    // Left turn to Security, still visible when the scripted door is shut.
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.537, 0.006, 0.09), f.cream, at(-6.35, 0.012, -2 + s * 0.16, 0, -s * 0.69));
    b.add(new THREE.BoxGeometry(0.062, 0.115, 2.66), f.bronze, at(-7.654, 2.696, -2));
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.062, 2.55, 0.09), f.bronze, at(-7.654, 1.293, -2 + s * 1.315));
    }
    return b.build();
  },
};

/** Shoulder yoke, twin flotation pads, webbing and buckle, lying flat on a shelf. */
function vest(b: PieceBuilder, f: Trim, orange: THREE.Material, frame: THREE.Matrix4, loose = false) {
  for (const s of [-1, 1]) {
    b.add(rounded(0.224, 0.139, 0.532, 0.057, 1), orange, mul(frame, at(s * 0.129, 0, 0.029, 0, s * 0.053)));
    b.add(new THREE.BoxGeometry(0.149, 0.008, 0.07), f.cream, mul(frame, at(s * 0.126, 0.071, -0.109)));
    b.add(new THREE.BoxGeometry(0.04, 0.145, 0.079), f.dark, mul(frame, at(s * 0.24, 0, 0.153)));
  }
  b.add(rounded(0.454, 0.132, 0.122, 0.048, 1), orange, mul(frame, at(0, 0.016, -0.24)));
  b.add(new THREE.BoxGeometry(0.49, 0.012, 0.079), f.dark, mul(frame, at(0, 0.076, 0.153)));
  b.add(rounded(0.118, 0.029, 0.09, 0.009, 1), f.bronze, mul(frame, at(0, 0.085, 0.153)));
  b.add(new THREE.BoxGeometry(0.061, 0.014, 0.059), f.dark, mul(frame, at(0, 0.098, 0.153)));
  if (loose) {
    b.add(rounded(0.058, 0.018, 0.236, 0.008, 1), f.dark, mul(frame, at(0.113, 0.084, 0.247)));
    b.add(new THREE.BoxGeometry(0.058, 0.54, 0.016), f.dark, mul(frame, at(0.113, -0.179, 0.361, -0.022)));
    b.add(rounded(0.078, 0.066, 0.022, 0.007, 1), f.bronze, mul(frame, at(0.113, -0.448, 0.368)));
  }
}

/** Local +Z faces the queue. The return brings the unfinished handover into view from the stair. */
const issue: PieceDef = {
  id: 'ud_muster_bank', family: 'prop', footprint: [0, 0],
  generate(_p, rng, m) {
    const b = new PieceBuilder();
    const f = finishes(m);
    const orange = enamel(0xf26521, 0.78);
    const faded = enamel(0xf68032, 0.85);
    b.add(new THREE.BoxGeometry(9.16, 3.12, 0.11), f.green, at(0, 1.56, -2));
    b.solid(-4.58, 0, -2.06, 4.58, 3.12, -1.23);
    for (let i = 0; i <= 8; i++) {
      const x = (i - 4) * 1.13;
      b.add(new THREE.BoxGeometry(0.062, 3.1, 0.745), f.oak, at(x, 1.55, -1.61));
      if (i === 8) continue;
      for (let j = 0; j < 5; j++) {
        const y = 0.365 + j * 0.54;
        b.add(new THREE.BoxGeometry(1.073, 0.045, 0.73), f.oak, at(x + 0.565, y, -1.603));
        for (const side of [0.303, 0.827]) {
          // Empty lower bays and interruptions at hand height break up the stacks.
          const count = j < 1 ? 0 : rng.int(0, j === 4 ? 2 : 3);
          for (let k = 0; k < count; k++) {
            vest(b, f, rng.chance(0.7) ? orange : faded, at(x + side, y + 0.097 + k * 0.157, -1.59 + rng.range(-0.02, 0.08), 0, rng.range(-0.042, 0.042)));
          }
        }
      }
    }
    const labels = canvasTexture(2048, 96, (c) => {
      c.fillStyle = '#1e221e';
      c.fillRect(0, 0, 2048, 96);
      c.font = 'bold 76px Georgia, serif';
      c.textAlign = 'center';
      c.fillStyle = '#f5c789';
      for (let i = 0; i < 8; i++) c.fillText(String(i + 1), 128 + 256 * i, 72);
    });
    b.add(new THREE.BoxGeometry(9.14, 0.45, 0.77), f.oak, at(0, 2.93, -1.61));
    b.add(new THREE.PlaneGeometry(9.04, 0.41), std(0xffffff, 0.52, 0.2, { map: labels, emissive: 0xb89563, emissiveMap: labels }), at(0, 2.93, -1.216));
    b.add(new THREE.BoxGeometry(9.01, 1.06, 0.72), f.green, at(0, 0.53, 0));
    b.add(rounded(9.15, 0.092, 0.91, 0.025, 1), f.oak, at(0, 1.095, 0));
    b.solid(-4.55, 0, -0.42, 4.55, 1.14, 0.45);
    b.add(new THREE.BoxGeometry(0.72, 1.06, 4.31), f.green, at(4.145, 0.53, 2.519));
    b.add(rounded(0.86, 0.092, 4.32, 0.025, 1), f.oak, at(4.145, 1.095, 2.608));
    b.solid(3.72, 0, 0.45, 4.55, 1.14, 4.75);
    bar(b, f.bronze, 0.028, [-4.46, 0.92, 0.5], [3.66, 0.92, 0.5]);
    bar(b, f.bronze, 0.028, [4.636, 0.92, -0.28], [4.636, 0.92, 4.63]);
    for (let i = 0; i <= 6; i++) {
      const x = -4.42 + i * 1.34;
      b.add(new THREE.BoxGeometry(0.052, 1, 0.057), f.oak, at(x, 0.55, 0.37));
      bar(b, f.bronze, 0.02, [x, 0.92, 0.36], [x, 0.92, 0.5]);
    }
    for (let i = 0; i <= 5; i++) {
      const z = i * 0.9;
      b.add(new THREE.BoxGeometry(0.052, 1, 0.057), f.oak, at(4.52, 0.55, z));
      bar(b, f.bronze, 0.02, [4.49, 0.92, z], [4.65, 0.92, z]);
    }
    for (let i = 0; i < 3; i++) vest(b, f, i === 2 ? orange : faded, at(-2.2, 1.22 + i * 0.161, 0.02, 0, i * 0.04));
    vest(b, f, orange, at(0.83, 1.22, 0.185, 0, -0.11), true);
    vest(b, f, orange, at(4.32, 1.22, 3.88, 0, PI / 2), true);
    vest(b, f, faded, at(4.08, 1.23, 3.37, 0, 1.42));
    const paper = canvasTexture(256, 384, (c) => {
      c.fillStyle = '#fff6d8';
      c.fillRect(0, 0, 256, 384);
      c.fillStyle = '#484631';
      c.font = 'bold 19px Arial';
      c.fillText('LIFEJACKET ISSUE', 22, 44);
      for (let i = 0; i < 15; i++) {
        c.fillRect(18, 68 + i * 20, 220, 1);
        if (i < 6) c.fillText('✓', 201, 66 + i * 20);
      }
      c.fillRect(190, 48, 1, 300);
    });
    b.add(new THREE.BoxGeometry(0.39, 0.016, 0.284), f.dark, at(4.26, 1.15, 2.759, 0, 0.15));
    b.add(new THREE.PlaneGeometry(0.262, 0.36), std(0xffffff, 0.84, 0, { map: paper }), at(4.26, 1.162, 2.759, -PI / 2, PI / 2 + 0.15));
    bar(b, orange, 0.007, [4.29, 1.151, 2.5], [4.4, 1.151, 2.39]);
    b.add(new THREE.CylinderGeometry(0.13, 0.15, 0.05, 24), f.bronze, at(3.913, 1.167, 2.56));
    b.add(pipe([V(3.913, 1.18, 2.56), V(3.913, 1.64, 2.56), V(4.08, 1.76, 2.56), V(4.23, 1.69, 2.56)], 0.018), f.bronze);
    b.add(new THREE.SphereGeometry(0.177, 20, 9, 0, PI * 2, 0, PI / 2), f.bronze, at(4.23, 1.53, 2.56));
    b.add(new THREE.CylinderGeometry(0.161, 0.155, 0.02, 20), f.lamp, at(4.23, 1.522, 2.56));
    b.light([4.23, 1.476, 2.56], 'wall', 0, undefined, { embedded: true, aim: [0, -1, 0], cone: 73, fill: true });
    return b.build();
  },
};

const waiting: PieceDef = {
  id: 'ud_muster_seat', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const f = finishes(m);
    seat(b, f, 2.65, at(0, 0, 0));
    b.solid(-1.325, 0, -0.26, 1.325, 0.46, 0.245);
    b.solid(-1.325, 0.46, -0.28, 1.325, 0.94, -0.134);
    const canvas = enamel(0x897452, 0.9);
    const side = strParam(p, 'bag', 'right');
    const x = side === 'right' ? 0.86 : -0.83;
    const bag = at(x, 0.21, 0.375, 0, 0.074);
    b.add(rounded(0.661, 0.41, 0.407, 0.103), canvas, bag);
    for (const s of [-1, 1]) {
      b.add(rounded(0.038, 0.425, 0.419, 0.017, 1), f.dark, mul(bag, at(s * 0.212, 0, 0)));
      b.add(rounded(0.085, 0.176, 0.259, 0.035, 1), canvas, mul(bag, at(s * 0.334, -0.036, 0)));
      b.add(pipe([V(-0.202, 0.2, 0.11 * s), V(-0.122, 0.29, 0.07 * s), V(0.122, 0.29, 0.08 * s), V(0.202, 0.2, 0.11 * s)], 0.017), f.dark, bag);
    }
    b.add(new THREE.BoxGeometry(0.098, 0.141, 0.007), f.cream, mul(bag, at(0.18, 0.097, 0.217, 0, 0, -0.22)));
    for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(0.066, 0.005, 0.005), f.dark, mul(bag, at(0.19 - i * 0.003, 0.131 - i * 0.015, 0.223, 0, 0, -0.22)));
    b.solidC(x, 0.206, 0.375, 0.74, 0.412, 0.42);
    if (p.coat) {
      const knit = enamel(0x463c48, 0.9);
      for (let i = 0; i < 7; i++) {
        const u = 0.38 + i * 0.072;
        b.add(pipe([V(u, 0.56 + 0.09 * Math.sin(i), -0.331), V(u, 0.973, -0.27), V(u, 0.977, -0.137), V(u, 0.54, -0.098), V(u, 0.51, 0.173)], 0.05, 1, 7), knit);
      }
    }
    return b.build();
  },
};

/** Open vault. A lit, empty recess and bloody palm reader opposite the bank of monitors. */
const safe: PieceDef = {
  id: 'ud_vault', family: 'prop', footprint: [0, 0],
  generate(_p, rng, m) {
    const b = new PieceBuilder();
    const cyan = glow(0x7cfff6, 2.1);
    const stain = std(0x641b17, 0.28);
    b.add(rounded(1.24, 0.83, 0.52, 0.04), m.paintDark, at(0, 0.415, 0));
    b.add(rounded(1.24, 1.08, 0.11, 0.026), m.black, at(0, 1.35, -0.207));
    for (const s of [-1, 1]) {
      b.add(rounded(0.115, 1.12, 0.53, 0.018), m.steel, at(s * 0.56, 1.35, 0));
      b.add(rounded(1.035, 0.11, 0.53, 0.017), m.steelBrushed, at(0, 1.35 + s * 0.5, 0));
      b.add(new THREE.BoxGeometry(0.019, 0.86, 0.012), cyan, at(s * 0.485, 1.35, -0.1));
      b.add(new THREE.CylinderGeometry(0.048, 0.048, 0.19, 12), m.steel, at(-0.57, 1.35 + s * 0.31, 0.294));
    }
    b.add(rounded(0.42, 0.34, 0.03, 0.02), m.steelBrushed, at(0, 1.29, -0.125));
    b.add(rounded(0.196, 0.125, 0.018, 0.009), m.black, at(0, 1.29, -0.104));
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.024, 0.07, 0.04), m.steel, at(s * 0.092, 1.29, -0.082));
    b.add(rounded(1.21, 0.34, 0.17, 0.03), m.paintDark, at(0, 2.11, -0.12));
    header(b, 'FULL ACCESS', '01   /   EMERGENCY ISSUE', 1.14, 0.29, at(0, 2.11, -0.028));
    const hinge = at(-0.57, 1.35, 0.29, 0, -1.93, 0);
    b.add(rounded(1.04, 1.03, 0.112, 0.024), m.paintDark, hinge.clone().multiply(at(0.52, 0, 0)));
    b.add(rounded(0.88, 0.88, 0.05, 0.018), m.steel, hinge.clone().multiply(at(0.52, 0, -0.07)));
    for (let i = -2; i <= 2; i++) b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.21, 10), m.steelBrushed, hinge.clone().multiply(at(1.037, i * 0.17, 0, 0, 0, Math.PI / 2)));
    b.add(rounded(0.31, 0.47, 0.28, 0.03), m.steelBrushed, at(0.83, 1.35, -0.074));
    b.add(rounded(0.25, 0.37, 0.03, 0.016), m.black, at(0.83, 1.35, 0.075));
    b.add(new THREE.BoxGeometry(0.204, 0.015, 0.02), cyan, at(0.83, 1.497, 0.09));
    b.add(new THREE.CircleGeometry(0.058, 16), stain, at(0.83, 1.297, 0.098));
    for (let i = 0; i < 4; i++) b.add(rounded(0.016, rng.range(0.07, 0.12), 0.006, 0.003), stain, at(0.79 + i * 0.03, 1.392, 0.099, 0, 0, (1.5 - i) * 0.14));
    for (let i = 0; i < 14; i++) b.add(new THREE.CircleGeometry(rng.range(0.003, 0.012), 8), stain, at(0.83 + rng.range(-0.095, 0.09), rng.range(1.19, 1.33), 0.104));
    b.solid(-0.62, 0, -0.26, 1, 2.28, 0.27, 'metal');
    b.solid(-0.96, 0.83, 0.26, -0.54, 1.9, 1.34, 'metal');
    return b.build();
  },
};

/** Close the 2.6 m step in the ceiling where the stair opens onto the lower deck. */
const soffit: PieceDef = {
  id: 'ud_stair_soffit', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    b.add(new THREE.BoxGeometry(4, 2.7, 0.22), m.paintDark, at(0, 6.29, 0));
    for (const x of [-1.62, -0.81, 0, 0.81, 1.62]) {
      b.add(new THREE.BoxGeometry(0.1, 2.64, 0.16), m.steel, at(x, 6.31, -0.165));
    }
    b.add(rounded(3.5, 0.86, 0.18, 0.03), m.steelBrushed, at(0, 5.57, -0.31));
    header(b, 'DEPARTURE', 'LOWER ACCESS    /    DECK 01', 3.38, 0.76, at(0, 5.57, -0.408, 0, Math.PI, 0));
    b.solid(-2, 4.95, -0.4, 2, 7.64, 0.11, 'metal');
    return b.build();
  },
};

export const UPPER_OPENING_PIECES = [accessHatch, hooks, climb, atrium, issue, waiting, safe, soffit];
