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

/**
 * Multi-creature rig sandbox: /sandbox/creature-rig.html (dev server only; openspec rig-juggernaut D10, rig-stalker D7).
 * Supports `?creature=juggernaut|stalker` (plus a live selector), `?view=full|face|faceSide`, and `?light=studio|dark`.
 *   - gizmo handles for both hands, both feet, the look/sound target and each limb's pole;
 *   - per-joint rotation for any chain, named poses with blend time, face sliders when the creature has face poses;
 *   - selected joint limit visualiser, mesh part toggles, studio vs. Dark Storage raking-shadow lighting;
 *   - gait/action triggers (Juggernaut walk & roars; Stalker Prowl, Freeze & Coil, Bound, Frantic Sweep) and 0.25x-1x time.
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
      <div class="row"><button id="resetPosBtn">Reset to origin</button></div>`;
    $('prowlBtn').onclick = () => prowlTo(Number($<HTMLInputElement>('prowlSpeed').value));
    $('boundBtn').onclick = () => boundTo(Number($<HTMLInputElement>('boundSpeed').value));
    $('coilBtn').onclick = () => coilAt();
    $('sweepBtn').onclick = () => sweepNow();
    $('stillBtn').onclick = () => standStill();
    $('resetPosBtn').onclick = () => {
      motion.on = false;
      stalker!.acts.stop();
      stalker!.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
      stalker!.gait.stop();
    };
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
    if (!motion.on || !stalker || stalker.gait.mode !== 'coil') {
      rig.setLookTarget(enabled['look'] ? handles.get('look')!.position : null);
    }
    if (motion.on) {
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
    rig.update(dt);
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
      lines.push(`springs guts ${guts}   bank ${(stalker.gait.bankAngle / D2R).toFixed(1)}°`);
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
  };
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
