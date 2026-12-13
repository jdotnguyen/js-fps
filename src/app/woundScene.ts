import '../ui/styles/woundStitch.css';
import type { ControlState } from '../actors/control.ts';
import type { EventBus } from '../core/events.ts';
import type { Action } from '../data/types/keymap.ts';
import type { StitchEvent } from '../game/woundStitch.ts';
import { WoundStitchScreen } from '../ui/woundStitch.ts';

/**
 * The stitching scene in the level (wound-stitching spec; openspec ep03-left-outside D5): the screen over the game, which
 * goes on behind it. It locks the player's controls with the pointer still locked, so Esc still pauses, reads the mouse
 * itself as the bio-synthesizer does, and steps only in play. `signals_stitching` (a skippable sequence) opens and closes
 * it, so a skip ends where finishing does.
 */

declare module '../core/events.ts' {
  interface EventMap {
    /** Open the stitching screen, or close it (sent by `signals_stitching`). */
    'signals:wound': { open: boolean };
    /** What happened in the stitching: the once-only cues the room answers to, and the rest for its sounds. */
    'signals:wound_event': StitchEvent;
    /** The knot is tied. */
    'signals:wound_done': Record<string, never>;
  }
}

export interface WoundSceneInput {
  readonly locked: boolean;
  readonly controllerActive: boolean;
  axis(negative: Action, positive: Action): number;
  isDown(action: Action): boolean;
  wasPressed(action: Action): boolean;
}

export interface WoundSceneDeps {
  events: EventBus;
  parent: HTMLElement;
  input: WoundSceneInput;
  control: { push(over: Partial<ControlState>, owner?: string): () => void };
  reducedGore: () => boolean;
  reducedMotion: () => boolean;
  /** The controller was the last input used (the panel names its stick and button). */
  usingController: () => boolean;
}

/** Time given to painting the picture per frame while the player is still talking to Mina (ms). */
const PAINT_MS = 3;
const OWNER = 'wound_stitching';

export class WoundScene {
  private readonly d: WoundSceneDeps;
  private screen: WoundStitchScreen | null = null;
  private painting: Generator<void, void, void> | null = null;
  private release: (() => void) | null = null;
  private opened = false;
  private mouseX = 0;
  private mouseY = 0;
  private readonly offs: Array<() => void> = [];

  constructor(deps: WoundSceneDeps) {
    this.d = deps;
    const { events } = deps;
    const onMove = (e: MouseEvent): void => {
      if (!this.opened || !this.d.input.locked) return;
      this.mouseX += e.movementX;
      this.mouseY += e.movementY;
    };
    addEventListener('mousemove', onMove);
    this.offs.push(
      () => removeEventListener('mousemove', onMove),
      // The picture is painted a little at a time while they talk, so opening it costs nothing.
      events.on('signals:step', ({ step }) => {
        if (step === 'patient') this.prepare();
      }),
      events.on('signals:wound', ({ open }) => (open ? this.open() : this.close())),
      events.on('game:restarted', () => this.drop()),
      events.on('level:reset', () => this.drop()),
      events.on('player:died', () => this.drop()),
    );
  }

  /** The screen is over the game (the HUD and the player's body are hidden behind its black). */
  get active(): boolean {
    return this.opened;
  }

  private prepare(): void {
    if (this.screen) return;
    this.screen = new WoundStitchScreen({
      reducedGore: this.d.reducedGore(),
      reducedMotion: this.d.reducedMotion(),
      usingController: this.d.usingController,
      onEvent: (e) => {
        this.d.events.emit('signals:wound_event', e);
        if (e.kind === 'done') this.d.events.emit('signals:wound_done', {});
      },
    });
    this.painting = this.screen.prepare();
  }

  private open(): void {
    if (this.opened) return;
    this.prepare();
    this.opened = true;
    this.painting = null;
    this.mouseX = this.mouseY = 0;
    this.release = this.d.control.push({ move: 'locked', look: 'locked', weapons: false, interact: false, flashlight: false }, OWNER);
    this.screen!.open(this.d.parent);
  }

  /** The black closes; the controls come back once the room is in view again. */
  private close(): void {
    if (this.opened) this.screen?.close();
  }

  /** Away at once, with the picture's memory (a death, a load, the title). */
  private drop(): void {
    this.opened = false;
    this.painting = null;
    this.release?.();
    this.release = null;
    this.screen?.dispose();
    this.screen = null;
  }

  /** One step of play; not called while paused, which holds the scene. */
  update(dt: number): void {
    if (!this.opened || !this.screen) return;
    const { input } = this.d;
    this.screen.update(dt, {
      lookX: this.mouseX,
      lookY: this.mouseY,
      moveX: input.axis('moveLeft', 'moveRight'),
      moveY: -input.axis('moveBack', 'moveForward'),
      held: input.isDown('fire') || input.isDown('interact'),
      pressed: input.wasPressed('fire') || input.wasPressed('interact'),
    });
    this.mouseX = this.mouseY = 0;
    if (this.screen.closed) this.drop();
  }

  render(): void {
    if (this.opened) {
      this.screen?.render();
      return;
    }
    if (!this.painting) return;
    const until = performance.now() + PAINT_MS;
    while (performance.now() < until) {
      if (!this.painting.next().done) continue;
      this.painting = null;
      break;
    }
  }

  dispose(): void {
    this.drop();
    for (const off of this.offs) off();
    this.offs.length = 0;
  }
}
