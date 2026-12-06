import * as THREE from 'three';
import type { EventBus } from '../core/events.ts';
import { GamepadNavigation, type GamepadFrame } from '../core/gamepad.ts';
import type { ControlState } from '../actors/control.ts';
import { wrapAngle } from '../actors/springs.ts';
import { chemKeyAction, chemStateFor, chemVariant } from '../game/chemStation.ts';
import { CHEM_SYNTH_KEY, type ChemSynthHandle } from '../world/kit/chemSynth.ts';

/**
 * The bio-synthesizer played in the level (chem-synthesizer spec "The synthesizer is played in the level"; openspec
 * ep02-synth-lab D3-D4). It finds the level's machines, keeps each one in the state and batch the story flags give it,
 * and runs the close-up: `[E]` on a ready machine glides the camera from the eye into the machine without pausing,
 * the crosshair aims at its 3D switches and the fire button presses them, `1`-`4`/`R` pour and reset, and `E` or the
 * Back switch glides back. The mouse stays locked (losing pointer lock pauses the game), so the player's look, clamped
 * to a cone around the machine, turns the close-up camera instead of moving a cursor.
 */

declare module '../core/events.ts' {
  interface EventMap {
    /** `[E]` on a ready bio-synthesizer (its kit piece emits it). */
    'chem:operate': { id: string };
    /** The close-up has started on machine `id`. */
    'chem:opened': { id: string };
    /** The glide into the close-up on machine `id` has ended: the camera is at the machine (the Bio-Synthesizer card's trigger). */
    'chem:operating': { id: string };
    /** The close-up on machine `id` is stepping back. */
    'chem:closed': { id: string };
    /** Machine `id` has synthesized its batch: its done flag is already set. */
    'chem:solved': { id: string; variant: number; moves: number };
  }
}

export interface ChemOperateDeps {
  events: EventBus;
  /** The live story flags (the session's, replaced on a load). */
  flags: () => Record<string, string | number | boolean>;
  /** In play (not paused, not on the title). */
  playing: () => boolean;
  /** The mouse is locked to the game. */
  locked: () => boolean;
  controllerActive?: () => boolean;
  player: {
    readonly yaw: number;
    readonly pitch: number;
    readonly control: { push(over: Partial<ControlState>, owner?: string): () => void };
    lookAt(target: THREE.Vector3, opts?: { duration?: number; weight?: number }): void;
    clampLook(center: THREE.Vector3 | null, degrees?: number): void;
  };
  camera: THREE.PerspectiveCamera;
  setPrompt: (text: string | null) => void;
}

/** How far in front of the machine's face the close-up stands at fov 80, at its gantry height (the sandbox: 1.2 m at 56). */
const CLOSE_DISTANCE = 1.0;
const CLOSE_HEIGHT = 0.56;
const LOOK_HEIGHT = 0.4;
/** The look cone (total degrees) around the machine while operating: wide enough for the whole control deck. */
const LOOK_CONE = 72;
/** Glide rate (per second), as the sandbox's. */
const GLIDE_RATE = 6.5;
/** After the synthesis finishes, the camera holds on the reactor this long before gliding back (the sandbox's 1.65 s). */
const AUTO_EXIT = 1.65;
const OWNER = 'chem_synthesizer';

const anglesTo = (from: THREE.Vector3, to: THREE.Vector3): [number, number] => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.max(1e-4, Math.hypot(dx, dz)))];
};

/** The machines in a level's scene graph: each `chem_synthesizer` hangs its handle on its root. */
export function findChemSynths(root: THREE.Object3D): ChemSynthHandle[] {
  const out: ChemSynthHandle[] = [];
  root.traverse((o) => {
    const h = o.userData[CHEM_SYNTH_KEY] as ChemSynthHandle | undefined;
    if (h) out.push(h);
  });
  return out;
}

export class ChemOperate {
  readonly handles: readonly ChemSynthHandle[];
  private readonly d: ChemOperateDeps;
  private current: ChemSynthHandle | null = null;
  /** 0 = the player's eye, 1 = the close-up. */
  private blend = 0;
  private release: (() => void) | null = null;
  private autoExit = -1;
  private fresh = false;
  /** `chem:operating` was emitted for the current close-up. */
  private announced = false;
  private hovered: THREE.Object3D | null = null;
  private transfer = 0;
  private readonly padNavigation = new GamepadNavigation();
  private readonly framePos = new THREE.Vector3();
  private readonly frameLook = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly center = new THREE.Vector2(0, 0);
  private readonly offs: Array<() => void> = [];

  constructor(root: THREE.Object3D, deps: ChemOperateDeps) {
    this.d = deps;
    this.handles = findChemSynths(root);
    if (this.handles.length === 0) return;
    const { events } = deps;
    this.offs.push(
      events.on('chem:operate', ({ id }) => this.open(id)),
      // A restore (death restart, load) puts every machine back as its flags say, its liquid refilled.
      events.on('game:restarted', () => {
        this.close(true);
        this.fresh = true;
      }),
      events.on('level:reset', () => this.close(true)),
      events.on('player:died', () => this.close(true)),
      events.on('game:mode', ({ mode }) => {
        if (mode === 'title') this.close(true);
      }),
    );
    const onKey = (e: KeyboardEvent): void => {
      if (!this.current || e.repeat || !this.d.playing()) return;
      const act = chemKeyAction(e.code);
      if (!act) return;
      const synth = this.current.synth;
      if (act.kind === 'back') {
        if (!synth.isBusy()) this.close();
      } else synth.triggerAction(act);
    };
    const onMouse = (e: MouseEvent): void => {
      if (e.button !== 0 || !this.current || !this.d.playing() || !this.d.locked()) return;
      if (this.hovered) this.current.synth.clickMesh(this.hovered);
    };
    addEventListener('keydown', onKey);
    addEventListener('mousedown', onMouse);
    this.offs.push(() => removeEventListener('keydown', onKey), () => removeEventListener('mousedown', onMouse));
  }

  /** The close-up holds the camera (gliding in, operating, or gliding back): the player's body is hidden meanwhile. */
  get active(): boolean {
    return this.current !== null || this.blend > 0.001;
  }

  /** The machine being operated, if any. */
  get operating(): ChemSynthHandle | null {
    return this.current;
  }

  controller(frame: GamepadFrame): void {
    const synth = this.current?.synth;
    if (!synth || !this.d.playing() || synth.isBusy()) return;
    if (frame.pressed.has('B')) this.close();
    else if (frame.pressed.has('X')) synth.triggerAction({ kind: 'reset' });
    else {
      const direction = this.padNavigation.read(frame, false);
      if (direction) this.transfer = (this.transfer + (direction === 'Left' || direction === 'Up' ? 3 : 1)) % 4;
      if (frame.pressed.has('A') && this.announced) {
        const [from, to] = CONTROLLER_TRANSFERS[this.transfer]!;
        synth.triggerAction({ kind: 'pour', from, to });
      }
    }
  }

  /** Start operating machine `id` (its `[E]`). Only a ready machine opens. */
  open(id: string): void {
    if (this.current) return;
    const h = this.handles.find((x) => x.id === id);
    if (!h || h.state !== 'ready' || h.operating) return;
    this.current = h;
    h.operating = true;
    this.autoExit = -1;
    this.announced = false;
    this.transfer = 0;
    const root = h.synth.root;
    root.updateWorldMatrix(true, false);
    const fov = THREE.MathUtils.clamp(this.d.camera.fov, 40, 110);
    const dist = THREE.MathUtils.clamp((CLOSE_DISTANCE * Math.tan(THREE.MathUtils.degToRad(40))) / Math.tan(THREE.MathUtils.degToRad(fov / 2)), 0.75, 1.5);
    root.localToWorld(this.framePos.set(0, CLOSE_HEIGHT, dist));
    root.localToWorld(this.frameLook.set(0, LOOK_HEIGHT, 0));
    this.release?.();
    this.release = this.d.player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, OWNER);
    this.d.player.lookAt(this.frameLook, { duration: 0.4, weight: 1 });
    this.d.player.clampLook(this.frameLook, LOOK_CONE);
    h.onSolved = (info) => {
      const flags = this.d.flags();
      if (h.doneFlag) flags[h.doneFlag] = true;
      this.d.events.emit('chem:solved', { id: h.id, variant: h.variant, moves: info.moves });
      this.autoExit = AUTO_EXIT;
    };
    h.onExit = () => this.close();
    this.d.events.emit('chem:opened', { id: h.id });
  }

  /** Step back out (glides; `instant` cuts straight back, for a death or a restore). Not while liquid is moving. */
  close(instant = false): void {
    const h = this.current;
    if (!h) {
      if (instant) this.finish();
      return;
    }
    if (!instant && h.synth.isBusy()) return;
    h.operating = false;
    h.onSolved = null;
    h.onExit = null;
    h.synth.setHoveredMesh(null);
    this.hovered = null;
    this.current = null;
    this.autoExit = -1;
    this.d.setPrompt(null);
    this.d.events.emit('chem:closed', { id: h.id });
    if (instant) this.finish();
  }

  private finish(): void {
    this.blend = 0;
    this.release?.();
    this.release = null;
    this.d.player.clampLook(null, 0);
  }

  /**
   * Per rendered frame, after the player (and any cutscene camera) has set the camera: keep the machines in their
   * flags' state, run the close-up's timers, glide, aim and prompt.
   */
  update(frameDt: number): void {
    if (this.handles.length === 0) return;
    const flags = this.d.flags();
    for (const h of this.handles) {
      if (h.operating) continue;
      h.set(chemStateFor(flags, h.readyFlag, h.doneFlag), chemVariant(flags, h.id), this.fresh);
    }
    this.fresh = false;
    const playing = this.d.playing();
    if (playing && this.autoExit > 0) {
      this.autoExit -= frameDt;
      if (this.autoExit <= 0) this.close();
    }
    const want = this.current ? 1 : 0;
    if (playing) this.blend += (want - this.blend) * Math.min(1, frameDt * GLIDE_RATE);
    // The glide-in has ended: the camera is at the machine (the first one's Bio-Synthesizer card opens here).
    if (this.current && !this.announced && this.blend > 0.9) {
      this.announced = true;
      this.d.events.emit('chem:operating', { id: this.current.id });
    }
    if (!this.current) {
      // Control comes back halfway out, a few frames after the step-back key, so that press cannot reopen it.
      if (this.release && this.blend < 0.5) {
        this.release();
        this.release = null;
        this.d.player.clampLook(null, 0);
      }
      if (this.blend < 0.002) {
        this.blend = 0;
        return;
      }
    }
    this.applyCamera();
    if (this.current && playing) this.aim();
  }

  private applyCamera(): void {
    const cam = this.d.camera;
    const p = this.d.player;
    const s = this.blend * this.blend * (3 - 2 * this.blend);
    this.eye.copy(cam.position);
    // The close-up turns with the player's look: the same offsets from the machine as the eye has.
    const [baseYaw, basePitch] = anglesTo(this.eye, this.frameLook);
    const [frameYaw, framePitch] = anglesTo(this.framePos, this.frameLook);
    const yaw = frameYaw + wrapAngle(p.yaw - baseYaw);
    const pitch = THREE.MathUtils.clamp(framePitch + (p.pitch - basePitch), -1.4, 1.4);
    cam.position.lerpVectors(this.eye, this.framePos, s);
    cam.rotation.set(p.pitch + (pitch - p.pitch) * s, p.yaw + wrapAngle(yaw - p.yaw) * s, 0);
    cam.updateMatrixWorld();
  }

  private aim(): void {
    const h = this.current!;
    let label: string | null = null;
    if (this.blend > 0.7) {
      if (this.d.controllerActive?.()) {
        const [from, to] = CONTROLLER_TRANSFERS[this.transfer]!;
        this.hovered = h.synth.meshForAction({ kind: 'pour', from, to });
      } else {
        this.ray.setFromCamera(this.center, this.d.camera);
        const hit = this.ray.intersectObjects(h.synth.hitMeshes, false)[0];
        this.hovered = hit ? hit.object : null;
      }
      label = h.synth.setHoveredMesh(this.hovered);
    }
    this.d.setPrompt(
      h.synth.isSolved() || h.synth.isBusy()
        ? ''
        : this.d.controllerActive?.()
          ? `D-pad: select · [A] ${label?.replace(/ \[\d\]$/, '') ?? 'pour'} · [X] reset · [B] step back`
          : label
          ? `[Click] ${label}`
          : 'Aim at a switch and click · [1-4] pour · [R] reset · [E] step back',
    );
  }

  dispose(): void {
    this.close(true);
    for (const off of this.offs) off();
    this.offs.length = 0;
  }
}

const CONTROLLER_TRANSFERS = [[0, 1], [1, 0], [1, 2], [2, 1]] as const;
