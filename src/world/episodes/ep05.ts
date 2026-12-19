import { KESSLER_PROPS } from '../kit/kessler/kit.ts';
import { southLine } from '../setpieces/southLine.ts';

export const pieces = KESSLER_PROPS;
export const scenes = [southLine];
export const sessions = { south: () => import('../../app/southLine.ts') };
export const sessionModules: readonly import('../../app/episodeSession.ts').SessionModuleEntry[] = [];
