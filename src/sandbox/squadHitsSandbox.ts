import * as THREE from 'three';
import '../ui/styles/base.css';
import keymapJson from '../data/keymap.json';
import enemiesJson from '../data/enemies.json';
import { posesJson } from '../data/poseFiles.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { validateKeymap } from '../data/types/keymap.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { EventBus } from '../core/events.ts';
import { FreeCamera } from '../core/freeCamera.ts';
import { Input } from '../core/input.ts';
import { Rng } from '../core/rng.ts';
import { SettingsStore } from '../core/settings.ts';
import { validate } from '../core/validate.ts';
import { createRenderer } from '../render/renderer.ts';
import { GoreSystem } from '../actors/gore.ts';
import { BoxColliders, type Aabb } from '../actors/motor.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { sharedMotionProfiles } from '../actors/motionProfiles.ts';
import { validateEnemyTable } from '../ai/enemyData.ts';
import { EnemyDirector } from '../ai/enemyDirector.ts';
import type { Enemy } from '../ai/enemy.ts';
import { squadTarget } from '../ai/enemyTargets.ts';
import { gridNodes, NavGraph } from '../ai/nav.ts';
import { Squad, type SquadId, type SquadPlayer } from '../ai/squad.ts';
import { wireSquadToEnemies } from '../ai/squadEnemies.ts';

/**
 * Squad hits sandbox (squad-hit-reactions task 5.8): the real Squad and enemy director in a lit room, for reviewing a crawler
 * or dragger latching Giles's or Okafor's leg (reach, grip, pull-in, bite or claw, the stomp release), a standing grab and its
 * shove, and the wound marks, from fixed side, front and top-down cameras. Open /sandbox/squad-hits.html on your own dev
 * server. `window.squadHits` drives it from the console or a browser script: `stage('medic', 'crawl')`, `view('side')`,
 * `pause(true)`, `step(n)`, `state()`.
 */

type Mode = 'crawl' | 'drag' | 'grab';
type View = 'side' | 'front' | 'top' | 'back';

const DT = 1 / 60;

function room(): { colliders: BoxColliders; nav: NavGraph; boxes: Aabb[] } {
  const boxes: Aabb[] = [
    { min: [-8, -0.2, -8], max: [8, 0, 8] },
    { min: [-8.2, 0, -8.2], max: [8.2, 3, -8] },
    { min: [-8.2, 0, 8], max: [8.2, 3, 8.2] },
    { min: [-8.2, 0, -8], max: [-8, 3, 8] },
    { min: [8, 0, -8], max: [8.2, 3, 8] },
  ];
  const colliders = new BoxColliders(boxes);
  const nav = new NavGraph({ world: colliders, nodes: gridNodes(colliders, { minX: -7, maxX: 7, minZ: -7, maxZ: 7, maxY: 0.4 }, 1.5) });
  return { colliders, nav, boxes };
}

/** Shoot a joint from in front until it is off (makes crawlers and draggers), as the sim does. */
function cripple(dir: EnemyDirector, e: Enemy, joints: readonly string[]): void {
  for (const joint of joints) {
    for (let i = 0; i < 12; i++) {
      e.body.group.updateMatrixWorld(true);
      const at = e.body.jointWorld(joint as never);
      const from = new THREE.Vector3(at.x, at.y, at.z + 2);
      const d = at.clone().sub(from).normalize();
      const hit = dir.raycast(from, d, 5);
      if (!hit || hit.humanoid !== e.body) continue;
      dir.applyHit(hit, 12, d, 'cripple');
      if (e.body.damage.isSevered(joint as never)) break;
    }
  }
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const events = new EventBus();
  const settings = new SettingsStore(events);
  const poses = new PoseLibrary(loadPoseFile(posesJson));
  const renderer = createRenderer(canvas, settings.get());
  renderer.setSize(innerWidth, innerHeight);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0c0e);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.03, 60);
  const input = new Input(canvas, validate(validateKeymap, keymapJson, 'data/keymap.json'), events);
  const freeCam = new FreeCamera(camera, input, () => settings.get());
  freeCam.speed = 2;
  canvas.addEventListener('click', () => input.requestLock());
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const world = room();
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.85, metalness: 0.15 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 16), floorMat);
  floor.position.y = -0.1;
  scene.add(floor);
  const grid = new THREE.GridHelper(16, 32, 0x2c3238, 0x2c3238);
  grid.position.y = 0.002;
  scene.add(grid);
  scene.add(new THREE.HemisphereLight(0xc8d2dc, 0x202326, 1.3));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 6, 4);
  scene.add(key);
  const rim = new THREE.PointLight(0xdfe8f0, 6, 10, 2);
  rim.position.set(-2, 2.6, -2);
  scene.add(rim);

  const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'));
  await Promise.all([bodyModels.load(import.meta.env.BASE_URL), loadSharedMocapLibrary().then((lib) => loadMocapPacks(lib, Object.keys(sharedMotionProfiles().profiles)))]);
  const gore = new GoreSystem(new Rng('squad-hits-gore'));
  scene.add(gore.group);
  const ctx = { poses, gore, bodyModels, colliders: world.colliders };

  const table = validate(validateEnemyTable, enemiesJson, 'data/enemies.json');
  const dir = new EnemyDirector({ ctx, nav: world.nav, colliders: world.colliders, events, table, difficulty: () => ({ enemyHp: 1, enemyLurchInterval: 1 }), seed: 'squad-hits' });
  scene.add(dir.group);
  // Jay stands well back, facing away, so his mates stay where they are put.
  const player = {
    downed: false,
    revive() {
      this.downed = false;
    },
    body: { x: 0, y: 0, z: 4.5, vy: 0, grounded: true },
    yaw: Math.PI,
    aimBlend: 0,
    velocity: { x: 0, y: 0 },
    viewDirection(o = new THREE.Vector3()) {
      return o.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    },
    eyePosition(o = new THREE.Vector3()) {
      return o.set(this.body.x, this.body.y + 1.62, this.body.z);
    },
  };
  const log: string[] = [];
  const squad = new Squad({
    ctx,
    nav: world.nav,
    player: player as SquadPlayer,
    difficulty: () => ({ squadDamage: 1.0, squadAccuracy: 0.5, medicDownedTime: 10, squadDamageTaken: 0.85 }),
    flags: () => ({ gunDrawn: true }),
    emit: (name, payload) => {
      events.emit(name, payload as never);
      if (name !== 'squad:fired') log.push(`${state.t.toFixed(2)} ${name}`);
      if (log.length > 12) log.shift();
    },
  });
  scene.add(squad.group);
  for (const m of squad.mates) dir.addTarget(squadTarget({ id: m.id, position: () => m.position }));
  wireSquadToEnemies(squad, dir, events);
  for (const n of ['enemy:latch', 'enemy:latchReleased', 'enemy:grab', 'enemy:grabReleased'] as const) {
    events.on(n, (p) => {
      log.push(`${state.t.toFixed(2)} ${n} ${'reason' in p ? p.reason : ''}`);
      if (log.length > 12) log.shift();
    });
  }

  const state = { t: 0, paused: false, timeScale: 1, steps: 0, view: 'side' as View, follow: true, focus: 'medic' as SquadId, enemy: null as Enemy | null };

  const stage = (id: SquadId, mode: Mode, side = 1): void => {
    dir.clear();
    squad.clearHurt();
    log.length = 0;
    state.t = 0;
    state.focus = id;
    const m = squad.mate(id);
    const other = squad.mate(id === 'medic' ? 'engineer' : 'medic');
    m.place({ x: 0, y: 0, z: 0 }, Math.PI);
    other.place({ x: 5, y: 0, z: 3.5 }, Math.PI);
    m.hp = 100;
    other.hp = 100;
    const e = dir.spawn('shambler', { x: 0.3 * side, y: 0, z: mode === 'grab' ? -3 : -2.6 }, 0, { hp: 400 });
    dir.update(DT, null);
    if (mode !== 'grab') cripple(dir, e, mode === 'crawl' ? ['shin_L'] : ['shin_L', 'shin_R']);
    for (let i = 0; i < 90; i++) dir.update(DT, null);
    e.sense(m.position.clone(), 'sound', id, dir);
    state.enemy = e;
  };

  const lookAt = (from: THREE.Vector3, at: THREE.Vector3): void => {
    camera.position.copy(from);
    const d = at.clone().sub(from).normalize();
    freeCam.yaw = Math.atan2(-d.x, -d.z);
    freeCam.pitch = Math.max(-1.48, Math.min(1.48, Math.asin(d.y)));
    camera.rotation.set(freeCam.pitch, freeCam.yaw, 0);
  };
  const center = new THREE.Vector3();
  const placeView = (): void => {
    const m = squad.mate(state.focus);
    const e = state.enemy;
    const head = e ? e.body.jointWorld('head') : m.position.clone().add(new THREE.Vector3(0, 0, -1));
    center.copy(m.position).lerp(head, 0.5).setY(0.4);
    const along = new THREE.Vector3(head.x - m.position.x, 0, head.z - m.position.z);
    if (along.lengthSq() < 1e-4) along.set(0, 0, -1);
    along.normalize();
    const across = new THREE.Vector3(-along.z, 0, along.x);
    const v = state.view;
    if (v === 'side') lookAt(center.clone().addScaledVector(across, 2.1).setY(0.75), center);
    else if (v === 'front') lookAt(center.clone().addScaledVector(along, 2.4).addScaledVector(across, 0.5).setY(1.1), center);
    else if (v === 'back') lookAt(center.clone().addScaledVector(along, -2.3).addScaledVector(across, -0.4).setY(1.3), center);
    else lookAt(center.clone().addScaledVector(along, 0.05).setY(3.4), center);
  };

  const tick = (): void => {
    state.t += DT;
    player.body.z = 4.5;
    dir.update(DT, camera.position);
    squad.update(DT, camera.position);
    gore.update(DT);
  };

  // Panel.
  const panel = document.querySelector<HTMLElement>('#panel')!;
  const button = (row: HTMLElement, label: string, fn: () => void): void => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    row.append(b);
  };
  const section = (title: string): HTMLElement => {
    const h = document.createElement('h4');
    h.textContent = title;
    const r = document.createElement('div');
    r.className = 'row';
    panel.append(h, r);
    return r;
  };
  const title = document.createElement('b');
  title.textContent = 'Squad hits: latch, grab, wounds';
  panel.append(title);
  const s1 = section('Stage');
  button(s1, 'Crawler on Okafor', () => stage('medic', 'crawl'));
  button(s1, 'Crawler on Giles', () => stage('engineer', 'crawl'));
  button(s1, 'Dragger on Okafor', () => stage('medic', 'drag'));
  button(s1, 'Dragger on Giles', () => stage('engineer', 'drag'));
  button(s1, 'Grab Okafor', () => stage('medic', 'grab'));
  button(s1, 'Grab Giles', () => stage('engineer', 'grab'));
  const s2 = section('Camera');
  for (const v of ['side', 'front', 'back', 'top'] as const) button(s2, v, () => ((state.view = v), (state.follow = true), placeView()));
  button(s2, 'free', () => (state.follow = false));
  const s3 = section('Time');
  button(s3, 'Pause', () => (state.paused = !state.paused));
  button(s3, 'Step', () => (state.steps += 2));
  for (const k of [0.25, 0.5, 1]) button(s3, `${k}x`, () => (state.timeScale = k));
  const readout = document.createElement('div');
  readout.id = 'readout';
  panel.append(readout);

  let acc = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const real = Math.min(0.1, (now - last) / 1000);
    last = now;
    freeCam.look();
    freeCam.update(real);
    if (!state.paused) acc += real * state.timeScale;
    while (acc >= DT) {
      acc -= DT;
      tick();
    }
    while (state.steps > 0) {
      state.steps--;
      tick();
    }
    if (state.follow) placeView();
    const e = state.enemy;
    const m = squad.mate(state.focus);
    readout.textContent = [
      `t ${state.t.toFixed(2)}  ${state.paused ? 'paused' : `${state.timeScale}x`}`,
      e ? `enemy ${e.state} ${e.body.locomotion.mode} latchT ${e.latchT.toFixed(2)} pelvis ${e.pelvisDistance().toFixed(2)} m` : 'no enemy',
      `${m.id} hp ${m.hp.toFixed(0)} latchedBy ${m.latchedBy ?? '-'} heldBy ${m.heldBy ?? '-'}`,
      ...log,
    ].join('\n');
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  stage('medic', 'crawl');
  placeView();

  (window as unknown as { squadHits: unknown }).squadHits = {
    stage,
    view: (v: View) => {
      state.view = v;
      state.follow = true;
      placeView();
    },
    pause: (on: boolean) => (state.paused = on),
    /** Run n fixed steps now (works while paused or with the tab hidden). */
    step: (n: number) => {
      for (let i = 0; i < n; i++) tick();
      if (state.follow) placeView();
      renderer.render(scene, camera);
    },
    state: () => ({ t: state.t, enemy: state.enemy?.state, latchT: state.enemy?.latchT, mate: squad.mate(state.focus).latchedBy, log: [...log] }),
    squad,
    dir,
  };
}

void boot();
