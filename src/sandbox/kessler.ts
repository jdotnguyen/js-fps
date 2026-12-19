/** Isolated first-person art study. Reuses the train, texture library and static batching from the game. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Rng } from '../core/rng.ts';
import { createMaterialsAsync } from '../render/materials.ts';
import { createPost } from '../render/post.ts';
import { AoMergeBuilder } from '../world/kit/merge.ts';
import { TRANSIT_PROPS } from '../world/kit/transit.ts';
import { kesslerSurfaces } from '../world/kit/kessler/fittings.ts';
import { buildPlatform } from '../world/kit/kessler/platform.ts';
import { buildMess } from '../world/kit/kessler/mess.ts';
import { messTubes, platformCages, platformSign, platformTubes } from '../world/kit/kessler/interiors.ts';
import { canWalk } from './kesslerWalk.ts';

const isMess = new URLSearchParams(location.search).has('mess');
const canvas = document.querySelector('canvas')!;
const help = document.querySelector('aside')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.info.autoReset = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09131a);
scene.fog = new THREE.FogExp2(0x15222b, 0.026);
const camera = new THREE.PerspectiveCamera(56, 1, 0.035, 48);
camera.rotation.order = 'YXZ';
const post = createPost(renderer, scene, camera, 'high');
post.setEyeAdaptation(false);
post.setOff(new Set(['fog']));
post.bloom.intensity = 1.25;
post.grade.uGrain.value = 0.014;
post.grade.uAberration.value = 0.0005;
let framesLeft = 8;
function resize() {
  framesLeft = 8;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
}
window.addEventListener('resize', resize);
resize();

const env = new RoomEnvironment();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(env).texture;
scene.environmentIntensity = 0.21;
env.dispose();
pmrem.dispose();

function lamp(x: number, y: number, z: number, color: number, power: number, radius: number) {
  const light = new THREE.PointLight(color, power, radius);
  light.position.set(x, y, z);
  scene.add(light);
}

function batch(group: THREE.Group) {
  const merge = new AoMergeBuilder();
  group.updateMatrixWorld(true);
  group.traverseVisible(child => {
    if (child instanceof THREE.InstancedMesh) {
      const matrix = new THREE.Matrix4();
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix);
        merge.add(child.geometry, child.material, matrix.premultiply(child.matrixWorld));
      }
    } else if (child instanceof THREE.Mesh) {
      // The train's billboard shaders position their quads from the object's origin.
      if (child.material instanceof THREE.ShaderMaterial) {
        const effect = child.clone(false);
        child.matrixWorld.decompose(effect.position, effect.quaternion, effect.scale);
        scene.add(effect);
      } else merge.addMesh(child);
    }
  });
  scene.add(merge.build('kessler', null));
}

// Eye X/Z, look target X/Y/Z, optional inspection field of view.
const views: readonly [number, number, number, number, number, number?][] = isMess ? [
  [-0.52, 5.25, -0.22, 1.35, -1],
  [-1.8, 3.63, -1.86, 0.79, 2.38],
  [0.05, 3.6, 2.36, 1.07, 1.41],
  [0, -3, 0, 1.39, -5.72],
  [1.56, 2.52, 2.39, 0.76, 1.5, 24],
] : [
  [-1.22, 8.9, 1.55, 0.94, -0.65],
  [-3.55, 3.5, 3.7, 1.48, 3.7],
  [-0.85, -0.5, 3.4, 1.32, -4.6],
  [0, -5.7, 0, 1.6, -10],
  [1.27, -4.58, 2.59, 1.25, -4.79, 20],
];

function setFov(fov: number) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  framesLeft = 8;
}

function view(index: number) {
  const shot = views[index];
  if (!shot) return;
  const [x, z, tx, ty, tz, fov = 56] = shot;
  setFov(fov);
  camera.position.set(x, 1.62, z);
  camera.lookAt(tx, ty, tz);
}

const keys = new Set<string>();
function move(dt: number) {
  const held = (k: string) => Number(keys.has(k));
  const x = held('KeyD') - held('KeyA');
  const z = held('KeyS') - held('KeyW');
  if (x || z || held('ArrowLeft') || held('ArrowRight')) {
    framesLeft = 8;
    if (camera.fov !== 56) setFov(56);
  }
  camera.rotation.y += (held('ArrowLeft') - held('ArrowRight')) * dt * 1.5;
  if (!x && !z) return;
  const offset = new THREE.Vector3(x, 0, z).normalize()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), camera.rotation.y).multiplyScalar(2.7 * dt);
  const p = camera.position;
  if (canWalk(isMess, p.x + offset.x, p.z)) p.x += offset.x;
  if (canWalk(isMess, p.x, p.z + offset.z)) p.z += offset.z;
}

function platform(materials: Awaited<ReturnType<typeof createMaterialsAsync>>) {
  const shell = buildPlatform(kesslerSurfaces(materials));
  const train = TRANSIT_PROPS.find(p => p.id === 'transit_train_shell')!
    .generate({ length: 12, rideHeight: 0, doorSide: 'right' }, new Rng('car-b'), materials);
  train.object.position.set(-3.73, -0.09, 3.5);
  shell.add(train.object);
  batch(shell);
  for (const z of platformTubes) lamp(0, 3.84, z, 0xd7ebff, 17, 7);
  for (const z of platformCages) lamp(3.23, 2.3, z, 0xff9b40, 3.7, 3.3);
  for (const x of [-1.67, 1.67]) lamp(x, 1.98, -9.44, 0xff922e, 3, 3.5);
  lamp(0, 3.1, -9.45, 0xffb352, 5, 4.8);
  lamp(2.72, 2.22, -4, 0xffdeb1, 4.5, 3.8);
  lamp(-3.65, 2.25, 3.5, 0xffeedb, 5, 5);
  const sign = new THREE.SpotLight(0xfff6e3, 8, 7, 1.22, 0.68);
  sign.position.set(...platformSign);
  sign.target.position.set(3.59, 1.52, 4);
  sign.castShadow = true;
  sign.shadow.mapSize.set(1024, 1024);
  sign.shadow.normalBias = 0.009;
  scene.add(sign, sign.target);
}

async function start() {
  const materials = await createMaterialsAsync(256, 4, import.meta.env.BASE_URL,
    ['steelScratched', 'rustHeavy', 'paintBone', 'paintDark', 'servicePaint', 'grating', 'concreteFloor', 'rubber']);
  if (isMess) {
    batch(buildMess(kesslerSurfaces(materials)));
    for (const side of [-1, 1]) {
      for (const z of messTubes) lamp(side * 1.8, 2.85, z, 0xe7f5ff, z === 0.45 ? 3 : 8, 5.9);
      lamp(side * 3.28, 2.1, 2, 0xff9f45, 2.6, 4);
      lamp(side * 1.15, 1.84, -6.08, 0xffa047, 4, 3);
    }
    lamp(2.28, 1.24, 1.87, 0xb9cdfa, 0.45, 1.6);
  } else platform(materials);
  view(0);
  help.querySelector('span')!.textContent = 'WASD walk · Drag to look · 1–4 views · 5 inspect ' +
    (isMess ? 'tape' : 'register') + ' · H hide · M ' + (isMess ? 'platform' : 'mess hall');
  window.addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyH') help.hidden = !help.hidden;
    if (e.code === 'KeyM') location.search = isMess ? '' : '?mess';
    if (e.code.startsWith('Digit')) view(Number(e.key) - 1);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    framesLeft = 8;
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * 0.004, -1.48, 1.48);
  };
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    move(Math.min(0.08, (now - last) / 1000));
    last = now;
    // Settle the postprocessing, then leave the GPU idle until the next input.
    if (framesLeft === 0) return;
    framesLeft--;
    renderer.info.reset();
    post.render(now / 1000);
  });
  Object.assign(window, { kessler: { camera, renderer, view } });
}

void start();
