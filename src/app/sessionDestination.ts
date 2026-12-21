import { episodeOfLevel, type EpisodeManifest } from '../data/types/episode.ts';
import { DEFAULT_EPISODE } from '../game/game.ts';
import { DEFAULT_LEVEL } from './launch.ts';
import type { SessionIntent } from './session.ts';

/** Only a fresh start or campaign Continue takes the manifest default. A save owns its exact visit. */
export function sessionDestination(intent: SessionIntent, episodes: readonly EpisodeManifest[]) {
  let levelParam: string | null;
  let sessionEpisode: string;
  switch (intent.kind) {
    case 'newGame':
      sessionEpisode = intent.episode ?? DEFAULT_EPISODE;
      levelParam = intent.levelParam ?? episodes.find(e => e.id === sessionEpisode)?.level ?? null;
      break;
    case 'nextEpisode': {
      const next = episodes.find(e => e.id === intent.save.next);
      if (!next?.level) throw new Error(`Cannot continue into episode '${intent.save.next}'`);
      sessionEpisode = next.id;
      levelParam = next.level;
      break;
    }
    case 'load':
    case 'transition':
      sessionEpisode = intent.save.episode;
      levelParam = intent.kind === 'load' ? intent.save.level : intent.levelId;
      break;
    case 'autoLoad':
      levelParam = intent.plan.levelParam;
      // Scoped playtest URLs contain the manifest default even when a later visit owns the jump.
      if (intent.plan.jump?.startsWith('ud_') && (!levelParam || levelParam === 'josh_evening')) levelParam = 'upper_deck';
      if (intent.plan.jump?.startsWith('road_') && !levelParam) levelParam = 'josh_evening';
      sessionEpisode = episodeOfLevel(episodes, levelParam ?? DEFAULT_LEVEL)?.id ?? DEFAULT_EPISODE;
      break;
  }
  const levelId = levelParam === 'demo' || levelParam === 'lab' || levelParam === 'corner' ? null : (levelParam ?? DEFAULT_LEVEL);
  return { levelParam, levelId, sessionEpisode };
}
