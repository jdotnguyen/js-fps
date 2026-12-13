import { dockCeiling, dockDeck, dockPortal, dockWall } from '../kit/dockTerminal.ts';
import { dockWalk } from '../kit/dockWalk.ts';
import { crewBoard, galleyHatch, readingLamp } from '../kit/galleyHatch.ts';
import { EP01_DEEP_PROPS } from '../kit/ep01Deep.ts';
import { EP01_ROUNDS_PROPS } from '../kit/ep01Rounds.ts';
import { EP01_TRANSIT_PROPS } from '../kit/ep01Transit.ts';
import { commonsFloor } from '../kit/commonsHall.ts';
import { GALLERY_LAB_PROPS } from '../kit/galleryLab.ts';
import { GALLERY_LOUNGE_PROPS } from '../kit/galleryLounge.ts';
import { galleryFloor, observationCeiling, observationWall } from '../kit/galleryShell.ts';
import { SECURITY_OFFICE_PROPS } from '../kit/securityOffice.ts';
import { height, tile } from '../kit/structure.ts';
import { WARD_BED_PROPS } from '../kit/wardBeds.ts';
import { WARD_STATION_PROPS } from '../kit/wardStation.ts';
import { labBFloor } from '../setpieces/labBFloor.ts';
import { r06CeilingClaw } from '../setpieces/r06CeilingClaw.ts';

export const pieces = [
  dockWalk,
  tile('floor_cafe', (_p, _rng, m) => commonsFloor(m, true)),
  galleyHatch,
  readingLamp,
  crewBoard,
  ...EP01_DEEP_PROPS,
  ...EP01_ROUNDS_PROPS,
  ...EP01_TRANSIT_PROPS,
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
export const scenes = [labBFloor, r06CeilingClaw];
export const sessions = {};
