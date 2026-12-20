import { KESSLER_PROPS } from '../kit/kessler/kit.ts';
import { southLine } from '../setpieces/southLine.ts';

export const pieces = KESSLER_PROPS;
export const scenes = [southLine];
export const sessions = {};
export const sessionModules: readonly import('../../app/episodeSession.ts').SessionModuleEntry[] = [{
  id: 'ep05.southLine',
  applies: level => level.source.id === 'south_line',
  debugEpisode: 'ep05',
  keepSquad: true,
  creatureAnchor: 'sl_breach',
  voicePrefix: 'sl_',
  load: () => import('../../app/episodes/ep05/session.ts'),
}];
