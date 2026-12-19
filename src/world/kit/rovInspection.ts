import * as THREE from 'three';
import type { Humanoid } from '../../actors/humanoid.ts';
import type { Rng } from '../../core/rng.ts';
import type { PieceBuilder } from './types.ts';

const FACE = 0.71;

/** A continuous folded sheet. Each cross-section runs from paint over two torn lips and down into the cut. */
function tornSheet(rng: Rng): THREE.BufferGeometry {
  const paint = new THREE.Color(0xf7aa1e);
  const primer = new THREE.Color(0x994e0b);
  const alloy = new THREE.Color(0xd6d5ca);
  const edge = new THREE.Color(0x6a6055);
  const recess = new THREE.Color(0x100f0d);
  const positions: number[] = [];
  const colours: number[] = [];
  let prev: THREE.Vector3[] = [];
  for (let i = 0; i <= 64; i++) {
    const z = 1.7 * (i / 64 - 0.5);
    const row: THREE.Vector3[] = [];
    const point = (x: number, y: number, colour: THREE.Color) => {
      const j = row.length;
      row.push(new THREE.Vector3(x, y, z));
      if (i === 0 || !j) return;
      // Split the faces along the creases so chipped metal catches a hard highlight.
      for (const v of [prev[j - 1]!, prev[j]!, row[j]!, row[j]!, row[j - 1]!, prev[j - 1]!]) {
        positions.push(v.x, v.y, v.z);
        colours.push(colour.r, colour.g, colour.b);
      }
    };
    point(FACE, -0.736, paint);
    for (const cut of [-1, 0, 1]) {
      const y = -0.377 + cut * 0.147 - z * 0.197 + rng.range(-0.006, 0.006);
      const taper = THREE.MathUtils.clamp((0.78 - Math.abs(z + cut * 0.045)) / 0.21, 0, 1);
      const w = rng.range(0.039, 0.058) * taper;
      point(FACE, y - 1.1 * w, paint);
      point(FACE + 0.12 * w, y - 0.91 * w, primer);
      point(FACE + rng.range(0.07, 0.3) * w, y - 0.6 * w, alloy);
      point(FACE - 0.53 * w, y - 0.29 * w, edge);
      point(FACE - 0.53 * w, y + 0.24 * w, recess);
      point(FACE + rng.range(0.08, 0.28) * w, y + 0.59 * w, recess);
      point(FACE, y + 0.88 * w, alloy);
      point(FACE, y + 1.06 * w, primer);
    }
    point(FACE, -0.012, paint);
    prev = row;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Only the sheet receives the penlight. Project onto the same folds, leaving the bottoms of the cuts dark. */
function pool(aim: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { aim: { value: aim } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexColors: true,
    vertexShader: `
      varying vec3 local;
      varying float gain;
      void main() {
        local = position;
        gain = smoothstep(0.005, 0.24, color.r) * (0.36 + 0.64 * color.b);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 aim;
      varying vec3 local;
      varying float gain;
      void main() {
        vec3 delta = local - aim;
        float r2 = dot(delta, delta);
        float strength = (exp(-85. * r2) + 0.21 * exp(-19. * r2)) * gain;
        gl_FragColor = vec4(1., 0.92, 0.76, strength);
      }`,
  });
}

type Technician = Pick<Humanoid, 'alive' | 'handTargets' | 'jointWorld'>;

export function rovInspection(pb: PieceBuilder, rng: Rng, top: number): void {
  const root = pb.dynamic(new THREE.Group());
  root.name = 'rov-inspection';
  root.position.y = top;
  const geo = tornSheet(rng);
  const panel = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.24 }));
  const aim = new THREE.Vector3();
  const spot = new THREE.Mesh(geo, pool(aim));
  const torch = new THREE.Group();
  torch.name = 'inspection-penlight';
  root.add(panel, spot, torch);
  const barrel = new THREE.MeshStandardMaterial({ color: 0x252d33, roughness: 0.32, metalness: 0.65 });
  const bezel = new THREE.MeshStandardMaterial({ color: 0xd9a343, metalness: 0.4 });
  const lens = new THREE.MeshBasicMaterial({ color: 0xfffbe3 });
  const tube = (radius: number, length: number, z: number, mat: THREE.Material) => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12).rotateX(Math.PI / 2), mat);
    part.position.z = z;
    torch.add(part);
  };
  tube(0.017, 0.172, 0.018, barrel);
  tube(0.024, 0.047, 0.111, bezel);
  tube(0.02, 0.006, 0.136, lens);
  const wrist = new THREE.Vector3();
  const target = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  let previous: Technician | undefined;
  const release = () => {
    if (previous?.handTargets.R === wrist) previous.handTargets.R = null;
    previous = undefined;
    torch.visible = spot.visible = false;
  };
  release();
  pb.on('level:reset', release);
  pb.tick((t) => {
    const technician = root.userData['technician'] as (() => Technician | undefined) | undefined;
    const body = technician?.();
    if (previous !== body || !body?.alive) release();
    if (!body?.alive) return;
    previous = body;
    const z = 0.49 * Math.sin(t * 1.1);
    aim.set(FACE, -0.377 - 0.197 * z + 0.147 * Math.sin(t * 0.51), z);
    // Reach only as far as a crouched arm allows. The torch stays with the solved hand, even mid-conversation.
    root.localToWorld(wrist.set(1.17, -0.32 + aim.y * 0.2, -0.54 + z * 0.15));
    body.handTargets.R = wrist;
    root.worldToLocal(body.jointWorld('hand_R', torch.position));
    root.worldToLocal(body.jointWorld('foreArm_R', elbow));
    torch.position.lerp(elbow, -0.24);
    torch.lookAt(root.localToWorld(target.copy(aim)));
    torch.visible = spot.visible = true;
  });
}
