/**
 * Sequence interpreter and manager (ADR-0009).
 *
 * Each running sequence is a cursor over its steps. Actions implement
 * `update(dt) -> done`, `cancel()`. Everything a sequence takes (control layers, event
 * listeners, time scale) is released when it ends or is cancelled, so a failed or
 * interrupted sequence can never leave the player stuck.
 */
import { ACTIONS, isParallel, type ActionContext, type Hook } from './actions.ts';
import { POWER_FLAG, WATER_FLAG, type ControlOverride, type SequenceHost } from './host.ts';
import { findTag, type ListPath, type StepPath } from './tags.ts';
import type { Running, SequenceDef, Step } from './types.ts';

export interface RunInfo {
  id: string;
  /** Index of the current top-level step, and how many there are. */
  step: number;
  total: number;
  /** Short description of what is happening now. */
  label: string;
  elapsed: number;
  skippable: boolean;
}

/** In-memory world state at a checkpoint (ADR-0009). Persisting it is ADR-0016's job. */
export interface ScriptSnapshot {
  checkpoint: string;
  doors: Record<string, string>;
  lights: Record<string, string>;
  /** Other resumable sequences that were running when the checkpoint was taken. */
  resume: string[];
}

interface Run {
  def: SequenceDef;
  root: Running;
  step: number;
  label: string;
  elapsed: number;
  releases: Array<() => void>;
  endFns: Array<() => void>;
  listeners: Array<() => void>;
  checkpointed: boolean;
  /**
   * Starting at a tag (scene-jumps): while a parallel's tagged branch is fast-forwarded, every event it emits is recorded
   * here, once per parallel on the way (innermost last), so that parallel's other branches know what already happened.
   */
  recording: Array<Array<{ name: string; payload: unknown }>>;
}

/** An event the fast-forward to a tag emitted (scene-jumps): its name and payload. */
type PastEvent = { name: string; payload: unknown };

/**
 * Where a step list starts part-way (scene-jumps). With `skip`, the steps before `index` are skipped when it first runs
 * (otherwise they were skipped already). The step at `index` is started by `start` when given, else the usual way.
 */
interface Entry {
  index: number;
  skip: boolean;
  start?: (step: Step, index: number) => Running | void;
}

class Serial implements Running {
  private i = 0;
  private cur: Running | null = null;
  private readonly steps: Step[];
  private readonly start: (step: Step, index: number) => Running | void;
  private readonly skipStep: (step: Step) => void;
  private entry: Entry | null;

  constructor(steps: Step[], start: (step: Step, index: number) => Running | void, skipStep: (step: Step) => void, entry: Entry | null = null) {
    this.steps = steps;
    this.start = start;
    this.skipStep = skipStep;
    this.entry = entry;
  }

  update(dt: number): boolean {
    if (this.entry) {
      const { index, skip, start } = this.entry;
      this.entry = null;
      if (skip) while (this.i < index && this.i < this.steps.length) this.skipStep(this.steps[this.i++]!);
      else this.i = Math.min(index, this.steps.length);
      if (start && this.i < this.steps.length) {
        this.i++;
        this.cur = start(this.steps[index]!, index) ?? null;
      }
    }
    for (;;) {
      if (!this.cur) {
        if (this.i >= this.steps.length) return true;
        const index = this.i++;
        this.cur = this.start(this.steps[index]!, index) ?? null;
        if (!this.cur) continue;
      }
      if (!this.cur.update(dt)) return false;
      this.cur = null;
    }
  }

  cancel(): void {
    this.entry = null;
    this.cur?.cancel?.();
    this.cur = null;
  }

  /** Finish the step in flight, then apply every later step's end state. */
  skip(): void {
    this.entry = null;
    this.cur?.skip?.();
    this.cur = null;
    while (this.i < this.steps.length) this.skipStep(this.steps[this.i++]!);
  }
}

class Parallel implements Running {
  private live: Running[];

  constructor(kids: Running[]) {
    this.live = kids;
  }

  update(dt: number): boolean {
    this.live = this.live.filter((k) => !k.update(dt));
    return this.live.length === 0;
  }

  cancel(): void {
    for (const k of this.live) k.cancel?.();
    this.live = [];
  }

  skip(): void {
    for (const k of this.live) k.skip?.();
    this.live = [];
  }
}

/** Every NPC id a sequence's steps name (they get released when the scene ends early). */
/** The rooms a scene belongs to (scene-presence): none, one, or a list. */
function roomsOf(def: SequenceDef): readonly string[] {
  return def.room === undefined ? [] : typeof def.room === 'string' ? [def.room] : def.room;
}

function sceneNpcs(steps: readonly Step[], out = new Set<string>()): string[] {
  for (const step of steps) {
    if (isParallel(step)) sceneNpcs(step.parallel, out);
    else if (typeof step['npc'] === 'string') out.add(step['npc']);
  }
  return [...out];
}

function describe(step: Step): string {
  if (isParallel(step)) return `parallel x${step.parallel.length}`;
  const bits = Object.entries(step)
    .filter(([k]) => k !== 'do')
    .slice(0, 2)
    .map(([k, v]) => `${k}=${typeof v === 'object' ? '…' : String(v)}`);
  return [step.do, ...bits].join(' ');
}

export class SequenceManager {
  private readonly host: SequenceHost;
  private readonly defs = new Map<string, SequenceDef>();
  private readonly hooks = new Map<string, Hook>();
  private readonly warned = new Set<string>();
  private readonly subs: Array<() => void> = [];
  private runs: Run[] = [];
  private queue: string[] = [];
  private dying: string[] = [];
  private snapshot: ScriptSnapshot | null = null;
  /**
   * Sequences a one-shot level trigger reached before their `requires` flag was set (sequence-triggers spec), each with
   * the id of the trigger that reached it. Each starts once that flag is set, if its `unless` flag is still clear and the
   * player is in the trigger's room (or the trigger says `anywhere`); otherwise the trigger is re-armed (openspec
   * ep02-wing-pacing D1). Checked at the top of `update`. Dropped on cancelAll (death, restart, new game): the level
   * re-arms its triggers then.
   */
  private readonly held = new Map<string, string | null>();
  /**
   * How each queued sequence was started (its `exclusive` group was busy). A forced start (debug, code) starts as it is
   * when dequeued. One an event reached is decided again then, under the flags as they stand (D2), and one a one-shot
   * level trigger reached also needs the player in that trigger's room, as a held one does.
   */
  private readonly queuedBy = new Map<string, { forced: boolean; trigger: string | null }>();
  /** Starting at a tag: what the fast-forward of each parallel's tagged branch emitted (scene-jumps). */
  private readonly pastAt = new WeakMap<StepPath, PastEvent[]>();

  constructor(host: SequenceHost, defs: SequenceDef[]) {
    this.host = host;
    for (const d of defs) {
      this.defs.set(d.id, d);
      // A scene tied to a room that does not exist could never end (an unknown room counts as inside): say so at load.
      for (const room of roomsOf(d)) {
        if (host.hasRoom && !host.hasRoom(room)) host.warn(`sequence "${d.id}": room "${room}" is not a room of this level, so the scene never ends when the player leaves`);
      }
    }
    this.wireTriggers();
    this.subs.push(
      host.events.on('player:died', () => this.onDeath()),
      host.events.on('game:restarted', (p) => this.onRestart((p as { checkpoint?: string | null } | undefined)?.checkpoint ?? null)),
    );
  }

  registerHook(name: string, fn: Hook): void {
    this.hooks.set(name, fn);
  }

  has(id: string): boolean {
    return this.defs.has(id);
  }

  ids(): string[] {
    return [...this.defs.keys()];
  }

  isRunning(id: string): boolean {
    return this.runs.some((r) => r.def.id === id);
  }

  /** A scene belonging to `room` (scene-presence) is running. */
  runningIn(room: string): boolean {
    return this.runs.some((r) => roomsOf(r.def).includes(room));
  }

  running(): RunInfo[] {
    return this.runs.map((r) => ({
      id: r.def.id,
      step: r.step,
      total: r.def.steps.length,
      label: r.label,
      elapsed: r.elapsed,
      skippable: this.canSkip(r.def),
    }));
  }

  /** A skippable sequence is running (the skip prompt shows only then). */
  get skippable(): boolean {
    return this.runs.some((r) => this.canSkip(r.def));
  }

  /** `skippable`, or `skippableAfter` once that cutscene has been watched in this slot. */
  private canSkip(def: SequenceDef): boolean {
    if (def.skippable === true) return true;
    return def.skippableAfter !== undefined && this.host.seen?.(def.skippableAfter) === true;
  }

  /**
   * Skip every skippable running sequence (intro-sequence spec): apply the end state of everything
   * left, then end normally so control layers are released. Returns whether any skipped.
   */
  skip(): boolean {
    let any = false;
    for (const run of [...this.runs]) {
      if (!this.canSkip(run.def)) continue;
      any = true;
      try {
        run.root.skip?.();
      } catch (err) {
        this.host.warn(`sequence "${run.def.id}" failed while skipping (${run.label}): ${String(err)}`);
      }
      this.end(run, false, true);
    }
    if (any) this.host.stopSpeech?.();
    return any;
  }

  /**
   * Start a sequence now (debug `?seq=`, or code). With `debug`, its `debugSetup` flags
   * are applied first. Returns false if it is unknown, already running or has to wait.
   *
   * With `at`, it starts at the step tagged so (scene-jumps spec): every step before it on the way there is applied as a
   * skip would, the parallels on the way start their other branches live, and play goes on from the tagged step. An
   * unknown tag warns once and starts nothing.
   */
  start(id: string, opts: { debug?: boolean; at?: string } = {}): boolean {
    const def = this.defs.get(id);
    if (!def) {
      this.host.warn(`unknown sequence "${id}". Known: ${this.ids().join(', ')}`);
      return false;
    }
    let path: ListPath | null = null;
    if (opts.at !== undefined) {
      path = findTag(def.steps, opts.at);
      if (!path) {
        const key = `tag:${id}:${opts.at}`;
        if (!this.warned.has(key)) {
          this.warned.add(key);
          this.host.warn(`sequence "${id}" has no step tagged "${opts.at}"; not started`);
        }
        return false;
      }
    }
    if (opts.debug) {
      Object.assign(this.host.flags, def.debugSetup?.flags ?? {});
      // A debug start after the blackout begins under backup power (station-power spec).
      const power = this.host.flags[POWER_FLAG];
      if (power === 'backup' || power === 'mains') this.host.setPower?.(power);
    }
    return this.begin(def, true, path);
  }

  update(dt: number): void {
    if (this.held.size) this.releaseHeld();
    for (const run of [...this.runs]) {
      if (!this.runs.includes(run)) continue;
      if (this.playerLeft(run.def)) {
        this.endScene(run);
        continue;
      }
      try {
        run.elapsed += dt;
        if (run.root.update(dt)) this.end(run, false);
      } catch (err) {
        this.host.warn(`sequence "${run.def.id}" failed at step ${run.step} (${run.label}): ${String(err)}`);
        this.end(run, true);
      }
    }
  }

  /** The sequence belongs to a room (scene-presence) and the player is outside it. A host that cannot tell counts as inside. */
  private playerLeft(def: SequenceDef): boolean {
    const rooms = roomsOf(def);
    const inRoom = this.host.inRoom;
    return rooms.length > 0 && inRoom !== undefined && !rooms.some((r) => inRoom.call(this.host, 'player', r));
  }

  /**
   * The player left a room-bound scene's room: the scene ends for everyone (scene-presence). Its voice and subtitles stop
   * and its queued lines are dropped first. What is left of the scene then lands on its end state, as a skip does (a
   * walk-by researcher is despawned, a flag the scene sets is set; lines are marked heard, not said), the run ends as
   * cancelled, and the NPCs it directed go back to idle.
   */
  private endScene(run: Run): void {
    this.host.stopSceneSpeech?.(run.def.id);
    try {
      run.root.skip?.();
    } catch (err) {
      this.host.warn(`sequence "${run.def.id}" failed while ending early (${run.label}): ${String(err)}`);
    }
    this.end(run, true);
    this.host.releaseNpcs?.(sceneNpcs(run.def.steps));
  }

  cancel(id: string): void {
    for (const run of this.runs.filter((r) => r.def.id === id)) this.end(run, true);
  }

  /** Stop everything (quit to title, new game). */
  cancelAll(): void {
    this.queue = [];
    this.queuedBy.clear();
    this.held.clear();
    for (const run of [...this.runs]) this.end(run, true);
  }

  dispose(): void {
    this.cancelAll();
    for (const off of this.subs.splice(0)) off();
  }

  // ------------------------------------------------------------------ triggers

  private wireTriggers(): void {
    const byEvent = new Map<string, SequenceDef[]>();
    for (const d of this.defs.values()) {
      if (!d.trigger) continue;
      const list = byEvent.get(d.trigger.event) ?? [];
      list.push(d);
      byEvent.set(d.trigger.event, list);
    }
    // `hold`: the event is a one-shot level trigger, so a sequence held back only by its `requires` flag is kept
    // for later instead of dropped (it can't fire again). Repeatable bus events and level triggers are dropped: Jay
    // sets them off again when he comes back (a held drop once started from the far end of the station).
    // `trigger`: the one-shot level trigger's id, kept with a held or queued sequence so it can be re-armed (D1).
    const fire = (list: SequenceDef[], payload?: unknown, hold = false, trigger: string | null = null): void => {
      for (const d of list) {
        const want = d.trigger?.match;
        if (want) {
          const got = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
          if (!Object.entries(want).every(([k, v]) => got[k] === v)) continue;
        }
        const need = d.trigger?.requires;
        const done = d.trigger?.unless;
        if (done && this.host.flags[done]) continue;
        if (need && !this.host.flags[need]) {
          if (hold) this.held.set(d.id, trigger);
          continue;
        }
        this.begin(d, false, null, trigger);
      }
    };
    for (const [event, list] of byEvent) {
      this.subs.push(this.host.events.on(event, (p) => fire(list, p)));
    }
    // Level triggers announce themselves as `trigger:fired { event }` (ADR-0003). Their `emit`
    // may be written with or without the `trigger:` prefix (slice01 writes `trigger:<name>`, use
    // triggers write e.g. `round:hydro_log`): a sequence trigger matches either spelling.
    this.subs.push(
      this.host.events.on('trigger:fired', (p) => {
        const fired = (p as { id?: string; event?: string; once?: boolean } | null) ?? {};
        const emitted = fired.event ?? '';
        if (!emitted) return;
        // Only a one-shot trigger is held (sequence-triggers spec); one that says `once: false` fires again.
        const hold = fired.once !== false;
        const trigger = hold && typeof fired.id === 'string' ? fired.id : null;
        const prefixed = byEvent.get(`trigger:${emitted}`);
        if (prefixed) fire(prefixed, p, hold, trigger);
        const plain = byEvent.get(emitted);
        if (plain) fire(plain, p, hold, trigger);
      }),
    );
  }

  /**
   * Start held sequences whose `requires` flag is now set; forget those whose `unless` flag got set first. One whose
   * player is away from its trigger's room does not start: its trigger is re-armed instead (D1).
   */
  private releaseHeld(): void {
    for (const [id, trigger] of [...this.held]) {
      const d = this.defs.get(id);
      const t = d?.trigger;
      if (!d || !t) {
        this.held.delete(id);
        continue;
      }
      if (t.unless && this.host.flags[t.unless]) {
        this.held.delete(id);
        continue;
      }
      if (t.requires && !this.host.flags[t.requires]) continue;
      this.held.delete(id);
      if (!this.atTrigger(d, trigger)) continue;
      this.begin(d, false, null, trigger);
    }
  }

  /**
   * May a sequence a one-shot level trigger reached start now (sequence-triggers spec, openspec ep02-wing-pacing D1)?
   * Yes when no trigger is known, the trigger says `anywhere`, the host cannot tell rooms, or the player is in the room
   * that lists the trigger. Otherwise the trigger is re-armed, so the scene is decided again when he next walks into it.
   */
  private atTrigger(def: SequenceDef, trigger: string | null): boolean {
    if (trigger === null || def.trigger?.anywhere) return true;
    const room = this.host.triggerRoom?.(trigger) ?? null;
    const inRoom = this.host.inRoom;
    if (room === null || inRoom === undefined || inRoom.call(this.host, 'player', room)) return true;
    this.host.rearmTrigger?.(trigger);
    return false;
  }

  // ------------------------------------------------------------------ lifecycle

  private begin(def: SequenceDef, forced: boolean, at: ListPath | null = null, trigger: string | null = null): boolean {
    if (!forced && def.once && this.host.flags[`seq:${def.id}`]) return false;
    // A room scene an event reaches while the player is outside its room does not start, and keeps its `once`.
    if (!forced && this.playerLeft(def)) return false;
    if (this.isRunning(def.id) || this.queue.includes(def.id)) return false;
    if (def.exclusive && this.runs.some((r) => r.def.exclusive === def.exclusive)) {
      this.queue.push(def.id);
      this.queuedBy.set(def.id, { forced, trigger });
      return false;
    }
    if (def.once) this.host.flags[`seq:${def.id}`] = true;
    const run: Run = {
      def,
      root: { update: () => true },
      step: 0,
      label: 'starting',
      elapsed: 0,
      releases: [],
      endFns: [],
      listeners: [],
      checkpointed: false,
      recording: [],
    };
    this.runs.push(run);
    this.host.events.emit('sequence:started', { id: def.id });
    try {
      // Starting at a tag: everything before it on the way there lands on its end state first (scene-jumps).
      if (at) this.fastForward(run, def.steps, at);
      const startAt = (path: StepPath) => (step: Step, index: number) => {
        run.step = index;
        run.label = describe(step);
        return this.startStepAt(run, step, path);
      };
      run.root = new Serial(
        def.steps,
        (step, index) => {
          run.step = index;
          run.label = describe(step);
          return this.startStep(run, step);
        },
        (step) => this.skipStep(run, step),
        at ? { index: at.index, skip: false, start: startAt(at.step) } : null,
      );
      // Run the first instantaneous steps right away, as the author would expect.
      if (run.root.update(0)) this.end(run, false);
    } catch (err) {
      this.host.warn(`sequence "${def.id}" failed to start: ${String(err)}`);
      this.end(run, true);
      return false;
    }
    return true;
  }

  private end(run: Run, cancelled: boolean, skipped = false): void {
    if (!this.runs.includes(run)) return;
    this.runs = this.runs.filter((r) => r !== run);
    if (cancelled) {
      try {
        run.root.cancel?.();
      } catch (err) {
        this.host.warn(`sequence "${run.def.id}" cancel failed: ${String(err)}`);
      }
    }
    for (const fn of run.endFns.reverse()) fn();
    for (const release of run.releases.reverse()) release();
    for (const off of run.listeners) off();
    // Watched to the end (or skipped once allowed): it may be skipped from now on in this slot.
    if (!cancelled && run.def.skippableAfter) this.host.markSeen?.(run.def.skippableAfter);
    this.host.events.emit('sequence:ended', { id: run.def.id, cancelled, skipped });
    this.drainQueue();
  }

  private drainQueue(): void {
    for (const id of [...this.queue]) {
      const def = this.defs.get(id);
      if (!def) continue;
      if (def.exclusive && this.runs.some((r) => r.def.exclusive === def.exclusive)) continue;
      this.queue = this.queue.filter((q) => q !== id);
      const from = this.queuedBy.get(id) ?? { forced: true, trigger: null };
      this.queuedBy.delete(id);
      if (from.forced) {
        this.begin(def, true);
        continue;
      }
      // An event's start waited its turn (D2): the flags may have changed since, so they decide again.
      const t = def.trigger;
      if (t?.unless && this.host.flags[t.unless]) continue;
      if (t?.requires && !this.host.flags[t.requires]) {
        if (from.trigger !== null) this.host.rearmTrigger?.(from.trigger);
        continue;
      }
      if (!this.atTrigger(def, from.trigger)) continue;
      this.begin(def, false, null, from.trigger);
    }
  }

  // ------------------------------------------------------------------ steps

  private startStep(run: Run, step: Step, ctx: ActionContext = this.contextFor(run)): Running | void {
    if (isParallel(step)) {
      const kids: Running[] = [];
      for (const child of step.parallel) {
        const r = this.startStep(run, child);
        if (r) kids.push(r);
      }
      return kids.length ? new Parallel(kids) : undefined;
    }
    const def = ACTIONS[step.do];
    if (!def) throw new Error(`unknown action "${step.do}"`);
    const r = def.start(step, ctx);
    if (!r || r.skip) return r;
    // A step in flight: skipping stops it and applies its end state once.
    return {
      update: (dt) => r.update(dt),
      cancel: () => r.cancel?.(),
      skip: () => {
        r.cancel?.();
        def.skip?.(step, ctx);
      },
    };
  }

  /**
   * Starting at a tag (scene-jumps, openspec priya-backstab-at-glass D11), first pass: every step before the tag on the way
   * there lands on its end state, as a skip would. What the steps inside a parallel's tagged branch emit is recorded for
   * that parallel, so its other branches can tell what already happened.
   */
  private fastForward(run: Run, steps: readonly Step[], path: ListPath): void {
    for (let i = 0; i < path.index; i++) this.skipStep(run, steps[i]!);
    const step = steps[path.index]!;
    const sp = path.step;
    switch (sp.kind) {
      case 'tagged':
        return;
      case 'parallel': {
        const past: PastEvent[] = [];
        this.pastAt.set(sp, past);
        run.recording.push(past);
        try {
          this.fastForwardStep(run, (step as { parallel: Step[] }).parallel[sp.child]!, sp.path);
        } finally {
          run.recording.pop();
        }
        return;
      }
      case 'if':
        return this.fastForward(run, (step as Record<string, unknown>)[sp.branch] as Step[], sp.path);
      case 'loop':
        return this.fastForward(run, (step as Record<string, unknown>)['steps'] as Step[], sp.path);
    }
  }

  /** `fastForward` from one step (a parallel's tagged child). */
  private fastForwardStep(run: Run, step: Step, sp: StepPath): void {
    this.fastForward(run, [step], { index: 0, step: sp });
  }

  /**
   * Starting at a tag, second pass: start the steps on the way to it, already fast-forwarded. A parallel starts the branch
   * holding the tag, and its other branches as they would start there, except that a branch woken by what the
   * fast-forward emitted has already played that part (`startWoken`). An `if` takes the branch holding the tag whatever
   * its flag says, and a `loop` runs its first pass from the tag.
   */
  private startStepAt(run: Run, step: Step, path: StepPath): Running | void {
    switch (path.kind) {
      case 'tagged':
        return this.startStep(run, step);
      case 'parallel': {
        const children = (step as { parallel: Step[] }).parallel;
        const past = this.pastAt.get(path) ?? [];
        const kids: Running[] = [];
        for (const [i, child] of children.entries()) {
          if (i === path.child) continue;
          const r = this.startWoken(run, child, past);
          if (r) kids.push(r);
        }
        const r = this.startStepAt(run, children[path.child]!, path.path);
        if (r) kids.push(r);
        return kids.length ? new Parallel(kids) : undefined;
      }
      case 'if':
        return this.serialAt(run, (step as Record<string, unknown>)[path.branch] as Step[], { index: path.path.index, skip: false, start: (s) => this.startStepAt(run, s, path.path.step) });
      case 'loop':
        return this.loopFrom(run, step, { index: path.path.index, skip: false, start: (s) => this.startStepAt(run, s, path.path.step) });
    }
  }

  /**
   * A parallel's other branch when the sequence starts at a tag inside that parallel (scene-jumps). Whatever the
   * fast-forward emitted has already happened, so whatever it set off has too: a branch steps through every `waitFor`
   * those events satisfied, and the steps between, on their end states, and plays from the first wait they did not
   * satisfy (Priya's walk to the wall once `medbay:sit` is past). A loop that ended on one of them has ended. A branch
   * the events did not reach starts from its first step.
   */
  private startWoken(run: Run, step: Step, past: readonly PastEvent[]): Running | void {
    if (past.length === 0) return this.startStep(run, step);
    if (isParallel(step)) {
      const kids: Running[] = [];
      for (const child of step.parallel) {
        const r = this.startWoken(run, child, past);
        if (r) kids.push(r);
      }
      return kids.length ? new Parallel(kids) : undefined;
    }
    if (step.do === 'waitFor' && SequenceManager.satisfied(step, past)) {
      const flag = step['flag'];
      if (typeof flag === 'string') this.host.flags[flag] = true;
      return undefined;
    }
    if (step.do !== 'loop') return this.startStep(run, step);
    const until = step['until'];
    if (typeof until === 'string' && past.some((e) => e.name === until)) return undefined;
    const body = step['steps'] as Step[];
    let woke = -1;
    let index = body.length;
    for (const [j, s] of body.entries()) {
      if (isParallel(s) || s.do !== 'waitFor') continue;
      if (!SequenceManager.satisfied(s, past)) {
        index = j;
        break;
      }
      woke = j;
    }
    if (woke < 0) return this.startStep(run, step);
    return this.loopFrom(run, step, { index, skip: true });
  }

  /** Does an event the fast-forward emitted satisfy this `waitFor` (its names, `match` and `min`)? */
  private static satisfied(step: Step, past: readonly PastEvent[]): boolean {
    const ev = (step as Record<string, unknown>)['event'];
    const names = new Set(Array.isArray(ev) ? (ev as string[]) : [String(ev)]);
    const match = ((step as Record<string, unknown>)['match'] ?? {}) as Record<string, unknown>;
    const min = ((step as Record<string, unknown>)['min'] ?? {}) as Record<string, number>;
    return past.some(({ name, payload }) => {
      const got = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
      const hit = names.has(name) || (name === 'trigger:fired' && (names.has(String(got['event'])) || names.has(`trigger:${String(got['event'])}`)));
      if (!hit) return false;
      for (const [k, v] of Object.entries(match)) if (got[k] !== v) return false;
      for (const [k, v] of Object.entries(min)) if (!(typeof got[k] === 'number' && (got[k] as number) >= v)) return false;
      return true;
    });
  }

  /** A `loop` whose first pass starts part-way (`entry`); later passes play whole. */
  private loopFrom(run: Run, step: Step, entry: Entry): Running | void {
    const base = this.contextFor(run);
    let first = true;
    const ctx: ActionContext = Object.create(base, {
      build: {
        value: (steps: Step[]): Running => {
          if (!first) return base.build(steps);
          first = false;
          return this.serialAt(run, steps, entry);
        },
      },
    });
    return this.startStep(run, step, ctx);
  }

  /** A step list that starts part-way (`entry`), then goes on as usual. */
  private serialAt(run: Run, steps: Step[], entry: Entry): Serial {
    return new Serial(
      steps,
      (step) => this.startStep(run, step),
      (step) => this.skipStep(run, step),
      entry,
    );
  }

  /** Apply a step's end state without playing it. */
  private skipStep(run: Run, step: Step): void {
    if (isParallel(step)) {
      for (const child of step.parallel) this.skipStep(run, child);
      return;
    }
    const def = ACTIONS[step.do];
    if (!def) return;
    const ctx = this.contextFor(run);
    if (def.skip) def.skip(step, ctx);
    else def.start(step, ctx)?.cancel?.();
  }

  private contextFor(run: Run): ActionContext {
    const real = this.host;
    // While fast-forwarding to a tag, what the steps emit is recorded for the parallels on the way (scene-jumps).
    const host: SequenceHost =
      run.recording.length === 0
        ? real
        : Object.create(real, {
            events: {
              value: {
                on: (name: string, fn: (p: unknown) => void) => real.events.on(name, fn),
                emit: (name: string, payload?: unknown) => {
                  for (const rec of run.recording) rec.push({ name, payload });
                  real.events.emit(name, payload);
                },
              },
            },
          });
    return {
      host,
      seqId: run.def.id,
      get elapsed() {
        return run.elapsed;
      },
      runToken: run,
      isRunning: (id) => this.isRunning(id) || this.queue.includes(id),
      cancelSequence: (id) => {
        if (id === run.def.id) return;
        this.queue = this.queue.filter((q) => q !== id);
        this.queuedBy.delete(id);
        this.cancel(id);
      },
      build: (steps) =>
        new Serial(
          steps,
          (step) => this.startStep(run, step),
          (step) => this.skipStep(run, step),
        ),
      skipSteps: (steps) => {
        for (const step of steps) this.skipStep(run, step);
      },
      listen: (event, fn) => {
        const off = host.events.on(event, fn);
        run.listeners.push(off);
        return off;
      },
      pushControl: (over: ControlOverride) => {
        if (!host.pushControl) return this.missing('player control');
        run.releases.push(host.pushControl(over, `seq:${run.def.id}`));
      },
      releaseControl: () => {
        for (const release of run.releases.splice(0).reverse()) release();
      },
      onEnd: (fn) => {
        run.endFns.push(fn);
      },
      checkpoint: (id, label) => {
        run.checkpointed = true;
        this.snapshot = this.takeSnapshot(id, run);
        host.checkpoint?.(id, label);
      },
      hook: (name) => this.hooks.get(name),
      missing: (feature) => this.missing(feature),
    };
  }

  private missing(feature: string): void {
    if (this.warned.has(feature)) return;
    this.warned.add(feature);
    this.host.warn(`${feature} is not available yet; skipped`);
  }

  // ------------------------------------------------------------------ checkpoints

  private takeSnapshot(checkpoint: string, taker: Run): ScriptSnapshot {
    return {
      checkpoint,
      doors: { ...(this.host.doorStates?.() ?? {}) },
      lights: { ...(this.host.lightStates?.() ?? {}) },
      resume: this.runs
        .filter((r) => r !== taker && r.def.resumeFromCheckpoint && !r.checkpointed)
        .map((r) => r.def.id),
    };
  }

  /** Death: remember what was in flight, then stop it so nothing keeps running. */
  private onDeath(): void {
    this.dying = this.runs.filter((r) => r.def.resumeFromCheckpoint && !r.checkpointed).map((r) => r.def.id);
    this.cancelAll();
  }

  /**
   * The load itself announced `game:mode playing`, which started the restore sequences; the
   * restart then cancelled them (and the NPC reset ran after them). Run them again, once the
   * dust has settled. They must be idempotent (ADR-0009), as pause/resume fires them too.
   */
  private refireRestores(): void {
    for (const d of this.defs.values()) {
      const t = d.trigger;
      if (!t || t.event !== 'game:mode' || t.match?.['mode'] !== 'playing') continue;
      if (t.requires && !this.host.flags[t.requires]) continue;
      if (t.unless && this.host.flags[t.unless]) continue;
      this.begin(d, false);
    }
  }

  /** The game reloaded the checkpoint autosave: put the scripted world back as it was. */
  private onRestart(checkpoint: string | null): void {
    const resume = new Set(this.dying);
    this.dying = [];
    this.cancelAll();
    const snap = this.snapshot && checkpoint !== null && this.snapshot.checkpoint === checkpoint ? this.snapshot : null;
    if (snap) {
      for (const [id, state] of Object.entries(snap.doors)) this.host.setDoor?.(id, state);
      for (const [room, pattern] of Object.entries(snap.lights)) this.host.setLight?.(room, pattern);
      for (const id of snap.resume) resume.add(id);
    }
    // Standing water goes back to the level the checkpoint save recorded (standing-water spec).
    for (const [key, level] of Object.entries(this.host.flags)) {
      if (key.startsWith(WATER_FLAG) && typeof level === 'number') this.host.water?.(key.slice(WATER_FLAG.length), level, 0);
    }
    for (const id of resume) {
      const def = this.defs.get(id);
      if (def) this.begin(def, true);
    }
    this.refireRestores();
  }
}
