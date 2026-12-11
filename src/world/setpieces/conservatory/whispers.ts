import type { P3 } from '../../../ai/nav.ts';

/**
 * Giles's whispered hints during the Conservatory stealth (ep03-conservatory-overhaul D10, ep03-conservatory-blackout D6). A few trigger rules, each
 * gated by its own minimum interval and all by a shared gap, pick a line; the encounter plays it from Giles (a local
 * voice at his position, quiet by the lines' own gain). `split` is said at stealth start by the encounter itself.
 */

export type WhisperRule = 'still' | 'turn' | 'walkway' | 'clear';

export const WHISPER_LINES: Readonly<Record<WhisperRule | 'split', string>> = {
  split: 'cons_giles_whisper_split',
  still: 'cons_giles_whisper_still',
  turn: 'cons_giles_whisper_turn',
  walkway: 'cons_giles_whisper_walkway',
  clear: 'cons_giles_whisper_clear',
};

export const WHISPERS = {
  /** Seconds between any two whispers at the least. */
  gap: 6,
  /** Seconds before the same rule may fire again. */
  interval: { still: 8, turn: 12, walkway: 18, clear: 14 } as Readonly<Record<WhisperRule, number>>,
  /** `turn`: the Stalker comes to face the player (within this half-angle, rad) within this distance (m). */
  turnRange: 10,
  turnCone: 0.5,
  /** `still`: the Stalker has heard the player and warns. It matters too much to wait for the shared gap. */
  urgent: 'still',
  /** `walkway`: the player is on the walkway within this distance of the Stalker (m). */
  walkwayRange: 12,
  /** `clear`: after a close call (the Stalker hunting, or within `turnRange` of him) it is this far off and not hunting (m). */
  clearRange: 15,
} as const;

/** What the rules look at each frame. */
export interface WhisperInput {
  stalker: P3;
  /** The Stalker's facing (`atan2(dx, dz)` of the way it faces). */
  stalkerYaw: number;
  player: P3 | null;
  /** The player stands on the walkway's grating (his last step was on it). */
  playerOnWalkway: boolean;
  /** The Stalker heard something and stands growling: one more noise and it charges. */
  warning: boolean;
  /** The Stalker is after a noise it heard, or drawn to something. */
  hunting: boolean;
}

const flat = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The running state of the rules: when each last fired, and the edges they wait for. */
export class Whispers {
  private clock = 0;
  private lastAny = -Infinity;
  private readonly last: Record<WhisperRule, number> = { still: -Infinity, turn: -Infinity, walkway: -Infinity, clear: -Infinity };
  private facing = false;
  private warned = false;
  private closeCall = false;

  reset(): void {
    this.clock = 0;
    this.lastAny = -Infinity;
    for (const k of Object.keys(this.last) as WhisperRule[]) this.last[k] = -Infinity;
    this.facing = false;
    this.warned = false;
    this.closeCall = false;
  }

  /**
   * Whether what `rule` warns of still holds in `s` (no edges, no timers): asked again when a whisper that waited behind
   * another line would start, so a stale one ("It heard you" once it has gone back to its loop) is dropped, not said late.
   */
  static holds(rule: WhisperRule, s: WhisperInput): boolean {
    if (rule === 'still') return s.warning;
    if (!s.player) return false;
    const d = flat(s.stalker, s.player);
    switch (rule) {
      case 'turn': {
        const bearing = Math.atan2(s.player.x - s.stalker.x, s.player.z - s.stalker.z);
        const off = Math.abs(Math.atan2(Math.sin(bearing - s.stalkerYaw), Math.cos(bearing - s.stalkerYaw)));
        return d <= WHISPERS.turnRange && off <= WHISPERS.turnCone;
      }
      case 'walkway':
        return s.playerOnWalkway && d <= WHISPERS.walkwayRange;
      case 'clear':
        return !s.hunting && d >= WHISPERS.clearRange;
    }
  }

  /** The line said at stealth start: counts toward the shared gap. */
  said(): void {
    this.lastAny = this.clock;
  }

  /** Advance `dt` seconds; the rule that fires now, if any (one at a time). */
  update(dt: number, s: WhisperInput): WhisperRule | null {
    this.clock += dt;
    const fired: WhisperRule[] = [];
    // It has just heard him.
    if (s.warning && !this.warned) fired.push('still');
    this.warned = s.warning;
    if (s.player) {
      const d = flat(s.stalker, s.player);
      // The Stalker turns to face the player close by: on the turn, not every frame it faces him.
      const bearing = Math.atan2(s.player.x - s.stalker.x, s.player.z - s.stalker.z);
      const off = Math.abs(Math.atan2(Math.sin(bearing - s.stalkerYaw), Math.cos(bearing - s.stalkerYaw)));
      const facing = d <= WHISPERS.turnRange && off <= WHISPERS.turnCone;
      if (facing && !this.facing) fired.push('turn');
      this.facing = facing;
      if (s.playerOnWalkway && d <= WHISPERS.walkwayRange) fired.push('walkway');
      if (s.hunting || d <= WHISPERS.turnRange) this.closeCall = true;
      else if (this.closeCall && d >= WHISPERS.clearRange) {
        this.closeCall = false;
        fired.push('clear');
      }
    }
    const hushed = this.clock - this.lastAny < WHISPERS.gap;
    for (const rule of fired) {
      if (hushed && rule !== WHISPERS.urgent) continue;
      if (this.clock - this.last[rule] < WHISPERS.interval[rule]) continue;
      this.last[rule] = this.clock;
      this.lastAny = this.clock;
      return rule;
    }
    return null;
  }
}
