import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { posesJson } from '../data/poseFiles.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { turnedBodies } from '../data/turnedBodies.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { castSpec } from '../actors/castLooks.ts';
import { GoreSystem } from '../actors/gore.ts';
import { Humanoid } from '../actors/humanoid.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { Rng } from '../core/rng.ts';
import { validate } from '../core/validate.ts';
import { Flashlight } from '../render/flashlight.ts';
import { CollisionWorld } from '../world/collision.ts';

/**
 * The review page for Priya's turned bodies (openspec ep04-priya-blade-arm, design D6; ep04-priya-torn-chest, D8;
 * ep04-priya-head, D10): /sandbox/priya-turned.html, dev server only. One stage, the first two or all three side by side, stand
 * between her normal self and the blade creature, close up or whole, under a neutral light or under the dim lamp and the
 * player's flashlight she will be met by.
 *   ?stage=arm|chest|head|both|all   ?light=dim   ?view=shoulder|chest|head   ?hits   ?speed=0.25
 *   window.priyaTurned: stage(name) / move(v) / turn(side) / slash() / hold(pose) / sever() / behead() / cloud(seconds) / fresh() / light(name) /
 *   view(name) / shoulder(angle, up, dist) / chest(angle, up, dist) / head(angle, up, dist) / circle(on) / hits(on) / pause(on) / step(frames) /
 *   speed(x) / snap(frames) / sheet(opts)
 * With several stages up, they move, turn and slash together; the cameras, `sever` and `behead` follow the furthest gone.
 */

const FLOOR = 0x2a2f36;
/** Poses the arm can be held in, to look at the join under strain. */
const HOLDS: Record<string, string | null> = {
  stance: null,
  'hold wind-up': 'priya_blade_windup',
  'hold strike': 'priya_blade_strike',
  'raise to side limit': 'sandbox_reach_side',
  'raise to front limit': 'sandbox_reach_forward',
};
const LIGHTS = ['neutral', 'dim'] as const;
type LightName = (typeof LIGHTS)[number];
interface StageDef {
  model: string;
  x: number;
  beside: ReadonlyArray<{ model: string; x: number }>;
  normal: number;
  creature: number;
}
/** What each choice of stage puts on the page: the body the cameras follow, those beside it, and where everyone stands (x, m). */
const STAGES = {
  arm: { model: 'priya_arm', beside: [], x: 0, normal: -1.5, creature: 1.7 },
  chest: { model: 'priya_chest', beside: [], x: 0, normal: -1.5, creature: 1.7 },
  head: { model: 'priya_head', beside: [], x: 0, normal: -1.5, creature: 1.7 },
  both: { model: 'priya_chest', beside: [{ model: 'priya_arm', x: -0.75 }], x: 0.65, normal: -2.1, creature: 2.4 },
  all: { model: 'priya_head', beside: [{ model: 'priya_chest', x: 0 }, { model: 'priya_arm', x: -1.3 }], x: 1.3, normal: -2.6, creature: 3 },
} as const satisfies Record<string, StageDef>;
type StageName = keyof typeof STAGES;
/** How long the eye takes to cloud unless told otherwise (s). */
const CLOUD = 1.5;

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const panel = document.querySelector<HTMLDivElement>('#panel')!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  // The game's grade (render/post.ts), without its effects.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const background = new THREE.Color();
  scene.background = background;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.02, 80);

  // --- lights
  const neutral = new THREE.Group();
  neutral.add(new THREE.HemisphereLight(0xdde6ee, 0x22262a, 1.2));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.2);
  key.position.set(3, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.01;
  key.shadow.camera.left = key.shadow.camera.bottom = -5;
  key.shadow.camera.right = key.shadow.camera.top = 5;
  neutral.add(key);
  scene.add(neutral);
  const lamp = new THREE.PointLight(0xffc890, 7, 9, 2);
  lamp.position.set(1.5, 2.6, 1.7);
  scene.add(lamp);
  const flashlight = new Flashlight(scene, camera);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(24, 48, 0x5d6b78, 0x3a434d);
  grid.position.y = 0.001;
  scene.add(grid);

  const orbit = new OrbitControls(camera, canvas);

  // --- the three bodies
  const table = validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts');
  const bodyModels = new BodyModelLibrary({ priya: table['priya']!, necromorph: table['necromorph']! });
  await Promise.all([bodyModels.load(import.meta.env.BASE_URL), loadSharedMocapLibrary().then((lib) => loadMocapPacks(lib, ['priya']))]);
  const gore = new GoreSystem(new Rng('priya-turned-sandbox'));
  scene.add(gore.group);
  // The limits a blade arm can be posed to (docs/blade-creature.md): 140 degrees out to the side, 100 forward.
  const reach = {
    sandbox_reach_side: { joints: { shoulder_L: [0, 0, -10], upperArm_L: [0, 0, -130] } },
    sandbox_reach_forward: { joints: { upperArm_L: [100, 0, 0] } },
  };
  const ctx = { poses: new PoseLibrary(loadPoseFile({ ...posesJson, poses: { ...posesJson.poses, ...reach } })), gore, bodyModels, colliders: new CollisionWorld() };
  const make = (look: string, seed: string, model: string, x: number): Humanoid => {
    const h = new Humanoid({ ...castSpec(look, seed), role: 'npc', pose: 'idle', model }, ctx);
    h.group.position.set(x, 0, 0);
    h.setHeading(Math.PI); // face the front camera (bodies face -Z)
    scene.add(h.group);
    return h;
  };
  const wanted = params.get('stage') ?? 'arm';
  let stage: StageName = wanted in STAGES ? (wanted as StageName) : 'arm';
  const makeTurned = (): Humanoid => make('priya', 'sandbox-priya-turned', STAGES[stage].model, STAGES[stage].x);
  const makeBeside = (): Humanoid[] => STAGES[stage].beside.map((b) => make('priya', 'sandbox-priya-turned', b.model, b.x));
  let turned = makeTurned();
  let beside = makeBeside();
  /** Her turned bodies on the page, the one the cameras follow first. */
  const stages = (): Humanoid[] => [turned, ...beside];
  const figures = (): Array<[string, Humanoid]> => [['Priya', normal], ...stages().map((h): [string, Humanoid] => [`turned (${h.modelId})`, h]), ['blade creature', creature]];
  const normal = make('priya', 'sandbox-priya', 'priya', STAGES[stage].normal);
  const creature = make('lab_creature', 'sandbox-creature', 'necromorph', STAGES[stage].creature);

  // --- state
  let paused = false;
  let stepFrames = 0;
  let speed = Number(params.get('speed') ?? 1);
  let ground = 0;
  let turnTo: number | null = null;
  let circling = false;
  let follow = false;
  let light: LightName = 'neutral';

  const setLight = (name: LightName): void => {
    light = name;
    const dim = name === 'dim';
    neutral.visible = !dim;
    lamp.visible = dim;
    flashlight.on = dim;
    scene.environmentIntensity = dim ? 0.04 : 0.6;
    background.setHex(dim ? 0x040506 : 0x15181c);
    grid.visible = !dim;
    flashlight.update(1);
    for (let i = 0; i < 30; i++) flashlight.update(1 / 30);
  };
  const beam = new THREE.Vector3();
  flashlight.setRangeProbe(() => {
    camera.getWorldDirection(beam);
    let near: number | null = null;
    for (const [, h] of figures()) {
      const hit = h.raycast(camera.position, beam, near ?? 12);
      if (hit) near = hit.distance;
    }
    return near;
  });
  let hits = false;
  const showHits = (on: boolean): void => {
    hits = on;
    for (const [, h] of figures()) h.showHitboxes(on);
  };

  // --- camera
  const VIEWS: Record<string, readonly [number, number, number, number, number, number]> = {
    front: [0, 1.5, 5.2, 0, 0.95, 0],
    'her, 3 m': [0, 1.5, 3, 0, 0.9, 0],
    left: [3.2, 1.3, 0.2, 0, 0.9, 0],
    back: [0, 1.5, -3, 0, 0.9, 0],
  };
  const joint = new THREE.Vector3();
  const last3 = new THREE.Vector3();
  const aimShoulder = (): THREE.Vector3 => turned.jointWorld('upperArm_L', joint);
  const offsets = bodyModels.get('priya')!.jointOffsets;
  const chestRest = ([0, 1, 2] as const).map((k) => (['root', 'pelvis', 'spine', 'chest'] as const).reduce((sum, j) => sum + offsets[j][k], 0)) as [number, number, number];
  /** The middle of the opening, on either stage: where it is at rest, carried by her chest. */
  const aimChest = (): THREE.Vector3 => {
    const o = turnedBodies['priya_chest']!.opening!;
    const a = THREE.MathUtils.degToRad(o.angle);
    const [x, y, z] = chestRest;
    return turned.group.getObjectByName('chest')!.localToWorld(joint.set(-Math.sin(a) * 0.13 - x, o.y - y, -Math.cos(a) * 0.13 - z));
  };
  /** The middle of her skull, whichever she has. */
  const aimHead = (): THREE.Vector3 => {
    const ahead = turned.modelId === 'priya_head' ? -0.03 : -0.02;
    return turned.group.getObjectByName('head')!.localToWorld(joint.set(0, turned.modelId === 'priya_head' ? 0.02 : 0.06, ahead));
  };
  let aim = aimShoulder;
  /** The close cameras: `angle` degrees round their point from her front, `up` degrees above it, `dist` m away. */
  const shoulder = (angle = 60, up = 10, dist = 0.6): void => close(aimShoulder, angle, up, dist);
  const chest = (angle = 45, up = 5, dist = 0.6): void => close(aimChest, angle, up, dist);
  const head = (angle = 35, up = 5, dist = 0.6): void => close(aimHead, angle, up, dist);
  const close = (point: () => THREE.Vector3, angle: number, up: number, dist: number): void => {
    follow = true;
    aim = point;
    const at = aim();
    last3.copy(at);
    // From her front (the way she faces), turning toward her left.
    const a = turned.heading + THREE.MathUtils.degToRad(angle);
    const u = THREE.MathUtils.degToRad(up);
    orbit.target.copy(at);
    camera.position.set(at.x - Math.sin(a) * Math.cos(u) * dist, at.y + Math.sin(u) * dist, at.z - Math.cos(a) * Math.cos(u) * dist);
    orbit.update();
  };
  const view = (name: string): void => {
    if (name === 'shoulder') return shoulder();
    if (name === 'chest') return chest();
    if (name === 'head') return head();
    const v = VIEWS[name] ?? VIEWS['front']!;
    follow = false;
    camera.position.set(v[0], v[1], v[2]);
    orbit.target.set(v[3], v[4], v[5]);
    orbit.update();
  };

  // --- panel
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, parent: HTMLElement = panel): HTMLElementTagNameMap[K] => {
    const e = Object.assign(document.createElement(tag), props);
    parent.appendChild(e);
    return e;
  };
  const button = (label: string, fn: () => void): HTMLButtonElement => {
    const b = el('button', { textContent: label });
    b.addEventListener('click', fn);
    return b;
  };
  const toggle = (label: string, on: boolean, fn: (on: boolean) => void): HTMLButtonElement => {
    const b = button(label, () => {
      b.classList.toggle('on');
      fn(b.classList.contains('on'));
    });
    b.classList.toggle('on', on);
    return b;
  };
  el('h3', { textContent: 'Priya, turned' });
  el('div', { textContent: 'drag to orbit · wheel to zoom · right-drag to pan' });
  el('h3', { textContent: 'Stage' });
  const stageButtons = new Map<StageName, HTMLButtonElement>();
  const setStage = (name: StageName): void => {
    stage = name;
    fresh();
  };
  for (const [name, label] of [['arm', '1: the arm'], ['chest', '2: the chest'], ['head', '3: the head'], ['both', '1 and 2'], ['all', 'all three']] as const) stageButtons.set(name, button(label, () => setStage(name)));
  const markStage = (): void => stageButtons.forEach((b, name) => b.classList.toggle('on', name === stage));
  markStage();
  el('h3', { textContent: 'Light' });
  for (const name of LIGHTS) button(name === 'dim' ? 'dim lamp + flashlight' : name, () => setLight(name));
  el('h3', { textContent: 'View' });
  for (const name of Object.keys(VIEWS)) button(name, () => view(name));
  button('shoulder', () => view('shoulder'));
  button('chest', () => view('chest'));
  button('head', () => view('head'));
  toggle('circle', false, (on) => (circling = on));
  el('h3', { textContent: 'Move' });
  const move = (v: number): void => {
    turnTo = null;
    ground = v;
  };
  /** Turn on the spot through 180 degrees, to her left (1) or her right (-1). */
  const turn = (side: 1 | -1 = 1): void => {
    ground = 0;
    turnTo = turned.heading + side * (Math.PI - 0.02);
  };
  for (const [label, v] of [['stand', 0], ['walk 0.8', 0.8], ['walk 1.6', 1.6]] as const) button(label, () => move(v));
  button('turn 180 left', () => turn(1));
  button('turn 180 right', () => turn(-1));
  /** Shoot the middle of the drawn forearm until the arm comes off; returns what each shot hit. */
  const sever = (): string[] => {
    const from = new THREE.Vector3();
    const at = new THREE.Vector3();
    const struck: string[] = [];
    for (let i = 0; i < 40 && turned.limbAttached('L', true); i++) {
      turned.jointWorld('foreArm_L', at).lerp(turned.jointWorld('hand_L', from), 0.5);
      // From in front of her and a little to her left.
      const a = turned.heading + 0.5;
      from.set(at.x - Math.sin(a) * 2, at.y + 0.1, at.z - Math.cos(a) * 2);
      const aim = at.clone().sub(from).normalize();
      const hit = turned.raycast(from, aim, 5);
      struck.push(hit?.region ?? 'miss');
      if (hit) turned.applyHit(hit, 12, aim);
    }
    return struck;
  };
  /** Shoot her in the head from in front until it comes off; returns what each shot hit. */
  const behead = (): string[] => {
    const at = new THREE.Vector3();
    const struck: string[] = [];
    for (let i = 0; i < 60 && turned.group.getObjectByName('head')!.scale.x > 0.5; i++) {
      at.copy(aimHead());
      const from = at.clone().add(new THREE.Vector3(-Math.sin(turned.heading) * 2, 0, -Math.cos(turned.heading) * 2));
      const aim = at.clone().sub(from).normalize();
      const hit = turned.raycast(from, aim, 5);
      struck.push(hit?.region ?? 'miss');
      if (hit) turned.applyHit(hit, 12, aim);
    }
    return struck;
  };
  /** New bodies for the stage chosen, facing as the last did. */
  const fresh = (): void => {
    const old = stages();
    turned = makeTurned();
    beside = makeBeside();
    for (const h of stages()) {
      h.setHeading(old[0]!.heading);
      h.showHitboxes(hits);
    }
    for (const h of old) {
      scene.remove(h.group);
      h.dispose();
    }
    normal.group.position.x = STAGES[stage].normal;
    creature.group.position.x = STAGES[stage].creature;
    markStage();
  };
  const slash = (): void => stages().forEach((h) => h.strike('L'));
  /** Hold the blade arm in a pose by name (`priya_blade_windup`, `sandbox_reach_side`...), or null for the stance. */
  const hold = (pose: string | null): void => stages().forEach((h) => h.bladeArm?.hold(pose));
  el('h3', { textContent: 'Blade arm' });
  button('slash', () => slash());
  button('shoot it off', () => sever());
  button('shoot her head off', () => behead());
  button('new body', () => fresh());
  for (const [label, pose] of Object.entries(HOLDS)) button(label, () => hold(pose));
  el('h3', { textContent: 'Her right eye' });
  let cloudTime = CLOUD;
  /** Cloud the right eye of every stage that still has it, over `seconds` (0 = at once); "new body" brings it back. */
  const cloud = (seconds = cloudTime): boolean => stages().map((h) => h.cloudEye('R', seconds)).some(Boolean);
  button('cloud the eye', () => cloud());
  const timeButtons = [0, 1, CLOUD, 2.5].map((s) => {
    const b = button(s === 0 ? 'at once' : `${s} s`, () => {
      cloudTime = s;
      markTime();
    });
    return [s, b] as const;
  });
  const markTime = (): void => timeButtons.forEach(([s, b]) => b.classList.toggle('on', s === cloudTime));
  markTime();
  el('h3', { textContent: 'Time' });
  toggle('pause', false, (on) => (paused = on));
  button('step', () => (stepFrames += 1));
  for (const s of [0.25, 0.5, 1]) button(`${s}x`, () => (speed = s));
  el('h3', { textContent: 'Show' });
  toggle('hit shapes', params.has('hits'), showHits);
  el('h3', { textContent: 'Readout' });
  const readout = el('div', { id: 'readout' });
  const tip = new THREE.Vector3();
  const updateReadout = (): void => {
    const lines = figures().map(([label, h]) => `${label}: ${h.triangles} triangles`);
    readout.textContent = `${light}, ${paused ? 'paused' : `${speed}x`}\n${lines.join('\n')}\nblade tip ${(turned.bladePoint('L', 1, tip).y * 100).toFixed(1)} cm above the floor`;
  };

  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  // --- time
  const dir = new THREE.Vector3();
  const advance = (dt: number): void => {
    for (const [, h] of figures()) {
      if (turnTo !== null) {
        h.steer(dir.set(-Math.sin(turnTo), 0, -Math.cos(turnTo)), dt, { maxSpeed: 0 });
        continue;
      }
      const want = ground > 0 ? dir.set(-Math.sin(h.heading), 0, -Math.cos(h.heading)) : null;
      h.group.position.addScaledVector(h.steer(want, dt, { maxSpeed: ground }), dt);
      // Loop the walk over the same 8 m of floor.
      if (h.group.position.z > 4) h.group.position.z -= 8;
      if (h.group.position.z < -4) h.group.position.z += 8;
    }
    for (const [, h] of figures()) h.update(dt, camera.position);
    gore.update(dt);
    if (follow) {
      const at = aim();
      camera.position.add(at).sub(last3);
      orbit.target.copy(at);
      last3.copy(at);
    }
  };
  const draw = (cam: THREE.Camera = camera): void => {
    renderer.render(scene, cam);
  };
  let last = performance.now();
  let readoutT = 0;
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) advance(dt * speed);
    else if (stepFrames > 0) {
      stepFrames--;
      advance(1 / 60);
    }
    if (circling) {
      camera.position.sub(orbit.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.5).add(orbit.target);
    }
    orbit.update();
    flashlight.update(dt);
    draw();
    readoutT -= dt;
    if (readoutT <= 0) {
      readoutT = 0.25;
      updateReadout();
    }
    requestAnimationFrame(frame);
  };

  for (let i = 0; i < 30; i++) advance(1 / 60);
  setLight(params.get('light') === 'dim' ? 'dim' : 'neutral');
  view(params.get('view') ?? 'front');
  if (params.has('hits')) showHits(true);
  requestAnimationFrame(frame);

  (window as unknown as { priyaTurned: unknown }).priyaTurned = {
    get turned() {
      return turned;
    },
    normal,
    creature,
    camera,
    scene,
    move,
    turn,
    get beside() {
      return beside[0] ?? null;
    },
    stages,
    stage: setStage,
    slash,
    sever,
    behead,
    cloud,
    fresh,
    hold,
    light: setLight,
    view,
    shoulder,
    chest,
    head,
    circle: (on = true) => (circling = on),
    hits: showHits,
    pause: (on = true) => (paused = on),
    step: (frames = 1) => (stepFrames += frames),
    speed: (x: number) => (speed = x),
    /** Advance `frames` at 1/60 s and return the picture as a JPEG data URL (works in a hidden or headless page). */
    snap: (frames = 0): string => {
      for (let i = 0; i < frames; i++) advance(1 / 60);
      orbit.update();
      for (let i = 0; i < 20; i++) flashlight.update(1 / 30);
      draw();
      return canvas.toDataURL('image/jpeg', 0.9);
    },
    /** The picture as the camera stands, without the orbit control. */
    raw: (): string => {
      draw();
      return canvas.toDataURL('image/jpeg', 0.9);
    },
    /** A contact sheet of her: `tiles` frames, `every` frames apart, each from a camera that follows her (`side`, `front`, `back`). */
    sheet: (opts: { tiles?: number; every?: number; cols?: number; view?: 'left' | 'right' | 'front' | 'back'; dist?: number; size?: [number, number] } = {}): string => {
      const tiles = opts.tiles ?? 12;
      const cols = opts.cols ?? 6;
      const [w, h] = opts.size ?? [1600, 1000];
      const tw = Math.floor(w / cols);
      const th = Math.floor(h / Math.ceil(tiles / cols));
      for (const [, h] of figures()) h.group.visible = h === turned;
      const cam = new THREE.PerspectiveCamera(32, tw / th, 0.05, 80);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      renderer.setScissorTest(true);
      const yaw = { front: 0, left: Math.PI / 2, back: Math.PI, right: -Math.PI / 2 }[opts.view ?? 'front'];
      for (let i = 0; i < tiles; i++) {
        if (i > 0) for (let k = 0; k < (opts.every ?? 4); k++) advance(1 / 60);
        const p = turned.group.position;
        const a = Math.PI + yaw; // the way she faced at the start, so a turn shows
        const d = opts.dist ?? 3.6;
        cam.position.set(p.x - Math.sin(a) * d, 1.1, p.z - Math.cos(a) * d);
        cam.lookAt(p.x, 0.95, p.z);
        const x = (i % cols) * tw;
        const y = h - (Math.floor(i / cols) + 1) * th;
        renderer.setViewport(x, y, tw, th);
        renderer.setScissor(x, y, tw, th);
        draw(cam);
      }
      const url = canvas.toDataURL('image/jpeg', 0.9);
      renderer.setScissorTest(false);
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      for (const [, h] of figures()) h.group.visible = true;
      resize();
      return url;
    },
  };
}

boot().catch((e: unknown) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:absolute;top:0;left:320px">${String(e)}</pre>`);
});
