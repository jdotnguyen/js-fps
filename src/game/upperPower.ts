import type { Flags } from './upperDeck.ts';

export interface PowerState {
  reserve: boolean;
  lights: boolean;
  sump: boolean;
  override: boolean;
  lift: boolean;
  capacity: number;
  demand: number;
  ready: boolean;
  committed: boolean;
}

declare module '../core/events.ts' {
  interface EventMap {
    'upper:power': PowerState;
  }
}

export type Circuit = 'ud_reserve' | 'ud_sump' | 'ud_transfer' | 'ud_lights';

/** Derive the whole board from the saved positions. Older swipes predate the switches. */
export function powerState(f: Flags): PowerState {
  const committed = !!(f.ud_swiped || f.ud_lift_power);
  const reserve = committed || !!f.ud_reserve;
  const lift = committed || !!f.ud_transfer;
  const lights = f.ud_lights !== false;
  const sump = !!f.ud_sump;
  const override = !!f.ud_override;
  const capacity = reserve ? 3 + Number(override) : 0;
  const demand = Number(lights) + Number(sump) + 2 * Number(lift);
  const ready = !!f.ud_card && !!f.ud_motor && lift && demand <= capacity;
  return { reserve, lights, sump, override, lift, capacity, demand, ready, committed };
}

export function switchCircuit(f: Flags, circuit: Circuit): boolean {
  if (!f.ud_lock || powerState(f).committed) return false;
  f[circuit] = circuit === 'ud_lights' ? f.ud_lights === false : !f[circuit];
  f.ud_last_north = circuit === 'ud_reserve' || circuit === 'ud_sump';
  return true;
}

export function commitTransfer(f: Flags): boolean {
  const state = powerState(f);
  if (!f.ud_lock || state.committed || !state.ready) return false;
  f.ud_swiped = true;
  return true;
}
