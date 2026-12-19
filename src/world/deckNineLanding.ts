import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { lobbyPaint } from './stairwellDetail.ts';
import { GRASP, LEAN_IN, RAIL_CONTACT, RAIL_PIVOT, RAIL_RADIUS, RAIL_SADDLE, SLIP, STEP_BACK, railRotation } from './deckNineFall.ts';
import { railEnamel } from './stairwellWear.ts';
import { slab } from './kit/shapes.ts';
import { beamMaterial, shearDust } from './stairwellAir.ts';
import { fbm } from '../render/tex/noise.ts';

type Finish = ReturnType<typeof lobbyPaint> & {
  steel: THREE.Material;
  dark: THREE.Material;
  rust: THREE.Material;
  texture: Parameters<typeof lobbyPaint>[0];
  own: Parameters<typeof lobbyPaint>[1];
};

/** Deck 9. The outer rail buckles at the broken flight. */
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
  yellow.roughness = 0.51;
  yellow.emissive.setHex(0x794715);
  yellow.emissiveIntensity = 0.34;
  const rail = [[0, 0, 0], RAIL_SADDLE.toArray(), RAIL_CONTACT.toArray(), [-0.045, -0.73, 1.72],
    [-0.065, -0.92, 1.89], [-0.05, -1.03, 2.32], [-0.16, -1.24, 2.89]];
  // The handrail fills the foreground. Give the enamel its own cylindrical
  // UVs and a narrow contact shadow that releases with the fingers.
  const paint = m.texture(2048, 320, railEnamel);
  paint.wrapT = THREE.RepeatWrapping;
  paint.anisotropy = 8;
  const enamelRail = m.own(new THREE.MeshStandardMaterial({
    map: paint, bumpMap: paint, bumpScale: 0.005, metalness: 0.32, roughness: 0.39,
  }));
  const pressure = { value: 0 };
  enamelRail.onBeforeCompile = (shader) => {
    shader.uniforms.uPressure = pressure;
    shader.fragmentShader = 'uniform float uPressure;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float hand = 1.0 - smoothstep(0.05, 0.113, abs(vMapUv.x - 0.418));
      vec3 n = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      float glint = pow(saturate(dot(n, normalize(vec3(-0.52, 0.79, 0.31)))), 112.0);
      outgoingLight *= 0.67 / (1.0 + 0.47 * max(outgoingLight.r, outgoingLight.g));
      outgoingLight += diffuseColor.rgb * (0.08 + 0.27 * saturate(n.y));
      outgoingLight += vec3(1.0, 0.62, 0.28) * (glint * 0.52 + 0.19 * edge);
      outgoingLight *= 1.0 - 0.82 * hand * uPressure;
      #include <opaque_fragment>
    `);
  };
  const path = new THREE.CatmullRomCurve3(rail.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  add(enamelRail, new THREE.TubeGeometry(path, 72, RAIL_RADIUS, 24));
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
  rod(m.rust, 5.74, 33.02, -3.2, 0.105, 0.188, 'x', 20);
  for (const side of [-1, 1]) {
    rod(m.steel, 5.74 + side * 0.10, 33.02, -3.2, 0.078, 0.016, 'x', 20);
    rod(m.dark, 5.74 + side * 0.119, 33.02, -3.2, 0.048, 0.026, 'x', 6);
  }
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
  // Wrap the plant-room enamel round the last turn and onto the pressure-lock jambs.
  // Leave the header clear for the Conservatory sign and the right jamb clear for the status panel.
  for (const [y, h, mat] of [[32.51, 0.98, m.ivory], [33.51, 1.01, enamel], [34.99, 1.93, m.ivory]] as const) {
    box(mat, 1.01, y, -5.805, 3.31, h, 0.183);
    box(mat, 5.945, y, 0.08, 0.064, h, 11.59);
  }
  for (const x of [-0.58, 0.81, 2.61]) {
    box(m.steel, x, 34, -5.696, 0.088, 3.96, 0.039);
    for (let i = 0; i < 10; i++) rod(m.dark, x, 32.18 + i * 0.4, -5.673, 0.017, 0.032, 'z', 6);
  }
  // Bent copper utility runs climb to the overhead plant beyond the top landing.
  for (let i = 0; i < 3; i++) {
    const y = 32.37 + i * 0.121;
    const z = -5.01 + i * 0.121;
    tube(m.rust, 0.039, [[5.854,y,5.77],[5.854,y,z+1],[5.854,y,z+0.23],
      [5.854,y+0.07,z+0.07],[5.854,y+0.23,z],[5.854,y+1,z],[5.854,36,z]]);
  }
  for (let z = -4; z <= 4; z += 2) {
    box(m.dark, 5.81, 32.49, z, 0.069, 0.55, 0.091);
    for (const y of [32.28, 32.7]) rod(m.steel, 5.763, y, z, 0.022, 0.037, 'x', 6);
  }
  // Caged amber lamp beside the hatch. The existing Stalker light returns here after the fall.
  box(m.dark, 2.31, 34.26, -5.663, 0.31, 0.44, 0.12);
  rod(warm, 2.31, 34.26, -5.51, 0.098, 0.294, 'y', 20);
  for (const y of [34.101, 34.419]) rod(m.dark, 2.31, y, -5.51, 0.145, 0.059, 'y', 20);
  for (const y of [34.188, 34.332]) {
    add(m.dark, new THREE.TorusGeometry(0.125, 0.009, 6, 20).rotateX(Math.PI / 2).translate(2.31, y, -5.51));
  }
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI / 6;
    rod(m.dark, 2.31 + Math.cos(a) * 0.122, 34.26, -5.51 + Math.sin(a) * 0.122, 0.009, 0.29);
  }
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
  landing.position.set(1.72, 33.51, -5.704);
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
    map: pool, transparent: true, opacity: 0.66, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  for (const y of [34.6, 30.6, 26.6, 22.6, 18.6]) {
    for (const x of [1.28, 4.76]) add(spill, new THREE.PlaneGeometry(3.65, 4.1).rotateY(Math.PI).translate(x, y - 0.6, 5.82));
    add(spill, new THREE.PlaneGeometry(4.15, 4.22).rotateY(-Math.PI / 2).translate(y > 32 ? 5.9 : 5.93, y - 0.8, 0.54));
  }
  flush(fixed);

  const amberPool = m.own(spill.clone());
  amberPool.color.setRGB(2.5, 0.82, 0.17);
  amberPool.opacity = 0.85;
  const wash = new THREE.PlaneGeometry(1.79, 2.62);
  const uv = wash.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.66);
  add(amberPool, wash.translate(1.88, 34.26, -5.683));
  flush(fixed);

  // Light caught by the dust in the unarmed engineer's chest beam while he bends over the rail.
  // Keep the transparent material in the warm-up. The geometry never adds to the light count.
  const coneMat = m.own(beamMaterial(0xffdfa4));
  const origin = new THREE.Vector3(3.09, 33.21, -3.47);
  const direction = new THREE.Vector3(4.64, 29.76, -1.8).sub(origin);
  const length = direction.length();
  const cone = new THREE.CylinderGeometry(0.052, 0.73, length, 24, 1, true);
  const beam = new THREE.Mesh(cone, coneMat);
  beam.position.copy(origin).addScaledVector(direction, 0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction.normalize());
  beam.frustumCulled = false;
  fixed.add(beam);
  const dust = shearDust(m.texture(128, 128, ctx => {
    const field = ctx.createImageData(128, 128);
    if (!field) return; // Headless level validation has no pixel buffer.
    for (let i = 0; i < 128 * 128; i++) {
      const u = (i % 128) / 128, v = Math.floor(i / 128) / 128;
      const fade = 1 - THREE.MathUtils.smoothstep(Math.hypot(u - 0.5, v - 0.5), 0.08, 0.5);
      field.data[i * 4 + 3] = 255 * fade * THREE.MathUtils.smoothstep(fbm(u, v, 5, 5, 5, 101), 0.18, 0.84);
    }
    ctx.putImageData(field, 0, 0);
  }));
  m.own(dust.mesh.material);
  fixed.add(dust.mesh);
  return {
    setElapsed(t: number) {
      dust.clock.value = t;
      railRotation(t, bent.quaternion);
      pressure.value = THREE.MathUtils.smoothstep(t, GRASP - 0.09, GRASP + 0.075)
        - THREE.MathUtils.smoothstep(t, SLIP, SLIP + 0.12);
      coneMat.uniforms.power!.value = 0.105 * (THREE.MathUtils.smoothstep(t, LEAN_IN, LEAN_IN + 0.43) -
        THREE.MathUtils.smoothstep(t, STEP_BACK - 0.3, STEP_BACK));
    },
  };
}
