/**
 * The state machine of an examinable object (change `examine-objects` D2, D5, D7): part states as plain numbers, what can
 * act now, what acting does, the hint path and reachability. No three.js; the controller maps outcomes to sounds, motion
 * and toasts. State meanings per kind are in `data/types/examine.ts`.
 */
import { dependencies, startState, type ExamineObjectDef, type ExaminePart, type PartRef } from '../../data/types/examine.ts';

/** Save flags as `save.ts` keeps them. */
export type ExamineFlags = Record<string, string | number | boolean>;

/** Part id to state. */
export type ExamineState = Record<string, number>;

/** A part's state flag: `examine.<object>.<part>` (D7). */
export const examineFlagKey = (object: string, part: string): string => `examine.${object}.${part}`;
/** Whether a notice part's line was said: `examine.<object>.said.<part>` (D7). */
export const saidFlagKey = (object: string, part: string): string => `examine.${object}.said.${part}`;

/** What acting did, for the controller to map to a sound and a toast. `blocked` changed nothing (the dull clunk). */
export type ExamineOutcome =
  | { kind: 'pressed'; part: string }
  | { kind: 'latched'; part: string }
  | { kind: 'notched'; part: string; from: number; to: number }
  | { kind: 'slid'; part: string }
  | { kind: 'opened'; part: string }
  | { kind: 'taken'; part: string; item?: string; flag?: string }
  | { kind: 'blocked'; part: string };

/** One step of a solving path. */
export interface ExamineAction {
  part: string;
  /** Twist direction; 1 for every other kind. */
  dir: 1 | -1;
}

/** Most joint states a search visits; objects are small, this only stops a bad definition from running away. */
const MAX_STATES = 500_000;

/** Pure rules over a state array indexed like `def.parts`. */
class Rules {
  readonly index = new Map<string, number>();
  readonly initial: number[];
  readonly takes: number[];
  readonly def: ExamineObjectDef;

  constructor(def: ExamineObjectDef) {
    this.def = def;
    def.parts.forEach((p, i) => this.index.set(p.id, i));
    this.initial = def.parts.map(startState);
    this.takes = def.parts.flatMap((p, i) => (p.kind === 'take' ? [i] : []));
  }

  private met(st: readonly number[], refs: readonly PartRef[] | undefined): boolean {
    return (refs ?? []).every((r) => st[this.index.get(r.part) as number] === r.state);
  }

  visible(st: readonly number[], i: number): boolean {
    const part = this.def.parts[i] as ExaminePart;
    if (part.kind === 'take' && st[i] === 1) return false;
    return this.met(st, part.hiddenUntil);
  }

  /** Visible, requirements met, and something left for the part to do. */
  canAct(st: readonly number[], i: number): boolean {
    const part = this.def.parts[i] as ExaminePart;
    if (part.kind === 'notice' || !this.visible(st, i) || !this.met(st, part.requires)) return false;
    switch (part.kind) {
      case 'press': return part.latch === true ? st[i] === 0 : true;
      case 'twist': return true;
      default: return st[i] === 0;
    }
  }

  /** The state array after acting, or null when the part cannot act. A spring press returns an equal array. */
  apply(st: readonly number[], i: number, dir: 1 | -1): number[] | null {
    if (!this.canAct(st, i)) return null;
    const part = this.def.parts[i] as ExaminePart;
    const next = st.slice();
    if (part.kind === 'twist') {
      const n = part.notches as number;
      next[i] = (((st[i] as number) + dir) % n + n) % n;
    } else if (part.kind !== 'press' || part.latch === true) {
      next[i] = 1;
    }
    return next;
  }

  /** Every state array one action away, with the action that gets there (actions that change nothing are left out). */
  *moves(st: readonly number[]): Generator<{ action: ExamineAction; to: number[] }> {
    for (let i = 0; i < this.def.parts.length; i++) {
      const part = this.def.parts[i] as ExaminePart;
      for (const dir of part.kind === 'twist' ? ([1, -1] as const) : ([1] as const)) {
        const to = this.apply(st, i, dir);
        if (to === null || to.every((x, k) => x === st[k])) continue;
        yield { action: { part: part.id, dir }, to };
      }
    }
  }

  /** Breadth-first search from `from`; returns the shortest action list to a state where `goal` holds (empty when already there). */
  search(from: readonly number[], goal: (st: readonly number[]) => boolean): ExamineAction[] | null {
    const key = (st: readonly number[]): string => st.join(',');
    const seen = new Map<string, { prev: string | null; action: ExamineAction | null }>([[key(from), { prev: null, action: null }]]);
    let frontier: number[][] = [from.slice()];
    let found: string | null = goal(from) ? key(from) : null;
    while (found === null && frontier.length > 0) {
      const nextFrontier: number[][] = [];
      for (const st of frontier) {
        const k = key(st);
        for (const { action, to } of this.moves(st)) {
          const tk = key(to);
          if (seen.has(tk)) continue;
          if (seen.size >= MAX_STATES) throw new Error(`examine object "${this.def.id}" has more than ${MAX_STATES} joint states`);
          seen.set(tk, { prev: k, action });
          if (goal(to)) { found = tk; break; }
          nextFrontier.push(to);
        }
        if (found !== null) break;
      }
      frontier = nextFrontier;
    }
    if (found === null) return null;
    const path: ExamineAction[] = [];
    for (let at: string | null = found; at !== null;) {
      const node = seen.get(at) as { prev: string | null; action: ExamineAction | null };
      if (node.action !== null) path.push(node.action);
      at = node.prev;
    }
    return path.reverse();
  }
}

/** The take parts of `def` that a search from the start state can reach (each as taken). */
export function reachableTakes(def: ExamineObjectDef): string[] {
  const rules = new Rules(def);
  return rules.takes.filter((t) => rules.search(rules.initial, (st) => st[t] === 1) !== null).map((t) => (def.parts[t] as ExaminePart).id);
}

/** Take parts no sequence of actions from the start state can reach. Empty for a well-made object. */
export function unreachableTakes(def: ExamineObjectDef): string[] {
  const ok = new Set(reachableTakes(def));
  return def.parts.filter((p) => p.kind === 'take' && !ok.has(p.id)).map((p) => p.id);
}

/** The live state of one object. */
export class ExamineLogic {
  private readonly rules: Rules;
  private st: number[];
  private readonly said = new Set<string>();
  readonly def: ExamineObjectDef;

  constructor(def: ExamineObjectDef) {
    this.def = def;
    this.rules = new Rules(def);
    this.st = this.rules.initial.slice();
  }

  /** From saved flags; a missing or out-of-range flag leaves the part at its start state (D7). */
  static fromFlags(def: ExamineObjectDef, flags: Readonly<ExamineFlags>): ExamineLogic {
    const logic = new ExamineLogic(def);
    def.parts.forEach((part, i) => {
      const v = flags[examineFlagKey(def.id, part.id)];
      if (typeof v !== 'number' || !Number.isInteger(v)) return;
      const max = part.kind === 'twist' ? (part.notches as number) - 1 : part.kind === 'press' && part.latch !== true ? 0 : 1;
      if (part.kind !== 'notice' && v >= 0 && v <= max) logic.st[i] = v;
    });
    for (const part of def.parts) {
      if (part.kind === 'notice' && flags[saidFlagKey(def.id, part.id)] === true) logic.said.add(part.id);
    }
    return logic;
  }

  /** Every part's state and every said notice as flags, to merge into the save's flags. */
  toFlags(): ExamineFlags {
    const out: ExamineFlags = {};
    this.def.parts.forEach((part, i) => {
      if (part.kind !== 'notice') out[examineFlagKey(this.def.id, part.id)] = this.st[i] as number;
    });
    for (const id of this.said) out[saidFlagKey(this.def.id, id)] = true;
    return out;
  }

  /** Part id to state, for the animator (notice parts have none). */
  states(): ExamineState {
    const out: ExamineState = {};
    this.def.parts.forEach((part, i) => {
      if (part.kind !== 'notice') out[part.id] = this.st[i] as number;
    });
    return out;
  }

  state(part: string): number {
    return this.st[this.at(part)] as number;
  }

  /** Back to the start state, as a level restart does. */
  reset(): void {
    this.st = this.rules.initial.slice();
    this.said.clear();
  }

  /** Not hidden (and not a taken take part): the part is on the object and can be drawn and targeted. */
  visible(part: string): boolean {
    return this.rules.visible(this.st, this.at(part));
  }

  /** The part is visible, its requirements are met and it has something left to do. Notice parts never act. */
  canAct(part: string): boolean {
    return this.rules.canAct(this.st, this.at(part));
  }

  /**
   * Acts on a part. A twist turns one notch in `dir` (wrapping); every other kind does its one thing. A part that cannot act
   * (hidden, requirements unmet, already done, a notice) returns `blocked` and changes nothing.
   */
  act(part: string, dir: 1 | -1 = 1): ExamineOutcome {
    const i = this.at(part);
    const def = this.def.parts[i] as ExaminePart;
    const next = this.rules.apply(this.st, i, dir);
    if (next === null) return { kind: 'blocked', part };
    const from = this.st[i] as number;
    this.st = next;
    switch (def.kind) {
      case 'press': return { kind: def.latch === true ? 'latched' : 'pressed', part };
      case 'twist': return { kind: 'notched', part, from, to: next[i] as number };
      case 'slide': return { kind: 'slid', part };
      case 'hinge': return { kind: 'opened', part };
      case 'take': return { kind: 'taken', part, ...(def.result?.item !== undefined ? { item: def.result.item } : {}), ...(def.result?.flag !== undefined ? { flag: def.result.flag } : {}) };
      case 'notice': return { kind: 'blocked', part };
    }
  }

  /** Every take part is taken: the object has nothing left to give and goes down by itself. */
  solved(): boolean {
    return !this.def.keepsake && this.rules.takes.every((i) => this.st[i] === 1);
  }

  /** A notice part's line was said (D9). */
  hasSaid(part: string): boolean {
    this.at(part);
    return this.said.has(part);
  }

  /** Records a notice line as said; returns false when it already was. */
  markSaid(part: string): boolean {
    const def = this.def.parts[this.at(part)] as ExaminePart;
    if (def.kind !== 'notice') throw new Error(`examine object "${this.def.id}": part "${part}" is not a notice`);
    if (this.said.has(part)) return false;
    this.said.add(part);
    return true;
  }

  /** The shortest list of actions from now to taking an untaken take part, or null when there is none (or all are taken). */
  solvePath(): ExamineAction[] | null {
    const open = this.rules.takes.filter((t) => this.st[t] === 0);
    if (open.length === 0) return null;
    return this.rules.search(this.st, (st) => open.some((t) => st[t] === 1));
  }

  /** The first action on a shortest path to an untaken take part, for the hint glint (D5). */
  nextAction(): ExamineAction | null {
    return this.solvePath()?.[0] ?? null;
  }

  /** The part that action belongs to. */
  nextPart(): string | null {
    return this.nextAction()?.part ?? null;
  }

  /** Parts that can act now, in definition order. */
  actable(): string[] {
    return this.def.parts.filter((_, i) => this.rules.canAct(this.st, i)).map((p) => p.id);
  }

  /** Parts the given part depends on, for the controller's tooltips and tests. */
  dependsOn(part: string): string[] {
    return dependencies(this.def.parts[this.at(part)] as ExaminePart);
  }

  private at(part: string): number {
    const i = this.rules.index.get(part);
    if (i === undefined) throw new Error(`examine object "${this.def.id}" has no part "${part}"`);
    return i;
  }
}
