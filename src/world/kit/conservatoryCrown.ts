import * as THREE from 'three';
import { at, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import type { Vec3 } from './types.ts';

/** All dimensions in the dome's local space. The passenger enters from +Z. */
export const GROW_BANK: Vec3 = [-6.3, 6.4, 15.7];
export const BANK_SPACING = 2.2;
const TAU = Math.PI * 2;
const V = THREE.Vector3;
const radial = (a: number, y: number, r: number): THREE.Vector3 => new V(Math.sin(a) * r, y, Math.cos(a) * r);

interface CrownOptions {
  radius: number;
  knee: number;
  height: number;
  sun: THREE.MeshStandardMaterial;
  aperture: number;
}

/** Hot glass and cold work lights have their own circuits. All the other parts of the crown
 * are merged by finish, including the handrail runs, hangers, cage wires and the backs of the lamps.
 * These sit above the canopy, outside the shadow map's useful depth. */
export function buildCrown({ radius, knee, height, sun, aperture }: CrownOptions) {
  const mb = new MergeBuilder();
  const metal = (name: string, color: number, emissive: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ name, color, emissive, roughness, metalness: 0.68 });
  const iron = metal('cons_crown_web', 0x26333b, 0x051119, 0.59);
  const trim = metal('cons_crown_flange', 0x4c6973, 0x0b2734, 0.32);
  const brass = metal('cons_crown_brass', 0xbb7d30, 0x0a0703, 0.43);
  const edge = new THREE.MeshBasicMaterial({ name: 'cons_crown_skylight', color: 0x29586b, fog: false });
  const cold = new THREE.MeshBasicMaterial({ name: 'cons_crown_survey', color: new THREE.Color(0.6, 1.5, 2.4), fog: false });
  const warm = new THREE.MeshStandardMaterial({ name: 'cons_crown_pilot', color: 0x241406, emissive: 0xff952f, emissiveIntensity: 1.2 });
  // Emission follows the full 0..8 circuit output. The amber diffuser itself transmits a
  // fraction of this radiance so the protective wire remains visible through bloom.
  const lamp = new THREE.MeshStandardMaterial({ name: 'cons_grow_bank', color: 0x0a0805, emissive: 0x743e11, emissiveIntensity: 8, roughness: 1 });
  const bar = (a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material): void =>
    mb.add(cylinderBetween(a, b, radius, 5), material);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material): void =>
    mb.add(new THREE.BoxGeometry(w, h, d), mat, at(x, y, z));
  const hoop = (r: number, y: number, tube: number, mat: THREE.Material): void =>
    mb.add(new THREE.TorusGeometry(r, tube, 5, 96), mat, at(0, y, 0, Math.PI / 2));

  // Double chords carry the cap down into the knee wall. Leave the bays facing the two
  // entrances open, with a much lighter glazing bar at the centre of every other bay.
  const top = Math.acos(aperture / radius);
  const profile = (a: number, t: number, recess: number): THREE.Vector3 =>
    radial(a, knee + (height - knee - recess) * Math.sin(t), (radius - recess) * Math.cos(t));
  const beams: { from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  const pathY = knee + 7.2;
  const outer = radius * Math.sqrt(1 - ((pathY - knee) / (height - knee)) ** 2) - 0.92;
  const inner = outer - 1.55;
  for (let i = 0; i < 24; i++) {
    const a = (i + 0.5) / 24 * TAU;
    const rib = (depth: number, r: number, mat: THREE.Material): void => {
      const points = Array.from({ length: 15 }, (_, k) => profile(a, top * k / 14, depth));
      mb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 22, r, 5, false), mat);
    };
    rib(0.27, 0.18, iron);
    if (i % 2 === 0) {
      rib(0.69, 0.16, trim);
      rib(0.84, 0.061, edge);
      for (let j = 0; j < 16; j++) {
        const recess = j % 2 ? 0.69 : 0.23;
        bar(profile(a, j * top / 16, recess), profile(a, (j + 1) * top / 16, 0.92 - recess), 0.054, iron);
      }
    }
    // Gusseted brackets under the gallery, junction boxes and recessed marker lamps.
    bar(radial(a, pathY - 1.58, outer + 0.65), radial(a, pathY - 0.16, inner + 0.08), 0.092, iron);
    mb.add(new THREE.BoxGeometry(0.22, 0.21, 2.52), iron, at(...radial(a, pathY - 0.21, inner + 1.1).toArray(), 0, a));
    mb.add(new THREE.BoxGeometry(0.75, 0.44, 0.26), iron, at(...radial(a, pathY - 0.16, inner - 0.06).toArray(), 0, a));
    mb.add(new THREE.BoxGeometry(0.53, 0.16, 0.09), warm, at(...radial(a, pathY - 0.13, inner - 0.21).toArray(), 0, a));
    if (i % 3 === 0) {
      // Cantilevered survey lamps on the wet side. The cones run out over the glass
      // instead of through it. Their lower ends stay well above the shelf lights.
      const foot = profile(a, 0.51, -0.03);
      const head = radial(a, 20.1, radius + 0.75);
      const target = radial(a + 0.09, 9.3, radius + 5.9);
      const side = radial(a + Math.PI / 2, 0, 0.31);
      for (const s of [-1, 1]) bar(foot.clone().addScaledVector(side, s), head, 0.09, trim);
      bar(profile(a, 0.45, -0.1), head, 0.12, iron);
      const dir = target.clone().sub(head).normalize();
      const lens = head.clone().addScaledVector(dir, 0.27);
      mb.add(cylinderBetween(head.clone().addScaledVector(dir, -0.48), lens, 0.4, 10), iron);
      mb.add(cylinderBetween(lens, lens.clone().addScaledVector(dir, 0.07), 0.33, 12), cold);
      beams.push({ from: lens, to: target });
    }
  }
  for (const t of [0.35, 0.7, 1.05, 1.32]) {
    const p = profile(0, t, 0.32);
    hoop(p.z, p.y, 0.155, iron);
    if (t > 0.4) hoop(p.z - 0.13, p.y - 0.1, 0.054, edge);
  }
  // A second row of inspection heads lights the water just above the cap, where
  // the lower survey lamps disappear behind the tree line from the entrance.
  for (const a of [2.23, 2.85, 3.63, 4.16]) {
    const mast = radial(a, 30.4, 18.6);
    const foot = profile(a, 0.91, 0);
    const tip = radial(a, 30.4, 21.4);
    const toe = radial(a + 0.09, 18.1, 29.4);
    bar(foot, mast, 0.14, trim);
    bar(foot.clone().lerp(mast, 0.6), tip, 0.087, iron);
    bar(mast, tip, 0.104, trim);
    const head = tip.clone().lerp(toe, 0.055);
    mb.add(cylinderBetween(tip, head, 0.46, 12), iron);
    mb.add(cylinderBetween(head, head.clone().lerp(toe, 0.012), 0.39, 12), cold);
    beams.push({ from: head, to: toe });
  }
  // Seal the hub with a thick round inspection window, surrounded by a service collar.
  const y = profile(0, top, 0).y;
  hoop(aperture, y, 0.23, trim);
  hoop(aperture, y - 0.42, 0.15, iron);
  for (let i = 0; i < 8; i++) bar(radial(i * TAU / 8, y, aperture), radial(i * TAU / 8, y - 0.42, aperture), 0.08, brass);
  mb.add(lathe([[inner, -0.32], [outer, -0.32], [outer, 0], [inner, 0], [inner, -0.32]], 96), iron, at(0, pathY, 0));
  for (const [dy, r, mat] of [[-0.26, 0.064, trim], [0.12, 0.046, brass], [0.54, 0.038, trim], [1.06, 0.052, brass]] as const) {
    hoop(inner, pathY + dy, r, mat);
  }
  for (let i = 0; i < 96; i++) {
    const a = TAU * i / 96;
    bar(radial(a, pathY, inner), radial(a, pathY + 1.06, inner), 0.043, i % 4 ? trim : brass);
  }

  // A maintenance gantry projects over the southern planting. The three caged sodium
  // lamps share the eighth grow circuit and its pooled light. Place the hangers on
  // the inboard chord so that they continue all the way to the shell.
  const [x, h, z] = GROW_BANK;
  const floor = h + 1.12;
  const start = z - BANK_SPACING - 1;
  const end = Math.sqrt(inner * inner - x * x) + 0.62;
  const length = end - start;
  const mid = (end + start) / 2;
  box(x, floor, mid, 1.55, 0.18, length, iron);
  for (const sign of [-1, 1]) {
    const sx = x + sign * 0.72;
    box(sx, floor - 0.14, mid, 0.13, 0.33, length, trim);
    box(sx, floor + 0.08, mid, 0.075, 0.12, length, brass);
    for (const dy of [0.55, 1.02]) box(sx, floor + dy, mid, 0.06, 0.065, length, brass);
    for (let i = 0; i <= 9; i++) box(sx, floor + 0.5, start + i * length / 9, 0.06, 1.08, 0.06, iron);
    for (const sz of [start + 0.16, mid, end - 1]) {
      const a = Math.atan2(sx, sz);
      const t = Math.acos(Math.hypot(sx, sz) / radius);
      const joint = new V(sx, floor, sz);
      bar(joint, profile(a, t, 0.1), 0.062, iron);
      bar(new V(sx, floor, sz + 0.74), new V(sx, floor + 1.34, sz), 0.064, trim);
      box(sx, floor + 1.19, sz, 0.17, 0.21, 0.15, brass);
    }
  }
  for (const dy of [0.55, 1.02]) box(x, floor + dy, start, 1.48, 0.06, 0.06, brass);
  // The stepped service ladder connects the two levels at the rim.
  for (const s of [-1, 1]) box(x + s * 0.31, (floor + pathY + 1) / 2, end - 0.95, 0.06, pathY - floor + 1, 0.06, brass);
  for (let step = floor + 0.3; step < pathY; step += 0.32) box(x, step, end - 0.95, 0.63, 0.05, 0.065, trim);
  for (const dx of [-0.46, -0.27]) bar(new V(x + dx, floor - 0.22, start), new V(x + dx, floor - 0.22, end), 0.072, iron);
  for (let i = -1; i <= 1; i++) {
    const pz = z + i * BANK_SPACING;
    box(x, floor - 0.22, pz, 1.74, 0.16, 0.19, iron);
    box(x + 0.54, floor - 0.21, pz, 0.24, 0.29, 0.43, trim);
    mb.add(new THREE.CylinderGeometry(0.13, 0.13, 0.61, 8), iron, at(x, h + 0.61, pz));
    mb.add(lathe([[0.56, 0], [0.55, 0.12], [0.44, 0.26], [0.23, 0.39], [0.18, 0.55], [0, 0.55]], 20), trim, at(x, h, pz));
    mb.add(new THREE.SphereGeometry(0.49, 20, 5, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.65, 1), lamp, at(x, h + 0.01, pz));
    for (const [r, dy, tube] of [[0.56, 0, 0.044], [0.5, -0.13, 0.021], [0.33, -0.28, 0.017]] as const) {
      mb.add(new THREE.TorusGeometry(r, tube, 5, 20), brass, at(x, h + dy, pz, Math.PI / 2));
    }
    for (let j = 0; j < 10; j++) {
      const a = j * TAU / 10;
      const root = new V(x, h, pz);
      const pts = ([[0.55, 0], [0.49, -0.16], [0.32, -0.29], [0, -0.36]] as const).map(([r, y]) => radial(a, y, r).add(root));
      mb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 5, 0.029, 4), iron);
    }
  }
  // A lightweight cable-suspended bar across the crossing. The diffusers and
  // their cones use the existing horticulture circuit and its single light.
  const crossing = [];
  const railY = 6.5, railZ = 2.8;
  for (const hz of [-0.14, 0.14]) {
    box(-1.3, railY, railZ + hz, 10.4, 0.055, 0.055, trim);
    for (let i = 0; i < 20; i++) {
      const u = -6.5 + i * 0.52;
      bar(new V(u, railY, railZ + hz), new V(u + 0.26, railY + 0.32, railZ), 0.016, iron);
      bar(new V(u + 0.26, railY + 0.32, railZ), new V(u + 0.52, railY, railZ + hz), 0.016, iron);
    }
  }
  box(-1.3, railY + 0.32, railZ, 10.4, 0.05, 0.05, iron);
  for (const sx of [-6.24, 3.64]) {
    const anchor = profile(Math.atan2(sx, railZ), Math.acos(Math.hypot(sx, railZ) / radius), 0);
    bar(new V(sx, railY + 0.32, railZ), anchor, 0.018, trim);
    box(sx, railY + 0.39, railZ, 0.12, 0.18, 0.13, brass);
  }
  for (const sx of [-5, -1.3, 2.4]) {
    const from = new V(sx, railY - 0.33, railZ);
    const to = new V(sx - 3.2, -1.15, railZ + 4.8);
    const axis = to.clone().sub(from).normalize();
    const pose = new THREE.Matrix4().makeRotationFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new V(0, -1, 0), axis)).setPosition(from);
    box(sx, railY - 0.14, railZ, 0.14, 0.32, 0.31, iron);
    mb.add(rounded(1.28, 0.16, 0.42, 0.04), iron, pose);
    for (const dx of [-0.41, 0, 0.41]) {
      mb.add(new THREE.BoxGeometry(0.36, 0.04, 0.35), brass, pose.clone().multiply(at(dx, -0.087, 0)));
      mb.add(new THREE.BoxGeometry(0.31, 0.032, 0.3), lamp, pose.clone().multiply(at(dx, -0.12, 0)));
    }
    crossing.push({ from: from.addScaledVector(axis, 0.14), to });
  }
  const root = mb.build('conservatory_crown');
  for (const mesh of root.children) mesh.castShadow = mesh.receiveShadow = false;
  return {
    root, lamp, beams, crossing,
    update() {
      warm.emissiveIntensity = sun.emissiveIntensity * 0.15;
    },
  };
}

/** LIFT 01 is out of service even while the dome is bright. Its static red fault light
 * has a wire guard, a reflective plate and a small pool on the threshold. It is on the
 * lift circuit, independent of the grow lights and of the moving floor indicator. */
export function liftFaultBeacon(mb: MergeBuilder, mount: THREE.Matrix4, steel: THREE.Material, dark: THREE.Material): THREE.Mesh {
  const local = (x: number, y: number, z: number, rx = 0, ry = 0): THREE.Matrix4 =>
    mount.clone().multiply(at(x, y, z, rx, ry));
  const red = new THREE.MeshStandardMaterial({ name: 'lift_fault', color: 0x450a04, emissive: 0xff1506, emissiveIntensity: 5 });
  mb.add(rounded(0.46, 0.62, 0.11, 0.05), dark, local(0, 0, -0.075));
  mb.add(rounded(0.36, 0.44, 0.22, 0.07), steel, local(0, -0.01, -0.17));
  mb.add(lathe([[0, -0.18], [0.14, -0.18], [0.14, 0.064], [0.115, 0.14], [0.06, 0.176], [0, 0.188]], 16), red, local(0, 0, -0.27));
  for (const dy of [-0.16, -0.052, 0.062]) {
    mb.add(new THREE.TorusGeometry(0.161, dy < -0.1 ? 0.027 : 0.009, 5, 16), dark, local(0, dy, -0.27, Math.PI / 2));
  }
  for (const x of [-0.12, 0, 0.12]) {
    mb.add(new THREE.CylinderGeometry(0.009, 0.009, 0.35, 6), dark, local(x, 0, -0.27 - Math.sqrt(0.161 ** 2 - x ** 2)));
  }
  for (const s of [-1, 1]) {
    mb.add(new THREE.CylinderGeometry(0.03, 0.03, 1.24, 7), steel, local(s * 0.043, 0.9, -0.11));
    for (const y of [-0.25, 0.25]) mb.add(new THREE.CylinderGeometry(0.021, 0.021, 0.05, 6), steel, local(s * 0.17, y, -0.129, Math.PI / 2));
  }
  const glow = new THREE.ShaderMaterial({
    name: 'lift_fault_spill', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vRadius; void main(){ vRadius=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 vRadius;
      void main() {
        float r = dot(vRadius, vRadius);
        float spill = pow(max(0., 1. - r), 3.);
        gl_FragColor = vec4(vec3(0.16, 0.003, 0.001) * spill, 1.);
      }`,
  });
  const bands = new MergeBuilder();
  bands.add(new THREE.PlaneGeometry(1.44, 1.86), glow, local(0, 0, -0.081, 0, Math.PI));
  bands.add(new THREE.PlaneGeometry(1.32, 2.68), glow, local(0.19, -2.337, -1.42, -Math.PI / 2));
  const pool = bands.build('lift_fault').children[0] as THREE.Mesh;
  pool.castShadow = pool.receiveShadow = false;
  pool.userData.skipGtao = true;
  return pool;
}
