import { SLICE_STRUCTURE } from '../../slice.ts';
import type { PieceDef } from '../../types.ts';
import { berth } from './berth.ts';
import { counters } from './counters.ts';
import { office } from './office.ts';
import { overhead } from './overhead.ts';
import { shell } from './shell.ts';
import { sub } from './submersible.ts';
import { station } from './screens.ts';
import { screening } from './screening.ts';
import { satinDeck } from './patina.ts';

// Refinish the existing tile in place. Its metal footfalls, friction and nav
// must survive even though the painted surface takes a satin topcoat.
const tile = SLICE_STRUCTURE.find(p => p.id === 'floor_tiles')!;
const deck: PieceDef = {
  ...tile, id: 'arrival_deck',
  generate(p, rng, m) {
    return tile.generate(p, rng, { ...m, concretePainted: satinDeck(m.concretePainted) });
  },
};

export const pieces = [deck, sub, station, ...screening, ...shell, ...berth, ...counters, ...office, ...overhead];
