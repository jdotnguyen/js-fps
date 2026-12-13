import type { ObjectBuilder } from '../kit.ts';
import { buildIdHolder } from './id_holder.ts';
import { buildKeepsake } from './keepsake.ts';
import { buildPadlock3 } from './padlock3.ts';
import { buildReleaseCapsule } from './release_capsule.ts';

/** The model builder of each examine object id (change `examine-objects` D2). A new object adds its builder here. */
export const EXAMINE_BUILDERS: Readonly<Record<string, ObjectBuilder>> = {
  ud_book: buildKeepsake,
  ud_handheld: buildKeepsake,
  ud_note: buildKeepsake,
  ud_ship: buildKeepsake,
  ud_photo: buildKeepsake,
  ud_pool: buildKeepsake,
  ud_home: buildKeepsake,
  id_holder: buildIdHolder,
  padlock3: buildPadlock3,
  release_capsule: buildReleaseCapsule,
};
