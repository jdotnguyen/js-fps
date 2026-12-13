import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EventBus } from '../../../core/events.ts';
import { Rng } from '../../../core/rng.ts';
import { validate } from '../../../core/validate.ts';
import { bodyModelsJson } from '../../../data/bodyModelFiles.ts';
import { posesJson } from '../../../data/poseFiles.ts';
import { loadPoseFile } from '../../../data/types/poses.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../../../actors/bodyModelLibrary.ts';
import { castSpec } from '../../../actors/castLooks.ts';
import { ControlStack } from '../../../actors/control.ts';
import { GoreSystem } from '../../../actors/gore.ts';
import { loadSharedMocapLibrary } from '../../../actors/mocap.ts';
import { DEFAULT_MOTOR } from '../../../actors/motor.ts';
import { Humanoid } from '../../../actors/humanoid.ts';
import { PoseLibrary } from '../../../actors/poses.ts';
import { createDebugCheckerMaterial, createMaterialsAsync } from '../../../render/materials.ts';
import { ContactShadows } from '../../../render/contactShadows.ts';
import { deckReflection } from '../../../render/deckReflection.ts';
import { createPost } from '../../../render/post.ts';
import { ChemOperate } from '../../../app/chemOperate.ts';
import { getChemPuzzle } from '../../../game/chemPuzzle.ts';
import { chemVariantFlag } from '../../../game/chemStation.ts';
import { neil } from '../../../data/episodes/ep02/studies/synthesis/room.ts';
import { assemble } from './assemble.ts';

const views = [
  ['Island', 92.2, 77.65, 97.8, 1.28, 77.2],
  ['Entrance', 91.1, 76, 100, 1.7, 76],
  ['BS-03', 99.55, 78, 101.25, 1.32, 78],
  ['Reverse', 99.55, 78, 93, 1.35, 77.25],
  ['Spine', 87.6, 80.1, 95.5, 1.36, 77.8],
  ['Window', 91.65, 79.52, 86, 1.38, 76.85],
  ['Exit', 91.3, 76, 86, 1.7, 76],
  ['Wide', 93.1, 80.78, 97, 1.24, 77.65],
  ['Composition', 92.68, 79.72, 97.25, 1.23, 76.16],
] as const;
const canvas = document.querySelector('canvas')!;
const status = document.querySelector('output')!;
const help = document.querySelector('aside')!;
const prompt = document.querySelector<HTMLElement>('#prompt')!;
const aim = document.querySelector<HTMLElement>('#aim')!;
const preset = document.querySelector<HTMLSelectElement>('#view')!;
const batch = document.querySelector<HTMLSelectElement>('#batch')!;
const walk = document.querySelector<HTMLButtonElement>('#walk')!;
const alarm = document.querySelector<HTMLButtonElement>('#alarm')!;
const grid = document.querySelector<HTMLButtonElement>('#grid')!;
const wipe = document.querySelector('input')!;
const coords = document.querySelector('span')!;
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x151916);
scene.fog = new THREE.FogExp2(0x4b453e, 0.014);
const camera = new THREE.PerspectiveCamera(80, 1, 0.035, 60);
camera.rotation.order = 'YXZ';
const post = createPost(renderer, scene, camera, 'medium');
post.setEyeAdaptation(false);
post.setOff(new Set(['fog']));
post.bloom.intensity = 0.45;
post.grade.uGrain.value = 0.011;
post.grade.uAberration.value = 0.0003;
const eye = new THREE.Vector3();
const player = {
  control: new ControlStack(), yaw: 0, pitch: 0,
  yawCentre: 0, pitchCentre: 0, limit: Math.PI,
  lookAt(target: THREE.Vector3) {
    const dir = target.clone().sub(eye);
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  },
  clampLook(target: THREE.Vector3 | null, degrees = 0) {
    this.limit = target ? THREE.MathUtils.degToRad(degrees / 2) : Math.PI;
    this.yawCentre = this.yaw;
    this.pitchCentre = this.pitch;
  },
};

async function start() {
  const env = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env).texture;
  env.dispose();
  pmrem.dispose();
  const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'body models'));
  bodyModels.baseUrl = import.meta.env.BASE_URL;
  const look = castSpec('freight_sci_a', 'freight_sci_a');
  const [m] = await Promise.all([
    createMaterialsAsync(256, 4, import.meta.env.BASE_URL, ['steelScratched', 'steelBrushed', 'steelDark', 'cleanSlate',
      'paintBone', 'grating', 'woodPanel', 'paintDark', 'concreteFloor', 'servicePaint', 'rubber', 'cleanWall', 'officeCeiling']),
    bodyModels.loadSet([look.model!]), loadSharedMocapLibrary(),
  ]);
  if (bodyModels.state(look.model!) !== 'ready') throw new Error('Neil did not load');
  const room = assemble(scene, m);
  const actor = new Humanoid({ ...look, role: 'npc', pose: 'typing' }, {
    poses: new PoseLibrary(loadPoseFile(posesJson)), gore: new GoreSystem(new Rng('synthesis')),
    colliders: room.solids, bodyModels,
  });
  const pos = actor.group.position;
  const contact = new ContactShadows();
  scene.add(actor.group, contact.mesh);
  const sheen = m.concreteFloor.normalMap && deckReflection(12, 8, m.concreteFloor.normalMap);
  if (sheen) {
    sheen.plane.position.set(96, 0.006, 78);
    scene.add(sheen.plane);
  }

  let breached = false;
  const flags: Record<string, number | boolean> = { wing_lab_met: true, [chemVariantFlag('bs03')]: 0 };
  const chem = new ChemOperate(scene, {
    events: new EventBus(), flags: () => flags, playing: () => true, locked: () => canvas.matches(':hover'),
    player, camera, setPrompt: text => { prompt.textContent = text; },
  });
  const handle = chem.handles[0]!;
  if (handle.id !== 'bs03') throw new Error('Missing BS-03');
  function view(index: number) {
    chem.close(true);
    preset.selectedIndex = index;
    camera.fov = index === 8 ? 47 : 80;
    camera.updateProjectionMatrix();
    const [, x, z, tx, ty, tz] = views[index]!;
    eye.set(x, 1.7, z);
    player.lookAt(new THREE.Vector3(tx, ty, tz));
  }
  views.forEach(([name], i) => preset.add(new Option((i + 1) + ' · ' + name)));
  preset.onchange = () => view(preset.selectedIndex);
  view(0);
  for (let i = 0; i < 3; i++) batch.add(new Option(getChemPuzzle(handle.pool, i).variantLabel.split(' //')[0]));
  batch.add(new Option('Batch 47 · Done'));
  batch.onchange = () => {
    const done = batch.selectedIndex === 3;
    if (done) chem.close(true);
    const v = done ? handle.variant : batch.selectedIndex;
    flags[chemVariantFlag(handle.id)] = v;
    flags.wing_batch47_done = done;
    handle.set(done ? 'solved' : 'ready', v, true);
  };

  // Rehearse the three straight walks, with short holds in place of dialogue.
  const route = [[neil.greet, 1.4], [neil.machine, 1.3], [neil.bench, 1.2]] as const;
  let leg = -1, hold = 0;
  function resetActor() {
    leg = -1;
    hold = 0;
    pos.set(neil.bench[0], 0, neil.bench[1]);
    actor.setHeading(0);
    actor.setPose('typing', 0);
    walk.disabled = breached;
  }
  walk.onclick = () => {
    resetActor();
    leg = 0;
    actor.setPose('idle', 0.35);
    walk.disabled = true;
  };
  const direction = new THREE.Vector3();
  function rehearse(dt: number) {
    if (leg < 0) return;
    const [[x, z], speed] = route[leg]!;
    direction.set(x - pos.x, 0, z - pos.z);
    if (direction.length() < 0.035) {
      const face = leg === 2 ? 0 : Math.atan2(pos.x - eye.x, pos.z - eye.z);
      actor.steer(null, dt, { accel: 16 });
      const deltaYaw = face - actor.heading;
      actor.turnHeading(actor.heading + Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)) * Math.min(1, dt * 6));
      hold += dt;
      if (hold > 1.6) {
        hold = 0;
        if (++leg === route.length) resetActor();
      }
    } else {
      const velocity = actor.steer(direction, dt, { face: Math.atan2(-direction.x, -direction.z), maxSpeed: speed });
      pos.addScaledVector(velocity, Math.min(dt, direction.length() / speed));
    }
    renderer.shadowMap.needsUpdate = true;
  }
  let wasDone = false;
  function state(value: boolean) {
    if (value) {
      wasDone = !!flags.wing_batch47_done;
      flags.wing_batch47_done = true;
    } else if (breached && !wasDone) {
      flags.wing_batch47_done = false;
      batch.selectedIndex = handle.variant;
    }
    breached = value;
    chem.close(true);
    actor.group.visible = contact.mesh.visible = !value;
    alarm.setAttribute('aria-pressed', String(value));
    room.lighting(value);
    resetActor();
    if (!room.clear(eye.x, eye.z, DEFAULT_MOTOR.radius)) view(5);
    renderer.shadowMap.needsUpdate = true;
  }
  alarm.onclick = () => state(!breached);
  state(false);
  for (let i = 0; i < 30; i++) actor.update(1 / 30, eye);
  const checker = createDebugCheckerMaterial();
  grid.onclick = () => {
    scene.overrideMaterial = scene.overrideMaterial ? null : checker;
    grid.setAttribute('aria-pressed', String(!!scene.overrideMaterial));
  };
  if (new URLSearchParams(location.search).has('checker')) grid.click();
  wipe.oninput = () => { document.querySelector('img')!.style.clipPath = 'inset(0 ' + (100 - wipe.valueAsNumber) + '% 0 0)'; };

  const keys = new Set<string>();
  function inReach() {
    return handle.state === 'ready' && eye.x > 98.76 && eye.x < 100.73 && Math.abs(eye.z - 78) < 1.12 &&
      Math.cos(player.yaw + Math.PI / 2) > 0.55;
  }
  addEventListener('keydown', e => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyH') help.hidden = !help.hidden;
    if (chem.active) return;
    if (e.code === 'KeyB') alarm.click();
    if (e.code === 'KeyE' && inReach()) chem.open(handle.id);
    if (/^Digit[1-9]$/.test(e.code)) view(Number(e.code.slice(5)) - 1);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId) && !chem.operating) return;
    const { limit, yawCentre, pitchCentre } = player;
    const yaw = player.yaw - e.movementX * 0.0024;
    player.yaw = chem.active ? THREE.MathUtils.clamp(yaw, yawCentre - limit, yawCentre + limit) : yaw;
    player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0024,
      Math.max(-1.54, pitchCentre - limit), Math.min(1.54, pitchCentre + limit));
  };
  const delta = new THREE.Vector3();
  function move(dt: number) {
    const axis = (a: string, b: string) => Number(keys.has('Key' + a)) - Number(keys.has('Key' + b));
    delta.set(axis('D', 'A'), 0, axis('S', 'W')).normalize().multiplyScalar(2.3 * dt).applyAxisAngle(THREE.Object3D.DEFAULT_UP, player.yaw);
    const clear = (x: number, z: number) => room.clear(x, z, DEFAULT_MOTOR.radius) &&
      (breached || Math.hypot(x - pos.x, z - pos.z) > 0.54);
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
    if (!chem.active) move(dt);
    camera.position.copy(eye);
    camera.rotation.set(player.pitch, player.yaw, 0);
    for (const tick of room.ticks) tick(now / 1000, dt);
    chem.update(dt);
    if (!chem.active) prompt.textContent = inReach() ? '[E] Operate the bio-synthesizer' : '';
    prompt.hidden = help.hidden;
    aim.hidden = help.hidden || !chem.operating;
    batch.disabled = breached || handle.synth.isBusy() || (chem.active && !chem.operating);
    if (flags.wing_batch47_done && batch.selectedIndex !== 3) batch.selectedIndex = 3;
    if (!breached) {
      rehearse(dt);
      actor.lookTarget = eye;
      actor.update(dt, camera.position);
      contact.update([actor], { camera: camera.position });
    }
    if (!scene.overrideMaterial) sheen?.update(renderer, scene, camera);
    post.render(now / 1000);
    coords.textContent = camera.position.toArray().map(v => v.toFixed(2)).join(' / ') + ' m';
    status.hidden = true;
  });
  help.hidden = false;
  Object.assign(window, { study: { camera, eye, player, handle, chem, renderer, room, pos } });
}
void start().catch(error => {
  status.textContent = String(error);
  console.error(error);
});