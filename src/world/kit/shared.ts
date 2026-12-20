import { STATION_PROPS } from './ep01Transit.ts';
import { commonsFloor } from './commonsHall.ts';
import { tile } from './structure.ts';
import { sealedCommonsDoor, sharedPendant } from './upperCommons.ts';
import { accessHatch } from './upperOpening.ts';
import { COMMONS_WINDOW } from './commonsWindow.ts';
import { PROP_PIECES } from './props.ts';
import { waitingChair } from './seating.ts';
import { waterDispenser } from './waterDispenser.ts';
import { houseplants } from './houseplants.ts';
import { officeSupplies } from './officeSupplies.ts';
import { receptionDesk } from './serviceDesk.ts';
import { deskEquipment } from './deskEquipment.ts';
import { bookshelf } from './bookshelf.ts';
import { noticeBoard } from './noticeBoard.ts';
import { venetianBlindProp } from './venetianBlind.ts';
import { privacyWindowProp } from './privacyWindow.ts';
import { lampPieces } from './lamps.ts';
import { liftEntranceProp } from './liftEntrance.ts';
import { stationDirectory, tagPoster } from './stationSigns.ts';
import { filingCabinet } from './filingCabinet.ts';
import { STRUCTURE_PIECES } from './structure.ts';
import { TUNNEL_PIECES } from './tunnel.ts';
import { DOCUMENT_PIECES } from './documents.ts';
import { FIRE_PIECES } from './fire.ts';
import { SLICE_PROPS, SLICE_STRUCTURE } from './slice.ts';
import { DIVE_BAY_PROPS } from './diveBay.ts';
import { IMPORTED_PROP_PIECES } from './importedProps.ts';
import { LAB_WING_PROPS } from './labWing.ts';
import { TRANSIT_PROPS, TRANSIT_STRUCTURE } from './transit.ts';
import { SIGNAGE_PROPS } from './signage.ts';
import type { PieceDef } from './types.ts';

/** Pieces available in every episode and in the shared test levels. */
export const SHARED_PIECES: readonly PieceDef[] = [
  ...STATION_PROPS, accessHatch, sharedPendant, sealedCommonsDoor, waitingChair, waterDispenser, ...houseplants,
  receptionDesk, ...deskEquipment, ...lampPieces, ...officeSupplies, bookshelf, filingCabinet,
  noticeBoard, tagPoster, stationDirectory, venetianBlindProp, privacyWindowProp, liftEntranceProp,
  tile('floor_cafe', (_p, _rng, m) => commonsFloor(m, true)),
  ...STRUCTURE_PIECES, ...TUNNEL_PIECES, ...PROP_PIECES, ...SLICE_STRUCTURE, ...SLICE_PROPS, COMMONS_WINDOW,
  ...DIVE_BAY_PROPS, ...LAB_WING_PROPS, ...DOCUMENT_PIECES, ...FIRE_PIECES,
  ...TRANSIT_STRUCTURE, ...TRANSIT_PROPS, ...SIGNAGE_PROPS, ...IMPORTED_PROP_PIECES,
];
