import * as THREE from 'three';
import { at, type MergeBuilder } from './geom.ts';
import { lathe } from './shapes.ts';

function glaze(color: number, roughness = 0.24) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness });
  mat.userData.flat = true;
  return mat;
}

const ivory = glaze(0xffefcf);
const petrol = glaze(0x236568);
const biscuit = glaze(0xb9936b, 0.74);
const roast = glaze(0x391a0d, 0.31);
const crema = glaze(0xb66c36, 0.36);
const cork = glaze(0x91623d, 0.88);

/** A cork-lined tray with an enamel lip. Returns the support height for the mug. */
export function coaster(parts: Pick<MergeBuilder, 'add'>) {
  parts.add(lathe([[0, 0], [0.056, 0], [0.059, 0.003], [0.059, 0.007],
    [0.057, 0.008], [0.054, 0.004], [0, 0.004]], 28), petrol);
  parts.add(new THREE.CylinderGeometry(0.054, 0.054, 0.002, 28), cork, at(0, 0.005, 0));
  return 0.006;
}

/** Station crockery. Origin on the supporting surface, handle on local +X. */
export function mugAt(parts: Pick<MergeBuilder, 'add'>, mat: THREE.Material, x: number, y: number, z: number,
  ry: number, coffee = false, stripe?: THREE.Material) {
  const frame = at(x, y, z, 0, ry);
  const add = (g: THREE.BufferGeometry, finish: THREE.Material) => parts.add(g, finish, frame);
  const band = stripe ?? (mat instanceof THREE.MeshStandardMaterial && mat.color.r > 0.6 ? petrol : ivory);
  // Unglazed foot, rounded heel, rolled lip and a separate cream glaze on the inside.
  add(lathe([[0, 0.003], [0.028, 0.003], [0.029, 0], [0.033, 0], [0.034, 0.005]], 20), biscuit);
  add(lathe([[0.032, 0.003], [0.036, 0.005], [0.039, 0.009], [0.04, 0.017],
    [0.042, 0.082], [0.043, 0.09], [0.043, 0.093]], 26), mat);
  add(lathe([[0.043, 0.092], [0.0425, 0.094], [0.041, 0.095], [0.039, 0.0945],
    [0.038, 0.092], [0.035, 0.017], [0.032, 0.011], [0, 0.011]], 26), ivory);
  add(lathe([[0.04195, 0.067], [0.04215, 0.073]], 26), band);
  add(lathe([[0.0423, 0.077], [0.0424, 0.079]], 26), band);
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.037, 0.074, 0), new THREE.Vector3(0.059, 0.075, 0),
    new THREE.Vector3(0.069, 0.065, 0), new THREE.Vector3(0.067, 0.045, 0),
    new THREE.Vector3(0.055, 0.03, 0), new THREE.Vector3(0.036, 0.023, 0),
  ]);
  add(new THREE.TubeGeometry(path, 18, 0.0067, 8).scale(1, 1, 1.2), mat);
  if (!coffee) return;
  add(lathe([[0.038, 0.0765], [0.0365, 0.075], [0, 0.075]], 26), roast);
  // A broken tide line and a few bubbles along one side of the meniscus.
  add(new THREE.TorusGeometry(0.0365, 0.00085, 4, 28, 4.9).rotateX(-Math.PI / 2).translate(0, 0.0756, 0), crema);
  for (let i = 0; i < 12; i++) {
    const a = i * 0.14 - 2.6, r = 0.034 - 0.003 * Math.sin(i * 7) ** 2;
    add(new THREE.CircleGeometry(0.0006 + (i % 3) * 0.00055, 7).rotateX(-Math.PI / 2)
      .translate(r * Math.cos(a), 0.07525, r * Math.sin(a)), crema);
  }
}
