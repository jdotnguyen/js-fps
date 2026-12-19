import { powerState } from './upperPower.ts';

/** Only explicit debug routes may bypass the stairs. */
export const visits = {
  ud_start: 'UR15a',
  ud_security: 'U04',
  ud_plant: 'U13',
  ud_ring: 'U14',
  ud_annex: 'U21',
  ud_lock: 'U15',
  ud_rail: 'U17',
  ud_lift: 'U18',
  ud_armfight: 'U13',
  ud_bunks: 'U06',
  ud_window: 'U10',
  ud_laundry: 'U12',
  ud_operations: 'U16',
  ud_quarters: 'U04',
  ud_services: 'U24',
  ud_quarters_return: 'U10',
  ud_release: 'U06',
} as const;
export type Visit = keyof typeof visits;
export type Flags = Record<string, string | number | boolean>;

export function objectivePosition(id: string, flags: Flags, manualPulse = false) {
  // Lead to the inside of the offices. A point on the panel itself can snap to the floor below.
  if (id === 'obj_ud_power') {
    const state = powerState(flags);
    if (!state.ready) {
      // Under overload either office can fix it. Offer the switch beside the player first.
      const north = !state.reserve || (state.lift && flags.ud_last_north);
      return { x: north ? 61.7 : 74.1, y: 7.252, z: north ? -12.2 : 4.2 };
    }
  }
  // Stop on the walkable side of Cole's locker. Never advertise it on the compass or map.
  if (id === 'obj_ud_key' && manualPulse && !flags.ud_key) return { x: 31.9, y: 4, z: -3.45 };
  if (id !== 'obj_ud_card' || !flags.ud_defeated || flags.ud_card) return null;
  const { ud_drop_x: x, ud_drop_z: z } = flags;
  return typeof x === 'number' && typeof z === 'number' ? { x, y: 4, z } : null;
}

export function upperVisit(level: string, debug: boolean, jump: string | null): Visit | null {
  if (level !== 'upper_deck') return null;
  return debug && jump && Object.hasOwn(visits, jump) ? (jump as Visit) : 'ud_start';
}

export function storyVisit(v: Visit): boolean {
  return !['ud_window', 'ud_bunks', 'ud_operations', 'ud_armfight'].includes(v);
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
  if (v.startsWith('ud_quarters') || v === 'ud_release' || v === 'ud_services') return;
  f.ud_window = f.ud_key = f.ud_open = f.ud_split = true;
  if (v === 'ud_laundry') return;
  f.ud_card = f.ud_defeated = f.ud_guided = true;
  if (v === 'ud_plant') return;
  f.ud_driven = true;
  if (v === 'ud_ring') return;
  f.ud_patch = f.ud_breaker = f.ud_annex = true;
  if (v === 'ud_annex') return;
  f.ud_motor = f.ud_lock = true;
  // Present the recovery case in the gallery jump. A dry crossing never draws this load.
  if (v === 'ud_lock') {
    f.ud_sump = true;
    return;
  }
  f.ud_lift_power = f.ud_rail = true;
  if (v === 'ud_lift') f.ud_crossed = f.ud_landing = true;
}

export type Stage = 'stairs' | 'key' | 'return' | 'cross' | 'apart';

export function stageOf(flags: Flags): Stage {
  if (flags.ud_split) return 'apart';
  if (flags.ud_open) return 'cross';
  if (!flags.ud_key) return 'key';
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

export function readyToSeparate(jay: { x: number; z: number }, katie: { x: number; z: number }): boolean {
  // U11 ends at z=-14. Both capsules must clear the frame before the drop.
  // Katie may still be in the court when Jay sprints ahead. Never wait for a particular mark.
  return jay.z < -15 && katie.z > -13;
}

export function firstUse(flags: Flags, key: string): boolean {
  if (flags[key]) return false;
  flags[key] = true;
  return true;
}
