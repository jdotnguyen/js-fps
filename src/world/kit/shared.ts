import { STATION_PROPS } from './ep01Transit.ts';
import { TAG_FITTINGS } from './ep01RoundsTag.ts';
import { STAFF_PIECES } from './staffStair.ts';
import { UPPER_OFFICE_PIECES } from './upperOffice.ts';
import { UPPER_COURT_PIECES } from './upperCourt.ts';
import { UPPER_OPENING_PIECES } from './upperOpening.ts';
import { UPPER_RESIDENTIAL_PIECES } from './upperResidential.ts';
import { UPPER_LAUNDRY_PIECES } from './upperLaundry.ts';
import { UPPER_SERVICES_PIECES } from './upperServices.ts';
import { UPPER_OPERATIONS_PIECES } from './upperOperations.ts';
import { UPPER_HUNT_PIECES } from './upperHunt.ts';
import { UPPER_ENDING_PIECES } from './upperEnding.ts';
import { commonsFloor } from './commonsHall.ts';
import { galleyHatch } from './galleyHatch.ts';
import { interruptedBreakfast, twoPlaces } from './commonsMeals.ts';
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

/** The common staff route. Leave the rest of the Upper Deck in its own world entry. */
export const STAFF_ROUTE = new Set([
  ...UPPER_OFFICE_PIECES, ...UPPER_COURT_PIECES, ...UPPER_OPERATIONS_PIECES, ...UPPER_ENDING_PIECES,
  ...UPPER_OPENING_PIECES.filter(p => ['ud_assembly', 'ud_muster_bank', 'ud_muster_seat', 'ud_rifle_locker', 'ud_vault'].includes(p.id)),
  ...UPPER_RESIDENTIAL_PIECES.filter(p => ['ud_laundry_keyway', 'ud_cabin_plate', 'ud_locker_bank', 'ud_bench', 'ud_laundry_hamper', 'ud_intercom'].includes(p.id)),
  ...UPPER_LAUNDRY_PIECES.filter(p => p.id === 'laundry_cage_lamp'),
  ...UPPER_SERVICES_PIECES.filter(p => p.id === 'ud_services_notice'),
  ...UPPER_HUNT_PIECES.filter(p => p.id === 'ud_lift_reader'),
]);

/** Pieces available in every episode and in the shared test levels. */
export const SHARED_PIECES: readonly PieceDef[] = [
  ...TAG_FITTINGS, ...STAFF_PIECES, ...STAFF_ROUTE,
  ...STATION_PROPS, accessHatch, sharedPendant, sealedCommonsDoor, waitingChair, waterDispenser, ...houseplants,
  galleyHatch, interruptedBreakfast, twoPlaces,
  receptionDesk, ...deskEquipment, ...lampPieces, ...officeSupplies, bookshelf, filingCabinet,
  noticeBoard, tagPoster, stationDirectory, venetianBlindProp, privacyWindowProp, liftEntranceProp,
  tile('floor_cafe', (_p, _rng, m) => commonsFloor(m, true)),
  ...STRUCTURE_PIECES, ...TUNNEL_PIECES, ...PROP_PIECES, ...SLICE_STRUCTURE, ...SLICE_PROPS, COMMONS_WINDOW,
  ...DIVE_BAY_PROPS, ...LAB_WING_PROPS, ...DOCUMENT_PIECES, ...FIRE_PIECES,
  ...TRANSIT_STRUCTURE, ...TRANSIT_PROPS, ...SIGNAGE_PROPS, ...IMPORTED_PROP_PIECES,
];
