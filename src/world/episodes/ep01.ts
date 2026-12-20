import { dockCeiling, dockDeck, dockPortal, dockWall } from '../kit/dockTerminal.ts';
import { dockWalk } from '../kit/dockWalk.ts';
import { crewBoard, galleyHatch } from '../kit/galleyHatch.ts';
import { interruptedBreakfast, twoPlaces } from '../kit/commonsMeals.ts';
import { EP01_DEEP_PROPS } from '../kit/ep01Deep.ts';
import { EP01_ROUNDS_PROPS } from '../kit/ep01Rounds.ts';
import { tunnel } from '../kit/ep01TransitRail.ts';

import { GALLERY_LAB_PROPS } from '../kit/galleryLab.ts';
import { GALLERY_LOUNGE_PROPS } from '../kit/galleryLounge.ts';
import { galleryFloor, observationCeiling, observationWall } from '../kit/galleryShell.ts';
import { SECURITY_OFFICE_PROPS } from '../kit/securityOffice.ts';
import { height, tile } from '../kit/structure.ts';
import { WARD_BED_PROPS } from '../kit/wardBeds.ts';
import { WARD_STATION_PROPS } from '../kit/wardStation.ts';
import { labBFloor } from '../setpieces/labBFloor.ts';
import { labBPane } from '../setpieces/labBPane.ts';
import { stationJumps } from '../../app/episodes/ep01/jumps.ts';
import { r06CeilingClaw } from '../setpieces/r06CeilingClaw.ts';

export const pieces = [
  tunnel,
  dockWalk,
  galleyHatch,
  crewBoard,
  interruptedBreakfast,
  twoPlaces,
  ...EP01_DEEP_PROPS,
  ...EP01_ROUNDS_PROPS,
  tile('floor_dock', (p, _rng, m) => dockDeck(p, m)),
  tile('ceiling_dock', (p, _rng, m) => dockCeiling(p, m, height(p))),
  tile('wall_dock', (p, _rng, m) => dockWall(p, m, height(p), false)),
  tile('wall_window_dock', (p, _rng, m) => dockWall(p, m, height(p), true)),
  tile('dock_portal', (p, _rng, m) => dockPortal(m, height(p))),
  tile('floor_gallery', (p, _rng, m) => galleryFloor(p, m)),
  tile('ceiling_gallery', (p, _rng, m) => observationCeiling(p, m, height(p), 'gallery')),
  tile('ceiling_labb', (p, _rng, m) => observationCeiling(p, m, height(p), 'lab')),
  tile('ceiling_ward', (p, _rng, m) => observationCeiling(p, m, height(p), 'ward')),
  tile('wall_gallery', (p, _rng, m) => observationWall(m, height(p), false)),
  tile('wall_labb', (p, _rng, m) => observationWall(m, height(p), true)),
  ...GALLERY_LOUNGE_PROPS,
  ...GALLERY_LAB_PROPS,
  ...SECURITY_OFFICE_PROPS,
  ...WARD_BED_PROPS,
  ...WARD_STATION_PROPS,
];
export const scenes = [labBFloor, labBPane, r06CeilingClaw];
export const sessions = {};
export const sessionModules: readonly import('../../app/episodeSession.ts').SessionModuleEntry[] = [{
  id: 'ep01.commons',
  applies: level => level.source.id === 'slice01',
  jumps: stationJumps,
  load: () => import('../../app/episodes/ep01/commons.ts'),
}, {
  id: 'ep01.intercoms',
  applies: level => level.source.id === 'slice01',
  load: () => import('../../app/episodes/ep01/intercoms.ts'),
}];
