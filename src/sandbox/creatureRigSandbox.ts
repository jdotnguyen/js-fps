import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { LimbSide } from '../actors/creature/limbIk.ts';
import type { CreatureRig, RigJoint } from '../actors/creature/rig.ts';
import { samples as creatureSamples } from '../audio/sounds/creatures.ts';
import {
  STALKER_IDLE_SOUND,
  stalkerCoverSound,
  stalkerCueSound,
  stalkerTouchdownSound,
  type StalkerCover,
  type StalkerSoundId,
  type StalkerSurface,
} from '../audio/stalkerAudio.ts';
import type { Role } from '../data/types/creatures.ts';
import { Juggernaut, loadJuggernaut } from '../render/fx/juggernaut.ts';
import { loadStalker, Stalker } from '../render/fx/stalker.ts';
import type { MoveContact, MoveMark } from '../actors/creature/hybridGait.ts';
import { StalkerAttacker } from '../actors/creature/stalkerAttacker.ts';
import { STALKER_KILL_MARKS, STALKER_PREVIEW_STYLES, stalkerKillStep } from '../actors/creature/stalkerKillTestStyles.ts';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { GoreSystem } from '../actors/gore.ts';
import { loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { NpcDirector } from '../ai/npcs.ts';
import { Rng } from '../core/rng.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import killsJson from '../data/kills.json';
import { posesJson } from '../data/poseFiles.ts';
import { LEVEL_FILES } from '../app/levelFiles.ts';
import { validateKillTable } from '../data/types/kills.ts';
import { loadPoseFile } from '../data/types/poses.ts';

/**
 * Multi-creature rig sandbox: /sandbox/creature-rig.html (dev server only; openspec rig-juggernaut D10, rig-stalker D7).
 * Supports `?creature=juggernaut|stalker` (plus a live selector), `?view=full|face|faceSide`, and `?light=studio|dark`.
 *   - gizmo handles for both hands, both feet, the look/sound target and each limb's pole;
 *   - per-joint rotation for any chain, named poses with blend time, face sliders when the creature has face poses;
 *   - selected joint limit visualiser, mesh part toggles, studio vs. Dark Storage raking-shadow lighting;
 *   - gait/action triggers (Juggernaut walk & roars; Stalker Prowl, Freeze & Coil, Bound, Frantic Sweep, and from
 *     stalker-motion-and-kills Stand, Search, Head Snap, Charge, Lunge & Strike, Drag, Haul, Shoulder-Charge) and 0.25x-1x time;
 *   - (Stalker) a kill preview: any Stalker `mauled` style played on a stand-in crew body, with the hold distance each frame.
 */

type CreatureId = 'juggernaut' | 'stalker';
type LightingMode = 'studio' | 'dark';

const D2R = Math.PI / 180;
const LIMBS: LimbSide[] = ['arm.L', 'arm.R', 'leg.L', 'leg.R'];
const LIMB_LABEL: Record<LimbSide, string> = { 'arm.L': 'hand L', 'arm.R': 'hand R', 'leg.L': 'foot L', 'leg.R': 'foot R' };
const JUGGERNAUT_PARTS: Record<number, string> = { 3640: 'body', 708: 'eyes', 2968: 'teeth', 323: 'tongue', 2226: 'tongue teeth' };

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const creatureId: CreatureId = params.get('creature') === 'stalker' ? 'stalker' : 'juggernaut';
  const initialLight: LightingMode = params.get('light') === 'dark' ? 'dark' : 'studio';

  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xcfd8ff, 0x2a2018, 0.8);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(6, 12, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  scene.add(key);

  // Dark Storage raking-shadow rig (rig-stalker D7): low warm work lamp + faint red port rim beacon.
  const darkRig = new THREE.Group();
  const rakingLamp = new THREE.SpotLight(0xffb46b, 48, 26, 0.62, 0.55, 1.5);
  rakingLamp.position.set(-4.2, 1.25, -3.4);
  rakingLamp.castShadow = true;
  rakingLamp.shadow.mapSize.set(2048, 2048);
  rakingLamp.shadow.bias = -0.0005;
  rakingLamp.target.position.set(0.4, 0.85, 1.0);
  const rimBeacon = new THREE.SpotLight(0xff3838, 16, 18, 0.72, 0.7, 1.6);
  rimBeacon.position.set(3.8, 3.0, 2.6);
  rimBeacon.castShadow = true;
  rimBeacon.shadow.mapSize.set(1024, 1024);
  rimBeacon.target.position.set(0, 1.0, 0.4);
  darkRig.add(rakingLamp, rakingLamp.target, rimBeacon, rimBeacon.target);
  const storageProps = makeStorageProps();
  darkRig.add(storageProps);
  scene.add(darkRig);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x30353c, roughness: 0.88, metalness: 0.08 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const grid = new THREE.GridHelper(40, 40, 0x56606c, 0x3a414b);
  scene.add(floor, grid);

  const humanX = creatureId === 'stalker' ? -1.8 : -4.5;
  scene.add(humanFigure(humanX));

  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 200);
  const orbit = new OrbitControls(camera, canvas);

  let juggernaut: Juggernaut | null = null;
  let stalker: Stalker | null = null;
  if (creatureId === 'stalker') {
    stalker = await loadStalker(import.meta.env.BASE_URL);
    if (!stalker) throw new Error('the Stalker did not load');
  } else {
    juggernaut = await loadJuggernaut(import.meta.env.BASE_URL);
    if (!juggernaut) throw new Error('the Juggernaut did not load');
  }
  const creature = stalker ?? juggernaut!;
  const rig: CreatureRig = creature.rig;
  scene.add(creature.root);
  creature.root.visible = true;
  rig.setPose(creatureId === 'stalker' ? 'standing_prowl' : null);
  rig.update(0);
  if (stalker) stalker.gait.stop();

  let limitGroup: THREE.Group | null = null;
  const handles = new Map<string, THREE.Mesh>();
  const setLighting = (mode: LightingMode) => {
    const dark = mode === 'dark';
    scene.background = new THREE.Color(dark ? 0x05070a : 0x1b1f25);
    scene.fog = dark ? new THREE.FogExp2(0x05070a, 0.055) : null;
    scene.environmentIntensity = dark ? 0.08 : 0.45;
    hemi.intensity = dark ? 0.14 : 0.8;
    key.visible = !dark;
    darkRig.visible = dark;
    grid.visible = !dark;
    floorMat.color.setHex(dark ? 0x181c22 : 0x30353c);
    for (const h of handles.values()) h.visible = !dark;
    if (limitGroup) limitGroup.visible = !dark;
  };
  setLighting(initialLight);

  // Handles: limb targets and poles, the look/sound target.
  const handleScale = creatureId === 'stalker' ? 0.55 : 1;
  const handle = (name: string, color: number, at: THREE.Vector3, r = 0.09) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * handleScale, 16, 12), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.85 }));
    m.renderOrder = 10;
    m.visible = initialLight !== 'dark';
    m.position.copy(at);
    m.name = name;
    scene.add(m);
    handles.set(name, m);
    return m;
  };
  const enabled: Record<string, boolean> = { look: false };
  for (const side of LIMBS) {
    const limb = rig.limb(side);
    handle(side, side.startsWith('arm') ? 0x46c8ff : 0xffb84a, limb.contactPoint(new THREE.Vector3()));
    const mid = limb.hinges[0]!.bone.getWorldPosition(new THREE.Vector3());
    const pole = new THREE.Vector3(...rig.def.ik[side].pole).applyQuaternion(creature.root.quaternion);
    handle(`${side} pole`, 0x9b7bff, mid.addScaledVector(pole, 1.0 * handleScale), 0.06);
    enabled[side] = false;
  }
  const head = rig.chain('head')[0]!;
  const lookOffset = creatureId === 'stalker' ? new THREE.Vector3(0, -0.35, 4.2) : new THREE.Vector3(0, -0.5, 6);
  handle('look', 0xff5a7a, head.bone.getWorldPosition(new THREE.Vector3()).add(lookOffset), 0.12);

  const gizmo = new TransformControls(camera, canvas);
  gizmo.setSize(0.8);
  gizmo.addEventListener('dragging-changed', (e) => (orbit.enabled = !(e as unknown as { value: boolean }).value));
  scene.add(gizmo.getHelper());

  let selected: RigJoint | null = null;
  const showLimit = { on: true };
  const drawLimit = () => {
    limitGroup?.removeFromParent();
    limitGroup = null;
    if (!selected || !showLimit.on) return;
    limitGroup = limitHelper(selected);
    limitGroup.visible = state.lighting !== 'dark';
    selected.bone.parent!.add(limitGroup);
  };

  const hasFace = Boolean(rig.def.face);
  const state = { paused: false, speed: 1, stepOnce: false, lighting: initialLight };
  const panel = document.querySelector<HTMLElement>('#panel')!;
  panel.innerHTML = `
    <h3>Creature & Lighting</h3>
    <div class="row">
      <select id="creatureSel"><option value="juggernaut">Juggernaut</option><option value="stalker">Stalker</option></select>
      <select id="lightSel"><option value="studio">Studio</option><option value="dark">Dark Storage</option></select>
    </div>
    <h3>Drag</h3>
    <div class="row" id="dragRow"></div>
    <h3>Targets on</h3>
    <div class="row" id="enableRow"></div>
    <h3>Pose</h3>
    <div class="row"><select id="pose"></select><input id="blend" type="number" min="0" max="5" step="0.1" value="0.35" style="width:52px"> s <button id="blendGo">Blend</button></div>
    <div id="faceSection" style="${hasFace ? '' : 'display:none'}">
      <h3>Face</h3>
      <label>jaw <input id="jaw" type="range" min="0" max="1" step="0.01" value="0"></label>
      <label>tongue out <input id="tongueExtend" type="range" min="0" max="1" step="0.01" value="0"></label>
      <label>tongue curl <input id="tongueCurl" type="range" min="0" max="1" step="0.01" value="0"></label>
    </div>
    <h3>Rotate a joint</h3>
    <div class="row"><select id="role"></select><select id="joint"></select></div>
    <label>x <input id="rx" type="range" min="-90" max="90" step="1" value="0"><span id="rxv">0</span></label>
    <label>y <input id="ry" type="range" min="-90" max="90" step="1" value="0"><span id="ryv">0</span></label>
    <label>z <input id="rz" type="range" min="-90" max="90" step="1" value="0"><span id="rzv">0</span></label>
    <div class="row"><button id="resetJoint">Reset joint</button><button id="resetAll">Reset all</button><label><input id="showLimit" type="checkbox" checked> limit</label></div>
    <h3>Parts</h3>
    <div class="row" id="parts"></div>
    <h3>Walk and act</h3>
    <div id="motionControls"></div>
    <div id="audioSection" style="${stalker ? '' : 'display:none'}">
      <h3>Audio audition</h3>
      <div class="row">
        <label><input id="soundOn" type="checkbox"> Sound on</label>
        <label><input id="idleBedOn" type="checkbox"> Idle bed</label>
      </div>
      <div class="row">
        <span>Surface</span>
        <select id="surfaceSel"><option value="plate">Metal deck</option><option value="grate">Metal grate</option><option value="concrete">Concrete</option></select>
      </div>
      <div class="row">
        <button id="audRack">Hit Metal Rack</button>
        <button id="audScrape">Scrape Metal</button>
        <button id="audCrate">Hit Wood Crate</button>
      </div>
      <div class="row">
        <button id="audChitter">Coil Chitter</button>
        <button id="audSnarl">Snarl</button>
        <button id="audSwing">Arm Swing</button>
      </div>
    </div>
    <h3>Time</h3>
    <div class="row"><button id="pause">Pause</button><button id="step">Step</button><select id="speed"><option>1</option><option>0.5</option><option>0.25</option></select>x</div>`;
  const $ = <T extends HTMLElement>(id: string) => panel.querySelector<T>(`#${id}`)!;

  const creatureSel = $<HTMLSelectElement>('creatureSel');
  creatureSel.value = creatureId;
  creatureSel.onchange = () => {
    const u = new URL(location.href);
    u.searchParams.set('creature', creatureSel.value);
    location.href = u.toString();
  };
  const lightSel = $<HTMLSelectElement>('lightSel');
  lightSel.value = initialLight;
  lightSel.onchange = () => {
    state.lighting = lightSel.value as LightingMode;
    setLighting(state.lighting);
  };

  // Drag and enable rows.
  const dragRow = $('dragRow');
  for (const name of ['none', ...handles.keys()]) {
    const b = document.createElement('button');
    b.textContent = name === 'none' ? 'none' : (LIMB_LABEL[name as LimbSide] ?? name.replace(/^(arm|leg)\.(L|R) pole$/, (_, l, s) => `${l} ${s} pole`));
    b.onclick = () => {
      const h = handles.get(name);
      if (h) gizmo.attach(h);
      else gizmo.detach();
    };
    dragRow.appendChild(b);
  }
  const enableRow = $('enableRow');
  for (const name of [...LIMBS, 'look']) {
    const l = document.createElement('label');
    l.innerHTML = `<input type="checkbox"> ${LIMB_LABEL[name as LimbSide] ?? (creatureId === 'stalker' ? 'sound/look' : name)}`;
    const box = l.querySelector('input')!;
    box.onchange = () => (enabled[name] = box.checked);
    enableRow.appendChild(l);
  }

  // Poses.
  const poseSel = $<HTMLSelectElement>('pose');
  for (const n of ['(neutral)', ...rig.poseNames()]) poseSel.add(new Option(n, n));
  if (creatureId === 'stalker') poseSel.value = 'standing_prowl';
  $('blendGo').onclick = () => rig.setPose(poseSel.value === '(neutral)' ? null : poseSel.value, Number($<HTMLInputElement>('blend').value));

  // Face.
  if (hasFace) {
    for (const k of ['jaw', 'tongueExtend', 'tongueCurl'] as const) {
      const input = $<HTMLInputElement>(k);
      input.oninput = () => rig.setFace({ [k]: Number(input.value) });
    }
  }

  // Joint rotation.
  const roleSel = $<HTMLSelectElement>('role');
  const jointSel = $<HTMLSelectElement>('joint');
  for (const r of Object.keys(rig.def.chains)) roleSel.add(new Option(r, r));
  const axes = ['rx', 'ry', 'rz'].map((id) => $<HTMLInputElement>(id));
  const syncSliders = () => {
    const q = selected ? rig.getAdjustment(selected.name) : null;
    const e = new THREE.Euler().setFromQuaternion(q ?? new THREE.Quaternion(), 'XYZ');
    [e.x, e.y, e.z].forEach((a, i) => {
      axes[i]!.value = String(Math.round(a / D2R));
      $(`${axes[i]!.id}v`).textContent = axes[i]!.value;
    });
  };
  const select = (name: string) => {
    selected = rig.joint(name);
    jointSel.value = name;
    syncSliders();
    drawLimit();
  };
  const fillJoints = () => {
    jointSel.innerHTML = '';
    for (const j of rig.chain(roleSel.value as Role)) jointSel.add(new Option(j.name, j.name));
    select(jointSel.value);
  };
  roleSel.onchange = fillJoints;
  jointSel.onchange = () => select(jointSel.value);
  for (const input of axes) {
    input.oninput = () => {
      if (!selected) return;
      $(`${input.id}v`).textContent = input.value;
      const [x, y, z] = axes.map((a) => Number(a.value) * D2R);
      rig.setAdjustment(selected.name, x || y || z ? new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ')) : null);
    };
  }
  $('resetJoint').onclick = () => {
    if (selected) rig.setAdjustment(selected.name, null);
    syncSliders();
  };
  $('resetAll').onclick = () => {
    rig.clearAdjustments();
    syncSliders();
  };
  $<HTMLInputElement>('showLimit').onchange = (e) => {
    showLimit.on = (e.target as HTMLInputElement).checked;
    drawLimit();
  };
  roleSel.value = 'arm.R';
  fillJoints();

  // Parts.
  const parts = $('parts');
  creature.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const label = creatureId === 'juggernaut' ? (JUGGERNAUT_PARTS[o.geometry.attributes.position!.count] ?? o.name) : (o.name || 'body');
    const l = document.createElement('label');
    l.innerHTML = `<input type="checkbox" checked> ${label}`;
    l.querySelector('input')!.onchange = (e) => (o.visible = (e.target as HTMLInputElement).checked);
    parts.appendChild(l);
  });

  // Walk and act.
  const motion = { on: false, footfalls: 0 };
  const motionControls = $('motionControls');
  const prowlTo = (speed = 0.9) => {
    if (!stalker) return;
    motion.on = true;
    stalker.acts.stop();
    const to = handles.get('look')!.position;
    const from = new THREE.Vector3(stalker.root.position.x, 0, stalker.root.position.z);
    const dest = new THREE.Vector3(to.x, 0, to.z);
    const along = dest.clone().sub(from);
    const len = along.length() - 0.8;
    if (len > 0.3) stalker.gait.prowl([from, from.clone().addScaledVector(along.normalize(), len)], speed);
  };
  const coilAt = (target?: THREE.Vector3) => {
    if (!stalker) return;
    motion.on = true;
    stalker.acts.stop();
    stalker.gait.coil(target ?? handles.get('look')!.position);
  };
  const boundTo = (speed = 4.0) => {
    if (!stalker) return;
    motion.on = true;
    stalker.acts.stop();
    const to = handles.get('look')!.position;
    const from = new THREE.Vector3(stalker.root.position.x, 0, stalker.root.position.z);
    const dest = new THREE.Vector3(to.x, 0, to.z);
    const along = dest.clone().sub(from);
    const len = along.length() - 0.8;
    if (len > 0.3) stalker.gait.bound([from, from.clone().addScaledVector(along.normalize(), len)], speed);
  };
  const sweepNow = () => {
    if (!stalker) return;
    motion.on = true;
    stalker.gait.sweep(stalker.acts);
  };
  const standStill = () => {
    creature.acts.stop();
    motion.on = false;
    if (stalker) {
      stalker.gait.stop();
      rig.setPose('standing_prowl', 0.2);
    } else {
      for (const side of LIMBS) rig.setLimbTarget(side, null);
    }
  };

  // ---- stalker-motion-and-kills: the new modes and moves, each run on the floor beside the reference figure.
  const props = makeMoveProps(scene);
  const startStalker = (): Stalker => {
    stopKill();
    motion.on = true;
    stalker!.acts.stop();
    props.chute.visible = props.crate.visible = props.ankle.visible = false;
    return stalker!;
  };
  const floorAt = (p: THREE.Vector3) => new THREE.Vector3(p.x, 0, p.z);
  const handlePath = (stop = 0.8): THREE.Vector3[] | null => {
    const from = floorAt(stalker!.root.position);
    const along = floorAt(handles.get('look')!.position).sub(from);
    const len = along.length() - stop;
    return len > 0.3 ? [from, from.clone().addScaledVector(along.normalize(), len)] : null;
  };
  /** A point in the Stalker's own frame (x to its left, y up, z ahead), in the world now. */
  const fromRoot = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), stalker!.root.rotation.y).add(stalker!.root.position);
  const standNow = () => {
    const s = startStalker();
    s.gait.placeAt(floorAt(s.root.position), s.root.rotation.y);
  };
  const snapNow = () => {
    motion.on = true;
    stalker!.gait.snap(handles.get('look')!.position.clone());
  };
  const searchAt = (seconds: number) => startStalker().gait.search(floorAt(handles.get('look')!.position), 2.5, seconds);
  const chargeTo = (speed: number) => {
    const path = handlePath();
    if (path) startStalker().gait.charge(path, speed);
  };
  const lungeAt = () => {
    const s = startStalker();
    const at = handles.get('look')!.position.clone();
    at.y = THREE.MathUtils.clamp(at.y, 0.3, 1.6);
    s.gait.lunge(at);
  };
  const shoulderNow = () => {
    const s = startStalker();
    // The crate stands 3 m ahead; the shoulder meets its near face 1.6 m up.
    const yaw = s.root.rotation.y;
    const face = fromRoot(0, 0, 3);
    props.crate.position.copy(face).add(new THREE.Vector3(Math.sin(yaw) * 0.45, 0.9, Math.cos(yaw) * 0.45));
    props.crate.rotation.y = yaw;
    props.crate.visible = true;
    s.gait.shoulderCharge(face.setY(1.6));
  };
  const dragNow = () => {
    const s = startStalker();
    const yaw = s.root.rotation.y;
    const back = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const start = floorAt(s.root.position);
    const at = (d: number) => start.clone().addScaledVector(back, d);
    // The claw holds an ankle low in front of it the whole way; the sphere shows the held point.
    const ankle = () => fromRoot(-0.35, 0.45, 0.75);
    props.ankle.visible = true;
    props.follow = ankle;
    const marks: MoveMark[] = [
      { t: 0, pos: at(0), yaw, sequence: 'drag', contacts: [{ limb: 'arm.R', at: ankle }] },
      { t: 1.1, pos: at(1.5), yaw },
      { t: 2.2, pos: at(3), yaw },
      { t: 3.3, pos: at(4.5), yaw },
      { t: 3.9, pos: at(4.5), yaw, contacts: [] },
    ];
    s.gait.move(marks);
  };
  const haulNow = () => {
    const s = startStalker();
    s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
    props.chute.visible = true;
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const grip1 = v(-0.45, 2.45, 0.55);
    const grip2 = v(-0.45, 3.5, 0.75);
    const marks: MoveMark[] = [{ t: 0, pos: v(0, 0, 0), sequence: 'haul', contacts: [{ limb: 'arm.R', at: grip1 }] }];
    const feet: Partial<Record<'leg.L' | 'leg.R', THREE.Vector3>> = {};
    for (let i = 0; i <= 8; i++) {
      const t = 0.6 + i * 0.25;
      const k = THREE.MathUtils.clamp((t - 0.6) / 2, 0, 1);
      const root = v(0, 2.5 * k, 0.55 * k);
      const side = i % 2 === 0 ? 'leg.L' : 'leg.R';
      feet[side] = i === 8 ? v(side === 'leg.L' ? 0.25 : -0.28, 2.5, 0.6) : v(side === 'leg.L' ? 0.25 : -0.28, Math.max(0, root.y + 0.8), root.z + 0.5);
      if (i === 8) feet[side === 'leg.L' ? 'leg.R' : 'leg.L'] = v(side === 'leg.L' ? -0.28 : 0.25, 2.5, 0.6);
      const contacts: MoveContact[] = [{ limb: 'arm.R', at: t < 1.6 ? grip1 : grip2 }];
      for (const [limb, at] of Object.entries(feet)) contacts.push({ limb: limb as 'leg.L' | 'leg.R', at: at! });
      marks.push({ t, pos: root, contacts });
    }
    marks.push({ t: 3.0, pos: v(0, 2.5, 0.7), contacts: [] });
    s.gait.move(marks);
  };

  // ---- Kill preview (creature-rig "Previewing a Stalker kill"): a Stalker `mauled` style on a stand-in crew body.
  // The test-only styles play on the preview's own marks; the game's Stalker kills (kills.json) play the kill step a
  // sequence gives them, on that level's anchors (moved so the victim starts at the origin; the level's walls are not here).
  let killTable: ReturnType<typeof validateKillTable>;
  try {
    killTable = validate(validateKillTable, { ...killsJson, ...STALKER_PREVIEW_STYLES }, 'kills.json');
  } catch (e) {
    console.warn(`kill preview: kills.json does not load (${(e as Error).message}); only the test-only styles`);
    killTable = validate(validateKillTable, STALKER_PREVIEW_STYLES, 'stalkerKillTestStyles.ts');
  }
  const testMarks = new Map(Object.entries(STALKER_KILL_MARKS).map(([k, m]) => [k, { pos: new THREE.Vector3(m.x, m.y, m.z), yaw: 0 }]));
  const previewKills: PreviewKill[] = Object.keys(STALKER_PREVIEW_STYLES).map((kind) => ({
    label: `${kind} (test)`,
    kind,
    npc: 'sci',
    look: 'freight_sci_a',
    spawnAt: 'anchor:sci',
    marks: stalkerKillStep(kind).marks,
    anchors: null,
  }));
  const stalkerStyles = new Set(Object.entries(killTable).filter(([, k]) => k.attackerRig === 'stalker').map(([id]) => id));
  const gameKills = gameKillSteps(stalkerStyles).then((steps) => {
    for (const st of steps) {
      const anchor = st.spawnAt.replace(/^anchor:/, '');
      previewKills.push({ label: `${st.kind} (${st.file})`, kind: st.kind, npc: st.npc, look: st.look, spawnAt: st.spawnAt, marks: st.marks, anchors: () => levelAnchors(anchor) });
    }
  });
  const stalkerKillStyles = () => previewKills.map((k) => k.label);
  let killDeps: Promise<{ bodyModels: BodyModelLibrary; poses: PoseLibrary; gore: GoreSystem }> | null = null;
  const loadKillDeps = () =>
    (killDeps ??= (async () => {
      const bodyModels = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'));
      bodyModels.baseUrl = import.meta.env.BASE_URL;
      await loadSharedMocapLibrary();
      const gore = new GoreSystem(new Rng('creature-rig-kill'));
      scene.add(gore.group);
      return { bodyModels, poses: new PoseLibrary(loadPoseFile(posesJson)), gore };
    })());
  let attacker: StalkerAttacker | null = null;
  const preview = { npcs: null as NpcDirector | null, kind: '', npc: '', hold: null as number | null, drawing: true, near: 0, part: '', maxHold: 0, beat: '', warnings: [] as string[] };
  const stopKill = () => {
    const n = preview.npcs;
    if (!n) return;
    preview.npcs = null;
    n.dispose();
    n.group.removeFromParent();
    n.fx.removeFromParent();
    if (stalker?.busy) attacker?.body.endKill();
  };
  const playKill = async (label: string) => {
    const entry = previewKills.find((k) => k.label === label || k.kind === label);
    if (!stalker || !entry) return;
    const deps = await loadKillDeps();
    const found = entry.anchors ? await entry.anchors() : testMarks;
    if (!found) {
      console.warn(`kill preview: no level has the anchor ${entry.spawnAt}`);
      return;
    }
    // The victim's spawn point is the origin: every mark is moved with it.
    const start = found.get(entry.spawnAt.replace(/^anchor:/, ''));
    const origin = start ? start.pos.clone() : new THREE.Vector3();
    if (Object.hasOwn(bodyModelsJson, entry.look)) await deps.bodyModels.loadSet([entry.look]);
    // Her captured motion (the look's own clip pack), before her body is built.
    await loadMocapPacks(await loadSharedMocapLibrary(), [entry.look]);
    stopKill();
    props.chute.visible = props.crate.visible = props.ankle.visible = false;
    attacker ??= new StalkerAttacker(stalker);
    stalker.acts.stop();
    // The Stalker starts 5 m behind her, facing her (in the game it is wherever its hunt has it).
    const back = new THREE.Vector3(Math.sin(start?.yaw ?? 0), 0, Math.cos(start?.yaw ?? 0));
    stalker.gait.placeAt(back.clone().multiplyScalar(5), Math.atan2(-back.x, -back.z));
    motion.on = true;
    const handlers = new Map<string, Set<(p: unknown) => void>>();
    preview.warnings = [];
    const npcs = new NpcDirector({
      ctx: { poses: deps.poses, gore: deps.gore, bodyModels: deps.bodyModels },
      nav: null,
      colliders: null,
      player: () => ({ feet: camera.position.clone().setY(0), head: camera.position.clone() }),
      emit: (name, payload) => {
        if (name.startsWith('kill:') && !['kill:say', 'kill:cut', 'kill:impact', 'kill:notice', 'kill:noticed'].includes(name)) preview.beat = name.slice(5);
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
      listen: (name, fn) => {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      sfx: () => false,
      warn: (m) => {
        preview.warnings.push(m);
        console.warn(m);
      },
      kills: killTable,
    });
    npcs.registerAttacker('stalker', () => attacker);
    npcs.setResolver((ref) => {
      if (Array.isArray(ref)) return { pos: new THREE.Vector3(ref[0], ref[1], ref[2]).sub(origin) };
      const a = found.get(String(ref).replace(/^anchor:/, ''));
      return a ? { pos: a.pos.clone().sub(origin), yaw: a.yaw } : null;
    });
    scene.add(npcs.group, npcs.fx);
    await npcs.command('spawn', { npc: entry.npc, kind: entry.look, at: entry.spawnAt });
    preview.npcs = npcs;
    preview.kind = entry.label;
    preview.npc = entry.npc;
    preview.maxHold = 0;
    preview.hold = null;
    preview.drawing = true;
    preview.beat = '';
    void npcs.command('kill', { npc: entry.npc, kind: entry.kind, attacker: 'stalker', marks: entry.marks });
  };

  if (stalker) {
    const audio = new SandboxAudio(import.meta.env.BASE_URL);
    let soundEnabled = false;
    let surface: StalkerSurface = 'plate';
    stalker.onFootfall = (_side, kind) => {
      motion.footfalls++;
      if (soundEnabled) void audio.play(stalkerTouchdownSound(stalker!.gait.mode, kind, surface));
    };
    stalker.onCue = (cue) => {
      if (soundEnabled) void audio.play(stalkerCueSound(cue));
    };
    const soundBox = $<HTMLInputElement>('soundOn');
    const idleBox = $<HTMLInputElement>('idleBedOn');
    const surfaceSel = $<HTMLSelectElement>('surfaceSel');
    soundBox.onchange = () => {
      soundEnabled = soundBox.checked;
      if (!soundEnabled && idleBox.checked) {
        idleBox.checked = false;
        audio.setIdle(false);
      }
    };
    idleBox.onchange = () => {
      if (idleBox.checked && !soundEnabled) {
        soundEnabled = true;
        soundBox.checked = true;
      }
      void audio.setIdle(idleBox.checked);
    };
    surfaceSel.onchange = () => (surface = surfaceSel.value as StalkerSurface);
    const playCover = (c: StalkerCover) => {
      soundEnabled = true;
      soundBox.checked = true;
      void audio.play(stalkerCoverSound(c));
    };
    $('audRack').onclick = () => playCover('metalRack');
    $('audScrape').onclick = () => playCover('metalScrape');
    $('audCrate').onclick = () => playCover('woodCrate');
    $('audChitter').onclick = () => {
      soundEnabled = true;
      soundBox.checked = true;
      void audio.play(stalkerCueSound('coil'));
    };
    $('audSnarl').onclick = () => {
      soundEnabled = true;
      soundBox.checked = true;
      void audio.play(stalkerCueSound('bound'));
    };
    $('audSwing').onclick = () => {
      soundEnabled = true;
      soundBox.checked = true;
      void audio.play(stalkerCueSound('armSwing'));
    };
    motionControls.innerHTML = `
      <div class="row"><button id="prowlBtn">Prowl to handle</button><input id="prowlSpeed" type="number" min="0.4" max="2" step="0.1" value="0.9" style="width:48px"> m/s</div>
      <div class="row"><button id="boundBtn">Bound to handle</button><input id="boundSpeed" type="number" min="2.5" max="5" step="0.1" value="4.0" style="width:48px"> m/s</div>
      <div class="row"><button id="coilBtn">Freeze &amp; Coil</button><button id="sweepBtn">Frantic Sweep</button><button id="stillBtn">Stand still</button></div>
      <div class="row"><button id="standBtn">Stand (living idle)</button><button id="snapBtn">Head Snap to handle</button></div>
      <div class="row"><button id="searchBtn">Search at handle</button><input id="searchTime" type="number" min="2" max="20" step="1" value="8" style="width:44px"> s</div>
      <div class="row"><button id="chargeBtn">Charge to handle</button><input id="chargeSpeed" type="number" min="3.5" max="5" step="0.1" value="4.5" style="width:48px"> m/s</div>
      <div class="row"><button id="lungeBtn">Lunge &amp; Strike at handle</button><button id="shoulderBtn">Shoulder-Charge the crate</button></div>
      <div class="row"><button id="dragBtn">Drag (back-pedal 4.5 m)</button><button id="haulBtn">Haul up the chute</button></div>
      <div class="row"><button id="resetPosBtn">Reset to origin</button></div>
      <h3>Kill preview</h3>
      <div class="row"><select id="killSel"></select><button id="killBtn">Play kill</button><button id="killStop">Stop</button></div>
      <div class="row">The test-only styles play on a stand-in crew body (freight_sci_a: botanist1); the game's Stalker kills play their own kill step and victim on their level's anchors, without the level. The time controls below apply.</div>`;
    $('prowlBtn').onclick = () => prowlTo(Number($<HTMLInputElement>('prowlSpeed').value));
    $('boundBtn').onclick = () => boundTo(Number($<HTMLInputElement>('boundSpeed').value));
    $('coilBtn').onclick = () => coilAt();
    $('sweepBtn').onclick = () => sweepNow();
    $('stillBtn').onclick = () => standStill();
    $('resetPosBtn').onclick = () => {
      stopKill();
      motion.on = false;
      stalker!.acts.stop();
      stalker!.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
      stalker!.gait.stop();
      props.chute.visible = props.crate.visible = props.ankle.visible = false;
    };
    $('standBtn').onclick = () => standNow();
    $('snapBtn').onclick = () => snapNow();
    $('searchBtn').onclick = () => searchAt(Number($<HTMLInputElement>('searchTime').value));
    $('chargeBtn').onclick = () => chargeTo(Number($<HTMLInputElement>('chargeSpeed').value));
    $('lungeBtn').onclick = () => lungeAt();
    $('shoulderBtn').onclick = () => shoulderNow();
    $('dragBtn').onclick = () => dragNow();
    $('haulBtn').onclick = () => haulNow();
    const killSel = $<HTMLSelectElement>('killSel');
    void gameKills.then(() => {
      for (const id of stalkerKillStyles()) killSel.add(new Option(id, id));
    });
    $('killBtn').onclick = () => void playKill(killSel.value);
    $('killStop').onclick = () => stopKill();
  } else if (juggernaut) {
    juggernaut.onFootfall = () => void motion.footfalls++;
    motionControls.innerHTML = `
      <div class="row"><button id="walk">Walk to look handle</button><input id="walkSpeed" type="number" min="0.2" max="3" step="0.1" value="0.9" style="width:52px"> m/s</div>
      <div class="row"><select id="sequence"></select><button id="act">Play</button><button id="still">Stand still</button></div>`;
    const seqSel = $<HTMLSelectElement>('sequence');
    for (const n of juggernaut.acts.names()) seqSel.add(new Option(n, n));
    const startMotion = () => {
      if (motion.on) return;
      motion.on = true;
      const p = juggernaut!.root.position;
      juggernaut!.gait.placeAt(new THREE.Vector3(p.x, 0, p.z), juggernaut!.root.rotation.y);
    };
    $('walk').onclick = () => {
      startMotion();
      const to = handles.get('look')!.position;
      const from = new THREE.Vector3(juggernaut!.root.position.x, 0, juggernaut!.root.position.z);
      const dest = new THREE.Vector3(to.x, 0, to.z);
      const along = dest.clone().sub(from);
      const len = along.length() - 3;
      if (len > 0.3) juggernaut!.gait.walk([from, from.clone().addScaledVector(along.normalize(), len)], Number($<HTMLInputElement>('walkSpeed').value));
    };
    $('act').onclick = () => {
      startMotion();
      juggernaut!.act(seqSel.value);
    };
    $('still').onclick = () => standStill();
  }

  // Time.
  $('pause').onclick = () => {
    state.paused = !state.paused;
    $('pause').textContent = state.paused ? 'Play' : 'Pause';
  };
  $('step').onclick = () => (state.stepOnce = true);
  $<HTMLSelectElement>('speed').onchange = (e) => (state.speed = Number((e.target as HTMLSelectElement).value));

  const readout = document.querySelector<HTMLElement>('#readout')!;
  const clock = new THREE.Clock();
  let sinceReadout = 0;
  const tmp = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const real = Math.min(0.1, clock.getDelta());
    let dt = state.paused ? 0 : real * state.speed;
    if (state.stepOnce) {
      dt = 1 / 30;
      state.stepOnce = false;
    }
    if (!stalker || !motion.on) rig.setLookTarget(enabled['look'] ? handles.get('look')!.position : null);
    else if (enabled['look'] && stalker.gait.mode !== 'coil' && !preview.npcs) rig.setLookTarget(handles.get('look')!.position);
    if (stalker && motion.on) {
      // The Stalker's own update: its kill driver, sequences, gait, a held claw's reach, the rig, then its blows.
      if (dt > 0) {
        stalker.update(dt);
        if (preview.npcs) {
          preview.npcs.update(dt, camera.position);
          const gp = preview.npcs.kills.gripPoints(preview.npc);
          // The hold distance once a grip has settled: drawn her into the claw, or (a pin, where the claw comes down onto
          // her) within 0.25 m for 0.1 s running. Until then she is still being pulled in (never a snap).
          preview.hold = gp ? gp.joint.distanceTo(gp.hand) : null;
          if (!gp || gp.part !== preview.part) {
            preview.drawing = true;
            preview.near = 0;
          }
          if (gp && preview.drawing) {
            preview.near = preview.hold! <= 0.25 ? preview.near + dt : 0;
            if (gp.drawn || preview.near >= 0.1) preview.drawing = false;
          }
          preview.part = gp?.part ?? '';
          if (gp && !preview.drawing) preview.maxHold = Math.max(preview.maxHold, preview.hold!);
        }
      }
      if (props.follow && props.ankle.visible) props.ankle.position.copy(props.follow());
    } else if (motion.on) {
      creature.acts.update(dt);
      creature.gait.update(dt);
    } else {
      for (const side of LIMBS) {
        const limb = rig.limb(side);
        const mid = limb.hinges[0]!.bone.getWorldPosition(tmp);
        const pole = handles.get(`${side} pole`)!.position.clone().sub(mid);
        rig.setLimbTarget(side, enabled[side] ? handles.get(side)!.position : null, pole.lengthSq() > 1e-6 ? { pole } : {});
      }
    }
    if (!stalker || !motion.on) rig.update(dt);
    orbit.update();
    renderer.render(scene, camera);
    sinceReadout += real;
    if (sinceReadout > 0.15) {
      sinceReadout = 0;
      readout.textContent = report();
    }
  });

  function report(): string {
    const base = rig.basePose;
    const faceStr = hasFace
      ? `   face jaw ${rig.getFace().jaw.toFixed(2)} out ${rig.getFace().tongueExtend.toFixed(2)} curl ${rig.getFace().tongueCurl.toFixed(2)}`
      : '   blind / jawless';
    const lines = [`creature ${creatureId}   pose ${base.name ?? '(neutral)'} ${(base.progress * 100).toFixed(0)}%${faceStr}`];
    for (const side of LIMBS) {
      const limb = rig.limb(side);
      lines.push(`${LIMB_LABEL[side].padEnd(7)} ${limb.hasTarget ? `${(limb.lastError * 100).toFixed(1)} cm to target` : 'off'}`);
    }
    if (stalker) {
      const guts = ['Bone_SM_Guts1_60', 'Bone_SM_Guts2_62', 'Bone_SM_Guts3_61']
        .map((n) => `${(rig.springAngle(n) / D2R).toFixed(1)}°`)
        .join(' ');
      lines.push(`gait    ${motion.on ? `${stalker.gait.mode} (${stalker.gait.speed.toFixed(1)} m/s${stalker.gait.inFlight ? ' FLIGHT' : ''})` : 'off (handles)'}, ${motion.footfalls} touchdowns`);
      lines.push(`springs guts ${guts}   bank ${(stalker.gait.bankAngle / D2R).toFixed(1)}°   living stand ${stalker.gait.aliveWeight.toFixed(2)}`);
      if (preview.npcs) {
        const hold = preview.hold === null ? 'not holding' : `${(preview.hold * 100).toFixed(1)} cm${preview.drawing ? ' (drawing in)' : ''}`;
        lines.push(`kill    ${preview.kind}: beat ${preview.beat || '-'}   hold ${hold} (most ${(preview.maxHold * 100).toFixed(1)} cm)${preview.warnings.length ? `   warnings ${preview.warnings.length}` : ''}`);
      }
    } else if (juggernaut) {
      lines.push(`walk    ${motion.on ? (juggernaut.gait.walking ? 'walking' : 'standing') : 'off (handles drive the limbs)'}, ${motion.footfalls} footfalls; act ${juggernaut.acts.playing ?? '-'}`);
    }
    lines.push(`look    ${rig.lookAt.hasTarget ? `head ${(rig.lookAt.error(head) / D2R).toFixed(1)} deg off` : 'off'}`);
    const atLimit = rig.jointsAtLimit().map((j) => j.name);
    lines.push(`at a limit (${atLimit.length}): ${atLimit.join(', ') || '-'}`);
    if (selected) lines.push(`selected ${selected.name} (${selected.limit.kind})`);
    return lines.join('\n');
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const view = (name: 'full' | 'face' | 'faceSide') => {
    const h = head.bone.getWorldPosition(new THREE.Vector3());
    if (name === 'full') {
      if (creatureId === 'stalker') {
        camera.position.set(2.8, 2.0, 5.8);
        orbit.target.set(0, 1.15, 0.2);
      } else {
        camera.position.set(4, 4.5, 13);
        orbit.target.set(0, 2.6, 0);
      }
    } else if (creatureId === 'stalker') {
      orbit.target.copy(h);
      camera.position.copy(h).add(name === 'face' ? new THREE.Vector3(0.45, 0.05, 1.5) : new THREE.Vector3(1.5, 0.05, 0.45));
    } else {
      orbit.target.copy(h).add(new THREE.Vector3(0, -0.45, 0.6));
      camera.position.copy(h).add(name === 'face' ? new THREE.Vector3(0.9, -0.5, 3.4) : new THREE.Vector3(3.2, -0.3, 1.2));
    }
    orbit.update();
  };
  const v = params.get('view');
  view(v === 'face' || v === 'faceSide' ? v : 'full');

  (window as unknown as { creatureRig: unknown }).creatureRig = {
    creatureId,
    rig,
    creature,
    juggernaut,
    stalker,
    scene,
    camera,
    orbit,
    renderer,
    state,
    motion,
    handles,
    enabled,
    select,
    view,
    setLighting,
    prowlTo,
    coilAt,
    boundTo,
    sweepNow,
    standStill,
    standNow,
    snapNow,
    searchAt,
    chargeTo,
    lungeAt,
    shoulderNow,
    dragNow,
    haulNow,
    playKill,
    stopKill,
    preview,
    killStyles: async () => {
      await gameKills;
      return stalkerKillStyles();
    },
  };
}

/** Props the new moves are judged against: a crate to shoulder-charge, a chute wall to haul up, and a held ankle point. */
/** Every sequence file, shared and each episode's: the kill preview finds the game's Stalker kill steps in them. */
const SEQUENCE_FILES = import.meta.glob<unknown>(['../data/sequences/*.json', '../data/episodes/*/sequences/*.json'], { import: 'default' });

/** One kill the preview can play: its style, the victim (and the look it spawns with), and the marks of its kill step. */
interface PreviewKill {
  label: string;
  kind: string;
  npc: string;
  look: string;
  spawnAt: string;
  marks: Record<string, string>;
  /** The test-only styles play on fixed marks; the game's play on their level's anchors. */
  anchors: (() => Promise<Map<string, { pos: THREE.Vector3; yaw: number }> | null>) | null;
}

/** The game's kill steps whose style is one of `styles`, each with the spawn step before it (the victim and where). */
async function gameKillSteps(styles: ReadonlySet<string>): Promise<Array<{ file: string; kind: string; npc: string; look: string; spawnAt: string; marks: Record<string, string> }>> {
  const found: Array<{ file: string; kind: string; npc: string; look: string; spawnAt: string; marks: Record<string, string> }> = [];
  const seen = new Set<string>();
  const walk = (file: string, node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach((step, i) => {
        const k = step as Record<string, unknown>;
        if (k && k['do'] === 'kill' && styles.has(String(k['kind'])) && !k['instant'] && !seen.has(String(k['kind']))) {
          const spawn = node.slice(0, i).reverse().find((x) => (x as Record<string, unknown>)?.['do'] === 'spawn' && (x as Record<string, unknown>)['npc'] === k['npc']) as Record<string, unknown> | undefined;
          if (spawn && typeof spawn['at'] === 'string') {
            seen.add(String(k['kind']));
            found.push({ file, kind: String(k['kind']), npc: String(k['npc']), look: String(spawn['kind'] ?? k['npc']), spawnAt: spawn['at'], marks: (k['marks'] ?? {}) as Record<string, string> });
          }
        }
        walk(file, step);
      });
    } else if (node && typeof node === 'object') {
      for (const v of Object.values(node)) walk(file, v);
    }
  };
  for (const [path, load] of Object.entries(SEQUENCE_FILES)) walk(path.replace(/^.*\/data\//, ''), await load());
  return found;
}

/** The anchors of the level that holds `anchor` (world positions, yaw in radians), or null when no level has it. */
async function levelAnchors(anchor: string): Promise<Map<string, { pos: THREE.Vector3; yaw: number }> | null> {
  for (const load of Object.values(LEVEL_FILES)) {
    const level = (await load()) as { rooms?: Array<{ anchors?: Array<{ id: string; pos: [number, number, number]; yaw?: number }> }> };
    const anchors = new Map<string, { pos: THREE.Vector3; yaw: number }>();
    for (const r of level.rooms ?? []) for (const a of r.anchors ?? []) anchors.set(a.id, { pos: new THREE.Vector3(...a.pos), yaw: ((a.yaw ?? 0) * Math.PI) / 180 });
    if (anchors.has(anchor)) return anchors;
  }
  return null;
}

function makeMoveProps(scene: THREE.Scene): { crate: THREE.Mesh; chute: THREE.Group; ankle: THREE.Mesh; follow: (() => THREE.Vector3) | null } {
  const mat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.8, metalness: 0.3 });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 0.9), mat);
  crate.castShadow = crate.receiveShadow = true;
  crate.visible = false;
  // The chute, as Haul's marks climb it: a wall whose face is 0.55 m ahead, its lip (the first grip) 2.5 m up with the
  // chute's floor beyond, and a bar 3.5 m up for the second grip.
  const chute = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 0.3), mat);
  wall.position.set(0, 1.25, 0.7);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 2.5), mat);
  deck.position.set(0, 2.45, 1.8);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 10), mat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(-0.45, 3.5, 0.75);
  for (const m of [wall, deck, bar]) {
    m.castShadow = m.receiveShadow = true;
    chute.add(m);
  }
  chute.visible = false;
  const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7040 }));
  ankle.visible = false;
  scene.add(crate, chute, ankle);
  return { crate, chute, ankle, follow: null };
}

/** Simple storage racks and stacked crates for Dark Storage shadow-silhouette auditing. */
function makeStorageProps(): THREE.Group {
  const g = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.85, metalness: 0.2 });
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.7, metalness: 0.55 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat = crateMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  // Left crate stack & rack
  box(1.1, 0.9, 1.1, -2.6, 0.45, 1.4);
  box(0.85, 0.75, 0.85, -2.5, 1.28, 1.35);
  box(0.95, 0.85, 1.2, -2.8, 0.425, 3.4);
  // Right industrial pallet rack with crawl-under gap (0.65 m high gap underneath)
  for (const dz of [-0.9, 0.9]) for (const dx of [-0.45, 0.45]) box(0.08, 2.4, 0.08, 2.7 + dx, 1.2, 2.0 + dz, rackMat);
  box(1.0, 0.08, 2.0, 2.7, 0.72, 2.0, rackMat);
  box(1.0, 0.08, 2.0, 2.7, 1.65, 2.0, rackMat);
  box(0.85, 0.75, 0.85, 2.7, 1.14, 1.55);
  box(0.8, 0.65, 0.9, 2.7, 1.09, 2.55);
  // Back shadow-catcher wall so raking silhouettes read clearly
  box(12, 4.2, 0.2, 0, 2.1, 5.5, crateMat);
  return g;
}

/** A 1.78 m stand-in for scale. */
function humanFigure(x: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8aa0b8, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 6, 12), mat);
  body.position.y = 0.22 + 0.55 + 0.02;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), mat);
  headMesh.position.y = 1.78 - 0.12;
  for (const m of [body, headMesh]) m.castShadow = true;
  g.add(body, headMesh);
  g.position.x = x;
  return g;
}

/** Lines showing a joint's limit, in its parent's frame at the joint: a hinge's arc or a ball joint's cone. */
function limitHelper(j: RigJoint): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(j.neutralT);
  g.quaternion.copy(j.neutralQ);
  const child = j.bone.children.find((c) => (c as THREE.Bone).isBone);
  const len = Math.max(0.2, child ? child.position.length() : 1);
  const lim = j.limit;
  const pts: THREE.Vector3[] = [];
  if (lim.kind === 'hinge') {
    const n = 24;
    const base = child ? child.position.clone().normalize().multiplyScalar(len) : new THREE.Vector3(0, len, 0);
    pts.push(new THREE.Vector3());
    for (let i = 0; i <= n; i++) {
      const a = lim.twist[0] + ((lim.twist[1] - lim.twist[0]) * i) / n;
      pts.push(base.clone().applyAxisAngle(lim.axis, a));
    }
    pts.push(new THREE.Vector3());
  } else {
    const n = 32;
    const axisDir = lim.axis.clone();
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      const su = lim.cone[0] * Math.cos(t);
      const sv = lim.cone[1] * Math.sin(t);
      const ang = Math.hypot(su, sv);
      const ax = lim.u.clone().multiplyScalar(su).addScaledVector(lim.v, sv).normalize();
      const q = ang > 1e-9 ? new THREE.Quaternion().setFromAxisAngle(ax, ang) : new THREE.Quaternion();
      const p = axisDir.clone().applyQuaternion(q).multiplyScalar(len);
      if (i % 4 === 0) pts.push(new THREE.Vector3(), p.clone());
      pts.push(p);
    }
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x7dffb0, depthTest: false }));
  line.renderOrder = 11;
  g.add(line);
  return g;
}

/** Lightweight Web Audio sample auditioner for the Stalker sandbox (openspec stalker-audio D4). */
class SandboxAudio {
  private readonly base: string;
  private ctx: AudioContext | null = null;
  private readonly cache = new Map<string, Promise<AudioBuffer | null>>();
  private readonly lastIdx = new Map<string, number>();
  private idleNode: AudioBufferSourceNode | null = null;
  private idleWanted = false;

  constructor(baseUrl: string) {
    this.base = baseUrl.replace(/\/?$/, '/');
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private load(url: string): Promise<AudioBuffer | null> {
    let p = this.cache.get(url);
    if (!p) {
      const ctx = this.ensureContext();
      p = fetch(this.base + url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
        .catch(() => null);
      this.cache.set(url, p);
    }
    return p;
  }

  async play(id: StalkerSoundId): Promise<void> {
    const entry = creatureSamples[id];
    const list = typeof entry === 'string' ? [entry] : [...entry];
    const prev = this.lastIdx.get(id) ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === prev) idx = (idx + 1) % list.length;
    this.lastIdx.set(id, idx);
    const ctx = this.ensureContext();
    const buffer = await this.load(list[idx]!);
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 0.95 + Math.random() * 0.1;
    src.connect(ctx.destination);
    src.start();
  }

  async setIdle(on: boolean): Promise<void> {
    this.idleWanted = on;
    if (!on) {
      this.idleNode?.stop();
      this.idleNode = null;
      return;
    }
    if (this.idleNode) return;
    const ctx = this.ensureContext();
    const idleEntry = creatureSamples[STALKER_IDLE_SOUND];
    const buffer = await this.load(typeof idleEntry === 'string' ? idleEntry : idleEntry[0]!);
    if (!buffer || !this.idleWanted || this.idleNode) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(gain).connect(ctx.destination);
    src.start();
    this.idleNode = src;
  }
}

void boot();
