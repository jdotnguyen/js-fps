import { ROAD_PIECES } from '../kit/ep04/road.ts';
import { roadJumps } from '../../game/joshEvening.ts';
import { UPPER_COMMONS_PIECES } from '../kit/upperCommons.ts';
import { UPPER_OPENING_PIECES } from '../kit/upperOpening.ts';
import { UPPER_OFFICE_PIECES } from '../kit/upperOffice.ts';
import { UPPER_COURT_PIECES } from '../kit/upperCourt.ts';
import { UPPER_WORKS_PIECES } from '../kit/upperWorks.ts';
import { UPPER_ANNEX_PIECES } from '../kit/upperAnnex.ts';
import { UPPER_SERVICES_PIECES } from '../kit/upperServices.ts';
import { UPPER_HUNT_PIECES } from '../kit/upperHunt.ts';
import { UPPER_ENDING_PIECES } from '../kit/upperEnding.ts';
import { UPPER_INDUSTRY_PIECES } from '../kit/upperIndustry.ts';
import { UPPER_RESIDENTIAL_PIECES } from '../kit/upperResidential.ts';
import { priyaArmFight } from '../setpieces/priyaArmFight.ts';

export const pieces = [
  ...ROAD_PIECES,
  ...UPPER_OPENING_PIECES, ...UPPER_OFFICE_PIECES,
  ...UPPER_COURT_PIECES, ...UPPER_RESIDENTIAL_PIECES, ...UPPER_COMMONS_PIECES,
  ...UPPER_SERVICES_PIECES, ...UPPER_ANNEX_PIECES,
  ...UPPER_INDUSTRY_PIECES, ...UPPER_HUNT_PIECES, ...UPPER_WORKS_PIECES, ...UPPER_ENDING_PIECES,
];
export const scenes = [priyaArmFight];
export const sessionModules: readonly import('../../app/episodeSession.ts').SessionModuleEntry[] = [{
  id: 'ep04.evening',
  applies: level => level.source.id === 'josh_evening',
  jumps: roadJumps, ignoreJumpOnLoad: true, squad: 'hidden', voicePrefix: 'road_',
  load: () => import('../../app/episodes/ep04/evening.ts'),
}, {
  id: 'ep04.upper',
  applies: level => level.source.id === 'upper_deck',
  load: async start => (await import('../../app/episodes/ep04/session.ts')).create(start),
}];
