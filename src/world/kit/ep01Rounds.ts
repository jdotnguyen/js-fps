import type { PieceDef } from './types.ts';
import { washHood } from './ep01RoundsParts.ts';
import { HYDRO_FITTINGS } from './ep01RoundsHydro.ts';
import { DIVE_FITTINGS } from './ep01RoundsDive.ts';
import { TAG_FITTINGS } from './ep01RoundsTag.ts';

export const EP01_ROUNDS_PROPS: PieceDef[] = [
  washHood,
  ...HYDRO_FITTINGS,
  ...DIVE_FITTINGS,
  ...TAG_FITTINGS,
];
