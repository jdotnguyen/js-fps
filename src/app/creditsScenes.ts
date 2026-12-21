/**
 * Which scene each episode's credits play (ep02-ending-and-credits D3): an episode's `credits.json` names one in
 * `postCredits`, and the shell builds it from a registry keyed by that name, each entry a lazy import. An id the
 * registry does not know means no scene. This module sits in the entry chunk, so it only imports types.
 */
import type { CreditsRollId } from '../ui/credits.ts';
import type { CreditsScene } from './creditsRun.ts';

/**
 * Every credits scene the shell can build, with the music that carries it (end-credits "No two episodes end on the same
 * credits"): a scene brings its own music treatment, so a scene of its own gives each episode a treatment of its own.
 * `roll` names a picture under the roll in place of the visor; `afterRoll` plays the scene after it, not after the cards.
 */
export const CREDITS_SCENES = {
  kessler_call: { music: 'last shift at Kessler Deep, then silence before the incoming call', roll: 'last_shift', afterRoll: true },
  topside_call: { music: 'the last scene\'s score carried under the cards, then the menu theme around the Topside call' },
  security_room: { music: 'the office radio (tinny TAG FM 1) throughout, around the Security Room' },
  relay_buoy: { music: 'deep water and buoy pings through the roll, then a radio acknowledgement', afterRoll: true },
  surface_packets: { music: 'receiver hiss through the roll, then Nick’s phone after the roll', afterRoll: true },
} as const satisfies Readonly<Record<string, CreditsStaging & { music: string }>>;

export type CreditsSceneId = keyof typeof CREDITS_SCENES;
export interface CreditsStaging { roll?: CreditsRollId; afterRoll?: boolean }
/** How the scene `id` names sits in its credits (nothing special for none, or one the shell does not know). */
export function creditsStaging(id: string | undefined): CreditsStaging {
  if (!id || !isCreditsScene(id)) return {};
  const { music: _music, ...staging } = CREDITS_SCENES[id];
  return staging;
}

/** Is `id` a scene the shell can build? */
export function isCreditsScene(id: string): id is CreditsSceneId {
  return Object.hasOwn(CREDITS_SCENES, id);
}

/** How the shell makes each scene: a lazy import, then the scene for one showing. */
type Evening = import('../game/eveningResult.ts').EveningResult;
export type CreditsSceneMakers = Readonly<Record<CreditsSceneId, (sessionGone: () => Promise<void>, evening?: Evening) => Promise<CreditsScene>>>;

/** The scene `id` names, made by its maker, or null (nothing loaded) for an id the shell does not know. */
export function createCreditsScene(makers: CreditsSceneMakers, id: string, sessionGone: () => Promise<void>, evening?: Evening): Promise<CreditsScene | null> {
  if (!isCreditsScene(id)) {
    console.warn(`[credits] no credits scene "${id}"`);
    return Promise.resolve(null);
  }
  return makers[id](sessionGone, evening);
}
