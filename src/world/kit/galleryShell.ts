import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, boolParam, numParam, type PieceOutput, type PieceParams } from './types.ts';

// The rooms share a panel pitch. The gallery has warm enamel and woven flooring,
// the clean room has pale coved skirtings and a second row of task lights.
function finishes(m: Materials) {
  function tint(base: THREE.MeshStandardMaterial, name: string, color: number, roughness: number) {
    const mat = base.clone();
    mat.name = 'observation-' + name;
    mat.color.setHex(color);
    mat.roughness = roughness;
    mat.roughnessMap = null;
    mat.metalnessMap = null;
    mat.metalness = 0.08;
    return mat;
  }
  return {
    bone: tint(m.cleanWall, 'bone', 0xe1cfb4, 0.88),
    porcelain: tint(m.cleanWall, 'porcelain', 0xd5e1df, 0.84),
    olive: tint(m.cleanWall, 'olive', 0x425748, 0.61),
    carpet: tint(m.carpet, 'weave', 0xe8c9a4, 0.93),
    threshold: tint(m.steelBrushed, 'threshold', 0xc7b9a0, 0.46),
  };
}

const cache = new WeakMap<Materials, ReturnType<typeof finishes>>();
function surfaces(m: Materials) {
  let mats = cache.get(m);
  if (!mats) cache.set(m, mats = finishes(m));
  return mats;
}

export function galleryFloor(p: PieceParams, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const { carpet, threshold } = surfaces(m);
  const width = numParam(p, 'bareWidth', 0);
  const edge = 2 - width;
  pb.add(slab(4, 0.12, 4), m.paintDark, at(0, -0.14, 0));
  pb.add(slab(4, 0.08, 4 - width), carpet, at(0, -0.04, -width / 2));
  pb.solid(-2, -0.2, -2, 2, 0, edge, 'rubber');
  if (width) {
    pb.add(slab(4, 0.08, width), threshold, at(0, -0.04, 2 - width / 2));
    pb.solid(-2, -0.2, edge, 2, 0, 2, 'metal');
    pb.add(slab(4, 0.004, 0.032), m.steel, at(0, 0.002, edge));
    for (const z of [edge - 0.078, edge - 0.114]) {
      pb.add(slab(4, 0.002, 0.013), m.woodPanel, at(0, 0.001, z));
    }
  }
  pb.nav(0, 0, 0);
  return pb.build();
}

export function observationWall(m: Materials, h: number, lab: boolean): PieceOutput {
  const pb = new PieceBuilder();
  const { bone, porcelain, olive } = surfaces(m);
  const face = lab ? porcelain : bone;
  pb.add(slab(4, h, 0.22), m.steelDark, at(0, h / 2, -1.89));
  const screw = new THREE.CylinderGeometry(0.012, 0.012, 0.007, 6);
  for (const x of [-1, 1]) {
    for (const [lo, hi] of [[0, 0.72], [0.72, 2.7], [2.7, h]] as const) {
      pb.add(slab(1.994, hi - lo - 0.006, 0.03), !lab && lo === 0 ? olive : face, at(x, (hi + lo) / 2, -1.765));
      for (const dx of [-0.94, 0.94]) for (const y of [lo + 0.059, hi - 0.059]) {
        pb.add(screw, m.steel, at(x + dx, y, -1.749, Math.PI / 2));
      }
    }
  }
  pb.add(slab(4, 0.1, 0.037), lab ? m.steelBrushed : m.steelDark, at(0, 0.05, -1.732));
  pb.add(slab(4, 0.037, 0.032), lab ? m.steel : m.woodPanel, at(0, 0.72, -1.735));
  pb.add(slab(4, 0.052, 0.048), m.steel, at(0, h - 0.026, -1.726));
  pb.solid(-2, 0, -2, 2, h, -1.75);
  pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
  return pb.build();
}

export function observationCeiling(p: PieceParams, m: Materials, h: number, style: 'gallery' | 'lab' | 'ward'): PieceOutput {
  const pb = new PieceBuilder();
  const lab = style !== 'gallery', ward = style === 'ward';
  const { bone, porcelain } = surfaces(m);
  const face = ward ? m.officeCeiling : lab ? porcelain : bone;
  pb.add(slab(4, 0.09, 4), m.steelDark, at(0, h + 0.075, 0));
  pb.solid(-2, h, -2, 2, h + 0.12, 2);
  const rivet = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 6);
  for (const x of [-1, 1]) for (const z of [-1.5, -0.5, 0.5, 1.5]) {
    pb.add(slab(1.993, 0.03, 0.994), face, at(x, h + 0.015, z));
    for (const dx of [-0.935, 0.935]) for (const dz of [-0.445, 0.445]) {
      pb.add(rivet, m.steel, at(x + dx, h, z + dz));
    }
  }
  if (lab) {
    for (const z of [-1.45, 1.45]) {
      pb.add(slab(0.54, 0.03, 0.22), m.steelDark, at(-1.41, h - 0.015, z));
      for (let i = -4; i <= 4; i++) pb.add(slab(0.505, 0.018, 0.012), m.steelBrushed, at(-1.41, h - 0.033, z + i * 0.022));
    }
  } else {
    // Concentric spun baffles on the warm side of the glass.
    const x = 1.08, z = -0.95;
    pb.add(new THREE.CylinderGeometry(0.288, 0.278, 0.04, 28), m.steelDark, at(x, h - 0.02, z));
    for (const r of [0.277, 0.222, 0.167, 0.112]) {
      pb.add(new THREE.CylinderGeometry(r - 0.038, r, 0.041, 28, 1, true), m.steelBrushed, at(x, h - 0.052, z));
    }
    pb.add(new THREE.CylinderGeometry(0.076, 0.089, 0.046, 20), face, at(x, h - 0.055, z));
  }
  if (boolParam(p, 'fixture', true)) {
    // One independently driven diffuser per cell, including the twin lab strips.
    // The blackout, key flicker and alarm must operate on the actual luminous faces.
    const light = new THREE.MeshStandardMaterial({ name: 'observation-diffuser', color: 0, emissive: lab ? 0xe5f5ff : 0xffdbaf, emissiveIntensity: lab ? 1.45 : 1.1 });
    const panels = new MergeBuilder();
    const w = ward ? 1.82 : lab ? 1.57 : 1.12, d = ward ? 0.76 : lab ? 0.64 : 0.48;
    for (const z of style === 'lab' ? [-0.86, 0.86] : [0]) {
      pb.add(rounded(w + 0.119, 0.069, d + 0.117, 0.018, 1), m.steelBrushed, at(0, h - 0.034, z));
      pb.add(slab(w + 0.045, 0.021, d + 0.045), m.steelDark, at(0, h - 0.072, z));
      panels.add(slab(w, 0.012, d), light, at(0, h - 0.084, z));
      if (!lab) for (const dx of [-0.37, -0.185, 0, 0.185, 0.37]) {
        pb.add(slab(0.013, 0.018, d), m.steel, at(dx, h - 0.093, z));
      }
    }
    // Room merging clones static materials for AO, leaving the light controller
    // pointing at a different material from the one visible during the blackout.
    const lamps = pb.dynamic(panels.build('observation-light'));
    for (const mesh of lamps.children) mesh.castShadow = mesh.receiveShadow = false;
    pb.light([0, h - 0.106, 0], 'ceiling', 0, undefined, { embedded: true, emissive: light });
  }
  return pb.build();
}
