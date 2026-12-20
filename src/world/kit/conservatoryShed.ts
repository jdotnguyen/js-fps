import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, boxUv, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { canvasTex } from './conservatory.ts';
import { FOREST_Y } from './conservatoryLayout.ts';
import { lathe } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

// The imported props are placed by C01. Keep their contact prints in the
// same frame as the GLBs. Both grips are on local -Z, towards the aisle.
export const shedTools = {
  watering_can_metal_01: { x: 10.58, z: 5.57, yaw: 205 },
  trowel_01: { x: 10.9, z: 6.11, yaw: 233 },
} as const;
const benchTop = 0.9;
const trayCentres = [3.76, 4.34, 4.92];
const potAt = { x: 10.57, z: 6.06 };
const hatAt = { x: 10.53, z: 7.13 };
const cupAt = { x: 10.98, z: 6.84, yaw: -0.87 };
const gloves = [-1, 1].map(hand => ({
  hand, x: 10.956 + hand * 0.018, z: 7.26 - hand * 0.106, yaw: -Math.PI / 2 + hand * 0.09,
}));

/** Small contacts and soft shadows from the west eave. The can's base is
 * 75 mm behind its pivot. Only the blade of the trowel touches the planks. */
function worktopShade(): THREE.Texture {
  return canvasTex(384, 1536, c => {
    c.scale(384, 1536 / 4.4);
    c.translate(-10.2, -3.4);
    const print = (x: number, z: number, rx: number, rz: number, alpha: number) => {
      c.save();
      c.translate(x, z);
      c.scale(rx, rz);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, '#000');
      g.addColorStop(0.52, '#000d');
      g.addColorStop(0.82, '#0003');
      g.addColorStop(1, '#0000');
      c.globalAlpha = alpha;
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
    c.save();
    for (const z of trayCentres) {
      c.shadowColor = '#000c';
      c.shadowBlur = 18;
      c.fillStyle = '#0009';
      c.fillRect(10.28, z - 0.268, 0.84, 0.536);
    }
    c.restore();
    const can = shedTools.watering_can_metal_01;
    c.save();
    c.translate(can.x, can.z);
    c.rotate(-THREE.MathUtils.degToRad(can.yaw));
    print(0, -0.075, 0.213, 0.213, 0.95);
    print(-0.056, -0.147, 0.197, 0.223, 0.52);
    print(-0.034, 0.119, 0.06, 0.167, 0.24);
    c.restore();
    const trowel = shedTools.trowel_01;
    c.save();
    c.translate(trowel.x, trowel.z);
    c.rotate(-THREE.MathUtils.degToRad(trowel.yaw));
    print(0, 0.077, 0.069, 0.142, 0.89);
    print(0.01, -0.099, 0.034, 0.127, 0.48);
    c.restore();
    print(potAt.x + 0.052, potAt.z + 0.034, 0.153, 0.121, 0.56);
    print(hatAt.x, hatAt.z, 0.321, 0.36, 0.87);
    print(hatAt.x + 0.035, hatAt.z + 0.013, 0.264, 0.304, 0.32);
    print(cupAt.x, cupAt.z, 0.078, 0.078, 0.96);
    print(cupAt.x + 0.042, cupAt.z + 0.021, 0.099, 0.081, 0.48);
    for (const { x, z, yaw } of gloves) {
      c.save();
      c.translate(x, z);
      c.rotate(-yaw);
      print(0, -0.021, 0.096, 0.158, 0.89);
      print(0, -0.086, 0.091, 0.074, 0.73);
      for (let i = 0; i < 4; i++) print((i - 1.5) * 0.025, 0.076, 0.024, 0.067, 0.62);
      c.restore();
    }
  });
}

/** A shaded propagation bench with open sides toward the garden and the stair.
 * Horizontal measurements are in dome space. Heights below are above the soil. */
export function dressShed(b: PieceBuilder, mb: MergeBuilder, wood: THREE.Material): void {
  const rng = new Rng('conservatory:propagation');
  const flat = (name: string, color: number, roughness = 0.8, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ name: 'shed_' + name, color, roughness, metalness });
    m.emissive.copy(m.color).multiply(new THREE.Color(0xffcf8c));
    m.emissiveIntensity = 0.15;
    return m;
  };
  if (wood instanceof THREE.MeshStandardMaterial) {
    wood.emissiveMap = wood.map;
    wood.emissive.setHex(0xffbc6a);
    wood.emissiveIntensity = 0.16;
  }
  const bone = flat('enamel', 0xbeb198, 0.67);
  // Salt bloom under the rims and weathering on the exposed edges.
  const wear = new Rng('cons:pottery');
  bone.map = canvasTex(256, 512, c => {
    c.fillStyle = '#fffdf7';
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) {
      const x = wear.next() * 256, y = wear.next() * 512;
      c.fillStyle = i % 8 ? '#a778422c' : '#5d321786';
      c.fillRect(x, y, wear.range(0.4, 2.9), wear.range(0.2, 1.6));
      if (i % 8 === 0) {
        c.fillStyle = '#ad60262c';
        c.fillRect(x, y, 1.5, wear.range(1, 24));
      }
    }
  });
  const dark = flat('charcoal', 0x242e29);
  const ochre = flat('clay', 0xc26339);
  ochre.map = canvasTex(256, 256, c => {
    const glaze = c.createLinearGradient(0, 0, 0, 256);
    glaze.addColorStop(0, '#653e2f');
    glaze.addColorStop(0.42, '#efc4a7');
    glaze.addColorStop(0.54, '#ffeadb');
    glaze.addColorStop(0.75, '#96664a');
    glaze.addColorStop(0.85, '#ffc8a3');
    glaze.addColorStop(1, '#8b6447');
    c.fillStyle = glaze;
    c.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 2200; j++) {
      c.fillStyle = j % 3 ? '#ffedde50' : '#46231956';
      c.fillRect(wear.next() * 256, wear.next() * 256, wear.range(0.5, 4), 1);
    }
  });
  ochre.bumpMap = ochre.map;
  ochre.bumpScale = 0.004;
  const cream = flat('porcelain', 0xfff2dc, 0.35);
  cream.map = canvasTex(512, 256, c => {
    c.fillStyle = '#fffdf4';
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#305b42';
    for (const x of [128, 384]) {
      c.fillRect(x, 140, 2, 44);
      for (let i = 0; i < 3; i++) for (const sign of [-1, 1]) {
        c.beginPath();
        c.ellipse(x + sign * 10, 169 - 11 * i, 12, 4, -sign * 0.63, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
  const bronze = flat('hardware', 0x9e763f, 0.5, 0.5);
  const green = flat('sage', 0x346052, 0.5);
  const soil = flat('compost', 0x301d11);
  const lamp = new THREE.MeshStandardMaterial({
    name: 'shed_grow_light', emissive: 0xffd08a, emissiveIntensity: 1.2, color: 0xb9a384,
  });
  lamp.userData.glow = true;
  const pos = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => at(x, FOREST_Y + y, z, rx, ry, rz);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) =>
    mb.add(boxUv(w, h, d, 2), mat, pos(x, y, z));
  const block = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    b.solidC(x, FOREST_Y + y, z, w, h, d, 'metal');
  type Point = [number, number, number];
  const rod = (p: Point, q: Point, radius: number, mat: THREE.Material) =>
    mb.add(cylinderBetween(new THREE.Vector3(...p), new THREE.Vector3(...q), radius, 7), mat, at(0, FOREST_Y, 0));

  // The canopy shadows are live. Small contacts under the tools and the
  // warm wash from the grow bar are finer than the dome's shadow texels.
  const decals = new MergeBuilder();
  const wash = canvasTex(64, 64, c => {
    const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, '#ffffff');
    fade.addColorStop(0.42, '#ffffffce');
    fade.addColorStop(1, '#ffffff00');
    c.fillStyle = fade;
    c.fillRect(0, 0, 64, 64);
  });
  const shade = new THREE.MeshBasicMaterial({
    map: wash, color: 0x190f07, transparent: true, opacity: 0.68, depthWrite: false,
  });
  const pool = new THREE.MeshBasicMaterial({
    map: wash, color: 0xffb957, transparent: true, opacity: 0.17, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const contact = (x: number, y: number, z: number, w: number, d: number, mat = shade) =>
    decals.add(new THREE.PlaneGeometry(w, d), mat, pos(x, y + 0.001, z, -Math.PI / 2));

  // A level wood deck and a slatted sunshade. The open west eave admits
  // the oblique dome sunlight across the trays and the east wall.
  box(12.4, 0.016, 5.2, 4.96, 0.064, 5.48, wood);
  block(12.4, 0.016, 5.2, 4.96, 0.064, 5.48);
  for (const x of [10.02, 14.78]) {
    for (const z of [2.56, 7.76]) {
      box(x, 1.53, z, 0.158, 3, 0.158, bone);
      block(x, 1.53, z, 0.158, 3, 0.158);
      for (const y of [0.14, 2.82]) {
        box(x, y, z, 0.18, 0.17, 0.18, green);
        for (const dz of [-0.05, 0.05]) rod([x - 0.1, y, z + dz], [x + 0.1, y, z + dz], 0.014, bronze);
      }
    }
    box(x, 2.97, 5.16, 0.19, 0.19, 5.89, bone);
  }
  for (const z of [2.56, 5.16, 7.76]) box(12.4, 3.11, z, 5.86, 0.12, 0.17, bone);
  for (let i = 0; i < 17; i++) box(9.61 + i * 0.35, 3.22, 5.16, 0.164, 0.08, 5.9, wood);
  box(12.4, 0.57, 2.56, 4.68, 1.08, 0.09, wood);
  box(12.4, 1.14, 2.56, 4.68, 0.08, 0.17, bone);
  block(12.4, 0.605, 2.56, 4.68, 1.15, 0.13);
  box(14.78, 1.48, 5.16, 0.09, 2.89, 5.09, wood);
  block(14.78, 1.48, 5.16, 0.09, 2.89, 5.09);
  for (let j = 0; j < 7; j++) box(14.715, 1.48, 2.94 + j * 0.74, 0.045, 2.86, 0.045, bronze);
  for (const y of [0.095, 2.48]) box(14.68, y, 5.16, 0.045, 0.094, 5.12, green);

  // Propagation table. The can and trowel are level props on the clear
  // middle span, with their bases at FOREST_Y + 0.90.
  const bench = (x: number, z: number, w: number, d: number) => {
    box(x, benchTop - 0.04, z, w, 0.08, d, wood);
    box(x, 0.72, z, w - 0.17, 0.19, d - 0.17, wood);
    box(x, 0.28, z, w - 0.12, 0.055, d - 0.12, wood);
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 0, 1]) {
        const [u, v] = [x + dx * (w / 2 - 0.1), z + dz * (d / 2 - 0.1)];
        box(u, 0.44, v, 0.135, 0.78, 0.135, wood);
        box(u, 0.108, v, 0.149, 0.12, 0.149, green);
        contact(u, 0.048, v, 0.36, 0.36);
        rod([u - 0.08, 0.735, v], [u + 0.08, 0.735, v], 0.019, bronze);
      }
    }
    block(x, 0.475, z, w, 0.85, d);
  };
  bench(10.7, 5.6, 1, 4.4);
  bench(12.2, 3.02, 4.2, 0.68);
  contact(10.7, 0.048, 5.6, 2.2, 5.6);
  contact(12.2, 0.048, 3.02, 5.3, 1.62);
  const toolShade = new THREE.MeshBasicMaterial({
    name: 'shed_worktop_shade', map: worktopShade(), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  contact(10.7, benchTop, 5.6, 1, 4.4, toolShade);
  // Soil spilled from the seed trays and brass fasteners sunk into the planks.
  for (let i = 0; i < 78; i++) {
    const x = 10.66 + wear.range(-0.18, 0.18);
    const z = 5.91 + wear.next() ** 2 * 0.33;
    const r = wear.range(0.002, 0.009);
    mb.add(new THREE.IcosahedronGeometry(r), soil, pos(x, 0.901, z, i, i * 2, 0));
  }
  for (const z of [3.52, 5.53, 7.56]) for (const x of [10.36, 10.69, 11.04]) {
    mb.add(new THREE.CylinderGeometry(0.009, 0.013, 0.004, 10), bronze, pos(x, 0.901, z));
    box(x, 0.903, z, 0.002, 0.001, 0.013, dark);
  }

  // A painted leaf cutout curves over a segmented rib. Alpha testing keeps
  // the overlapping leaves and the silhouettes in the shadow map in sync.
  const leafMap = canvasTex(128, 256, c => {
    c.beginPath();
    c.moveTo(64, 254);
    c.bezierCurveTo(63, 211, 5, 245, 4, 156);
    c.bezierCurveTo(3, 71, 50, 77, 64, 1);
    c.bezierCurveTo(75, 74, 124, 60, 124, 162);
    c.bezierCurveTo(124, 245, 66, 204, 64, 254);
    c.clip();
    const g = c.createLinearGradient(0, 236, 0, 10);
    g.addColorStop(0, '#7b8c6c');
    g.addColorStop(0.62, '#ecffc8');
    g.addColorStop(1, '#d4ed8b');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 256);
    c.fillStyle = '#17380125';
    c.fillRect(64, 0, 64, 256);
    c.strokeStyle = '#f8ffb260';
    c.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const y = 229 - i * 17;
        c.beginPath();
        c.moveTo(64, y);
        c.quadraticCurveTo(64 + 44 * side, y - 15, 64 + 64 * side, y - 59);
        c.stroke();
      }
    }
    c.fillStyle = '#f4ffbc9a';
    c.fillRect(63, 0, 2, 256);
  });
  const greens = [0x325428, 0x508537, 0x84a739, 0xc4cf52].map((color, i) => {
    const m = flat('leaf_' + i, color, 0.54);
    m.map = m.emissiveMap = leafMap;
    m.alphaTest = 0.4;
    m.side = THREE.DoubleSide;
    return m;
  });
  const blade = new THREE.PlaneGeometry(1, 1, 2, 3);
  const vertices = blade.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i);
    const t = vertices.getY(i) + 0.5;
    vertices.setXYZ(i, u * 0.7, (0.33 - 0.185 * Math.abs(u)) * Math.sin(t * Math.PI) + 0.065 * t, t);
  }
  blade.computeVertexNormals();
  const sprig = (x: number, y: number, z: number, size: number, count: number, hanging = false) => {
    const start = rng.range(0, 6.28);
    for (let i = 0; i < count; i++) {
      const s = size * rng.range(0.55, 1.25);
      const m = pos(x, y, z, hanging ? rng.range(0.6, 1.51) : rng.range(-1.2, 0.04), start + i * 2.4, rng.range(-0.4, 0.4));
      mb.add(blade.clone(), rng.pick(greens), m.scale(new THREE.Vector3(s, s, s)));
    }
  };
  const pot = (x: number, y: number, z: number, r: number, filled = true) => {
    const h = r * 1.53;
    contact(x, y, z, r * 2.75, r * 2.75);
    const m = pos(x, y, z).scale(new THREE.Vector3(r, h, r));
    mb.add(lathe([[0.64, 0], [0.9, 0.78], [1, 0.79], [1, 1], [0.85, 1], [0.6, 0.07], [0, 0.07]], 22), rng.chance(0.7) ? ochre : bone, m);
    if (filled) {
      mb.add(new THREE.CylinderGeometry(0.85, 0.85, 0.025, 14), soil, m.clone().multiply(at(0, 0.9, 0)));
      sprig(x, y + 0.9 * h, z, 2.22 * r, 16);
    }
  };
  // Seed flats under a suspended strip. Leave room beneath them for empty pots.
  const tags = flat('tray_labels', 0xffffff);
  tags.map = tags.emissiveMap = canvasTex(384, 384, c => {
    c.fillStyle = '#ebe2c5';
    c.fillRect(0, 0, 384, 384);
    c.textAlign = 'center';
    c.font = 'bold 68px sans-serif';
    for (const [i, name] of ['BASIL', 'MINT', 'SAGE'].entries()) {
      c.fillStyle = '#224033';
      c.fillText(name, 192, 84 + i * 128);
      c.fillRect(20, 100 + i * 128, 344, 6);
    }
  });
  for (const [i, z] of trayCentres.entries()) {
    box(10.7, benchTop + 0.0525, z, 0.84, 0.105, 0.536, dark);
    for (let col = 0; col < 5; col++) {
      for (let row = 0; row < 3; row++) {
        const [u, v] = [10.38 + col * 0.16, z + (row - 1) * 0.17];
        box(u, 1.005, v, 0.145, 0.016, 0.155, soil);
        sprig(u, 1.012, v, rng.range(0.08, 0.15), 5);
      }
    }
    // The working side is +X. Angle the tags up toward a standing reader.
    box(11.08, 1.074, z, 0.009, 0.15, 0.018, bone);
    const tag = pos(11.085, 1.15, z, -0.42, Math.PI / 2);
    mb.add(rounded(0.16, 0.058, 0.008, 0.003, 1), bone, tag);
    const label = new THREE.PlaneGeometry(0.15, 0.05);
    const uv = label.getAttribute('uv');
    for (let j = 0; j < uv.count; j++) uv.setY(j, (2 - i + uv.getY(j)) / 3);
    mb.add(label, tags, tag.clone().multiply(at(0, 0, 0.0045)));
    for (let j = 0; j < 2; j++) pot(10.7, 0.308, z + j * 0.26, 0.12, false);
  }
  for (const z of [3.6, 5.06]) rod([10.7, 1.68, z], [10.7, 3.235, z], 0.008, dark);
  box(10.7, 1.65, 4.33, 0.248, 0.085, 1.82, green);
  box(10.7, 1.59, 4.33, 0.21, 0.038, 1.72, lamp);
  contact(10.7, 1.014, 4.33, 1.02, 2.18, pool);
  for (let i = 0; i < 9; i++) pot(10.42 + 0.44 * i, benchTop, rng.range(2.93, 3.1), rng.range(0.106, 0.185));
  for (const y of [1.64, 2.28]) {
    box(14.49, y, 4.2, 0.43, 0.058, 2.75, wood);
    for (const z of [3.1, 5.3]) rod([14.66, y - 0.31, z], [14.31, y, z], 0.022, bronze);
    for (let i = 0; i < 6; i++) pot(14.47, y + 0.029, 3.05 + 0.442 * i, rng.range(0.1, 0.16), i % 3 !== 1);
  }
  for (const z of [6.68, 7.32]) pot(14.26, 0.048, z, 0.29);
  block(14.26, 0.295, 7, 0.52, 0.49, 1.16);
  // Ivy drapes in uneven curtains down the open eaves. Stems start
  // inside the planting channels so the tips read correctly from below.
  const trail = (x: number, y: number, z: number, n: number, size: number) => {
    const depth = 0.51 * size;
    rod([x, y, z], [x, y - n * depth, z], size * 0.024, green);
    for (let j = 0; j <= n; j++) sprig(x, y - j * depth, z, size * (1 - 0.34 * j / n), 2, true);
  };
  for (const x of [9.55, 14.94]) {
    box(x, 3.32, 5.16, 0.19, 0.13, 5.84, green);
    for (let i = 0; i < 23; i++) {
      const z = 2.61 + i * 0.232;
      sprig(x, 3.38, z, 0.28, 6);
      if (i % 5 !== 2) trail(x - 0.07, 3.34, z, rng.int(3, 13), rng.range(0.19, 0.27));
    }
  }
  for (const z of [2.61, 7.84]) {
    box(12.24, 3.32, z, 5.2, 0.13, 0.19, green);
    for (let i = 0; i < 20; i++) {
      const x = 9.81 + 0.255 * i;
      sprig(x, 3.38, z, 0.28, 6);
      if (i % 3) trail(x, 3.33, z, rng.int(2, z > 4 ? 8 : 12), rng.range(0.18, 0.25));
    }
  }
  for (const y of [1.64, 2.28]) {
    for (const z of [3.05, 4.376, 5.26]) {
      rod([14.46, y + 0.21, z], [14.24, y + 0.12, z], 0.006, green);
      trail(14.24, y + 0.12, z, rng.int(4, 8), 0.153);
    }
  }
  blade.dispose();

  // A pot being filled at the blade end. Keep the rest of the middle span
  // free for lifting plants out of the trays.
  pot(potAt.x, benchTop, potAt.z, 0.106, false);
  mb.add(new THREE.CylinderGeometry(0.08, 0.073, 0.035, 24), soil, pos(potAt.x, benchTop + 0.085, potAt.z));

  // The hat, coffee and gloves make this end of the bench a personal space.
  const straw = flat('straw', 0xd8a45e);
  const weave = flat('weave', 0xb4783c);
  // A warped woven sunhat. The bands run parallel to the brim, then
  // climb around the crown with the same stitch pitch.
  straw.map = canvasTex(512, 192, c => {
    c.fillStyle = '#ad7844';
    c.fillRect(0, 0, 512, 192);
    for (let row = 0; row < 32; row++) {
      for (let i = 0; i < 64; i++) {
        const x = i * 8 + 1;
        const y = row * 6;
        c.fillStyle = rng.pick(['#fff8de', '#ffedbd', '#e5c089', '#ffdfaa']);
        c.beginPath();
        c.moveTo(x - 1, y + 0.2);
        c.lineTo(x + 4, y);
        c.lineTo(x + 7, y + 5);
        c.lineTo(x + 2, y + 5);
        c.fill();
      }
    }
  });
  straw.bumpMap = straw.map;
  straw.bumpScale = 0.001;
  const hat = pos(hatAt.x, benchTop - 0.002, hatAt.z).scale(new THREE.Vector3(0.94, 1, 1.06));
  const crown = lathe([[0, 0.002], [0.18, 0.002], [0.22, 0.005], [0.239, 0.012], [0.242, 0.019],
    [0.237, 0.023], [0.21, 0.015], [0.18, 0.012], [0.15, 0.013], [0.122, 0.018],
    [0.115, 0.027], [0.113, 0.065], [0.107, 0.1], [0.105, 0.117], [0.099, 0.126],
    [0.092, 0.132], [0.072, 0.138], [0.05, 0.132], [0, 0.122]], 48);
  const strawPts = crown.attributes.position!;
  for (let i = 0; i < strawPts.count; i++) {
    const x = strawPts.getX(i), z = strawPts.getZ(i);
    const edge = Math.max(0, Math.hypot(x, z) - 0.14);
    strawPts.setY(i, strawPts.getY(i) + edge * (0.09 + 0.09 * Math.sin(3 * Math.atan2(x, z))));
  }
  crown.computeVertexNormals();
  mb.add(crown, straw, hat);
  mb.add(new THREE.CylinderGeometry(0.115, 0.119, 0.035, 40, 1, true), soil, hat.clone().multiply(at(0, 0.045, 0)));
  for (const y of [0.03, 0.061]) {
    mb.add(new THREE.TorusGeometry(y < 0.04 ? 0.119 : 0.115, 0.0019, 4, 40), weave, hat.clone().multiply(at(0, y, 0, Math.PI / 2)));
  }
  const mug = pos(cupAt.x, benchTop, cupAt.z, 0, cupAt.yaw);
  mb.add(lathe([[0.04, 0], [0.05, 0.015], [0.053, 0.107], [0.048, 0.109], [0.043, 0.01]], 24), cream, mug);
  mb.add(new THREE.TorusGeometry(0.033, 0.007, 6, 18), cream, mug.clone().multiply(at(0, 0.054, -0.054, 0, Math.PI / 2)));
  mb.add(new THREE.CylinderGeometry(0.047, 0.047, 0.008, 24), soil, mug.clone().multiply(at(0, 0.093, 0)));
  for (const y of [0.022, 0.098]) mb.add(new THREE.TorusGeometry(y > 0.05 ? 0.052 : 0.05, 0.002, 5, 24), green, mug.clone().multiply(at(0, y, 0, Math.PI / 2)));
  const suede = flat('suede', 0xcea262);
  for (const { hand, x, z, yaw } of gloves) {
    const glove = pos(x, benchTop + 0.0215, z, 0, yaw);
    const detail = (g: THREE.BufferGeometry, m: THREE.Material, transform: THREE.Matrix4) =>
      mb.add(g, m, glove.clone().multiply(transform));
    detail(rounded(0.108, 0.042, 0.12, 0.019), weave, at(0, 0, -0.006));
    detail(rounded(0.118, 0.04, 0.071, 0.016), green, at(0, 0, -0.081));
    detail(rounded(0.111, 0.043, 0.012, 0.005), suede, at(0, 0, -0.056));
    for (let i = 0; i < 4; i++) {
      const len = [0.047, 0.065, 0.075, 0.058][i]!;
      const x = hand * (i - 1.5) * 0.025;
      detail(new THREE.CapsuleGeometry(0.0135, len, 3, 10), suede, at(x, -0.004, 0.042 + len / 2, Math.PI / 2 - 0.13, x * 2));
      detail(rounded(0.009, 0.006, 0.053, 0.003), suede, at(x, 0.02, 0.006));
    }
    detail(new THREE.CapsuleGeometry(0.016, 0.065, 3, 10), suede, at(hand * 0.053, 0, 0.006, Math.PI / 2, hand * 0.53));
  }

  // PA horn for the garden birdsong, its perforated grille facing the path.
  const horn = pos(10.02, 2.24, 7.89, 1.75, -0.56);
  mb.add(lathe([[0.067, -0.08], [0.094, 0.055], [0.155, 0.155], [0.162, 0.18], [0.145, 0.18], [0.124, 0.14]], 32), bone, horn);
  mb.add(new THREE.CylinderGeometry(0.13, 0.127, 0.012, 32), bronze, horn.clone().multiply(at(0, 0.141, 0)));
  for (let row = -6; row <= 6; row++) {
    for (let col = -6; col <= 6; col++) {
      const [x, z] = [(col + (row % 2) * 0.5) * 0.02, row * 0.017];
      if (Math.hypot(x, z) > 0.112) continue;
      mb.add(new THREE.CircleGeometry(0.006, 6), dark, horn.clone().multiply(at(x, 0.148, z, -Math.PI / 2)));
    }
  }
  const grouped = decals.build('shed_contacts');
  for (const mesh of grouped.children) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  }
  b.dynamic(grouped);
}
