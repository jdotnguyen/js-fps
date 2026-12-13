import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Rng } from '../../../core/rng.ts';
import { validate } from '../../../core/validate.ts';
import { bodyModelsJson } from '../../../data/bodyModelFiles.ts';
import { posesJson } from '../../../data/poseFiles.ts';
import { loadPoseFile } from '../../../data/types/poses.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../../../actors/bodyModelLibrary.ts';
import { castSpec } from '../../../actors/castLooks.ts';
import { GoreSystem } from '../../../actors/gore.ts';
import { loadSharedMocapLibrary } from '../../../actors/mocap.ts';
import { DEFAULT_MOTOR } from '../../../actors/motor.ts';
import { Humanoid } from '../../../actors/humanoid.ts';
import { PoseLibrary } from '../../../actors/poses.ts';
import { createDebugCheckerMaterial, createMaterialsAsync } from '../../../render/materials.ts';
import { ContactShadows } from '../../../render/contactShadows.ts';
import { createPost } from '../../../render/post.ts';
import { assemble, heins, type Phase } from './assemble.ts';

const views = [
  ['Freight approach', 72, 60, 0, 0],
  ['Switchgear', 72, 57.8, 0, -0.075],
  ['Left turn', 72, 54.9, 0.34, -0.11],
  ['Threshold', 71.6, 53.6, 0.59, -0.11],
  ['Heins', 71.2, 52, Math.PI / 2, -0.085],
  ['Reverse', 72, 51.55, Math.PI, -0.07],
  ['Decontamination', 71.35, 52.85, -0.19, -0.1],
  ['Freight lock', 72, 59.8, Math.PI, 0],
  ['From Comms', 68.9, 52, -Math.PI / 2, -0.045],
] as const;

const canvas = document.querySelector('canvas')!;
const status = document.querySelector('output')!;
const toolbar = document.querySelector('aside')!;
const preset = document.querySelector<HTMLSelectElement>('#view')!;
const state = document.querySelector<HTMLSelectElement>('#phase')!;
const grid = document.querySelector<HTMLButtonElement>('#grid')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const wipe = document.querySelector('input')!;
const coords = document.querySelector('span')!;
const query = new URLSearchParams(location.search);

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1216);
  scene.fog = new THREE.FogExp2(0x0a1216, 0.01);
  const camera = new THREE.PerspectiveCamera(80, 1, 0.035, 52);
  camera.rotation.order = 'YXZ';
  const post = createPost(renderer, scene, camera, 'high');
  post.setEyeAdaptation(false);
  post.bloom.intensity = 0.43;
  post.grade.uGrain.value = 0.014;
  post.grade.uAberration.value = 0.00035;
  post.setOff(new Set(['fog']));
  const env = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env).texture;
  env.dispose();
  pmrem.dispose();
  const library = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'body models'));
  library.baseUrl = import.meta.env.BASE_URL;
  const look = castSpec('heins', 'heins');
  const [materials] = await Promise.all([
    createMaterialsAsync(256, 4, import.meta.env.BASE_URL, ['steelScratched', 'steelBrushed', 'steelDark', 'cleanSlate',
      'paintBone', 'grating', 'woodPanel', 'paintDark', 'concretePainted', 'servicePaint', 'rubber', 'cleanWall', 'boltPanel']),
    library.loadSet([look.model!]), loadSharedMocapLibrary(),
  ]);
  if (library.state(look.model!) !== 'ready') throw new Error('Heins did not load');
  const room = assemble(scene, materials);
  const actor = new Humanoid({ ...look, role: 'npc', pose: 'idle' }, {
    poses: new PoseLibrary(loadPoseFile(posesJson)), gore: new GoreSystem(new Rng('W7')),
    colliders: room.solids, bodyModels: library,
  });
  actor.group.position.set(...heins.pos);
  actor.setHeading(THREE.MathUtils.degToRad(heins.yaw ?? 0));
  const contact = new ContactShadows();
  scene.add(actor.group, contact.mesh);
  let phase = state.value as Phase;
  let reset = true;
  let time = 0;
  let paused = false;
  const eye = camera.position;
  const keys = new Set<string>();
  function view(index: number) {
    const [, x, z, yaw, pitch] = views[index]!;
    preset.selectedIndex = index;
    eye.set(x, 1.7, z);
    camera.rotation.set(pitch, yaw, 0);
    reset = true;
  }
  views.forEach(([name], i) => preset.add(new Option((i + 1) + ' · ' + name)));
  preset.onchange = () => view(preset.selectedIndex);
  view(0);
  state.onchange = () => {
    phase = state.value as Phase;
    if (eye.z < 50.7 && phase === 'service') view(6);
    reset = true;
  };
  const checker = createDebugCheckerMaterial();
  grid.onclick = () => {
    scene.overrideMaterial = scene.overrideMaterial ? null : checker;
    grid.ariaPressed = String(!!scene.overrideMaterial);
  };
  if (query.has('checker')) grid.click();
  pause.onclick = () => {
    paused = !paused;
    if (paused) time = 0;
    pause.ariaPressed = String(paused);
    pause.textContent = paused ? 'Resume sweep' : 'Hold sweep';
  };
  wipe.oninput = () => {
    document.querySelector('img')!.style.clipPath = 'inset(0 ' + (100 - Number(wipe.value)) + '% 0 0)';
  };
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
    if (/^Digit[1-9]$/.test(e.code)) view(Number(e.code.slice(5)) - 1);
    if (e.code === 'KeyH') toolbar.hidden = !toolbar.hidden;
    if (e.code === 'KeyG') grid.click();
    if (e.code === 'Space') { e.preventDefault(); pause.click(); }
    if (e.code === 'KeyB') {
      state.value = phase === 'normal' ? 'service' : 'normal';
      state.dispatchEvent(new Event('change'));
    }
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    camera.rotation.y -= e.movementX * 0.0024;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * 0.0024, -1.54, 1.54);
  };
  const delta = new THREE.Vector3();
  function move(dt: number) {
    const axis = (a: string, b: string) => Number(keys.has('Key' + a)) - Number(keys.has('Key' + b));
    delta.set(axis('D', 'A'), 0, axis('S', 'W')).normalize().multiplyScalar(2.3 * dt)
      .applyAxisAngle(THREE.Object3D.DEFAULT_UP, camera.rotation.y);
    const here = actor.group.position;
    const clear = (x: number, z: number) => room.clear(x, z, DEFAULT_MOTOR.radius) &&
      (!actor.group.visible || Math.hypot(x - here.x, z - here.z) > 0.59);
    if (clear(eye.x + delta.x, eye.z)) eye.x += delta.x;
    if (clear(eye.x, eye.z + delta.z)) eye.z += delta.z;
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    post.setSize(innerWidth, innerHeight, 1);
  }
  resize();
  addEventListener('resize', resize);
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) time += dt;
    actor.group.visible = contact.mesh.visible = phase === 'service';
    if (actor.group.visible) {
      actor.update(dt, eye);
      contact.update([actor], { camera: eye });
    }
    room.update(phase, eye, time, dt, reset);
    reset = false;
    move(dt);
    if (query.has('nopost')) renderer.render(scene, camera);
    else post.render(now / 1000);
    coords.textContent = eye.toArray().map(v => v.toFixed(2)).join(' / ') + ' m';
    status.hidden = true;
  });
  toolbar.hidden = false;
  Object.assign(window, { study: { camera, renderer, room, view } });
}
void start().catch(error => {
  status.textContent = String(error);
  console.error(error);
});
