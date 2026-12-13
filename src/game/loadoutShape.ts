import { arr, numRange, obj, oneOf, record } from '../core/validate.ts';
import { AMMO_WEAPONS } from './loadout.ts';

/** Weapons held and the rounds in each magazine and in reserve, as data and saves write them. */
export const loadoutShape = {
  weapons: arr(oneOf(AMMO_WEAPONS)),
  ammo: record(obj({ mag: numRange(0, 999), reserve: numRange(0, 9999) })),
};
