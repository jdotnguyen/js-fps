import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EXAMINE_OBJECTS } from '../data/examine/index.ts';
import { ExamineLogic } from '../game/examine/logic.ts';
import { buildExamineObject, disposeExamineTextures, loadExamineTextures, type ExamineModel, type ExamineTextures } from '../render/examine/build.ts';

/**
 * Examine objects sandbox, first cut (change `examine-objects` tasks 3.1-3.2; group 6 replaces the buttons with the real
 * controller): /sandbox/examine.html on a dev server. A dark corner of a room, the selected object held about 0.42 m in
 * front of a fixed camera with its own light, drag to turn it, a button per part that calls `ExamineLogic.act`, and the
 * wall behind lit or unlit.
 *   ?object=<id>   start with that object
 *   ?dist=<m>      hold distance (default 0.42)
 *   ?fov=<deg>     camera field of view (default the game's 80)
 *   ?y=<m>         how far below the eye line the object is held (default -0.035)
 */

const params = new URLSearchParams(location.search);
const HOLD = Number(params.get('dist') ?? 0.42);
const FOV = Number(params.get('fov') ?? 80);
const DROP = Number(params.get('y') ?? -0.035);

function room(scene: THREE.Scene): { wallLight: THREE.SpotLight; fill: THREE.HemisphereLight } {
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x5d636a, roughness: 0.85 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.9 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), wallMat);
  back.position.set(0.6, 2, -2.8);
  back.rotation.y = -0.5;
  const side = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), wallMat);
  side.position.set(-1.9, 2, -1.2);
  side.rotation.y = Math.PI / 2 - 0.5;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  // A pipe and a box so the lit wall has something on it.
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 16), new THREE.MeshStandardMaterial({ color: 0x7d858c, roughness: 0.4, metalness: 0.8 }));
  pipe.position.set(-0.3, 2, -2.4);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0x4a5a3a, roughness: 0.8 }));
  crate.position.set(0.9, 0.35, -2.1);
  crate.rotation.y = 0.4;
  scene.add(back, side, floor, pipe, crate);
  const wallLight = new THREE.SpotLight(0xffd6a0, 40, 9, 0.7, 0.6, 2);
  wallLight.position.set(1.4, 3.2, -0.6);
  wallLight.target.position.set(0, 1.4, -2.6);
  scene.add(wallLight, wallLight.target);
  const fill = new THREE.HemisphereLight(0x8090a0, 0x101214, 0.015);
  scene.add(fill);
  return { wallLight, fill };
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  scene.environmentIntensity = 0.12; // as the game (session.ts)
  env.dispose();
  pmrem.dispose();
  const { wallLight } = room(scene);

  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.02, 60);
  camera.position.set(0, 1.6, 0);
  scene.add(camera);
  const held = new THREE.Group();
  held.position.set(0, DROP, -HOLD);
  camera.add(held);
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });

  const textures: ExamineTextures = await loadExamineTextures('/', renderer.capabilities.getMaxAnisotropy());
  const ids = Object.keys(EXAMINE_OBJECTS);
  let model: ExamineModel | null = null;
  let logic: ExamineLogic | null = null;
  let lit = true;

  const panel = document.querySelector<HTMLElement>('#panel')!;
  const info = document.querySelector<HTMLElement>('#info')!;
  const render = (): void => {
    panel.textContent = '';
    const h = (text: string): void => {
      const e = document.createElement('h3');
      e.textContent = text;
      panel.append(e);
    };
    const button = (text: string, on: () => void, opts: { active?: boolean; disabled?: boolean } = {}): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = text;
      if (opts.active === true) b.className = 'on';
      b.disabled = opts.disabled === true;
      b.onclick = on;
      return b;
    };
    h('Object');
    for (const id of ids) panel.append(button(EXAMINE_OBJECTS[id]!.name, () => select(id), { active: model?.def.id === id }));
    if (model !== null && logic !== null) {
      h('Parts');
      for (const part of model.def.parts) {
        const row = document.createElement('div');
        row.className = 'row';
        const label = document.createElement('span');
        label.textContent = `${part.id} (${part.kind})`;
        row.append(label);
        if (part.kind === 'twist') {
          row.append(button('-', () => act(part.id, -1), { disabled: !logic.canAct(part.id) }));
          row.append(button('+', () => act(part.id, 1), { disabled: !logic.canAct(part.id) }));
        } else if (part.kind !== 'notice') {
          row.append(button('act', () => act(part.id, 1), { disabled: !logic.canAct(part.id) }));
        }
        const st = document.createElement('span');
        st.className = 'state';
        st.textContent = part.kind === 'notice' ? `${part.cone}°` : String(logic.state(part.id));
        row.append(st);
        panel.append(row);
      }
      panel.append(button('Solve', solve), button('Reset', reset), button('Front', () => setTurn(0, 0)));
    }
    h('Background');
    panel.append(button('Lit', () => setLit(true), { active: lit }), button('Unlit', () => setLit(false), { active: !lit }));
    info.textContent = model === null ? '' : `${model.def.name}: ${Math.round(model.triangles())} triangles${logic?.solved() === true ? ' - solved' : ''}  |  drag to turn`;
  };

  function select(id: string): void {
    if (model !== null) {
      held.remove(model.group);
      model.dispose();
    }
    model = buildExamineObject(id, textures);
    logic = new ExamineLogic(EXAMINE_OBJECTS[id]!);
    model.snap(logic);
    held.add(model.group);
    render();
  }
  function act(part: string, dir: 1 | -1): void {
    if (model === null || logic === null) return;
    const out = logic.act(part, dir);
    if (out.kind === 'pressed') model.pulse(part);
    render();
  }
  function solve(): void {
    if (logic === null) return;
    for (const step of logic.solvePath() ?? []) logic.act(step.part, step.dir);
    render();
  }
  function reset(): void {
    if (logic === null || model === null) return;
    logic.reset();
    model.snap(logic);
    render();
  }
  function setLit(on: boolean): void {
    lit = on;
    wallLight.visible = on;
    render();
  }
  /** Turn the object to a yaw (about camera up) then pitch (about camera right), degrees, from facing the camera. */
  function setTurn(yawDeg: number, pitchDeg: number, rollDeg = 0): void {
    if (model === null) return;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yawDeg));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(pitchDeg)));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(rollDeg)));
    model.object.quaternion.copy(q);
  }

  // Drag to turn: yaw about camera up, pitch about camera right (a free trackball).
  let drag: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('pointermove', (e) => {
    if (drag === null || model === null) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.008);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * 0.008));
    model.object.quaternion.premultiply(q);
  });

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    if (model !== null && logic !== null) model.animate(logic, dt);
    renderer.render(scene, camera);
  });

  select(ids.includes(params.get('object') ?? '') ? (params.get('object') as string) : (ids[0] as string));
  addEventListener('beforeunload', () => {
    model?.dispose();
    disposeExamineTextures(textures);
  });
  (window as unknown as Record<string, unknown>).examine = {
    ids,
    select,
    act,
    solve,
    reset,
    setLit,
    setTurn,
    model: () => model,
    logic: () => logic,
    ready: true,
  };
}

void boot();
