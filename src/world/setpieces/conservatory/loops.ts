import type { StealthStep } from './steps.ts';

/**
 * The blind Stalker's loops (ep03-conservatory-blackout D5): one closed walk of the forest floor per step, through the
 * room's authored anchors, with places where it stops to listen. Each crosses the lit centre path and keeps at least
 * `LOOP_GAP` from the machine its step needs, so the way to the next task is always open (both tested on the level data).
 */

/** The least distance (m) between any point of a step's loop and that step's machine. */
export const LOOP_GAP = 10;

export interface LoopStop {
  /** Room anchor. */
  readonly anchor: string;
  /** Seconds it stands here listening; 0: it walks through. */
  readonly listen: number;
}

const LIGHTS: readonly LoopStop[] = [
  { anchor: 'stalker_lights_1', listen: 4 },
  { anchor: 'stalker_lights_2', listen: 0 },
  { anchor: 'stalker_lights_3', listen: 4.5 },
  { anchor: 'stalker_lights_4', listen: 0 },
  { anchor: 'stalker_lights_5', listen: 3.5 },
  { anchor: 'stalker_lights_6', listen: 0 },
  { anchor: 'stalker_lights_7', listen: 0 },
];

const TANK: readonly LoopStop[] = [
  { anchor: 'stalker_tank_1', listen: 4 },
  { anchor: 'stalker_tank_2', listen: 0 },
  { anchor: 'stalker_tank_3', listen: 3.5 },
  { anchor: 'stalker_tank_4', listen: 0 },
  { anchor: 'stalker_tank_5', listen: 4.5 },
  { anchor: 'stalker_tank_6', listen: 0 },
];

/** In the `breaker` step it is at the tank (D6); the tank's loop is where it goes if anything ever leaves it free. */
export const STALKER_LOOPS: Readonly<Record<StealthStep, readonly LoopStop[]>> = { lights: LIGHTS, tank: TANK, breaker: TANK };
