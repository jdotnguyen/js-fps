/**
 * Sequence (scripting) data model, ADR-0009. Sequences are JSON action lists; this file
 * holds the types shared by the schema, the interpreter and the host.
 */

export type Scalar = string | number | boolean;
export type Flags = Record<string, Scalar>;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Something in the world to look at or walk to. A string `kind:id` (`npc:`, `anchor:`,
 * `door:`, `room:`, or `player`) resolved by the host, or a literal `[x, y, z]`.
 */
export type TargetRef = string | [number, number, number];

/**
 * One step. Actions carry their own fields; `parallel` holds child steps. Any step may carry a `tag`, unique in its
 * sequence, to start the sequence there (scene-jumps spec; `label` is the checkpoint's display name).
 */
export interface ActionStep {
  do: string;
  tag?: string;
  [field: string]: unknown;
}
export interface ParallelStep {
  parallel: Step[];
  tag?: string;
}
export type Step = ActionStep | ParallelStep;

export interface SequenceTrigger {
  /** Bus event name, or a level trigger's `emit` name written as `trigger:<emit>`. */
  event: string;
  /** Only fire while this flag is set. */
  requires?: string;
  /** Never fire once this flag is set (a beat that already finished, ADR-0014). */
  unless?: string;
  /** Only fire when the event payload has these field values (e.g. `{ "requires": "card_l2" }`). */
  match?: Record<string, Scalar>;
  /**
   * Held by a one-shot level trigger, start once `requires` is set wherever the player is (sequence-triggers spec).
   * Without it, the scene starts then only with the player in the trigger's room, and the trigger re-arms otherwise.
   */
  anywhere?: boolean;
}

export interface SequenceDef {
  id: string;
  trigger?: SequenceTrigger;
  /** The player may skip it (hold the skip key): every remaining step's end state is applied at once (intro-sequence spec). */
  skippable?: boolean;
  /**
   * Skippable only once the player has watched it to the end in this save slot (flooded-tunnel spec: the flood
   * cutscene). The record is kept per slot, outside checkpoints, so restoring an earlier checkpoint keeps it.
   */
  skippableAfter?: string;
  /** Run at most once per playthrough (remembered in the flag `seq:<id>`). */
  once?: boolean;
  /**
   * A scene that belongs to this level room (scene-presence spec): the moment the player is outside it, the scene
   * ends for everyone: its voice and subtitles stop, its queued lines are dropped, and its speakers return to idle.
   * A list means the scene spans those rooms, such as a vestibule and the hall beyond it: the player is inside while
   * in any of them.
   */
  room?: string | string[];
  /** Sequences in one group never overlap; a later one waits its turn. */
  exclusive?: string;
  /** Restart from step 0 after death if it was running and had not reached a checkpoint. */
  resumeFromCheckpoint?: boolean;
  /** `?seq=<id>`: flags to set first so the sequence can run in isolation. */
  debugSetup?: { flags?: Record<string, Scalar> };
  steps: Step[];
}

/** A running action. `update` returns true when finished. */
export interface Running {
  update(dt: number): boolean;
  cancel?(): void;
  /**
   * Stop and apply the end state of whatever is left of this step instantly (intro-sequence spec).
   * Steps that already finished are not applied again.
   */
  skip?(): void;
}
