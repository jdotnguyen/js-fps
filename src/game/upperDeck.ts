/** Only explicit debug routes may bypass the stairs. */
export const visits = {
  ud_start: 'UR15a',
  ud_security: 'U04',
  ud_plant: 'U13',
  ud_ring: 'U14',
  ud_lock: 'U15',
  ud_rail: 'U17',
  ud_lift: 'U18',
  ud_armfight: 'U13',
  ud_bunks: 'U06',
  ud_window: 'U10',
  ud_laundry: 'U12',
  ud_operations: 'U16',
  ud_quarters: 'U04',
  ud_quarters_return: 'U10',
  ud_release: 'U06',
} as const;
export type Visit = keyof typeof visits;
export type Flags = Record<string, string | number | boolean>;

export function upperVisit(level: string, debug: boolean, jump: string | null): Visit | null {
  if (level !== 'upper_deck') return null;
  return debug && jump && Object.hasOwn(visits, jump) ? (jump as Visit) : 'ud_start';
}

export function storyVisit(v: Visit): boolean {
  return !['ud_window', 'ud_bunks', 'ud_laundry', 'ud_operations', 'ud_armfight'].includes(v);
}

export function upperSection(f: Flags) {
  if (f.ud_lift_power) return 'ending';
  if (f.ud_split) return 'hunt';
  if (f.ud_crew) return 'quarters';
  return 'opening';
}

/** Seed outcomes only on a fresh jump. Checkpoint and manual saves carry their own flags. */
export function seedVisit(v: Visit, f: Flags) {
  f.ud_visit = v;
  if (!storyVisit(v) || v === 'ud_start') return;
  f.ud_muster_clear = true;
  if (v === 'ud_security') return;
  f.ud_safe = f.ud_novak_down = f.ud_equipped = f.ud_crew = true;
  if (v.startsWith('ud_quarters') || v === 'ud_release') return;
  f.ud_window = f.ud_open = f.ud_split = f.ud_guided = true;
  if (v === 'ud_plant') return;
  f.ud_driven = true;
  if (v === 'ud_ring') return;
  f.ud_patch = f.ud_breaker = f.ud_lock = true;
  if (v === 'ud_lock') return;
  f.ud_card = f.ud_lift_power = f.ud_rail = true;
  if (v === 'ud_lift') f.ud_crossed = f.ud_landing = true;
}

export type Stage = 'stairs' | 'return' | 'attack' | 'release' | 'cross' | 'apart';

export function stageOf(flags: Flags): Stage {
  if (flags.ud_split) return 'apart';
  if (flags.ud_open) return 'cross';
  if (flags.ud_escaped) return 'release';
  if (flags.ud_ambush) return 'attack';
  return flags.ud_window ? 'return' : 'stairs';
}

export function returnChanges(f: Flags): void {
  if (f.ud_window) return;
  f.ud_window = true;
  if (f.ud_jay_curtain) f.ud_jay_curtain = false;
  f.ud_jay_lamp = false;
  f.ud_hall_locker = true;
  f.ud_ajar = true;
}

/** A handle is spring loaded. Only the latched position survives letting go. */
export class Release {
  travel = 0;
  step(dt: number, jay: boolean, katie: boolean, latched: boolean): boolean {
    if (latched) {
      this.travel = 1;
      return false;
    }
    this.travel = jay && katie ? Math.min(1, this.travel + dt / 0.85) : 0;
    return this.travel === 1;
  }
}

export function readyToSeparate(jay: { x: number; z: number }, katie: { x: number; z: number }): boolean {
  // U11 ends at z=-14. Both capsules must clear the frame before the drop.
  return jay.z < -15 && Math.abs(jay.x - 20) < 6 && katie.z > -13 && katie.z < -8 && Math.abs(katie.x - 20) < 1.7;
}

export function firstUse(flags: Flags, key: string): boolean {
  if (flags[key]) return false;
  flags[key] = true;
  return true;
}
