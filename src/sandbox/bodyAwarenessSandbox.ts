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
import { Humanoid, type HumanoidSpec } from '../actors/humanoid.ts';
import { Interactions } from '../actors/interaction.ts';
import { Player, PLAYER_TUNING, type PlayerWorld } from '../actors/player.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { CAST } from '../actors/castLooks.ts';
import { GILES, OKAFOR } from '../actors/squadLooks.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { sharedMotionProfiles } from '../actors/motionProfiles.ts';
import type { JointName } from '../actors/skeleton.ts';
import { CollisionWorld } from '../world/collision.ts';

/**
 * Body awareness sandbox (Episode 2 exploration): play in first person as a named character's body, to judge whether a
 * full-body first-person view holds up when you look down. It runs the game's own Player (movement, sprint, jump, look) and
 * Viewmodel (the floating arms and guns), and puts the character's Humanoid under the camera, driven by the player's
 * velocity through the same `steer` the squad uses. The head is collapsed so the camera can sit inside it; the body's arms
 * can be collapsed while a gun is out, since the weapons are the viewmodel's own arms. Open /sandbox/body-awareness.html on
 * a dev server. `window.bodyAwareness` exposes the state, the player and the body.
 */

const TINY = 1e-4;
const DEG = Math.PI / 180;

/** `gun`: whether picking the body draws the pistol (Heins' part is played unarmed). */
const BODIES: ReadonlyArray<{ id: string; label: string; spec: Omit<HumanoidSpec, 'role'>; gun: boolean }> = [
  // Jay's body (data/cast/jay/body.json). 1.85 m to the top of the helmet puts his eyes at the game's 1.7 m eye. No motion profile
  // of his own yet: the masculine crew default.
  { id: 'jay', label: 'Jay', spec: { seed: 'jay', outfit: 'security', model: 'jay', height: 1.85, gender: 'm' }, gun: true },
  { id: 'heins', label: 'Heins', spec: CAST.heins!, gun: false },
  { id: 'priya', label: 'Priya', spec: CAST.priya!, gun: false },
  { id: 'voss', label: 'Voss', spec: CAST.voss!, gun: false },
  { id: 'giles', label: 'Giles', spec: GILES, gun: true },
  { id: 'okafor', label: 'Okafor', spec: OKAFOR, gun: true },
];

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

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
    neckBack: 0.02,
    /**
     * Neck pivot (m): the eye swings round a point this far behind it as the view pitches, as a head nods over the chest, so
     * looking down carries the eye forward over the toes. The game's camera has none (the eye stays put at any pitch).
     */
    neck: 0.16,
    /** Added to the camera height (m): her eyes are lower than the game's 1.7 m eye. */
    eyeOffset: 0,
    /** Legs turn toward the move direction (strafing turns the hips, backpedalling walks backwards). */
    legsFollow: true,
    maxTwist: 70,
    /** Standing still, the body turns to catch up once the view is this far past it (deg). */
    idleTwist: 55,
    /** The view may never be further than this past the body (deg); the body is dragged round. */
    maxLag: 85,
    bodyShadow: true,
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
  let body: Humanoid | null = null;
  let turningInPlace = false;
  const buildBody = (id: string): void => {
    if (body) {
      scene.remove(body.group);
      body.dispose();
    }
    const def = BODIES.find((b) => b.id === id) ?? BODIES[0]!;
    state.gun = def.gun;
    body = new Humanoid({ ...def.spec, role: 'npc', pose: 'idle' }, { poses, gore, bodyModels });
    body.group.position.set(player.body.x, player.body.y, player.body.z);
    body.setHeading(player.yaw);
    scene.add(body.group);
    turningInPlace = false;
  };
  buildBody(state.body);

  const setScale = (h: Humanoid, joints: readonly JointName[], hidden: boolean): void => {
    for (const j of joints) h.bones[j].scale.setScalar(hidden ? TINY : 1);
  };
  const moveDir = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  /** `neckAhead`: how far the neck bone was ahead of the eye (m, along the view) before the neck anchor moved it. */
  const look = { rel: 0, lag: 0, speed: 0, neckAhead: 0 };

  const driveBody = (h: Humanoid, dt: number): void => {
    const yaw = player.yaw;
    const vx = player.velocity.x;
    const vz = player.velocity.y;
    const speed = Math.hypot(vx, vz);
    const moving = speed > 0.25 && player.body.grounded;
    look.speed = speed;
    look.rel = 0;
    if (moving) {
      let want = yaw;
      if (state.legsFollow) {
        let rel = wrap(Math.atan2(-vx, -vz) - yaw);
        look.rel = rel;
        // Backpedalling: the legs twist toward the reversed direction and the walk plays backwards.
        if (Math.abs(rel) > 110 * DEG) rel = wrap(rel - Math.PI);
        want = yaw + THREE.MathUtils.clamp(rel, -state.maxTwist * DEG, state.maxTwist * DEG);
      }
      h.steer(moveDir.set(vx, 0, vz), dt, { maxSpeed: speed, face: want, turnRate: 12, accel: 14 });
      turningInPlace = false;
    } else {
      h.steer(null, dt);
      // Standing still: the body stays put while the view turns, then turns in place to catch up.
      const lag = wrap(yaw - h.group.rotation.y);
      if (Math.abs(lag) > state.idleTwist * DEG) turningInPlace = true;
      if (turningInPlace) {
        const step = Math.sign(lag) * Math.min(Math.abs(lag), 4 * dt);
        h.turnHeading(h.group.rotation.y + step);
        if (Math.abs(lag) < 3 * DEG) turningInPlace = false;
      }
    }
    // The view never gets further than maxLag past the shoulders: drag the body round.
    const lag = wrap(yaw - h.group.rotation.y);
    if (Math.abs(lag) > state.maxLag * DEG) h.turnHeading(yaw - Math.sign(lag) * state.maxLag * DEG);
    look.lag = wrap(yaw - h.group.rotation.y);

    // Place the body under the camera, pushed back as the view tips down so the camera clears the chest.
    const down = THREE.MathUtils.clamp(-player.pitch / (Math.PI / 2), 0, 1);
    const back = state.back + state.backDown * down;
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    h.group.position.set(player.body.x, player.body.y, player.body.z).addScaledVector(fwd, -back);
    h.update(dt, camera.position);
    // Neck anchor: shift the whole body so the neck bone sits `neckBack` behind the eye (horizontally), whatever the clip does
    // with the torso. A jog's forward lean otherwise carries the shoulders under or past the eye, and you look down at her back.
    h.group.updateMatrixWorld(true);
    const neck = h.jointWorld('neck', tmp);
    const wantX = player.body.x - fwd.x * state.neckBack;
    const wantZ = player.body.z - fwd.z * state.neckBack;
    h.group.position.x += (wantX - neck.x) * state.anchor;
    h.group.position.z += (wantZ - neck.z) * state.anchor;
    look.neckAhead = (neck.x - player.body.x) * fwd.x + (neck.z - player.body.z) * fwd.z;

    setScale(h, ['neck'], state.hideHead && !state.thirdPerson);
    setScale(h, ['head'], state.hideHead && !state.thirdPerson);
    setScale(h, ['upperArm_L', 'upperArm_R'], state.hideArmsWithGun && state.gun && !state.thirdPerson);
    h.group.visible = state.showBody;
    h.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = state.bodyShadow;
    });
  };

  const placeCamera = (h: Humanoid): void => {
    if (state.camera === 'game' && !state.thirdPerson) {
      // Neck pivot: at pitch p the eye sits neck * (sin p) forward and neck * (1 - cos p) lower than when level.
      const p = Math.max(0, -player.pitch);
      fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      camera.position.addScaledVector(fwd, state.neck * Math.sin(p));
      camera.position.y += state.eyeOffset - state.neck * (1 - Math.cos(p));
    }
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
    ${slider('neckBack', 'neck behind the eye', -0.1, 0.3, 0.01, state.neckBack)}
    ${slider('neck', 'neck pivot', 0, 0.3, 0.01, state.neck)}
    ${slider('eyeOffset', 'eye height offset', -0.25, 0.1, 0.01, state.eyeOffset)}
    <h4>Turning</h4>
    <label><input id="legs" type="checkbox" checked> legs turn toward the move direction</label>
    ${slider('maxTwist', 'leg twist max', 0, 90, 5, state.maxTwist)}
    ${slider('idleTwist', 'turn in place after', 10, 90, 5, state.idleTwist)}
    ${slider('maxLag', 'view past body max', 30, 120, 5, state.maxLag)}
    <h4>Light</h4>
    ${slider('room', 'room light', 0, 1.5, 0.05, state.roomLight)}
    <label><input id="shadow" type="checkbox" checked> the body casts shadows</label>
    <div id="readout"></div>`;
  const $ = <T extends HTMLElement>(id: string): T => panel.querySelector<T>(`#${id}`)!;
  const check = (id: string, key: 'showBody' | 'gun' | 'hideHead' | 'hideArmsWithGun' | 'thirdPerson' | 'legsFollow' | 'bodyShadow'): void => {
    $<HTMLInputElement>(id).onchange = (e) => (state[key] = (e.target as HTMLInputElement).checked);
  };
  check('showBody', 'showBody');
  check('gun', 'gun');
  check('hideHead', 'hideHead');
  check('hideArms', 'hideArmsWithGun');
  check('third', 'thirdPerson');
  check('legs', 'legsFollow');
  check('shadow', 'bodyShadow');
  const range = (id: string, apply: (v: number) => void): void => {
    $<HTMLInputElement>(id).oninput = (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      $(`${id}V`).textContent = String(v);
      apply(v);
    };
  };
  range('back', (v) => (state.back = v));
  range('backDown', (v) => (state.backDown = v));
  range('neck', (v) => (state.neck = v));
  range('anchor', (v) => (state.anchor = v));
  range('neckBack', (v) => (state.neckBack = v));
  range('eyeOffset', (v) => (state.eyeOffset = v));
  range('maxTwist', (v) => (state.maxTwist = v));
  range('idleTwist', (v) => (state.idleTwist = v));
  range('maxLag', (v) => (state.maxLag = v));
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
  const writeReadout = (h: Humanoid): void => {
    h.group.updateMatrixWorld(true);
    const head = h.jointWorld('head', new THREE.Vector3());
    const chest = h.jointWorld('chest', new THREE.Vector3());
    readout.textContent = [
      `body       ${state.body} (${h.modelId ?? 'procedural'}), ${h.triangles} tris`,
      `head bone  ${(head.y - player.body.y).toFixed(2)} m above the feet`,
      `camera     ${(camera.position.y - player.body.y).toFixed(2)} m (${state.camera})`,
      `cam-chest  ${camera.position.distanceTo(chest).toFixed(2)} m`,
      `neck ahead ${look.neckAhead.toFixed(2)} m of the eye, before the anchor`,
      `speed      ${look.speed.toFixed(2)} m/s${player.sprinting ? ' (sprint)' : ''}`,
      `move dir   ${(look.rel / DEG).toFixed(0)} deg from the view`,
      `view-body  ${(look.lag / DEG).toFixed(0)} deg${turningInPlace ? ' (turning in place)' : ''}`,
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
  (window as unknown as { bodyAwareness: unknown }).bodyAwareness = { state, player, get body() { return body; }, camera, viewmodel };
}

void boot();
