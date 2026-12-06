import type { Action } from '../data/types/keymap.ts';

const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'Up', 'Down', 'Left', 'Right'] as const;
export type PadButton = (typeof BUTTONS)[number];

export const XBOX_ACTIONS: Readonly<Partial<Record<Action, PadButton>>> = {
  aim: 'LT', fire: 'RT', shove: 'LB', interact: 'RB', jump: 'A', crouch: 'B',
  reload: 'X', objective: 'Y', sprint: 'LS', flashlight: 'Up', navPulse: 'Down',
  weapon1: 'Left', weapon2: 'Right', map: 'View', pause: 'Menu', skipCutscene: 'A',
};

export function xboxButtonLabel(button: PadButton): string {
  if (button === 'LS') return 'Left stick click';
  if (button === 'RS') return 'Right stick click';
  return button === 'Up' || button === 'Down' || button === 'Left' || button === 'Right' ? `D-pad ${button}` : button;
}

type Stick = { x: number; y: number };
const ZERO: Stick = { x: 0, y: 0 };
const NO_BUTTONS: ReadonlySet<PadButton> = new Set();
const DEAD_ZONE = 0.18;

function stick(x = 0, y = 0): Stick {
  const magnitude = Math.hypot(x, y);
  if (magnitude <= DEAD_ZONE) return ZERO;
  const scale = (Math.min(magnitude, 1) - DEAD_ZONE) / ((1 - DEAD_ZONE) * magnitude);
  return { x: x * scale, y: y * scale };
}

export interface GamepadFrame {
  readonly connected: boolean;
  readonly down: ReadonlySet<PadButton>;
  readonly pressed: ReadonlySet<PadButton>;
  readonly move: Stick;
  readonly look: Stick;
}

type GamepadState = Pick<Gamepad, 'index' | 'connected' | 'mapping' | 'axes' | 'buttons'>;

export const EMPTY_GAMEPAD: GamepadFrame = { connected: false, down: NO_BUTTONS, pressed: NO_BUTTONS, move: ZERO, look: ZERO };

export function gamepadUsed(frame: GamepadFrame): boolean {
  return frame.pressed.size > 0 || frame.move !== ZERO || frame.look !== ZERO;
}

export class GamepadInput {
  active = false;
  private index: number | null = null;
  private hadController = false;
  private rearm = false;
  private raw: GamepadFrame = EMPTY_GAMEPAD;
  private lastDown: ReadonlySet<PadButton> = NO_BUTTONS;
  private blocked = new Set<PadButton>();
  private blockMove = false;
  private blockLook = false;
  private readonly listeners = new Set<(frame: GamepadFrame) => boolean | void>();

  onFrame(listener: (frame: GamepadFrame) => boolean | void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Inputs held when the active screen changes must return to neutral. */
  quarantine(): void {
    this.blocked = new Set(this.raw.down);
    this.blockMove = this.raw.move !== ZERO;
    this.blockLook = this.raw.look !== ZERO;
  }

  interrupt(): void {
    this.active = false;
    this.rearm = this.hadController;
    this.index = null;
    this.raw = EMPTY_GAMEPAD;
    this.lastDown = NO_BUTTONS;
    this.quarantine();
    this.emit(EMPTY_GAMEPAD);
  }

  sample(pads: readonly (GamepadState | null)[]): void {
    const current = this.index === null ? null : pads[this.index];
    if (this.index !== null && (!current?.connected || current.mapping !== 'standard')) this.interrupt();
    const pad = current?.connected && current.mapping === 'standard'
      ? current
      : pads.find((candidate) => candidate?.connected && candidate.mapping === 'standard');
    if (!pad) return;
    this.index = pad.index;
    this.hadController = true;
    const rawDown = new Set(BUTTONS.filter((_, i) => {
      const button = pad.buttons[i];
      return button?.pressed || (button?.value ?? 0) >= 0.5;
    }));
    const move = stick(pad.axes[0], pad.axes[1]);
    const look = stick(pad.axes[2], pad.axes[3]);
    this.raw = { connected: true, down: rawDown, pressed: NO_BUTTONS, move, look };
    if (this.rearm) {
      this.quarantine();
      this.rearm = false;
    }
    for (const button of this.blocked) if (!rawDown.has(button)) this.blocked.delete(button);
    if (move === ZERO) this.blockMove = false;
    if (look === ZERO) this.blockLook = false;
    const down = new Set([...rawDown].filter((button) => !this.blocked.has(button)));
    const pressed = new Set([...down].filter((button) => !this.lastDown.has(button)));
    this.lastDown = down;
    this.emit({ connected: true, down, pressed, move: this.blockMove ? ZERO : move, look: this.blockLook ? ZERO : look });
  }

  private emit(frame: GamepadFrame): void {
    if (gamepadUsed(frame)) this.active = true;
    for (const listener of [...this.listeners]) {
      if (this.listeners.has(listener) && listener(frame)) break;
    }
  }
}

export type PadDirection = 'Up' | 'Down' | 'Left' | 'Right';
const DIRECTIONS: readonly PadDirection[] = ['Up', 'Down', 'Left', 'Right'];

export class GamepadNavigation {
  private previous: PadDirection | null = null;
  private next = 0;

  read(frame: GamepadFrame, stick = true, now = performance.now()): PadDirection | null {
    let direction = DIRECTIONS.find((button) => frame.down.has(button)) ?? null;
    if (!direction && stick) {
      const { x, y } = frame.move;
      if (Math.abs(y) > Math.abs(x) && Math.abs(y) > 0.4) direction = y > 0 ? 'Down' : 'Up';
      else if (Math.abs(x) > 0.4) direction = x > 0 ? 'Right' : 'Left';
    }
    if (direction === this.previous && now < this.next) return null;
    this.next = now + (direction === this.previous ? 110 : 330);
    this.previous = direction;
    return direction;
  }
}

export function startGamepadPolling(input: GamepadInput): () => void {
  let raf = 0;
  let available = typeof navigator.getGamepads === 'function';
  const tick = (): void => {
    if (!available) return;
    if (!document.hidden && document.hasFocus()) {
      let pads: (Gamepad | null)[];
      try {
        pads = navigator.getGamepads();
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error;
        available = false;
        input.interrupt();
        return;
      }
      input.sample(pads);
    }
    raf = requestAnimationFrame(tick);
  };
  const interrupt = (): void => input.interrupt();
  const hidden = (): void => { if (document.hidden) interrupt(); };
  addEventListener('blur', interrupt);
  document.addEventListener('visibilitychange', hidden);
  if (available) raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener('blur', interrupt);
    document.removeEventListener('visibilitychange', hidden);
    input.interrupt();
  };
}
