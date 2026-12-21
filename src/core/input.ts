import { ACTIONS, type Action, type Keymap } from '../data/types/keymap.ts';
import type { EventBus } from './events.ts';
import { EMPTY_GAMEPAD, XBOX_ACTIONS, type GamepadFrame, type GamepadInput } from './gamepad.ts';
import { requestNativePointerLock } from './pointerLock.ts';

/**
 * Keyboard, mouse, and controller actions. Edge states (pressed/released) are
 * per simulation step: call `endStep()` after each fixed update so a press is
 * seen exactly once. Mouse look deltas are per rendered frame: `consumeLook()`.
 */
export class Input {
  locked = false;
  private readonly target: HTMLElement;
  private readonly keymap: Keymap;
  private readonly gamepad: GamepadInput | undefined;
  private readonly down = new Set<string>();
  private readonly pressed = new Set<Action>();
  private readonly released = new Set<Action>();
  private readonly padPressed = new Set<Action>();
  private readonly padReleased = new Set<Action>();
  private pad = EMPTY_GAMEPAD;
  private padCutscene = false;
  private sprintToggled = false;
  private lookX = 0;
  private lookY = 0;
  private wheelDelta = 0;
  private readonly cleanup: Array<() => void> = [];

  constructor(target: HTMLElement, keymap: Keymap, events: EventBus, gamepad?: GamepadInput) {
    this.target = target;
    // A same-canvas visit change can inherit an existing lock without another pointerlockchange.
    this.locked = document.pointerLockElement === target;
    this.keymap = keymap;
    this.gamepad = gamepad;

    const listen = <K extends keyof WindowEventMap>(
      type: K,
      fn: (e: WindowEventMap[K]) => void,
      opts?: AddEventListenerOptions,
    ): void => {
      window.addEventListener(type, fn, opts);
      this.cleanup.push(() => window.removeEventListener(type, fn, opts));
    };

    listen('keydown', (e) => {
      // Tab is the objective key in-game, but must keep moving focus in menus.
      if (e.code === 'Tab' && this.locked) e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    listen('keyup', (e) => this.release(e.code));
    listen('mousedown', (e) => this.press(`Mouse${e.button}`));
    listen('mouseup', (e) => this.release(`Mouse${e.button}`));
    listen('contextmenu', (e) => {
      if (this.locked) e.preventDefault();
    });
    listen('mousemove', (e) => {
      if (!this.locked) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
    listen('wheel', (e) => {
      this.wheelDelta += Math.sign(e.deltaY);
    }, { passive: true });
    listen('blur', () => this.reset());
    // pointerlockchange fires on document (DocumentEventMap), not window.
    const onLockChange = (): void => {
      this.locked = document.pointerLockElement === this.target;
      if (this.locked && this.gamepad) this.gamepad.active = false;
      if (!this.locked) this.reset();
      events.emit('input:pointerLock', { locked: this.locked });
    };
    document.addEventListener('pointerlockchange', onLockChange);
    this.cleanup.push(() => document.removeEventListener('pointerlockchange', onLockChange));
  }

  get controllerActive(): boolean {
    return this.gamepad?.active ?? false;
  }

  requestLock(): void {
    if (!this.locked && !this.controllerActive) requestNativePointerLock(this.target);
  }

  private waitForNeutral = false;

  /** A key or stick held during the shot must not cause the first audible step. */
  discardMovement(): void {
    for (const action of ['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'sprint', 'jump'] as const) {
      for (const code of this.keymap[action]) this.release(code);
      this.pressed.delete(action);
      this.padPressed.delete(action);
    }
    this.clearControllerSprint();
    this.waitForNeutral = this.pad.move.x !== 0 || this.pad.move.y !== 0;
  }

  /** Ignore keys and clicks that happened while the previous view still owned control. */
  discardActions(): void {
    this.reset();
    this.wheelDelta = 0;
    this.endStep();
  }

  setGamepad(frame: GamepadFrame, cutscene = false): void {
    if (this.waitForNeutral) {
      if (!frame.connected || (!frame.move.x && !frame.move.y)) this.waitForNeutral = false;
      else frame = { ...frame, move: { x: 0, y: 0 } };
    }
    const previous = this.pad;
    const wasSprinting = this.sprintToggled;
    const oldCutscene = this.padCutscene;
    this.pad = frame;
    this.padCutscene = cutscene;
    if (!frame.connected) {
      this.padPressed.clear();
      this.padReleased.clear();
      this.sprintToggled = false;
    } else if (!cutscene && frame.pressed.has('LS')) {
      this.sprintToggled = !this.sprintToggled;
    }
    for (const action of ACTIONS) {
      const before = this.keyboardDown(action) || this.padDown(action, previous, wasSprinting, oldCutscene);
      this.recordEdge(action, before, this.padPressed, this.padReleased);
    }
  }

  clearControllerSprint(): void {
    this.sprintToggled = false;
  }

  get controllerSprinting(): boolean {
    return this.sprintToggled;
  }

  private padDown(action: Action, frame = this.pad, sprint = this.sprintToggled, cutscene = this.padCutscene): boolean {
    if (action === 'sprint') return !cutscene && sprint;
    if (action === 'skipCutscene') return cutscene && frame.down.has('A');
    if (cutscene && action === 'jump') return false;
    if (action === 'moveForward') return frame.move.y < 0;
    if (action === 'moveBack') return frame.move.y > 0;
    if (action === 'moveLeft') return frame.move.x < 0;
    if (action === 'moveRight') return frame.move.x > 0;
    const button = XBOX_ACTIONS[action];
    return button !== undefined && frame.down.has(button);
  }

  private keyboardDown(action: Action): boolean {
    return this.keymap[action].some((code) => this.down.has(code));
  }

  isDown(action: Action): boolean {
    return this.keyboardDown(action) || this.padDown(action);
  }

  wasPressed(action: Action): boolean {
    return this.pressed.has(action) || this.padPressed.has(action);
  }

  wasReleased(action: Action): boolean {
    return this.released.has(action) || this.padReleased.has(action);
  }

  controllerWasPressed(action: Action): boolean {
    return this.padPressed.has(action);
  }

  /** Keyboard axes take precedence when the corresponding keys are held. */
  axis(negative: Action, positive: Action): number {
    const neg = this.keyboardDown(negative);
    const pos = this.keyboardDown(positive);
    if (neg || pos) return Number(pos) - Number(neg);
    if (negative === 'moveBack' && positive === 'moveForward') return -this.pad.move.y;
    if (negative === 'moveLeft' && positive === 'moveRight') return this.pad.move.x;
    return Number(this.padDown(positive)) - Number(this.padDown(negative));
  }

  get controllerLooking(): boolean {
    return this.pad.look.x !== 0 || this.pad.look.y !== 0;
  }

  /** Mouse movement plus stick turning over this rendered frame, in equivalent pixels. */
  consumeLook(frameDt = 0): { x: number; y: number } {
    const stickRate = 1400;
    const out = { x: this.lookX + this.pad.look.x * stickRate * frameDt, y: this.lookY + this.pad.look.y * stickRate * frameDt };
    this.lookX = 0;
    this.lookY = 0;
    return out;
  }

  /** Wheel notches since the last call (+ = down). */
  consumeWheel(): number {
    const w = this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }

  endStep(): void {
    this.pressed.clear();
    this.released.clear();
    this.padPressed.clear();
    this.padReleased.clear();
  }

  dispose(): void {
    for (const fn of this.cleanup) fn();
    this.cleanup.length = 0;
  }

  private press(code: string): void {
    this.updateKey(code, true);
  }

  private release(code: string): void {
    this.updateKey(code, false);
  }

  private updateKey(code: string, down: boolean): void {
    if (this.down.has(code) === down) return;
    const changed = ACTIONS.filter((action) => this.keymap[action].includes(code));
    const before = changed.map((action) => this.isDown(action));
    if (down) this.down.add(code);
    else this.down.delete(code);
    changed.forEach((action, index) => this.recordEdge(action, before[index]!));
  }

  private recordEdge(action: Action, before: boolean, pressed = this.pressed, released = this.released): void {
    const after = this.isDown(action);
    if (after && !before) pressed.add(action);
    else if (!after && before) released.add(action);
  }

  private reset(): void {
    for (const code of this.down) this.release(code);
    this.pressed.clear();
    this.lookX = 0;
    this.lookY = 0;
  }
}
