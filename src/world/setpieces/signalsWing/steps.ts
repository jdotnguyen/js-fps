/**
 * The Signals wing's rules (openspec ep03-left-outside D1, D3, D4, D7, D8; ep03-rootworks-to-relay D5), with no Three.js
 * in them: the order of its steps, the seven held calls, the operator who changes only while unseen, the friend's fight,
 * and the one local transfer at the waiting room exit whose dark crossing ends at the front office's bridge door.
 * `signalsWing.ts` runs them in the level and sends what changes.
 */

/** The wing's steps in story order. */
export const SIGNALS_STEPS = ['sealed', 'calls', 'knocking', 'patient', 'stitching', 'friend', 'aftermath', 'breakers', 'powered'] as const;
export type SignalsStep = (typeof SIGNALS_STEPS)[number];

export const signalsStepIndex = (step: SignalsStep): number => SIGNALS_STEPS.indexOf(step);

/** The seven held lines; 04 (Medbay) is patched and not heard. */
export const CALL_LINES = [1, 2, 3, 4, 5, 6, 7] as const;
export type CallLine = (typeof CALL_LINES)[number];
/** Lines that must be patched before the last one lights. */
export const FIRST_CALLS: readonly CallLine[] = [1, 2, 3, 4, 5, 6];
export const LAST_CALL: CallLine = 7;
export const UNHEARD_CALL: CallLine = 4;

/**
 * The one transfer, at the waiting room exit (its id stays `hall`, the old first breaker's, so saves and props keep it).
 * Its surge puts out every lamp in the wing; reaching the front office's bridge door in the dark brings the power back
 * (ep03-rootworks-to-relay D5).
 */
export const BREAKERS = ['hall'] as const;
export type BreakerId = (typeof BREAKERS)[number];
export const FIRST_BREAKER: BreakerId = 'hall';
/** Seconds the transfer is held; what is done stays done when the hold is broken. */
export const BREAKER_HOLD_S = 2;

/** How many of the operator's changes are owed once this many lines are patched. */
const OWED_AT: readonly number[] = [1, 3, 5, 7];
export const OPERATOR_CHANGES = OWED_AT.length;
/** The operator has to have been out of view this long before a change. */
export const OPERATOR_UNSEEN_S = 0.5;
/** And in view this long since the last one for it to count as seen. */
export const OPERATOR_SEEN_S = 0.2;

/** Giles ends the friend's fight after this long, or this soon after the last round is fired. */
export const FRIEND_LIMIT_S = 20;
export const FRIEND_EMPTY_S = 1.2;

/**
 * How many of the staff still lying get up behind the player on the crossing: as he comes into the front office in the
 * dark. The operator and the Exchange's own dead are already on their feet by then, standing in the dark (D8 revised).
 */
export const WAVE_SIZES: readonly number[] = [2];
/** No one gets up closer to the player than this. */
export const WAKE_CLEAR_M = 3;

/** The operator's unseen changes (D4). Each is owed by the lines patched, and spent only between two looks. */
export class OperatorWatch {
  /** Changes made so far, 0..4. */
  changes = 0;
  private seenFor = 0;
  private unseenFor = 0;

  reset(changes = 0): void {
    this.changes = Math.max(0, Math.min(OPERATOR_CHANGES, changes));
    this.seenFor = 0;
    this.unseenFor = 0;
  }

  /**
   * One frame. `inView`: anywhere on the player's screen; `noticed`: and in plain sight there, which is what counts as
   * having been seen. Returns the change to make now (1..4), or null.
   */
  update(dt: number, inView: boolean, patched: number, noticed = inView): number | null {
    if (inView) {
      if (noticed) this.seenFor += dt;
      this.unseenFor = 0;
      return null;
    }
    this.unseenFor += dt;
    const owed = OWED_AT.filter((at) => patched >= at).length;
    if (this.changes >= owed || this.seenFor < OPERATOR_SEEN_S || this.unseenFor < OPERATOR_UNSEEN_S) return null;
    this.changes++;
    this.seenFor = 0;
    return this.changes;
  }
}

/** The fight with the friend: Giles finishes it when the pistol runs dry or it has gone on too long (D7). */
export class FriendFight {
  private t = 0;
  private empty = 0;
  private called = false;

  reset(): void {
    this.t = 0;
    this.empty = 0;
    this.called = false;
  }

  /** One frame with `rounds` left in the pistol (null: not known yet), and `hurt` when one more blow could finish him. True once, when Giles has to come in. */
  update(dt: number, rounds: number | null, hurt = false): boolean {
    if (this.called) return false;
    this.t += dt;
    this.empty = rounds === 0 ? this.empty + dt : 0;
    if (!hurt && this.t < FRIEND_LIMIT_S && this.empty < FRIEND_EMPTY_S) return false;
    this.called = true;
    return true;
  }
}

export interface LyingStaff {
  id: string;
  x: number;
  z: number;
  /** On the player's screen right now. */
  inView: boolean;
}

/**
 * Who gets up with the next breaker: staff out of the player's sight and near, so they come from behind. Those in view or
 * too close are only taken when nobody else is left.
 */
export function pickWave(lying: readonly LyingStaff[], player: { x: number; z: number }, count: number): string[] {
  const rank = (s: LyingStaff): number => {
    const d = Math.hypot(s.x - player.x, s.z - player.z);
    return d + (d < WAKE_CLEAR_M ? 200 : 0) + (s.inView ? 100 : 0);
  };
  return [...lying].sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1)).slice(0, Math.max(0, count)).map((s) => s.id);
}

/** The wing's progress. Every method answers false to an action its step does not allow, and changes nothing. */
export class SignalsProgress {
  step: SignalsStep = 'sealed';
  readonly patched = new Set<CallLine>();
  readonly thrown = new Set<BreakerId>();

  /** Back to the start of `step`, with all that comes before it done. */
  restore(step: SignalsStep): void {
    this.step = step;
    this.patched.clear();
    this.thrown.clear();
    if (signalsStepIndex(step) > signalsStepIndex('calls')) for (const l of CALL_LINES) this.patched.add(l);
    if (step === 'powered') for (const b of BREAKERS) this.thrown.add(b);
  }

  private go(from: SignalsStep, to: SignalsStep): boolean {
    if (this.step !== from) return false;
    this.step = to;
    return true;
  }

  enterWing(): boolean {
    return this.go('sealed', 'calls');
  }

  /** The last line lights only when the six before it are patched. */
  lineLit(line: CallLine): boolean {
    if (this.step !== 'calls' || this.patched.has(line)) return false;
    return line !== LAST_CALL || FIRST_CALLS.every((l) => this.patched.has(l));
  }

  patch(line: CallLine): boolean {
    if (!this.lineLit(line)) return false;
    this.patched.add(line);
    return true;
  }

  /** The last call is over, played out or cut off. */
  lastCallOver(): boolean {
    return this.patched.has(LAST_CALL) && this.go('calls', 'knocking');
  }

  findPatient(): boolean {
    return this.go('knocking', 'patient');
  }

  startStitching(): boolean {
    return this.go('patient', 'stitching');
  }

  /** Tied off, or skipped: both end here. */
  stitched(): boolean {
    return this.go('stitching', 'friend');
  }

  friendDead(): boolean {
    return this.go('friend', 'aftermath');
  }

  startBreakers(): boolean {
    return this.go('aftermath', 'breakers');
  }

  /** The transfer can be engaged once, after Elias and before the crossing. */
  breakerOpen(id: BreakerId): boolean {
    return this.step === 'breakers' && BREAKERS.includes(id) && !this.thrown.has(id);
  }

  /** The wing's lamps are out: from the transfer until the power is back. No restore lands here. */
  get dark(): boolean {
    return this.step === 'breakers' && this.thrown.has(FIRST_BREAKER);
  }

  throwBreaker(id: BreakerId): boolean {
    if (!this.breakerOpen(id)) return false;
    this.thrown.add(id);
    return true;
  }

  /** Reaching the front office's bridge door in the dark completes the transfer: the power is back, once. */
  reachExit(): boolean {
    if (!this.dark) return false;
    this.step = 'powered';
    return true;
  }
}

/** The waiting room's door: shut until somebody knocks, and shut again with Mina behind it while the staff are up. */
export function waitingDoorShut(step: SignalsStep): boolean {
  return step === 'breakers' || signalsStepIndex(step) < signalsStepIndex('knocking');
}

/** The pistol by the dead guard can be taken once the last call is over, and as long as it may still be wanted. */
export function pistolOffered(step: SignalsStep): boolean {
  const at = signalsStepIndex(step);
  return at >= signalsStepIndex('knocking') && at < signalsStepIndex('powered');
}
