import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { STRUCTURE_PIECES } from './structure.ts';
import { TRAIN_RIDE_HEIGHT } from './transitCommon.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';

const halfPi = Math.PI / 2;

function finishes() {
  return {
    ivory: std(0xe3d7ae, 0.38, 0.16),
    teal: std(0x176875, 0.35, 0.18),
    ochre: std(0xf5a53d, 0.41, 0.21),
    brass: std(0xc18e57, 0.31, 0.65),
    iron: std(0x263033, 0.51, 0.58),
    amber: glow(0xffb768, 1.65),
    hide: std(0x542e20, 0.46),
  };
}

type Finish = ReturnType<typeof finishes>;

// Each plate has its own UVs and a little spill from the lamps above.
function plate(b: PieceBuilder, text: string, w: number, h: number, matrix: THREE.Matrix4, brass = false) {
  const width = Math.ceil(192 * w / h);
  const map = canvasTexture(width, 192, ctx => {
    ctx.fillStyle = brass ? '#d09b60' : '#10363d';
    ctx.fillRect(0, 0, width, 192);
    ctx.strokeStyle = brass ? '#5e391b' : '#daac67';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, width - 16, 176);
    ctx.fillStyle = brass ? '#22170f' : '#ffebbd';
    ctx.textAlign = 'center';
    ctx.font = 'bold 115px Georgia, serif';
    ctx.fillText(text, width / 2, 135, width - 48);
  });
  const face = std(0xffffff, 0.39, 0.12, { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.38 });
  b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(w, h), face)).applyMatrix4(matrix);
}

/** North end at -Z. This stationary shell opens on -X, with the leaf pocket north of the opening. */
function coach(b: PieceBuilder, m: Finish) {
  const { teal, ivory, brass, ochre, iron, amber, hide } = m;
  const lift = TRAIN_RIDE_HEIGHT;
  for (const s of [-1, 1]) {
    // Keep both the sliding pocket and the boarding gap free. The central span on the east side is glazed.
    const spans = s < 0 ? [[-2.79, 3.38], [2.79, 3.38]] as const : [[0, 8.96]] as const;
    for (const [z, length] of spans) {
      for (const [y, h, mat] of [[0.52, 0.85, teal], [0.968, 0.062, ochre], [1.034, 0.072, ivory],
        [1.088, 0.047, brass], [2.292, 0.069, brass], [2.52, 0.4, ivory], [2.756, 0.065, teal]] as const) {
        const proud = mat === brass || mat === ochre;
        b.add(slab(proud ? 0.078 : 0.051, h, length), mat, at(s * 1.537, lift + y, z));
      }
      // Upholstery overlays the shared bench backs and seats, inside their collision footprint.
      b.add(rounded(0.14, 0.49, length - 0.62, 0.05, 1), hide, at(s * 1.267, lift + 0.786, z));
      b.add(rounded(0.38, 0.078, length - 0.62, 0.026, 1), hide, at(s * 1.159, lift + 0.504, z));
      b.add(slab(0.072, 0.04, length - 0.62), brass, at(s * 1.256, lift + 1.034, z));
    }
    b.add(rounded(0.19, 0.166, 8.98, 0.062, 1), ivory, at(s * 1.453, lift + 2.812, 0));
    b.add(slab(0.076, 0.04, 8.9), brass, at(s * 1.535, lift + 2.719, 0));
    b.add(slab(0.055, 0.06, 8.7), brass, at(s * 1.07, lift + 2.52, 0));
    for (const z of [-3.57, -1.72, 0, 1.72, 3.57]) {
      if (s < 0 && z === 0) continue;
      const x = s * 0.972;
      b.add(new THREE.CylinderGeometry(0.03, 0.046, 0.41, 10), brass, at(x, lift + 2.52, z));
      b.add(new THREE.CylinderGeometry(0.129, 0.193, 0.089, 16), brass, at(x, lift + 2.296, z));
      b.add(new THREE.CylinderGeometry(0.154, 0.192, 0.125, 20), amber, at(x, lift + 2.194, z));
      b.add(new THREE.TorusGeometry(0.19, 0.014, 6, 20), brass, at(x, lift + 2.128, z, halfPi));
    }
    const z = s * 1.147;
    b.add(rounded(0.271, 2.332, 0.173, 0.032), ivory, at(-1.425, lift + 1.24, z));
    b.add(slab(0.026, 2.27, 0.029), brass, at(-1.284, lift + 1.24, s * 1.08));
    b.add(new THREE.CylinderGeometry(0.023, 0.023, 0.806, 12), brass, at(-1.176, lift + 1.354, z));
    for (const y of [0.958, 1.75]) {
      b.add(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 10), brass, at(-1.233, lift + y, z, 0, 0, halfPi));
    }
    b.add(rounded(0.32, 0.19, 0.094, 0.031), brass, at(s * 1.048, lift + 0.558, -4.575));
    b.add(rounded(0.23, 0.108, 0.049, 0.018), amber, at(s * 1.048, lift + 0.558, -4.632));
  }
  b.add(rounded(0.274, 0.24, 2.44, 0.046), ivory, at(-1.425, lift + 2.47, 0));
  plate(b, 'CAR B', 0.47, 0.153, at(-1.281, lift + 2.456, 0, 0, halfPi), true);
  // The radio bulkhead faces the crossing. Fluted vents fill the solid end between the brass window posts.
  b.add(rounded(3.086, 2.74, 0.124, 0.053), ivory, at(0, lift + 1.476, -4.493));
  b.add(slab(3.064, 0.875, 0.052), teal, at(0, lift + 0.55, -4.55));
  b.add(slab(3.057, 0.067, 0.045), ochre, at(0, lift + 1.009, -4.567));
  b.add(rounded(2.615, 1.209, 0.079, 0.036), brass, at(0, lift + 1.709, -4.559));
  b.add(rounded(2.517, 1.107, 0.054, 0.025), iron, at(0, lift + 1.709, -4.601));
  for (let i = -5; i <= 5; i++) {
    b.add(slab(2.432, 0.029, 0.067), teal, at(0, lift + 1.709 + i * 0.093, -4.634, 0.35));
  }
  plate(b, 'B', 0.476, 0.51, at(0, lift + 0.556, -4.59, 0, Math.PI), true);
}

function clock(b: PieceBuilder, m: Finish) {
  const x = -2.16;
  const z = -2.43;
  const y = 3.12;
  b.add(new THREE.CylinderGeometry(0.041, 0.041, 1.41, 10), m.brass, at(x, 4.28, z));
  b.add(new THREE.CylinderGeometry(0.54, 0.54, 0.156, 36), m.brass, at(x, y, z, halfPi));
  b.add(new THREE.CylinderGeometry(0.484, 0.484, 0.162, 36), m.ivory, at(x, y, z, halfPi));
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    const major = i % 5 === 0;
    b.add(slab(major ? 0.021 : 0.009, major ? 0.078 : 0.034, 0.179), m.iron,
      at(x - 0.417 * Math.sin(a), y + 0.417 * Math.cos(a), z, 0, 0, a));
  }
  for (const [a, length] of [[1.21, 0.234], [-2.01, 0.36]] as const) {
    b.add(slab(0.028, length, 0.195), m.iron, at(x - Math.sin(a) * length / 2, y + Math.cos(a) * length / 2, z, 0, 0, a));
  }
  b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.224, 12), m.brass, at(x, y, z, halfPi));
}

/** The old board used to invite passengers to board for Arrival. Its return service has stopped. */
function board(b: PieceBuilder, m: Finish) {
  const map = canvasTexture(768, 288, ctx => {
    ctx.fillStyle = '#181f21';
    ctx.fillRect(0, 0, 768, 288);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5b567';
    ctx.font = 'bold 35px Georgia, serif';
    ctx.fillText('T H A L A S S A    •    D E P A R T U R E S', 384, 52);
    ctx.font = 'bold 38px Consolas, monospace';
    for (const [i, row] of ['LINE 01   CAR B   DOCKED', 'RETURN SERVICE   ON HOLD'].entries()) {
      const y = 83 + 94 * i;
      for (let j = 0; j < row.length; j++) {
        const x = 25 + j * 30;
        ctx.fillStyle = '#303435';
        ctx.fillRect(x, y, 27, 68);
        ctx.fillStyle = i === 0 ? '#f3e1b9' : '#f8b666';
        ctx.fillText(row.charAt(j), x + 13, y + 47);
        ctx.fillStyle = '#111b20';
        ctx.fillRect(x, y + 33, 27, 2);
      }
    }
  });
  const paint = std(0xffffff, 0.5, 0.11, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.51 });
  b.add(rounded(2.41, 0.985, 0.152, 0.039), m.brass, at(-4.15, 2.94, -2.4));
  for (const x of [-4.97, -3.33]) {
    b.add(new THREE.CylinderGeometry(0.022, 0.022, 1.59, 8), m.iron, at(x, 4.205, -2.4));
  }
  for (const s of [-1, 1]) {
    b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(2.28, 0.86), paint))
      .applyMatrix4(at(-4.15, 2.94, -2.4 + s * 0.083, 0, s < 0 ? Math.PI : 0));
  }
}

function platform(b: PieceBuilder, m: Finish) {
  const { ivory, teal, ochre, brass, iron, amber } = m;
  // Preserve the west maintenance frontage at the north end of Platform A.
  for (const z of [-3, -1, 1, 3, 5, 7]) {
    b.add(slab(0.115, 1.47, 1.991), teal, at(-5.689, 0.74, z));
    b.add(slab(0.131, 0.066, 1.991), ochre, at(-5.686, 1.499, z));
    b.add(slab(0.115, 3.33, 1.991), ivory, at(-5.689, 3.197, z));
    b.add(slab(0.139, 0.102, 1.991), iron, at(-5.683, 0.056, z));
    for (const y of [0.24, 1.36, 1.66, 2.84]) {
      b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.034, 6), brass, at(-5.624, y, z - 0.914, 0, 0, halfPi));
    }
  }
  for (const z of [-6.47, -4.25, -1.67, 2, 5.17, 7.42]) {
    b.add(slab(0.163, 3.49, 0.204), ivory, at(-5.577, 1.745, z));
    b.add(slab(1.504, 0.212, 0.208), ivory, at(-5.105, 3.936, z, 0, 0, 0.79));
    b.add(slab(9.83, 0.264, 0.201), ivory, at(0.301, 4.397, z));
    b.add(slab(9.851, 0.046, 0.238), brass, at(0.301, 4.251, z));
    b.add(slab(0.184, 0.36, 0.239), teal, at(-5.573, 0.18, z));
    b.add(new THREE.CylinderGeometry(0.094, 0.094, 0.326, 12), amber, at(-5.364, 2.615, z));
    for (const y of [2.431, 2.776]) {
      b.add(new THREE.CylinderGeometry(0.128, 0.128, 0.052, 12), brass, at(-5.364, y, z));
      b.add(slab(0.154, 0.034, 0.056), iron, at(-5.443, y, z));
    }
    for (const dx of [-0.063, 0.063]) for (const dz of [-0.078, 0.078]) {
      b.add(slab(0.012, 0.353, 0.012), iron, at(-5.364 + dx, 2.615, z + dz));
    }
  }
  b.add(rounded(0.09, 0.882, 2.782, 0.03), brass, at(-5.588, 2.23, 0.35));
  plate(b, 'PLATFORM A', 2.7, 0.811, at(-5.536, 2.23, 0.35, 0, halfPi));
  clock(b, m);
  board(b, m);
  for (const [x, mat] of [[-3.341, teal], [-3.103, ochre]] as const) {
    b.add(slab(0.07, 0.009, 15.36), mat, at(x, 0.006, 0));
  }
  for (const [z, len] of [[-3.85, 4.1], [4.6, 5.6]] as const) {
    b.add(new THREE.CylinderGeometry(0.047, 0.047, len, 12), ochre, at(-2.25, 1.04, z, halfPi));
    b.add(new THREE.CylinderGeometry(0.03, 0.03, len, 10), brass, at(-2.25, 0.562, z, halfPi));
  }
  b.add(new THREE.CylinderGeometry(0.048, 0.048, 4.2, 12), ochre, at(0, 1.25, -6.05, 0, 0, halfPi));
  b.add(new THREE.CylinderGeometry(0.029, 0.029, 4.2, 12), brass, at(0, 0.767, -6.05, 0, 0, halfPi));
  for (const z of [-1.67, 2]) {
    b.light([-5.18, 2.62, z], 'wall', -halfPi, undefined, { embedded: true, aim: [1, -0.8, 0] });
  }
}

function access(b: PieceBuilder, m: Finish) {
  const { ivory, teal, brass, ochre } = m;
  for (const s of [-1, 1]) {
    const x = 4 + s * 1.49;
    b.add(rounded(0.232, 3.61, 0.18, 0.034), ivory, at(x, 1.805, -7.636));
    b.add(slab(0.246, 0.365, 0.2), teal, at(x, 0.183, -7.628));
    b.add(slab(0.246, 0.077, 0.207), ochre, at(x, 0.424, -7.628));
    for (let i = 0; i < 8; i++) {
      b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.038, 6), brass, at(x, 0.65 + i * 0.39, -7.54, halfPi));
    }
    b.add(slab(0.242, 0.824, 0.179), ivory, at(4 + s * 1.239, 3.838, -7.636, 0, 0, s * 0.78));
    b.add(slab(0.782, 0.065, 0.037), ochre, at(4 + s * 0.68, 3.756, -7.58));
    b.add(slab(0.086, 0.247, 0.041), ochre, at(4 + s * 0.082, 3.848, -7.576, 0, 0, s * 0.79));
  }
  b.add(slab(2.114, 0.194, 0.198), ivory, at(4, 4.079, -7.636));
  b.add(slab(2.305, 0.534, 0.096), teal, at(4, 3.732, -7.642));
  b.add(slab(0.11, 0.269, 0.037), ochre, at(4, 3.721, -7.581));
  plate(b, '3', 0.162, 0.168, at(2.84, 1.756, -7.678), true);
  b.add(rounded(0.363, 0.576, 0.135, 0.034), m.iron, at(1.387, 1.846, -7.651));
  for (const x of [1.288, 1.391, 1.494]) {
    b.add(new THREE.CylinderGeometry(0.029, 0.029, 2.421, 10), brass, at(x, 3.329, -7.645));
  }
  b.add(rounded(1.036, 0.14, 0.273, 0.044), m.iron, at(4, 4.225, -6.95));
  b.add(rounded(0.903, 0.072, 0.188, 0.021), m.amber, at(4, 4.142, -6.95));
  for (const x of [3.6, 4.4]) {
    b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.771, 8), brass, at(x, 4.608, -6.95));
  }
  b.light([4, 4.051, -6.95], 'ceiling', 0, undefined, { embedded: true, aim: [0, -1, -0.35] });
}

/** Mounted at the rail centre in the bay's world orientation. No additional colliders in the shared train doorway. */
const departure: PieceDef = {
  id: 'ud_departure_trim', family: 'prop', footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const m = finishes();
    coach(b, m);
    platform(b, m);
    access(b, m);
    return b.build();
  },
};

// The clear sealer catches the station lamps. Share one finish across all tiles in this material set.
const baseFloor = STRUCTURE_PIECES.find(piece => piece.id === 'floor')!;
const finishesByFloor = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();
const deck: PieceDef = {
  ...baseFloor, id: 'floor_ud_departure',
  generate(p, rng, m) {
    const tile = baseFloor.generate(p, rng, m);
    let coat = finishesByFloor.get(m.concretePainted);
    if (!coat) {
      coat = m.concretePainted.clone();
      coat.roughness *= 0.36;
      coat.normalScale.multiplyScalar(0.43);
      finishesByFloor.set(m.concretePainted, coat);
    }
    for (const mesh of tile.object.children) {
      if (mesh instanceof THREE.Mesh && mesh.material === m.concretePainted) mesh.material = coat;
    }
    return tile;
  },
};

export const UPPER_DEPARTURE_PIECES: readonly PieceDef[] = [departure, deck];
