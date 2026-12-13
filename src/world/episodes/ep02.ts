import { CHEM_SYNTH_PIECES } from '../kit/chemSynth.ts';
import { CORRIDOR_PIECES } from '../kit/corridor.ts';
import { DECON_SPRAY_PIECES } from '../kit/deconSpray.ts';
import { pieces as berthPieces } from '../kit/ep02/arrival-art/campaign.ts';
import { pieces as stationPieces } from '../kit/ep02/arrivals-art/campaign.ts';
import { pieces as containmentPieces } from '../kit/ep02/containment-art/campaign.ts';
import { pieces as deconPieces } from '../kit/ep02/decon/campaign.ts';
import { FIELD_ART_PIECES } from '../kit/ep02/fieldArt.ts';
import { pieces as freightPieces } from '../kit/ep02/freight/campaign.ts';
import { pieces as officePieces } from '../kit/ep02/office/campaign.ts';
import { pieces as railPieces } from '../kit/ep02/rail-art/campaign.ts';
import { pieces as servicePieces } from '../kit/ep02/service/campaign.ts';
import { pieces as spinePieces } from '../kit/ep02/spine/campaign.ts';
import { synthesisPieces } from '../kit/ep02/synthesis/furniture.ts';
import { FREIGHT_PROPS } from '../kit/freight.ts';
import { SPECIMEN_SCREEN_PIECES } from '../kit/specimenScreen.ts';
import { TAG_CASE_PIECES } from '../kit/tagCase.ts';
import { freightStorage } from '../setpieces/freightStorage.ts';
import { spineDebris } from '../setpieces/spineDebris.ts';
import { synthesisHide } from '../setpieces/synthesisHide.ts';

export const pieces = [
  ...CHEM_SYNTH_PIECES, ...TAG_CASE_PIECES, ...DECON_SPRAY_PIECES,
  ...SPECIMEN_SCREEN_PIECES, ...FREIGHT_PROPS, ...CORRIDOR_PIECES,
  ...berthPieces, ...deconPieces, ...spinePieces, ...synthesisPieces, ...officePieces,
  ...freightPieces, ...servicePieces, ...containmentPieces, ...railPieces, ...stationPieces,
  ...FIELD_ART_PIECES,
];
export const scenes = [freightStorage, synthesisHide, spineDebris];
export const sessions = {};
