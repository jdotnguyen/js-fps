import type { Loadout } from './loadout.ts';

/**
 * An act's own weapons (first-person-body spec, "An act may name its own loadout"; openspec ep03-left-outside D7). While an
 * act that names a `loadout` is in force the gun runs on that one, and what the player carries is set aside untouched. The
 * save's `loadout` is always the carried one, so the next episode starts with it; what is held in the act goes beside it.
 */

/** The gun in the player's hands: what the viewmodel holds now, and setting it. */
export interface HeldWeapons {
  capture(): Loadout;
  apply(loadout: Loadout): void;
}

/** The part of an act this reads. */
export interface LoadoutAct {
  id: string;
  loadout?: Loadout | undefined;
}

export interface SavedActLoadout {
  act: string;
  loadout: Loadout;
}

const copy = (l: Loadout): Loadout => ({ weapons: [...l.weapons], ammo: Object.fromEntries(Object.entries(l.ammo).map(([w, a]) => [w, { ...a }])) });

export class ActLoadout {
  private readonly held: HeldWeapons;
  private readonly act: () => LoadoutAct | null;
  /** What the player carries, while an act's own weapons are in force. */
  private carried: Loadout | null = null;
  private inForce: string | null = null;

  constructor(held: HeldWeapons, act: () => LoadoutAct | null) {
    this.held = held;
    this.act = act;
  }

  /** Follow the act in force: into its weapons, or back to the carried ones. Called each frame and before a save. */
  sync(): void {
    const act = this.act();
    const want = act?.loadout ? act.id : null;
    if (want === this.inForce) return;
    if (this.inForce === null) this.carried = copy(this.held.capture());
    this.inForce = want;
    if (act?.loadout) this.held.apply(copy(act.loadout));
    else if (this.carried) {
      this.held.apply(this.carried);
      this.carried = null;
    }
  }

  /** An act's own weapons are in force. */
  get active(): boolean {
    return this.inForce !== null;
  }

  /** The carried weapons, whichever are in hand. */
  capture(): Loadout {
    this.sync();
    return this.carried ? copy(this.carried) : this.held.capture();
  }

  /** The act's weapons as they are now, or null outside such an act. */
  captureAct(): SavedActLoadout | null {
    this.sync();
    if (this.inForce === null) return null;
    const now = copy(this.held.capture());
    const own = this.act()?.loadout?.weapons ?? now.weapons;
    const weapons = now.weapons.filter((w) => own.includes(w));
    return { act: this.inForce, loadout: { weapons, ammo: Object.fromEntries(weapons.flatMap((w) => (now.ammo[w] ? [[w, now.ammo[w]]] : []))) } };
  }

  /** Carry these from now on (a load, a new episode): any act's weapons are dropped, to be taken up again by `sync`. */
  apply(loadout: Loadout): void {
    this.carried = null;
    this.inForce = null;
    this.held.apply(loadout);
  }

  /** After a restore has put the flags back: the act's weapons as they were at the save. */
  restoreAct(saved: SavedActLoadout | null): void {
    this.sync();
    if (saved && saved.act === this.inForce) this.held.apply(copy(saved.loadout));
  }
}
