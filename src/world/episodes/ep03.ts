import { CONSERVATORY_PROPS } from '../kit/conservatory.ts';
import { FOLIAGE_SCATTER_PIECES } from '../kit/foliageScatter.ts';
import { SIGNALS_WING_PIECES } from '../kit/signalsWing.ts';
import { registerSignIn } from '../kit/stationery.ts';
import documents from '../../data/episodes/ep03/documents.json' with { type: 'json' };
import { SKYBRIDGE_PROPS } from '../kit/skybridge.ts';
import { STAIRWELL_PROPS } from '../kit/stairwell.ts';
import { pressureLock } from '../kit/pressureLock.ts';
import { sanctuaryBenchPiece } from '../kit/conservatoryDressing.ts';
import { conservatoryEncounter } from '../setpieces/conservatoryEncounter.ts';
import { relayClimax } from '../setpieces/relayClimax.ts';
import { signalsWing } from '../setpieces/signalsWing.ts';
import { stairwellChase } from '../setpieces/stairwellChase.ts';

registerSignIn('ep03_waiting_signin', documents.ep03_waiting_signin.lines);

export const pieces = [
  ...STAIRWELL_PROPS, pressureLock, sanctuaryBenchPiece, ...CONSERVATORY_PROPS,
  ...SIGNALS_WING_PIECES, ...FOLIAGE_SCATTER_PIECES, ...SKYBRIDGE_PROPS,
];
export const scenes = [stairwellChase, conservatoryEncounter, signalsWing, relayClimax];
export const sessions = {};
export const sessionModules: readonly import('../../app/episodeSession.ts').SessionModuleEntry[] = [{
  id: 'ep03.signalsVoices',
  applies: level => level.source.rooms.some(room => room.id === 'E02_signals_exchange'),
  load: () => import('../../app/episodes/ep03/signalsVoices.ts'),
}, {
  id: 'ep03.relayFlood',
  applies: level => level.source.rooms.some(room => room.id === 'H02_hale_booth'),
  load: () => import('../../app/episodes/ep03/relayFlood.ts'),
}, {
  id: 'ep03.relayWriting',
  applies: level => level.source.rooms.some(room => room.id === 'H01_relay_gallery'),
  load: () => import('../../app/episodes/ep03/relayWriting.ts'),
}];
