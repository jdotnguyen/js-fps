/**
 * The order of the Conservatory's stealth (ep03-conservatory-blackout D1): cut the grow lights, open the oxygen tank's
 * valve, throw the breaker. Pure, so the rules are tested without a level; the encounter asks it what an action does and
 * plays the result. An action out of order does nothing.
 */

export const STEALTH_STEPS = ['lights', 'tank', 'breaker'] as const;
export type StealthStep = (typeof STEALTH_STEPS)[number];

/** A machine the player can work. The two optional ones (D7) help in the dark but no step needs them. */
export type DomeMachine = 'console' | 'tank' | 'breaker' | 'electrical_box' | 'irrigation_valve';

/** The one machine each step needs: the only one of the three that works and shows a light (spec "one task at a time"). */
export const STEP_MACHINE: Readonly<Record<StealthStep, DomeMachine>> = { lights: 'console', tank: 'tank', breaker: 'breaker' };

/** What throwing the breaker did: blew the tank, or tripped and reset because the Stalker is not at the tank yet. */
export type BreakerResult = 'blast' | 'tripped';

export class StealthSteps {
  /** The step being played, or null outside the stealth. */
  private current: StealthStep | null = null;
  private atTank = false;
  private blown = false;
  private readonly used = new Set<DomeMachine>();

  get step(): StealthStep | null {
    return this.current;
  }

  /** The player has reached the tank in the `tank` step (its valve still shut). */
  get tankReached(): boolean {
    return this.atTank;
  }

  /** The breaker has been thrown for good. */
  get thrown(): boolean {
    return this.blown;
  }

  /** Sneaking in the dark: from the cut until the blast. The dome itself stays dark after it. */
  get dark(): boolean {
    return (this.current === 'tank' || this.current === 'breaker') && !this.blown;
  }

  /** Start at `step` with every machine fresh (the stealth's start, a checkpoint or a jump); `tankReached` at the tank. */
  begin(step: StealthStep, tankReached = false): void {
    this.current = step;
    this.atTank = step === 'breaker' || (step === 'tank' && tankReached);
    this.blown = false;
    this.used.clear();
  }

  /** Out of the stealth. */
  end(): void {
    this.current = null;
    this.atTank = false;
    this.blown = false;
    this.used.clear();
  }

  /** Does this machine answer the player now? */
  works(machine: DomeMachine): boolean {
    if (this.current === null || this.blown) return false;
    if (machine === 'electrical_box' || machine === 'irrigation_valve') return this.dark && !this.used.has(machine);
    return STEP_MACHINE[this.current] === machine;
  }

  /** The console's button. True when the grow lights go out and the `tank` step starts. */
  cutLights(): boolean {
    if (!this.works('console')) return false;
    this.current = 'tank';
    return true;
  }

  /** The player has come up to the tank. True the first time, in the `tank` step. */
  reachTank(): boolean {
    if (this.current !== 'tank' || this.atTank) return false;
    this.atTank = true;
    return true;
  }

  /** The tank's valve. True when it opens and the `breaker` step starts. */
  openValve(): boolean {
    if (!this.works('tank')) return false;
    this.atTank = true;
    this.current = 'breaker';
    return true;
  }

  /** The breaker: null when it is not its step, `tripped` (throw it again) until the Stalker is at the tank, then `blast`. */
  throwBreaker(stalkerAtTank: boolean): BreakerResult | null {
    if (!this.works('breaker')) return null;
    if (!stalkerAtTank) return 'tripped';
    this.blown = true;
    return 'blast';
  }

  /** An optional machine, once per life (D7). True when it goes off. */
  useOptional(machine: 'electrical_box' | 'irrigation_valve'): boolean {
    if (!this.works(machine)) return false;
    this.used.add(machine);
    return true;
  }
}
