import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { lobbyPaint } from './stairwellDetail.ts';
import { LEAN_IN, RAIL_CONTACT, RAIL_PIVOT, STEP_BACK, railRotation } from './deckNineFall.ts';
import { slab } from './kit/shapes.ts';

type Finish = ReturnType<typeof lobbyPaint> & {
  steel: THREE.Material;
  dark: THREE.Material;
  rust: THREE.Material;
  texture: Parameters<typeof lobbyPaint>[0];
  own: Parameters<typeof lobbyPaint>[1];
};

/** Deck 9. One rigid outer handrail segment stays with the north landing as the tread assembly tears away.
 * All meshes exist on load. Only that segment moves, which also gives the checkpoint a deterministic silhouette. */
export function buildDeckNineLanding(root: THREE.Group, m: Finish) {
  const fixed = new THREE.Group();
  fixed.name = 'deck9_overlook';
  const bent = new THREE.Group();
  bent.name = 'deck9_torn_handrail';
  bent.position.copy(RAIL_PIVOT);
  root.add(fixed, bent);
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (mat: THREE.Material, g: THREE.BufferGeometry) => {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(g);
  };
  const flush = (group: THREE.Group) => {
    for (const [mat, pieces] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(pieces), mat);
      mesh.receiveShadow = true;
      group.add(mesh);
      for (const g of pieces) g.dispose();
    }
    batches.clear();
  };
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(mat, slab(w, h, d, 1).translate(x, y, z));
  const rod = (mat: THREE.Material, x: number, y: number, z: number, r: number, len: number, axis = 'y', sides = 12) => {
    const g = new THREE.CylinderGeometry(r, r, len, sides);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    add(mat, g.translate(x, y, z));
  };
  const tube = (mat: THREE.Material, r: number, points: number[][]) => {
    const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    add(mat, new THREE.TubeGeometry(path, points.length * 5, r, 10));
  };
  // Bent tube, parallel infill, a torn cable with exposed copper strands and two sheared saddles.
  const yellow = m.own(m.rail.clone());
  yellow.roughness = 0.74;
  yellow.emissive.setHex(0x794715);
  yellow.emissiveIntensity = 0.66;
  const rail = [[0, 0, 0], [0, -0.3, 0.73], RAIL_CONTACT.toArray(), [-0.045, -0.73, 1.72],
    [-0.065, -0.92, 1.89], [-0.05, -1.03, 2.32], [-0.16, -1.24, 2.89]];
  tube(yellow, 0.048, rail);
  tube(yellow, 0.027, rail.slice(0, -1).map(([x, y, z]) => [x!, y! - 0.46, z!]));
  for (const [x, y, z] of [rail[1]!, rail[5]!]) {
    rod(yellow, x!, y! - 0.48, z!, 0.031, 0.96);
    rod(m.rust, x!, y! - 0.93, z!, 0.057, 0.082);
    box(m.steel, x!, y! - 0.98, z!, 0.116, 0.028, 0.155);
    rod(m.rust, x! + 0.032, y! - 0.989, z! - 0.055, 0.015, 0.066, 'y', 6);
  }
  tube(m.dark, 0.023, [[-0.16,-1.24,2.89],[-0.18,-1.32,3.12],[-0.19,-1.52,3.29]]);
  for (let i = 0; i < 5; i++) {
    tube(m.rust, 0.006, [[-0.19,-1.52,3.29],[-0.17-i*0.01,-1.6,3.31],[-0.11-i*0.04,-1.69-i*0.016,3.38-i*0.03]]);
  }
  flush(bent);

  // The only intact fixing. Torn stringer ends and the riveted deck edge stay on the safe side of the break.
  rod(yellow, 5.74, 32.51, -3.2, 0.052, 1.02);
  rod(m.rust, 5.74, 32.1, -3.2, 0.079, 0.19);
  rod(m.rust, 5.74, 33.02, -3.2, 0.076, 0.134, 'x');
  box(m.dark, 4.62, 31.93, -3.23, 2.53, 0.15, 0.15);
  for (const x of [3.78, 5.74]) {
    box(m.rust, x, 32.009, -3.285, 0.29, 0.019, 0.26);
    for (const side of [-1, 1]) {
      for (const z of [-3.36, -3.22]) rod(m.steel, x + side * 0.102, 32.033, z, 0.024, 0.04, 'y', 6);
      add(m.rust, new THREE.BoxGeometry(0.024, 0.19, 0.42).rotateX(0.42 + side * 0.17).translate(x + side * 0.074, 31.86, -3.05));
    }
  }
  // An insulated manifold and bolted radial flanges frame the drop. Clear of the landing and the camera.
  for (const [x,z,r] of [[5.73, 4.97, 0.212], [0.62, 1.69, 0.223], [5.79, -2.85, 0.118]] as const) {
    rod(m.ivory, x, 31.94, z, r, 8, 'y', 24);
    for (const y of [29.12,31.6,33.92,35.35]) {
      rod(m.rust, x, y, z, r + 0.044, 0.095, 'y', 24);
      for (const side of [-1,1]) rod(m.ivory, x, y + side * 0.035, z, r + 0.053, 0.048, 'y', 24);
      for (let n = 0; n < 10; n++) {
        const a = Math.PI * n / 5;
        rod(m.steel, x + (r + 0.027) * Math.cos(a), y, z + (r + 0.027) * Math.sin(a), 0.016, 0.16, 'y', 6);
      }
    }
  }
  const lamp = m.own(new THREE.MeshBasicMaterial({ color: 0xb9edff, toneMapped: false }));
  const warm = m.own(new THREE.MeshBasicMaterial({ color: 0xffbd68, toneMapped: false }));
  // The pale edges of the remaining frames catch the cold emergency strips. Seen from above these
  // form a series of shrinking rectangles, interrupted where the four outer spans used to attach.
  const lip = m.own(m.blue.clone());
  lip.emissiveMap = lip.map;
  lip.emissive.setHex(0x426579);
  const web = m.own(m.blue.clone());
  web.emissiveMap = web.map;
  web.emissive.setHex(0x203849);
  for (const x of [3.61, 5.88]) {
    for (const z of [-3.17, 1.59]) {
      box(web, x, 23.81, z, 0.105, 15.88, 0.112);
      box(lip, x + 0.046, 23.81, z, 0.018, 15.88, 0.138);
    }
  }
  for (const y of [30, 26, 22, 18, 14]) {
    box(web, 5.895, y - 0.1, -0.79, 0.139, 0.272, 4.8);
    box(lip, 5.886, y + 0.042, -0.79, 0.189, 0.029, 4.8);
    box(web, 4.73, y - 0.1, 1.606, 2.32, 0.258, 0.12);
    box(lip, 4.73, y - 0.024, 1.552, 2.32, 0.029, 0.046);
    box(web, 4.73, y + 1.84, -3.189, 2.32, 0.257, 0.088);
    box(lip, 4.73, y + 1.82, -3.14, 2.32, 0.032, 0.068);
    for (const x of [3.92, 5.54]) {
      box(m.dark, x, y - 0.1, 1.52, 0.43, 0.112, 0.068);
      box(lamp, x, y - 0.039, 1.514, 0.29, 0.023, 0.036);
    }
    box(m.dark, 5.78, y, -1.79, 0.18, 0.09, 0.82);
    box(lamp, 5.78, y + 0.048, -1.79, 0.064, 0.015, 0.67);
  }
  // South service wall and steel girder. The worn deck number reads over the creature's shoulder.
  const enamel = m.own(m.blue.clone());
  enamel.emissive.setHex(0x12333e);
  enamel.emissiveMap = enamel.map;
  box(enamel, 2.95, 31.57, 5.912, 5.8, 2.54, 0.07);
  box(m.ivory, 2.95, 33.91, 5.911, 5.8, 2.14, 0.07);
  for (const y of [30.28, 33.02]) {
    box(m.dark, 2.94, y, 5.8, 5.87, 0.215, 0.19);
    box(m.steel, 2.94, y + 0.095, 5.78, 5.88, 0.021, 0.31);
  }
  // Rows of tiny sealed utility lenses, visible down the uncovered shaft. They add no scene lights.
  for (const y of [34.6, 30.6, 26.6, 22.6, 18.6]) {
    for (const x of [1.28, 4.76]) {
      box(m.dark, x, y, 5.69, 1.18, 0.185, 0.24);
      rod(lamp, x, y - 0.058, 5.542, 0.041, 0.91, 'x');
      for (const sign of [-1,1]) rod(m.steel, x + sign * 0.46, y - 0.056, 5.54, 0.054, 0.06, 'x');
    }
    box(m.dark, 5.88, y, 0.54, 0.18, 0.19, 1.42);
    rod(lamp, 5.757, y - 0.041, 0.54, 0.038, 1.31, 'z');
  }
  // Warm sconce and casing at the egress. All of this stays above the clear door volume.
  box(m.dark, 4.0, 35.03, -5.86, 1.88, 0.22, 0.24);
  rod(warm, 4, 34.935, -5.72, 0.062, 1.52, 'x');
  for (let i = -4; i <= 4; i++) rod(m.dark, 4 + i * 0.176, 34.927, -5.635, 0.009, 0.16);
  flush(fixed);

  const stencil = m.texture(768, 576, (c) => {
    c.fillStyle = '#e7ceb0';
    c.font = '900 550px Arial';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText('09', 384, 313);
    for (const x of [228, 534]) c.clearRect(x, 0, 10, 576);
    for (let i = 0; i < 3400; i++) c.clearRect((i * 751) % 768, (i * 499 + i*i) % 576, 2 + i % 6, 1 + i % 8);
  });
  const ink = m.own(new THREE.MeshStandardMaterial({
    map: stencil, alphaTest: 0.42, roughness: 0.86, emissive: 0x716452, emissiveIntensity: 0.5,
  }));
  const number = new THREE.Mesh(new THREE.PlaneGeometry(2.42,1.82), ink);
  number.rotation.y = Math.PI;
  number.position.set(2.36, 31.66, 5.864);
  const landing = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.97), ink);
  landing.position.set(1.12, 33.38, -5.928);
  fixed.add(number, landing);

  // Slanted pools of cold light on the steel behind the span. They stay on the wall, not the viewer.
  const pool = m.texture(256, 256, (c) => {
    const glow = c.createRadialGradient(128, 125, 0, 128, 125, 125);
    glow.addColorStop(0, 'rgba(173,224,255,0.52)');
    glow.addColorStop(0.38, 'rgba(108,192,229,0.26)');
    glow.addColorStop(1, 'rgba(66,144,183,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 256, 256);
  });
  const spill = m.own(new THREE.MeshBasicMaterial({
    map: pool, transparent: true, opacity: 0.48, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  for (const y of [34.6, 30.6, 26.6, 22.6, 18.6]) {
    for (const x of [1.28, 4.76]) add(spill, new THREE.PlaneGeometry(2.95, 3.1).rotateY(Math.PI).translate(x, y - 0.6, 5.82));
    add(spill, new THREE.PlaneGeometry(3.28, 3.52).rotateY(-Math.PI / 2).translate(5.93, y - 0.8, 0.54));
  }
  flush(fixed);

  // Light caught by the dust in the unarmed engineer's chest beam while he bends over the rail.
  // Keep the transparent material in the warm-up. The geometry never adds to the light count.
  const coneMat = m.own(new THREE.MeshBasicMaterial({
    color: 0xffdfa4, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
    blending: THREE.AdditiveBlending, opacity: 0,
  }));
  const origin = new THREE.Vector3(3.09, 33.21, -3.47);
  const direction = new THREE.Vector3(4.64, 29.76, -1.8).sub(origin);
  const length = direction.length();
  const cone = new THREE.CylinderGeometry(0.052, 0.73, length, 24, 12, true);
  const xyz = cone.getAttribute('position');
  const colours = new Float32Array(xyz.count * 3);
  for (let i = 0; i < xyz.count; i++) {
    const u = xyz.getY(i) / length + 0.5;
    colours.fill(u * u * (1 - THREE.MathUtils.smoothstep(u, 0.87, 1)), i * 3, i * 3 + 3);
  }
  cone.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const beam = new THREE.Mesh(cone, coneMat);
  beam.position.copy(origin).addScaledVector(direction, 0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction.normalize());
  beam.frustumCulled = false;
  fixed.add(beam);
  return {
    setElapsed(t: number) {
      railRotation(t, bent.quaternion);
      coneMat.opacity = 0.037 * (THREE.MathUtils.smoothstep(t, LEAN_IN, LEAN_IN + 0.43) -
        THREE.MathUtils.smoothstep(t, STEP_BACK - 0.3, STEP_BACK));
    },
  };
}
