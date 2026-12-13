import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DEFAULT_MOTOR, moveBody } from '../../../actors/motor.ts';
import { samples as wingSounds } from '../../../audio/sounds/wing.ts';
import { samples as doorSounds } from '../../../audio/sounds/doors.ts';
import { EventBus, type EventName } from '../../../core/events.ts';
import wing from '../../../data/episodes/ep02/levels/research_wing/research_wing.level.ts';
import dialogue from '../../../data/episodes/ep02/dialogue/wing_arrival.json';
import { deckReflection } from '../../../render/deckReflection.ts';
import { createMaterialsAsync } from '../../../render/materials.ts';
import { createPost } from '../../../render/post.ts';
import { variedSurface } from '../../../render/surfaceVariation.ts';
import { DECON_SPRAY_EVENT } from '../../../world/kit/deconSpray.ts';
import { Level } from '../../../world/level.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { passages, studyRooms, type State } from './rooms.ts';

const views = [
  ['Dock · final rinse', 86.9, 86.81, Math.PI - 0.25, 'rinse'],
  ['Spine · mirror', 86, 89.12, 0, 'open'],
  ['Spine · through glass', 86.74, 84.53, Math.PI + 0.38, 'open'],
  ['Dock · from berth', 87.6, 92.1, 0.48, 'rinse'],
  ['Dispatch · approach', 72, 50.98, 0, 'jay'],
  ['Dispatch · inside', 72, 49.28, 0, 'jay'],
  ['Dispatch · cross route', 73.27, 48, Math.PI / 2, 'after'],
  ['Service · before call', 72, 52.85, 0, 'before'],
  ['Dock · along pane', 89.16, 87.1, 2.07, 'idle'],
] as const;
const canvas = document.querySelector('canvas')!;
const panel = document.querySelector('aside')!;
const info = document.querySelector('span')!;
const output = document.querySelector('output')!;
const preset = document.querySelector<HTMLSelectElement>('#view')!;
const mode = document.querySelector<HTMLSelectElement>('#state')!;
const cycle = document.querySelector<HTMLButtonElement>('#cycle')!;
const grid = document.querySelector<HTMLButtonElement>('#grid')!;
const wipe = document.querySelector('input')!;
const concept = document.querySelector('img')!;
function compare() {
  concept.style.clipPath = 'inset(0 ' + (100 - wipe.valueAsNumber) + '% ' + (concept.classList.contains('dispatch') ? '62.1%' : '0') + ' 0)';
}
const params = new URLSearchParams(location.search);

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1216);
  scene.fog = new THREE.FogExp2(0x0a1216, 0.006);
  const camera = new THREE.PerspectiveCamera(80, 1, 0.035, 75);
  camera.rotation.order = 'YXZ';
  const post = createPost(renderer, scene, camera, 'high');
  post.setEyeAdaptation(false);
  post.setOff(new Set(['fog']));
  post.bloom.intensity = 0.36;
  post.grade.uGrain.value = 0.011;
  post.grade.uAberration.value = 0.0003;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  scene.environment = pmrem.fromScene(env).texture;
  env.dispose();
  pmrem.dispose();
  const materials = await createMaterialsAsync(256, 4, import.meta.env.BASE_URL, [
    'steelScratched', 'steelBrushed', 'steelDark', 'cleanSlate', 'paintBone', 'grating',
    'paintDark', 'concreteFloor', 'rubber', 'cleanWall', 'officeCeiling',
  ]);
  const events = new EventBus();
  const registry = new KitRegistry({ glb: {} });
  const level = new Level(studyRooms(wing), {
    scene, events, materials, registry, lightBudget: { fillLights: 12, shadowLights: 4, shadowMapSize: 1024 },
  });
  scene.add(level.group);
  // Only the study door leaves take a satin finish. Jamb screens and seals
  // keep their original materials, live status and transforms.
  const leaf = materials.steelBrushed.clone();
  leaf.map = null;
  leaf.color.setHex(0x9b9e9b);
  leaf.metalness = 0.51;
  leaf.normalScale.setScalar(0.3);
  for (const id of ['D_W2_W9', 'D_W9_W8']) {
    level.group.getObjectByName('door:' + id)?.traverse(obj => {
      if (obj instanceof THREE.Mesh && obj.material === materials.steelDark) obj.material = leaf;
    });
  }
  const finishes = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  level.group.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || !mat.vertexColors ||
      mat.map?.wrapS !== THREE.RepeatWrapping || !mat.normalMap || mat.userData.keepUvs) return;
    if (!finishes.has(mat)) finishes.set(mat, variedSurface(mat));
    obj.material = finishes.get(mat)!;
  });
  const pane = level.roomGroup('W9')!.getObjectByName('wetPane')!;
  const sheen = materials.concreteFloor.normalMap && deckReflection(7.38, 3.36, materials.concreteFloor.normalMap);
  if (sheen) {
    sheen.plane.position.set(86, 0.003, 88);
    level.roomGroup('W9')!.add(sheen.plane);
  }
  // Warm work light over the existing dock equipment. Preview only.
  const task = new THREE.PointLight(0xff9733, 0, 10);
  task.position.set(87.8, 3.1, 94.2);
  level.roomGroup('W8')!.add(task);

  const body = { x: 0, y: 0, z: 0, grounded: true, vy: 0 };
  let state: State = 'idle', checking = false;
  const flags = { wing_trails: false, wing_fire: false, act_jay: false };
  const pa = dialogue.lines.find(line => line.id === 'wing_pa_decon_complete')!;
  const clips = {
    wingDeconLock: wingSounds.wingDeconLock, wingDeconSpray: wingSounds.wingDeconSpray,
    doorUnlocked: doorSounds.doorUnlocked, complete: pa.audio!,
  };
  const audio = new Audio();
  audio.volume = 0.45;
  function play(key: keyof typeof clips) {
    audio.src = import.meta.env.BASE_URL + clips[key];
    void audio.play().catch(() => {});
  }
  function spray(on: boolean) {
    events.emit(DECON_SPRAY_EVENT as EventName, { id: 'wing_dock_decon', state: on ? 'on' : 'off' } as never);
  }
  function lights(id: string, tint: string, pattern: 'alarm' | 'steady' | 'off' = 'steady') {
    level.setRoomLights(id, pattern);
    level.tintRoomLights(id, tint);
  }
  function dockLights(tint: string) {
    lights('W9', tint, tint === '#ffae42' ? 'alarm' : 'steady');
  }

  let elapsed = -1;
  function show(next: State, timed = false) {
    elapsed = -1;
    audio.pause();
    state = next;
    mode.value = next;
    const routes = passages(next);
    const alarm = routes.emergency;
    flags.wing_trails = alarm;
    flags.wing_fire = alarm && next !== 'jay';
    flags.act_jay = next === 'jay';
    level.setFlagSource(() => flags);
    level.setPower(next === 'after' || next === 'jay' ? 'backup' : 'mains');
    level.setDoor('D_W2_W9', routes.spine);
    level.setDoor('D_W9_W8', routes.dock);
    level.setDoor('D_W0_W6', routes.service);
    level.setDoor('D_W0_W1', routes.lobby);
    level.setDoor('D_R16c_W0', routes.dispatch);
    if (alarm) level.pryDoor('D_R16c_W0', 0.7, 0);
    for (const id of ['W0', 'W6']) lights(id, alarm ? '#ff3a2a' : 'none', alarm ? 'alarm' : 'steady');
    lights('R16c', next === 'after' ? 'black' : 'none', next === 'after' ? 'off' : 'steady');
    if (next === 'jay') {
      level.setLight('r16c_east', 'steady', '#8796a6');
      level.setLight('r16c_west', 'dying', '#9fb4c8');
    }
    events.emit('level:reset', {});
    events.emit('wing:sirens' as EventName, { on: alarm } as never);
    const spraying = next === 'rinse' && !timed;
    if (spraying) spray(true);
    dockLights(spraying ? '#7d6bff' : 'none');
    task.intensity = alarm ? 0 : 84;
  }
  function view(i: number) {
    const v = views[i];
    if (!v) return;
    preset.selectedIndex = i;
    const dispatch = v[2] < 70;
    concept.classList.toggle('dispatch', dispatch);
    concept.src = dispatch ? '/docs/concepts/ep02/connectors.png' : '/assets/episodes/ep02/concept-art/dock-decontamination.png';
    concept.alt = dispatch ? 'Dispatch decontamination painting' : 'Dock decontamination painting';
    compare();
    body.x = v[1];
    body.z = v[2];
    camera.rotation.set(0, v[3], 0);
    show(v[4]);
  }
  views.forEach(([title], i) => preset.add(new Option((i + 1) + '  ' + title)));
  preset.onchange = () => view(preset.selectedIndex);
  mode.onchange = () => show(mode.value as State);
  // Manual rehearsal of the wash excerpt from wing_arrival, independent of
  // campaign flags. A held comparison never loops the audio or advances story.
  cycle.onclick = () => {
    if (cycle.disabled) return;
    show('rinse', true);
    elapsed = 0;
    dockLights('#ffae42');
    play('wingDeconLock');
  };
  function advance(dt: number) {
    if (elapsed < 0) return;
    const prev = elapsed;
    elapsed += dt;
    if (prev < 1.2 && elapsed >= 1.2) {
      dockLights('#7d6bff');
      spray(true);
      play('wingDeconSpray');
    }
    if (prev < 6.2 && elapsed >= 6.2) {
      spray(false);
      dockLights('none');
    }
    if (prev < 7.4 && elapsed >= 7.4) play('complete');
    if (elapsed >= 7.4 + pa.minDuration && (audio.ended || audio.paused)) {
      show('idle');
      play('doorUnlocked');
    }
  }

  grid.onclick = () => {
    checking = !checking;
    level.setDebugChecker(checking);
    grid.setAttribute('aria-pressed', String(checking));
    pane.visible = !checking;
  };
  wipe.oninput = compare;
  const keys = new Set<string>();
  addEventListener('keydown', e => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyH') panel.hidden = !panel.hidden;
    if (e.code === 'KeyR') cycle.click();
    if (e.code === 'KeyG') grid.click();
    if (/^Digit[1-9]$/.test(e.code)) view(Number(e.key) - 1);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    camera.rotation.y -= e.movementX * 0.0024;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * 0.0024, -1.54, 1.54);
  };
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    post.setSize(innerWidth, innerHeight, 1);
  }
  resize();
  addEventListener('resize', resize);
  view(0);
  if (params.has('checker')) grid.click();
  const stride = new THREE.Vector3();
  const axis = (a: string, b: string) => Number(keys.has('Key' + a)) - Number(keys.has('Key' + b));
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    advance(dt);
    stride.set(axis('D', 'A'), 0, axis('S', 'W')).normalize().multiplyScalar(2.3 * dt).applyAxisAngle(THREE.Object3D.DEFAULT_UP, camera.rotation.y);
    const dock = body.z > 70;
    const x = body.x, z = body.z;
    moveBody(body, stride.x, stride.z, dt, DEFAULT_MOTOR, level.collision.forPlayer);
    // Stop within the adjoining bays, before any excluded room.
    if (dock ? body.z < 81 || body.z > 94.6 : body.z > 56 || body.x < 66 || body.x > 77) {
      body.x = x;
      body.z = z;
    }
    camera.position.set(body.x, 1.7, body.z);
    camera.updateMatrixWorld();
    level.update(now / 1000, dt, camera.position, false, camera);
    scene.environmentIntensity = dock ? 0.38 : passages(state).emergency ? 0.135 : 0.31;
    cycle.disabled = !dock || passages(state).emergency || elapsed >= 0 || level.currentRoom() !== 'W9';
    if (sheen) {
      sheen.plane.visible = !checking && dock;
      if (sheen.plane.visible) sheen.update(renderer, scene, camera);
    }
    if (params.has('nopost')) renderer.render(scene, camera);
    else post.render(now / 1000);
    info.textContent = (elapsed >= 0 ? elapsed.toFixed(1) + ' s   ' : '') + camera.position.toArray().map(v => v.toFixed(2)).join(' / ');
    output.hidden = true;
  });
  panel.hidden = false;
  Object.assign(window, { study: { camera, renderer, level, body, view, show, events } });
}
void start().catch(error => {
  output.textContent = String(error);
  console.error(error);
});
