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
import { Humanoid } from '../../../actors/humanoid.ts';
import { PoseLibrary } from '../../../actors/poses.ts';
import { createDebugCheckerMaterial, createMaterialsAsync, type Materials } from '../../../render/materials.ts';
import { ContactShadows } from '../../../render/contactShadows.ts';
import { variedSurface } from '../../../render/surfaceVariation.ts';
import { deckReflection } from '../../../render/deckReflection.ts';
import { createPost } from '../../../render/post.ts';
import { CollisionWorld } from '../../../world/collision.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { at } from '../../../world/kit/geom.ts';
import { buildDoor } from '../../../world/kit/doors.ts';
import { colliderAo } from '../../../world/kit/colliderAo.ts';
import { AoMergeBuilder } from '../../../world/kit/merge.ts';
import { transformBox, type BoxSpec, type PieceOutput } from '../../../world/kit/types.ts';
import { Interactions } from '../../../actors/interaction.ts';
import { DEFAULT_MOTOR } from '../../../actors/motor.ts';
import { approach, files, offices, officeState, slider, threshold } from '../../../data/episodes/ep02/telemetryStudy.ts';
import documents from '../../../data/episodes/ep02/documents.json';
import type { StudyRoom } from '../../../data/episodes/ep02/researchStudy.ts';

// The common study has the slider on the opposite side of the pane. Use office
// coordinates throughout here so that adding (90,0,70) gives campaign metres.
const canvas = document.querySelector('canvas')!;
const help = document.querySelector('aside')!;
const status = document.querySelector('output')!;
const painting = document.querySelector('img')!;
const preset = document.querySelector('select')!;
const wipe = document.querySelector('input')!;
const sheet = document.querySelector('dialog')!;
wipe.oninput = () => { painting.style.clipPath = 'inset(0 ' + (100 - wipe.valueAsNumber) + '% 0 0)'; };
const targets = new Interactions();
const keys = new Set<string>();
const hall = new THREE.Group(), lab = new THREE.Group(), shift = new THREE.Group(), aftermath = new THREE.Group();
const archive = new THREE.Group(), locked = new THREE.Group(), open = new THREE.Group();
let breached = false, jay = false, motion = false, elapsed = 0;
const castUpdates: ((dt: number) => void)[] = [];
const finishes = new Map<THREE.Material, THREE.Material>();
const blocks: { group: THREE.Group; box: BoxSpec }[] = [];
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171c1d);
scene.fog = new THREE.FogExp2(0x857360, 0.021);
const camera = new THREE.PerspectiveCamera(50, 1, 0.035, 60);
camera.rotation.order = 'YXZ';
const post = createPost(renderer, scene, camera, 'high');
renderer.toneMappingExposure = 0.95;
post.setEyeAdaptation(false);
post.setOff(new Set(['fog']));
post.bloom.intensity = 0.54;
post.grade.uGrain.value = 0.011;
post.grade.uAberration.value = 0.0003;
const env = new RoomEnvironment();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(env).texture;
env.dispose();
pmrem.dispose();

const registry = new KitRegistry({ glb: {} });
const colliders = new CollisionWorld();
const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'body models'));
bodyModels.baseUrl = import.meta.env.BASE_URL;
const context = {
  poses: new PoseLibrary(loadPoseFile(posesJson)), gore: new GoreSystem(new Rng('study')), colliders, bodyModels,
};

scene.add(hall, lab, shift, aftermath, locked, open, archive);
const hemi = new THREE.HemisphereLight(0xfff1de, 0x88735f, 0.32);
scene.add(hemi);

function lamp(group: THREE.Group, pos: THREE.Vector3, power: number, reach: number, color = 0xffce95) {
  const light = new THREE.PointLight(color, power, reach);
  light.position.copy(pos);
  group.add(light);
}

function assemble(group: THREE.Group, pieces: StudyRoom['pieces'], m: Materials, people: StudyRoom['people'] = []) {
  const merge = new AoMergeBuilder();
  function place(part: PieceOutput, matrix: THREE.Matrix4) {
    part.object.applyMatrix4(matrix);
    part.object.traverseVisible(node => {
      if (!(node instanceof THREE.Mesh)) return;
      // The station and jamb status panels use their own emissive canvases.
      // Keep their UVs when baking this still state into a merged preview.
      if (node.material instanceof THREE.MeshStandardMaterial && node.material.emissiveMap && !node.material.userData.keepUvs) {
        node.material = node.material.clone();
        node.material.userData.keepUvs = true;
      }
      merge.addMesh(node);
    });
    for (const box of part.colliders) blocks.push({ group, box: transformBox(box, matrix) });
    for (const item of part.interactions ?? []) {
      targets.add({
        id: item.id, box: transformBox(item.box, matrix), enabled: () => group.visible,
        prompt: typeof item.prompt === 'string' ? item.prompt : item.prompt(),
        use: () => item.use((event, data) => {
          if (event !== 'document:open') return;
          const doc = documents[(data as { id: keyof typeof documents }).id];
          sheet.textContent = [doc.title, '', ...doc.lines, '', 'E · Close'].join('\n');
          keys.clear();
          sheet.showModal();
        }),
      });
    }
  }
  const officeMats = { ...m, hazardClean: m.steelBrushed };
  for (const { kit, pos, rot, params } of pieces) {
    const part = registry.create(kit, params ?? {}, new Rng(kit + pos.join('/')), kit === 'hardware_rack' ? officeMats : m);
    if (group === aftermath && kit === 'ceiling_vent') {
      part.listeners?.find(l => l.event === 'ventGrate:set')?.fn({ id: 'w4_vent', state: 'open', instant: true });
      const grille = part.object.getObjectByName('vent-grate');
      if (grille) grille.rotation.z = -0.81;
    }

    const matrix = at(...pos, 0, THREE.MathUtils.degToRad(rot ?? 0));
    if (kit === 'console_bank') part.tick?.(1, 0);
    place(part, matrix);
    for (const slot of part.lightSlots) {
      const point = new THREE.Vector3(...slot.pos).applyMatrix4(matrix);
      if (slot.kind === 'wall') {
        const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 4, 10),
          new THREE.MeshStandardMaterial({ emissive: 0xffb364, emissiveIntensity: 6 }));
        bulb.position.copy(point);
        group.add(bulb);
        lamp(group, point.add(new THREE.Vector3(0, 0, -1).transformDirection(matrix).multiplyScalar(0.16)), 1.6, 3.6, 0xffa658);
      } else if (slot.kind === 'pendant') lamp(group, point, 0.92, 3.3, 0xffb569);
      else lamp(group, point, group === hall ? 3.4 : 5.7, 5.3, group === hall ? 0xffe1c4 : 0xffd6ab);
    }
  }
  if (group === locked || group === open) {
    const door = buildDoor('glass_slide', 3.6, () => group === locked ? 'locked' : 'open', new Rng('entry'), m, { front: 'dock', back: 'dock' });
    door.setOpen(group === locked ? 0 : 1);
    door.tick(0);
    door.frame.object.add(door.leaves);
    if (group === locked) door.frame.colliders.push(door.closedBox);
    place(door.frame, at(-2, 0, slider.at[2], 0, -Math.PI / 2));
  }
  const local = new CollisionWorld();
  for (const item of blocks) if (item.group === group) local.add(item.box, 'study');
  const shadow = colliderAo(local);
  group.add(merge.build(group === hall ? 'spine' : 'office', (p, n) => 0.24 + 0.76 * shadow(p, n)));
  group.traverse(child => {
    if (!(child instanceof THREE.Mesh) || child.material.transparent) return;
    child.castShadow = child.receiveShadow = true;
    const mat = child.material;
    if (mat instanceof THREE.MeshStandardMaterial && mat.map?.wrapS === THREE.RepeatWrapping && mat.normalMap) {
      if (!finishes.has(mat)) finishes.set(mat, variedSurface(mat));
      child.material = finishes.get(mat)!;
    }
  });
  const bodies: Humanoid[] = [];
  for (const { look, pose, gesture, start, pos, rot } of people) {
    const human = new Humanoid({ ...castSpec(look, pose), role: 'npc', pose }, context);
    human.group.position.set(...pos);
    if (group === aftermath) human.playDead(pose);
    human.setHeading(THREE.MathUtils.degToRad(rot));
    group.add(human.group);
    bodies.push(human);
    // Settle the poses once so the same frame can be compared under different lighting.
    for (let i = 0; i < 30; i++) human.update(1 / 30, camera.position);
    if (group === aftermath) continue;
    castUpdates.push(dt => {
      if (!group.visible) return;
      const target = (elapsed + 10 - start) % 10 < 2.25 ? gesture : pose;
      if (!human.poseIs(target)) human.setPose(target, 0.68);
      human.update(dt, camera.position);
    });
    const { x, z } = human.group.position;
    blocks.push({ group, box: { min: [x - 0.22, 0, z - 0.22], max: [x + 0.22, 1.6, z + 0.22] } });
  }
  if (bodies.length) {
    const contact = new ContactShadows();
    contact.update(bodies, { camera: camera.position });
    group.add(contact.mesh);
    castUpdates.push(() => {
      if (group.visible) contact.update(bodies, { camera: camera.position });
    });
  }
}


const views = [
  [0.64, 0.46, -1.5, -0.055, 56],
  [-0.84, 1.12, -1.386, -0.07, 53],
  [2, -2, -Math.PI / 2, 0, 80],
  [6.74, -1.7, 1.86, -0.12, 74],
  [2.12, -1.52, Math.PI, -1.04, 66],
  [6.83, 2.25, -3.036, -0.143, 68],
  [-2.07, 4.51, -0.73, -0.047, 72],
] as const;
let frames = 5;
function refresh() { frames = 5; }
function view(index: number) {
  const [x, z, yaw, pitch, fov] = views[index]!;
  preset.selectedIndex = index;
  camera.position.set(x, 1.7, z);
  camera.rotation.set(pitch, yaw, 0);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  refresh();
}
function clear(x: number, z: number) {
  const r = DEFAULT_MOTOR.radius;
  return !blocks.some(({ group, box: { min, max } }) => group.visible && max[1] > 0.14 && min[1] < 1.8 &&
    x > min[0] - r && x < max[0] + r && z > min[2] - r && z < max[2] + r);
}
function state() {
  shift.visible = !breached;
  aftermath.visible = breached;
  archive.visible = jay;
  locked.visible = breached && !jay;
  open.visible = !locked.visible;
  scene.environmentIntensity = breached ? 0.11 : 0.226;
  hemi.intensity = breached ? 0.168 : 0.32;
  painting.src = '/assets/episodes/ep02/concept-art/office-' + (breached ? 'breach' : 'shift') + '.png';
  document.querySelector('#breach')!.setAttribute('aria-pressed', String(breached));
  document.querySelector('#jay')!.setAttribute('aria-pressed', String(jay));
  if (!clear(camera.position.x, camera.position.z)) view(preset.selectedIndex);
  renderer.shadowMap.needsUpdate = true;
  refresh();
}
function controls() {
  const checker = createDebugCheckerMaterial();
  const toggle = (id: string, fn: () => void) => {
    const button = document.querySelector<HTMLButtonElement>('#' + id)!;
    button.onclick = () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      fn();
      refresh();
    };
  };
  toggle('grid', () => { scene.overrideMaterial = scene.overrideMaterial ? null : checker; });
  toggle('motion', () => { motion = !motion; });
  toggle('breach', () => { breached = !breached; jay = false; state(); });
  toggle('jay', () => { jay = !jay; breached = true; state(); });
  preset.onchange = () => view(preset.selectedIndex);
  window.addEventListener('keydown', event => {
    if (event.repeat) return;
    if (sheet.open) {
      if (event.code === 'KeyE') sheet.close();
      return;
    }
    keys.add(event.code);
    if (event.code === 'KeyH') {
      help.hidden = !help.hidden;
      refresh();
    }
    if (event.code === 'KeyB') document.querySelector<HTMLButtonElement>('#breach')!.click();
    if (event.code === 'KeyJ') document.querySelector<HTMLButtonElement>('#jay')!.click();
    if (event.code === 'KeyE') targets.pick(camera.position, camera.getWorldDirection(forward))?.item.use();
    if (/^Digit[1-7]$/.test(event.code)) view(Number(event.code.slice(5)) - 1);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.onpointerdown = event => canvas.setPointerCapture(event.pointerId);
  canvas.onpointermove = event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    camera.rotation.y -= event.movementX * 0.003;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - event.movementY * 0.003, -1.54, 1.54);
    refresh();
  };
}
function move(dt: number) {
  const axis = (a: string, b: string) => Number(keys.has('Key' + a)) - Number(keys.has('Key' + b));
  const delta = new THREE.Vector3(axis('D', 'A'), 0, axis('S', 'W'));
  if (!delta.lengthSq()) return;
  delta.normalize().multiplyScalar(dt * 2).applyAxisAngle(THREE.Object3D.DEFAULT_UP, camera.rotation.y);
  const pos = camera.position;
  if (clear(pos.x + delta.x, pos.z)) pos.x += delta.x;
  if (clear(pos.x, pos.z + delta.z)) pos.z += delta.z;
  refresh();
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
  refresh();
}
const forward = new THREE.Vector3();
async function start() {
  const before = officeState(false), after = officeState(true);
  const ids = before.people.map(p => castSpec(p.look, p.pose).model!);
  const [m] = await Promise.all([
    createMaterialsAsync(256, 4, import.meta.env.BASE_URL, ['steelScratched', 'steelBrushed', 'steelDark', 'cleanSlate', 'paintBone',
      'grating', 'woodPanel', 'paintDark', 'concreteFloor', 'servicePaint', 'rubber', 'cleanWall', 'vinylPanel', 'officeCeiling']),
    bodyModels.loadSet(ids), loadSharedMocapLibrary(),
  ]);
  for (const id of ids) if (bodyModels.state(id) !== 'ready') throw new Error('Missing body ' + id);
  m.glass.opacity = 0.032;
  m.glass.envMapIntensity = 0.54;
  m.glass.clearcoat = 0.12;
  m.glass.roughness = 0.34;
  view(0);
  resize();
  assemble(hall, approach, m);
  assemble(lab, offices.pieces, m);
  assemble(shift, before.pieces, m, before.people);
  assemble(aftermath, [...after.pieces, ...threshold], m, after.people);
  assemble(archive, files, m);
  assemble(open, [], m);
  assemble(locked, [], m);
  const sheen = m.concreteFloor.normalMap && deckReflection(8, 8, m.concreteFloor.normalMap);
  if (sheen) {
    sheen.plane.position.set(4, 0.006, 0);
    lab.add(sheen.plane);
  }
  lamp(lab, new THREE.Vector3(4.82, 2.45, -2.76), 4.8, 4.3, 0xffb270);
  lamp(lab, new THREE.Vector3(6.24, 2.51, 1.91), 3.4, 4.9);
  lamp(shift, new THREE.Vector3(2.29, 1.76, 0.14), 3.4, 5);
  lamp(lab, new THREE.Vector3(3.17, 2.73, 2.08), 1.55, 3.2, 0xffbf73);
  lamp(aftermath, new THREE.Vector3(4.37, 1.83, 2.54), 3.2, 3.6, 0xffaf62);
  for (const side of [-1, 1]) {
    const spot = new THREE.SpotLight(0xffcf9c, 9.5, 6, 1.18, 0.76);
    spot.position.set(4.08, 2.98, side * 1.49);
    spot.target.position.set(5, 0, side * 1.69);
    spot.castShadow = true;
    spot.shadow.normalBias = 0.009;
    spot.shadow.mapSize.set(1024, 1024);
    lab.add(spot, spot.target);
  }
  state();
  controls();
  if (new URLSearchParams(location.search).has('checker')) document.querySelector<HTMLButtonElement>('#grid')!.click();
  status.hidden = true;
  help.hidden = false;
  let previous = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    move(dt);
    if (motion) {
      elapsed += dt;
      for (const update of castUpdates) update(dt);
      renderer.shadowMap.needsUpdate = true;
      frames = 1;
    }
    if (frames === 0) return;
    if (!scene.overrideMaterial) sheen?.update(renderer, scene, camera);
    const target = targets.pick(camera.position, camera.getWorldDirection(forward));
    status.hidden = !target || help.hidden;
    status.textContent = target ? 'E · ' + target.item.prompt : '';
    post.render(now / 1000);
    frames--;
  });
}
void start().catch(error => {
  status.hidden = false;
  status.textContent = String(error);
  console.error(error);
});
