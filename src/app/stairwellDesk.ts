import * as THREE from 'three';
import type { EventBus } from '../core/events.ts';
import { GamepadNavigation, type GamepadFrame } from '../core/gamepad.ts';
import type { ControlState } from '../actors/control.ts';
import type { Interactable } from '../actors/interaction.ts';
import type { CameraFeedOptions } from '../script/host.ts';
import { APPROACH_CAMERA, buildStairwellApproach } from '../world/stairwellApproach.ts';
import { LIFT_CAR_VIEW, LIFT_SHAFT_VIEW, buildStalledLiftCar, type StalledLiftCar } from '../world/stairwellLiftCar.ts';
import { DESK_BOX, SCREEN, OPERATOR_VIEW, findDeskConsole, type DeskConsole } from '../world/stairwellConsole.ts';

/**
 * The Deck 1 lobby's camera desk (openspec ep03-main-stairwell-refinement D4). Use at the desk takes it: one selected
 * view of four labelled channels shows on the desk's own screen through the session's `CameraFeeds`, the directional
 * controls (A/D or the arrows, the D-pad or the stick) cycle the channels, and Back (E, Backspace, the controller's B)
 * leaves. The room stays audible and the player stays in it. Taking the desk
 * steps Okafor up to its lip and locks the view on the monitor centre; the selected channel's key
 * on the console lights warm, and leaving releases the shot where it is.
 *
 * It emits `stairwell:camera { channel }` on entry, on each switch and on exit (`null`: the view is released). Choosing
 * a channel never advances the encounter: lighting and confirming the car are the encounter's own triggers.
 *
 * The desk is available from `inspect` through `approach` (`stairwell:state`, the set piece's). Leaving that range (the
 * first blow), a level reset, a restart, a death, the title and disposal all release it at once, so no desk input or
 * view survives them. Off the desk the feed is off and its screen hidden, so a hidden feed never renders.
 */

export type DeskChannel = 1 | 2 | 3 | 4;

export interface DeskView {
  readonly channel: DeskChannel;
  readonly label: string;
  readonly from: { x: number; y: number; z: number };
  readonly lookAt: { x: number; y: number; z: number };
  readonly fov: number;
}

/** The four channels in desk order (D4 table). The car and its shaft are the offstage set in `stairwellLiftCar.ts`. */
export const DESK_VIEWS: readonly DeskView[] = [
  { channel: 1, label: 'CAM 01 · LIFT 01 CAR', ...LIFT_CAR_VIEW },
  { channel: 2, label: APPROACH_CAMERA.label, from: APPROACH_CAMERA.from, lookAt: APPROACH_CAMERA.lookAt, fov: APPROACH_CAMERA.fov },
  { channel: 3, label: 'CAM 03 · LIFT 01 SHAFT', ...LIFT_SHAFT_VIEW },
  { channel: 4, label: 'CAM 04 · DECK 9 LANDING', from: { x: 5.4, y: 35.1, z: -1.9 }, lookAt: { x: 3.15, y: 33.05, z: -5.25 }, fov: 62 },
];

/** Encounter states in which the desk can be taken (D3: inspect through approach). */
export const DESK_STATES: ReadonlySet<string> = new Set(['inspect', 'car_lit', 'car_confirmed', 'motion_alert', 'approach']);

export const DESK_FEED_ID = 'stair_desk';
/** The desk's use box (the `stairwell:desk` collider in `stairwellTower.ts`). */
export { DESK_BOX };
const OWNER = 'stairwell_desk';
/** The same screen centre for every channel, regardless of approach direction. */
const SCREEN_AT = new THREE.Vector3(SCREEN.x, SCREEN.y, SCREEN.z);
const OPERATOR_STAND = new THREE.Vector3(OPERATOR_VIEW.stand.x, OPERATOR_VIEW.stand.y, OPERATOR_VIEW.stand.z);
const OPERATOR_STEP_SPEED = 1.6;

/** What a key does at the desk: cycle (-1 / +1), leave, or nothing. */
export function deskKeyAction(code: string): -1 | 1 | 'back' | null {
  switch (code) {
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'KeyA':
    case 'KeyW':
      return -1;
    case 'ArrowRight':
    case 'ArrowDown':
    case 'KeyD':
    case 'KeyS':
      return 1;
    case 'KeyE':
    case 'Backspace':
      return 'back';
    default:
      return null;
  }
}

/** The next channel `dir` steps from `from`, wrapping 4 -> 1 and 1 -> 4. */
export function nextChannel(from: DeskChannel, dir: -1 | 1): DeskChannel {
  return ((((from - 1 + dir) % 4) + 4) % 4 + 1) as DeskChannel;
}

export interface StairwellDeskDeps {
  events: EventBus;
  /** The level group: holds the tagged monitor; the corridor view's set is added here, hidden until watched. */
  root: THREE.Object3D;
  feeds: { apply(id: string, opts: CameraFeedOptions): void };
  player: {
    readonly control: { push(over: Partial<ControlState>, owner?: string): () => void };
    lookAt(target: THREE.Vector3, opts?: { duration?: number; weight?: number }): void;
    /** The operator shot: a short step to the desk's lip and a held, magnified view of the console. Without them the view only turns to the screen. */
    walkTo?(pos: THREE.Vector3, speed?: number): Promise<void>;
    cancelWalk?(): void;
    frameView?(target: THREE.Vector3 | null, opts?: { duration?: number; give?: number; zoom?: number }): void;
  };
  /** In play (not paused, not on the title). */
  playing: () => boolean;
  reducedMotion?: () => boolean;
  onKey?: () => void;
  /** Key events (the window in the game; a stub in tests). Omit for no keyboard. */
  keys?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  /** Builds the corridor set for channel 2 (the relocated approach); tests stub it. */
  buildApproach?: () => { root: THREE.Object3D; dispose(): void };
  /** Builds the stalled car and its shaft for channels 1 and 3; tests stub it. */
  buildLiftCar?: () => StalledLiftCar;
  /** Milliseconds clock (performance.now in the game). */
  now?: () => number;
}

/** After leaving, the desk's use stays off this long, so the Back press cannot also re-enter it. */
const REENTRY_MS = 250;

export class StairwellDesk {
  private readonly d: StairwellDeskDeps;
  private state: string | null = null;
  private current: DeskChannel | null = null;
  private release: (() => void) | null = null;
  private readonly screen: THREE.Mesh | null = null;
  /** The console's channel keys (the selected one lit), when the level has the console. */
  private readonly console: DeskConsole | null;
  private framed = false;
  private readonly screenBase = new THREE.MeshBasicMaterial({ color: 0x020609 });
  private readonly approach: { root: THREE.Object3D; dispose(): void } | null = null;
  /** The stalled car set (3.3 lights it and settles the bag through this). */
  readonly liftCar: StalledLiftCar;
  private readonly padNavigation = new GamepadNavigation();
  private readonly offs: Array<() => void> = [];
  private disposed = false;
  private leftAt = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(deps: StairwellDeskDeps) {
    this.d = deps;
    this.now = deps.now ?? (() => performance.now());
    const monitors: THREE.Object3D[] = [];
    deps.root.traverse((o) => {
      if (o.userData['stairDeskMonitor']) monitors.push(o);
    });
    const monitor = monitors[0];
    if (monitor) {
      // The live view sits just proud of the status screen, shown only while the desk is taken.
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.6), this.screenBase);
      screen.name = `feed:${DESK_FEED_ID}`;
      screen.position.z = 0.004;
      screen.visible = false;
      monitor.add(screen);
      this.screen = screen;
    }
    this.console = findDeskConsole(deps.root);
    this.console?.setChannel(null);
    const approach = (deps.buildApproach ?? buildStairwellApproach)();
    approach.root.visible = false;
    approach.root.name = 'stairwell_desk_approach_set';
    deps.root.add(approach.root);
    this.approach = approach;
    // The stalled car and its shaft, offstage and unlit (channels 1 and 3); shown only while one of them is watched.
    const liftCar = (deps.buildLiftCar ?? buildStalledLiftCar)();
    liftCar.root.visible = false;
    deps.root.add(liftCar.root);
    this.liftCar = liftCar;

    const { events } = deps;
    const release = (): void => this.exit();
    this.offs.push(
      events.on('stairwell:state', ({ state }) => {
        this.state = state;
        if (!this.available) this.exit();
      }),
      events.on('level:reset', release),
      events.on('game:restarted', release),
      events.on('player:died', release),
      events.on('game:mode', ({ mode }) => {
        if (mode === 'title') this.exit();
      }),
    );
    if (deps.keys) {
      const onKey = (e: Event): void => {
        const k = e as KeyboardEvent;
        if (this.current === null || k.repeat || !this.d.playing()) return;
        const act = deskKeyAction(k.code);
        if (act === 'back') this.exit();
        else if (act !== null) this.select(nextChannel(this.current, act));
      };
      deps.keys.addEventListener('keydown', onKey);
      this.offs.push(() => deps.keys!.removeEventListener('keydown', onKey));
    }
  }

  /** The desk can be taken now (the encounter is between inspect and approach). */
  get available(): boolean {
    return !this.disposed && this.state !== null && DESK_STATES.has(this.state);
  }

  /** The selected channel, or `null` off the desk. */
  get channel(): DeskChannel | null {
    return this.current;
  }

  get active(): boolean {
    return this.current !== null;
  }

  /** The desk's `[E]`, for the session's interactions. */
  interactable(): Interactable {
    return {
      id: 'stairwell_desk',
      prompt: 'Use camera desk',
      box: DESK_BOX,
      // The Back press that left the desk is still this step's use press: it must not sit straight back down.
      enabled: () => this.available && !this.active && this.now() - this.leftAt > REENTRY_MS,
      use: () => this.enter(),
    };
  }

  /** Take the desk on channel 1 (or `channel`). */
  enter(channel: DeskChannel = 1): void {
    if (this.active || !this.available) return;
    this.release?.();
    const player = this.d.player;
    this.release = player.control.push({ move: 'locked', look: 'locked', weapons: false, interact: false }, OWNER);
    if (player.walkTo && player.frameView) {
      void player.walkTo(OPERATOR_STAND, OPERATOR_STEP_SPEED);
      player.frameView(SCREEN_AT, { duration: 0.7, zoom: this.d.reducedMotion?.() ? 1 : OPERATOR_VIEW.zoom });
      this.framed = true;
    } else {
      player.lookAt(SCREEN_AT, { duration: 0.35, weight: 1 });
    }
    if (this.screen) this.screen.visible = true;
    this.select(channel);
  }

  /** Switch the view (only at the desk). Re-selecting the shown channel does nothing. */
  select(channel: DeskChannel): void {
    if (this.release === null || this.current === channel) return;
    const view = DESK_VIEWS[channel - 1]!;
    const entering = this.current === null;
    this.current = channel;
    if (!entering) this.d.onKey?.();
    if (this.approach) this.approach.root.visible = channel === 2;
    this.liftCar.root.visible = channel === 1 || channel === 3;
    this.console?.setChannel(channel);
    this.d.feeds.apply(DESK_FEED_ID, { state: 'live', fullscreen: false, look: 'surveillance', label: view.label, from: view.from, lookAt: view.lookAt, fov: view.fov });
    this.d.events.emit('stairwell:camera', { channel });
  }

  /** Cycle the view by one channel. */
  cycle(dir: -1 | 1): void {
    if (this.current !== null) this.select(nextChannel(this.current, dir));
  }

  /** Leave the desk: input back, feed off and hidden, the view released. Safe to call off the desk. */
  exit(): void {
    if (this.release === null) return;
    this.release();
    this.release = null;
    if (this.framed) {
      this.framed = false;
      this.d.player.cancelWalk?.();
      this.d.player.frameView?.(null);
    }
    this.current = null;
    this.console?.setChannel(null);
    this.leftAt = this.now();
    if (this.screen) this.screen.visible = false;
    if (this.approach) this.approach.root.visible = false;
    this.liftCar.root.visible = false;
    this.d.feeds.apply(DESK_FEED_ID, { state: 'off', fullscreen: false, from: null, lookAt: null });
    this.d.events.emit('stairwell:camera', { channel: null });
  }

  /** The controller at the desk: B leaves, D-pad or stick cycles. Returns true when the desk took the frame. */
  controller(frame: GamepadFrame): boolean {
    if (!this.active || !this.d.playing()) return false;
    if (frame.pressed.has('B')) {
      this.exit();
      return true;
    }
    const direction = this.padNavigation.read(frame);
    if (direction) this.cycle(direction === 'Left' || direction === 'Up' ? -1 : 1);
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.exit();
    this.disposed = true;
    for (const off of this.offs.splice(0)) off();
    this.approach?.dispose();
    this.liftCar.dispose();
    this.screenBase.dispose();
    if (this.screen) {
      this.screen.removeFromParent();
      this.screen.geometry.dispose();
    }
  }
}
