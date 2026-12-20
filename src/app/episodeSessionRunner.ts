/**
 * Runs the episode session modules that apply to a level (episode-session-contract D1 to D3): selects their entries,
 * loads and wires their bodies, calls each hook for every active module in registration order, combines their gates by
 * the most restrictive answer, and disposes each once. The session calls it at the hook points without naming a module.
 */
import type { PropImpact } from '../physics/interaction.ts';
import type {
  SessionFrame,
  SessionHooks,
  SessionJump,
  SessionJumpTable,
  SessionLevel,
  SessionModuleBody,
  SessionModuleEntry,
  SessionServices,
  SessionStage,
  SessionStart,
  SessionView,
} from './episodeSession.ts';
import type { LaunchPlan } from './launch.ts';

export class EpisodeSessionRunner {
  /** The entries that apply, in registration order. */
  readonly entries: readonly SessionModuleEntry[];
  private bodies: readonly SessionModuleBody[] | null = null;
  private hooks: SessionHooks[] = [];
  private readonly wired = new Set<SessionStage>();
  private disposed = false;

  constructor(entries: readonly SessionModuleEntry[]) {
    this.entries = entries;
  }

  /** The registered entries that apply to `level` (none without a level: the sandboxes). Nothing is loaded yet. */
  static select(registered: readonly SessionModuleEntry[], level: SessionLevel | null, launch: LaunchPlan): EpisodeSessionRunner {
    return new EpisodeSessionRunner(level ? registered.filter((entry) => entry.applies(level, launch)) : []);
  }

  /** The debug jump `key` an active module owns, with its table; the first module that has it wins. */
  jump(key: string): { table: SessionJumpTable; jump: SessionJump } | null {
    for (const entry of this.entries) {
      const jump = entry.jumps?.jumps[key];
      if (jump && entry.jumps) return { table: entry.jumps, jump };
    }
    return null;
  }

  /** Load the active modules' bodies (during loading; a module that does not apply is never loaded). */
  async load(start: SessionStart): Promise<void> {
    if (this.bodies) return;
    this.bodies = await Promise.all(this.entries.map((entry) => entry.load(start)));
  }

  /** The cast needed throughout this visit, including checkpoint respawns. */
  cast() {
    const bodies = this.bodies ?? [];
    return {
      profiles: [...new Set(bodies.flatMap(body => body.profiles ?? []))],
      models: [...new Set(bodies.flatMap(body => body.models ?? []))],
    };
  }

  noRevives(): boolean {
    return this.bodies?.some(body => body.noRevives) ?? false;
  }

  tutorials(): boolean {
    return this.hooks.every(h => h.gates?.tutorials?.() ?? true);
  }

  markers(): boolean {
    return this.hooks.every(h => h.gates?.markers?.() ?? true);
  }

  objectivePosition(...args: Parameters<NonNullable<SessionHooks['objectivePosition']>>) {
    for (const h of this.hooks) {
      const position = h.objectivePosition?.(...args);
      if (position) return position;
    }
    return null;
  }

  warmProps(): import('three').Object3D[] {
    return this.hooks.flatMap(h => h.warmProp?.() ?? []);
  }

  debug(): Record<string, unknown> {
    return Object.assign({}, ...this.hooks.map(h => h.debug?.()));
  }

  ambientRoom(): string | undefined {
    return this.bodies?.find(body => body.ambientRoom)?.ambientRoom;
  }

  /** Leave slots for later stages so hooks always run in registration order. */
  wire(services: SessionServices, stage: SessionStage = 'systems'): void {
    if (!this.bodies) throw new Error('Episode session modules must be loaded before they are wired');
    if (this.wired.has(stage) || this.disposed) return;
    this.wired.add(stage);
    for (const [i, body] of this.bodies.entries()) {
      this.hooks[i] ??= {};
      if ((body.stage ?? 'systems') === stage) this.hooks[i] = body.wire(services);
    }
    if (stage === 'scenes') for (const h of this.hooks) h.scenesReady?.();
  }

  sequencesReady(): void {
    for (const h of this.hooks) h.sequencesReady?.();
  }

  relayedToPlayer(from: import('three').Vector3): boolean {
    return this.hooks.some(h => h.relayedToPlayer?.(from));
  }

  talking(): boolean {
    return this.hooks.some(h => h.talking?.());
  }

  beforePa(dt: number): void {
    for (const h of this.hooks) h.beforePa?.(dt);
  }

  afterPa(dt: number): void {
    for (const h of this.hooks) h.afterPa?.(dt);
  }

  beforeJump(jump: string): void {
    for (const h of this.hooks) h.beforeJump?.(jump);
  }

  beforeGuidance(): void {
    for (const h of this.hooks) h.beforeGuidance?.();
  }

  afterEnemies(dt: number): void {
    for (const h of this.hooks) h.afterEnemies?.(dt);
  }

  beforeActors(dt: number): void {
    for (const h of this.hooks) h.beforeActors?.(dt);
  }

  afterGameRender(): void {
    for (const h of this.hooks) h.afterGameRender?.();
  }

  controller(frame: import('../core/gamepad.ts').GamepadFrame): boolean {
    return this.hooks.some(h => h.controller?.(frame));
  }

  ownsPointer(): boolean {
    return this.hooks.some(h => h.ownsPointer?.());
  }

  sayHint(id: string): boolean {
    return this.hooks.some(h => h.sayHint?.(id));
  }

  afterJump(jump: string): void {
    for (const h of this.hooks) h.afterJump?.(jump);
  }

  async preload(): Promise<void> {
    await Promise.all(this.hooks.map((h) => h.preload?.()));
  }

  beforeGame(dt: number): void {
    for (const h of this.hooks) h.beforeGame?.(dt);
  }

  physics(dt: number): void {
    for (const h of this.hooks) h.physics?.(dt);
  }

  update(dt: number): void {
    for (const h of this.hooks) h.update?.(dt);
  }

  afterActors(): void {
    for (const h of this.hooks) h.afterActors?.();
  }

  /** Every module's view, in order; the first that asks for a field of view sets it. */
  view(frame: SessionFrame): SessionView {
    let fov: number | undefined;
    for (const h of this.hooks) {
      const asked = h.view?.(frame);
      if (fov === undefined && asked && asked.fov !== undefined) fov = asked.fov;
    }
    return fov === undefined ? {} : { fov };
  }

  /** True when a module plays the impact's sound itself (the first to claim it). */
  propImpact(impact: PropImpact): boolean {
    for (const h of this.hooks) if (h.propImpact?.(impact)) return true;
    return false;
  }

  sidearm(): boolean {
    return this.hooks.every((h) => h.gates?.sidearm?.() ?? true);
  }

  paFree(): boolean {
    return this.hooks.every((h) => h.gates?.paFree?.() ?? true);
  }

  /** 'hidden' when any active entry keeps the squad out, or any wired module asks for it now. */
  squad(): 'with' | 'hidden' {
    if (this.entries.some((entry) => entry.squad === 'hidden')) return 'hidden';
    return this.hooks.some((h) => h.gates?.squad?.() === 'hidden') ? 'hidden' : 'with';
  }

  squadReady(): boolean {
    return this.hooks.every(h => h.gates?.squadReady?.() ?? true);
  }

  squadVisible(): boolean {
    return this.hooks.every(h => h.gates?.squadVisible?.() ?? true);
  }

  playerBody(): boolean {
    return this.hooks.every((h) => h.gates?.playerBody?.() ?? true);
  }

  /** The first module overlay that is up, for controller navigation; null when none is. */
  menuButtons(): readonly HTMLElement[] | null {
    for (const h of this.hooks) {
      const buttons = h.menuButtons?.();
      if (buttons) return buttons;
    }
    return null;
  }

  /** Dispose every wired module once, in registration order; one that throws does not keep the others from going. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const hooks = this.hooks;
    this.hooks = [];
    for (const h of hooks) {
      try {
        h.dispose?.();
      } catch (err) {
        console.error('[episode session] a module failed to dispose', err);
      }
    }
  }
}
