import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { stencilDecal } from '../../render/decals.ts';
import { CABIN_HULL, CABIN_PORTHOLES, CABIN_VIEWPORT, PORTHOLE_RADIUS, SUB_VOLUME } from '../../render/fx/personnelSub.ts';
import type { Materials } from '../../render/materials.ts';
import { metersPerRepeat } from '../../render/uvTiling.ts';
import { at, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { plate } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const { axisY, radius, from, to } = SUB_VOLUME;
const SHELL_RADIUS = radius - 0.09;
const BOW_FACE = from + 0.16;
const AFT_FACE = CABIN_HULL.to + 0.6;

/** Pressure shell around the Sub Descent cabin, with the cladding's UV seam under the keel. */
function pressureHull(steel: THREE.MeshStandardMaterial): THREE.Mesh {
  const profile: [number, number][] = [
    [0, BOW_FACE], [1.03, BOW_FACE], [1.14, BOW_FACE + 0.08], [1.38, -2.35],
    [1.57, -1.85], [SHELL_RADIUS, -1.55], [SHELL_RADIUS, 1.57],
    [1.56, 1.83], [1.33, 2.15], [1.06, AFT_FACE], [0, AFT_FACE],
  ];
  const geometry = new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r, x)), 64, Math.PI / 2)
    .rotateZ(-Math.PI / 2).translate(0, axisY, 0);
  const uv = geometry.getAttribute('uv');
  const pos = geometry.getAttribute('position');
  const tile = metersPerRepeat(steel);
  const wrap = Math.round(2 * Math.PI * SHELL_RADIUS / tile) * tile;
  const color = new THREE.Color();
  const top = new THREE.Color(0xc1cece);
  const keel = new THREE.Color(0x424c51);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i), uv.getX(i) * wrap);
    color.copy(keel).lerp(top, THREE.MathUtils.smoothstep(pos.getY(i), 0.25, 1.18)).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const cladding = steel.clone();
  cladding.name = 'dock_sub:bolted_steel';
  cladding.metalness = 0.48;
  cladding.vertexColors = true;
  const mesh = new THREE.Mesh(geometry, cladding);
  mesh.name = 'dock_sub:pressure_hull';
  return mesh;
}

export function addDockSub(m: Materials, pb: PieceBuilder): void {
  const hull = pressureHull(m.boltPanel);
  const parts = new MergeBuilder();
  const iron = new THREE.MeshStandardMaterial({ color: 0x424a4e, roughness: 0.53, metalness: 0.44 });
  const armoured = new THREE.MeshStandardMaterial({ color: 0x9a763e, roughness: 0.58, metalness: 0.28 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x193137, roughness: 0.19, metalness: 0.22, emissive: 0x284c52, emissiveIntensity: 0.18 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xd3cdb7, roughness: 0.31, metalness: 0.16 });
  const axial = (r: number, depth: number, open = false) => new THREE.CylinderGeometry(r, r, depth, 32, 1, open).rotateZ(-Math.PI / 2);
  const ring = (r: number, thickness: number) => new THREE.TorusGeometry(r, thickness, 8, 40).rotateY(Math.PI / 2);

  const view = CABIN_VIEWPORT;
  parts.add(plate(view.width + 2 * view.frame, view.height + 2 * view.frame, 0.2, view.radius + view.frame).rotateY(-Math.PI / 2), iron, at(BOW_FACE, view.y, 0));
  parts.add(plate(view.width, view.height, 0.04, view.radius).rotateY(-Math.PI / 2), glass, at(BOW_FACE - 0.11, view.y, 0));
  for (const [y, z] of [[2.0, 0], [0.38, -0.72], [0.38, 0.72]] as const) {
    parts.add(axial(0.13, 0.18), iron, at(BOW_FACE + 0.01, y, z));
    parts.add(axial(0.105, 0.025), lamp, at(BOW_FACE - 0.09, y, z));
  }

  for (const { x, y } of CABIN_PORTHOLES) {
    const pitch = Math.acos((y - axisY) / SHELL_RADIUS);
    const z = SHELL_RADIUS * Math.sin(pitch);
    parts.add(new THREE.CylinderGeometry(0.255, 0.27, 0.13, 32), iron, at(x, y, z, pitch));
    parts.add(new THREE.CylinderGeometry(PORTHOLE_RADIUS, PORTHOLE_RADIUS, 0.028, 32), glass, at(x, y + 0.012, z + 0.065, pitch));
  }
  parts.add(axial(0.59, 0.1), iron, at(AFT_FACE, 0.98, 0));
  parts.add(ring(0.53, 0.032), m.steelBrushed, at(AFT_FACE + 0.057, 0.98, 0));
  parts.add(rounded(0.14, 0.08, 0.44, 0.035), armoured, at(AFT_FACE + 0.095, 0.98, 0));

  // Two ducted thrusters on the aft skids leave the cabin hatch clear between them.
  for (const side of [-1, 1]) {
    const z = side * 1.13;
    const podX = to - 0.7;
    parts.add(axial(0.5, 1.26, true), iron, at(podX, 0.6, z));
    parts.add(axial(0.35, 1), m.black, at(podX, 0.6, z));
    for (const end of [-1, 1]) parts.add(ring(0.485, 0.055), armoured, at(podX + end * 0.61, 0.6, z));
    for (let i = 0; i < 5; i++) {
      const roll = i * 2 * Math.PI / 5;
      parts.add(rounded(0.1, 0.33, 0.11, 0.025), iron, at(podX + 0.57, 0.6 + 0.18 * Math.cos(roll), z + 0.18 * Math.sin(roll), roll));
    }
    parts.add(rounded(6.25, 0.17, 0.24, 0.075), armoured, at(0.81, -0.66, side * 1.08));
    for (const x of [-1.3, 1.45]) {
      parts.add(cylinderBetween(new THREE.Vector3(x, -0.64, side * 1.08), new THREE.Vector3(x, 0.04, side * 1.28), 0.09), iron);
    }
    parts.add(rounded(1.9, 0.3, 0.29, 0.11), iron, at(2.65, 0.4, z));
    pb.solid(2.7, 0.07, z - 0.54, to, 1.13, z + 0.54, 'metal');
  }

  for (const x of [-1.55, 1.52]) parts.add(ring(SHELL_RADIUS, 0.024), iron, at(x, axisY, 0));
  const group = parts.build('dock_sub');
  group.add(hull);
  if (typeof document !== 'undefined') {
    const stencil = stencilDecal([{ text: 'TAG   PS-3', y: 0.78, size: 0.74 }], 512, 128, '#f1ddb2', 'dock_sub');
    stencil.name = 'dock_sub:stencil';
    for (const side of [-1, 1]) {
      const projector = new THREE.Vector3(0.35, 1.79, side * 1.38);
      const facing = new THREE.Euler(0, side < 0 ? Math.PI : 0, 0);
      const decal = new DecalGeometry(hull, projector, facing, new THREE.Vector3(1.9, 0.37, 0.42));
      group.add(new THREE.Mesh(decal.translate(0, 0, side * 0.004), stencil));
    }
  }
  pb.object.add(group);
  pb.solid(-2.34, axisY - SHELL_RADIUS, -SHELL_RADIUS, AFT_FACE, axisY + SHELL_RADIUS, SHELL_RADIUS, 'metal');
  pb.solid(from, 0.01, -1.03, -2.34, 2.01, 1.03, 'metal');
}
