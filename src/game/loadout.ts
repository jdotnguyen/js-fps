/**
 * What the player carries from one save, or one episode, to the next (episode-progression spec; add-episode-select D5):
 * the weapons held and the ammo in each magazine and in reserve. Health and key items have their own save fields.
 */
import type { AmmoWeapon } from './pickups.ts';

export const AMMO_WEAPONS: readonly AmmoWeapon[] = ['pistol', 'shotgun', 'rifle'];

export interface AmmoCount {
  /** Rounds in the magazine. */
  mag: number;
  reserve: number;
}

export interface Loadout {
  /** Weapons held; the pistol is always among them. */
  weapons: AmmoWeapon[];
  ammo: Partial<Record<AmmoWeapon, AmmoCount>>;
}

/** A full magazine and the reserve a new game starts with (the viewmodel's SPECS; a test keeps them in step). */
export const STOCK_AMMO: Readonly<Record<AmmoWeapon, AmmoCount>> = {
  pistol: { mag: 12, reserve: 36 },
  shotgun: { mag: 6, reserve: 18 },
  rifle: { mag: 30, reserve: 60 },
};

/** The weapons a save's flags say are held (`weapon:<w>`), with the pistol, which is always carried. */
export function weaponsFromFlags(flags: Readonly<Record<string, unknown>>): AmmoWeapon[] {
  return AMMO_WEAPONS.filter((w) => w === 'pistol' || flags[`weapon:${w}`] === true);
}

/** What a new game of an episode starts with: its manifest's `startLoadout` (episode-select spec). */
export interface EpisodeStart {
  loadout: Loadout;
  health: number;
  items: string[];
}

export function episodeStart(s: { weapons: AmmoWeapon[]; ammo: Partial<Record<AmmoWeapon, AmmoCount>>; health: number; items: string[] }): EpisodeStart {
  return { loadout: { weapons: [...s.weapons], ammo: { ...s.ammo } }, health: s.health, items: [...s.items] };
}

/** Those weapons, each with a full magazine and the new-game reserve. */
export function stockLoadout(weapons: readonly AmmoWeapon[]): Loadout {
  return { weapons: [...weapons], ammo: Object.fromEntries(weapons.map((w) => [w, { ...STOCK_AMMO[w] }])) };
}
