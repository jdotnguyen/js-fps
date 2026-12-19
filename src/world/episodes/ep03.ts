import { CONSERVATORY_PROPS } from '../kit/conservatory.ts';
import { FOLIAGE_SCATTER_PIECES } from '../kit/foliageScatter.ts';
import { SIGNALS_WING_PIECES } from '../kit/signalsWing.ts';
import { SKYBRIDGE_PROPS } from '../kit/skybridge.ts';
import { STAIRWELL_PROPS } from '../kit/stairwell.ts';
import { pressureLock } from '../kit/pressureLock.ts';
import { sanctuaryBenchPiece } from '../kit/conservatoryDressing.ts';
import { conservatoryEncounter } from '../setpieces/conservatoryEncounter.ts';
import { relayClimax } from '../setpieces/relayClimax.ts';
import { signalsWing } from '../setpieces/signalsWing.ts';
import { stairwellChase } from '../setpieces/stairwellChase.ts';

export const pieces = [
  ...STAIRWELL_PROPS, pressureLock, sanctuaryBenchPiece, ...CONSERVATORY_PROPS,
  ...SIGNALS_WING_PIECES, ...FOLIAGE_SCATTER_PIECES, ...SKYBRIDGE_PROPS,
];
export const scenes = [stairwellChase, conservatoryEncounter, signalsWing, relayClimax];
export const sessions = {};
export const sessionModules: readonly import('../../app/episodeSession.ts').SessionModuleEntry[] = [];
