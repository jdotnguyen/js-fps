import type { PieceDef } from '../../types.ts';
import { coldFeed } from './coldFeed.ts';
import { keeper } from './keeper.ts';
import { structure } from './structure.ts';
import { observation } from './observation.ts';
import { shell } from './shell.ts';
import { pressure } from './pressure.ts';
import { plant } from './lock.ts';
import { instruments } from './instruments.ts';

export const pieces: PieceDef[] = [
  ...structure, ...observation, ...keeper, coldFeed, ...shell, ...pressure, ...plant, ...instruments,
];
