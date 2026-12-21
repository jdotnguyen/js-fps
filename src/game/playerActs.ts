/**
 * Who the player is, act by act (first-person-body spec, "A level's acts name the player"; openspec ep02-josh-arrival
 * D1). A level may list acts: the first is in force by default, each later one while its story flag is set (the last
 * set one wins). An act names the player's body (a named cast look, over the episode's) and whether the player is armed.
 * The act is read from the flags, so a sequence switches it with `setFlag`, and saves, restarts and jumps bring it back.
 * An act may also name a `loadout`: its own weapons and rounds, with what the player carries set aside (`actLoadout.ts`).
 */

import type { Loadout } from './loadout.ts';

export interface PlayerAct {
  id: string;
  /** The story flag that puts this act in force. The first act has none. */
  flag?: string | undefined;
  /** A named cast look for the player's body (`CAST`); none keeps the episode's. */
  body?: string | undefined;
  /** False: no gun for the whole act (design D4). Default true. */
  armed?: boolean | undefined;
  /** False: no flashlight for the whole act, off and unswitchable (ep02-audit-fixes D6). Default true. */
  flashlight?: boolean | undefined;
  /** Suppress first-person arms even when the weapon is holstered. */
  hideArms?: boolean | undefined;
  /** The act's own weapons and rounds, in place of what the player carries (openspec ep03-left-outside D7). */
  loadout?: Loadout | undefined;
}

export function armsHidden(act: PlayerAct | null, viewmodelArms: boolean): boolean {
  return act?.hideArms === true || viewmodelArms;
}

/** When an act puts the player in Okafor's body, there must be no second medic on the squad. */
export function benchPlayerDouble(acts: readonly PlayerAct[] | undefined, squad: { bench(id: 'medic'): void }): void {
  if (acts?.some((a) => a.body === 'okafor')) squad.bench('medic');
}

/** The act in force: the last act whose flag is set, else the first. Null for a level with no acts. */
export function currentAct(acts: readonly PlayerAct[] | undefined, flags: Readonly<Record<string, unknown>>): PlayerAct | null {
  if (!acts || acts.length === 0) return null;
  for (let i = acts.length - 1; i > 0; i--) {
    const f = acts[i]!.flag;
    if (f !== undefined && Boolean(flags[f])) return acts[i]!;
  }
  return acts[0]!;
}

/**
 * What is wrong with a level's acts, as [path, message], or null. Ids and flags unique, only the first act without a
 * flag, every body a known look.
 */
export function actsProblem(acts: readonly PlayerAct[], knownLook: (id: string) => boolean): [string, string] | null {
  const ids = new Set<string>();
  const flags = new Set<string>();
  for (let i = 0; i < acts.length; i++) {
    const a = acts[i]!;
    if (ids.has(a.id)) return [`acts[${i}] > id`, `two acts are called "${a.id}"`];
    ids.add(a.id);
    if (i === 0 && a.flag !== undefined) return [`acts[0] > flag`, 'the first act is the default and takes no flag'];
    if (i > 0 && a.flag === undefined) return [`acts[${i}] > flag`, 'every act after the first needs the flag that puts it in force'];
    if (a.flag !== undefined) {
      if (flags.has(a.flag)) return [`acts[${i}] > flag`, `two acts use the flag "${a.flag}"`];
      flags.add(a.flag);
    }
    if (a.body !== undefined && !knownLook(a.body)) return [`acts[${i}] > body`, `no named look "${a.body}" (src/actors/castLooks.ts)`];
  }
  return null;
}

/** Whether the act in force lets the player have a flashlight (none for a level with no acts says yes). */
export function actFlashlight(acts: readonly PlayerAct[] | undefined, flags: Readonly<Record<string, unknown>>): boolean {
  return currentAct(acts, flags)?.flashlight !== false;
}

/** The look ids every act can put under the camera, with the episode's own (for pinning their models before play). */
export function actBodies(acts: readonly PlayerAct[] | undefined, episodeBody: string | undefined): string[] {
  const out = new Set<string>();
  if (!acts || acts.length === 0 || acts.some((a) => a.body === undefined)) {
    if (episodeBody) out.add(episodeBody);
  }
  for (const a of acts ?? []) if (a.body) out.add(a.body);
  return [...out];
}
