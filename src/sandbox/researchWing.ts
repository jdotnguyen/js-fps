import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Rng } from '../core/rng.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { castSpec } from '../actors/castLooks.ts';
import { GoreSystem } from '../actors/gore.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { Humanoid } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { createDebugCheckerMaterial, createMaterialsAsync, type Materials } from '../render/materials.ts';
import { ContactShadows } from '../render/contactShadows.ts';
import { variedSurface } from '../render/surfaceVariation.ts';
import { deckReflection } from '../render/deckReflection.ts';
import { createPost } from '../render/post.ts';
import { CollisionWorld } from '../world/collision.ts';
import { KitRegistry } from '../world/registry.ts';
import { at } from '../world/kit/geom.ts';
import { buildDoor } from '../world/kit/doors.ts';
import { colliderAo } from '../world/kit/colliderAo.ts';
import { AoMergeBuilder } from '../world/kit/merge.ts';
import { transformBox, type BoxSpec, type Vec3 } from '../world/kit/types.ts';
import { office, spine, officeOrigin, frontage, type StudyRoom } from '../data/episodes/ep02/researchStudy.ts';

import { telemetry, telemetryOrigin, officeState } from '../data/episodes/ep02/telemetryStudy.ts';

const shiftArt = '/assets/episodes/ep02/concept-art/office-shift.png';
const breachArt = '/assets/episodes/ep02/concept-art/office-breach.png';

const expanded = new URLSearchParams(location.search).has('offices');
let breached = false;
const study = document.querySelector<HTMLButtonElement>('#study')!;
study.textContent = expanded ? 'Spine' : 'Offices';
study.onclick = () => { location.href = location.pathname + (expanded ? '' : '?offices'); };
const canvas = document.querySelector('canvas')!;
const help = document.querySelector('aside')!;
const status = document.querySelector('output')!;
const painting = document.querySelector('img')!;
const rooms = document.querySelector<HTMLSelectElement>('#rooms')!;
const position = document.querySelector<HTMLElement>('#position')!;
const preset = document.querySelector<HTMLSelectElement>('#view')!;
const exposure = document.querySelector<HTMLInputElement>('#exposure')!;
const wipe = document.querySelector<HTMLInputElement>('#wipe')!;
const reference = Object.values(import.meta.glob('../../openspec/changes/**/research-spine.png',
  { eager: true, query: '?url', import: 'default' }))[0];
if (expanded) {
  painting.src = shiftArt;
  preset.options[0]!.text = '1 · Desk pair';
  preset.options[1]!.text = '2 · Observation';
  preset.options[2]!.text = '3 · Entrance';
  preset.options[3]!.text = '4 · Hallway';
  document.querySelector<HTMLElement>('#breach')!.hidden = false;
} else if (typeof reference === 'string') painting.src = reference;
else wipe.parentElement!.hidden = true;
wipe.oninput = () => { painting.style.clipPath = 'inset(0 ' + (100 - wipe.valueAsNumber) + '% 0 0)'; };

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
const hall = new THREE.Group(), lab = new THREE.Group(), boundary = new THREE.Group();
const shift = new THREE.Group(), aftermath = new THREE.Group();
const openEntry = new THREE.Group(), lockedEntry = new THREE.Group();
boundary.add(openEntry, lockedEntry);
lab.add(shift, aftermath);
scene.add(hall, lab, boundary);
const inOffice = (group: THREE.Group) => group === lab || group.parent === lab;
const shown = (group: THREE.Group) => group.visible && (group.parent !== lab || lab.visible);
const blocks: { group: THREE.Group; box: BoxSpec }[] = [];
const lamps: { light: THREE.PointLight | THREE.SpotLight; color: number; power: number }[] = [];
const emitters = new Map<THREE.MeshStandardMaterial, number>();
const hemi = new THREE.HemisphereLight(0xfff1de, 0x88735f, 0.5);
scene.add(hemi);

function lamp(group: THREE.Group, pos: THREE.Vector3, color: number, power: number, reach: number) {
  const light = new THREE.PointLight(color, power, reach);
  light.position.copy(pos);
  lamps.push({ light, color, power });
  group.add(light);
}

let motion = false;
let elapsed = 0;
const castUpdates: ((dt: number) => void)[] = [];
const finishes = new Map<THREE.Material, THREE.Material>();
function assemble(group: THREE.Group, data: StudyRoom, origin: Vec3, m: Materials) {
  const merge = new AoMergeBuilder();
  const base = new THREE.Vector3(...origin);
  function place(object: THREE.Group, boxes: BoxSpec[], pos: Vec3, rot: number) {
    const [x, y, z] = pos;
    const matrix = at(x + base.x, y + base.y, z + base.z, 0, THREE.MathUtils.degToRad(rot));
    object.applyMatrix4(matrix);
    object.updateMatrixWorld(true);
    object.traverseVisible(node => {
      if (node instanceof THREE.Mesh) merge.addMesh(node);
    });
    for (const box of boxes) blocks.push({ group, box: transformBox(box, matrix) });
    return matrix;
  }
  const officeMats = { ...m, hazardClean: m.steelBrushed };
  for (const { kit, pos, rot, params } of data.pieces) {
    const part = registry.create(kit, params ?? {}, new Rng(kit + pos.join('/')), kit === 'hardware_rack' ? officeMats : m);
    if (group === aftermath && kit === 'ceiling_vent') {
      part.listeners?.find(l => l.event === 'ventGrate:set')?.fn({ id: 'w4_vent', state: 'open', instant: true });
      const grille = part.object.getObjectByName('vent-grate');
      if (grille) grille.rotation.z = -0.81;
    }
    const matrix = place(part.object, part.colliders, pos, rot ?? 0);
    for (const slot of part.lightSlots) {
      const point = new THREE.Vector3(...slot.pos).applyMatrix4(matrix);
      if (slot.emissive) emitters.set(slot.emissive, slot.emissive.emissiveIntensity);
      if (slot.kind === 'wall') {
        const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 4, 10),
          new THREE.MeshStandardMaterial({ emissive: 0xffb364, emissiveIntensity: 6 }));
        bulb.position.copy(point);
        group.add(bulb);
        emitters.set(bulb.material, 6);
        point.add(new THREE.Vector3(0, 0, -0.16).transformDirection(matrix).multiplyScalar(0.16));
        lamp(group, point, 0xffa658, 1.45, 3.5);
      } else if (slot.kind === 'pendant') {
        lamp(group, point, 0xffb569, inOffice(group) ? (expanded ? 1.02 : 0.38) : 2.4, 3.4);
      } else if (inOffice(group)) {
        lamp(group, point, expanded ? 0xffd5a2 : 0xffdfb7, expanded ? 5.6 : 4.2, 5);
      } else if (point.z > -10 || point.z % 4 < -2) {
        // One pool per distant cell. Let the enamel sign catch only a glancing highlight.
        const overSign = point.z > -3.5 && point.z < -2;
        lamp(group, point, 0xffd3a7, overSign ? 0.72 : 4.1, 8.5);
      }
    }
  }
  if (group === openEntry || group === lockedEntry) {
    const closed = group === lockedEntry;
    const entry = buildDoor('glass_slide', 3.6, () => closed ? 'locked' : 'open', new Rng('entry'), m, { front: 'dock', back: 'dock' });
    entry.setOpen(closed ? 0 : 1);
    entry.tick(0);
    entry.frame.object.add(entry.leaves);
    place(entry.frame.object, closed ? [...entry.frame.colliders, entry.closedBox] : entry.frame.colliders, [2, 0, 2], 90);
  }
  for (const { pos, rot } of data.doors) {
    const door = buildDoor('bulkhead', 3.6, () => 'closed', new Rng('closure'), m, { front: 'dock', back: 'dock' });
    door.tick(0);
    door.frame.object.add(door.leaves);
    place(door.frame.object, [...door.frame.colliders, door.closedBox], pos, rot);
  }
  const local = new CollisionWorld();
  for (const item of blocks) if (item.group === group) local.add(item.box, 'study');
  const shadow = colliderAo(local);
  group.add(merge.build(group === lab ? 'office' : 'spine', (p, n) => 0.24 + 0.76 * shadow(p, n)));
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
  for (const { look, pose, gesture, start, pos, rot } of data.people) {
    const human = new Humanoid({ ...castSpec(look, pose), role: 'npc', pose }, context);
    human.group.position.set(...pos).add(base);
    if (group === aftermath) human.playDead(pose);
    human.setHeading(THREE.MathUtils.degToRad(rot));
    group.add(human.group);
    bodies.push(human);
    // Settle the poses once so the same frame can be compared under different lighting.
    for (let i = 0; i < 30; i++) human.update(1 / 30, camera.position);
    if (group === aftermath) continue;
    castUpdates.push(dt => {
      if (!shown(group)) return;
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
      if (shown(group)) contact.update(bodies, { camera: camera.position });
    });
  }
}

const keys = new Set<string>();
let frames = 5;
function refresh() { frames = 5; }
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
  refresh();
}
const eye = 1.6;
const views = expanded ? [
  [2.32, -2.03, -Math.PI / 2, -0.063, 53],
  [1.4, -3.46, -1.79, -0.041, 49],
  [2.68, -0.14, -1.082, -0.026, 65],
  [-0.38, 0.046, -0.215, -0.002, 47],
] as const : [
  [-0.38, 0.046, -0.215, -0.002, 47],
  [0.45, -2.56, -1.016, -0.084, 56],
  [2.38, -2.48, -0.64, -0.16, 71],
  [-0.08, -4.21, 0, -0.129, 61],
] as const;
function view(index: number) {
  const [x, z, yaw, pitch, fov] = views[index]!;
  const inside = index === 2 || (expanded && index === 0);
  if ((inside && !lab.visible) || (!inside && !hall.visible)) {
    rooms.value = 'both';
    hall.visible = lab.visible = true;
    renderer.shadowMap.needsUpdate = true;
  }
  preset.selectedIndex = index;
  camera.position.set(x, eye, z);
  camera.rotation.set(pitch, yaw, 0);
  camera.fov = fov;
  resize();
}

function toggle(id: string, action: (value: boolean) => void) {
  const button = document.querySelector<HTMLButtonElement>('#' + id)!;
  button.onclick = () => {
    const enabled = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(enabled));
    action(enabled);
    refresh();
  };
  return button;
}
function lighting(emergency: boolean) {
  scene.environmentIntensity = emergency ? 0.08 : breached ? 0.139 : 0.24;
  hemi.intensity = emergency ? 0.12 : breached ? 0.196 : 0.32;
  for (const { light, color, power } of lamps) {
    light.color.setHex(emergency ? 0xff3214 : color);
    const dark = breached && light.parent === lab;
    light.intensity = power * (emergency ? 0.53 : 1) * (dark ? 0.48 : 1);
  }
  for (const [mat, power] of emitters) mat.emissiveIntensity = emergency ? 0.07 : power;
}
function clear(x: number, z: number) {
  if (expanded && (!lab.visible || !hall.visible) && Math.abs(x - 2) < 0.26) return false;
  return !blocks.some(({ group, box: { min, max } }) => shown(group) && max[1] > 0.14 && min[1] < 1.8 &&
    x > min[0] - 0.21 && x < max[0] + 0.21 && z > min[2] - 0.21 && z < max[2] + 0.21);
}
let flying = false;
function controls() {
  const checker = createDebugCheckerMaterial();
  toggle('inspect', enabled => { scene.overrideMaterial = enabled ? checker : null; });
  toggle('alarm', lighting);
  const breach = toggle('breach', enabled => {
    breached = enabled;
    shift.visible = openEntry.visible = !enabled;
    aftermath.visible = lockedEntry.visible = enabled;
    painting.src = enabled ? breachArt : shiftArt;
    lighting(document.querySelector('#alarm')!.getAttribute('aria-pressed') === 'true');
    renderer.shadowMap.needsUpdate = true;
    if (!flying && !clear(camera.position.x, camera.position.z)) view(preset.selectedIndex);
  });
  toggle('motion', enabled => { motion = enabled; });
  const fly = toggle('fly', enabled => {
    flying = enabled;
    position.hidden = !flying;
    if (!flying) {
      const { x, z } = camera.position;
      const inside = (hall.visible && Math.abs(x) < 2 && z < 2 && z > -22) ||
        (lab.visible && (expanded ? x > 2 && x < 10 && z > -6 && z < 2 :
          Math.abs(x - officeOrigin[0]) < 2 && Math.abs(z - officeOrigin[2]) < 2));
      if (!inside || !clear(x, z)) view(preset.selectedIndex);
      camera.position.y = eye;
    }
  });
  rooms.onchange = () => {
    hall.visible = rooms.value !== 'office';
    lab.visible = rooms.value !== 'hall';
    renderer.shadowMap.needsUpdate = true;
    view(expanded ? (lab.visible ? 0 : 3) : (hall.visible ? 0 : 2));
  };
  preset.onchange = () => view(preset.selectedIndex);
  exposure.oninput = () => { renderer.toneMappingExposure = exposure.valueAsNumber / 100; refresh(); };
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', event => {
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyH') help.hidden = !help.hidden;
    if (expanded && event.code === 'KeyB') breach.click();
    if (event.code === 'KeyF') fly.click();
    if (/^Digit[1-4]$/.test(event.code)) view(Number(event.code.slice(5)) - 1);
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
  const delta = new THREE.Vector3(axis('D', 'A'), flying ? axis('E', 'Q') : 0, axis('S', 'W'));
  if (!delta.lengthSq()) return;
  delta.normalize().multiplyScalar(dt * (flying ? 3.4 : 2)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, camera.rotation.y);
  const pos = camera.position;
  if (flying || clear(pos.x + delta.x, pos.z)) pos.x += delta.x;
  if (flying || clear(pos.x, pos.z + delta.z)) pos.z += delta.z;
  pos.y += delta.y;
  refresh();
}

async function start() {
  const ids = [...new Set([...spine.people, ...office.people].map(p => castSpec(p.look, p.pose).model!))];
  const [m] = await Promise.all([
    createMaterialsAsync(256, 4, import.meta.env.BASE_URL, ['steelScratched', 'steelBrushed', 'steelDark', 'cleanSlate', 'paintBone',
      'grating', 'woodPanel', 'paintDark', 'concreteFloor', 'servicePaint', 'rubber', 'cleanWall', 'vinylPanel', 'officeCeiling']),
    bodyModels.loadSet(ids), loadSharedMocapLibrary(),
  ]);
  for (const id of ids) if (bodyModels.state(id) !== 'ready') throw new Error('Missing body ' + id);
  m.glass.opacity = expanded ? 0.032 : 0.063;
  m.glass.envMapIntensity = 0.54;
  m.glass.clearcoat = 0.12;
  m.glass.roughness = expanded ? 0.34 : 0.17;
  view(0);
  if (expanded) {
    const pieces = spine.pieces.filter(p => !(p.kit === 'bay_wall' && p.pos[0] === 2 && p.pos[2] === 0));
    assemble(hall, { ...spine, pieces }, [0, 0, 0], m);
    assemble(lab, telemetry, telemetryOrigin, m);
    assemble(shift, officeState(false), telemetryOrigin, m);
    assemble(aftermath, officeState(true), telemetryOrigin, m);
    lamp(lab, new THREE.Vector3(6.75, 2.39, -4.61), 0xffb264, 4.2, 4.9);
    lamp(lab, new THREE.Vector3(8.46, 2.61, -0.1), 0xffbc78, 3.2, 5.3);
    lamp(lab, new THREE.Vector3(4.19, 1.64, -1.78), 0xffcc94, 3.5, 5.1);
    lamp(lab, new THREE.Vector3(8.01, 1.68, -4.1), 0xffbe86, 3.9, 4.3);
    lamp(lab, new THREE.Vector3(5.14, 1.83, 0.44), 0xffba77, 4.5, 4.7);
    lamp(aftermath, new THREE.Vector3(6.72, 2.27, -4.76), 0xff9e51, 4.5, 4.5);
    lamp(aftermath, new THREE.Vector3(6.1, 1.82, 0.74), 0xffac5b, 3.8, 3.4);
    const entry = { ...telemetry, pieces: [] };
    assemble(openEntry, entry, telemetryOrigin, m);
    assemble(lockedEntry, entry, telemetryOrigin, m);
    aftermath.visible = lockedEntry.visible = false;
  } else {
    assemble(hall, spine, [0, 0, 0], m);
    assemble(lab, office, officeOrigin, m);
  }
  assemble(boundary, { ...spine, pieces: [frontage], doors: [], people: [] }, [0, 0, 0], m);
  const sheen = m.concreteFloor.normalMap && deckReflection(expanded ? 8 : 4, expanded ? 8 : 24, m.concreteFloor.normalMap);
  if (sheen) {
    sheen.plane.position.set(expanded ? 6 : 0, 0.006, expanded ? -2 : -10);
    (expanded ? lab : hall).add(sheen.plane);
  }
  lamp(hall, new THREE.Vector3(-1.18, 0.75, -4.05), 0xffd4b4, 0.8, 2.9);
  lamp(hall, new THREE.Vector3(1.08, 1.17, -3.84), 0xffd7ad, expanded ? 0.38 : 1.85, 3);
  for (const side of [-1, 1]) lamp(hall, new THREE.Vector3(side * 1.08, 1.88, -8.12), 0xffc189, 2, 2.7);
  for (const z of expanded ? [-3.74, -0.36] : [-3.8, -7.02]) {
    const spot = new THREE.SpotLight(0xffdbb4, 12, 6, 1.18, 0.76);
    spot.position.set(expanded ? 6.08 : 0, expanded ? 2.98 : 2.74, z);
    spot.target.position.set(expanded ? 7 : 0, 0, z - 0.46);
    spot.castShadow = true;
    spot.shadow.normalBias = 0.009;
    spot.shadow.mapSize.set(1024, 1024);
    (expanded ? lab : hall).add(spot, spot.target);
    lamps.push({ light: spot, color: 0xffdbb4, power: 12 });
  }
  lighting(false);
  controls();
  renderer.shadowMap.needsUpdate = true;
  let previous = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.1, (now - previous) / 1000);
    previous = now;
    move(Math.min(0.05, dt));
    if (motion) {
      elapsed += dt;
      for (const update of castUpdates) update(dt);
      renderer.shadowMap.needsUpdate = true;
      frames = 1;
    }
    if (frames === 0) return;
    if ((expanded ? lab : hall).visible && !scene.overrideMaterial) sheen?.update(renderer, scene, camera);
    if (flying) {
      const xyz = camera.position.toArray().map(value => value.toFixed(2)).join('  /  ');
      position.textContent = 'X  /  Y  /  Z     ' + xyz + ' m     ·     ' + Math.round(THREE.MathUtils.radToDeg(camera.rotation.y)) + '°';
    }
    post.render(now / 1000);
    if (--frames === 0 && !status.hidden) {
      status.hidden = true;
      help.hidden = false;
    }
  });
}
void start().catch(error => {
  status.textContent = String(error);
  console.error(error);
});
