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
import { frontage, office, officeOrigin, spine } from '../../../data/episodes/ep02/researchStudy.ts';
import { createPost } from '../../../render/post.ts';
import { createMaterialsAsync } from '../../../render/materials.ts';
import { ContactShadows } from '../../../render/contactShadows.ts';
import { variedSurface } from '../../../render/surfaceVariation.ts';
import { deckReflection } from '../../../render/deckReflection.ts';
import { CollisionWorld } from '../../../world/collision.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { buildDoor } from '../../../world/kit/doors.ts';
import { AoMergeBuilder } from '../../../world/kit/merge.ts';
import { at } from '../../../world/kit/geom.ts';
import { colliderAo } from '../../../world/kit/colliderAo.ts';
import { transformBox, type PieceOutput, type Vec3 } from '../../../world/kit/types.ts';
import { setSpecimenScreenState } from '../../../world/kit/specimenScreen.ts';

// A live instrument study. The common walk viewer freezes kit animation
// at assembly, before the specimen pen has traced the first point.
async function preview() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(61, 1, 0.035, 40);
  const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const post = createPost(renderer, scene, camera, 'high');
  post.setEyeAdaptation(false);
  post.setOff(new Set(['fog']));
  post.bloom.intensity = 0.54;
  post.grade.uGrain.value = 0.011;
  post.grade.uAberration.value = 0.0003;
  scene.fog = new THREE.FogExp2(0x857360, 0.021);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  scene.environment = pmrem.fromScene(env).texture;
  env.dispose();
  pmrem.dispose();
  scene.environmentIntensity = 0.24;
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x88735f, 0.32));
  const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'body models'));
  bodyModels.baseUrl = import.meta.env.BASE_URL;
  const rooms = [{ data: spine, origin: [0, 0, 0] as Vec3 }, { data: office, origin: officeOrigin }];
  const cast = rooms.flatMap(({ data, origin }) => data.people.map(person => ({
    ...person, origin, spec: castSpec(person.look, person.pose),
  })));
  const [m] = await Promise.all([
    createMaterialsAsync(256, 4, import.meta.env.BASE_URL, ['steelScratched', 'steelBrushed', 'steelDark',
      'paintBone', 'paintDark', 'concreteFloor', 'servicePaint', 'rubber', 'cleanSlate',
      'grating', 'woodPanel', 'cleanWall', 'vinylPanel', 'officeCeiling']),
    bodyModels.loadSet([...new Set(cast.map(c => c.spec.model!))]), loadSharedMocapLibrary(),
  ]);
  m.glass.opacity = 0.063;
  m.glass.envMapIntensity = 0.54;
  m.glass.clearcoat = 0.12;
  m.glass.roughness = 0.17;
  const kit = new KitRegistry({ glb: {} });
  const merge = new AoMergeBuilder();
  const colliders = new CollisionWorld();
  const ticks: NonNullable<PieceOutput['tick']>[] = [];
  function place(part: PieceOutput, [x, y, z]: Vec3, rot: number, inside = false) {
    const matrix = at(x, y, z, 0, THREE.MathUtils.degToRad(rot));
    part.object.applyMatrix4(matrix);
    // Emissive canvases have their own UVs. Keep them out of world projection.
    if (part.tick) {
      scene.add(part.object);
      ticks.push(part.tick);
    } else {
      part.object.traverseVisible(o => {
        if (o instanceof THREE.Mesh) merge.addMesh(o);
      });
    }
    for (const box of part.colliders) colliders.add(transformBox(box, matrix), 'study');
    for (const slot of part.lightSlots) {
      const point = new THREE.Vector3(...slot.pos).applyMatrix4(matrix);
      if (slot.kind === 'wall') {
        const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 4, 10),
          new THREE.MeshStandardMaterial({ emissive: 0xffb364, emissiveIntensity: 6 }));
        bulb.position.copy(point);
        scene.add(bulb);
        point.addScaledVector(new THREE.Vector3(0, 0, -1).transformDirection(matrix), 0.16);
        lamp(point, 0xffa658, 1.45, 3.5);
      } else if (slot.kind === 'pendant') lamp(point, 0xffb569, inside ? 0.38 : 2.4, 3.4);
      else if (inside) lamp(point, 0xffdfb7, 4.2, 5);
      else if (point.z > -10 || point.z % 4 < -2) {
        lamp(point, 0xffd3a7, point.z > -3.5 && point.z < -2 ? 0.72 : 4.1, 8.5);
      }
    }
  }
  function lamp(point: THREE.Vector3, color: number, power: number, reach: number) {
    const light = new THREE.PointLight(color, power, reach);
    light.position.copy(point);
    scene.add(light);
  }
  lamp(new THREE.Vector3(-1.18, 0.75, -4.05), 0xffd4b4, 0.8, 2.9);
  lamp(new THREE.Vector3(1.08, 1.17, -3.84), 0xffd7ad, 1.85, 3);
  for (const side of [-1, 1]) lamp(new THREE.Vector3(side * 1.08, 1.88, -8.12), 0xffc189, 2, 2.7);
  for (const z of [-3.8, -7.02]) {
    const spot = new THREE.SpotLight(0xffdbb4, 12, 6, 1.18, 0.76);
    spot.position.set(0, 2.74, z);
    spot.target.position.set(0, 0, z - 0.46);
    spot.castShadow = true;
    spot.shadow.normalBias = 0.009;
    spot.shadow.mapSize.set(1024, 1024);
    scene.add(spot, spot.target);
  }
  for (const { data, origin } of rooms) {
    for (const p of data === spine ? [...data.pieces, frontage] : data.pieces) {
      const [x, y, z] = p.pos;
      const part = kit.create(p.kit, p.params ?? {}, new Rng(p.kit + p.pos.join('/')), m);
      place(part, [x + origin[0], y + origin[1], z + origin[2]], p.rot ?? 0, data === office);
    }
  }
  for (const d of spine.doors) {
    const door = buildDoor('bulkhead', 3.6, () => 'closed', new Rng('closure'), m, { front: 'dock', back: 'dock' });
    door.tick(0);
    door.frame.object.add(door.leaves);
    door.frame.colliders.push(door.closedBox);
    place(door.frame, d.pos, d.rot);
  }
  const shadow = colliderAo(colliders);
  const shell = merge.build('vaults', (p, n) => 0.24 + 0.76 * shadow(p, n));
  shell.traverse(o => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial &&
      o.material.map?.wrapS === THREE.RepeatWrapping && o.material.normalMap) o.material = variedSurface(o.material);
  });
  scene.add(shell);
  const sheen = m.concreteFloor.normalMap && deckReflection(4, 24, m.concreteFloor.normalMap);
  if (sheen) {
    sheen.plane.position.set(0, 0.006, -10);
    scene.add(sheen.plane);
  }
  const context = { poses: new PoseLibrary(loadPoseFile(posesJson)), gore: new GoreSystem(new Rng('study')), colliders, bodyModels };
  const bodies = cast.map(({ pos, pose, rot, origin, spec }) => {
    const person = new Humanoid({ ...spec, role: 'npc', pose }, context);
    const { x, z } = person.group.position.set(...pos).add(new THREE.Vector3(...origin));
    colliders.add({ min: [x - 0.22, 0, z - 0.22], max: [x + 0.22, 1.6, z + 0.22] }, 'cast');
    person.setHeading(THREE.MathUtils.degToRad(rot));
    scene.add(person.group);
    for (let j = 0; j < 30; j++) person.update(1 / 30, camera.position);
    return person;
  });
  const contact = new ContactShadows();
  scene.add(contact.mesh);
  const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!;
  const views = ['approach', 'west', 'east', 'both', 'reverse'];
  let dirty = true;
  function look(id: string) {
    const side = id === 'west' ? -1 : id === 'east' ? 1 : 0;
    if (id === 'approach') {
      camera.position.set(-0.38, 1.6, 0.046);
      camera.rotation.set(-0.002, -0.215, 0, 'YXZ');
    } else if (id === 'reverse') {
      camera.position.set(0, 1.6, -12.2);
      camera.rotation.set(-0.09, Math.PI, 0, 'YXZ');
    } else if (side) {
      camera.position.set(0.49 * side, 1.6, -7);
      camera.rotation.set(0.058, -side * Math.PI / 2, 0, 'YXZ');
    } else {
      camera.position.set(-0.08, 1.6, -4.21);
      camera.rotation.set(-0.129, 0, 0, 'YXZ');
    }
    camera.fov = id === 'approach' ? 47 : 61;
    camera.updateProjectionMatrix();
    for (const view of views) button(view).setAttribute('aria-pressed', String(view === id));
    contact.update(bodies, { camera: camera.position });
    dirty = true;
  }
  for (const id of views) button(id).onclick = () => look(id);
  button('fault').onclick = () => {
    const fault = button('fault').getAttribute('aria-pressed') !== 'true';
    setSpecimenScreenState('w2_jugg_tele', fault ? 'fault' : 'normal');
    button('fault').setAttribute('aria-pressed', String(fault));
    look('east');
  };
  const keys = new Set<string>();
  const canvas = renderer.domElement;
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    camera.rotation.y -= e.movementX * 0.003;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * 0.003, -1.54, 1.54);
    dirty = true;
  };
  window.onblur = () => keys.clear();
  window.onkeyup = e => keys.delete(e.code);
  window.onkeydown = e => {
    keys.add(e.code);
    if (e.repeat) return;
    const nav = document.querySelector('nav')!;
    if (e.code === 'KeyH') nav.hidden = !nav.hidden;
    if (e.code === 'KeyB') button('fault').click();
    const view = views[Number(e.code.slice(5)) - 1];
    if (view && e.code.startsWith('Digit')) look(view);
  };
  function clear(x: number, z: number) {
    return !colliders.colliders.some(c => c.maxY > 0.14 && c.minY < 1.8 &&
      x > c.minX - 0.21 && x < c.maxX + 0.21 && z > c.minZ - 0.21 && z < c.maxZ + 0.21);
  }
  function resize() {
    post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  window.addEventListener('resize', resize);
  resize();
  look('both');
  let start: number | undefined;
  let lastFrame = 0, lastDraw = -1;
  const step = new THREE.Vector3();
  renderer.setAnimationLoop(ms => {
    start ??= ms;
    const now = (ms - start) / 1000;
    const dt = Math.min(0.05, now - lastFrame);
    lastFrame = now;
    step.set(Number(keys.has('KeyD')) - Number(keys.has('KeyA')), 0, Number(keys.has('KeyS')) - Number(keys.has('KeyW')));
    if (step.lengthSq()) {
      step.setLength(dt * 2).applyAxisAngle(THREE.Object3D.DEFAULT_UP, camera.rotation.y);
      const pos = camera.position;
      if (clear(pos.x + step.x, pos.z)) pos.x += step.x;
      if (clear(pos.x, pos.z + step.z)) pos.z += step.z;
      dirty = true;
    }
    if (!dirty && now - lastDraw < 1 / 6) return;
    // Start on the hold portion of the survey cycle for comparison.
    for (const tick of ticks) tick(10 + now, lastDraw < 0 ? 0 : now - lastDraw, camera.position);
    lastDraw = now;
    dirty = false;
    sheen?.update(renderer, scene, camera);
    post.render(now);
    if (!document.body.dataset.ready) {
      document.querySelector('output')!.hidden = true;
      document.body.dataset.ready = 'true';
    }
  });
}
void preview().catch(error => {
  document.querySelector('output')!.textContent = String(error);
  console.error(error);
});
