import type { PieceDef } from './types.ts';
import { hallFittings } from './ep01DeepHall.ts';
import { clinicalFittings } from './ep01DeepClinical.ts';
import { pumpFittings } from './ep01DeepPumps.ts';
import { powerFittings } from './ep01DeepPower.ts';

export const EP01_DEEP_PROPS: PieceDef[] = [...hallFittings, ...clinicalFittings, ...pumpFittings, ...powerFittings];
