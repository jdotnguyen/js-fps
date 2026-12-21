import type { SessionJumpTable } from '../app/episodeSession.ts';
import { trialTarget } from './roadTrial.ts';
import type { Flags } from '../script/types.ts';

export const stages = [
  'start',
  'bell',
  'dinner',
  'home',
  'darts',
  'pack',
  'favour',
  'photo',
  'ready',
  'stairs',
  'street',
  'return',
] as const;
export type RoadStage = (typeof stages)[number];
export const packing = ['folder', 'pass', 'jumper', 'buds', 'phone', 'case'] as const;
export const atLeast = (stage: RoadStage, start: RoadStage) => stages.indexOf(stage) >= stages.indexOf(start);

export function seed(stage: RoadStage): Flags {
  const flags: Flags = { road_stage: stage };
  if (atLeast(stage, 'bell')) {
    flags.road_filed = flags.road_trial_done = flags.road_stable = true;
    trialTarget.forEach((v, i) => {
      flags['road_dial_' + i] = v;
    });
  }
  if (atLeast(stage, 'home')) flags.road_plates = flags.road_drink = flags.road_food = true;
  if (atLeast(stage, 'photo')) {
    for (const item of packing) flags['road_' + item] = item === 'jumper' ? 'grey' : true;
    flags.road_asked = true;
  }
  if (atLeast(stage, 'street')) flags.road_worn = true;
  if (stage === 'return') flags.road_car = 12;
  return flags;
}

export const checkpoints = ['start', 'dinner', 'home', 'darts', 'pack', 'photo', 'street', 'return'] as const;
export const roadJumps: SessionJumpTable = {
  clearFlags: [],
  takeItems: [],
  jumps: Object.fromEntries(
    checkpoints.map((k) => [
      'road_' + k,
      {
        anchor: null,
        checkpoint: 'cp_road_' + k,
        flags: seed(k),
      },
    ])
  ),
};

export function stageOf(f: Flags): RoadStage {
  return stages.find((k) => k === f.road_stage) ?? 'start';
}

export function remaining(f: Flags) {
  return packing.filter((k) => !f['road_' + k]);
}

export function packingStage(f: Flags): RoadStage {
  if (remaining(f).length) return 'pack';
  return f.road_asked ? 'photo' : 'favour';
}

/** Return false on repeated interactions. A jumper exchange still fills one slot. */
export function commit(f: Flags, key: string, value: string | boolean = true) {
  if (f['road_' + key] === value) return false;
  f['road_' + key] = value;
  return true;
}

/** Nick only supplies missing settings, never a second drink or the unopened bottle. */
export function finishDinner(f: Flags) {
  f.road_drink ||= 'Water';
  f.road_plates = f.road_food = true;
}

export function validPortrait(ready: boolean, distance: number, yaw: number) {
  return ready && distance >= 0 && distance < 0.89 && Math.abs(yaw) < 0.88;
}
