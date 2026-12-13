import * as THREE from 'three';
import type { Materials } from '../render/materials.ts';
import { at, MergeBuilder, pipe, rounded } from '../world/kit/geom.ts';
import { canvasTexture, glow, std } from '../world/kit/upperIndustryShared.ts';
import { rolledSteel, sheetUV } from './ep02Enamel.ts';

/** Close-up station next to the R07 dispatch console. Local +Z faces the operator.
 * Keep the original shot's radio, spatter, key height and live glass marks. */
export function watchDesk(m: Materials, monitor: string): THREE.Group {
  const b = new MergeBuilder();
  const enamel = rolledSteel('watch desk', '#47564b');
  const alloy = rolledSteel('bezel', '#383e40', 512);
  const brass = std(0xc99a60, 0.46, 0.42);
  const bone = std(0xd7c7a4, 0.56, 0.05);
  const brushed = m.steel.clone();
  brushed.metalness = 0.28;
  brushed.roughness = 0.78;
  brushed.emissiveMap = brushed.map;
  brushed.emissive.setHex(0xdddacf);
  brushed.emissiveIntensity = 0.025;
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) => {
    const g = r ? rounded(w, h, d, r, 2) : new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    if (mat === enamel || mat === alloy) sheetUV(g, 2, new THREE.Vector3(0, 0.92, 0));
    b.add(g, mat);
  };
  const disk = (mat: THREE.Material, x: number, y: number, z: number, radius: number, depth: number) =>
    b.add(new THREE.CylinderGeometry(radius, radius, depth, 20), mat, at(x, y, z, Math.PI / 2));
  box(enamel, 0, 0.755, 0.02, 1.9, 0.096, 0.8, 0.027);
  box(brushed, 0, 0.811, 0.02, 1.91, 0.028, 0.81, 0.011);
  box(brass, 0, 0.779, 0.42, 1.845, 0.008, 0.005);
  for (const s of [-1, 1]) {
    box(alloy, s * 0.726, 0.36, -0.002, 0.4, 0.72, 0.722, 0.024);
    for (const y of [0.176, 0.387, 0.598]) {
      box(enamel, s * 0.726, y, 0.36, 0.38, 0.202, 0.039, 0.012);
      box(m.black, s * 0.726, y + 0.039, 0.381, 0.159, 0.048, 0.01);
      box(brass, s * 0.726, y + 0.05, 0.391, 0.14, 0.017, 0.025, 0.005);
    }
  }
  // Tube, pressed-steel hood, recessed seal and mechanical channel controls.
  box(enamel, 0, 1.303, -0.306, 0.858, 0.95, 0.215, 0.045);
  box(alloy, 0, 1.399, -0.213, 0.808, 0.645, 0.085, 0.038);
  box(m.black, 0, 1.4, -0.173, 0.698, 0.538, 0.027, 0.013);
  for (const s of [-1, 1]) {
    box(enamel, s * 0.39, 1.407, -0.16, 0.065, 0.616, 0.126, 0.019);
    box(brass, s * 0.386, 1.402, -0.097, 0.006, 0.472, 0.004);
    for (const y of [1.138, 1.669]) disk(brushed, s * 0.388, y, -0.095, 0.011, 0.006);
  }
  box(enamel, 0, 1.738, -0.16, 0.844, 0.064, 0.194, 0.022);
  box(alloy, 0, 0.973, -0.165, 0.849, 0.216, 0.195, 0.025);
  for (let i = 0; i < 21; i++) box(m.black, -0.374 + i * 0.012, 0.973, -0.067, 0.006, 0.112, 0.007);
  for (const x of [0.151, 0.248, 0.345]) {
    disk(brass, x, 0.977, -0.066, 0.043, 0.011);
    disk(m.black, x, 0.977, -0.041, 0.036, 0.044);
    disk(brushed, x, 0.977, -0.018, 0.029, 0.004);
    box(bone, x, 0.996, -0.015, 0.004, 0.02, 0.004);
  }
  const plate = canvasTexture(512, 128, (g) => {
    g.fillStyle = '#c3ae85';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#261f19';
    g.font = 'bold 86px Consolas, monospace';
    g.fillText('TAG  11', 38, 94, 425);
  });
  b.add(new THREE.PlaneGeometry(0.184, 0.046), std(0xffffff, 0.7, 0, { map: plate }), at(-0.006, 1.006, -0.066));
  for (const x of [-0.084, -0.048, -0.012, 0.024, 0.06]) {
    disk(brass, x, 0.932, -0.066, 0.013, 0.012);
    disk(x < 0 ? glow(0xfca34e, 1.4) : m.black, x, 0.932, -0.059, 0.009, 0.004);
  }
  // Work log binders and steel bookend.
  for (let i = 0; i < 6; i++) {
    const x = 0.507 + i * 0.065, h = i % 3 ? 0.366 : 0.325;
    const z = -0.246 + Math.sin(i * 3.5) * 0.023;
    box(i === 2 ? brass : i % 2 ? enamel : alloy, x, 0.825 + h / 2, z, 0.062, h, 0.222, 0.005);
    box(bone, x, 1.049, z + 0.112, 0.048, 0.093, 0.003);
    box(m.black, x, 1.072, z + 0.114, 0.035, 0.007, 0.002);
    disk(m.black, x, 0.897, z + 0.111, 0.012, 0.005);
  }
  box(brushed, 0.887, 0.941, -0.243, 0.007, 0.231, 0.22);
  // Raised keycaps on a low plinth. One printed legend sheet at the key tops.
  box(alloy, 0.3, 0.833, 0.2, 0.613, 0.016, 0.223, 0.007);
  const rows = ['1234567890-= 789', 'QWERTYUIOP[] 456', 'ASDFGHJKL;   123', 'ZXCVBNM,./   0.#', '                '];
  for (const [j, row] of rows.entries()) {
    for (let i = 0; i < row.length; i++) {
      if (j === 4 && i > 2 && i < 10) continue;
      const space = j === 4 && i === 2;
      const x = 37 + i * 46, y = 41 + j * 50;
      box(i > 12 ? alloy : bone, 0.006 + (x + (space ? 161 : 0)) * 0.588 / 768, 0.848, 0.0955 + y * 0.209 / 288,
        space ? 0.277 : 0.031, 0.014, 0.031, 0.003);
    }
  }
  const keys = canvasTexture(768, 288, (g) => {
    g.textAlign = 'center';
    g.font = 'bold 20px monospace';
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i < row.length; i++) {
        g.fillStyle = i > 12 ? '#e9e1ce' : '#151510';
        g.fillText(row[i]!, 37 + i * 46, 47 + j * 50);
      }
    }
  });
  b.add(new THREE.PlaneGeometry(0.588, 0.209), std(0xffffff, 0.8, 0, { map: keys, alphaTest: 0.25 }),
    at(0.3, 0.8551, 0.2, -Math.PI / 2));
  b.add(pipe([[0.54, 0.834, 0.09], [0.564, 0.834, 0.037], [0.67, 0.834, 0.009],
    [0.65, 0.834, -0.062], [0.455, 0.834, -0.098], [0.423, 0.92, -0.138]].map(([x, y, z]) =>
    new THREE.Vector3(x, y, z)), 0.007), m.black);
  const desk = b.build('watch-desk');
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.5), m.black);
  glass.name = `feed:${monitor}`;
  glass.position.set(0, 1.4, -0.158);
  desk.add(glass);
  desk.rotation.y = Math.PI;
  return desk;
}

/** Keep the kit wall's actual bezels, tube dimensions, normals and placement.
 * The station normally drives its six screens with one canvas atlas. Split
 * just its six quads so each can receive a distinct live CameraFeeds target. */
export function connectBank(root: THREE.Group, id: string): THREE.Group {
  const atlas = root.getObjectByName(`cctv:${id}`);
  if (!(atlas instanceof THREE.Mesh) || !atlas.parent) throw new Error(`Missing CCTV glass for ${id}`);
  const source = atlas.geometry as THREE.BufferGeometry;
  const p = source.getAttribute('position');
  if (p.count !== 24) throw new Error(`Expected six CCTV quads on ${id}`);
  const tubes = new THREE.Group();
  tubes.position.copy(atlas.position);
  tubes.quaternion.copy(atlas.quaternion);
  tubes.scale.copy(atlas.scale);
  for (let i = 0; i < 6; i++) {
    const plane = new THREE.PlaneGeometry().rotateY(Math.PI);
    const pos = plane.getAttribute('position');
    for (let j = 0; j < 4; j++) {
      const k = 4 * i + j;
      pos.setXYZ(j, p.getX(k), p.getY(k), p.getZ(k));
    }
    const tile = new THREE.Mesh(plane, atlas.material);
    tile.name = `feed:security-bank-${i}`;
    tubes.add(tile);
  }
  atlas.parent.add(tubes);
  // Leave the original mesh in the tree for disposal. Its canvas never ticks.
  atlas.visible = false;
  return tubes;
}
