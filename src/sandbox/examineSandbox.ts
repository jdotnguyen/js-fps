import '../ui/styles/base.css';
import '../ui/styles/hud.css';
import '../ui/styles/map.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EXAMINE_SOUNDS, type ExamineSound } from '../audio/examineSounds.ts';
import { SAMPLE_URLS } from '../audio/sounds.ts';
import { EventBus } from '../core/events.ts';
import type { SettingsStore } from '../core/settings.ts';
import examineLines from '../data/dialogue/examine_test.json' with { type: 'json' };
import { EXAMINE_OBJECTS } from '../data/examine/index.ts';
import items from '../data/items.json' with { type: 'json' };
import { ExamineController, hintSeconds, type ExamineKey, type ExamineStepInput } from '../game/examine/controller.ts';
import { examineFlagKey, type ExamineFlags } from '../game/examine/logic.ts';
import { examineSlotPose, EXAMINE_POSE } from '../render/examine/pose.ts';
import { ExamineHeld } from '../render/examine/held.ts';
import type { HeldExamine } from '../render/viewmodel/viewmodel.ts';
import { ExamineVerb } from '../ui/hud/examineVerb.ts';
import { Subtitles } from '../ui/hud/subtitles.ts';

/**
 * Examine objects sandbox (change `examine-objects` D14): /sandbox/examine.html on a dev server. The real
 * `ExamineController` and `ExamineHeld` driven by real input, in a dark corner of a room with the wall behind lit, unlit or
 * swept by a slow light, so the object's own light can be judged against each. A stand-in for the viewmodel slot raises the
 * object with the game's own pose (`render/examine/pose.ts`); the subtitles, the verb under the dot and the camera's focus
 * zoom are the game's. The foley plays from the sample files.
 *
 * Input, as in the game: the mouse turns the object (click the view to lock the pointer, or drag), left click acts on the
 * part under the dot, the wheel twists a dial, aim (right click), E, Esc, a move key or controller B put it away; a
 * controller's right stick turns it, A or RT acts, LB and RB twist, B puts it away. When nothing is held, E, a click or a
 * button picks the object up again.
 *   ?object=<id>        start holding that object
 *   ?fov=<deg>          camera field of view (default the game's 80)
 *   ?difficulty=story   the glint after 10 s without progress (standard: 20 s)
 *   ?bg=lit|unlit|sweep the wall behind (default sweep)
 */

const params = new URLSearchParams(location.search);
const FOV = Number(params.get('fov') ?? 80);
const FOCUS_ZOOM_TAU = 0.12;
const FIXED_STEP = 1 / 60;
type Background = 'unlit' | 'lit' | 'sweep';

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

/** A stand-in for the viewmodel's examine slot: raises and lowers the object with the game's own pose (`render/examine/pose.ts`). */
class SandboxSlot {
  readonly group = new THREE.Group();
  private held: HeldExamine | null = null;
  private shown: HeldExamine | null = null;
  private blend = 0;
  private breath = 0;
  private readonly camera: THREE.PerspectiveCamera;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.group.name = 'sandbox_examine_slot';
    this.group.visible = false;
    camera.add(this.group);
  }

  get examineRaised(): number {
    return this.shown !== null ? this.blend : 0;
  }

  setHeldExamine(hold: HeldExamine | null, instant = false): void {
    if (hold !== null && hold !== this.shown) {
      this.drop();
      this.shown = hold;
      this.group.add(hold.root);
    }
    this.held = hold;
    if (instant) {
      this.blend = hold !== null ? 1 : 0;
      this.update(0);
    }
  }

  private drop(): void {
    const shown = this.shown;
    if (shown === null) return;
    this.shown = null;
    this.group.remove(shown.root);
    this.group.visible = false;
    this.blend = 0;
    shown.onLowered?.();
  }

  update(dt: number): void {
    const goal = this.held !== null ? 1 : 0;
    const step = dt / EXAMINE_POSE.raise;
    this.blend = this.blend < goal ? Math.min(goal, this.blend + step) : Math.max(goal, this.blend - step);
    const shown = this.shown;
    if (shown === null) return;
    if (this.held === null && this.blend <= 0.001) {
      this.drop();
      return;
    }
    this.group.visible = true;
    this.breath += (dt * Math.PI * 2) / 4.2;
    const pose = examineSlotPose(shown, this.camera.fov, this.blend, this.breath, 1);
    this.group.position.set(pose.x, pose.y, pose.z);
    this.group.rotation.set(pose.pitch, pose.yaw, 0);
  }
}

/** The examine foley, played from the sample files (the game's `audio.play(EXAMINE_SOUNDS[s], { bus: 'sfx', gain: 0.8 })`). */
class ExamineAudio {
  private ctx: AudioContext | null = null;
  private loading: Promise<void> | null = null;
  private readonly buffers = new Map<ExamineSound, AudioBuffer[]>();

  unlock(): void {
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.loading ??= this.load(this.ctx);
  }

  private async load(ctx: AudioContext): Promise<void> {
    await Promise.all(
      (Object.keys(EXAMINE_SOUNDS) as ExamineSound[]).map(async (key) => {
        const entry = SAMPLE_URLS[EXAMINE_SOUNDS[key]];
        const urls = typeof entry === 'string' ? [entry] : [...entry];
        const decoded: AudioBuffer[] = [];
        for (const rel of urls) {
          try {
            const res = await fetch(`${import.meta.env.BASE_URL}${rel}`);
            if (res.ok) decoded.push(await ctx.decodeAudioData(await res.arrayBuffer()));
          } catch {
            // an unreadable sample is silent here
          }
        }
        this.buffers.set(key, decoded);
      }),
    );
  }

  play(key: ExamineSound): void {
    const ctx = this.ctx;
    const list = this.buffers.get(key);
    if (ctx === null || list === undefined || list.length === 0) return;
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)] as AudioBuffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.8;
    src.connect(gain).connect(ctx.destination);
    src.start();
  }
}

/** Keyboard keys as the examine controller's presses (the game's actions: moves, jump, crouch, sprint, reload, weapons, E, Esc). */
const KEY_PRESS: Readonly<Record<string, ExamineKey>> = {
  KeyW: 'move', KeyA: 'move', KeyS: 'move', KeyD: 'move', ArrowUp: 'move', ArrowDown: 'move', ArrowLeft: 'move', ArrowRight: 'move',
  Space: 'jump', ControlLeft: 'crouch', KeyC: 'crouch', ShiftLeft: 'sprint', KeyR: 'reload',
  Digit1: 'weapon', Digit2: 'weapon', Digit3: 'weapon', KeyV: 'shove', KeyE: 'interact', Escape: 'pause',
};
/** Standard-mapping controller buttons as the controller's presses. */
const PAD_PRESS: Readonly<Record<number, ExamineKey>> = { 0: 'padA', 1: 'padB', 2: 'padX', 4: 'padLB', 5: 'padRB', 6: 'padLT', 7: 'padRT', 9: 'padMenu' };

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const ui = document.querySelector<HTMLElement>('#ui')!;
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
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });

  // The game's pieces: the held object on a slot, the controller, the verb label and the subtitles.
  const events = new EventBus();
  const settings = { get: () => ({ subtitles: true }) } as unknown as SettingsStore;
  const subtitles = new Subtitles(ui, events, settings);
  const verb = new ExamineVerb(ui);
  const slot = new SandboxSlot(camera);
  const audio = new ExamineAudio();
  const flags: ExamineFlags = {};
  let difficulty = params.get('difficulty') === 'story' ? 'story' : 'standard';
  let background: Background = params.get('bg') === 'lit' || params.get('bg') === 'unlit' ? (params.get('bg') as Background) : 'sweep';
  let focusGoal = 1;
  let zoom = 1;
  let sensitivity = 1;
  const held = new ExamineHeld({
    camera,
    viewmodel: slot,
    baseUrl: import.meta.env.BASE_URL,
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
    look: () => ({ sensitivity, invertY: false }),
  });
  const lines = new Map(examineLines.lines.map((l) => [l.id, l]));
  const itemName = (id: string): string => (items as Record<string, { name?: string }>)[id]?.name ?? id;
  const toast = document.querySelector<HTMLElement>('#toast')!;
  let toastTimer = 0;
  const controller = new ExamineController({
    stage: held,
    flags: () => flags,
    difficulty: () => difficulty,
    say: (id) => {
      const line = lines.get(id);
      if (line === undefined) return false;
      const duration = Math.max(line.minDuration, 2.8);
      events.emit('subtitle:show', { id, speaker: line.speaker, name: 'Jay', text: line.text, emote: 'neutral', channel: 'local', priority: 'hint', duration });
      setTimeout(() => events.emit('subtitle:hide', { id }), duration * 1000);
      return true;
    },
    give: (item) => {
      toast.textContent = `Picked up: ${itemName(item)}`;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => (toast.hidden = true), 3000);
    },
    sound: (s) => audio.play(s),
    control: { push: () => () => undefined },
    setVerb: (v) => verb.set(v),
    focus: (z) => {
      focusGoal = z;
    },
    events,
  });

  // ---- input: the same routes as the game (session.ts `examineStepInput`), from the browser
  const pressed = new Set<ExamineKey>();
  let wheel = 0;
  const look = { x: 0, y: 0 };
  const locked = (): boolean => document.pointerLockElement === canvas;
  let current = (params.get('object') ?? '') in EXAMINE_OBJECTS ? (params.get('object') as string) : (Object.keys(EXAMINE_OBJECTS)[0] as string);

  const press = (key: ExamineKey): void => {
    audio.unlock();
    if (!controller.active) return;
    pressed.add(key);
  };
  const open = (id = current): void => {
    audio.unlock();
    current = id;
    if (controller.active) controller.close({ instant: true, silent: true });
    controller.open(id);
    render();
  };

  addEventListener('keydown', (e) => {
    const key = KEY_PRESS[e.code];
    if (key === undefined || e.repeat || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    if (controller.active) press(key);
    else if (key === 'interact') open();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (controller.active) wheel += Math.sign(e.deltaY);
  }, { passive: false });
  let drag: { x: number; y: number; start: { x: number; y: number }; moved: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (e.button === 2) {
      press('aim');
      return;
    }
    if (!controller.active) {
      open();
      return;
    }
    if (locked()) {
      press('fire');
      return;
    }
    drag = { x: e.clientX, y: e.clientY, start: { x: e.clientX, y: e.clientY }, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!controller.active) return;
    if (locked()) {
      look.x += e.movementX;
      look.y += e.movementY;
    } else if (drag !== null) {
      look.x += e.clientX - drag.x;
      look.y += e.clientY - drag.y;
      drag.moved = Math.hypot(e.clientX - drag.start.x, e.clientY - drag.start.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  canvas.addEventListener('pointerup', () => {
    // A click that did not turn the object acts on the part under the dot.
    if (drag !== null && drag.moved < 4) press('fire');
    drag = null;
  });
  // Lock the pointer on the first click when it can (the game's look); without it, drag turns the object.
  canvas.addEventListener('dblclick', () => void canvas.requestPointerLock?.());
  const padPrev = new Map<number, boolean>();
  let padMoved = false;
  const readPad = (dt: number): void => {
    const pad = navigator.getGamepads?.().find((p) => p !== null && p !== undefined) ?? null;
    if (pad === null) return;
    for (const [i, key] of Object.entries(PAD_PRESS)) {
      const on = pad.buttons[Number(i)]?.pressed === true;
      if (on && padPrev.get(Number(i)) !== true) press(key);
      padPrev.set(Number(i), on);
    }
    const dead = (v: number): number => (Math.abs(v) < 0.15 ? 0 : v);
    look.x += dead(pad.axes[2] ?? 0) * 700 * dt;
    look.y += dead(pad.axes[3] ?? 0) * 700 * dt;
    const moving = Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.5;
    if (moving && !padMoved) press('padMove');
    padMoved = moving;
  };

  // ---- the panel
  const panel = document.querySelector<HTMLElement>('#panel')!;
  const info = document.querySelector<HTMLElement>('#info')!;
  const ids = Object.keys(EXAMINE_OBJECTS);
  function render(): void {
    panel.textContent = '';
    const h = (text: string): void => {
      const e = document.createElement('h3');
      e.textContent = text;
      panel.append(e);
    };
    const button = (text: string, on: () => void, opts: { active?: boolean } = {}): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = text;
      if (opts.active === true) b.className = 'on';
      b.onclick = (e) => {
        on();
        (e.currentTarget as HTMLElement).blur();
      };
      return b;
    };
    h('Object');
    for (const id of ids) panel.append(button(EXAMINE_OBJECTS[id]!.name, () => open(id), { active: current === id }));
    panel.append(button('Reset object', () => reset(current)), button(controller.active ? 'Put away' : 'Pick up', () => (controller.active ? controller.close() : open())));
    h('Hint glint');
    panel.append(button('Story (10 s)', () => setDifficulty('story'), { active: difficulty === 'story' }), button('Standard (20 s)', () => setDifficulty('standard'), { active: difficulty === 'standard' }));
    h('Wall behind');
    for (const bg of ['unlit', 'lit', 'sweep'] as const) panel.append(button(bg, () => setBackground(bg), { active: background === bg }));
    h('Turn speed');
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0.3';
    slider.max = '3';
    slider.step = '0.1';
    slider.value = String(sensitivity);
    slider.oninput = () => (sensitivity = Number(slider.value));
    panel.append(slider);
    const help = document.createElement('p');
    help.className = 'help';
    help.textContent = 'Drag (or double-click to lock the pointer) turns it. Click acts on the part under the dot. Wheel twists a dial. Right click, E, Esc, W/A/S/D or controller B put it away; E or a click picks it up.';
    panel.append(help);
  }

  function setDifficulty(d: 'story' | 'standard'): void {
    difficulty = d;
    render();
  }
  function setBackground(bg: Background): void {
    background = bg;
    wallLight.visible = bg !== 'unlit';
    render();
  }
  function reset(id: string): void {
    for (const k of Object.keys(flags)) if (k.startsWith(`examine.${id}.`) || k.startsWith('examine_')) delete flags[k];
    open(id);
  }
  events.on('examine:closed', () => render());
  events.on('examine:opened', () => render());

  // ---- the loop
  let lastFrame = performance.now();
  let acc = 0;
  let t = 0;
  const loop = (): void => {
    const now = performance.now();
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    t += dt;
    readPad(dt);
    // Fixed steps read the presses and the wheel; the frame turns the object by the look delta (the game's order).
    acc += dt;
    while (acc >= FIXED_STEP) {
      acc -= FIXED_STEP;
      const input: ExamineStepInput = { pressed, wheel };
      controller.step(input);
      pressed.clear();
      wheel = 0;
    }
    controller.frame(dt, look);
    look.x = look.y = 0;
    // The camera's focus zoom while examining (80 degrees to about 68).
    zoom += (focusGoal - zoom) * (1 - Math.exp(-dt / FOCUS_ZOOM_TAU));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV) / 2) / zoom));
    camera.updateProjectionMatrix();
    slot.update(dt);
    // The wall behind: a slow light across it, or held in place.
    if (background === 'sweep') wallLight.target.position.set(Math.sin(t * 0.22) * 2.6, 1.4 + Math.sin(t * 0.13) * 0.5, -2.6);
    else wallLight.target.position.set(0, 1.4, -2.6);
    renderer.render(scene, camera);
    const l = controller.logic;
    info.textContent = controller.active && l !== null
      ? `${l.def.name} | target ${controller.targeted ?? '-'} | glint ${controller.glinting ?? '-'} (after ${hintSeconds(difficulty)} s) | ${Object.entries(l.states()).map(([k, v]) => `${k} ${v}`).join(', ')}`
      : `nothing held | ${controller.finished(current, flags) ? `${EXAMINE_OBJECTS[current]!.name} is finished (Reset object)` : 'E or a click picks it up'}`;
  };
  renderer.setAnimationLoop(loop);
  setBackground(background);
  render();

  await held.preload();
  if (params.get('object') !== null) open();
  addEventListener('beforeunload', () => {
    controller.dispose();
    held.dispose();
    verb.dispose();
  });

  /** Automation: the real controller and stage, the inputs by name, and the older direct hooks. */
  (window as unknown as Record<string, unknown>).examine = {
    ids,
    ready: true,
    controller,
    held,
    camera,
    flags,
    events,
    open,
    close: () => controller.close(),
    reset,
    select: open,
    setLit: (on: boolean) => setBackground(on ? 'lit' : 'unlit'),
    setBackground,
    setDifficulty,
    /** Presses by name for the next fixed step (`fire`, `aim`, `interact`, `padRT`, ...). */
    press,
    /** A wheel of `n` notches (+ toward the player). */
    scroll: (n: number) => (wheel += n),
    /** A look delta in pixels for the next frame. */
    turn: (dx: number, dy: number) => {
      look.x += dx;
      look.y += dy;
    },
    state: () => {
      const l = controller.logic;
      return {
        active: controller.active,
        object: controller.object,
        raised: held.raised(),
        targeted: controller.targeted,
        glinting: controller.glinting,
        states: l?.states() ?? null,
        solved: l?.solved() ?? false,
        flags: { ...flags },
      };
    },
    model: () => held.held,
    logic: () => controller.logic,
    /** Direct act on a part of the held object (as the controller would, bypassing the dot), saved to the flags. */
    act: (part: string, dir: 1 | -1 = 1) => {
      const l = controller.logic;
      if (l === null) return null;
      const out = l.act(part, dir);
      Object.assign(flags, l.toFlags());
      return out;
    },
    solve: () => {
      const l = controller.logic;
      if (l === null) return;
      for (const step of l.solvePath() ?? []) l.act(step.part, step.dir);
      Object.assign(flags, l.toFlags());
    },
    setTurn: (yawDeg: number, pitchDeg: number, rollDeg = 0) => {
      const m = held.held;
      if (m === null) return;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yawDeg));
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(pitchDeg)));
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(rollDeg)));
      m.object.quaternion.copy(q);
    },
    flagKey: examineFlagKey,
    subtitles,
  };
}

void boot();
