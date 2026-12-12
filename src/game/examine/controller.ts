/**
 * Examining an object in the hands (change `examine-objects` D1, D3-D5, D7, D9): entering and leaving, what each input
 * does while held, the targeted part and its verb, acting, the hint glint, notice lines and the rewards. Holds no
 * three.js: the held model, the centre ray and the facing test sit behind `ExamineStage` (`render/examine/held.ts`),
 * so the rules run headless in tests.
 *
 * Per fixed step `step()` reads the step's presses (edges live only inside the fixed step); per rendered frame `frame()`
 * takes the frame's look delta, before the player's look, so no delta reaches the camera on entering or leaving.
 */
import type { ControlState } from '../../actors/control.ts';
import type { ExamineSound } from '../../audio/examineSounds.ts';
import type { EventBus } from '../../core/events.ts';
import { EXAMINE_OBJECTS } from '../../data/examine/index.ts';
import type { ExamineObjectDef, ExaminePart, PartKind } from '../../data/types/examine.ts';
import { ExamineLogic, type ExamineFlags, type ExamineOutcome } from './logic.ts';

declare module '../../core/events.ts' {
  interface EventMap {
    /** Ask to examine `object` (an examinable's use; `id` names the placement, D10). Ignored while one is held. */
    'examine:open': { object: string; id?: string };
    /** Examining began: the object is rising. */
    'examine:opened': { object: string; id: string | null };
    /** Examining ended (put away, solved, pause, death or a restore); `solved` once nothing is left to take. */
    'examine:closed': { object: string; id: string | null; solved: boolean };
  }
}

/**
 * The inputs examining reads, per fixed step. Keyboard and mouse presses by action, the controller's by button (A is
 * jump, B crouch, LB shove and RB interact on foot, so they are told apart from the keyboard's).
 */
export type ExamineKey =
  | 'fire' | 'aim' | 'interact' | 'pause' | 'move' | 'jump' | 'crouch' | 'sprint' | 'reload' | 'weapon' | 'shove'
  | 'padA' | 'padB' | 'padRT' | 'padLT' | 'padLB' | 'padRB' | 'padMenu' | 'padMove' | 'padX';

export interface ExamineStepInput {
  /** Pressed this step (a new press; a move key or stick held since before examining does not count). */
  pressed: ReadonlySet<ExamineKey>;
  /** Wheel notches this step (+ = toward the player, as `Input.consumeWheel`). */
  wheel: number;
}

/** Aim, interact, pause, any move, controller B (and LT, its aim) end examining (D3; spec "Putting the object away"). */
export const EXAMINE_EXIT_KEYS: ReadonlySet<ExamineKey> = new Set<ExamineKey>(['aim', 'interact', 'pause', 'move', 'padB', 'padLT', 'padMenu', 'padMove']);
/** Fire, RT and A act on the targeted part; fire never ends examining. */
export const EXAMINE_ACT_KEYS: ReadonlySet<ExamineKey> = new Set<ExamineKey>(['fire', 'padRT', 'padA']);
/** Do nothing while examining (D3): jump, crouch, sprint, reload, weapon switch, shove, and the controller's X. */
export const EXAMINE_IGNORED_KEYS: ReadonlySet<ExamineKey> = new Set<ExamineKey>(['jump', 'crouch', 'sprint', 'reload', 'weapon', 'shove', 'padX']);

export interface ExamineRoute {
  exit: boolean;
  act: boolean;
  /** Notches to turn a targeted twist part (+ forward). */
  twist: number;
}

/** What a step's input does while examining. An exit wins over everything else in the same step. */
export function routeExamineInput(input: ExamineStepInput): ExamineRoute {
  let exit = false;
  let act = false;
  let twist = 0;
  for (const key of input.pressed) {
    if (EXAMINE_EXIT_KEYS.has(key)) exit = true;
    else if (EXAMINE_ACT_KEYS.has(key)) act = true;
    else if (key === 'padRB') twist += 1;
    else if (key === 'padLB') twist -= 1;
  }
  // The wheel turned away from the player (up) turns a dial forward; a burst of notches in one step counts at most 3.
  twist += Math.max(-3, Math.min(3, -Math.trunc(input.wheel)));
  return exit ? { exit: true, act: false, twist: 0 } : { exit, act, twist };
}

/** Seconds without progress before the next part glints (D5): sooner on Story. */
export function hintSeconds(difficulty: string): number {
  return difficulty === 'story' ? 10 : 20;
}

/** A notice face must face the camera this long, continuously, to speak (D9). */
export const NOTICE_SECONDS = 0.6;
/** A solved object goes down by itself after this long, so the take reads first. */
export const SOLVED_PUT_AWAY = 0.8;
/** The camera's focus while examining (D1): a gentle zoom in, the world around the object narrowing a little. */
export const EXAMINE_FOCUS_ZOOM = 1.25;
/** The object counts as up (hints and notices run) from this far through its raise. */
const RAISED = 0.95;
/** The control layer while examining: Jay stands still, the look turns the object, no weapons, no other use (D3). */
export const EXAMINE_CONTROL: Partial<ControlState> = { move: 'locked', look: 'locked', weapons: false, interact: false };

/** The one-word verb shown under the crosshair for a targeted part. */
export const EXAMINE_VERBS: Readonly<Record<Exclude<PartKind, 'notice'>, string>> = {
  press: 'Press',
  twist: 'Twist',
  slide: 'Slide',
  hinge: 'Open',
  take: 'Take',
};

/** The foley for an outcome (D12). */
export const OUTCOME_SOUNDS: Readonly<Record<ExamineOutcome['kind'], ExamineSound>> = {
  pressed: 'press',
  latched: 'latch',
  notched: 'tick',
  slid: 'slide',
  opened: 'hinge',
  taken: 'take',
  blocked: 'clunk',
};

/** Part states the stage draws; `ExamineLogic` fits it. */
export interface ExamineStageView {
  state(part: string): number;
  visible(part: string): boolean;
}

/** The held object, as the controller sees it (the three.js side: `render/examine/held.ts`). */
export interface ExamineStage {
  /** Build the object and raise it, showing the view's states. */
  open(object: string, view: ExamineStageView): void;
  /** Put it away; `instant` takes it off screen at once (a death, a restore). */
  close(instant: boolean): void;
  /** 0 out of view, 1 up in front of the eye. */
  raised(): number;
  /** Turn the object by a look delta (pixels; mouse right turns its front to the right). */
  turn(dx: number, dy: number): void;
  /** Per rendered frame: ease the turn and the parts toward the view. */
  update(dt: number, view: ExamineStageView): void;
  /**
   * The part under the screen centre (the nearest surface hit; null for the body or nothing). With `actable`, when none
   * at the centre can act, the nearest actable part in view within `PICK_REACH` of it counts (`pick.ts`, D4).
   */
  pick(actable?: (part: string) => boolean): string | null;
  /** The notice part's face is turned to the camera within its cone. */
  facing(part: string): boolean;
  /** The rim on `target` and the glint on `glint` (null: none). */
  highlight(target: string | null, glint: string | null): void;
  /** A spring press sinks and comes back. */
  pulse(part: string): void;
}

export interface ExamineControllerDeps {
  stage: ExamineStage;
  /** The live save flags (replaced on a load: read through this each time). */
  flags: () => ExamineFlags;
  /** The difficulty id (`story`, `standard`, `survival`). */
  difficulty: () => string;
  /** Say a dialogue line at its own (hint) priority; false when it could not be queued. */
  say: (line: string) => boolean;
  /** Give a key item (the inventory's `item:given` toast comes with it). */
  give: (item: string) => void;
  sound: (sound: ExamineSound) => void;
  control: { push(over: Partial<ControlState>, owner?: string): () => void };
  /** The verb under the crosshair, or null. */
  setVerb: (verb: string | null) => void;
  /** The camera's focus zoom (1: none). */
  focus?: (zoom: number) => void;
  /** Reduced motion: no focus zoom. */
  reducedMotion?: () => boolean;
  events?: Pick<EventBus, 'emit'>;
  objects?: Readonly<Record<string, ExamineObjectDef>>;
}

export interface ExamineCloseOptions {
  /** Off screen at once, the weapon not drawn (a death, a restore). */
  instant?: boolean;
  /** No put-away sound (a pause). */
  silent?: boolean;
  /** Leave the saved part flags as they are (a restore has just set them; the object in hand is out of date). */
  discard?: boolean;
}

interface Held {
  object: string;
  id: string | null;
  logic: ExamineLogic;
  onClose: ((solved: boolean) => void) | null;
  /** Seconds up without progress. */
  idle: number;
  /** Fewest actions left to a take, so far this hold (progress is a new low). */
  best: number;
  glint: string | null;
  /** Seconds each unsaid notice face has faced the camera. */
  facing: Map<string, number>;
  /** Counting down to going down by itself (solved); null otherwise. */
  putAway: number | null;
}

export class ExamineController {
  private readonly d: ExamineControllerDeps;
  private readonly objects: Readonly<Record<string, ExamineObjectDef>>;
  private held: Held | null = null;
  private release: (() => void) | null = null;
  /** Control comes back the step after the exit, so the exit's own press (E, aim, a move) is spent first. */
  private releaseNextStep = false;
  /** The part under the centre (any), and the one that can act now (rim and verb). */
  private hovered: string | null = null;
  private target: string | null = null;

  constructor(deps: ExamineControllerDeps) {
    this.d = deps;
    this.objects = deps.objects ?? EXAMINE_OBJECTS;
  }

  /** An object is held. */
  get active(): boolean {
    return this.held !== null;
  }

  /** The object held, or null. */
  get object(): string | null {
    return this.held?.object ?? null;
  }

  /** The part with the rim, or null. */
  get targeted(): string | null {
    return this.target;
  }

  /** The part glinting, or null. */
  get glinting(): string | null {
    return this.held?.glint ?? null;
  }

  /** The held object's live state (tests, the debug hook). */
  get logic(): ExamineLogic | null {
    return this.held?.logic ?? null;
  }

  /** Whether `object` has nothing left to give in these flags (its examinable is no longer offered, D10). */
  finished(object: string, flags: Readonly<ExamineFlags> = this.d.flags()): boolean {
    const def = this.objects[object];
    return def !== undefined && ExamineLogic.fromFlags(def, flags).solved();
  }

  /**
   * Start examining `object` from its saved state. Refused (false) for an unknown or finished object, or while one is
   * held. `id` names the placement for the events; `onClose` runs when it ends.
   */
  open(object: string, opts: { id?: string; onClose?: (solved: boolean) => void } = {}): boolean {
    if (this.held !== null) return false;
    const def = this.objects[object];
    if (def === undefined) {
      console.warn(`[examine] no object "${object}"`);
      return false;
    }
    const logic = ExamineLogic.fromFlags(def, this.d.flags());
    if (logic.solved()) return false;
    this.release?.();
    this.release = this.d.control.push(EXAMINE_CONTROL, 'examine');
    this.releaseNextStep = false;
    this.held = {
      object,
      id: opts.id ?? null,
      logic,
      onClose: opts.onClose ?? null,
      idle: 0,
      best: this.pathLength(logic),
      glint: null,
      facing: new Map(),
      putAway: null,
    };
    this.hovered = this.target = null;
    this.d.stage.open(object, logic);
    this.d.sound('raise');
    if (this.d.reducedMotion?.() !== true) this.d.focus?.(EXAMINE_FOCUS_ZOOM);
    this.d.events?.emit('examine:opened', { object, id: this.held.id });
    return true;
  }

  /** Put the object away (aim, a move, E, B, pause, solved) or drop it at once (death, a restore). */
  close(opts: ExamineCloseOptions = {}): void {
    const h = this.held;
    if (h === null) return;
    this.held = null;
    this.hovered = this.target = null;
    if (opts.discard !== true) this.saveFlags(h.logic);
    this.d.stage.highlight(null, null);
    this.d.stage.close(opts.instant === true);
    this.d.setVerb(null);
    this.d.focus?.(1);
    if (opts.instant !== true && opts.silent !== true) this.d.sound('lower');
    if (opts.instant === true) this.releaseControl();
    else this.releaseNextStep = true;
    const solved = h.logic.solved();
    this.d.events?.emit('examine:closed', { object: h.object, id: h.id, solved });
    h.onClose?.(solved);
  }

  /**
   * A hit taken while examining puts the object away as a startle (spec "Putting the object away raises the weapon"):
   * lowered with its sound, the weapon drawn back up, the part states kept.
   */
  hurt(): void {
    this.close();
  }

  /** Per fixed step, before the player's: the step's presses. */
  step(input: ExamineStepInput): void {
    if (this.releaseNextStep) this.releaseControl();
    const h = this.held;
    if (h === null) return;
    const route = routeExamineInput(input);
    if (route.exit) {
      this.close();
      return;
    }
    // Solved and going down: nothing left to do with it.
    if (h.putAway !== null) return;
    if (route.act) this.actOnHovered(1);
    else if (route.twist !== 0 && this.target !== null && this.partDef(h, this.target).kind === 'twist') {
      const dir = route.twist > 0 ? 1 : -1;
      for (let i = 0; i < Math.abs(route.twist) && this.held !== null; i++) this.actOn(this.target, dir);
    }
  }

  /** Per rendered frame, before the player's look: turn by the frame's look delta, target, hint, notice. */
  frame(dt: number, look: { x: number; y: number }): void {
    const h = this.held;
    if (h === null) return;
    const stage = this.d.stage;
    stage.turn(look.x, look.y);
    stage.update(dt, h.logic);
    const up = stage.raised() >= RAISED;
    this.hovered = up && h.putAway === null ? stage.pick((part) => h.logic.canAct(part)) : null;
    this.target = this.hovered !== null && h.logic.canAct(this.hovered) ? this.hovered : null;

    if (h.putAway !== null) {
      h.putAway -= dt;
      stage.highlight(null, null);
      this.d.setVerb(null);
      if (h.putAway <= 0) this.close();
      return;
    }

    // The glint (D5): the next part on a solving path, after a while without progress.
    if (up) h.idle += dt;
    if (h.glint === null && h.idle >= hintSeconds(this.d.difficulty())) h.glint = h.logic.nextPart();
    stage.highlight(this.target, h.glint);
    this.d.setVerb(this.target !== null ? (EXAMINE_VERBS[this.partDef(h, this.target).kind as Exclude<PartKind, 'notice'>] ?? null) : null);

    // Notice faces (D9): turned to the camera for NOTICE_SECONDS, once per save.
    if (!up) return;
    for (const part of h.logic.def.parts) {
      if (part.kind !== 'notice' || h.logic.hasSaid(part.id)) continue;
      if (!stage.facing(part.id)) {
        h.facing.set(part.id, 0);
        continue;
      }
      const t = (h.facing.get(part.id) ?? 0) + dt;
      h.facing.set(part.id, t);
      if (t >= NOTICE_SECONDS && part.line !== undefined && this.d.say(part.line)) {
        h.logic.markSaid(part.id);
        this.saveFlags(h.logic);
      }
    }
  }

  /** Free the control layer (the session ends). */
  dispose(): void {
    this.close({ instant: true, silent: true });
    this.releaseControl();
  }

  /** Fire, RT or A: act on the targeted part, or clunk on a part whose requirements are not met yet (D4). */
  private actOnHovered(dir: 1 | -1): void {
    const h = this.held as Held;
    if (this.target !== null) {
      this.actOn(this.target, dir);
      return;
    }
    if (this.hovered !== null && this.waiting(h, this.hovered)) {
      this.d.sound('clunk');
    }
  }

  /** A part that is shown and has something left to do, but whose requirements are not met (the shut shackle). */
  private waiting(h: Held, part: string): boolean {
    const def = this.partDef(h, part);
    if (def.kind === 'notice' || !h.logic.visible(part)) return false;
    const st = h.logic.state(part);
    const done = (def.kind === 'press' && def.latch === true && st === 1) || ((def.kind === 'slide' || def.kind === 'hinge' || def.kind === 'take') && st === 1);
    return !done && !h.logic.canAct(part);
  }

  private actOn(part: string, dir: 1 | -1): void {
    const h = this.held as Held;
    const outcome = h.logic.act(part, dir);
    this.d.sound(OUTCOME_SOUNDS[outcome.kind]);
    if (outcome.kind === 'blocked') return;
    if (outcome.kind === 'pressed') this.d.stage.pulse(part);
    if (outcome.kind === 'taken') {
      if (outcome.item !== undefined) this.d.give(outcome.item);
      if (outcome.flag !== undefined) this.d.flags()[outcome.flag] = true;
    }
    this.saveFlags(h.logic);
    // Progress: the fewest actions left to a take has a new low. Twisting a dial back and forth is not progress.
    const left = this.pathLength(h.logic);
    if (left < h.best) {
      h.best = left;
      h.idle = 0;
      h.glint = null;
    } else if (h.glint !== null) {
      h.glint = h.logic.nextPart();
    }
    if (h.logic.solved()) h.putAway = SOLVED_PUT_AWAY;
  }

  private pathLength(logic: ExamineLogic): number {
    return logic.solvePath()?.length ?? 0;
  }

  private partDef(h: Held, part: string): ExaminePart {
    const def = h.logic.def.parts.find((p) => p.id === part);
    if (def === undefined) throw new Error(`examine object "${h.object}" has no part "${part}"`);
    return def;
  }

  private saveFlags(logic: ExamineLogic): void {
    Object.assign(this.d.flags(), logic.toFlags());
  }

  private releaseControl(): void {
    this.releaseNextStep = false;
    this.release?.();
    this.release = null;
  }
}
