import * as THREE from 'three';
import '../ui/styles/base.css';
import keymapJson from '../data/keymap.json';
import difficultyJson from '../data/difficulty.json';
import { posesJson } from '../data/poseFiles.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { validateKeymap } from '../data/types/keymap.ts';
import { validateDifficultyTable } from '../data/types/difficulty.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { EventBus } from '../core/events.ts';
import { Input } from '../core/input.ts';
import { SIM_STEP } from '../core/loop.ts';
import { Rng } from '../core/rng.ts';
import { SettingsStore } from '../core/settings.ts';
import { validate } from '../core/validate.ts';
import { createRenderer } from '../render/renderer.ts';
import { Flashlight } from '../render/flashlight.ts';
import { Viewmodel } from '../render/viewmodel/viewmodel.ts';
import { loadWeaponModels } from '../render/viewmodel/glbWeapons.ts';
import { GoreSystem } from '../actors/gore.ts';
import { Interactions } from '../actors/interaction.ts';
import { Player, PLAYER_TUNING, type PlayerWorld } from '../actors/player.ts';
import { PLAYER_BODY_TUNING, PLAYER_EYE_NOD, PlayerBody } from '../actors/playerBody.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { CAST, type CastLook } from '../actors/castLooks.ts';
import { GILES, OKAFOR } from '../actors/squadLooks.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { sharedMotionProfiles } from '../actors/motionProfiles.ts';
import { CollisionWorld } from '../world/collision.ts';

/**
 * Body awareness sandbox (Episode 2 exploration): play in first person as a named character's body, to judge whether a
 * full-body first-person view holds up when you look down. It runs the game's own Player (movement, sprint, jump, look, the
 * eye nod) and Viewmodel (the floating arms and guns), and the game's own `PlayerBody` (src/actors/playerBody.ts) under the
 * camera, so what is tuned here is what the game plays. Its sliders write the shared tuning; the placement knobs `back`,
 * `backDown` and `anchor` and the head-bone camera are the sandbox's own experiments. Open /sandbox/body-awareness.html on
 * a dev server. `window.bodyAwareness` exposes the state, the player and the body.
 */

const DEG = Math.PI / 180;

/** `gun`: whether picking the body draws the pistol (Heins' part is played unarmed). */
const BODIES: ReadonlyArray<{ id: string; label: string; spec: CastLook; gun: boolean }> = [
  { id: 'jay', label: 'Jay', spec: CAST.jay!, gun: true },
  { id: 'heins', label: 'Heins', spec: CAST.heins!, gun: false },
  { id: 'priya', label: 'Priya', spec: CAST.priya!, gun: false },
  { id: 'voss', label: 'Voss', spec: CAST.voss!, gun: false },
  { id: 'giles', label: 'Giles', spec: GILES, gun: true },
  { id: 'okafor', label: 'Okafor', spec: OKAFOR, gun: true },
];

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const round = (v: number, step: number): number => Math.round(v / step) * step;

function gridTexture(): THREE.CanvasTexture {
  // A 1 m deck-plate grid with a faint 25 cm subgrid, so feet sliding against the floor is easy to see.
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a5058';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#5a616a';
  g.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(i * 64, 0);
    g.lineTo(i * 64, 256);
    g.moveTo(0, i * 64);
    g.lineTo(256, i * 64);
    g.stroke();
  }
  g.strokeStyle = '#272b30';
  g.lineWidth = 6;
  g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const events = new EventBus();
  const settings = new SettingsStore(events);
  const poses = new PoseLibrary(loadPoseFile(posesJson));
  const renderer = createRenderer(canvas, settings.get());
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050607);
  const camera = new THREE.PerspectiveCamera(settings.get().fov, innerWidth / innerHeight, 0.05, 120);
  scene.add(camera);
  const input = new Input(canvas, validate(validateKeymap, keymapJson, 'data/keymap.json'), events);
  canvas.addEventListener('click', () => input.requestLock());
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // ---- Room: a 16 x 16 m deck with walls, a few crates and a low step to jump on.
  const world = new CollisionWorld();
  const mat = (color: number, roughness = 0.8, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const box = (min: [number, number, number], max: [number, number, number], m: THREE.Material): void => {
    const size = new THREE.Vector3(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), m);
    mesh.position.set((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    world.add({ min, max }, 'static', 'metal');
  };
  const R = 8;
  const H = 3.2;
  const floorTex = gridTexture();
  floorTex.repeat.set(2 * R, 2 * R);
  box([-R, -0.2, -R], [R, 0, R], new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6, metalness: 0.4 }));
  const wall = mat(0x6b7178);
  box([-R - 0.2, 0, -R], [-R, H, R], wall);
  box([R, 0, -R], [R + 0.2, H, R], wall);
  box([-R, 0, -R - 0.2], [R, H, -R], wall);
  box([-R, 0, R], [R, H, R + 0.2], wall);
  box([-R, H, -R], [R, H + 0.2, R], mat(0x3a3f45));
  const crate = mat(0x6a5530, 0.7, 0.1);
  box([-4, 0, -4], [-3, 0.9, -3], crate);
  box([3, 0, -5], [4.2, 1.2, -3.8], crate);
  box([-1.5, 0, -6.5], [1.5, 0.25, -5.5], mat(0x3c4650, 0.45, 0.6));
  box([5, 0, 2], [6, 2.2, 2.4], mat(0x2b3138, 0.6, 0.5));
  const playerWorld: PlayerWorld = { colliders: world, surfaceAt: () => 'metal' };

  // ---- Light: even and dim enough for the flashlight to matter.
  const hemi = new THREE.HemisphereLight(0xb8c4d0, 0x1a1d20, 1);
  scene.add(hemi);
  const lamps = [new THREE.PointLight(0xfff1dc, 8, 12, 2), new THREE.PointLight(0xdfe8f0, 8, 12, 2)];
  lamps[0]!.position.set(-3, H - 0.3, -2);
  lamps[1]!.position.set(3, H - 0.3, 3);
  lamps[0]!.castShadow = true;
  scene.add(...lamps);
  const setRoomLight = (v: number): void => {
    hemi.intensity = 1.4 * v;
    for (const l of lamps) l.intensity = 10 * v;
  };

  // ---- Player, flashlight and the viewmodel: the game's own.
  const difficulties = validate(validateDifficultyTable, difficultyJson, 'data/difficulty.json');
  const flashlight = new Flashlight(scene, camera);
  const interactions = new Interactions();
  const player = new Player({
    camera,
    input,
    events,
    settings: () => settings.get(),
    flashlight,
    interactions,
    difficulty: () => difficulties.standard,
    world: playerWorld,
  });
  player.reset();
  player.placeAtEye(new THREE.Vector3(0, PLAYER_TUNING.eyeHeight, 4), 0, 0);

  const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'));
  const profiles = sharedMotionProfiles();
  const [, , weaponModels] = await Promise.all([
    bodyModels.load(import.meta.env.BASE_URL),
    loadSharedMocapLibrary().then((lib) => loadMocapPacks(lib, Object.keys(profiles.profiles))),
    loadWeaponModels(),
  ]);

  const state = {
    body: 'jay',
    showBody: true,
    gun: true,
    hideHead: true,
    hideArmsWithGun: true,
    thirdPerson: false,
    /** 'game': the camera at the player's eye (1.7 m); 'head': the camera rides the body's head bone. */
    camera: 'game' as 'game' | 'head',
    /** Body pushed back behind the camera (m): `back` always, plus `backDown` more when looking straight down. */
    back: -0.06,
    backDown: 0,
    /** 0: the body stands at the player's feet (offset by `back`); 1: it is moved so its neck bone sits `neckBack` behind the eye. */
    anchor: 1,
    /** Added to the camera height (m): her eyes are lower than the game's 1.7 m eye. */
    eyeOffset: 0,
    roomLight: 1,
    paused: false,
  };
  setRoomLight(state.roomLight);

  const viewmodel = new Viewmodel({
    scene,
    camera,
    input,
    player,
    events,
    models: weaponModels,
    enabled: () => state.gun && !state.thirdPerson && !state.paused,
    visible: () => state.gun && !state.thirdPerson,
    armed: () => state.gun,
    reducedMotion: () => settings.get().reducedMotion,
  });

  // ---- The body.
  const gore = new GoreSystem(new Rng('body-awareness-gore'));
  scene.add(gore.group);
  // The game's tuning, shared by every body the sandbox builds; the sliders write it.
  const tuning = { ...PLAYER_BODY_TUNING };
  // The game's eye nod (Player.eyeNod, player-body-in-game D3); the "neck pivot" slider writes it.
  player.eyeNod = PLAYER_EYE_NOD;
  let body: PlayerBody | null = null;
  const buildBody = (id: string): void => {
    body?.dispose();
    const def = BODIES.find((b) => b.id === id) ?? BODIES[0]!;
    state.gun = def.gun;
    body = new PlayerBody(def.spec, { poses, gore, bodyModels }, tuning);
    scene.add(body.group);
  };
  buildBody(state.body);

  const fwd = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const driveBody = (pb: PlayerBody, dt: number): void => {
    // The sandbox's own placement knob: pushed back as the view tips down, before the neck anchor.
    const down = THREE.MathUtils.clamp(-player.pitch / (Math.PI / 2), 0, 1);
    pb.update(dt, {
      x: player.body.x,
      y: player.body.y,
      z: player.body.z,
      vx: player.velocity.x,
      vz: player.velocity.y,
      grounded: player.body.grounded,
      yaw: player.yaw,
      firstPerson: state.hideHead && !state.thirdPerson,
      armsHidden: state.hideArmsWithGun && state.gun,
      shown: state.showBody,
      back: state.back + state.backDown * down,
      anchor: state.anchor,
    });
  };

  const placeCamera = (pb: PlayerBody): void => {
    const h = pb.humanoid;
    if (state.camera === 'game' && !state.thirdPerson) camera.position.y += state.eyeOffset;
    if (state.camera === 'head' && !state.thirdPerson) {
      h.group.updateMatrixWorld(true);
      h.jointWorld('head', tmp);
      fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      camera.position.copy(tmp).addScaledVector(fwd, 0.1);
      camera.position.y += 0.09;
    }
    if (state.thirdPerson) {
      // Orbit behind and above, looking at the chest, so the placement and the hidden parts can be seen from outside.
      const target = tmp.set(player.body.x, player.body.y + 1.2, player.body.z);
      const dir = player.viewDirection(new THREE.Vector3());
      camera.position.copy(target).addScaledVector(dir, -2.6);
      camera.position.y = Math.max(0.3, camera.position.y + 0.4);
      camera.lookAt(target);
    }
  };

  // ---- UI
  const panel = document.querySelector<HTMLDivElement>('#panel')!;
  const slider = (id: string, label: string, min: number, max: number, step: number, value: number): string =>
    `<label>${label} <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><span id="${id}V">${value}</span></label>`;
  panel.innerHTML = `
    <b>Body awareness</b>
    <label>Body <select id="body">${BODIES.map((b) => `<option value="${b.id}">${b.label}</option>`).join('')}</select></label>
    <label><input id="showBody" type="checkbox" checked> show the body (B)</label>
    <label><input id="gun" type="checkbox"${state.gun ? ' checked' : ''}> gun out (G)</label>
    <label><input id="hideHead" type="checkbox" checked> hide the head (H)</label>
    <label><input id="hideArms" type="checkbox" checked> hide the body's arms while the gun is out</label>
    <label><input id="third" type="checkbox"> third person (T)</label>
    <label>Camera <select id="cam"><option value="game">player eye (1.7 m, game)</option><option value="head">rides the head bone</option></select></label>
    <h4>Placement</h4>
    ${slider('back', 'back (negative: forward)', -0.3, 0.3, 0.01, state.back)}
    ${slider('backDown', 'back, looking down', 0, 0.5, 0.01, state.backDown)}
    ${slider('anchor', 'neck anchor (0 feet, 1 neck)', 0, 1, 0.05, state.anchor)}
    ${slider('neckBack', 'neck behind the eye', -0.1, 0.3, 0.01, tuning.neckBack)}
    ${slider('neck', 'neck pivot', 0, 0.3, 0.01, player.eyeNod)}
    ${slider('eyeOffset', 'eye height offset', -0.25, 0.1, 0.01, state.eyeOffset)}
    <h4>Turning (the game's tuning)</h4>
    ${slider('maxTwist', 'leg twist max (0: legs face the view)', 0, 90, 5, round(tuning.maxTwist / DEG, 5))}
    ${slider('backpedal', 'backpedal past', 90, 180, 5, round(tuning.backpedal / DEG, 5))}
    ${slider('idleTwist', 'turn in place after', 10, 90, 5, round(tuning.idleTwist / DEG, 5))}
    ${slider('idleTurnRate', 'turn in place rate (rad/s)', 1, 10, 0.5, tuning.idleTurnRate)}
    ${slider('maxLag', 'view past body max', 30, 120, 5, round(tuning.maxLag / DEG, 5))}
    <h4>Light</h4>
    ${slider('room', 'room light', 0, 1.5, 0.05, state.roomLight)}
    <div id="readout"></div>`;
  const $ = <T extends HTMLElement>(id: string): T => panel.querySelector<T>(`#${id}`)!;
  const check = (id: string, key: 'showBody' | 'gun' | 'hideHead' | 'hideArmsWithGun' | 'thirdPerson'): void => {
    $<HTMLInputElement>(id).onchange = (e) => (state[key] = (e.target as HTMLInputElement).checked);
  };
  check('showBody', 'showBody');
  check('gun', 'gun');
  check('hideHead', 'hideHead');
  check('hideArms', 'hideArmsWithGun');
  check('third', 'thirdPerson');
  const range = (id: string, apply: (v: number) => void): void => {
    $<HTMLInputElement>(id).oninput = (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      $(`${id}V`).textContent = String(v);
      apply(v);
    };
  };
  range('back', (v) => (state.back = v));
  range('backDown', (v) => (state.backDown = v));
  range('neck', (v) => (player.eyeNod = v));
  range('anchor', (v) => (state.anchor = v));
  range('neckBack', (v) => (tuning.neckBack = v));
  range('eyeOffset', (v) => (state.eyeOffset = v));
  range('maxTwist', (v) => (tuning.maxTwist = v * DEG));
  range('backpedal', (v) => (tuning.backpedal = v * DEG));
  range('idleTwist', (v) => (tuning.idleTwist = v * DEG));
  range('idleTurnRate', (v) => (tuning.idleTurnRate = v));
  range('maxLag', (v) => (tuning.maxLag = v * DEG));
  range('room', (v) => setRoomLight((state.roomLight = v)));
  $<HTMLSelectElement>('body').onchange = (e) => {
    buildBody((state.body = (e.target as HTMLSelectElement).value));
    $<HTMLInputElement>('gun').checked = state.gun;
  };
  $<HTMLSelectElement>('cam').onchange = (e) => (state.camera = (e.target as HTMLSelectElement).value as 'game' | 'head');
  // Sandbox keys (none of them is bound in the game's keymap).
  const toggles: Record<string, ['showBody' | 'gun' | 'hideHead' | 'thirdPerson', string] | undefined> = {
    KeyB: ['showBody', 'showBody'],
    KeyG: ['gun', 'gun'],
    KeyH: ['hideHead', 'hideHead'],
    KeyT: ['thirdPerson', 'third'],
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') state.paused = !state.paused;
    const t = toggles[e.code];
    if (!t) return;
    state[t[0]] = !state[t[0]];
    $<HTMLInputElement>(t[1]).checked = state[t[0]];
  });

  const readout = $('readout');
  let readoutT = 0;
  const writeReadout = (pb: PlayerBody): void => {
    const h = pb.humanoid;
    const speed = Math.hypot(player.velocity.x, player.velocity.y);
    const rel = speed > 0.25 ? wrap(Math.atan2(-player.velocity.x, -player.velocity.y) - player.yaw) : 0;
    h.group.updateMatrixWorld(true);
    const head = h.jointWorld('head', new THREE.Vector3());
    const chest = h.jointWorld('chest', new THREE.Vector3());
    readout.textContent = [
      `body       ${state.body} (${h.modelId ?? 'procedural'}), ${h.triangles} tris`,
      `head bone  ${(head.y - player.body.y).toFixed(2)} m above the feet`,
      `camera     ${(camera.position.y - player.body.y).toFixed(2)} m (${state.camera})`,
      `cam-chest  ${camera.position.distanceTo(chest).toFixed(2)} m`,
      `neck ahead ${pb.neckAhead.toFixed(2)} m of the eye, before the anchor`,
      `speed      ${speed.toFixed(2)} m/s${player.sprinting ? ' (sprint)' : ''}`,
      `move dir   ${(rel / DEG).toFixed(0)} deg from the view`,
      `view-body  ${(pb.lag / DEG).toFixed(0)} deg${pb.turningInPlace ? ' (turning in place)' : ''}`,
      `backward   ${h.backward}`,
      `pitch      ${(player.pitch / DEG).toFixed(0)} deg`,
    ].join('\n');
  };

  // ---- Loop: the player at the game's fixed step, the body, camera and viewmodel per frame.
  let last = performance.now();
  let acc = 0;
  const frame = (now: number): void => {
    const frameDt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const dt = state.paused ? 0 : frameDt;
    acc += dt;
    let steps = 0;
    while (acc >= SIM_STEP && steps < 5) {
      player.update(SIM_STEP);
      input.endStep();
      acc -= SIM_STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    player.look(frameDt);
    player.applyCamera(frameDt);
    const h = body!;
    if (dt > 0) driveBody(h, dt);
    placeCamera(h);
    viewmodel.update(dt);
    flashlight.update(frameDt);
    gore.update(dt);
    readoutT -= frameDt;
    if (readoutT <= 0) {
      readoutT = 0.1;
      writeReadout(h);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  (window as unknown as { bodyAwareness: unknown }).bodyAwareness = {
    state,
    tuning,
    player,
    get body() {
      return body?.humanoid;
    },
    get playerBody() {
      return body;
    },
    camera,
    viewmodel,
  };
}

void boot();
