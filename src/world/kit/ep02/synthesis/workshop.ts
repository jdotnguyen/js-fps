import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import { variedSurface } from '../../../../render/surfaceVariation.ts';
import { at, rounded } from '../../geom.ts';
import { fittings } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import type { PieceBuilder } from '../../types.ts';

export function paint(color: number, roughness = 0.35, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

export const brass = paint(0xbb8544, 0.35, 0.55);
export const cream = paint(0xe7dabc);
export const blue = paint(0x283951, 0.5);
export const amber = paint(0x874212, 0.2);
export const stone = paint(0x8a8271, 0.5);
export const porcelain = paint(0xe7dfc5, 0.2);
const leaves = [paint(0x738436), paint(0x465f26), paint(0x91a440), paint(0x3c531f)];
const vein = paint(0x9baf51);
const finishCache = new WeakMap<Materials, ReturnType<typeof makeFinishes>>();

// The room merge clones each finish for baked AO. Retain the two-scale
// texture variation and worn polish through that clone, including along the
// continuous 4.36 m worktop. Printed dials and labels keep their own UVs.
const vary = variedSurface(new THREE.MeshStandardMaterial()).onBeforeCompile;
export class LabFinish extends THREE.MeshStandardMaterial {
  override customProgramCacheKey() { return 'ep02-w3-brushed'; }

  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms, renderer: THREE.WebGLRenderer) {
    shader.vertexShader = 'varying vec3 labPosition;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nlabPosition = (modelMatrix * vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 labPosition;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      {
        vec2 p = labPosition.xz + vec2(.51, 1.09) * labPosition.y;
        vec2 f = fract(p * 5.);
        vec2 c = floor(p * 5.);
        f = f*f*(3. - 2.*f);
        float polish = mix(mix(sampleOffset(c).x, sampleOffset(c + vec2(1.,0.)).x, f.x),
                           mix(sampleOffset(c + vec2(0.,1.)).x, sampleOffset(c + 1.).x, f.x), f.y);
        float speck = sampleOffset(floor(p * 320.)).y;
        float fleck = smoothstep(.975, 1., speck) * (1. - smoothstep(.001, .005, length(fwidth(p))));
        diffuseColor.rgb *= .9 + .2 * polish - .32 * fleck;
        roughnessFactor = clamp(roughnessFactor + .13 * (polish - .5) + .22 * fleck, .19, .94);
      }`);
    vary(shader, renderer);
  }
}

// Keep the metre UVs, patina and grain from the loaded PBR sets. On polished edges
// some diffuse return remains visible even outside a direct light's reflection.
function makeFinishes(m: Materials) {
  const enamel = new LabFinish().copy(m.cleanWall);
  enamel.color.set(0x75887f);
  enamel.roughness = 0.4;
  enamel.metalness = 0.12;
  const nickel = new LabFinish().copy(m.steelBrushed);
  nickel.metalness = 0.37;
  nickel.roughness = 0.42;
  nickel.color.multiplyScalar(1.83);
  const ivory = m.cleanWall.clone();
  ivory.color.set(0xffebcb).multiplyScalar(1.3);
  ivory.roughness = 0.39;
  const glass = m.glass.clone();
  glass.opacity = 0.065;
  glass.roughness = 0.24;
  glass.envMapIntensity = 0.45;
  const counter = new LabFinish().copy(m.cleanWall);
  counter.color.set(0xb6aca0);
  counter.roughness = 0.36;
  return { enamel, nickel, ivory, glass, counter };
}

export function finishes(m: Materials) {
  let result = finishCache.get(m);
  if (!result) finishCache.set(m, result = makeFinishes(m));
  return result;
}

// Seeded paint loss at the turned lip of a drawer, rail or sill. The little
// flakes are batched into the same worn steel as the extruded shell.
export function wear(pb: PieceBuilder, m: Materials, rng: Rng, span: number, x: number, y: number, z: number) {
  const pos: number[] = [];
  for (let i = 0; i < span * 19; i++) {
    const u = x + rng.range(-0.48, 0.48) * span;
    const size = rng.range(0.003, 0.018);
    for (let j = 0; j < 6; j++) {
      const a = u + rng.range(-size, size);
      const b = y - rng.next() ** 2 * size;
      const l = size * rng.range(0.2, 0.95);
      pos.push(a, b, z, a + l, b + 0.002, z, a + l * 0.7, b - rng.range(0.001, 0.006), z);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  mesh.computeVertexNormals();
  pb.add(mesh, m.steelScratched);
}

export function strip(pb: PieceBuilder, m: Materials, x: number, y: number, z: number, length: number, ceiling = false, offset = 0) {
  const { box, rod } = fittings(pb, m);
  const { nickel } = finishes(m);
  const lamp = new THREE.MeshStandardMaterial({ color: 0, emissive: ceiling ? 0xfff0dc : 0xffcf94 });
  const width = ceiling ? 0.31 : 0.155;
  pb.add(rounded(length + 0.12, 0.084, width, 0.022, 1), nickel, at(x, y + 0.057, z));
  box(cream, length + 0.032, 0.016, width - 0.032, x, y + 0.018, z);
  // One mesh per switch. Static AO baking clones materials, breaking alarm tint.
  const tubes = (ceiling ? [-0.092, 0, 0.092] : [-0.032, 0.032]).map(dz =>
    new THREE.CylinderGeometry(0.019, 0.019, length, 10).rotateZ(Math.PI / 2).translate(x, y - 0.013, z + dz));
  pb.dynamic(new THREE.Mesh(mergeGeometries(tubes), lamp));
  for (const tube of tubes) tube.dispose();
  for (const s of [-1, 1]) {
    const end = x + s * (length / 2 + 0.015);
    box(nickel, 0.034, 0.068, width - 0.016, end, y, z);
    if (ceiling) {
      rod(end, y + 0.091, z, end, 3.57, z, 0.011, nickel);
      box(m.steelDark, 0.085, 0.045, 0.11, end, y + 0.11, z);
    }
  }
  pb.light([x + offset, y - 0.05, z], ceiling ? 'ceiling' : 'pendant', 0, undefined, {
    embedded: true, emissive: lamp,
    ...(ceiling ? { optics: { decay: 1.82, penumbra: 0.47 } } : {}),
  });
}

// A bottle of reagent with a wrapped paper band, short neck and crimped cap.
export function bottle(pb: PieceBuilder, m: Materials, x: number, y: number, z: number, h: number, kind = 0) {
  const r = h * 0.234;
  const mat = kind === 1 ? porcelain : kind === 2 ? blue : amber;
  const label = kind === 1 ? stone : cream;
  const g = lathe([[0, 0], [0.94 * r, 0], [r, h * 0.06], [r, h * 0.67],
    [r * 0.89, h * 0.74], [r * 0.48, h * 0.8], [r * 0.48, h * 0.92], [0, h * 0.92]], 12);
  pb.add(g, mat, at(x, y, z));
  const band = (radius: number, low: number, high: number, material: THREE.Material) => {
    pb.add(new THREE.CylinderGeometry(radius, radius, h * (high - low), 12, 1, high < 1),
      material, at(x, y + h * (low + high) / 2, z));
  };
  band(r + 0.001, 0.19, 0.56, label);
  band(r + 0.002, 0.48, 0.515, kind === 0 ? brass : blue);
  band(r * 0.59, 0.86, 1, m.rubber);
}

// Each heart-shaped leaf has two sloped halves and a folded tip. The plants
// cascade over the open edge, leaving actual gaps between the trailing stems.
export function pothos(pb: PieceBuilder, m: Materials, rng: Rng, x: number, y: number, z: number, scale = 1) {
  const { rod } = fittings(pb, m);
  pb.add(lathe([[0, 0], [0.104, 0], [0.139, 0.159], [0.146, 0.16], [0.146, 0.19], [0, 0.19]], 18),
    stone, at(x, y, z));
  rod(x, y + 0.187, z, x, y + 0.194, z, 0.128, m.steelDark);
  for (let i = 0; i < 11; i++) {
    const a = (i + rng.next()) * 2.4;
    const fall = Math.cos(a) > 0.15;
    const drop = fall ? Math.min(rng.range(0.37, 1.22), (y - 0.04) / scale) : rng.range(0.02, 0.24);
    let u = x, v = y + 0.19, w = z;
    for (let j = 1; j <= 7; j++) {
      const t = j / 7;
      const l = scale * (0.34 * (1 - (1 - t) ** 3) + 0.03 * Math.sin(13 * t + i));
      const px = x + Math.sin(a) * l;
      const py = y + 0.19 + scale * (0.172 * Math.sin(Math.PI * t) - drop * t ** 3);
      const pz = z - (fall ? l : Math.cos(a) * l * 0.53);
      rod(u, v, w, px, py, pz, 0.0036, vein);
      u = px; v = py; w = pz;
      const s = j % 2 ? 1 : -1;
      const vertices = [
        0, 0, 0, -0.37, 0, 0.11, -0.51, 0.25, -0.03, -0.34, 0.6, -0.09, 0, 1, 0.18,
        0.34, 0.6, -0.09, 0.51, 0.25, -0.03, 0.37, 0, 0.11, 0, 0.39, -0.24,
      ];
      const leaf = new THREE.BufferGeometry();
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      const triangles: number[] = [];
      for (let k = 0; k < 8; k++) triangles.push(8, k, (k + 1) % 8);
      leaf.setIndex(triangles);
      leaf.computeVertexNormals();
      leaf.scale(0.122 * scale, rng.range(0.115, 0.19) * scale, 0.13 * scale);
      const matrix = at(u, v, w, -0.72 - 1.4 * t, -a + s * 0.62, s * rng.range(0.32, 1.1));
      pb.add(leaf, leaves[rng.int(0, 3)]!, matrix);
      const underside = leaf.clone();
      underside.setIndex(triangles.reverse());
      underside.computeVertexNormals();
      pb.add(underside, leaves[1]!, matrix);
    }
  }
}
