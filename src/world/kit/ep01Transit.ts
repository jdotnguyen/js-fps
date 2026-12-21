import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { displayPrint, insert } from './wallDisplay.ts';
import { STRUCTURE_PIECES } from './structure.ts';
import { PieceBuilder, boolParam, type PieceDef, type PieceParams } from './types.ts';
import { approach, bronze, ink, ivory, ochre, teal } from './ep01TransitRail.ts';
import { dispatch } from './ep01TransitDispatch.ts';
import { stationAssembly, wireStation } from './ep01TransitArt.ts';
import { fittings, panelling, sign } from './station/arrivals-art/fittings.ts';
import { arcade, board, pier } from './station/arrivals-art/hall.ts';
import { exchange, kiosk, luggage, southArcade } from './station/arrivals-art/exchange.ts';
import { platform as canopy } from './station/arrivals-art/platform.ts';
import { waitingFor } from './station/arrivals-art/waiting.ts';

type Draw = (pb: PieceBuilder, m: Materials, p: PieceParams, rng: Rng) => void;
function fitting(id: string, draw: Draw): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate(p, rng, m) {
    const pb = new PieceBuilder();
    draw(pb, m, p, rng);
    return pb.build();
  } };
}

// Keep the station's non-slip substrate and its collision, with a polished sealer.
const floor = STRUCTURE_PIECES.find(p => p.id === 'floor')!;
const sealed = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();
const deck: PieceDef = {
  ...floor, id: 'floor_ep01_terminal',
  generate(p, rng, m) {
    const tile = floor.generate(p, rng, m);
    for (const panel of tile.object.children) {
      if (!(panel instanceof THREE.Mesh) || panel.material !== m.concretePainted) continue;
      let coat = sealed.get(m.concretePainted);
      if (!coat) {
        coat = m.concretePainted.clone();
        coat.roughness *= 0.36;
        coat.normalScale.multiplyScalar(0.43);
        sealed.set(m.concretePainted, coat);
      }
      panel.material = coat;
    }
    return tile;
  },
};

// Local -Z is the face of each dial. A raised hand and second rim retain
// their silhouettes from the far side of the platform.
function clock(pb: PieceBuilder, x: number, y: number, z: number, r: number) {
  const face = at(x, y, z);
  function disk(radius: number, depth: number, offset: number, mat: THREE.Material) {
    pb.add(new THREE.CylinderGeometry(radius * r, radius * r, depth * r, 48), mat,
      face.clone().multiply(at(0, 0, offset * r, Math.PI / 2)));
  }
  disk(1, 0.23, 0, ink);
  disk(0.985, 0.14, -0.1, bronze);
  disk(0.922, 0.035, -0.175, ivory);
  pb.add(new THREE.TorusGeometry(0.937 * r, 0.028 * r, 6, 48), bronze, at(x, y, z - 0.19 * r));
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    const major = i % 5 === 0;
    const d = r * (major ? 0.784 : 0.834);
    pb.add(slab(r * (major ? 0.048 : 0.015), r * (major ? 0.183 : 0.067), 0.012), ink,
      at(x - Math.sin(a) * d, y + Math.cos(a) * d, z - 0.206 * r, 0, 0, a));
  }
  for (const [angle, len, w, depth] of [[-0.97, 0.58, 0.083, 0.244], [0.93, 0.81, 0.05, 0.29]] as const) {
    const d = r * (len / 2 - 0.085);
    pb.add(slab(w * r, len * r, 0.018), ink, at(x - Math.sin(angle) * d, y + Math.cos(angle) * d, z - depth * r, 0, 0, angle));
  }
  disk(0.082, 0.15, -0.267, bronze);
}

const platform: Draw = (pb, materials, p, rng) => {
  const { m, mount } = stationAssembly(pb, rng, materials);
  const { box, enamel, yellow, tube, brass, iron, bronze: trim, ivory: plaster } = fittings(pb, m);
  const arrival = boolParam(p, 'arrival', false);
  if (arrival) {
    mount(canopy);
    mount(waitingFor(boolParam(p, 'privateLift', false)));
    for (const s of [-1, 1]) {
      mount(sign('dock', 'PLATFORM B', 2.56, 0.93), -3.43, 2.4, s * 3.86, -Math.PI / 2);
    }
    mount(luggage, -2.43, 0, 4.73, THREE.MathUtils.degToRad(254));
    mount(luggage, -2.49, 0, -4.57, THREE.MathUtils.degToRad(288));

    if (!boolParam(p, 'maintenance', false)) {
      // The maintenance entrance is still sealed on the first visit.
      box(iron, 0, 1.516, 5.502, 2.47, 3.032, 0.13);
      box(trim, 0, 1.546, 5.423, 2.21, 2.955, 0.072, 0.035);
      box(m.steelDark, 0, 1.513, 5.373, 2.06, 2.854, 0.061, 0.028);
      for (const s of [-1, 1]) {
        box(iron, 0, 1.47 + s * 0.91, 5.326, 1.96, 0.102, 0.05);
        box(brass, s * 0.93, 1.47, 5.314, 0.044, 2.66, 0.039);
      }
      for (const y of [0.66, 1.82, 2.49]) box(trim, -1.04, y, 5.308, 0.26, 0.124, 0.142);
      pb.add(new THREE.TorusGeometry(0.23, 0.021, 6, 28), trim, at(0.42, 1.54, 5.197));
      for (let i = 0; i < 3; i++) pb.add(slab(0.46, 0.021, 0.024), trim, at(0.42, 1.54, 5.197, 0, 0, i * Math.PI / 3));
      box(brass, 0.42, 1.54, 5.26, 0.074, 0.074, 0.17);
    }
  } else {
    // Narrower departure bay. Leave the catwalk and the console clear.
    mount(sign('departure', 'PLATFORM A', 2.14, 0.78), -1.59, 2.22, 1.385, -Math.PI / 2);
    for (const z of [0, 4]) {
      box(enamel, -1.69, 0.75, z, 0.081, 1.5, 3.96);
      box(yellow, -1.686, 1.51, z, 0.097, 0.074, 3.96);
      box(plaster, -1.69, 3.23, z, 0.081, 3.369, 3.96);
    }
    for (const z of [-6.47, -4.25, -1.67, 0, 2.77, 5.17, 7.42]) {
      // One closed section through the mitre, with a radiused inside corner.
      const rib = new THREE.Shape();
      rib.moveTo(-1.65, 3.32);
      rib.lineTo(-0.69, 4.28);
      rib.quadraticCurveTo(-0.597, 4.373, -0.465, 4.373);
      rib.lineTo(5.64, 4.373);
      rib.lineTo(5.64, 4.707);
      rib.lineTo(-0.64, 4.707);
      rib.quadraticCurveTo(-0.73, 4.707, -0.794, 4.643);
      rib.lineTo(-1.65, 3.787);
      rib.closePath();
      pb.add(new THREE.ExtrudeGeometry(rib, { depth: 0.23, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3 }), plaster, at(0, 0, z - 0.115));
      box(trim, 2.46, 4.35, z, 6.41, 0.055, 0.317);
      box(iron, 0.21, 4.19, z, 0.5, 0.32, 1.28, 0.04);
      for (const x of [0.12, 0.3]) box(tube, x, 4, z, 0.117, 0.07, 1.16, 0.03);
      for (const dz of [-0.51, -0.17, 0.17, 0.51]) box(brass, 0.21, 3.96, z + dz, 0.46, 0.03, 0.03);
    }
    for (const x of [0.84, 1.26]) box(trim, x, 4.23, 0, 0.04, 0.2, 15.43);
    for (let i = 0; i < 56; i++) box(iron, 1.05, 4.14, -7.52 + i * 0.273, 0.49, 0.034, 0.032);
    for (const x of [0.93, 1.06, 1.17]) box(iron, x, 4.21, 0, 0.089, 0.086, 15.42);
    for (const [z, len] of [[-3.85, 4.1], [4.6, 5.6]] as const) {
      box(yellow, 1.14, 0.006, z, 0.25, 0.01, len);
      box(m.grating, 1.46, 0.005, z, 0.28, 0.009, len);
      pb.add(new THREE.CylinderGeometry(0.044, 0.044, len, 12), yellow, at(1.75, 1.04, z, Math.PI / 2));
      pb.add(new THREE.CylinderGeometry(0.029, 0.029, len, 10), brass, at(1.75, 0.555, z, Math.PI / 2));
    }
    for (const [x, mat] of [[0.659, enamel], [0.897, yellow]] as const) box(mat, x, 0.006, 0, 0.068, 0.01, 15.36);
    clock(pb, 1.84, 3.12, -2.43, 0.54);
    box(brass, 1.84, 4.28, -2.43, 0.082, 1.43, 0.09);
    box(iron, 1.84, 4.89, -2.43, 0.34, 0.16, 0.26);
    for (const s of [-1, 1]) {
      pb.add(slab(0.1, 0.003, 0.48), ivory, at(-0.035 + s * 0.127, 0.004, -3.86, 0, s * 0.65));
    }
    box(ivory, -0.035, 0.004, -4.26, 0.116, 0.003, 0.49);
  }
  tube.emissiveIntensity = arrival ? 1.33 : 1.55;
  pb.light(arrival ? [-1.186, 4.08, 0] : [0.21, 4, 0], 'ceiling', 0, undefined, { embedded: true, emissive: tube });
  wireStation(pb, tube);
};

const access: Draw = (pb, m, p) => {
  const entry = boolParam(p, 'entry', false);
  for (const s of [-1, 1]) {
    pb.add(rounded(0.24, 3.62, 0.19), ivory, at(s * 1.49, 1.81, -0.045));
    pb.add(slab(0.29, 0.36, 0.222), teal, at(s * 1.49, 0.18, -0.046));
    pb.add(slab(0.248, 0.085, 0.215), ochre, at(s * 1.49, 0.445, -0.046));
    pb.add(slab(0.26, 0.79, 0.185), ivory, at(s * 1.24, 3.83, -0.045, 0, 0, s * 0.74));
    for (let i = 0; i < 8; i++) {
      pb.add(new THREE.CylinderGeometry(0.025, 0.025, 0.035, 6), bronze, at(s * 1.49, 0.6 + i * 0.405, -0.14, Math.PI / 2));
    }
  }
  pb.add(slab(2.19, 0.18, 0.22), ivory, at(0, 4.07, -0.046));
  pb.add(slab(2.36, 0.56, 0.1), teal, at(0, 3.74, -0.017));
  for (const s of [-1, 1]) {
    pb.add(slab(0.805, 0.065, 0.03), ochre, at(s * 0.69, 3.72, -0.08));
    pb.add(slab(0.105, 0.252, 0.03), ochre, at(s * 0.088, 3.843, -0.08, 0, 0, s * 0.79));
  }
  pb.add(slab(0.13, 0.26, 0.03), ochre, at(0, 3.688, -0.08));
  if (entry) return;
  // Capped lift equipment inside the one-cell restricted passage.
  pb.add(slab(2.72, 3.36, 0.11), ink, at(0, 1.69, -0.005));
  for (const s of [-1, 1]) {
    pb.add(rounded(1.258, 2.9, 0.09), m.cleanTeal, at(s * 0.64, 1.45, -0.086));
    for (let i = 0; i < 3; i++) {
      const x = (1.11 - i * 0.094) * s;
      pb.add(pipe([new THREE.Vector3(x, 0.25, -0.19), new THREE.Vector3(x, 2.1, -0.19),
        new THREE.Vector3(x * 0.96, 2.31, -0.19), new THREE.Vector3(s * 0.46, 2.39, -0.19)], 0.032), m.cable);
    }
    pb.add(rounded(0.4, 0.51, 0.18), m.steelBrushed, at(s * 0.45, 2.37, -0.192));
    pb.add(slab(0.28, 0.19, 0.06), m.hazardClean, at(s * 0.45, 2.39, -0.29));
  }
};

const hall: Draw = (pb, materials, _p, rng) => {
  const { m, mount } = stationAssembly(pb, rng, materials);
  const { amber, skylight, box, brass } = fittings(pb, m);
  mount(arcade);
  mount(exchange);
  mount(southArcade, 2, 0, 8);
  mount(sign('west', 'T H A L A S S A', 8.66, 1.96), -11.46, 4.84, 0, -Math.PI / 2);
  // Hoist the timetable above the 5.1 m creature's walking envelope.
  mount(board, 2.5, 1.83, 0, -Math.PI / 2);
  for (const s of [-1, 1]) {
    for (const x of [-2.5, 2.5, 7.5]) mount(pier, x, 0, s * 4.8, -Math.PI / 2);
    // Recess the eastern pair beyond the Juggernaut's full arm sweep on CAM 10.
    mount(kiosk, 0, 0, s * 4.8, s < 0 ? Math.PI : 0);
    mount(kiosk, 5, 0, s * 5.6, s < 0 ? Math.PI : 0);
    for (const x of [-2, 2, 6, 10]) {
      if (x === 2) continue; // Dispatch south, Main Stairwell north.
      mount(panelling, x, 0, s * 9.74, s < 0 ? Math.PI : 0);
    }
    box(brass, 0, 0.006, s * 3.24, 23.26, 0.01, 0.025);
  }
  mount(luggage, 7.4, 0, 3.48, THREE.MathUtils.degToRad(23));
  mount(luggage, 6.1, 0, -3.69, THREE.MathUtils.degToRad(158));
  mount(luggage, -0.8, 0, 3.75, THREE.MathUtils.degToRad(-14));
  pb.light([0, 7.77, 1.06], 'ceiling', 0, undefined, { embedded: true, emissive: skylight });
  pb.light([7.5, 4.49, 3.985], 'wall', 0, undefined, { embedded: true, emissive: amber });
  wireStation(pb, amber, skylight);
};

const terminalClock: Draw = (pb) => {
  clock(pb, 0, 6.84, -0.14, 0.739);
  for (let i = 0; i < 24; i++) {
    const a = Math.PI * i / 12;
    const d = 0.824;
    pb.add(slab(0.035, 0.16, 0.049), bronze, at(-Math.sin(a) * d, 6.84 + Math.cos(a) * d, -0.16, 0, 0, a));
  }
};

/** Outside of S01's Deck 1 bulkhead. The permanent wall behind this leaf seals both visits. */
const bulkhead: Draw = (b, m) => {
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    b.add(slab(w, h, d), mat, at(x, y, z));
  box(ivory, 0, 1.25, -0.09, 1.84, 2.5, 0.16);
  box(m.steelDark, 0, 2.64, -0.1, 2.3, 0.24, 0.28);
  box(teal, 0, 1.52, -0.18, 1.83, 0.35, 0.023);
  box(m.hazardClean, 0, 0.24, -0.18, 1.83, 0.14, 0.023);
  box(m.steelDark, 0, 3.64, -3.67, 4, 0.97, 0.77);
  box(bronze, 0, 3.63, -4.23, 3.42, 0.94, 0.31);
  const sign = displayPrint('concourse:lift01', 1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#193d43';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 102px Arial';
    ctx.fillStyle = '#fffbe6';
    ctx.fillText('MAIN STAIRWELL', w / 2, 114);
    ctx.font = 'bold 65px Arial';
    ctx.fillStyle = '#fbd18a';
    ctx.fillText('LIFT 01   ·   DECKS 1–9', w / 2, 208);
  });
  sign.emissiveMap = sign.map;
  sign.emissive.setHex(0xb6a58b);
  insert(b, 3.31, 0.83, 3.63, -4.391, sign);
  box(m.steelBrushed, 0, 3.19, -1.68, 3.96, 0.11, 3.38);
  for (const s of [-1, 1]) {
    box(m.steelDark, s * 1.04, 1.375, -0.08, 0.22, 2.75, 0.24);
    box(m.steelBrushed, s * 0.66, 1.25, -0.21, 0.07, 0.49, 0.072);
    box(m.steelDark, s * 1.56, 1.61, -3.67, 0.24, 3.22, 0.77);
    box(ochre, s * 1.56, 1.3, -4.061, 0.22, 0.14, 0.02);
    for (const z of [-0.58, -1.66, -2.74]) box(m.steelDark, s * 1.54, 1.58, z, 0.15, 3.16, 0.12);
    box(bronze, s * 1.45, 0.94, -1.68, 0.08, 0.08, 3.12);
    box(m.hazardClean, s * 1.31, 0.014, -1.96, 0.09, 0.015, 3.84);
    b.solid(s * 1.57 - 0.18, 0, -4.07, s * 1.57 + 0.18, 3.18, 0);
  }
  box(m.steelDark, 0, 1.54, -0.206, 0.36, 0.19, 0.05);
  box(new THREE.MeshBasicMaterial({ color: 0xff6748 }), 0, 1.54, -0.241, 0.26, 0.055, 0.024);
  b.solid(-1.17, 0, -0.25, 1.17, 2.76, 0);
  b.solid(-2, 3.13, -4.05, 2, 3.26, 0);
  b.light([0, 3.09, -1.77], 'ceiling');
};

export const STATION_PROPS: PieceDef[] = [
  fitting('concourse_bulkhead', bulkhead),
  deck, approach, fitting('ep01_platform', platform), fitting('ep01_access', access),
  fitting('ep01_vault', hall), fitting('ep01_sunburst', terminalClock), dispatch,
];
