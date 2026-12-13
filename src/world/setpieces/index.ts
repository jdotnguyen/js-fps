import { scenes } from '#episode-world';
import type { SetPiece } from './types.ts';

export type { SetPiece, SetPieceActors, SetPieceBodyModels, SetPieceEnemies, SetPieceInstance, SetPieceLevel, SetPiecePhysics, SetPiecePusher } from './types.ts';

/** The selected episodes' set pieces, in attachment order (content-layout D7). */
export const SET_PIECES: readonly SetPiece[] = scenes;
