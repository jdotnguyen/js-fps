import type { PieceDef } from '../../types.ts';

import { comms } from './comms.ts';
import { castings } from './castings.ts';
import { facings } from './facings.ts';
import { fittingsPieces } from './fittings.ts';
import { coldStores } from './keeper.ts';
import { maintenance } from './maintenance.ts';
import { perimeter } from './perimeter.ts';
import { stores } from './stores.ts';
import { tunnel } from './tunnel.ts';

export const pieces: PieceDef[] = [...castings, facings, ...coldStores, ...fittingsPieces, ...comms, perimeter, stores, ...tunnel, ...maintenance];
