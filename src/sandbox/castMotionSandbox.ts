import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import '../ui/styles/base.css';
import keymapJson from '../data/keymap.json';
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
import { Humanoid, type Carriage, type HumanoidSpec, type ReactionName } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { CAST, castSpec } from '../actors/castLooks.ts';
import { GILES, OKAFOR } from '../actors/squadLooks.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { sharedMotionProfiles } from '../actors/motionProfiles.ts';
import { needFor, ownCovers } from '../actors/castMotionCoverage.ts';
import { detailPass } from '../actors/detailPass.ts';
import { loadSquadPistolModel } from '../actors/squadPistol.ts';
import { nickProps } from '../app/episodes/ep04/nickProps.ts';

/**
 * Cast motion sandbox (character-motion spec, design D10): one row per named character plus the two crew defaults, one column
 * per activity and posture, each cell a copy of that character doing that thing. Red labels mark cells that fall back to the
 * default motion. Last rows: the two infected crowd bodies on the floor (openspec
 * infected-floor-mocap): the captured rise from each lying pose, the crawl with the left leg lost, and the both-legs drag.
 * Open /sandbox/cast-motion.html.
 */

interface Column {
  id: string;
  pose: string;
  walk?: boolean;
  talk?: boolean;
  /** Infected columns: rise from this lying pose (looping), or crawl / drag with these legs lost. */
  rise?: string;
  lost?: Array<'shin_L' | 'shin_R'>;
  /** Squad columns: a hit reaction replayed every `REACT_EVERY` s, or a wounded carriage worn throughout. */
  reaction?: ReactionName;
  carriage?: Carriage;
  /** Creeps low, as a squadmate in `shadow` mode does (ep03-conservatory-blackout D9). */
  creep?: boolean;
}

const COLUMNS: Column[] = [
  { id: 'idle', pose: 'idle' },
  { id: 'idle_wand', pose: 'idle_wand' },
  { id: 'talk', pose: 'idle', talk: true },
  { id: 'walk', pose: 'idle', walk: true },
  { id: 'kneel', pose: 'kneel_revive' },
  { id: 'crouch', pose: 'crouchWork' },
  { id: 'aim', pose: 'aim_pistol' },
  { id: 'drink', pose: 'drink' },
  { id: 'work', pose: 'typing' },
  { id: 'sit_chair', pose: 'sit_chair' },
  { id: 'sit_stool', pose: 'sit_stool' },
  // Josh's front seat in the Sub Descent (ep02-sub-descent-cinematic D8): his hands resting on his thighs, no hand IK.
  { id: 'sit_sub', pose: 'subSitFront' },
  { id: 'lean_wall', pose: 'lean_wall' },
  { id: 'lean_back', pose: 'lean_back_mug' },
  { id: 'lean_counter', pose: 'lean_counter' },
];

const NICK_COLUMNS: Column[] = ['nickCarry', 'nickDinner', 'nickRead', 'nickToast_mug', 'nickPhone', 'nickDartAim', 'nickDartRelease', 'nickPockets', 'nickCollect']
  .map(pose => ({ id: pose, pose }));

/** The infected rows' columns (infected-floor-mocap task 6.1). */
const INFECTED_COLUMNS: Column[] = [
  { id: 'rise_prone', pose: 'shamble', rise: 'corpseProne' },
  { id: 'rise_supine', pose: 'shamble', rise: 'corpseSupine' },
  { id: 'rise_side', pose: 'shamble', rise: 'corpseSide' },
  { id: 'crawl_lost_L', pose: 'shamble', walk: true, lost: ['shin_L'] },
  { id: 'drag', pose: 'shamble', walk: true, lost: ['shin_L', 'shin_R'] },
];
/** How long an infected rise cell lies before it gets up, and stands after, before it lies down again (s). */
const RISE_LIE = 0.8;
const RISE_STAND = 1.6;

/**
 * The squadmates' hit reactions (squad-hit-reactions task 4.3), after the everyday columns on the Giles and Okafor rows: held in
 * a grab and shoving free, the stumble and stomp of a leg latch, the collapse, and the wounded carriage (limps and guards).
 */
const SQUAD_COLUMNS: Column[] = [
  { id: 'grapple', pose: 'squad_grapple' },
  { id: 'shove', pose: 'squad_grapple', reaction: 'shove' },
  { id: 'stumble', pose: 'idle', reaction: 'stumble' },
  { id: 'stomp', pose: 'idle', reaction: 'stomp' },
  { id: 'collapse', pose: 'idle', reaction: 'collapse' },
  { id: 'limp_L', pose: 'idle', walk: true, carriage: 'limpL' },
  { id: 'limp_R', pose: 'idle', walk: true, carriage: 'limpR' },
  { id: 'creep', pose: 'crouchWork', walk: true, creep: true },
  { id: 'guard_L', pose: 'idle', walk: true, carriage: 'guardL' },
  { id: 'guard_R', pose: 'idle', walk: true, carriage: 'guardR' },
];
/** A reaction cell plays its reaction this far into its loop, and starts over (standing again) after `REACT_EVERY` s. */
const REACT_AT = 0.8;
const REACT_EVERY = 3;

interface RowDef {
  id: string;
  label: string;
  spec: Omit<HumanoidSpec, 'role'>;
  /** An infected crowd body: the floor columns, as an enemy. */
  infected?: boolean;
  /** A squadmate: the hit-reaction columns follow the everyday ones. */
  squad?: boolean;
}

const ROWS: RowDef[] = [
  { id: 'giles', label: 'Giles', spec: GILES, squad: true },
  { id: 'okafor', label: 'Okafor', spec: OKAFOR, squad: true },
  ...(['priya', 'voss', 'bram', 'ruiz', 'heins', 'hale', 'sung'] as const).map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1), spec: CAST[id]! })),
  // The masked man of the post-credits scene (openspec post-credits-two-weeks-before): only the scene places him, on the crew
  // default motion. His height counts the mask's horns.
  { id: 'topside', label: 'Topside', spec: { seed: 'topside', outfit: 'crew', model: 'topside', height: 1.83 } },
  { id: 'dock_guard', label: 'Dock guard', spec: castSpec('security', 'dock_guard') },
  // Josh Burrill, Episode 2's lead, as the Sub Descent stages him (cinematic/subDescentStage.ts).
  { id: 'josh', label: 'Josh', spec: { seed: 'josh', outfit: 'crew', model: 'josh', profile: 'josh', height: 1.8 } },
  { id: 'nick', label: 'Nick', spec: CAST.nick! },
  { id: 'nick_home', label: 'Nick (home)', spec: CAST.nick_home! },
  { id: 'crew_m', label: 'Crew (m)', spec: { seed: 'crew:sandbox_m', outfit: 'crew', model: 'office1' } },
  { id: 'crew_f', label: 'Crew (f)', spec: { seed: 'crew:sandbox_f', outfit: 'crew', model: 'office2' } },
  { id: 'infected_necromorph', label: 'Infected (necromorph)', spec: { seed: 'infected:sandbox_n', outfit: 'crew', model: 'necromorphCrowd', infection: 2, height: 1.78 }, infected: true },
  { id: 'infected_gamechar', label: 'Infected (gameChar)', spec: { seed: 'infected:sandbox_g', outfit: 'crew', model: 'gameChar', infection: 2, height: 1.78 }, infected: true },
];

const SPACING_X = 1.6;
const SPACING_Z = 2.6;
const LANE = 1.2;
const LOAD_RADIUS = 14;

interface Cell {
  row: RowDef;
  col: Column;
  h: Humanoid;
  home: THREE.Vector3;
  dir: number;
  label: THREE.Sprite;
  props?: ReturnType<typeof nickProps>;
  /** Seconds into an infected rise cell's loop (lying, rising, standing). */
  t: number;
}

function labelSprite(text: string, fallback: boolean): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const g = c.getContext('2d')!;
  g.fillStyle = fallback ? '#7a1d1d' : '#1d3a2a';
  g.fillRect(0, 0, 256, 48);
  g.fillStyle = '#fff';
  g.font = '22px system-ui, sans-serif';
  g.fillText(text, 8, 31, c.width - 16);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(1.2, 0.225, 1);
  return s;
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const events = new EventBus();
  const settings = new SettingsStore(events);
  const poses = new PoseLibrary(loadPoseFile(posesJson));
  const renderer = createRenderer(canvas, settings.get());
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xdde6ee, 0x22262a, 1.4));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.4);
  key.position.set(4, 8, 6);
  scene.add(key);
  // Wide enough for the squad rows' hit-reaction columns past the everyday ones.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 120);
  camera.position.set((COLUMNS.length * SPACING_X) / 2, 2.4, 4.5);
  camera.lookAt((COLUMNS.length * SPACING_X) / 2, 1, -3);
  const input = new Input(canvas, validate(validateKeymap, keymapJson, 'data/keymap.json'), events);
  const freeCam = new FreeCamera(camera, input, () => settings.get());
  freeCam.speed = 4;
  canvas.addEventListener('click', () => input.requestLock());
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'));
  const profiles = sharedMotionProfiles();
  await Promise.all([
    bodyModels.load(import.meta.env.BASE_URL),
    loadSharedMocapLibrary().then((lib) => loadMocapPacks(lib, Object.keys(profiles.profiles))),
    loadSquadPistolModel(),
  ]);
  const gore = new GoreSystem(new Rng('sandbox-gore'));
  scene.add(gore.group);

  // ---- UI
  const state = { paused: false, speed: 1, soloRow: '', soloCol: '' };
  const panel = document.querySelector<HTMLDivElement>('#panel')!;
  panel.innerHTML = `
    <b>Cast motion</b>
    <div class="row"><button id="pause">Pause</button><button id="step">Step</button><button id="restart">Restart</button>
      <select id="speed"><option value="0.25">0.25x</option><option value="0.5">0.5x</option><option value="1" selected>1x</option></select></div>
    <label>Scrub (paused) <input id="scrub" type="range" min="0" max="5" step="0.05" value="0"></label>
    <div class="row"><select id="soloRow"><option value="">all rows</option>${ROWS.map((r) => `<option value="${r.id}">${r.label}</option>`).join('')}</select>
      <select id="soloCol"><option value="">all columns</option>${[...COLUMNS, ...SQUAD_COLUMNS, ...NICK_COLUMNS, ...INFECTED_COLUMNS].map((c) => `<option value="${c.id}">${c.id}</option>`).join('')}</select></div>
    <label><input id="detail" type="checkbox" checked> detail pass (fingers, twist, trunk)</label>
    <div>Red label: falls back to the default motion. Click to look, WASD to fly.</div>`;
  const $ = <T extends HTMLElement>(id: string): T => panel.querySelector<T>(`#${id}`)!;

  // ---- Cells (rows load as the camera nears them)
  const cells: Cell[] = [];
  const loaded = new Set<string>();
  const rowZ = (i: number): number => -i * SPACING_Z;
  const buildRow = (ri: number): void => {
    const row = ROWS[ri]!;
    loaded.add(row.id);
    const extra = row.squad ? SQUAD_COLUMNS : row.spec.profile === 'nick' ? NICK_COLUMNS : [];
    (row.infected ? INFECTED_COLUMNS : [...COLUMNS, ...extra]).forEach((col, ci) => {
      const home = new THREE.Vector3(ci * SPACING_X * (row.infected ? 2 : 1), 0, rowZ(ri));
      const h = new Humanoid({ ...row.spec, role: row.infected ? 'enemy' : 'npc', pose: col.pose }, { poses, gore, bodyModels });
      h.group.position.copy(home);
      h.group.rotation.y = Math.PI; // face the camera (bodies face -Z)
      scene.add(h.group);
      if (col.rise) h.playDead(col.rise);
      for (const region of col.lost ?? []) h.cut(region, new THREE.Vector3(1, 0, 0));
      if (col.carriage) h.setCarriage(col.carriage);
      if (col.creep) h.crouchWalk = true;
      const prof = row.spec.profile ?? profiles.defaults[row.id === 'crew_f' ? 'f' : 'm'];
      const asked = col.carriage === 'limpL' || col.carriage === 'limpR' ? col.carriage : col.reaction === 'stumble' ? 'stumble' : col.creep ? 'crouchWalk' : null;
      const need = needFor(asked ?? (col.walk ? 'walk' : col.talk ? 'talk' : col.pose));
      const fallback = !row.infected && (!row.spec.profile || !ownCovers(profiles, prof, need, '', col.pose));
      const label = labelSprite(`${row.label} · ${col.id}`, fallback);
      label.position.set(home.x, 0.05, home.z + 0.55);
      scene.add(label);
      const cell: Cell = { row, col, h, home, dir: 1, label, t: 0 };
      if (row.spec.profile === 'nick' && ['nickCarry','nickRead','nickPhone','nickDartAim'].includes(col.id)) {
        h.setHeading(Math.PI);
        cell.props = nickProps(scene);
      }
      cells.push(cell);
    });
  };
  const restart = (): void => {
    for (const c of cells) {
      scene.remove(c.h.group, c.label);
      c.props?.dispose();
      c.h.dispose();
    }
    cells.length = 0;
    loaded.clear();
  };

  const tmp = new THREE.Vector3();
  const stepCells = (dt: number): void => {
    for (const c of cells) {
      if (c.col.rise) {
        // Lie, rise, stand a moment, lie down again where it started.
        c.t += dt;
        if (c.h.state === 'playingDead' && c.t >= RISE_LIE) c.h.getUp();
        if (c.h.state === 'alive' && c.t >= RISE_LIE + 3.2 + RISE_STAND) {
          c.h.group.position.copy(c.home);
          c.h.group.rotation.y = Math.PI;
          c.h.playDead(c.col.rise);
          c.t = 0;
        }
      }
      if (c.col.reaction) {
        // Stand (or hold the grapple), react, and start over standing where it began.
        const before = c.t;
        c.t += dt;
        if (before < REACT_AT && c.t >= REACT_AT) c.h.playReaction(c.col.reaction);
        if (c.t >= REACT_EVERY) {
          c.h.stopReaction();
          c.h.setPose(c.col.pose, 0.01);
          c.t = 0;
        }
      }
      if (c.col.talk && !c.h.speaking) c.h.speak('Nobody tells the kitchen anything. We just hear the pipes.', null, 4);
      if (c.col.walk) {
        const off = c.h.group.position.x - c.home.x;
        if (off > LANE) c.dir = -1;
        if (off < -LANE) c.dir = 1;
        c.h.move(tmp.set(c.dir, 0, 0), dt);
      }
      c.h.update(dt, camera.position);
    }
  };

  $<HTMLButtonElement>('pause').onclick = (e) => {
    state.paused = !state.paused;
    (e.target as HTMLButtonElement).textContent = state.paused ? 'Play' : 'Pause';
  };
  $<HTMLButtonElement>('step').onclick = () => stepCells(1 / 30);
  $<HTMLButtonElement>('restart').onclick = restart;
  $<HTMLSelectElement>('speed').onchange = (e) => (state.speed = Number((e.target as HTMLSelectElement).value));
  let scrubAt = 0;
  $<HTMLInputElement>('scrub').oninput = (e) => {
    // Scrubbing advances the paused grid to the slider's time since the last restart; dragging back restarts and replays.
    const t = Number((e.target as HTMLInputElement).value);
    if (t < scrubAt) {
      restart();
      scrubAt = 0;
      return;
    }
    for (; scrubAt < t; scrubAt += 1 / 30) stepCells(1 / 30);
  };
  // Picking a row flies the camera to it (rows only load near the camera, so a row far back would otherwise never appear).
  const frameSolo = (): void => {
    const nickRow = ROWS.findIndex(r => r.spec.profile === 'nick' && r.id === state.soloRow);
    const nickCol = [...COLUMNS, ...NICK_COLUMNS].findIndex(c => c.id === state.soloCol);
    if (nickRow >= 0 && nickCol >= 0) {
      camera.position.set(nickCol * SPACING_X, 1.15, rowZ(nickRow) + 2.45);
      freeCam.yaw = 0;
      freeCam.pitch = -0.09;
      camera.rotation.set(freeCam.pitch, 0, 0);
    }
  };
  $<HTMLSelectElement>('soloRow').onchange = (e) => {
    state.soloRow = (e.target as HTMLSelectElement).value;
    const i = ROWS.findIndex((r) => r.id === state.soloRow);
    if (i < 0) return;
    camera.position.set((COLUMNS.length * SPACING_X) / 2, 2.0, rowZ(i) + 5.5);
    freeCam.yaw = 0;
    freeCam.pitch = -0.12;
    camera.rotation.set(freeCam.pitch, freeCam.yaw, 0);
    frameSolo();
  };
  $<HTMLSelectElement>('soloCol').onchange = (e) => {
    state.soloCol = (e.target as HTMLSelectElement).value;
    frameSolo();
  };
  $<HTMLInputElement>('detail').onchange = (e) => (detailPass.enabled = (e.target as HTMLInputElement).checked);

  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    freeCam.update(dt);
    ROWS.forEach((r, i) => {
      const near = Math.abs(camera.position.z - rowZ(i)) < LOAD_RADIUS;
      const wanted = (!state.soloRow || state.soloRow === r.id) && near;
      if (wanted && !loaded.has(r.id)) buildRow(i);
    });
    for (const c of cells) {
      const show = (!state.soloRow || state.soloRow === c.row.id) && (!state.soloCol || state.soloCol === c.col.id);
      c.h.group.visible = show;
      c.label.visible = show;
    }
    if (!state.paused) stepCells(dt * state.speed);
    for (const c of cells) c.props?.update(c.h, false, c.col.id === 'nickCarry', c.col.id === 'nickDartAim');
    gore.update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // For checks from the console or tests.
  (window as unknown as { castMotion: unknown }).castMotion = { cells, state, rows: ROWS, columns: COLUMNS, squadColumns: SQUAD_COLUMNS, camera, freeCam };
}

void boot();
