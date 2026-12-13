import * as THREE from 'three';
import { EventBus } from '../../../core/events.ts';
import { DEFAULT_SETTINGS } from '../../../core/settings.ts';
import { DEFAULT_MOTOR, moveBody } from '../../../actors/motor.ts';
import { createRenderer } from '../../../render/renderer.ts';
import { RENDER_TIERS } from '../../../render/tiers.ts';
import { createMaterialsAsync } from '../../../render/materials.ts';
import { createPost } from '../../../render/post.ts';
import { Flashlight } from '../../../render/flashlight.ts';
import { variedSurface } from '../../../render/surfaceVariation.ts';
import { Level } from '../../../world/level.ts';
import { lightBudgetOf } from '../../../world/world.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { buildShell, doorEdges } from '../../../world/shell.ts';
import type { FreightStableState } from '../../../world/setpieces/freightStorage.ts';
import wing from '../../../data/episodes/ep02/levels/research_wing/research_wing.level.ts';
import type { LevelData, RoomData } from '../../../data/types/level.ts';

// Station metres, eye Y, yaw and pitch in degrees. Views 1–3 follow the turn into lane three.
const views = [
  ['Double doors', 70.42, 1.7, 71.91, 78, 2],
  ['Apron', 67.9, 1.7, 70.1, 66, 3],
  ['Suspended load', 63.85, 1.7, 66.7, 82, 3],
  ['Control booth', 40.9, 3.9, 64.8, -90, -7],
  ['Dispatch', 63.8, 1.7, 64.6, -85, 6],
  ['Looking back', 72.7, 1.7, 64, 90, 2],
  ['Freight corridor', 78.5, 1.7, 72, 90, 0],
  ['Search', 63.8, 1.7, 64.6, 106, 0],
  ['Descent', 40.85, 3.9, 68.18, -118, -18],
  ['Cover', 62.8, 1.7, 61.8, 0, 0],
  ['Rack gap', 53, 1.7, 71.1, -91, 5],
  ['Vestibule', 71.2, 1.7, 64, -90, 0],
  ['Turning in', 66.7, 1.7, 68.6, 70, 5],
  ['Hoist detail', 57.35, 1.7, 63.1, 113, 3],
  ['Consoles', 39.5, 3.9, 65.3, -83, -21],
  ['Across dispatch', 63.85, 1.7, 68.3, -36, 2],
] as const;
const states: FreightStableState[] = ['arrival', 'dark_search', 'power_restored', 'grille_open', 'escaped'];

// Only the three freight rooms and a closed-off landing at either end. Keep the real door owners.
function studyData(): LevelData {
  const doors = wing.doors.filter(d => d.id.includes('freight')).map(d => structuredClone(d));
  function landing(id: string, cell: [number, number]): RoomData {
    const r = wing.rooms.find(r => r.id === id)!;
    return { id, name: r.name, height: r.height ?? 3.4, palette: 'dock',
      pieces: buildShell({ cells: [cell], floor: 'floor_tiles', floorMaterial: 'concretePainted',
        ceiling: 'ceiling_pipes' }, doorEdges(doors)) };
  }
  const rooms = structuredClone(wing.rooms.filter(r => r.id.startsWith('freight_')));
  rooms.push(landing('W2', [21, 18]), landing('W6', [18, 15]));
  return { id: wing.id, seed: wing.seed, rooms, doors, checkpoints: [],
    playerStart: { room: 'freight_entry_hall', pos: [78.5, 0, 72], yaw: 90 } };
}

const canvas = document.querySelector('canvas')!;
const status = document.querySelector('output')!;
const nav = document.querySelector('nav')!;
const help = document.querySelector('aside')!;
const preset = document.querySelector<HTMLSelectElement>('#view')!;
const power = document.querySelector<HTMLSelectElement>('#power')!;
const lamp = document.querySelector<HTMLButtonElement>('#lamp')!;
const grid = document.querySelector<HTMLButtonElement>('#grid')!;
const wipe = document.querySelector('input')!;
const coords = document.querySelector('span')!;

async function start() {
  const renderer = createRenderer(canvas, { ...DEFAULT_SETTINGS, quality: 'high' });
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.FogExp2(0);
  const camera = new THREE.PerspectiveCamera(80, innerWidth / innerHeight, 0.05, 120);
  camera.rotation.order = 'YXZ';
  const materials = await createMaterialsAsync(256, renderer.capabilities.getMaxAnisotropy(), '/', [
    'paintBone', 'paintDark', 'paintTeal', 'steelBrushed', 'steelDark', 'steelScratched', 'cleanSlate',
    'cleanWall', 'cleanTeal', 'concretePainted', 'grating', 'rubber', 'diamond', 'servicePaint',
  ]);
  const events = new EventBus();
  const registry = new KitRegistry({ glb: {} });
  const level = new Level(studyData(), { scene, materials, events, registry, lightBudget: lightBudgetOf(RENDER_TIERS.high) });
  scene.add(level.group);
  events.on('freight:power', ({ on }) => level.setPower(on ? 'mains' : 'backup'));
  const finishes = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  level.group.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh) || !mesh.name.startsWith('room:freight_')) return;
    const m = mesh.material;
    if (!(m instanceof THREE.MeshStandardMaterial) || m.transparent || !m.normalMap ||
        m.map?.wrapS !== THREE.RepeatWrapping || m.userData['keepUvs']) return;
    if (!finishes.has(m)) finishes.set(m, variedSurface(m));
    mesh.material = finishes.get(m)!;
  });
  const inspection = new Flashlight(scene, camera);
  const post = createPost(renderer, scene, camera, 'high');
  post.volumetricFog.setVolumes(level.fogVolumes());
  const feet = { x: 0, y: 0, z: 0, vy: 0, grounded: true };
  const keys = new Set<string>();
  const query = new URLSearchParams(location.search);
  function view(i: number) {
    const [, x, y, z, yaw, pitch] = views[i]!;
    Object.assign(feet, { x, y: y - 1.7, z, vy: 0, grounded: true });
    camera.rotation.set(THREE.MathUtils.degToRad(pitch), THREE.MathUtils.degToRad(yaw), 0);
    preset.selectedIndex = i;
    // At the threshold the automatic leaves would already be open after a normal approach.
    if (i === 0 && power.selectedIndex === 0) {
      level.pryDoor('D_freight_entry', 1, 0);
      level.setDoor('D_freight_entry', 'closed');
    }
  }
  function restore(i: number) {
    const state = states[i]!;
    power.selectedIndex = i;
    events.emit('freight:restore', { state });
    level.setDoor('D_W2_freight', i ? 'locked' : 'closed');
    level.setDoor('D_freight_entry', i ? 'jammed' : 'closed');
    if (i) level.pryDoor('D_freight_entry', 0.8, 0);
    level.setDoor('D_W6_freight', state === 'escaped' ? 'closed' : 'locked');
  }
  events.on('freight:state', ({ state }) => {
    power.selectedIndex = states.indexOf(state);
    if (state === 'escaped') level.setDoor('D_W6_freight', 'closed');
  });
  views.forEach(([name], i) => preset.add(new Option((i < 9 ? (i + 1) + ' · ' : '') + name)));
  preset.onchange = () => view(preset.selectedIndex);
  power.onchange = () => restore(power.selectedIndex);
  lamp.onclick = () => {
    inspection.toggle();
    lamp.ariaPressed = String(inspection.on);
  };
  grid.onclick = () => {
    grid.ariaPressed = String(grid.ariaPressed !== 'true');
    level.setDebugChecker(grid.ariaPressed === 'true');
  };
  wipe.oninput = () => { document.querySelector('img')!.style.clipPath = 'inset(0 ' + (100 - wipe.valueAsNumber) + '% 0 0)'; };
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.code;
    keys.add(k);
    if (/^Digit[1-9]$/.test(k)) view(Number(k.slice(-1)) - 1);
    if (k === 'KeyB') restore((power.selectedIndex + 1) % states.length);
    if (k === 'KeyH') nav.hidden = help.hidden = !nav.hidden;
    if (k === 'KeyL') lamp.click();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - e.movementY * 0.004, -1.5, 1.5);
  };
  function resize() {
    renderer.setPixelRatio(1);
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight, 1);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  view(0);
  restore(0);
  if (query.has('checker')) grid.click();
  let last = performance.now();
  function draw(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const stride = 3.5 * dt / Math.max(1, Math.hypot(forward, right));
    const c = Math.cos(camera.rotation.y), s = Math.sin(camera.rotation.y);
    moveBody(feet, (right * c - forward * s) * stride, (-forward * c - right * s) * stride,
      dt, DEFAULT_MOTOR, level.collision.forPlayer);
    camera.position.set(feet.x, feet.y + 1.7, feet.z);
    camera.updateMatrixWorld();
    inspection.update(dt);
    level.update(now / 1000, dt, camera.position, false, camera);
    renderer.shadowMap.needsUpdate = true;
    level.renderShadows(renderer, camera);
    post.render(now / 1000);
    coords.textContent = camera.position.toArray().map(v => v.toFixed(2)).join('  ');
    requestAnimationFrame(draw);
  }
  nav.hidden = help.hidden = false;
  status.hidden = true;
  Object.assign(window, { freightStudy: { view, restore, level, renderer, camera } });
  requestAnimationFrame(draw);
}

start().catch(error => { status.textContent = String(error); console.error(error); });
