import * as THREE from 'three';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { at, MergeBuilder, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { STRUCTURE_PIECES } from './structure.ts';
import { PieceBuilder, boolParam, type PieceDef, type PieceParams } from './types.ts';
import { approach, bronze, coach, ink, ivory, ochre, teal, tunnel } from './ep01TransitRail.ts';
import { dispatch } from './ep01TransitDispatch.ts';

type Draw = (pb: PieceBuilder, m: Materials, p: PieceParams) => void;
function fitting(id: string, draw: Draw): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate(p, _rng, m) {
    const pb = new PieceBuilder();
    draw(pb, m, p);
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

const platform: Draw = (pb, m, p) => {
  const arrival = boolParam(p, 'arrival', false);
  const len = arrival ? 11.4 : 15.4;
  // On the track side at B, clear of CAM 09 and the board.
  const x = arrival ? 1.02 : -1.01;
  const lamp = fixtureMaterial(0xffd297, 1.55);
  lamp.name = 'platform-lens';
  const lights = new MergeBuilder();
  pb.add(rounded(1.28, 0.41, len, 0.115, 2), ivory, at(x, 3.73, 0));
  for (const side of [-1, 1]) {
    for (const [h, mat] of [[3.79, ochre], [3.7, teal]] as const) {
      pb.add(slab(0.018, 0.079, len - 0.23), mat, at(x + side * 0.644, h, 0));
      pb.add(slab(1.07, 0.079, 0.018), mat, at(x, h, side * (len / 2 + 0.006)));
    }
    pb.add(slab(0.045, 0.047, len - 0.18), bronze, at(x + side * 0.52, 3.51, 0));
  }
  const sections = arrival ? 4 : 5;
  const pitch = len / sections;
  for (let i = 0; i < sections; i++) {
    const z = (i + 0.5 - sections / 2) * pitch;
    pb.add(slab(0.4, 0.095, 1.93), m.steelDark, at(x, 3.48, z));
    for (const side of [-1, 1]) {
      lights.add(slab(0.117, 0.074, 1.79), lamp, at(x + 0.082 * side, 3.41, z));
      pb.add(slab(0.095, 1.15, 0.12), m.steelBrushed, at(x + side * 0.35, 4.45, z));
      const reach = !arrival && side < 0 ? 0.48 : 0.9;
      pb.add(slab(0.128, 0.95, 0.14), teal, at(x + side * (reach - 0.15), 4.25, z, 0, 0, -side * 0.45));
      pb.add(slab(0.35, 0.16, 0.24), m.steelDark, at(x + side * reach, 4.64, z));
    }
    if (!arrival && i > 0) {
      // Chamfered knees above the wall furniture. Leave the entry socket open.
      pb.add(slab(0.19, 1.19, 0.22), m.steelDark, at(-1.39, 3.06, z, 0, 0, -0.57));
      pb.add(slab(0.22, 0.39, 0.23), m.steelBrushed, at(-1.63, 2.61, z));
    }
  }
  pb.dynamic(lights.build('station-canopy-lights'));
  pb.light([x, 3.38, 0], 'ceiling', 0, undefined, { embedded: true, emissive: lamp });
  for (const [dx, color] of [[0.57, teal], [0.765, ochre]] as const) {
    pb.add(slab(0.16, 0.003, len - 0.32), color, at(dx, 0.004, 0));
  }
  if (!arrival) {
    // Beside the departure board, with the sightline to its front clear.
    clock(pb, 1.84, 3.12, -2.43, 0.54);
    pb.add(slab(0.082, 1.43, 0.09), bronze, at(1.84, 4.28, -2.43));
    pb.add(slab(0.34, 0.16, 0.26), m.steelDark, at(1.84, 4.89, -2.43));
    for (const s of [-1, 1]) {
      pb.add(slab(0.1, 0.003, 0.48), ivory, at(-0.035 + s * 0.127, 0.004, -3.86, 0, s * 0.65));
    }
    pb.add(slab(0.116, 0.003, 0.49), ivory, at(-0.035, 0.004, -4.26));
  }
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

// A shallow elliptical section leaves room for the existing full-height trusses.
// Extrusion is along X and the arch springs from the inner faces of the piers.
function arch(web: number, depth: number, offset: number) {
  const contour = new THREE.Shape();
  const radius = 4.075 + offset;
  const rise = 2.33 + offset;
  contour.absellipse(0, 0, radius, rise, 0, Math.PI, false, 0);
  contour.absellipse(0, 0, radius - web, rise - web, Math.PI, 0, true, 0);
  contour.closePath();
  return new THREE.ExtrudeGeometry(contour, { depth, bevelEnabled: false, curveSegments: 24 })
    .translate(0, 0, -depth / 2).rotateY(Math.PI / 2);
}

const hall: Draw = (pb, m) => {
  const glass = new MergeBuilder();
  const clerestory = fixtureMaterial(0xd8f7eb, 1.16);
  clerestory.name = 'vault-lens';
  const lamp = fixtureMaterial(0xffbc71, 1.84);
  lamp.name = 'pier-lantern';
  // Origin on the concourse axis at the middle pair of piers.
  for (const x of [-5, 0, 5]) {
    pb.add(arch(0.32, 0.39, 0.18), m.steelDark, at(x, 4.4, 0));
    pb.add(arch(0.125, 0.49, -0.085), m.steelBrushed, at(x, 4.4, 0));
    pb.add(arch(0.07, 0.52, 0.065), bronze, at(x, 4.4, 0));
    // Offset the glass from the original shadow lights. Mullions divide its
    // width and a second curved glazing bar carries the centre of each pane.
    const lightX = x + 1.44;
    glass.add(arch(0.04, 1.27, 0.12), clerestory, at(lightX, 4.4, 0));
    for (const dx of [-0.66, 0, 0.66]) {
      pb.add(arch(0.15, dx === 0 ? 0.028 : 0.1, 0.16), dx === 0 ? ink : bronze, at(lightX + dx, 4.4, 0));
    }
    for (let i = 1; i < 20; i++) {
      const a = i * Math.PI / 20;
      const ny = Math.sin(a) / 2.39;
      const nz = Math.cos(a) / 4.14;
      pb.add(slab(1.32, 0.094, 0.035), ink, at(lightX, 4.4 + 2.38 * Math.sin(a), 4.125 * Math.cos(a), Math.atan2(nz, ny)));
    }
    for (const s of [-1, 1]) {
      const z = s * 4.8;
      pb.add(slab(1.82, 0.24, 1.82), teal, at(x, 4.32, z));
      for (const y of [0.68, 4.18, 4.47]) {
        pb.add(slab(1.86, 0.045, 1.86), bronze, at(x, y, z));
      }
      for (const dx of [-0.51, 0.51]) {
        pb.add(slab(0.054, 3.36, 0.067), m.steelBrushed, at(x + dx, 2.42, z - s * 0.786));
        pb.add(slab(0.065, 3.36, 0.061), bronze, at(x + 0.779, 2.42, z + dx));
      }
      // The lamp and guard face the arriving passenger. Stay above eye level.
      pb.add(slab(0.35, 1.16, 0.16), ink, at(x + 0.83, 3.34, z, 0, Math.PI / 2));
      glass.add(new THREE.CylinderGeometry(0.122, 0.122, 0.83, 12), lamp, at(x + 0.989, 3.34, z));
      for (const dy of [-0.46, -0.16, 0.16, 0.46]) {
        const end = Math.abs(dy) > 0.4;
        pb.add(new THREE.CylinderGeometry(0.15, 0.15, end ? 0.108 : 0.019, 12), bronze, at(x + 0.989, 3.34 + dy, z));
      }
      for (const dz of [-0.087, 0.087]) pb.add(slab(0.02, 0.89, 0.022), ink, at(x + 1.102, 3.34, z + dz));
    }
  }
  for (const s of [-1, 1]) {
    pb.add(slab(22.68, 0.003, 0.17), ochre, at(-2.6, 0.004, s * 2.12));
    pb.add(slab(22.68, 0.003, 0.14), teal, at(-2.6, 0.004, s * 2.32));
    pb.add(slab(22.58, 0.34, 0.45), m.steelDark, at(-2.5, 4.58, s * 4.17));
    pb.add(slab(22.6, 0.074, 0.485), bronze, at(-2.5, 4.46, s * 4.17));
    pb.add(slab(22.58, 0.23, 0.3), teal, at(-2.5, 4.58, s * 9.56));
    pb.add(slab(22.6, 0.08, 0.31), ochre, at(-2.5, 4.78, s * 9.56));
  }
  // These two diffusers use two glow-only slots so both obey the blackout,
  // the lighting flashes and the scene reset without adding shadow lights.
  pb.dynamic(glass.build('arrival-lenses'));
  pb.light([1.44, 6.7, 0], 'ceiling', 0, undefined, { embedded: true, emissive: clerestory });
  pb.light([0.99, 3.34, 4.8], 'wall', 0, undefined, { embedded: true, emissive: lamp });
};

const sunburst: Draw = (pb, m) => {
  // A fluted fan of folded brass vanes. Alternate facets catch the failing
  // lights differently as seen from the centre aisle and the two side bays.
  clock(pb, 0, 4.91, -0.14, 0.982);
  for (let i = 0; i < 48; i++) {
    const a = Math.PI * i / 24;
    const reach = (i % 4 === 0 ? 1 : i % 2 === 0 ? 0.75 : 0.52);
    const tip = 1.02 + reach * (0.69 + 1.58 * Math.sin(a) ** 2);
    const vane = new THREE.Shape();
    vane.moveTo(-0.065, 0.91);
    vane.lineTo(0.065, 0.91);
    vane.lineTo(0, tip);
    vane.closePath();
    pb.add(new THREE.ExtrudeGeometry(vane, { depth: 0.055, bevelEnabled: false }), i % 2 ? bronze : ochre,
      at(0, 4.91, -0.117, 0, 0, a));
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      pb.add(slab(0.117, 5.54, 0.093), m.steelBrushed, at(side * (4.58 + i * 0.238), 4.51, -0.02));
    }
    for (const y of [2.36, 2.6]) {
      pb.add(slab(4.68, 0.154, 0.095), y > 2.5 ? ochre : teal, at(side * 6.83, y, -0.14));
    }
  }
};

export const EP01_TRANSIT_PROPS: PieceDef[] = [
  deck, coach, tunnel, approach, fitting('ep01_platform', platform), fitting('ep01_access', access),
  fitting('ep01_vault', hall), fitting('ep01_sunburst', sunburst), dispatch,
];
